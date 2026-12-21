"use strict";
const assert = require("node:assert/strict");
const test = require("node:test");
const vm = require("node:vm");
const core = require("../../training-core.js");

test("concurrent coach replies merge by creation time, preserve both histories and ignore the bubble clock",async()=>{
  const {setup}=await import("../../training-mcp/test/fixture.mjs");
  const t=setup({different:true});
  await t.write({operation:"check",row:"d4_i0"});
  const {base,merge,diagnose,upload,content,exchange}=t.run(`({
    base:appState.load(),merge:rebaseCloudEdits,diagnose:diagnoseCloudMerge,
    upload:createSupabaseRowsFromAppStateSnapshot,content:checkpointContent,exchange:prepareCloudExchange
  })`);
  const old={message:"prior",createdAt:"2026-12-18T04:00:00Z",meta:{day:"Thu"}};
  const newer={message:"reply A",createdAt:"2026-12-20T02:10:00+08:00",meta:{task:"late_night_sleep_reminder",currentTime:"02:10"}};
  const older={message:"reply B",createdAt:"2026-12-19T17:45:00Z",meta:{currentTime:"01:45",task:"late_night_sleep_reminder"}};
  base.aiFeedbackHistory=[old];base.aiLastFeedback=old;
  base.aiPetState={position:"center",lastBubbleAt:150};
  const left=structuredClone(base),right=structuredClone(base);
  Object.assign(left,{aiLastFeedback:newer,aiFeedbackHistory:[newer,old],aiPetState:{position:"center",lastBubbleAt:190,visible:false}});
  Object.assign(right,{aiLastFeedback:older,aiFeedbackHistory:[older,{meta:old.meta,createdAt:old.createdAt,message:old.message}],
    aiPetState:{position:"left",lastBubbleAt:220}});
  const before=structuredClone([base,left,right]);
  for(const [a,b] of [[left,right],[right,left]]){
    const d=structuredClone(diagnose(base,a,b));
    assert.deepEqual(d.conflicts,[]);
    assert.deepEqual(d.resolved.sort(),["aiLastFeedback.message","aiLastFeedback.createdAt","aiLastFeedback.meta.currentTime"].sort());
    assert.doesNotMatch(JSON.stringify(d),/reply|prior|01:45/);
    const merged=structuredClone(merge(base,a,b));
    assert.deepEqual(merged.aiLastFeedback,newer);
    assert.deepEqual(merged.aiFeedbackHistory,[newer,older,old]);
    assert.deepEqual(merged.aiPetState,{position:"left",visible:false});
    for(const k of ["planTemplate","planChecks","dailyLogs","planCheckMeta","tempDailyPlanOverrides"]){
      assert.deepEqual(merged[k],before[0][k]);
    }
    assert.ok(!JSON.stringify(content(a)).includes("lastBubbleAt"));
    assert.ok(!JSON.stringify(upload("demo",a,newer.createdAt)).includes("lastBubbleAt"));
    const candidate=exchange(a,{snapshot:b,remote:{id:1,form_json:{__syncRevision:"new"}}},
      {marker:{dirty:"pending"},checkpoint:{version:"old",base}});
    assert.equal(candidate.action,"merge");
    assert.deepEqual(structuredClone(candidate.snapshot.aiFeedbackHistory),[newer,older,old]);
  }
  assert.deepEqual(structuredClone([base,left,right]),before);
  right.aiPetState.position="bottom";left.aiPetState.position="right";
  assert.throws(()=>merge(base,left,right),/教练显示设置/);
  assert.equal(diagnose(base,left,right).conflicts[0].path,"aiPetState.position");
});

test("coach history is deterministic on ties, bounded, and respects deliberate clears",async()=>{
  const {setup}=await import("../../training-mcp/test/fixture.mjs");
  const {run}=setup(),merge=run("mergeCoachFeedback");
  const saved=Array.from({length:50},(_,i)=>({message:"before "+i,createdAt:new Date(1700000000000-i*60000).toISOString()}));
  const base={aiLastFeedback:saved[0],aiFeedbackHistory:saved};
  const next=(message)=>({message,createdAt:"2026-12-19T10:00:00Z"});
  const a={aiLastFeedback:next("A"),aiFeedbackHistory:[next("A"),...saved.slice(0,49)]};
  const b={aiLastFeedback:next("B"),aiFeedbackHistory:[next("B"),...saved.slice(0,49)]};
  const x=structuredClone(merge(base,a,b));
  assert.deepEqual(x,structuredClone(merge(base,b,a)));
  assert.equal(x.aiFeedbackHistory.length,50);
  assert.equal(x.aiLastFeedback.message,x.aiFeedbackHistory[0].message);
  assert.deepEqual(x.aiFeedbackHistory.slice(0,2).map(r=>r.message).sort(),["A","B"]);
  const empty={aiFeedbackHistory:[],aiLastFeedback:null};
  assert.deepEqual(structuredClone(merge(base,base,empty)),empty);
  assert.deepEqual(structuredClone(merge(base,a,empty)).aiFeedbackHistory,[next("A")]);
});

