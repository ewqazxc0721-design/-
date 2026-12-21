"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {cloudTable}=require("./cloud-fixture");

const tick=()=>new Promise(resolve=>setImmediate(resolve));
function pending(){
  let finish;
  const promise=new Promise(resolve=>{finish=resolve;});
  return {promise,finish};
}

// Entirely in-memory clocks, DOM, storage, auth and cloud. A simulated tab may
// resume its old callback even when its AbortSignal has been ignored.
async function fixture(){
  const {setup}=await import("../../training-mcp/test/fixture.mjs");
  const {run}=setup({different:true});
  const c=run("globalThis"),db=cloudTable(),timers=new Map();
  const el=id=>c.document.getElementById(id);
  c.demoClient=db.client;
  c.setTimeout=(fn,ms)=>{const key={};timers.set(key,{fn,ms});return key;};
  c.clearTimeout=key=>timers.delete(key);
  c.localStorage.setItem("supabase-auto-sync-enabled","1");
  c.window.TrainingEnhancements=undefined;
  run('sb=demoClient;cloudAccount="tester"');
  async function fire(ms){
    await tick();
    const pair=[...timers].find(([,timer])=>timer.ms===ms);
    assert.ok(pair,"missing timer for "+ms+"ms");
    timers.delete(pair[0]);
    pair[1].fn();
    await tick();
  }
  return {c,db,run,el,fire,timers};
}

test("an expired lock cannot enter sync later, buttons recover, the next manual sync can run",async()=>{
  const {c,db,run,el,fire}=await fixture();
  let callback,signal,count=0;
  c.navigator.locks={request:(_,options,task)=>{
    callback=task;signal=options.signal;return pending().promise;
  }};
  c.syncProbe=async()=>{count++;return "已检查";};
  run("syncCloudAccount=syncProbe");
  const waiting=run('resolveAutoSyncState("等待其他页面",{manual:true})');
  assert.ok(el("cloudSyncBtn").disabled);
  await fire(6000);
  assert.equal(await waiting,false);
  assert.equal(signal.aborted,true);
  assert.equal(el("cloudSyncBtn").disabled,false);
  assert.equal(run("autoSyncInFlight"),false);
  assert.match(el("cloudSyncHint").textContent,/等待其他页面/);
  await callback();
  assert.equal(count,0);
  assert.equal(db.attempts+db.reads,0);
  c.navigator.locks.request=(_,options,task)=>task();
  assert.equal(await run('resolveAutoSyncState("重新检查",{manual:true})'),true);
  assert.equal(count,1);
});

test("holding an acquired lock has no queue timeout and releases it on completion",async()=>{
  const {c,run,timers}=await fixture();
  const gate=pending();
  let released=false;
  c.navigator.locks={request:async(_,opts,task)=>{
    try{return await task();}finally{released=true;}
  }};
  c.task=()=>gate.promise;
  const busy=run("withCloudSyncLock(task,50)");
  await tick();
  assert.ok(![...timers.values()].some(timer=>timer.ms===50));
  assert.equal(released,false);
  gate.finish("verified");
  assert.equal(await busy,"verified");
  assert.ok(released);
});

test("a stalled auth request releases the browser lock and late verification cannot start sync",async()=>{
  const {c,db,run,el,fire}=await fixture();
  const delayed=pending(),verified=c.demoClient.auth.getUser;
  let locks=0,syncs=0;
  c.demoClient.auth.getUser=()=>delayed.promise;
  c.navigator.locks={request:async(_,options,task)=>{
    locks++;
    try{return await task();}finally{locks--;}
  }};
  c.syncProbe=async()=>{syncs++;return "已检查";};
  run("syncCloudAccount=syncProbe");
  const waiting=run('resolveAutoSyncState("等待验证",{manual:true})');
  await fire(14000);
  assert.equal(await waiting,false);
  assert.match(el("cloudSyncHint").textContent,/验证.*超时/);
  assert.equal(el("cloudSyncBtn").disabled,false);
  assert.equal(locks,0);
  c.demoClient.auth.getUser=verified;
  assert.equal(await run('resolveAutoSyncState("重试",{manual:true})'),true);
  delayed.finish({data:{user:{id:"old"}}});
  await tick();
  assert.deepEqual([locks,syncs,db.attempts,run("cloudAccount")],[0,1,0,"tester"]);
});

