"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {webcrypto:crypto}=require("node:crypto");
const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const read=name=>fs.readFileSync(path.resolve(__dirname,"../..",name),"utf8");
const uid="11111111-1111-4111-8111-111111111111";
const old="2026-11-30",recent="2026-12-01",today="2026-12-30";
const logsKey="gain-daily-logs",markerKey="gain-cloud-marker-v2";
const key="training-vault-v1:data:";
const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
test("the app, offline bundle, account inspector and MCP request the same cloud transport",()=>{
  const asset=read("index.html").match(/training-cloud-transport\.js\?v=[\w-]+/)[0];
  for(const name of ["index-liquid-glass-functional.html","mcp.html","cloud-check.html","sw.js"])
    assert.ok(read(name).includes(asset),name+" has a stale transport version");
});
function disk(){
  const items=new Map();
  return {get length(){return items.size;},key:i=>[...items.keys()][i]??null,
    getItem:k=>items.get(k)??null,setItem:(k,v)=>items.set(k,String(v)),removeItem:k=>items.delete(k),items};
}
function snapshot(logs,version=4){
  return {user_id:uid,cloud_v2:{epoch:"e",version},updated_at:"2026-12-30T10:00:00Z",
    form_json:{__dailyLogs:logs,__syncRevision:crypto.randomUUID(),__planChecks:{},__planTemplate:{}},
    daily_logs_json:logs,history_json:[],plan_checks_json:{},plan_template_json:{}};
}
function transport(){
  const ctx={localStorage:disk()};
  vm.runInNewContext(read("training-cloud-transport.js"),{window:ctx});
  return ctx.TrainingCloudTransport;
}
test("a missing local day never becomes a wire deletion without an explicit day tombstone",async()=>{
  let post;
  const client={rpc:async(name,{p_command})=>{
    post=p_command;
    return {data:{userId:uid,updatedAt:"2026-12-30T11:00:00Z",receipt:{operationId:post.operationId,current:true,epoch:"e",version:5}}};
  }};
  const previous=snapshot({[old]:{date:old,note:"keep"},[today]:{date:today,n:1}});
  const row=snapshot({[today]:{date:today,n:2}});
  const send=()=>transport().push({userId:uid,client,previous,row,operationId:row.form_json.__syncRevision});
  await assert.rejects(send(),/删除|不完整/);
  assert.equal(post,undefined);
  row.form_json.__recordDeletions={["day:"+old]:1};
  await send();
  assert.deepEqual(Array.from(post.changes.filter(e=>e.op==="remove"),e=>e.path.join("/")).sort(),
    ["daily_logs_json/"+old,"form_json/__dailyLogs/"+old]);
});
test("the offline horizon is today and 29 preceding local dates, including leap days",()=>{
  const c={};vm.runInNewContext(read("training-cache.js"),{window:c});
  const cutoff=c.TrainingCache.cutoff;
  assert.equal(cutoff(new Date(2026,11,30,23,59)),recent);
  assert.equal(cutoff(new Date(2024,2,29,0,1)),"2024-02-29");
  assert.equal(cutoff(new Date(2027,0,1)),"2026-12-03");
});