test("a nightly reminder stays on this device and cannot schedule a sync or overwrite the coach conversation",async()=>{
  const {setup}=await import("../../training-mcp/test/fixture.mjs");
  const {run}=setup();
  run(`localStorage.setItem(AI_LAST_FEEDBACK_KEY,JSON.stringify({message:"existing"}));
    localStorage.setItem(AI_PET_STATE_KEY,JSON.stringify({position:"left"}));
    getAiSettings=()=>({enabled:true,bubbleEnabled:true,deskPetEnabled:true});
    getForm=()=>({});
    document.hidden=false;
    let called=0;
    callAiCoach=async()=>({data:{message:"test"}});
    showCoachBubble=()=>{called++;setAiPetState({lastBubbleAt:123});};
    queueAutoSync=()=>{throw Error("no auto sync");};
    appendAiCoachOutputToCharacterChat=()=>{throw Error("no chat writes");};
    const tonight=new Date(2026,11,19,2,0);`);
  assert.equal(await run("maybeTriggerLateNightSleepReminder(tonight)"),true);
  assert.equal(await run("maybeTriggerLateNightSleepReminder(tonight)"),false);
  assert.equal(run("called"),1);
  assert.equal(run("getAiLastFeedback().message"),"existing");
  assert.equal(run("getAiFeedbackHistory().length"),0);
  assert.equal(run("getAiPetState().lastBubbleAt"),123);
  assert.equal(run("localStorage.getItem(AI_PET_STATE_KEY)"),'{"position":"left"}');
  assert.equal(run("getAiPetState().position"),"left");
  assert.equal(run("localStorage.getItem(CLOUD_MARKER_KEY)"),null);
});

