"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const fs=require("node:fs");
const crypto=require("node:crypto").webcrypto;
const code=name=>fs.readFileSync(require("node:path").join(__dirname,"..","..",name),"utf8");
const authKey="sb-bzzbdchqrvwdaenydoqm-auth-token";
const pairing=uid=>"training-local-v1:"+uid;
function memory(){
  const map=new Map();
  return {
    get length(){return map.size;},key:i=>[...map.keys()][i]??null,
    getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k),
    snapshot:()=>[...map],clear:()=>map.clear()
  };
}
function login(disk,uid){
  if(uid)disk.setItem(authKey,JSON.stringify({access_token:"test-"+uid,user:{id:uid}}));
  else disk.removeItem(authKey);
}
function page(disk=memory(),tab=memory(),getUser){
  const listeners={};
  const context=vm.createContext({
    URL,URLSearchParams,crypto,console,AbortController,Response,setTimeout,clearTimeout,atob,btoa,
    fflate:require('../../vendor/fflate-0.8.2/fflate.js'),
    localStorage:disk,sessionStorage:tab,location:{href:"https://example.test/",reload(){}},
    history:{replaceState(){}},addEventListener:(type,cb)=>listeners[type]=cb,
    document:{addEventListener(){}},supabase:{
      createClient:(url,key,options)=>({auth:{
        getUser:getUser||async function(){
          const value=JSON.parse(options.auth.storage.getItem(authKey));
          return {data:{user:value?.user}};
        }
      }})
    }
  });
  context.window=context;
  vm.runInContext(code("training-vault.js"),context);
  return {disk,tab,listeners,v:context.TrainingVault,context,run:source=>vm.runInContext(source,context)};
}
test("guest and two accounts keep isolated records, drafts, session timers, checkpoints and pairing access",async()=>{
  const g=page(),{disk,tab}=g;
  await g.v.bootstrap();
  g.run("localStorage.setItem('gain-daily-logs','guest')");
  g.v.rememberGuest();
  login(disk,"A");
  const a=page(disk,tab);
  await a.v.bootstrap();
  assert.equal(a.v.uid,"A");
  assert.equal(a.v.user.id,"A");
  assert.equal(a.v.guest().getItem("gain-daily-logs"),"guest");
  assert.equal(a.v.storage.getItem("gain-daily-logs"),null);
  assert.equal(a.v.storage.getItem("supabase-auto-sync-enabled"),null);
  assert.throws(()=>g.v.storage.setItem("gain-daily-logs","late"),/存档/);
  a.run("localStorage.setItem('gain-daily-logs','A');sessionStorage.setItem('rest','A')");
  a.v.storage.setItem("gain-quick-draft-v1:A:1","A-draft");
  a.v.storage.setItem("gain-cloud-marker-v2","A-dirty");
  a.v.storage.setItem(pairing("A"),"A-pair");
  const base=a.v.journalKey("before-first-edit");
  assert.deepEqual([...a.run("Object.keys(localStorage)")],["gain-daily-logs","gain-quick-draft-v1:A:1","gain-cloud-marker-v2"]);
  assert.equal(a.v.storage.length,3);
  assert.equal(disk.getItem(pairing("A")),"A-pair");
  a.v.rememberGuest(); // From an account, switching cannot pass any guest data to B.
  login(disk,"B");
  const b=page(disk,tab);
  await b.v.bootstrap();
  assert.equal(b.v.uid,"B");
  assert.equal(b.v.guest(),null);
  assert.equal(b.v.session.getItem("rest"),null);
  assert.equal(b.v.storage.length,0);
  assert.throws(()=>b.v.storage.getItem(pairing("A")),/存档/);
  assert.notEqual(b.v.journalKey("before-first-edit"),base);
  b.v.storage.setItem("gain-daily-logs","B");
  assert.throws(()=>a.v.storage.setItem("late","ignored"),/存档/);
  assert.equal(a.v.storage.getItem("gain-daily-logs"),null);
  assert.throws(()=>a.v.authStorage.setItem(authKey,"late"),/存档/);
  login(disk,"A");
  const again=page(disk); // with a brand-new tab
  await again.v.bootstrap();
  assert.equal(again.v.uid,"A");
  assert.equal(again.v.guest().getItem("gain-daily-logs"),"guest");
  assert.equal(again.v.storage.getItem("gain-daily-logs"),"A");
  assert.equal(again.v.storage.getItem("gain-cloud-marker-v2"),"A-dirty");
  assert.equal(again.v.storage.getItem("gain-quick-draft-v1:A:1"),"A-draft");
  assert.equal(again.v.journalKey("before-first-edit"),base);
  assert.equal(a.v.active("A"),false,"A -> B -> A rejects the first login's callbacks");
});
function logsFixture(){
  return JSON.stringify({'2026-12-01':{note:'中文 💪',exerciseEntries:Array.from({length:32},(_,i)=>({
    id:'row-'+i,exerciseKey:'fl-tuck',sets:[{id:'s-'+i,status:'completed',durationSeconds:30}]
  }))}});
}
test("compact logs survive restart, a read-only MCP attach and a subsequent check without crossing profiles",async()=>{
  const disk=memory(),key='gain-daily-logs',text=logsFixture();
  login(disk,'A');
  const a=page(disk);
  await a.v.bootstrap();
  a.v.storage.setItem(key,text);
  a.v.storage.setItem('gain-account-loaded-v2','empty');
  const old=page(disk);
  await old.v.bootstrap();
  const physical=a.v.journalKey(key);
  assert.equal(disk.getItem(physical),text);
  assert.equal(a.v.compactDailyLogs(),true);
  assert.ok(disk.getItem(physical).length<text.length);
  assert.throws(()=>old.v.storage.setItem(key,'{}'),/存档/);
  assert.equal(a.v.storage.getItem(key),text);
  assert.equal(a.v.compactDailyLogs(),false);
  const next=page(disk);
  assert.equal((await next.v.bootstrap({preferLocal:true})).local,true);
  assert.equal(next.v.storage.getItem(key),text);
  const reader=page(disk);
  reader.v.mount('A',{attach:true,readOnly:true});
  assert.equal(reader.v.storage.getItem(key),text);
  assert.throws(()=>reader.v.compactDailyLogs(),/只读/);
  const updated=text.replace('30','29');
  next.v.storage.setItem(key,updated);
  assert.equal(reader.v.storage.getItem(key),updated);
  assert.ok(disk.getItem(physical).length<updated.length);
  login(disk,'B');
  const other=page(disk);
  await other.v.bootstrap();
  assert.equal(other.v.storage.getItem(key),null);
  assert.equal(reader.v.storage.getItem(key),null);
});
test("compact guest logs remain readable on import and a damaged stream cannot look like an empty day",async()=>{
  const {v,disk,tab}=page(),key='gain-daily-logs',text=logsFixture();
  await v.bootstrap();
  const physical=v.journalKey(key);
  v.storage.setItem(key,text);
  v.compactDailyLogs();
  v.rememberGuest();
  login(disk,'A');
  const account=page(disk,tab);
  await account.v.bootstrap();
  assert.equal(account.v.guest().getItem(key),text);
  const saved=disk.getItem(physical);
  disk.setItem(physical,saved.slice(0,-6)+'AAAAAA');
  assert.throws(()=>account.v.guest().getItem(key),/校验失败/);
});
test("an unsuccessful compact write preserves the original JSON",async()=>{
  const {v,disk}=page(),key='gain-daily-logs',text=logsFixture();
  await v.bootstrap();
  v.storage.setItem(key,text);
  const put=disk.setItem;
  disk.setItem=(k,t)=>{if(k.endsWith(key))throw new DOMException('full','QuotaExceededError');put(k,t);};
  assert.throws(()=>v.compactDailyLogs(),{name:'QuotaExceededError'});
  assert.equal(v.storage.getItem(key),text);
});
test("local startup only reopens the initialized current account outside OAuth",async()=>{
  const disk=memory(),tab=memory();
  login(disk,"A");
  const a=page(disk,tab);
  await a.v.bootstrap();
  const unavailable=async()=>({error:{status:503}});
  const boot=p=>p.v.bootstrap({preferLocal:true});
  await assert.rejects(boot(page(disk,tab,unavailable)),/验证账号/);
  a.v.storage.setItem("gain-cloud-marker-v2",JSON.stringify({vault:true,owner:"A",version:"saved"}));
  a.v.storage.setItem("notes","本机训练");
  const offline=page(disk,tab,unavailable);
  await boot(offline);
  assert.equal(offline.v.localStartup,true);
  assert.equal(offline.v.storage.getItem("notes"),"本机训练");
  offline.v.storage.setItem("notes","离线修改");
  const callback=page(disk,tab,unavailable);
  callback.context.location.search="?code=test";
  await assert.rejects(boot(callback),/验证账号/);
  const again=page(disk,tab,unavailable);
  await boot(again);
  assert.equal(again.v.storage.getItem("notes"),"离线修改");
  login(disk,"B");
  assert.equal(again.v.storage.getItem("notes"),null);
  await assert.rejects(boot(page(disk,tab,unavailable)),/验证账号/);
});
test("cached owner checks still reject changed account mappings and invalid credentials on every read",async()=>{
  const disk=memory();
  login(disk,"A");
  const {v}=page(disk);
  await v.bootstrap();
  v.storage.setItem("notes","training");
  const key="training-vault-v1:account:A",mapping=disk.getItem(key);
  assert.equal(v.storage.getItem("notes"),"training");
  disk.setItem(key,JSON.stringify({uid:"A",id:"a-aaaa"}));
  assert.equal(v.storage.getItem("notes"),null);
  disk.setItem(key,mapping);
  disk.setItem(authKey,JSON.stringify({user:{id:"A"}}));
  assert.equal(v.storage.getItem("notes"),null);
  login(disk,"A");
  assert.equal(v.storage.getItem("notes"),"training");
  disk.removeItem(authKey);
  assert.deepEqual(Object.keys(v.storage),[]);
});
test("a failed login never mounts a cached profile, and temporary guest recovery requires authentication",async()=>{
  const disk=memory(),tab=memory();
  login(disk,"A");
  const a=page(disk,tab);
  await a.v.bootstrap();
  a.v.storage.setItem("account","A");
  const fail=page(disk,tab,async()=>({error:{status:503}}));
  const before=disk.snapshot();
  await assert.rejects(fail.v.bootstrap(),/验证账号/);
  assert.equal(fail.v.storage.length,0);
  assert.deepEqual(before,disk.snapshot());
  fail.v.newGuest();
  const g=page(disk,tab);
  await g.v.bootstrap();
  assert.equal(g.v.temporary,true);
  assert.equal(g.v.uid,"");
  assert.equal(g.v.storage.getItem("account"),null);
  assert.equal(g.v.storage.getItem(authKey),null);
  g.v.storage.setItem("gain-daily-logs","temp");
  const first=g.v.id;
  g.v.newGuest();
  const second=page(disk,tab);
  await second.v.bootstrap();
  assert.equal(second.v.storage.getItem("account"),null);
  second.v.storage.setItem("gain-daily-logs","more");
  second.v.resume();
  const again=page(disk,tab);
  await again.v.bootstrap();
  assert.equal(again.v.uid,"A");
  assert.equal(again.v.storage.getItem("account"),"A");
  assert.equal(again.v.guests().length,2);
  assert.equal(again.v.guest(first).getItem("gain-daily-logs"),"temp");
  again.v.continueGuest(first);
  const reopened=page(disk,tab);
  await reopened.v.bootstrap();
  assert.equal(reopened.v.uid,"");
  assert.equal(reopened.v.storage.getItem("gain-daily-logs"),"temp");
  reopened.v.rememberGuest();
  login(disk,"B");
  const other=page(disk,tab);
  other.context.location.hash="#access_token=fixture";
  await other.v.bootstrap();
  assert.equal(other.v.uid,"B");
  assert.equal(other.v.guest(),null,"continuing A's guest copy must not transfer it to a B login");
});
test("legacy ownership is never guessed, private credentials and other UID drafts cannot enter the migration view",async()=>{
  const disk=memory();
  disk.setItem("gain-tracker-form","old");
  disk.setItem("gain-quick-draft-v1:B:2026","foreign");
  disk.setItem("gain-ai-settings","excluded");
  disk.setItem("gain-training-v3-backup","excluded");
  disk.setItem("gain-cloud-marker-v2",JSON.stringify({owner:"A"}));
  login(disk,"B");
  const b=page(disk);
  await b.v.bootstrap();
  assert.equal(b.v.legacy(),null);
  assert.equal(b.v.storage.getItem("gain-tracker-form"),null);
  login(disk,"A");
  const a=page(disk);
  await a.v.bootstrap();
  const vault=a.v,old=vault.legacy();
  assert.equal(old.getItem("gain-tracker-form"),"old");
  assert.equal(old.getItem(authKey),null);
  assert.equal(old.getItem("gain-quick-draft-v1:B:2026"),null);
  assert.equal(old.getItem("gain-ai-settings"),null);
  assert.equal(old.getItem("gain-training-v3-backup"),null);
  assert.equal(old.setItem,undefined);
  assert.equal(vault.storage.getItem("gain-tracker-form"),null);
  disk.setItem("gain-cloud-marker-v2",JSON.stringify({owner:"B"}));
  assert.throws(()=>old.getItem("gain-tracker-form"),/存档/);
  assert.equal(disk.getItem("gain-tracker-form"),"old");
});
test("logout opens an empty guest, clearing a local profile rotates only its own ID",async()=>{
  const disk=memory();
  for(const uid of ["B","A"]){
    login(disk,uid);
    const {v}=page(disk);
    await v.bootstrap();
    v.storage.setItem("record",uid);
  }
  const {v}=page(disk);
  await v.bootstrap();
  const old=v.id;
  await assert.rejects(v.removeLocal("B"),/存档/);
  await v.removeLocal("A");
  const wiped=page(disk);
  await wiped.v.bootstrap();
  assert.notEqual(wiped.v.id,old);
  assert.equal(wiped.v.storage.length,0);
  assert.equal(wiped.v.uid,"");
  assert.equal(wiped.v.temporary,true);
  wiped.v.storage.setItem("active-plan-day","1");
  wiped.v.resume();
  const fresh=page(disk,wiped.tab);
  await fresh.v.bootstrap();
  assert.equal(fresh.v.uid,"A");
  assert.equal(fresh.v.guest(),null);
  assert.notEqual(fresh.v.id,old);
  login(disk,null);
  fresh.v.switchTo("");
  const guest=page(disk);
  await guest.v.bootstrap();
  assert.equal(guest.v.uid,"");
  assert.equal(guest.v.storage.length,0);
  login(disk,"B");
  const b=page(disk);
  await b.v.bootstrap();
  assert.equal(b.v.storage.getItem("record"),"B");
});
test("read-only MCP pages attach to an active UID only and cannot create, mutate, clear, or switch its archive",async()=>{
  const disk=memory();
  const missing=page(disk);
  assert.throws(()=>missing.v.mount("A",{attach:true,readOnly:true}),/存档/);
  assert.equal(disk.length,0);
  login(disk,"A");
  const a=page(disk);
  await a.v.bootstrap();
  a.v.storage.setItem("record","A");
  const before=disk.snapshot(),read=page(disk);
  read.v.mount("A",{attach:true,readOnly:true});
  assert.equal(read.v.storage.getItem("record"),"A");
  assert.throws(()=>read.v.storage.clear(),/只读/);
  assert.throws(()=>read.v.storage.setItem("record","wrong"),/只读/);
  assert.throws(()=>read.v.newGuest(),/存档/);
  assert.throws(()=>page(disk).v.mount("B",{attach:true,readOnly:true}),/存档/);
  await assert.rejects(read.v.removeLocal("A"),/存档/);
  assert.deepEqual(before,disk.snapshot());
  login(disk,"B");
  read.listeners.storage({key:authKey,newValue:disk.getItem(authKey)});
  assert.equal(read.v.storage.getItem("record"),null);
  assert.equal(read.v.active("A"),false);
});

