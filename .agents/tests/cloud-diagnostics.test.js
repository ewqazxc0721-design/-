"use strict";
const assert = require("node:assert/strict");
const test = require("node:test");
const vm = require("node:vm");

test("isolated worker reads training logs, detects conflicts and refuses missing checkpoints",async()=>{
  const {setup,read}=await import("../../training-mcp/test/fixture.mjs");
  const t=setup({different:true});
  await t.write({operation:"check",row:"d4_i0"});
  const raw=structuredClone(t.row());
  raw.form_json.__aiPetState={lastBubbleAt:3};
  const original=structuredClone(raw);
  const c=vm.createContext({crypto,TextEncoder,TextDecoder,URL,URLSearchParams,structuredClone,setTimeout,clearTimeout});
  c.self=c;
  c.importScripts=(...paths)=>paths.forEach(p=>vm.runInContext(read(p.split("?")[0]),c,{filename:p}));
  let reply;
  c.postMessage=message=>{reply=structuredClone(message);};
  c.importScripts("training-inspection-worker.js");
  assert.ok(reply.keys.includes("gain-ai-pet-state"));
  const payload={raw,library:JSON.parse(read("训练动作库/actions.json")).actions,
    values:{"gain-ai-pet-state":'{"lastBubbleAt":2}'},automatic:true,marker:{version:"old",dirty:"change"},
    base:vm.runInContext("checkpointContent(appState.load())",c)};
  const query=(action,patch={})=>{
    c.onmessage({data:structuredClone({...payload,action,...patch})});
    assert.ifError(reply.error);
    return reply.value;
  };
  const report=query("sync_status");
  assert.equal(report.status,"conflict");
  assert.ok(report.conflicts.some(x=>x.path==="aiPetState.lastBubbleAt"));
  assert.equal(query("sync_status",{base:null}).status,"missing_baseline");
  const view=query("inspect",{args:{tool:"day",date:"2026-12-18",source:"compare"}});
  assert.equal(view.cloud.stats.groups,2);
  assert.equal(view.cloud.stats.reps,20);
  assert.equal(view.local.stats.groups,0);
  assert.equal(query("integrity").cloud.days.length,7);
  assert.deepEqual(raw,original);
});

// Use the same isolated runtime as the MCP controller, with no account or network.
async function fixture(){
  const {setup}=await import("../../training-mcp/test/fixture.mjs");
  const {run}=setup({different:true});
  return run(`({
    base:appState.load(), dates:recordWeekDates(),
    diagnose:diagnoseCloudMerge, merge:rebaseCloudEdits,
    storage:localStorage
  })`);
}

test("cloud diagnosis reports simultaneous conflicts without leaking values or changing inputs",async()=>{
  const {base,dates,diagnose,merge,storage}=await fixture();
  const left=structuredClone(base),right=structuredClone(base);
  const stamp=dates[1]+":day-1:50";
  for(const [state,i] of [[left,1],[right,2]]){
    state.form.notes="private notes "+i;
    state.form["private untrusted map key"]=i;
    state.aiPetState={lastBubbleAt:i};
    state.aiLastFeedback={message:"private reply "+i,createdAt:i,meta:{exercise:"private action "+i,day:"same"}};
    state.aiSettings.apiKey="private token "+i;
    state.personalEquipment={"dumbbell:5":i};
    state.planChecks.d1_i1=i===1;
    state.aiMilestones[stamp]=i===1;
    state.characterChatHistory=[{id:"private contact",message:"private text "+i}];
    state.dailyLogs[dates[3]]={note:"private journal "+i};
  }
  const args=[base,left,right];
  const original=structuredClone(args),before=JSON.stringify(storage._store);
  storage.setItem=storage.removeItem=storage.clear=()=>assert.fail("diagnosis must not write");
  const report=structuredClone(diagnose(...args));
  assert.deepEqual(structuredClone(args),original);
  assert.equal(JSON.stringify(storage._store),before);
  assert.equal(report.truncated,false);
  assert.deepEqual(report.conflicts.map(c=>c.path).sort(),[
    "form.notes","form","aiPetState.lastBubbleAt","aiLastFeedback.message","aiLastFeedback.createdAt",
    "aiLastFeedback.meta.exercise","personalEquipment.dumbbell:5","planChecks.d1_i1",
    "aiMilestones."+stamp,"characterChatHistory","dailyLogs."+dates[3]+".note"
  ].sort());
  assert.doesNotMatch(JSON.stringify(report),/private|apiKey/);
  assert.throws(()=>merge(...structuredClone(args)),/两台设备都修改了同一项数据/);
  left.aiLastFeedback.meta={"private user key":1};
  right.aiLastFeedback.meta={"private user key":2};
  const masked=diagnose(...args);
  assert.ok(masked.conflicts.some(c=>c.path==="aiLastFeedback.meta"));
  assert.doesNotMatch(JSON.stringify(masked),/private/);
  for(let i=0;i<105;i++){
    left.planChecks["d2_i"+i]=true;
    right.planChecks["d2_i"+i]=false;
  }
  const limited=diagnose(...args);
  assert.equal(limited.truncated,true);
  assert.equal(limited.conflicts.length,100);
});

test("cloud diagnosis follows real merge rules for plans, dates and safe edits",async()=>{
  const {base,dates,diagnose,merge}=await fixture();
  const left=structuredClone(base),right=structuredClone(base);
  left.form.status="left";
  right.form.notes="right";
  left.personalEquipment={"dumbbell:5":2};
  right.personalEquipment={"dumbbell:10":2};
  left.aiSettings.apiKey="left";
  right.aiSettings.apiKey="right";
  left.planCheckMeta.d0_i0={source:"set_records",updatedAt:"2026-12-14T00:00:00Z"};
  right.planCheckMeta.d0_i0={source:"set_records",updatedAt:"2026-12-14T01:00:00Z"};
  const args=[base,left,right];
  assert.equal(diagnose(...args).conflicts.length,0);
  assert.deepEqual(structuredClone(merge(...structuredClone(args)).personalEquipment),{"dumbbell:5":2,"dumbbell:10":2});
  left.planTemplate.days[0].items=["深蹲 3组"];
  right.planTemplate.days[0].items=["深蹲 2组"];
  const report=diagnose(...args);
  assert.equal(report.conflicts[0].path,"week."+dates[0]);
  assert.ok(report.conflicts.some(row=>row.path==="planTemplate.days"));
  assert.throws(()=>merge(...structuredClone(args)),/同一天的训练计划/);
  left.recordDeletions["day:"+dates[1]]=1;
  right.dailyLogs[dates[1]]={note:"remote change"};
  assert.equal(diagnose(...args).conflicts[0].path,"dailyLogs."+dates[1]);
  assert.throws(()=>merge(...structuredClone(args)),/同一天的训练和删除操作/);
});