test("an auth response hanging after headers is cancelled without leaving the SDK promise pending",async()=>{
  const {c,run,fire}=await fixture();
  c.Response=Response;
  let signal;
  c.fetch=async(url,init)=>{
    signal=init.signal;
    return {status:200,body:{},arrayBuffer:()=>pending().promise};
  };
  const checked=assert.rejects(run('cloudTransport(SUPABASE_URL+"/auth/v1/user")'),/验证.*超时/);
  await fire(12000);
  await checked;
  assert.ok(signal.aborted);
});

test("blocked or timed-out IndexedDB opens fail closed and late connections cannot write",async()=>{
  for(const blocked of [false,true]){
    const {c,db,run,fire}=await fixture();
    let closed=0,mutated=0,aborted=0;
    const open={result:{close(){closed++;},transaction(){mutated++;},createObjectStore(){mutated++;}},
      transaction:{abort(){aborted++;}}};
    c.window.indexedDB={open:()=>open};
    const checked=assert.rejects(run('cloudJournal("mock",{id:1})'),blocked?/占用/:/打开本机同步版本库超时/);
    if(blocked)open.onblocked();else await fire(8000);
    await checked;
    open.onupgradeneeded();
    open.onsuccess();
    assert.deepEqual([aborted,closed,mutated,db.attempts],[1,1,0,0]);
  }
});

test("expired IndexedDB transaction aborts before a delayed keepExisting insert",async()=>{
  const {c,run,fire}=await fixture();
  let writes=0,closed=0,aborted=0;
  const lookup={};
  const tx={objectStore:()=>({get:()=>lookup,put:()=>writes++}),abort(){aborted++;}};
  const open={result:{transaction:()=>tx,close(){closed++;}}};
  c.window.indexedDB={open:()=>open};
  const checked=assert.rejects(run('cloudJournal("mock",{id:1},{keepExisting:true})'),/保存本机同步版本超时/);
  open.onsuccess();
  await fire(10000);
  await checked;
  lookup.onsuccess();
  assert.deepEqual([aborted,closed,writes],[1,1,0]);
});

test("a stalled read gets one bounded fresh SELECT and ignores the late result",async()=>{
  const {c,db,run,fire}=await fixture();
  const old=pending();
  let reads=0;
  const signals=[];
  c.demoClient.from=()=>({
    select(){return this;},eq(){return this;},limit(){return this;},
    abortSignal(signal){
      signals.push(signal);
      return ++reads===1?old.promise:Promise.resolve({data:[],error:null});
    }
  });
  const incoming=run('cloudSync.pullSnapshot({userId:"tester"})');
  await fire(8000);
  const result=await incoming;
  assert.equal(reads,2);
  assert.ok(signals[0].aborted&&!signals[1].aborted);
  assert.equal(result.missing,true);
  old.finish({data:[{malformed:true}]});
  await tick();
  assert.equal(db.attempts,0);
  assert.equal(run("cloudSync.getStatus().phase"),"missing");
});

test("transient transport errors are retried once, but authorization and malformed data never are",async()=>{
  for(const [reply,count,ok] of [
    [{error:{message:"TypeError: Failed to fetch"},status:0},2,true],
    [{error:{message:"busy"},status:503},2,true],
    [{error:{message:"expired"},status:401},1,false],
    [{data:null},1,false],
    [{data:[{bad:true}]},1,false]
  ]){
    const {c,run}=await fixture();
    let reads=0;
    c.demoClient.from=()=>({
      select(){return this;},eq(){return this;},limit(){return this;},
      abortSignal(){return ++reads===1?reply:{data:[]};}
    });
    const request=run('fetchCloudSnapshot("tester")');
    if(ok)assert.equal(await request,null);else await assert.rejects(request);
    assert.equal(reads,count);
  }
});