const core=require("../../training-core.js"),workout=require("../../training-workout.js");
function log(date=old){
  return {date,dayType:"training",note:"private note "+date,exerciseEntries:[
    {id:"session",exerciseKey:"pull",displayNameSnapshot:"引体",mode:"reps",sets:[
      {id:"a",reps:7,leftReps:4,rightReps:3},{id:"b",reps:7,leftReps:4,rightReps:3},{id:"c",reps:8,leftReps:3,rightReps:5},
      {id:"d",reps:20,phase:"warmup"},{id:"e",reps:25,deleted:true},{id:"f",reps:12,source:"plan_check"}
    ].map(s=>({status:"completed",phase:"work",externalLoadKg:3,equipmentSnapshot:{kind:"dumbbell",count:1},...s}))},
    {id:"hold",exerciseKey:"hold",mode:"time",sets:[{id:"t",durationSeconds:30,status:"completed"}]}]};
}
const library=[{exerciseKey:"pull",primaryMuscles:["biceps"]},{exerciseKey:"hold"}];
const summarize=(date,l)=>core.summarizeDay(date,l,library);
test("a compact day preserves totals, volume, timed and sided records without notes or entry IDs",()=>{
  const logs={[old]:log()},summary={[old]:summarize(old,log())};
  assert.ok(!JSON.stringify(summary).includes("private note"));
  assert.ok(!JSON.stringify(summary).includes("exerciseEntries"));
  assert.ok(!JSON.stringify(summary).includes("session"));
  const comparable=data=>[data.detail,data.groups,data.reps,data.seconds,data.volume,data.muscles.biceps.primary,data.actions];
  assert.deepEqual(comparable(core.stats({},library,null,summary)),comparable(core.stats(logs,library)));
  assert.deepEqual(comparable(core.stats(logs,library,null,summary)),comparable(core.stats(logs,library)));
  for(const k of ["pull","hold"]){
    const book=(days,archive)=>workout.recordBook(core.observations(days,library,null,archive),k);
    assert.deepEqual(book({},summary),book(logs));
  }
});
test("month projection requests only real dates, checks identity, revision and response completeness",async()=>{
  let fields,reply={user_id:uid,revision:"rev",...Object.fromEntries(Array.from({length:29},(_,i)=>["d"+i,null]))};
  reply.d28={date:"2024-02-29",note:"leap"};
  const client={from(table){
    assert.equal(table,"app_state");
    return {select(s){fields=s;return this;},eq(k,v){assert.equal(k,"user_id");assert.equal(v,uid);return this;},
      limit(n){assert.equal(n,2);return Promise.resolve({data:[reply]});}};
  }};
  const run=()=>transport().month({client,userId:uid,revision:"rev",month:"2024-02"});
  assert.equal((await run())["2024-02-29"].note,"leap");
  assert.equal(fields.split(",").length,31);
  assert.match(fields,/d28:daily_logs_json->"2024-02-29"/);
  assert.doesNotMatch(fields,/\*|2024-01|2024-03|__dailyLogs/);
  reply.revision="changed";await assert.rejects(run(),{code:"CLOUD_CHANGED"});
  reply.revision="rev";reply.user_id="other";await assert.rejects(run(),{code:"CLOUD_INVALID"});
  reply.user_id=uid;delete reply.d28;await assert.rejects(run(),{code:"CLOUD_INVALID"});
});
let fake;
try{fake=require("fake-indexeddb");}catch(e){if(e.code!=="MODULE_NOT_FOUND")throw e;}
const idb={skip:!fake&&"Install fake-indexeddb per docs/storage-cache.md"};
const authKey="sb-bzzbdchqrvwdaenydoqm-auth-token";
function environment(store=disk(),tabs=disk(),idb=new fake.IDBFactory()){
  class Clock extends Date{
    constructor(...args){super(...(args.length?args:[2026,11,30,12]));}
    static now(){return new Clock().getTime();}
  }
  const context=vm.createContext({URL,URLSearchParams,console,Date:Clock,setTimeout,clearTimeout,queueMicrotask,crypto,structuredClone,
    TextEncoder,TextDecoder,atob,btoa,AbortController,Response,fflate:require("../../vendor/fflate-0.8.2/fflate.js"),
    localStorage:store,sessionStorage:tabs,indexedDB:idb,IDBKeyRange:fake.IDBKeyRange,
    navigator:{onLine:true},location:{href:"https://test.invalid/",reload(){}},history:{replaceState(){}},addEventListener(){},
    document:{addEventListener(){}},supabase:{createClient:()=>({auth:{getUser:async()=>({data:{user:{id:uid}}})}})}});
  context.window=context;
  const run=source=>vm.runInContext(source,context);
  for(const f of ["training-cache.js","training-vault.js"])run(read(f));
  const vault=context.TrainingVault;
  return {store,tabs,idb,vault,run,context,again:()=>environment(store,tabs,idb),
    login(){store.setItem(authKey,JSON.stringify({access_token:"a",user:{id:uid}}));},
    async start(){await vault.bootstrap({preferLocal:true});await vault.openCache();return vault.cache;}};
}
async function ack(vault,logs,{media=false,unresolved=0}={}){
  const wire=snapshot(logs);
  const img=media?"data:image/png;base64,AAAA":"";
  const base={dailyLogs:logs,aiPetIcon:img,pageBackground:img};
  const m={vault:true,owner:uid,epoch:"e",slot:0,version:"4",dirty:"",unresolved};
  wire.form_json.__pageBackground=img;wire.form_json.__aiPetIcon=img;
  wire.form_json.__aiSettings={apiKey:"test-private-secret"};
  vault.cache.stage(0,{base,version:m.version,epoch:"e"},wire);
  vault.cache.commit(new Map([[logsKey,logs],["gain-page-bg-data",img],["gain-ai-pet-icon",img],[markerKey,JSON.stringify(m)]]));
  await vault.cache.flush();
  return wire;
}
test("compressed vault migration verifies all dates and a subsequent check writes exactly one IDB day",idb,async t=>{
  const a=environment();a.login();await a.vault.bootstrap();
  const id=a.vault.id;
  const logs=Object.fromEntries(Array.from({length:365},(_,i)=>{
    const d=core.dayKey(new Date(2026,11,30-i,12));return [d,log(d)];
  }));
  const source=JSON.stringify(logs);
  a.vault.storage.setItem(logsKey,source);
  a.vault.storage.setItem("gain-training-v3-backup",JSON.stringify({values:{[logsKey]:source}}));
  a.vault.storage.setItem("gain-tracker-history","[]");
  assert.ok(a.vault.compactDailyLogs());
  assert.match(a.store.getItem(key+id+":"+logsKey),/^daily-z1:/);
  const db=await a.vault.openCache();
  const v=a.vault.storage;
  assert.deepEqual(JSON.parse(v.getItem(logsKey)),logs);
  assert.equal(db.inventory().changed.length,365);
  assert.equal((await db.trim(summarize)).days,0);
  assert.equal(JSON.parse(v.getItem("gain-training-v3-backup")).values[logsKey],source);
  assert.ok([...a.store.items.values()].every(s=>s.length<400));
  const original=fake.IDBObjectStore.prototype.put,written=[];
  fake.IDBObjectStore.prototype.put=function(value,k){if(this.name==="days")written.push(k);return original.call(this,value,k);};
  t.after(()=>{fake.IDBObjectStore.prototype.put=original;});
  const visible=db.logs();
  visible[today].note="local edit";
  db.commit(new Map([[logsKey,visible]]));await db.flush();
  assert.deepEqual(written,[today]);
  db.close();
  const b=a.again(),db2=await b.start();
  assert.equal(db2.logs()[today].note,"local edit");
  assert.equal(db2.logs()[old].note,logs[old].note);
  assert.equal(Object.keys(db2.logs()).length,365);
  db2.close();
});
test("interrupted migration or corruption cannot retire the only original",idb,async()=>{
  const a=environment();await a.vault.bootstrap();
  const storage=a.vault.storage;
  storage.setItem(logsKey,'{"2026-11-02":false}');
  await assert.rejects(a.vault.openCache(),/格式/);
  assert.equal(storage.getItem(logsKey),'{"2026-11-02":false}');
  const raw=JSON.stringify({[today]:log(today)});storage.setItem(logsKey,raw);
  const set=a.store.setItem;
  a.store.setItem=(k,v)=>{if(v.startsWith("daily-z2:"))throw Error("cutover");set(k,v);};
  await assert.rejects(a.vault.openCache(),/cutover/);
  assert.equal(storage.getItem(logsKey),raw);
  a.store.setItem=set;
  const retry=a.again(),db=await retry.start();
  assert.equal(db.logs()[today].note,log(today).note);db.close();
});
test("30-day retention protects dirty days, unresolved conflicts, sessions and quick drafts across restarts",idb,async()=>{
  const a=environment();a.login();
  const db=await a.start(),v=a.vault.storage;
  const other="2025-01-02",draft="2025-01-03",session="2025-01-04";
  const all=[old,recent,today,other,draft,session];
  const logs=Object.fromEntries(all.map(d=>[d,log(d)]));
  await ack(a.vault,logs,{unresolved:1});
  assert.equal((await db.trim(summarize)).days,0);
  const wire=await ack(a.vault,logs,{media:true});
  const newLogs=db.logs();newLogs[other].note="pending";
  db.commit(new Map([[logsKey,newLogs],["gain-training-session",JSON.stringify({date:session})],
    ["gain-quick-draft-v1:"+uid+":"+draft+":pull",JSON.stringify({version:"v1",rows:[]})]]));
  const result=await db.trim(summarize,{images:true});
  assert.equal(result.days,1);assert.equal(result.images,2);
  assert.deepEqual(Object.keys(db.logs()).sort(),all.filter(d=>d!==old).sort());
  assert.equal(db.cold(old),true);
  assert.throws(()=>db.commit(new Map([[logsKey,{[old]:log()}]])),/联网载入/);
  assert.equal(db.logs()[other].note,"pending");
  assert.equal(v.getItem("gain-page-bg-data"),null);
  assert.ok(!JSON.stringify(db.commonSnapshot()).includes("test-private-secret"));
  assert.deepEqual(Array.from(db.commonSnapshot().wire.cacheScope.dates),[old]);
  assert.equal(db.commonSnapshot().checkpoint.base.dailyLogs[old],undefined);
  db.close();
  const b=a.again(),restored=await b.start();
  assert.equal(restored.inventory().drafts,2);
  assert.equal(restored.logs()[other].note,"pending");
  const rev=wire.form_json.__syncRevision;
  await assert.rejects(restored.acceptMonth("2026-11",rev,{}),/不完整/);
  await assert.rejects(restored.acceptMonth("2026-11","stale",{[old]:log()}));
  assert.equal(restored.cold(old),true);
  await restored.acceptMonth("2026-11",rev,{[old]:log()});
  assert.equal(restored.cold(old),false);
  assert.equal(restored.commonSnapshot().checkpoint.base.dailyLogs[old].note,log().note);
  assert.equal(restored.logs()[old].note,log().note);
  assert.equal(restored.inventory().changed.length,1);
  await restored.acceptImages(rev,{__pageBackground:wire.form_json.__pageBackground});
  assert.equal(b.vault.storage.getItem("gain-page-bg-data"),wire.form_json.__pageBackground);
  restored.close();
});
test("a failed day transaction keeps the previous log and the consumed draft together",idb,async t=>{
  const a=environment();a.login();const db=await a.start();
  const draft="gain-quick-draft-v1:"+uid+":"+today+":pull";
  a.vault.storage.setItem(draft,JSON.stringify({version:"v1",rows:[]}));
  await db.flush();
  const original=fake.IDBObjectStore.prototype.put;
  fake.IDBObjectStore.prototype.put=function(value,k){
    if(this.name==="days")throw Object.assign(Error("quota"),{name:"QuotaExceededError"});
    return original.call(this,value,k);
  };
  t.after(()=>{fake.IDBObjectStore.prototype.put=original;});
  db.commit(new Map([[draft,null],[logsKey,{[today]:log(today)}]]));
  await assert.rejects(db.flush(),/空间不足/);
  db.close();
  const b=a.again(),fresh=await b.start();
  assert.ok(b.vault.storage.getItem(draft));
  assert.equal(fresh.logs()[today],undefined);
  fresh.close();
});
test("a stale tab cannot overwrite a committed day or adopt a different vault",idb,async()=>{
  const a=environment();a.login();const first=await a.start();
  const b=a.again(),second=await b.start();
  first.commit(new Map([[logsKey,{[today]:log(today)}]]));await first.flush();
  second.commit(new Map([[logsKey,{[old]:log(old)}]]));
  await assert.rejects(second.flush(),/其他页面/);
  const c=a.again();const db=await c.start();
  assert.deepEqual(Object.keys(db.logs()),[today]);
  c.store.removeItem(authKey);
  assert.throws(()=>db.logs(),/存档/);
  first.close();second.close();db.close();
});