test("manual reminder checkmarks never become work sets or suppress actual entered measurements",()=>{
  const text="记录肩、肘、腕和膝关节是否出现疼痛",date="2026-12-19";
  const p={itemId:"rem",planCheckKey:"d5_i0",snapshotItemText:text,sourcePlanItemIndex:0,unit:"组",targetAmount:1,
    completedAmount:1,status:"completed",setRecordManaged:true};
  const placeholder={id:"auto",status:"completed",source:"plan_check",countOnly:true};
  const e={id:"e",exerciseKey:"custom_rem",planItemId:"rem",planText:text,source:"plan_check",reconciliationState:"accepted",
    sets:[placeholder]};
  const log={dayType:"training",allItems:[text],completedItems:[text],planProgressItems:[p],exerciseEntries:[e]};
  const original=structuredClone(log);
  assert.equal(core.stats({[date]:log},[]).groups,0);
  assert.equal(core.stats({[date]:log},[]).trainingDays,0);
  assert.equal(core.stats({[date]:log},[]).detail,0);
  assert.deepEqual(core.observations({[date]:log},[]),[]);
  assert.deepEqual(log,original);
  assert.equal(core.isRestInstruction(log,text,p),true);
  assert.throws(()=>core.recordPlanGroups(log,"rem",[],{complete:true}),/提醒/);
  log.completedItems=[];
  core.rebuildSetProgress(log);core.syncReminderProgress(log);
  assert.equal(p.status,"active");
  assert.deepEqual(log.completedItems,[]);
  assert.deepEqual(e.sets,[placeholder]);
  e.previousPlanItemId=e.planItemId;e.planItemId=null;e.reconciliationState="unlinked";
  assert.equal(core.stats({[date]:log},[]).groups,0);
  e.sets.push({...placeholder,id:"real",quantitySource:"entered",reps:12},
    {...placeholder,id:"manual",source:"manual"}, {...placeholder,id:"verified",confirmedByUser:true});
  assert.equal(core.stats({[date]:log},[]).groups,3);
  assert.equal(core.stats({[date]:log},[]).reps,12);
  e.sets.push({...placeholder,id:"old-real",countOnly:false,reps:9},
    {...placeholder,id:"auto-projection",countOnly:false,reps:7,quantitySource:"plan_confirmed"});
  assert.equal(core.stats({[date]:log},[]).reps,21);
  assert.equal(core.isReminderText("深蹲 3组 × 8次｜记录重量"),false);
});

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
  // A change to only this device's bubble time needs no upload.
  assert.equal(report.status,"restore");
  assert.equal(report.allowAutoApply,true);
  const duplicate=query("sync_status",{marker:{vault:true,version:"old",legacyMismatch:true}});
  assert.equal(duplicate.status,"conflict");
  assert.equal(duplicate.allowAutoApply,false);
  assert.equal(duplicate.reviewRequired,true);
  const suspended=query("sync_status",{marker:{version:"old",dirty:"",pendingReview:true}});
  assert.equal(suspended.status,"needs_review");
  assert.equal(suspended.allowAutoApply,false);
  assert.equal(suspended.reviewRequired,true);
  assert.equal(query("sync_status",{base:null}).allowAutoApply,false);
  assert.deepEqual(report.conflicts,[]);
  assert.deepEqual(report.resolved,["aiPetState.lastBubbleAt"]);
  assert.ok(report.preview.localSetsPreserved&&report.preview.cloudSetsPreserved);
  assert.equal(report.preview.localSetChanges[0].added,2);
  const download=query("sync_status",{marker:{version:"old",dirty:""}});
  assert.equal(download.status,"restore");
  assert.deepEqual(download.preview.localSetChanges,report.preview.localSetChanges);
  const plans=vm.runInContext("compareWeekPlan",c);
  const extra=structuredClone(payload.base);
  extra.planTemplate.days[1].exerciseKeys=[];
  extra.planTemplate.days[1].equipmentPresets=[];
  assert.deepEqual(structuredClone(plans(payload.base,extra)),[]);
  extra.planTemplate.days[1].protein="note";
  extra.planTemplate.days[2].exerciseKeys=["manual"];
  assert.deepEqual(structuredClone(plans(payload.base,extra)).map(p=>p.fields),[["note"],["actions"]]);
  const conflict=query("sync_status",{values:{"gain-ai-pet-state":'{"position":"left"}'},
    raw:{...raw,form_json:{...raw.form_json,__aiPetState:{position:"right"}}}});
  assert.equal(conflict.status,"conflict");
  assert.equal(conflict.conflicts[0].path,"aiPetState.position");
  assert.equal(conflict.preview,undefined);
  assert.equal(query("sync_status",{base:null}).status,"missing_baseline");
  const view=query("inspect",{args:{tool:"day",date:"2026-12-18",source:"compare"}});
  assert.equal(view.cloud.stats.groups,2);
  assert.equal(view.cloud.stats.reps,20);
  assert.equal(view.local.stats.groups,0);
  assert.equal(query("integrity").cloud.days.length,7);
  assert.deepEqual(raw,original);
});

