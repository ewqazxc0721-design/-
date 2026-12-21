-- Training cloud v2. See docs/cloud-transport-v2.md before enabling writes.
-- Atomic and repeatable. Requires public.app_state from supabase-cloud-sync.sql.
-- No user's existing app_state contents are rewritten, deduplicated or deleted.
begin;
set local time zone 'UTC';
set local lock_timeout = '5s';
lock table public.app_state in share row exclusive mode;
do $$
begin
  if exists (select user_id from public.app_state group by user_id
             having user_id is null or count(*)>1) then
    raise exception 'Stop: ambiguous app_state ownership. Keep all copies and review separately.';
  end if;
  if exists (select from public.app_state where updated_at is null
        or jsonb_typeof(form_json) is distinct from 'object'
        or jsonb_typeof(history_json) is distinct from 'array'
        or jsonb_typeof(daily_logs_json) is distinct from 'object'
        or jsonb_typeof(plan_checks_json) is distinct from 'object'
        or jsonb_typeof(plan_template_json) is distinct from 'object') then
    raise exception 'Stop: app_state needs a read-only legacy review before v2.';
  end if;
end $$;
create unique index if not exists app_state_single_user_v2 on public.app_state(user_id);
alter table public.app_state enable row level security;
-- Keep own-account SELECT for the legacy diagnostics. Old clients must never
-- write behind the revision counter, even if the old grant script gets rerun.
revoke insert,update,delete,truncate on public.app_state from public, anon, authenticated;
drop policy if exists training_v2_no_insert on public.app_state;
drop policy if exists training_v2_no_update on public.app_state;
drop policy if exists training_v2_no_delete on public.app_state;
create policy training_v2_no_insert on public.app_state as restrictive
  for insert to authenticated,anon with check(false);
create policy training_v2_no_update on public.app_state as restrictive
  for update to authenticated,anon using(false) with check(false);
create policy training_v2_no_delete on public.app_state as restrictive
  for delete to authenticated,anon using(false);

create schema if not exists training_v2;
revoke all on schema training_v2 from public,anon,authenticated;
create table if not exists training_v2.head (
  user_id uuid primary key references auth.users(id) on delete cascade,
  epoch uuid not null default gen_random_uuid(),
  version bigint not null check (version>0),
  row_fingerprint bytea not null
);
create table if not exists training_v2.receipts (
  user_id uuid not null references auth.users(id) on delete cascade,
  operation_id uuid not null,
  created_at timestamptz not null default clock_timestamp(),
  request_id bytea,
  epoch uuid,
  version bigint,
  backup_id uuid,
  primary key(user_id,operation_id),
  check((request_id is null)=(version is null) and (version is null)=(epoch is null))
);
create table if not exists training_v2.changes (
  user_id uuid not null references auth.users(id) on delete cascade,
  version bigint not null,
  paths jsonb not null,
  primary key(user_id,version)
);
create table if not exists training_v2.backups (
  user_id uuid not null references auth.users(id) on delete cascade,
  id uuid not null default gen_random_uuid(),
  created_at timestamptz not null default clock_timestamp(),
  epoch uuid not null,
  version bigint not null,
  reason text not null check(reason in ('migration','daily','replace')),
  snapshot jsonb not null,
  primary key(user_id,id)
);
create index if not exists training_v2_backups_age on training_v2.backups(user_id,reason,created_at desc);
revoke all on all tables in schema training_v2 from public,anon,authenticated;
alter table training_v2.head enable row level security;
alter table training_v2.receipts enable row level security;
alter table training_v2.changes enable row level security;
alter table training_v2.backups enable row level security;

create or replace function training_v2.fingerprint(doc jsonb)
returns bytea language sql immutable strict set search_path='' as $$
 select sha256(convert_to(doc::text,'UTF8'))
$$;
create or replace function training_v2.redact(doc jsonb)
returns jsonb language plpgsql immutable strict set search_path='' as $$
declare result jsonb;
begin
  if jsonb_typeof(doc)='object' then
    select coalesce(jsonb_object_agg(key,training_v2.redact(value)),'{}'::jsonb)
      into result from jsonb_each(doc)
      where lower(replace(key,'_','')) not in
       ('apikey','accesskey','accesstoken','refreshtoken','providertoken','authorization',
        'healthtoken','healthauthorization','mcptoken','mcppairing','password','secret','token');
    return result;
  elsif jsonb_typeof(doc)='array' then
    select coalesce(jsonb_agg(training_v2.redact(value) order by ordinality),'[]'::jsonb)
      into result from jsonb_array_elements(doc) with ordinality;
    return result;
  end if;
  return doc;