test("the vendored SDK verifies the current account before mounting and never contacts a real project",async()=>{
  const {v,disk,context}=page();
  const user={id:"A",aud:"authenticated"};
  const session={user,access_token:"access-test",refresh_token:"refresh-test",expires_at:Math.floor(Date.now()/1000)+600};
  disk.setItem(authKey,JSON.stringify(session));
  const calls=[];
  Object.assign(context,{
    TextEncoder,TextDecoder,Headers,Request,AbortSignal,atob,btoa,clearInterval,setInterval,navigator:{},
    addEventListener(){},removeEventListener(){},WebSocket,
    fetch:async(url,opts)=>{
      calls.push(url);
      assert.equal(new Headers(opts.headers).get("authorization"),"Bearer access-test");
      return Response.json(user);
    }
  });
  context.document.visibilityState="hidden";
  vm.runInContext(code("vendor/supabase-js/supabase-2.120.1.js"),context);
  const result=await v.bootstrap();
  await result.client.auth.stopAutoRefresh();
  assert.equal(result.user.id,"A");
  assert.equal(v.storage.getItem(authKey),JSON.stringify(session));
  assert.equal(v.storage.length,0);
  assert.equal(calls.length,1);
  assert.ok(calls[0].endsWith("/auth/v1/user"));
  assert.equal(v.active("A"),true);
});
test("delayed account verification cannot expose a stale copy or adopt a different account",async()=>{
  const disk=memory();
  login(disk,"A");
  let release;
  const pending=page(disk,memory(),()=>new Promise(resolve=>{release=resolve;}));
  const request=pending.v.bootstrap();
  await new Promise(resolve=>setImmediate(resolve));
  login(disk,"B");
  const active=page(disk);
  await active.v.bootstrap();
  active.v.storage.setItem("B","private");
  release({data:{user:{id:"A"}}});
  await assert.rejects(request,/存档/);
  assert.equal(pending.v.storage.getItem("B"),null);
  assert.equal(active.v.active("B"),true);
});
test("new MCP writes preserve untouched columns, enforce the owner/receipt and stop before direct updates on an old database",async()=>{
  const src=code("mcp-page.js"),work=code("mcp-workout.js");
  const commit=work.slice(work.indexOf("  async function commit("),work.indexOf("  function getQuick("));
  const save=src.slice(src.indexOf("  async function saveRevision("),src.indexOf("  status(saved?"));
  const calls=[];
  const ctx=vm.createContext({
    storage:{},readOnly:false,uid:"A",cloudAccount:"A",trainingRecords:{run:fn=>fn()},ui:{editing:()=>false},
    signedIn:()=>true,redraw(){},verifyCloudTrainingWrite(){},cloneAppStateValue:x=>x,
    autoSyncInFlight:false,localStorage:{getItem:()=>JSON.stringify({owner:'A',version:'v1',epoch:'old'})},C:{persistBackup(){}},batchKeys:()=>[],crypto,
    fail:msg=>{throw Error(msg);},
    window:{TrainingVault:{},TrainingCloudTransport:{push:async info=>{
      calls.push(info);
      return {ok:true,receipt:{operationId:info.operationId}};
    }}}
  });
  const api=vm.runInContext("(()=>{"+commit+save+";return {commit,saveRevision}})()",ctx);
  const row={id:12,user_id:"A",cloud_v2:{epoch:"old",version:1},form_json:{__updatedAt:"2026-12-12T10:00:00Z"},
    history_json:[{historical:true}],plan_checks_json:{existing:true},daily_logs_json:{},plan_template_json:{days:[]},
    updated_at:"2026-12-12T10:00:00Z",irrelevant:"must not be sent"};
  let applied=0;
  const request={row,stamp:"2026-12-13T10:00:00Z",backup:[],fields:{__tempDailyPlanOverrides:{}},
    columns:{plan_checks_json:{changed:true}},guard:()=>true,apply:()=>applied++,
    io:{uid:"A",client:{from(){assert.fail("must not write through app_state");}},
      canWrite:async()=>true,saveRevision:api.saveRevision,read:async()=>calls.at(-1).row}};
  await api.commit(request);
  assert.equal(applied,1);
  assert.equal(calls[0].previous,row);
  assert.equal(calls[0].row.plan_checks_json.changed,true);
  assert.equal(calls[0].row.history_json[0].historical,true);
  assert.equal("irrelevant" in calls[0].row,false);
  assert.equal("cloud_v2" in calls[0].row,false);
  assert.equal(calls[0].operationId,calls[0].row.form_json.__syncRevision);
  await assert.rejects(api.commit({...request,row:{...row,cloud_v2:null}}),/云端尚未完成升级/);
  await assert.rejects(api.commit({...request,row:{...row,cloud_v2:{epoch:"other",version:2}}}),/存档代次/);
  ctx.readOnly=true;
  await assert.rejects(api.commit(request),/未提交/);
  assert.equal(calls.length,1);
  assert.equal(applied,1);
});

