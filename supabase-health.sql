-- Run once as project owner. No reads or writes to app_state.
begin;
create schema if not exists health_private;
revoke all on schema health_private from public, anon, authenticated;
grant usage on schema health_private to anon, authenticated;

create table if not exists health_private.devices (
  user_id uuid primary key references auth.users(id) on delete cascade,
  token_hash bytea unique not null,
  created_at timestamptz not null default now()
);
alter table health_private.devices enable row level security;
revoke all on health_private.devices from public, anon, authenticated;

create table if not exists public.health_daily (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  metrics jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id,day)
);
alter table public.health_daily enable row level security;
revoke all on public.health_daily from public, anon, authenticated;
grant select on public.health_daily to authenticated;
drop policy if exists health_read_own on public.health_daily;
create policy health_read_own on public.health_daily for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function health_private.pair(op text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare uid uuid := auth.uid(); secret text;
begin
  if uid is null then raise exception 'Sign in first' using errcode='42501'; end if;
  if op='rotate' then
    secret := replace(gen_random_uuid()::text || gen_random_uuid()::text,'-','');
    insert into health_private.devices(user_id,token_hash)
      values(uid,sha256(convert_to(secret,'UTF8')))
      on conflict(user_id) do update set token_hash=excluded.token_hash,created_at=now();
    return jsonb_build_object('token',secret,'paired',true);
  elsif op='revoke' then
    delete from health_private.devices where user_id=uid;
  elsif op is distinct from 'status' then
    raise exception 'Invalid operation';
  end if;
  return jsonb_build_object('paired',exists(select 1 from health_private.devices where user_id=uid));
end $$;

create or replace function public.health_pair(op text default 'status') returns jsonb
language sql security invoker set search_path='' as $$
  select health_private.pair(op)
$$;
revoke all on function health_private.pair(text), public.health_pair(text) from public,anon,authenticated;
grant execute on function health_private.pair(text), public.health_pair(text) to authenticated;

-- Accept only daily snapshots. All field names and units are fixed. No free text is saved.
create or replace function health_private.ingest(payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  secret text := current_setting('request.headers',true)::jsonb->>'x-health-token';
  uid uuid;
  today date := (now() at time zone 'Asia/Shanghai')::date;
  d date;
  m jsonb := '{}'::jsonb;
  limits jsonb := '{"weight_kg":[1,700],"body_fat_pct":[0,100],"sleep_min":[1,1440],
    "deep_min":[0,1440],"rest_bpm":[10,300],"hrv_ms":[0,2000],"steps":[0,300000],
    "active_kcal":[0,50000],"rest_kcal":[0,50000],"exercise_min":[0,1440],
    "workout_min":[0,1440],"workout_kcal":[0,50000],"workout_bpm":[10,300]}';
  k text; v text; n numeric;
  a timestamp; b timestamp; spans tsmultirange := '{}'; line text;
  sleep_window tsrange; bedtime timestamp; replace_keys text[] := '{}';
begin
  if secret ~ '^[0-9a-f]{64}$' then
    select user_id into uid from health_private.devices
      where token_hash=sha256(convert_to(secret,'UTF8')) for share;
  end if;
  if uid is null then raise exception 'Invalid device token' using errcode='42501'; end if;
  if octet_length(payload::text)>32768 then raise exception 'Payload too large'; end if;
  if payload->>'day' is null then d:=today;
  elsif payload->>'day' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then d:=(payload->>'day')::date;
  else raise exception 'Use yyyy-MM-dd'; end if;
  if d > today+1 or d < today-366 then raise exception 'Date out of range'; end if;
  for k,v in select * from jsonb_each_text(payload - 'day' - 'sleep_ranges') loop
    if v is null or btrim(v)='' then continue; end if;
    if not (limits ? k) or btrim(v) !~ '^[0-9]{1,6}([.][0-9]{1,12})?$' then
      raise exception 'Invalid number for %',k;
    end if;
    n:=round(v::numeric,2);
    if n<(limits->k->>0)::numeric or n>(limits->k->>1)::numeric or (k='steps' and n<>trunc(n)) then
      raise exception 'Out of range for %',k;
    end if;
    m:=m||jsonb_build_object(k,n);
  end loop;
  -- Optional local sleep intervals, assigned to wake-up day (18:00 to 18:00).
  -- Merge overlapping intervals, including duplicate records from two sources.
  if coalesce(payload->>'sleep_ranges','')<>'' then
    if m ? 'sleep_min' then raise exception 'Choose one sleep format'; end if;
    foreach line in array string_to_array(payload->>'sleep_ranges',chr(10)) loop
      line:=btrim(line,chr(13)||' ');
      if line='' then continue; end if;
      if line !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}[|][0-9]{4}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}$' then
        raise exception 'Invalid sleep range';
      end if;
      a:=split_part(line,'|',1)::timestamp; b:=split_part(line,'|',2)::timestamp;
      if b<a or b-a>interval '24 hours' then raise exception 'Invalid sleep duration'; end if;
      spans:=spans+tsmultirange(tsrange(a,b,'[)'));
    end loop;
    -- Keep wall-clock timestamps local to the shortcut. Count every minute asleep
    -- in the window once, but only derive bedtime from the longest night block.
    -- Brief awakenings join stages without adding awake minutes to sleep.
    sleep_window:=tsrange(d-interval '6 hours',d+interval '18 hours','[)');
    with pieces as (
      select lower(r) as onset, upper(r * sleep_window)-lower(r * sleep_window) as asleep,
        lower(r)-lag(upper(r)) over (order by lower(r)) as gap
      from unnest(spans) as r where r && sleep_window
    ), blocks as (
      select onset, asleep, count(*) filter (where gap>interval '30 minutes') over (order by onset) as block_id
      from pieces
    ), sessions as (
      select min(onset) as started, sum(asleep) as duration from blocks group by block_id
    )
    select extract(epoch from sum(duration))/60,
      (select started from sessions
        where duration>=interval '90 minutes' and started>=lower(sleep_window) and started<d+interval '12 hours'
        order by duration desc, started limit 1)
      into n,bedtime from sessions;
    if n>0 then m:=m||jsonb_build_object('sleep_min',round(n)); end if;
    -- Minutes since the previous midnight: 23:00 = 1380, 01:00 = 1500.
    if bedtime is not null then
      m:=m||jsonb_build_object('bedtime_min',(extract(epoch from bedtime-(d-1)::timestamp)/60)::int);
    end if;
  end if;
  if m='{}'::jsonb then raise exception 'No health values'; end if;
  -- Replace derived bedtime with its source, never on an unrelated partial upload.
  if m ? 'sleep_min' then replace_keys:=array['bedtime_min']; end if;
  insert into public.health_daily as h(user_id,day,metrics) values(uid,d,m)
    on conflict(user_id,day) do update set metrics=(h.metrics-replace_keys)||excluded.metrics,updated_at=now()
    where h.metrics is distinct from (h.metrics-replace_keys)||excluded.metrics;
  return jsonb_build_object('ok',true,'day',d);
