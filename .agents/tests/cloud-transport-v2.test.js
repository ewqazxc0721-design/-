// Optional integration run with @electric-sql/pglite. No Supabase project,
// JWT, browser, saved archive or external endpoint is used.
"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {randomUUID}=require("node:crypto");
const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const source=name=>fs.readFileSync(path.resolve(__dirname,"../..",name),"utf8");
const protocol=source("training-cloud-transport.js");
const appScript=source("training-app.js");
const normalize=vm.runInNewContext("("+appScript.slice(appScript.indexOf("function normalizeCloudSnapshot(row)"),
  appScript.indexOf("function cloudRecordToAppStateSnapshot(data)")).trim()+")",
  {DEFAULT_PLAN_TEMPLATE:{},asArray:v=>Array.isArray(v)?v:[]});
const migration=source("supabase-cloud-v2.sql");
const A="11111111-1111-4111-8111-111111111111",B="22222222-2222-4222-8222-222222222222";
const C="33333333-3333-4333-8333-333333333333";
const basic=source("supabase-cloud-sync.sql");
function makeStorage(){
  const map=new Map();
  return {getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k),map};
}
function createApp(client,userId=A){
  const localStorage=makeStorage();
  const window={localStorage};
  vm.runInNewContext(protocol,{window});
  const api=window.TrainingCloudTransport;
  const opts={client,userId};
  return {
    localStorage,
    pull:async()=>structuredClone(await api.pull(opts)),
    push:(row,previous,replace=false)=>api.push({...opts,row,operationId:row.form_json.__syncRevision,previous,replace}),
    receipt:operationId=>api.receipt({...opts,operationId}),
    backups:()=>api.backups(opts),
    backup:id=>api.backup({...opts,id})
  };
}
function newRow(user_id=A,logs={}){
  return {user_id,form_json:{__syncRevision:randomUUID(),__updatedAt:new Date().toISOString(),
    __aiSettings:{apiKey:"fake-key-no-auth",provider:"mock"},__dailyLogs:logs,__planChecks:{},__planTemplate:{}},
    history_json:[],daily_logs_json:logs,plan_checks_json:{},plan_template_json:{}};
}
let PGlite;
try{PGlite=require("@electric-sql/pglite").PGlite;}
catch(e){if(e.code!=="MODULE_NOT_FOUND")throw e;}
test("cloud v2 SQL migration, Supabase RPC and two independent devices",{
  skip:PGlite?false:"Run isolated SQL suite with @electric-sql/pglite (docs/cloud-transport-v2.md)"
},async t=>{
  const pg=new PGlite();
  t.after(()=>pg.close());
  const sql=async cmd=>(await pg.query(cmd)).rows[0];
  const seed="insert into public.app_state(user_id) values ('"+A+"')";
  await pg.exec("create role anon; create role authenticated; create schema auth; "+
    "create table auth.users(id uuid primary key); insert into auth.users values ('"+A+"'),('"+B+"');"+
    "create function auth.uid() returns uuid language sql stable as $$select current_setting('app.mock_uid',true)::uuid$$;"+
    "grant usage on schema auth to authenticated;"+basic+seed+";"+seed);
  await assert.rejects(pg.exec(migration),/ambiguous/);
  await pg.exec("rollback");
  assert.equal((await sql("select count(*) as n from public.app_state")).n,2);
  await pg.exec("delete from public.app_state;"+seed+"; insert into auth.users values ('"+C+"')");
  await pg.query("insert into public.app_state(user_id,form_json,daily_logs_json) values ($1,$2,$3)",
    [C,JSON.stringify({__dailyLogs:{wed:{sets:2}}}),JSON.stringify({wed:{sets:3}})]);
  await pg.exec(migration);
  await pg.exec(migration);
  assert.equal((await sql("select count(*) as n from training_v2.backups")).n,2);
  await pg.exec("set role authenticated;set app.mock_uid='"+A+"'");
  await assert.rejects(pg.exec("delete from public.app_state"),/permission denied/);
  await assert.rejects(pg.exec("update public.app_state set history_json='[]'"),/permission denied/);
  await assert.rejects(pg.exec("select * from training_v2.backups"),/permission denied/);
  const requests=[];
  function makeClient(){
    return {async rpc(name,args){
      const payload=args.p_command||args.p_query;
      try{
        const result=await pg.query("select public."+name+"($1,$2) as value",[args.p_user,JSON.stringify(payload)]);
        const data=result.rows[0].value;
        requests.push({payload,data});
        return {data};
      }catch(e){return {error:e};}
    }};
  }
  const first=makeClient(),a=createApp(first),b=createApp(makeClient()),other=createApp(makeClient(),B);
  await assert.rejects(other.pull(),{code:"CLOUD_ACCOUNT"});
  const initial=(await a.pull()).row;
  assert.equal(initial.cloud_v2.version,1);
  assert.equal((await b.pull()).row.cloud_v2.version,1);
  const data1=newRow(A,{mon:{sets:3},tue:{sets:2}});
  // Use the exact normalized shape passed by the production adapter.
  const saved=await a.push(data1,normalize(initial));
  assert.equal(saved.row.cloud_v2.version,2);
  assert.equal((await a.backups()).length,2);
  const old=await a.push(data1,initial);
  assert.equal(old.row.cloud_v2.version,2);
  await assert.rejects(a.push({...data1,history_json:[{other:true}]},initial),{code:"CLOUD_OPERATION_REUSED"});
  const second=(await b.pull()).row;
  assert.equal(requests.at(-1).data.kind,"delta");
  assert.deepEqual(second.daily_logs_json,data1.daily_logs_json);
  assert.equal(second.form_json.__aiSettings.apiKey,"fake-key-no-auth");
  const data2=newRow(A,{mon:{sets:8}});
  const previous=normalize(saved.row);
  assert.equal(previous.columnUpdatedAt,saved.row.updated_at);
  assert.deepEqual(previous.cloud_v2,saved.row.cloud_v2);
  await a.push(data2,previous);
  const diff=requests.at(-1).payload.changes;
  assert.ok(diff.some(o=>o.op==="remove"&&o.path[1]==="tue"));
  assert.ok(!JSON.stringify(diff).includes("fake-key-no-auth"));
  const newer=(await b.pull()).row;
  assert.deepEqual(newer.daily_logs_json,data2.daily_logs_json);
  assert.deepEqual(newer.form_json.__dailyLogs,data2.daily_logs_json);
  assert.equal((await a.receipt(data1.form_json.__syncRevision)).current,false);
  await assert.rejects(b.push(newRow(),second),{code:"CLOUD_CHANGED"});
  const replaced=await b.push(newRow(),newer,true);
  assert.ok(replaced.receipt.backupId);
  assert.notEqual(replaced.row.cloud_v2.epoch,newer.cloud_v2.epoch);
  const backup=await a.backup(replaced.receipt.backupId);
  assert.deepEqual(backup.daily_logs_json,data2.daily_logs_json);
  assert.equal(backup.form_json.__aiSettings.apiKey,undefined);
  const current=(await a.pull()).row;
  assert.equal(requests.at(-1).data.kind,"full");
  assert.deepEqual(current.daily_logs_json,{});
  const restored=await a.push(newRow(A,backup.daily_logs_json),current,true);
  assert.deepEqual(restored.row.daily_logs_json,data2.daily_logs_json);
  await assert.rejects(a.push({...newRow(),daily_logs_json:{unpaired:{}}},restored.row),{code:"CLOUD_INVALID"});
  assert.equal((await b.pull()).row.cloud_v2.version,5);
  const cancelled=randomUUID();
  await first.rpc("training_cloud_commit_v2",{p_user:A,p_command:{kind:"cancel",operationId:cancelled}});
  const late=newRow();
  late.form_json.__syncRevision=cancelled;
  await assert.rejects(a.push(late,restored.row),{code:"CLOUD_OPERATION_REUSED"});
  // If backup storage fails, the replacement, epoch and receipt must all
  // roll back together. The client still holds the unknown operation ID.
  await pg.exec("reset role; create function public.fail_backup() returns trigger language plpgsql as $$begin return null;end$$;"+
    "create trigger fail_backup before insert on training_v2.backups for each row execute function public.fail_backup();"+
    "set role authenticated");
  const fail=newRow();
  await assert.rejects(a.push(fail,restored.row,true),{code:"CLOUD_BACKUP_FAILED"});
  assert.equal((await b.pull()).row.cloud_v2.version,5);
  assert.equal(await a.receipt(fail.form_json.__syncRevision),null);
  await pg.exec("reset role; drop trigger fail_backup on training_v2.backups; set role authenticated");
  // Old cursors fall back to a verified full document. Change history stores
  // paths only, retaining no more than 128 versions even on a long session.
  let latest=restored;
  for(let i=0;i<129;i++){
    latest=await a.push(newRow(A,{wed:{sets:i}}),latest.row);
  }
  assert.equal((await b.pull()).row.daily_logs_json.wed.sets,128);
  assert.equal(requests.at(-1).data.kind,"full");
  await pg.exec("reset role");
  assert.equal((await sql("select count(*) as n from training_v2.changes")).n,128);
  await pg.exec("set role authenticated;set app.mock_uid='"+B+"'");
  assert.equal((await other.pull()).row,null);
  assert.equal((await other.receipt(data1.form_json.__syncRevision)),null);
  await assert.rejects(other.backup(replaced.receipt.backupId),{code:"CLOUD_INVALID"});
  assert.equal((await other.backups()).length,0);
  const created=await other.push(newRow(B),null);
  assert.equal(created.row.cloud_v2.version,1);
  await assert.rejects(other.push(newRow(B),null),{code:"CLOUD_CHANGED"});
  await pg.exec("reset role;delete from public.app_state where user_id='"+B+"';set role authenticated");
  await assert.rejects(other.pull(),{code:"CLOUD_REMOVED"});
  await assert.rejects(other.push(newRow(B),null),{code:"CLOUD_REMOVED"});
  // The raw legacy fields conflict. Block routine writes, even when an
  // obsolete client normalizes away one of the conflicting columns.
  await pg.exec("set app.mock_uid='"+C+"'");
  const c=createApp(makeClient(),C);
  const original=(await c.pull()).row;
  await assert.rejects(c.push(newRow(C),normalize(original)),{code:"CLOUD_LEGACY_CONFLICT"});
  const hidden=structuredClone(original);
  hidden.form_json.__dailyLogs=hidden.daily_logs_json;
  await assert.rejects(c.push(newRow(C),normalize(hidden)),{code:"CLOUD_LEGACY_CONFLICT"});
  const replacedC=await c.push(newRow(C),normalize(original),true);
  const savedC=await c.backup(replacedC.receipt.backupId);
  assert.equal(savedC.daily_logs_json.wed.sets,3);
  assert.equal(savedC.form_json.__dailyLogs.wed.sets,2);
});

