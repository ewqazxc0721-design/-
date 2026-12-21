import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const source=name=>readFileSync(new URL('../../'+name,import.meta.url),'utf8');
const page=source('mcp-page.js');
const part=page.slice(page.indexOf('  async function read('),page.indexOf('  status(saved?'));
const raw={id:1,user_id:'mock',form_json:{__syncRevision:'revision-a'}};
const never=new Promise(()=>{});
function setup(delay='none'){
  const flags={reads:0,created:0,terminated:0,stalled:delay};
  const env=vm.createContext({
    AbortController,Date,window:{},localStorage:{getItem:()=>null},
    setTimeout:fn=>setTimeout(fn,18),clearTimeout,
    fetch:async(_,params)=>{
      flags.signal=params.signal;
      if(flags.stalled==='library')return never;
      return {json:async()=>({actions:[{}]})};
    },
    Worker:class{
      constructor(){
        flags.created++;
        if(flags.stalled!=='worker')queueMicrotask(()=>this.onmessage({data:{value:'verified'}}));
      }
      terminate(){flags.terminated++;}
    }
  });
  vm.runInContext(source('training-inspection.js'),env);
  const {query,bounded}=env.window.TrainingInspection;
  const inspect=()=>query({
    uid:'mock',
    authorised:()=>flags.stalled==='auth'?never:true,
    read:(signal,prior)=>{
      flags.reads++;
      if(flags.stalled===(prior?'after':'raw')){
        flags.readSignal=signal;
        return never;
      }
      if(prior&&flags.stalled==='changed')return {...raw,form_json:{__syncRevision:'revision-b'}};
      return raw;
    }
  },'integrity');
  return {inspect,bounded,flags,env};
}

test('diagnostics bound all network and worker waits, clean up, and accept a fresh request',async()=>{
  for(const step of ['auth','raw','library','worker','after']){
    const {inspect,flags}=setup(step);
    await assert.rejects(inspect(),/超时/,step);
    if(flags.readSignal)assert.equal(flags.readSignal.aborted,true,step);
    if(step==='library')assert.equal(flags.signal.aborted,true);
    assert.equal(flags.terminated,flags.created,step);
    flags.stalled='none';
    assert.equal(await inspect(),'verified',step);
    assert.equal(flags.created,flags.terminated,step);
  }
  const {inspect}=setup('changed');
  await assert.rejects(inspect(),/发生变化/);
});

test('the verification read requests only present version columns, checks owner and supports legacy rows',async()=>{
  const {env}=setup();
  let fields,received,owner='mock';
  Object.assign(env,{
    uid:'mock',fail:message=>{throw Error(message);},
    client:{from(){return {
      select(value){fields=value;return this;},eq(){return this;},limit(){return this;},
      abortSignal(signal){received=signal;return {data:[{user_id:owner,id:1,form_stamp:null,sync_revision:'revision-a'}]};}
    };}}
  });
  const read=vm.runInContext('(()=>{'+part+';return read})()',env);
  const {signal}=new AbortController();
  const row=await read(signal,raw);
  assert.equal(received,signal);
  assert.equal(fields,'user_id,id,form_stamp:form_json->>__updatedAt,sync_revision:form_json->>__syncRevision');
  assert.equal(row.form_json.__syncRevision,'revision-a');
  await read(signal,{...raw,updated_at:'stamp'});
  assert.match(fields,/id,updated_at,/);
  owner='switched';
  await assert.rejects(read(signal,raw),/当前账号/);
});

test('late authorisation cannot start a write after a timeout, even if the SDK ignores abort',async()=>{
  const {env,bounded}=setup();
  let writes=0,reported=0,grant,runPromise;
  Object.assign(env,{
    live:true,uid:'mock',get:()=>({version:2}),client:{},
    authorised:()=>++reported<3||new Promise(resolve=>{grant=resolve;}),
    fail:message=>{throw Error(message);}
  });
  env.window.TrainingLive={run:async(job,io)=>{
    if(await io.canWrite())writes++;
  }};
  const run=vm.runInContext('(()=>{'+part+';return run})()',env);
  const job={action:'record',args:{preview:false}};
  await assert.rejects(bounded((signal,check)=>{
    runPromise=run(job,'device',signal,check);
    return runPromise;
  },3000,'请求超时'),/超时/);
  grant(true);
  await assert.rejects(runPromise,/超时/);
  assert.equal(writes,0);
});

test('paused tabs check elapsed wall time before doing any work',async()=>{
  const {bounded}=setup();
  let calls=0;
  await assert.rejects(bounded(()=>calls++,-1,'过期'),/过期/);
  assert.equal(calls,0);
  const cancel=new AbortController();
  cancel.abort();
  await assert.rejects(bounded(()=>calls++,500,'已取消',cancel.signal),/已取消/);
  assert.equal(calls,0);
});

test('a slow write is cancelled once with no replay and no late follow-up read',async()=>{
  const {bounded,env}=setup();
  let sent=0,followup=0,signalUsed,release;
  const auth=async()=>true;
  const edits=source('mcp-workout.js');
  const commitSource=edits.slice(edits.indexOf('  async function commit('),edits.indexOf('  function getQuick('));
  Object.assign(env,{
    crypto:{randomUUID:()=> 'revision-b'},cloudAccount:'mock',ui:{editing:()=>false},
    trainingRecords:{busy:false},autoSyncInFlight:false,C:{persistBackup(){}},batchKeys:()=>[],
    fail:message=>{throw Error(message);}
  });
  const commit=vm.runInContext('(()=>{'+commitSource+';return commit})()',env);
  const client={from:()=>({
    update(){return this;},eq(){return this;},abortSignal(signal){signalUsed=signal;return this;},
    select(){sent++;return new Promise(resolve=>{release=resolve;});}
  })};
  let running;
  await assert.rejects(bounded((signal,check)=>{
    running=commit({row:{...raw,form_json:{__updatedAt:'2026-12-15T00:00:00Z'}},
      io:{uid:'mock',canWrite:auth,read:()=>{followup++;},client,signal,check},
      fields:{},backup:[],guard:()=>true,stamp:'2026-12-16T00:00:00Z'});
    return running;
  },5000,'结果未确认'),/结果未确认/);
  assert.equal(signalUsed.aborted,true);
  release({data:[{user_id:'mock'}]});
  await assert.rejects(running,/结果未确认/);
  assert.equal(sent,1);
  assert.equal(followup,0);
});