test("the parent read deadline cancels the second attempt and no late result can initiate a write",async()=>{
  const {db,run,fire}=await fixture();
  const delayed=pending();
  db.onRead=()=>delayed.promise;
  const request=run('cloudSync.pushSnapshot({userId:"tester"})');
  const checked=assert.rejects(request,{name:"TimeoutError"});
  await fire(8000);
  await fire(60000);
  await checked;
  delayed.finish();
  await tick();
  assert.deepEqual([db.reads,db.attempts],[2,0]);
  assert.match(run("cloudSync.getStatus().error"),/读取云端训练数据超时/);
});

test("a write timeout stops late schema fallback and cannot automatically submit again",async()=>{
  const {c,run,fire}=await fixture();
  const delayed=pending();
  let attempts=0;
  c.demoClient.from=()=>({
    insert(){return this;},select(){return this;},eq(){return this;},limit(){return this;},
    abortSignal(){attempts++;return delayed.promise;}
  });
  const request=run('withCloudOperationTimeout(signal=>createSupabaseCloudAdapter().pushSnapshot({userId:"tester",snapshot:appState.load(),updatedAt:new Date().toISOString(),signal}),"Cloud push",4000)');
  const checked=assert.rejects(request,{name:"TimeoutError"});
  await fire(4000);
  await checked;
  delayed.finish({error:{code:"PGRST204",message:"Could not find the 'plan_template_json' column of 'app_state' in the schema cache"}});
  await tick();
  assert.equal(attempts,1);
});

test("download progress extends the stall timer but cannot exceed the outer deadline",async()=>{
  const {c,run,fire,timers}=await fixture();
  const delayed=pending(),outer=new AbortController();
  c.outer=outer.signal;c.download=signal=>{c.running=signal;return delayed.promise;};
  const task=run('withCloudOperationTimeout(download,"云端数据",8000,outer,15000)');
  await tick();
  run("cloudReadActivity.get(running)()");
  assert.ok(!Array.from(timers.values()).some(t=>t.ms===8000));
  assert.ok(Array.from(timers.values()).some(t=>t.ms===15000));
  const result=assert.rejects(task,/中断/);
  await fire(15000);
  await result;
  assert.equal(c.running.aborted,true);
  assert.equal(run("cloudReadActivity.has(running)"),false);
  delayed.finish("late");
});

test("foreground polling respects automatic sync, connectivity and pending local edits",async()=>{
  const {c,run,timers}=await fixture();
  let checks=0;
  c.check=()=>{checks++;};
  run("cloudReady=true;resolveAutoSyncState=check");
  c.document.visibilityState="hidden";
  run("pollCloudVersion()");
  c.document.visibilityState="visible";
  c.navigator.onLine=false;
  run("pollCloudVersion()");
  c.navigator.onLine=true;
  run("setAutoSyncEnabled(false);pollCloudVersion()");
  run("setAutoSyncEnabled(true);autoSyncInFlight=true;pollCloudVersion();autoSyncInFlight=false");
  assert.equal(checks,0);
  run("pollCloudVersion()");
  assert.equal(checks,1);
  run('scheduleCloudCheck("本机修改",1500);pollCloudVersion()');
  assert.equal(checks,1);
  assert.ok(Array.from(timers.values()).some(t=>t.ms===1500));
});

test("focus does not queue another cloud read during sync and stale timeout text is cleared immediately",async()=>{
  const {c,run,el,timers}=await fixture();
  const wait=pending();
  c.hold=()=>wait.promise;
  run("cloudReady=true;syncCloudAccount=hold;setCloudHint('Cloud pull timed out after 20000ms')");
  const task=run('resolveAutoSyncState("自动同步检查")');
  await tick();
  assert.doesNotMatch(el("cloudSyncHint").textContent,/timed out/);
  run('scheduleCloudCheck("返回前台");scheduleCloudCheck("返回页面")');
  assert.equal(run('autoSyncQueuedWhileInFlight'),false);
  assert.ok(!Array.from(timers.values()).some(t=>t.ms===120));
  wait.finish("完成");
  await task;
  run('scheduleCloudCheck("返回页面")');
  assert.ok(!Array.from(timers.values()).some(t=>t.ms===120));
  run('scheduleCloudCheck("本机有新训练",1500);scheduleCloudCheck("返回前台")');
  assert.ok(Array.from(timers.values()).some(t=>t.ms===1500));
});