test("v2 read fails closed on timeouts, malformed values or wrong owner",async()=>{
  let response={error:{code:"PGRST202"}};
  const app=createApp({rpc:async()=>response});
  assert.deepEqual(await app.pull(),{supported:false});
  await assert.rejects(app.push(newRow(),null),{code:"CLOUD_UPGRADE_REQUIRED"});
  response={error:{message:"timed out"},status:504};
  await assert.rejects(app.pull(),{status:504});
  response={data:{kind:"missing",userId:B}};
  await assert.rejects(app.pull(),{code:"CLOUD_INVALID"});
  response={data:{kind:"full",userId:A,row:{...newRow(B),updated_at:"mock",cloud_v2:{epoch:randomUUID(),version:1}}}};
  await assert.rejects(app.pull(),{code:"CLOUD_INVALID"});
  response={data:{kind:"full",userId:A,row:{...newRow(),updated_at:"mock",cloud_v2:{epoch:randomUUID(),version:1}}}};
  await app.pull();
  response={data:{kind:"missing",userId:A}};
  await assert.rejects(app.pull(),{code:"CLOUD_REMOVED"});
});
test("v2 snapshot cache never accepts a malformed delta or unsafe patch segment",async()=>{
  const row={...newRow(),updated_at:"mock",cloud_v2:{epoch:randomUUID(),version:1}};
  const queries=[];
  const app=createApp({async rpc(_,args){
    queries.push(args);
    const cursor=args.p_query.base;
    return {data:{userId:A,...(cursor?
      {kind:"delta",from:1,head:{...cursor,version:2},updatedAt:"mock",
       changes:[{path:["form_json","__proto__"],op:"set",value:{prop:1}}]}:
      {kind:"full",row})}};
  }});
  await app.pull();
  const read=await app.pull();
  assert.equal(queries.length,3);
  assert.equal(queries.at(-1).p_query.base,null);
  assert.deepEqual(read.row,row);
  assert.equal({}.prop,undefined);
  await assert.rejects(app.push({...newRow(),user_id:B},row),{code:"CLOUD_INVALID"});
});
test("lost ack is checked before the next upload. Read-only preview emits no commit",async()=>{
  const row1=newRow(),id=row1.form_json.__syncRevision,epoch=randomUUID(),log=[];
  const app=createApp({async rpc(_,args){
    const request=args.p_command||args.p_query;
    log.push(request.kind);
    if(request.kind==="pull")return {data:{userId:A,kind:"full",
      row:{...row1,updated_at:"mock",cloud_v2:{epoch,version:1}}}};
    if(request.kind==="receipt")return {data:{userId:A,receipt:{operationId:id,epoch,version:1,current:true}}};
    if(request.operationId===id)throw Error("lost ack");
    return {data:{userId:A,updatedAt:"mock",receipt:{operationId:request.operationId,epoch,version:2,current:true}}};
  }});
  await assert.rejects(app.push(row1,null),/lost ack/);
  assert.equal(app.localStorage.map.size,1);
  const result=await app.pull();
  assert.deepEqual(log,["push","pull"]);
  assert.equal(app.localStorage.map.size,1);
  await app.push(newRow(),result.row);
  assert.deepEqual(log,["push","pull","receipt","push"]);
  assert.equal(app.localStorage.map.size,0);
});
test("unacknowledged request is fenced before upload, never during preview",async()=>{
  const row1=newRow(),id=row1.form_json.__syncRevision,log=[];
  const app=createApp({async rpc(_,args){
    const request=args.p_command||args.p_query;
    log.push(request.kind);
    if(request.kind==="pull")return {data:{userId:A,kind:"missing"}};
    if(request.kind==="receipt")return {data:{userId:A,receipt:null}};
    if(request.kind==="cancel")return {data:{userId:A,cancelled:true}};
    if(request.operationId===id)throw Error("late");
    return {data:{userId:A,updatedAt:"mock",receipt:{operationId:request.operationId,epoch:randomUUID(),version:1,current:true}}};
  }});
  await assert.rejects(app.push(row1,null),/late/);
  await app.pull();
  assert.deepEqual(log,["push","pull"]);
  await app.push(newRow(),null);
  assert.deepEqual(log,["push","pull","receipt","cancel","push"]);
});
test("scope changes and quota failures prevent cross-account writes",async()=>{
  let active=true,writes=0;
  const window={TrainingVault:{active:uid=>active&&uid===A,storage:makeStorage()}};
  vm.runInNewContext(protocol,{window});
  const api=window.TrainingCloudTransport;
  const opts={userId:A,client:{rpc:async(_,args)=>{
    if(args.p_command)writes++;
    active=false;return {data:{kind:"missing",userId:A}};
  }}};
  await assert.rejects(api.pull(opts),{code:"CLOUD_ACCOUNT"});
  const row=newRow(),send=()=>api.push({...opts,row,operationId:row.form_json.__syncRevision});
  await assert.rejects(send(),{code:"CLOUD_ACCOUNT"});
  active=true;
  window.TrainingVault.storage.setItem=()=>{throw Error("quota");};
  await assert.rejects(send(),/quota/);
  assert.equal(writes,0);
});
test("wire delta skips equal records after JSONB key reordering",async()=>{
  const stamp="2020-06-01T10:00:00Z",epoch=randomUUID();
  const previous={...newRow(A,{wed:{sets:2,steps:[{idx:2,reps:1}]}}),updated_at:stamp,cloud_v2:{epoch,version:99}};
  const app=createApp({async rpc(_,args){
    const changes=args.p_command.changes;
    assert.ok(!changes.some(c=>c.path[0]==="daily_logs_json" || c.path[1]==="__dailyLogs"));
    return {data:{userId:A,updatedAt:stamp,receipt:{operationId:args.p_command.operationId,epoch,version:100,current:true}}};
  }});
  await app.push(newRow(A,{wed:{steps:[{reps:1,idx:2}],sets:2}}),previous);
});
test("legacy missing columns, overlapping versions and pre-v2 baselines stay distinct",async()=>{
  const window={};vm.runInNewContext(protocol,{window});
  const row=newRow(A,{wed:{sets:2}});
  delete row.daily_logs_json;
  assert.equal(window.TrainingCloudTransport.legacyDifferences(row).length,0);
  const legacy=normalize(row);
  assert.equal(legacy.daily_logs_json.wed.sets,2);
  const app=createApp({rpc(){throw Error("must not send");}});
  await assert.rejects(app.push(newRow(),legacy),{code:"CLOUD_UPGRADE_REQUIRED"});
  const broken={...row,updated_at:"stamp",cloud_v2:{epoch:randomUUID(),version:1}};
  await assert.rejects(app.push(newRow(),broken),{code:"CLOUD_INVALID"});
  broken.daily_logs_json={wed:{sets:3}};
  assert.equal(window.TrainingCloudTransport.legacyDifferences(normalize(broken))[0],"训练日志");
  await assert.rejects(app.push(newRow(),normalize(broken)),{code:"CLOUD_LEGACY_CONFLICT"});
});