test("a stale day editor never drops a newly retrieved month or overwrites another pending edit",idb,async()=>{
  const a=environment();a.login();const db=await a.start();
  await ack(a.vault,{[old]:log(),[today]:log(today)});
  await db.trim(summarize);
  const earlier=db.logs();
  earlier[today].note="current entry";
  await db.acceptMonth(old.slice(0,7),db.inventory().revision,{[old]:log()});
  db.commit(new Map([[logsKey,earlier]]));await db.flush();
  assert.equal(db.logs()[old]?.note,log().note);
  assert.equal(db.logs()[today].note,"current entry");
  const first=db.logs(),later=db.logs(),remove=db.logs();
  first[today].note="outdated";delete remove[today];
  later[today].note="retain";
  db.commit(new Map([[logsKey,later]]));await db.flush();
  for(const update of [first,remove])assert.throws(()=>db.commit(new Map([[logsKey,update]])),/其他页面/);
  assert.equal(db.logs()[today].note,"retain");
  db.close();
});

async function mounted(env,client){
  const {context:c,run,vault}=env;
  c.supabase.createClient=()=>client;
  c.client=client;
  c.testUser=uid;
  c.testLibrary=library;
  c.document.getElementById=()=>null;
  c.document.querySelector=()=>null;
  c.document.querySelectorAll=()=>[];
  c.document.body={dataset:{}};
  c.alert=()=>{};c.confirm=()=>false;
  c.requestAnimationFrame=fn=>fn();
  c.clearInterval=()=>{};c.setInterval=()=>1;
  if(!env.store.getItem(authKey))env.login();
  await env.start();
  run(read("training-core.js"));
  run(read("training-workout.js"));
  run(read("training-cloud-transport.js"));
  run(require("./webapp-sources").readAppBeforeDom());
  run("sb=client;cloudAccount=testUser;externalExerciseLibraryActions=testLibrary;exerciseLibraryCache=null;"+
    "applyAppStateToUi=renderPlan=renderHistory=renderTrainingCaptureCards=updateSummary=()=>{};");
  run(read("training-history.js"));
  const state=()=>structuredClone(run("appState.load()"));
  const edit=async(date,note)=>{
    c.target=date;c.newNote=note;
    await run('saveTrainingCheck(()=>{const logs=getDailyLogs();logs[target]={...logs[target],date:target,note:newNote};commitTrainingEntries(logs);})');
  };
  const sync=()=>run('syncCloudAccount({id:testUser},"隔离测试",true,null)');
  return {...env,state,edit,sync,first:()=>run('firstCloudRead()'),db:vault.cache};
}
let PGlite;
try{PGlite=require("@electric-sql/pglite").PGlite;}catch(e){if(e.code!=="MODULE_NOT_FOUND")throw e;}
const sql={skip:(!fake||!PGlite)&&"See docs/storage-cache.md for isolated test dependencies"};
async function database(t){
  const pg=new PGlite();
  t.after(()=>pg.close());
  await pg.exec("create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);"+
    "insert into auth.users values ('"+uid+"');create function auth.uid() returns uuid language sql stable as $$select '"+uid+"'::uuid$$;"+
    "grant usage on schema auth to authenticated;"+read("supabase-cloud-sync.sql")+read("supabase-cloud-v2.sql")+"set role authenticated;");
  const requests=[];
  const client={auth:{getUser:async()=>({data:{user:{id:uid}}})},
    async rpc(name,args){
      assert.match(name,/^training_cloud_(read|commit)_v2$/);
      const cmd=args.p_command||args.p_query;
      const data=(await pg.query("select public."+name+"($1,$2) as v",[args.p_user,JSON.stringify(cmd)])).rows[0].v;
      requests.push({cmd,kind:data.kind||"write"});
      return {data};
    },
    from(table){
      assert.equal(table,"app_state");
      let fields;
      return {select(s){fields=s;return this;},abortSignal(){return this;},eq(k,id){assert.equal(k,"user_id");assert.equal(id,uid);return this;},
        async limit(){
          const cols=fields.split(",").map(p=>{
            if(p==="user_id")return p;
            if(p==="revision:form_json->>__syncRevision")return "form_json->>'__syncRevision' as revision";
            if(p==="settings:form_json->__aiSettings")return "form_json->'__aiSettings' as settings";
            const image=p.match(/^(__pageBackground|__aiPetIcon):form_json->\1$/);
            if(image)return "form_json->'"+image[1]+"' as \""+image[1]+"\"";
            const match=p.match(/^(d\d+):daily_logs_json->"(\d{4}-\d\d-\d\d)"$/);
            assert.ok(match,p);
            return "daily_logs_json->'"+match[2]+"' as "+match[1];
          });
          requests.push({kind:"month",fields});
          return {data:(await pg.query("select "+cols.join(",")+" from public.app_state where user_id=$1",[uid])).rows};
        }};
    }};
  const remote=async()=>(await pg.query("select * from public.app_state")).rows[0];
  return {pg,client,requests,remote};
}
test("real V2 SQL: cold restart uses delta, edits never truncate history, and two devices detect conflicting old-day changes",
  sql,async t=>{
  const {client,requests,remote}=await database(t);
  const a=await mounted(environment(),client);
  const state=a.state();
  const logs={[old]:log(),[recent]:log(recent),[today]:log(today),"2024-02-29":log("2024-02-29")};
  state.dailyLogs=logs;
  const row=a.run('createSupabaseRowsFromAppStateSnapshot')(uid,state,"2026-12-25T06:00:00.000Z")[0];
  const operationId=crypto.randomUUID();
  row.form_json.__syncRevision=operationId;
  await transport().push({client,userId:uid,operationId,row,previous:null});
  await a.first();
  assert.deepEqual(Object.keys(a.state().dailyLogs).sort(),[recent,today]);
  assert.equal(a.db.inventory().archived,2);
  assert.equal((await remote()).daily_logs_json[old].note,logs[old].note);
  await a.edit(today,"offline note");
  assert.ok(a.db.inventory().dirty);
  a.db.close();
  const b=await mounted(a.again(),client);
  assert.equal(b.vault.localStartup,true);
  assert.equal(b.state().dailyLogs[today].note,"offline note");
  requests.length=0;
  await b.sync();
  assert.equal(requests[0].kind,"delta");
  assert.equal(requests.filter(r=>r.kind==="full").length,0);
  const changes=requests.find(r=>r.cmd?.kind==="push").cmd.changes;
  assert.equal(changes.filter(e=>e.path.includes(old)).length,0);
  assert.equal(changes.filter(e=>e.path[0]==="daily_logs_json").length,1);
  assert.equal((await remote()).daily_logs_json[today].note,"offline note");
  assert.deepEqual((await remote()).daily_logs_json[old],logs[old]);
  const count=requests.length;
  await b.run('TrainingHistory.month("2026-11")');
  assert.equal(requests.length,count+1);
  assert.equal(requests.at(-1).kind,"month");
  assert.deepEqual(b.state().dailyLogs[old],logs[old]);
  assert.equal(b.db.inventory().dirty,false);
  const c=await mounted(environment(),client);
  await c.first();
  await c.run('TrainingHistory.month("2026-11")');
  await b.edit(old,"other account device b");
  await c.edit(old,"offline device c");
  await b.sync();
  assert.equal((await remote()).daily_logs_json[old].note,"other account device b");
  assert.match(await c.sync().catch(e=>e.message),/核对|冲突/);
  assert.equal(c.state().dailyLogs[old].note,"offline device c");
  assert.equal((await remote()).daily_logs_json[old].note,"other account device b");
  assert.deepEqual((await remote()).daily_logs_json["2024-02-29"],logs["2024-02-29"]);
  const before=requests.length;
  await c.run("TrainingHistory.maintain(true)");
  assert.equal(requests.length,before);
  assert.equal(c.state().dailyLogs[old].note,"offline device c");
  const exported=await b.run("TrainingHistory.fullExport(appState.load())");
  assert.equal(Object.keys(exported.dailyLogs).length,4);
  assert.equal(exported.dailyLogs["2024-02-29"].note,logs["2024-02-29"].note);
  b.db.close();c.db.close();
});

