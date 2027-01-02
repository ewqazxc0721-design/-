// Run with @electric-sql/pglite installed in the test environment.
const {PGlite}=require("@electric-sql/pglite");
const assert=require("node:assert/strict");
const sql=require("node:fs").readFileSync("supabase-health.sql","utf8");
(async()=>{
  const db=new PGlite();
  const users=["10000000-0000-4000-8000-000000000001","10000000-0000-4000-8000-000000000002"];
  await db.exec("create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('test.uid',true),'')::uuid $$; grant usage on schema auth to authenticated;");
  for(const id of users)await db.query("insert into auth.users values($1)",[id]);
  await db.exec(sql); await db.exec(sql);
  const get=async(q,p=[])=>(await db.query(q,p)).rows[0]?.v;
  const login=async i=>db.exec("reset role;set role authenticated;set test.uid='"+users[i]+"'");
  const pair=op=>get("select public.health_pair($1) as v",[op]);
  const asPhone=async token=>{await db.exec("reset role;set role anon;set test.uid=''");await db.query("select set_config('request.headers',$1,false)",[JSON.stringify({"x-health-token":token})])};
  const push=async(...p)=>get("select public.health_ingest(weight_kg=>$1,steps=>$2,sleep_ranges=>$3) as v",p);
  const read=()=>get("select metrics as v from public.health_daily");
  await login(0);
  assert.equal((await pair("status")).paired,false);
  const {token}=await pair("rotate");
  assert.equal(token.length,64);
  await assert.rejects(db.query("select * from health_private.devices"),/permission/);
  await assert.rejects(db.query("delete from public.health_daily"),/permission/);
  await asPhone("f".repeat(64));
  await assert.rejects(push("60",null,null),/token/);
  await asPhone(token);
  await assert.rejects(read(),/permission/);
  await assert.rejects(pair("rotate"),/permission/);
  await assert.rejects(push("60kg",null,null),/number/);
  await assert.rejects(push(null,"-1",null),/number/);
  await assert.rejects(push(null,"999999",null),/range/);
  await assert.rejects(push(null,"",null),/No health/);
  // Reproduce the v6 error with a valid device. A date, empty variables and
  // a sleep segment truncated to the same minute must not create a row.
  const day=await get("select (now() at time zone 'Asia/Shanghai')::date::text as v");
  await assert.rejects(get("select public.health_ingest(day=>$1) as v",[day]),/No health values/);
  await assert.rejects(get("select public.health_ingest(day=>$1,weight_kg=>' ',steps=>'',sleep_ranges=>$2) as v",
    [day,day+" 05:20|"+day+" 05:20"]),/No health values/);
  await login(0);assert.equal(await read(),undefined);
  await asPhone(token);
  assert.equal((await push(null,"0",null)).ok,true);
  await login(0);assert.deepEqual(await read(),{steps:0});
  await asPhone(token);
  const d=(await push("56.4","2100",null)).day;
  const prev=await get("select ($1::date-1)::text as v",[d]);
  const ranges=prev+" 23:00|"+d+" 04:00\n"+d+" 02:00|"+d+" 06:00\n"+d+" 06:30|"+d+" 07:00";
  for(let i=0;i<2;i++)assert.equal((await push(null,"3711",ranges)).ok,true);
  await login(1);assert.equal(await read(),undefined);
  assert.equal((await pair("status")).paired,false);
  await login(0);
  assert.deepEqual(await read(),{weight_kg:56.4,steps:3711,sleep_min:450,bedtime_min:1380});
  assert.equal(await get("select count(*)::int v from public.health_daily"),1);
  await asPhone(token);
  for(let i=0;i<2;i++){
    const saved=await get("select public.health_ingest(day=>$1,weight_kg=>'54.82') as v",[prev]);
    assert.equal(saved.day,prev);
  }
  await login(0);
  assert.equal(await get("select count(*)::int v from public.health_daily"),2);
  assert.deepEqual(await get("select metrics as v from public.health_daily where day=$1",[prev]),{weight_kg:54.82});
  const today=()=>get("select metrics as v from public.health_daily where day=$1",[d]);
  assert.deepEqual(await today(),{weight_kg:56.4,steps:3711,sleep_min:450,bedtime_min:1380});
  // Derive onset in the shortcut's local time even if the DB timezone differs.
  await db.exec("set time zone 'Asia/Tokyo'");
  let weight=56.4;
  const checkSleep=async(sleepRanges,minutes,expected)=>{
    await asPhone(token);
    await get("select public.health_ingest(day=>$1,sleep_ranges=>$2,sleep_min=>$3) as v",[d,sleepRanges,minutes]);
    await login(0);
    assert.deepEqual(await today(),{weight_kg:weight,steps:3711,...expected});
  };
  const night=[
    d+" 13:00|"+d+" 16:00",prev+" 21:30|"+prev+" 21:55",
    d+" 02:40|"+d+" 03:20",d+" 01:20|"+d+" 02:10",d+" 04:00|"+d+" 05:20"
  ].join("\n");
  await checkSleep(night,null,{sleep_min:375,bedtime_min:1520});
  weight=56.5;
  await asPhone(token);await get("select public.health_ingest(day=>$1,weight_kg=>$2) as v",[d,String(weight)]);
  await login(0);assert.equal((await today()).bedtime_min,1520);
  await checkSleep(null,"400",{sleep_min:400});
  await checkSleep(prev+" 19:30|"+prev+" 21:30\n"+d+" 00:10|"+d+" 07:10",null,{sleep_min:540,bedtime_min:1450});
  await checkSleep(d+" 09:30|"+d+" 10:45\n"+d+" 12:00|"+d+" 15:00",null,{sleep_min:255});
  await checkSleep(prev+" 17:30|"+prev+" 21:30\n"+d+" 17:30|"+d+" 18:45",null,{sleep_min:240});
  await asPhone(token);
  await assert.rejects(get("select health_private.ingest($1) as v",['{"bedtime_min":1500}']),/Invalid number/);
  await assert.rejects(get("select public.health_ingest(sleep_ranges=>$1,sleep_min=>'60') as v",[night]),/one sleep format/);
  await login(0);
  const next=(await pair("rotate")).token;
  await asPhone(token);await assert.rejects(push("60",null,null),/token/);
  await asPhone(next);await push("56.7",null,null);
  await login(0);assert.equal((await get("select metrics as v from public.health_daily where day=$1",[d])).weight_kg,56.7);
  await pair("revoke");await asPhone(next);await assert.rejects(push("60",null,null),/token/);
  await db.close();
  console.log("PASS schema reapply, scoped reads, denied writes, pairing, validation, partial updates, duplicates, overnight/overlapping sleep, main bedtime, naps, rotation and revocation");
})().catch(e=>{console.error(e.message,e.where,e.detail);process.exitCode=1});