test("vendored browser OAuth consumes the callback once, binds the verified guest source and leaves old global data untouched",async()=>{
  const disk=memory(),tab=memory(),g=page(disk,tab);
  await g.v.bootstrap();
  g.v.storage.setItem("gain-tracker-form","guest");
  g.v.rememberGuest();
  disk.setItem("gain-tracker-form","legacy");
  const {v,context}=page(disk,tab);
  const requested=[];
  const location=new URL("https://example.test/#access_token=fixture-user-token&refresh_token=fixture-refresh&expires_in=3600&token_type=bearer");
  Object.assign(context,{
    TextEncoder,TextDecoder,Headers,Request,AbortSignal,atob,btoa,clearInterval,setInterval,navigator:{},
    location,addEventListener(){},removeEventListener(){},WebSocket,
    fetch:async(url,opts)=>{
      requested.push(url);
      assert.equal(new Headers(opts.headers).get("authorization"),"Bearer fixture-user-token");
      return Response.json({id:"A",aud:"authenticated"});
    }
  });
  context.document.visibilityState="hidden";
  vm.runInContext(code("vendor/supabase-js/supabase-2.120.1.js"),context);
  const {client}=await v.bootstrap();
  await client.auth.stopAutoRefresh();
  assert.equal(v.active("A"),true);
  assert.equal(location.hash,"");
  assert.equal(v.guest().getItem("gain-tracker-form"),"guest");
  assert.equal(v.legacy().getItem("gain-tracker-form"),"legacy");
  assert.equal(v.storage.getItem("gain-tracker-form"),null);
  assert.ok(requested.length>=1&&requested.every(url=>url.endsWith("/auth/v1/user")));
});
test("read-only MCP boot uses only a verified existing profile and makes no pairing, cloud writes or training changes",async()=>{
  const disk=memory();
  const session={user:{id:"mock"},access_token:"access-test",refresh_token:"refresh-test",expires_at:Math.floor(Date.now()/1000)+600};
  disk.setItem(authKey,JSON.stringify(session));
  const main=page(disk);
  await main.v.bootstrap();
  main.v.storage.setItem("gain-tracker-form","A");
  const {v,context}=page(disk);
  const calls=[],elements={},before=disk.snapshot();
  Object.assign(context,{
    TextEncoder,TextDecoder,Headers,Request,AbortSignal,atob,btoa,clearInterval,setInterval,navigator:{},
    top:context,self:context,location:new URL("https://example.test/mcp.html?readonly=1"),
    addEventListener(){},removeEventListener(){},WebSocket,
    fetch:async(url,opts)=>{
      calls.push(url);
      assert.equal(new Headers(opts.headers).get("authorization"),"Bearer access-test");
      assert.ok(url.endsWith("/auth/v1/user"));
      return Response.json(session.user);
    }
  });
  Object.assign(context.document,{visibilityState:"hidden",getElementById:id=>elements[id]??={},
    querySelector:()=>({}),querySelectorAll:()=>[]});
  for(const file of ["training-cloud-transport.js","vendor/supabase-js/supabase-2.120.1.js","training-plan-view.js",
    "training-core.js","mcp-plan.js","mcp-week.js","training-inspection.js","mcp-page.js"]){
    await vm.runInContext(code(file),context);
  }
  assert.equal(v.active("mock"),true);
  assert.equal(v.storage.getItem("gain-tracker-form"),"A");
  assert.equal(elements.status.textContent,"未配对");
  assert.throws(()=>v.switchTo(""),/存档/);
  assert.equal(calls.length,1);
  assert.deepEqual(disk.snapshot(),before);
});