test("a pending upload, review or recovery marker prevents eviction and reset cannot leave phantom summaries",idb,async()=>{
  const a=environment();a.login();
  const db=await a.start(),storage=a.vault.storage;
  const logs={[old]:log(),[today]:log(today)};
  await ack(a.vault,logs);
  const pending="gain-cloud-v2-pending:"+uid;
  storage.setItem(pending,crypto.randomUUID());
  assert.equal((await db.trim(summarize)).days,0);
  assert.ok(db.inventory().uploading);
  storage.removeItem(pending);
  const marker=JSON.parse(storage.getItem(markerKey));
  storage.setItem(markerKey,JSON.stringify({...marker,hold:true}));
  assert.equal((await db.trim(summarize)).days,0);
  storage.setItem(markerKey,JSON.stringify(marker));
  assert.equal((await db.trim(summarize,{pinned:new Set([old])})).days,0);
  assert.equal((await db.trim(summarize)).days,1);
  assert.equal(db.inventory().archived,1);
  storage.removeItem(logsKey);db.resetIndex();await db.flush();db.close();
  const b=await a.again().start();
  assert.equal(b.commonSnapshot(),null);
  assert.equal(b.inventory().archived,0);
  assert.equal(b.inventory().cached,0);
  b.close();
});
test("guest days and drafts stay local on restart and a verified handoff never leaks to a second account",idb,async()=>{
  const a=environment(),db=await a.start(),v=a.vault;
  const draft="gain-quick-draft-v1:local:"+old+":test";
  assert.equal(v.uid,"");
  v.storage.setItem(draft,JSON.stringify({rows:[{reps:5}],version:"g1"}));
  v.storage.setItem("gain-ai-settings",JSON.stringify({apiKey:"must stay private"}));
  db.commit(new Map([[logsKey,{[old]:log()}]]));await db.flush();
  assert.equal((await db.trim(summarize)).days,0);
  db.close();
  const b=a.again();await b.start();
  assert.equal(b.vault.cache.logs()[old].note,log().note);
  assert.equal(b.vault.cache.inventory().drafts,1);
  b.vault.rememberGuest();b.vault.cache.close();b.login();
  const c=b.again();await c.start();
  assert.equal(c.vault.uid,uid);
  assert.equal(c.vault.storage.getItem(logsKey),null);
  await c.vault.prepareGuests();
  const src=c.vault.guest();
  assert.equal(JSON.parse(src.getItem(logsKey))[old].note,log().note);
  assert.equal(JSON.parse(src.getItem(draft)).rows[0].reps,5);
  assert.equal(src.getItem("gain-ai-settings"),null);
  c.vault.cache.close();
  const d=c.again(),uid2=crypto.randomUUID();
  d.store.setItem(authKey,JSON.stringify({access_token:"two",user:{id:uid2}}));
  d.context.supabase.createClient=()=>({auth:{getUser:async()=>({data:{user:{id:uid2}}})}});
  await d.start();await d.vault.prepareGuests();
  assert.equal(d.vault.uid,uid2);assert.equal(d.vault.guest(),null);
  assert.deepEqual(Object.keys(d.vault.cache.logs()),[]);
  d.vault.cache.close();
});
async function seed(client,logs,props={}){
  const a=await mounted(environment(),client);
  const state={...a.state(),dailyLogs:logs,...props};
  const row=a.run('createSupabaseRowsFromAppStateSnapshot')(uid,state,"2026-12-25T06:00:00.000Z")[0];
  const operationId=crypto.randomUUID();row.form_json.__syncRevision=operationId;
  await transport().push({client,userId:uid,operationId,row,previous:null});
  await a.first();return a;
}
test("real V2 SQL: losing a write response keeps the old edit pinned until restart and confirmation without a duplicate upload",sql,async t=>{
  const {client,requests,remote}=await database(t);
  const a=await seed(client,{[old]:log(),[recent]:log(recent),[today]:log(today)});
  assert.equal(a.db.summary(old).trained,true);
  await a.run("TrainingHistory.day('2026-11-30')");
  await a.edit(old,"offline old note");
  const rpc=client.rpc;
  requests.length=0;
  client.rpc=async(name,args)=>{
    const reply=await rpc(name,args);
    if(args.p_command?.kind==="push")throw Error("lost response");
    return reply;
  };
  await assert.rejects(a.sync(),/lost response/);
  assert.equal((await remote()).daily_logs_json[old].note,"offline old note");
  assert.ok(a.db.inventory().uploading);
  assert.equal((await a.run("TrainingHistory.maintain(true)")).days,0);
  a.db.close();
  client.rpc=rpc;
  const b=await mounted(a.again(),client);
  assert.equal(b.state().dailyLogs[old].note,"offline old note");
  assert.ok(b.db.inventory().uploading);
  await b.sync();
  assert.equal(b.db.inventory().uploading,false);
  assert.equal(b.db.cold(old),true);
  assert.equal(requests.filter(r=>r.cmd?.kind==="push").length,1);
  assert.equal((await remote()).daily_logs_json[old].note,"offline old note");
  b.db.close();
});
test("real V2 SQL: quick drafts sync, survive a restart and competing edits, and are consumed with the saved date",sql,async t=>{
  const {client,remote}=await database(t);
  const a=await seed(client,{[old]:log()});
  const name=today+":pull",key="gain-quick-draft-v1:"+uid+":"+name;
  async function draft(device,v,reps){
    const item={version:v,signature:"sample",stamp:JSON.stringify([["pull",0,"引体向上"]]),count:1,rows:[{reps}]};
    device.vault.storage.setItem(key,JSON.stringify(item));
    device.run("queueAutoSync('test draft')");await device.db.flush();
  }
  await draft(a,"1",7);
  assert.equal(a.state().quickDrafts[name].rows[0].reps,7);
  assert.equal(a.db.inventory().pendingDrafts,1);
  a.db.close();
  const b=await mounted(a.again(),client);
  assert.equal(b.state().quickDrafts[name].version,"1");
  await b.sync();
  const first=(await remote()).form_json.__quickDrafts;
  assert.equal(b.db.inventory().pendingDrafts,0);
  assert.equal(first[name].rows[0].reps,7);
  assert.ok(!JSON.stringify(first).includes(uid));
  const c=await mounted(environment(),client);await c.first();
  assert.equal(JSON.parse(c.vault.storage.getItem(key)).version,"1");
  c.context.draftKey=key;c.context.draftDay=today;
  await c.run("saveTrainingCheck(()=>{const logs=getDailyLogs();logs[draftDay]={date:draftDay,note:'kept'};"+
    "commitTrainingEntries(logs,{},{consumedDrafts:[{id:draftKey,version:'1'}]});})");
  await c.sync();
  assert.equal((await remote()).form_json.__quickDrafts[name],undefined);
  assert.equal((await remote()).daily_logs_json[today].note,"kept");
  await b.sync();
  assert.equal(b.vault.storage.getItem(key),null);
  await draft(b,"b2",8);await draft(c,"c2",10);
  await b.sync();
  assert.match(await c.sync().catch(e=>e.message),/核对|冲突/);
  assert.equal(c.state().quickDrafts[name].rows[0].reps,10);
  assert.equal((await remote()).form_json.__quickDrafts[name].rows[0].reps,8);
  assert.equal(c.db.inventory().conflicts,1);
  b.db.close();c.db.close();
  const d=await mounted(c.again(),client);
  assert.equal(d.db.inventory().safe,false,"do not clear during a blocked sync, even after reload");
  assert.equal(d.db.inventory().pendingDrafts,1);
  const controls={},lookup=d.context.document.getElementById;
  d.context.document.getElementById=id=>id.startsWith("storage")?(controls[id]??={}):null;
  d.run("TrainingHistory.renderStorage()");
  assert.equal(controls.storageClean.disabled,true);
  assert.match(controls.storagePending.textContent,/草稿变动 1 份 · 1 项待核对/);
  assert.match(controls.storageStatus.textContent,/同步冲突详情/);
  d.context.document.getElementById=lookup;
  const review=d.context.TrainingReview,check=await review.inspect();
  assert.match(check.items[0].title,/引体向上/);
  const preview=await review.preview(check.token,{[check.items[0].id]:"cloud"});
  await review.commit(preview.token);
  assert.equal(d.state().quickDrafts[name].rows[0].reps,8);
  assert.equal(d.db.inventory().pendingDrafts,0);
  assert.equal(d.db.inventory().conflicts,0);
  assert.equal(d.db.inventory().safe,true);
  d.db.close();
});
test("real V2 SQL: old-month edits, complete backup, media cleanup and restore are revision bound",sql,async t=>{
  const {client,requests,remote}=await database(t),img="data:image/png;base64,AAAA";
  const a=await seed(client,{[old]:log(),[today]:log(today)},{aiPetIcon:img,pageBackground:img});
  const rev=a.db.inventory().revision;
  assert.equal(a.db.cold(old),true);
  await a.run("cloudJournal('review-pending:'+testUser,{id:'test'})");
  await assert.rejects(a.run("TrainingHistory.maintain(true)"),/核对/);
  await a.run("cloudJournal('review-pending:'+testUser,null)");
  const initial=requests.length;
  const result=await a.run("TrainingHistory.maintain(true)");
  assert.equal(result.images,2);
  assert.equal(requests.length,initial);
  assert.equal(a.state().aiPetIcon,"");
  assert.equal((await remote()).form_json.__aiPetIcon,img);
  a.context.navigator.onLine=false;
  await assert.rejects(a.run("TrainingHistory.fullExport(appState.load())"),/离线/);
  await assert.rejects(a.run("TrainingHistory.day('2026-11-30')"),/离线/);
  assert.equal(a.db.cold(old),true);
  await a.edit(today,"note while offline");
  a.context.navigator.onLine=true;
  await a.sync();
  assert.equal((await remote()).form_json.__pageBackground,img);
  assert.equal((await remote()).form_json.__aiPetIcon,img);
  assert.ok(!requests.at(-1).cmd?.changes?.some(e=>["__pageBackground","__aiPetIcon"].includes(e.path[1])));
  const complete=await a.run("TrainingHistory.fullExport(appState.load())");
  assert.equal(complete.pageBackground,img);
  assert.equal(complete.dailyLogs[old].note,log().note);
  assert.equal(complete.dailyLogs[today].note,"note while offline");
  assert.ok(a.db.cold(old));
  a.run("originalFetch=fetchCloudSnapshot; fetchCloudSnapshot=async(...args)=>{const row=await originalFetch(...args);"+
    "await TrainingHistory.day('2026-11-30'); return row;}");
  await assert.rejects(a.run("TrainingHistory.fullExport(appState.load())"),/重新导出/);
  a.run("fetchCloudSnapshot=originalFetch");
  await a.run("TrainingHistory.maintain(true)");
  assert.ok(a.db.cold(old));
  await assert.rejects(a.db.acceptImages(rev,{__aiPetIcon:img}));
  a.run("paintPageBackground=updateBackgroundStatus=updateAiPetAvatar=()=>{}");
  await a.run("TrainingHistory.images()");
  assert.equal(a.state().aiPetIcon,img);
  assert.equal(a.state().pageBackground,img);
  complete.dailyLogs[old].note="explicit restore";
  a.context.backup=complete;
  await a.run("TrainingHistory.prepareImport(backup)");
  assert.equal(a.state().dailyLogs[old].note,log().note);
  a.run("appState.importSnapshot(backup,{source:'导入本地备份'});queueAutoSync('restore')");
  await a.db.flush();await a.sync();
  assert.equal((await remote()).daily_logs_json[old].note,"explicit restore");
  a.db.close();
});