test("sync preview distinguishes added details from overwritten, removed, rekeyed and unmatched groups",async()=>{
  const {read}=await import("../../training-mcp/test/fixture.mjs");
  const c=vm.createContext({structuredClone,crypto,URL,URLSearchParams,TextEncoder,TextDecoder,setTimeout,clearTimeout});
  c.self=c;c.postMessage=()=>{};
  c.importScripts=(...paths)=>paths.forEach(p=>vm.runInContext(read(p.split("?")[0]),c));
  c.importScripts("training-inspection-worker.js");
  const compare=vm.runInContext("compareTrainingSets",c);
  const date="2026-12-16";
  const snapshot=(sets,key="squat")=>({dailyLogs:{[date]:{exerciseEntries:[
    {id:"entry",exerciseKey:key,sets:sets.map(([id,patch])=>({id,status:"completed",reps:12,...patch}))}]}}});
  const blank={date,filled:0,changed:0,removed:0,unmatched:0,added:0};
  const gear={externalLoadKg:10,equipmentSnapshot:{kind:"dumbbell",count:2,kg:5}};
  const a=snapshot([["one"],["two"],["three"],["four"]]);
  const b=snapshot([["one",gear],["two",gear],["three",gear],["four",gear]]);
  assert.deepEqual(structuredClone(compare(a,b)),[{...blank,filled:4}]);
  assert.deepEqual(structuredClone(compare(b,a)),[{...blank,changed:4}]);
  assert.deepEqual(structuredClone(compare(b,snapshot([["one",gear],["two",gear],["three",gear],["renamed",gear]]))),[]);
  const changed=snapshot([["two",{reps:9}],["three",{deletedAt:"removed"}],["four",gear],["new",{reps:15}]]);
  assert.deepEqual(structuredClone(compare(a,changed)),[{...blank,changed:1,removed:1,filled:1,unmatched:1,added:1}]);
  assert.deepEqual(structuredClone(compare(a,snapshot([["one"],["two"]]))),[{...blank,unmatched:2}]);
  assert.deepEqual(structuredClone(compare(a,{dailyLogs:{},recordDeletions:{["day:"+date]:1}})),[{...blank,removed:4}]);
  assert.deepEqual(structuredClone(compare(a,snapshot([["one"]],"other"))),[{...blank,unmatched:4,added:1}]);
  assert.deepEqual(structuredClone(compare(snapshot([["one",{externalLoadKg:0}]]),snapshot([["one",gear]]))),[{...blank,changed:1}]);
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
    "form.notes","form","personalEquipment.dumbbell:5","planChecks.d1_i1",
    "aiMilestones."+stamp,"characterChatHistory","dailyLogs."+dates[3]+".note"
  ].sort());
  assert.deepEqual(report.resolved.sort(),["aiLastFeedback.message","aiLastFeedback.createdAt","aiLastFeedback.meta.exercise"].sort());
  assert.doesNotMatch(JSON.stringify(report),/private|apiKey/);
  assert.throws(()=>merge(...structuredClone(args)),/两台设备都修改了同一项数据/);
  left.aiLastFeedback.meta={"private user key":1};
  right.aiLastFeedback.meta={"private user key":2};
  const masked=diagnose(...args);
  assert.ok(masked.resolved.includes("aiLastFeedback.meta"));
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

test("historical exercise corrections require approval, preserve measurements and keep original evidence",async()=>{
  const {setup}=await import("../../training-mcp/test/fixture.mjs");
  const text="标准深蹲 2组 × 10次",date="2026-12-18";
  const {run}=setup({items:[text],different:true});
  const state=structuredClone(run("appState.load()"));
  const review=run("reviewTrainingCopies");
  state.dailyLogs[date]={date,allItems:[text],planProgressItems:[{itemId:"p",planCheckKey:"d4_i0",sourcePlanItemIndex:0,
    snapshotItemText:text,simpleSetTargets:[{exerciseKey:"standard-pushup",groups:2}]}],
    exerciseEntries:[{id:"e",planItemId:"p",exerciseKey:"standard-pushup",displayNameSnapshot:"俯卧撑",mode:"reps",
      laterality:"bilateral",reconciliationState:"accepted",sets:[{id:"s",status:"completed",phase:"work",reps:10,effort:7}]}]};
  const original=JSON.stringify(state);
  const initial=review(state,state,state,null,true);
  assert.equal(initial.items[0].kind,"history");
  assert.match(initial.items[0].actual,/强度 7/);
  assert.throws(()=>review(state,state,state,{},true),/逐项选择/);
  for(const choice of ["keep","correct"]){
    const result=review(state,state,state,{r0:choice},true).candidate;
    const entry=result.dailyLogs[date].exerciseEntries[0];
    assert.equal(entry.originalExercise.key,"standard-pushup");
    assert.equal(entry.sets[0].reps,10);
    assert.equal(entry.sets[0].effort,7);
    assert.equal(entry.planItemId,choice==="keep"?null:"p");
    assert.equal(entry.exerciseKey,choice==="keep"?"standard-pushup":"bodyweight-squat");
    assert.equal(review(result,result,result,null,true).items.length,0);
    assert.equal(JSON.stringify(state),original);
  }
});

test("a template-only change in focus or notes is visible before approval",async()=>{
  const {setup}=await import("../../training-mcp/test/fixture.mjs");
  const {run}=setup({different:true});
  const show=run("reviewPlanText");
  const text=show({name:"练腿",focus:"技术",protein:"休息 90 秒",items:["深蹲"]});
  assert.match(text,/技术/);
  assert.match(text,/休息 90 秒/);
});