end $$;
-- Keep a migration backup only for previously unregistered rows.
with initialized as (
  insert into training_v2.head(user_id,version,row_fingerprint)
    select a.user_id,1,training_v2.fingerprint(to_jsonb(a)) from public.app_state a
    on conflict(user_id) do nothing returning *
)
insert into training_v2.backups(user_id,epoch,version,reason,snapshot)
  select n.user_id,n.epoch,n.version,'migration',training_v2.redact(to_jsonb(a))
  from initialized n join public.app_state a on a.user_id=n.user_id;

-- STABLE provides a single statement snapshot for head, row and change history.
-- There is no receipt creation, cancellation, backup or mutation on reads.
create or replace function public.training_cloud_read_v2(p_user uuid,p_query jsonb)
returns jsonb language plpgsql stable security definer set search_path='' set timezone='UTC' as $$
declare
  uid uuid := auth.uid();
  kind text := p_query->>'kind';
  envelope jsonb := jsonb_build_object('userId',uid);
  h training_v2.head;
  meta jsonb;
  doc jsonb;
  result jsonb;
  old_version bigint;
  edits jsonb;
  b training_v2.backups;
begin
  if uid is null or uid is distinct from p_user then
    raise exception 'CLOUD_ACCOUNT' using errcode='42501';
  end if;
  select * into h from training_v2.head where user_id=uid;
  if kind='backups' then
    select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'createdAt',a.created_at,
      'version',a.version,'epoch',a.epoch,'reason',a.reason) order by a.created_at desc),'[]'::jsonb)
      into result from training_v2.backups a where a.user_id=uid;
    return envelope||jsonb_build_object('backups',result);
  elsif kind='backup' then
    select * into b from training_v2.backups where user_id=uid and id=(p_query->>'id')::uuid;
    if not found then raise exception 'CLOUD_INVALID'; end if;
    return envelope||jsonb_build_object('id',b.id,'row',b.snapshot||
      jsonb_build_object('cloud_v2',jsonb_build_object('epoch',b.epoch,'version',b.version)));
  elsif kind='receipt' then
    select jsonb_build_object('operationId',r.operation_id,'version',r.version,'epoch',r.epoch,
      'backupId',r.backup_id,'current',coalesce((h.version=r.version and h.epoch=r.epoch),false))
      into result from training_v2.receipts r where r.user_id=uid
        and r.operation_id=(p_query->>'operationId')::uuid and r.version is not null;
    return envelope||jsonb_build_object('receipt',result);
  elsif kind is distinct from 'pull' then
    raise exception 'CLOUD_INVALID';
  end if;
  select to_jsonb(a) into doc from public.app_state a where user_id=uid;
  if doc is null and h.user_id is null then
    return envelope||jsonb_build_object('kind','missing');
  end if;
  if h.user_id is null or doc is null or training_v2.fingerprint(doc)<>h.row_fingerprint then
    raise exception 'CLOUD_REMOVED';
  end if;
  meta := jsonb_build_object('epoch',h.epoch,'version',h.version);
  old_version := (p_query#>>'{base,version}')::bigint;
  if p_query#>>'{base,epoch}'=h.epoch::text and old_version between greatest(h.version-128,1) and h.version
    and (select count(*) from training_v2.changes where user_id=uid and version>old_version)=h.version-old_version then
    -- The log holds paths only, never a copy of old credentials. Build the
    -- patch from the current document. A changed ancestor covers its children.
    with paths as (
      select distinct t.path from training_v2.changes c cross join lateral jsonb_array_elements(c.paths) t(path)
      where c.user_id=uid and c.version>old_version
    ), keys as (
      select p.path, array(select jsonb_array_elements_text(p.path)) as k
      from paths p where not exists (
        select 1 from paths parent where parent.path=jsonb_build_array(p.path->0)
          and jsonb_array_length(p.path)>1
          or parent.path=jsonb_build_array(p.path->0,p.path->1) and jsonb_array_length(p.path)>2
      )
    )
    select coalesce(jsonb_agg(case when (doc#>k) is null
        then jsonb_build_object('op','remove','path',path)
        else jsonb_build_object('op','set','path',path,'value',doc#>k) end),'[]'::jsonb)
      into edits from keys;
    return envelope||jsonb_build_object('kind','delta','head',meta,'from',old_version,
      'updatedAt',doc->'updated_at','changes',edits);
  end if;
  return envelope||jsonb_build_object('kind','full','row',doc||jsonb_build_object('cloud_v2',meta));
end $$;

-- All writes, including first-create and cancellation, acquire the same
-- transaction lock. An acknowledgement and its changes are atomic.
create or replace function public.training_cloud_commit_v2(p_user uuid,p_command jsonb)
returns jsonb language plpgsql volatile security definer set search_path='' set timezone='UTC' as $$
declare
  uid uuid := auth.uid();
  kind text := p_command->>'kind';
  op_id uuid := (p_command->>'operationId')::uuid;
  replacing boolean := coalesce((p_command->>'replace')::boolean,false);
  envelope jsonb := jsonb_build_object('userId',uid);
  h training_v2.head;
  r training_v2.receipts;
  doc jsonb;
  saved jsonb;
  doc_next jsonb;
  edit jsonb;
  keys text[];
  paths jsonb := '[]';
  backup_id uuid;
  backup_reason text;
  clean jsonb;
  stamp timestamptz := clock_timestamp();
  incoming bytea;
  first_write boolean;
  v bigint;
  generation uuid;
begin
  if uid is null or uid is distinct from p_user then
    raise exception 'CLOUD_ACCOUNT' using errcode='42501';
  end if;
  if op_id is null or kind is null or kind not in ('cancel','push') then raise exception 'CLOUD_INVALID'; end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text,3642));
  select * into r from training_v2.receipts where user_id=uid and operation_id=op_id;
  if kind='cancel' then
    if r.operation_id is null then
      insert into training_v2.receipts(user_id,operation_id) values(uid,op_id);
    end if;
    return envelope||jsonb_build_object('committed',r.version is not null,'cancelled',r.version is null);
  end if;
  incoming:=training_v2.fingerprint(p_command);
  select * into h from training_v2.head where user_id=uid for update;
  select to_jsonb(a) into doc from public.app_state a where user_id=uid for update;
  first_write:=h.user_id is null and doc is null;
  if not first_write and (h.user_id is null or doc is null or training_v2.fingerprint(doc)<>h.row_fingerprint) then
    raise exception 'CLOUD_REMOVED';
  end if;
  if r.operation_id is not null then
    if r.request_id is distinct from incoming then raise exception 'CLOUD_OPERATION_REUSED'; end if;
    return envelope||jsonb_build_object('id',doc->'id','updatedAt',doc->'updated_at','receipt',
      jsonb_build_object('operationId',op_id,'version',r.version,'epoch',r.epoch,'backupId',r.backup_id,
        'current',h.version=r.version and h.epoch=r.epoch));
  end if;
  if first_write then
    if replacing or p_command->'base' is distinct from 'null'::jsonb then raise exception 'CLOUD_CHANGED'; end if;
  elsif p_command->'base' is distinct from jsonb_build_object('version',h.version,'epoch',h.epoch) then
    raise exception 'CLOUD_CHANGED';
  end if;
  if not first_write and not replacing and (
    ((doc->'form_json')?'__dailyLogs' and doc#>'{form_json,__dailyLogs}' is distinct from doc->'daily_logs_json') or
    ((doc->'form_json')?'__planChecks' and doc#>'{form_json,__planChecks}' is distinct from doc->'plan_checks_json') or
    ((doc->'form_json')?'__planTemplate' and doc#>'{form_json,__planTemplate}' is distinct from doc->'plan_template_json') or
    ((doc->'form_json')?'__history' and doc#>'{form_json,__history}' is distinct from doc->'history_json')
  ) then raise exception 'CLOUD_LEGACY_CONFLICT'; end if;
  if jsonb_typeof(p_command->'changes') is distinct from 'array' then raise exception 'CLOUD_INVALID'; end if;

  doc_next:=case when first_write or replacing then '{}'::jsonb else doc end;
  for edit in select value from jsonb_array_elements(p_command->'changes') loop
    if jsonb_typeof(edit->'path') is distinct from 'array' then raise exception 'CLOUD_INVALID'; end if;
    keys:=array(select jsonb_array_elements_text(edit->'path'));
    if cardinality(keys) not between 1 and 3 or array_position(keys,null::text) is not null
      or keys[1] not in ('form_json','history_json','daily_logs_json','plan_checks_json','plan_template_json')
      or keys && array['__proto__','constructor','prototype']
      or (cardinality(keys)=3 and (keys[1]<>'form_json' or keys[2] not in
         ('__dailyLogs','__planChecks','__planCheckMeta','__recordDeletions',
          '__tempDailyPlanOverrides','__planTemplate','__aiWeeklySummaries')))
      or (cardinality(keys)>1 and jsonb_typeof(doc_next#>keys[1:cardinality(keys)-1]) is distinct from 'object')
    then raise exception 'CLOUD_INVALID'; end if;
    if edit->>'op'='set' and edit?'value' then
      doc_next:=jsonb_set(doc_next,keys,edit->'value',true);
    elsif edit->>'op'='remove' and cardinality(keys)>1 then
      doc_next:=doc_next #- keys;
    else
      raise exception 'CLOUD_INVALID';
    end if;
    paths:=paths||jsonb_build_array(edit->'path');
  end loop;
  if jsonb_typeof(doc_next->'form_json') is distinct from 'object'
      or jsonb_typeof(doc_next->'history_json') is distinct from 'array'
      or jsonb_typeof(doc_next->'daily_logs_json') is distinct from 'object'
      or jsonb_typeof(doc_next->'plan_checks_json') is distinct from 'object'
      or jsonb_typeof(doc_next->'plan_template_json') is distinct from 'object'
      or doc_next#>>'{form_json,__syncRevision}' is distinct from op_id::text
      or ((doc_next->'form_json')?'__history' and doc_next#>'{form_json,__history}' is distinct from doc_next->'history_json')
      or doc_next#>'{form_json,__dailyLogs}' is distinct from doc_next->'daily_logs_json'
      or doc_next#>'{form_json,__planChecks}' is distinct from doc_next->'plan_checks_json'
      or doc_next#>'{form_json,__planTemplate}' is distinct from doc_next->'plan_template_json'
  then raise exception 'CLOUD_INVALID'; end if;

  if replacing then
    backup_reason:='replace';
  elsif not first_write and not exists(
    select from training_v2.backups b where b.user_id=uid and b.reason='daily' and b.created_at>=date_trunc('day',stamp)
  ) then
    backup_reason:='daily';
  end if;
  if backup_reason is not null then
    clean:=training_v2.redact(doc);
    insert into training_v2.backups(user_id,epoch,version,reason,snapshot)
      values(uid,h.epoch,h.version,backup_reason,clean)
      returning id into backup_id;
    if backup_id is null or not exists(select from training_v2.backups b
      where b.user_id=uid and b.id=backup_id and b.snapshot=clean) then
      raise exception 'CLOUD_BACKUP_FAILED';
    end if;
    delete from training_v2.backups b where b.user_id=uid and b.reason='daily'
      and b.created_at<date_trunc('day',stamp)-interval '6 days';
    delete from training_v2.backups b where b.user_id=uid and b.reason='replace' and b.id in (
      select old.id from training_v2.backups old where old.user_id=uid and old.reason='replace'
      order by old.created_at desc, old.id desc offset 5
    );
  end if;

  v:=coalesce(h.version,0)+1;
  generation:=case when replacing or first_write then gen_random_uuid() else h.epoch end;
  if first_write then
    insert into public.app_state as a(user_id,form_json,history_json,daily_logs_json,plan_checks_json,plan_template_json,updated_at)
      values(uid,doc_next->'form_json',doc_next->'history_json',doc_next->'daily_logs_json',doc_next->'plan_checks_json',
         doc_next->'plan_template_json',stamp)
      returning to_jsonb(a) into saved;
  else
    update public.app_state as a set form_json=doc_next->'form_json',history_json=doc_next->'history_json',
      daily_logs_json=doc_next->'daily_logs_json',plan_checks_json=doc_next->'plan_checks_json',
      plan_template_json=doc_next->'plan_template_json',updated_at=stamp
      where user_id=uid returning to_jsonb(a) into saved;
  end if;
  if saved->>'user_id' is distinct from uid::text or saved->>'updated_at' is null
    or exists(select from unnest(array['form_json','history_json','daily_logs_json','plan_checks_json','plan_template_json']) col
      where saved->col is distinct from doc_next->col)
  then raise exception 'CLOUD_INVALID'; end if;
  insert into training_v2.head(user_id,epoch,version,row_fingerprint)
    values(uid,generation,v,training_v2.fingerprint(saved))
    on conflict (user_id) do update set epoch=excluded.epoch,version=excluded.version,row_fingerprint=excluded.row_fingerprint;
  insert into training_v2.changes(user_id,version,paths) values(uid,v,paths);
  delete from training_v2.changes c where c.user_id=uid and (c.version<=v-128 or (replacing and c.version<v));
  insert into training_v2.receipts(user_id,operation_id,request_id,epoch,version,backup_id)
    values(uid,op_id,incoming,generation,v,backup_id);
  return envelope||jsonb_build_object('id',saved->'id','updatedAt',saved->'updated_at','receipt',
    jsonb_build_object('operationId',op_id,'epoch',generation,'version',v,'backupId',backup_id,'current',true));
end $$;
revoke execute on all functions in schema training_v2 from public,anon,authenticated;
revoke execute on function public.training_cloud_read_v2(uuid,jsonb) from public,anon;
revoke execute on function public.training_cloud_commit_v2(uuid,jsonb) from public,anon;
grant execute on function public.training_cloud_read_v2(uuid,jsonb) to authenticated;
grant execute on function public.training_cloud_commit_v2(uuid,jsonb) to authenticated;
notify pgrst, 'reload schema';
commit;