test("archived stats and coach records keep ordering, last load, and body trends",()=>{
  const coach=require("../../coach-engine.js");
  const days={[old]:log()},e=days[old].exerciseEntries[0];
  days[old].sleep="7.5"; days[old].weight="64";
  e.sets=[{...e.sets[0]},{...e.sets[1],reps:8,externalLoadKg:6},{...e.sets[0],id:"last"}];
  const summary={[old]:{...summarize(old,days[old]),weight:64,sleep:7.5}};
  const full=coach.analyses(days,library,today);
  const reduced=coach.analyses({},library,today,Number,summary);
  assert.deepEqual(reduced,full);
  const book=(logs,index)=>workout.recordBook(core.observations(logs,library,null,index),"pull");
  assert.deepEqual(book({},summary),book(days));
  assert.deepEqual(coach.query("2026-11-30 练了什么",{library,logs:{},today},reduced,null,d=>summary[d]),
    coach.query("2026-11-30 练了什么",{library,logs:days,today},full));
});
test("real V2 SQL: a full fallback preserves cold days, removal requires a tombstone and refreshed summaries follow the server",sql,async t=>{
  const {client,remote,requests}=await database(t);
  const another="2026-10-03",logs={[old]:log(),[another]:log(another),[today]:log(today)};
  const a=await seed(client,logs);
  const b=await mounted(environment(),client);await b.first();
  await b.run("TrainingHistory.day('2026-11-30')");
  await b.edit(old,"remote changed");
  await b.sync();
  assert.equal(a.db.inventory().archived,2);
  await a.edit(today,"my offline change");
  const real=client.rpc;
  client.rpc=function(name,args){
    if(args.p_query?.kind==="pull")args={...args,p_query:{kind:"pull",base:null}};
    return real(name,args);
  };
  requests.length=0;
  await a.sync();
  assert.equal(requests[0].kind,"full");
  assert.ok(!requests.find(r=>r.cmd?.kind==="push").cmd.changes.some(x=>x.path.includes(old)||x.path.includes(another)));
  assert.equal((await remote()).daily_logs_json[old].note,"remote changed");
  assert.equal((await remote()).daily_logs_json[today].note,"my offline change");
  assert.equal(a.db.inventory().archived,2);
  client.rpc=real;
  assert.ok(b.state().dailyLogs[old],"month retained on the editing client");
  await b.run("removeDailyRecord('2026-11-30')");await b.db.flush();
  assert.equal(b.state().dailyLogs[old],undefined);
  assert.ok(b.state().recordDeletions["day:"+old]);
  const message=await b.sync();
  assert.match(message,/待核对/);
  assert.ok((await remote()).daily_logs_json[old],"keep the existing confirmation for removal of completed sets");
  const review=b.context.TrainingReview,check=await review.inspect();
  assert.equal(check.items.length,1);
  assert.equal(check.items[0].date,old);
  const preview=await review.preview(check.token,{[check.items[0].id]:"local"});
  await review.commit(preview.token);
  assert.equal((await remote()).daily_logs_json[old],undefined);
  assert.ok((await remote()).form_json.__recordDeletions["day:"+old]);
  await a.sync();
  assert.equal(a.db.cold(old),false);
  assert.equal(a.db.cold(another),true);
  assert.equal(a.state().dailyLogs[old],undefined);
  assert.equal((await remote()).daily_logs_json[another].note,log(another).note);
  a.db.close();b.db.close();
});
test("real V2 SQL: an existing legacy checkpoint is retired only after an exact durable upgrade",sql,async t=>{
  const {client,remote,requests}=await database(t);
  const logs={[today]:log(today)};
  const a=await seed(client,logs);
  const original=a.db.commonSnapshot().checkpoint;
  const mirror=JSON.stringify(a.state().dailyLogs);
  const e=environment();e.login();await e.vault.bootstrap();
  const v=e.vault.storage;
  for(const k of a.db.keys())v.setItem(k,a.vault.storage.getItem(k));
  const marker=JSON.parse(v.getItem(markerKey));
  assert.equal(v.getItem(logsKey),mirror);
  const s=e.again(),b=await mounted(s,client);
  b.context.orig=original;
  b.context.savedSlot="base:"+uid+":"+marker.slot;
  await b.run("cloudJournal(savedSlot,orig)");
  await b.run("cloudJournal('copy:'+testUser+':restore',{user:'recover'})");
  assert.equal(b.db.commonSnapshot(),null);
  assert.equal((await b.run("cloudJournal(savedSlot)")).version,original.version);
  requests.length=0;
  await b.sync();
  assert.ok(b.db.commonSnapshot()?.wire);
  assert.equal((await b.run("cloudJournal(savedSlot)")),null);
  assert.equal((await b.run("cloudJournal('copy:'+testUser+':restore')")).user,"recover");
  assert.equal((await remote()).daily_logs_json[today].note,logs[today].note);
  assert.equal(requests.filter(r=>r.kind==="write").length,0);
  b.db.close();
  const c=await mounted(b.again(),client);
  requests.length=0;
  await c.sync();
  assert.equal(requests[0].kind,"delta");
  c.db.close();a.db.close();
});