end $$;

create or replace function public.health_ingest(
  day text default null, weight_kg text default null, body_fat_pct text default null,
  sleep_min text default null, deep_min text default null, rest_bpm text default null,
  hrv_ms text default null, steps text default null, active_kcal text default null,
  rest_kcal text default null, exercise_min text default null, workout_min text default null,
  workout_kcal text default null, workout_bpm text default null, sleep_ranges text default null
) returns jsonb language sql security invoker set search_path='' as $$
  select health_private.ingest(jsonb_build_object('day',day,'weight_kg',weight_kg,
    'body_fat_pct',body_fat_pct,'sleep_min',sleep_min,'deep_min',deep_min,'rest_bpm',rest_bpm,
    'hrv_ms',hrv_ms,'steps',steps,'active_kcal',active_kcal,'rest_kcal',rest_kcal,
    'exercise_min',exercise_min,'workout_min',workout_min,'workout_kcal',workout_kcal,
    'workout_bpm',workout_bpm,'sleep_ranges',sleep_ranges))
$$;
revoke all on function health_private.ingest(jsonb),public.health_ingest(text,text,text,text,text,text,text,text,text,text,text,text,text,text,text) from public,anon,authenticated;
grant execute on function health_private.ingest(jsonb),public.health_ingest(text,text,text,text,text,text,text,text,text,text,text,text,text,text,text) to anon;
notify pgrst,'reload schema';
commit;
