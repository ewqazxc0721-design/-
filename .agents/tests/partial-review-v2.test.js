'use strict';
// Synthetic snapshots only. Never connect to the project or read browser storage.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const date="2026-12-16";
const clone=structuredClone;
async function pair(n=3){
  const {setup}=await import('../../training-mcp/test/fixture.mjs');
  const {run}=setup({different:true});
  const base=clone(run("appState.load()"));
  const sets=Array.from({length:n},(_,i)=>({id:"s"+i,status:"completed",revisionId:"r"+i,
    revision:1,reps:10,phase:"work",externalLoadKg:8}));
  base.dailyLogs[date]={date,exerciseEntries:[{id:"entry",exerciseKey:"bodyweight-squat",mode:"reps",
    displayNameSnapshot:"深蹲",laterality:"bilateral",sets}]};
  const left=clone(base),right=clone(base),review=run("reviewTrainingCopies"),bulk=run("reviewBulkChoices");
  const partial=run("reviewPartialTrainingCopies"),core=run("window.TrainingCore");
  const inspect=(a=base,b=left,c=right,answers=null)=>review(a,b,c,answers,false,{incremental:true});
  const choose=side=>inspect(base,left,right,bulk(inspect().items,side)).candidate;
  const edit=(state,i,changes)=>{const s=groups(state);s[i]=core.editSet(s[i],changes)};
  return {base,left,right,inspect,partial,edit,bulk,choose,run};
}
const groups=s=>s.dailyLogs[date].exerciseEntries[0].sets;
const values=s=>Array.from(groups(s),v=>v.reps);

test("V2 compares actual sets by stable IDs and merges changes to separate groups and fields",async()=>{
  const {left,right,edit,inspect}=await pair();
  edit(left,0,{reps:11});edit(right,1,{reps:12});
  edit(left,2,{reps:13});edit(right,2,{externalLoadKg:16,loadInputMode:"perDumbbell",loadInputKg:8,
    equipmentSnapshot:{kind:"dumbbell",kg:8,count:2}});
  groups(right).reverse();
  const report=inspect();
  assert.equal(report.items.length,0,JSON.stringify(report.items));
  const sorted=Array.from(groups(report.candidate)).sort((a,b)=>a.id.localeCompare(b.id));
  assert.deepEqual(sorted.map(v=>v.reps),[11,12,13]);
  assert.equal(sorted[2].externalLoadKg,16);
  assert.equal(sorted[2].equipmentSnapshot.count,2);
  assert.deepEqual(values(left),[11,10,13]);
  assert.deepEqual(values(right),[10,12,10]);
});

test("bulk answers preserve independent insertions on both sides, including extra fields on a conflicting set",async()=>{
  const {left,right,edit,inspect,choose}=await pair();
  edit(left,0,{reps:12});edit(right,0,{reps:15,externalLoadKg:12});
  edit(left,1,{reps:8});edit(right,2,{reps:7});
  for(const [s,id] of [[left,"added-a"],[right,"added-b"]])groups(s).push({id,revisionId:id,status:"completed",reps:2});
  assert.equal(inspect().items.length,1);
  for(const side of ["local","remote"]){
    const candidate=choose(side),map=Object.fromEntries(groups(candidate).map(s=>[s.id,s.reps]));
    assert.deepEqual(map,{s0:side==="local"?12:15,s1:8,s2:7,"added-a":2,"added-b":2});
    assert.equal(groups(candidate)[0].externalLoadKg,12);
  }
});

test("53 groups, one conflict: partial sync keeps both proposals reproducible without inventing a resolution",async()=>{
  const {base,left,right,edit,inspect,partial}=await pair(53);
  edit(left,0,{reps:12});edit(right,0,{reps:15});
  for(let j=1;j<53;j++)edit(j%2?left:right,j,{reps:10+j});
  const review=inspect(),next=partial(base,left,right,review);
  assert.equal(review.items.length,1);
  assert.ok(next);
  const again=inspect(next.base,next.local,next.remote);
  assert.equal(again.items.length,1);
  assert.equal(values(next.local)[0],12);assert.equal(values(next.remote)[0],15);
  assert.equal(values(next.base)[0],10);
  for(let j=1;j<53;j++)for(const s of [next.local,next.remote,next.base])assert.equal(groups(s)[j].reps,10+j);
  const repeated=partial(next.base,next.local,next.remote,again);
  assert.deepEqual(clone(next.local.dailyLogs),clone(repeated.local.dailyLogs));
  assert.deepEqual(clone(next.remote.dailyLogs),clone(repeated.remote.dailyLogs));
  edit(next.local,1,{reps:31});
  assert.equal(inspect(next.base,next.local,next.remote).items.length,1);
});

test("explicit cancellation versus a competing edit can be resolved without dropping another set",async()=>{
  const {left,right,edit,inspect,choose}=await pair();
  edit(left,0,{deletedAt:'2026-12-16T11:00:00Z'});
  edit(right,0,{reps:15});edit(right,1,{reps:16});
  assert.equal(inspect().items.length,1);
  assert.ok(groups(choose("local"))[0].deletedAt);
  const saved=choose("cloud");
  assert.deepEqual(values(saved),[15,16,10]);
  assert.equal(groups(saved)[0].deletedAt,null);
});

test("missing common version, historical mismatch and unknown IDs cannot be answered with a direction",async()=>{
  const {inspect,bulk,base,left,right}=await pair();
  const result=inspect(null);
  assert.equal(result.candidate,undefined);assert.equal(bulk(result.items,"local"),null);
  assert.equal(bulk([{kind:"history",options:[{value:"keep"},{value:"correct"}]}],"cloud"),null);
  groups(left)[0].id="unknown";
  assert.equal(bulk(inspect(base,left,right).items,"local"),null);
});

test("a replacement conflict only involves the original row, retaining a separate insertion after the next row",async()=>{
  for(const sameGap of [false,true]){
    const {base,left,right,inspect,choose,bulk}=await pair();
    for(const s of [base,left,right])modular(s);
    const [a,b]=[left,right].map(s=>s.planTemplate.modules[0]);
    a.rowIds[0]="new-a";a.items[0]="平板支撑 2组 × 30秒";
    b.rowIds[0]="new-b";b.items[0]="仰卧起坐 2组 × 10次";
    b.items.splice(sameGap?1:2,0,"深蹲 1组 × 6次");b.rowIds.splice(sameGap?1:2,0,"extra");
    assign(left,0,0);assign(right,0,0);
    const result=inspect();
    if(sameGap)assert.equal(bulk(result.items,"local"),null);
    else {
      const next=choose("local");
      assert.deepEqual(Array.from(next.planTemplate.modules[0].rowIds),["new-a","b0","extra"]);
      assert.deepEqual(Array.from(next.planTemplate.days[0].rowIds),["new-a","b0","extra"]);
    }
  }
});

async function connection(){
  const {base,left,right,run,edit}=await pair();
  run("window.TrainingVault={uid:'demo'}");
  const row={user_id:"demo",form_json:{__syncRevision:"v1"}},version=run("cloudRevision")(row);
  run('marker=>localStorage.setItem(CLOUD_MARKER_KEY,JSON.stringify(marker))')({vault:true,owner:'demo',version,dirty:'d1'});
  const marker=()=>run("readSyncMarker()");
  const intent=(action,before=base.aiSettings)=>run("rememberKeySyncIntent")(before,left.aiSettings,action);
  const action=()=>run("prepareCloudExchange")(left,{snapshot:right,remote:row,missing:false},
    {marker:marker(),checkpoint:{version,base:run("checkpointContent")(base)},forceRestore:false});
  return {base,left,right,run,edit,row,marker,intent,action};
}
test("the key toggle and save require user intent bound to the current account, endpoint and revision",async()=>{
  for(const scenario of ['toggle','save','ignore','uid','version','endpoint','nonexplicit','lost-key','mixed']){
    const {left,right,run,row,marker,intent,action,edit}=await connection();
    left.aiSettings.syncApiKeyToCloud=true;
    left.aiSettings.apiKey="synthetic-local-key";
    if(scenario!=="ignore")intent(scenario==='save'?'save':'toggle');
    if(scenario==='uid')run("window.TrainingVault.uid='other'");
    if(scenario==='version')row.form_json.__syncRevision="v2";
    if(scenario==='endpoint')right.aiSettings.apiBaseUrl="https://other.invalid";
    if(scenario==='nonexplicit'){
      const old=clone(left.aiSettings);
      left.aiSettings.apiKey="changed-after-intent";
      intent(undefined,old);
      assert.equal(marker().keyIntent,undefined);
    }
    if(scenario==='lost-key')left.aiSettings.apiKey="";
    if(scenario==='mixed'){edit(left,0,{reps:12});edit(right,0,{reps:13});}
    assert.doesNotMatch(JSON.stringify(marker()),/synthetic|other\.invalid|changed-after-intent/);
    const decision=action();
    if(['save','toggle','mixed'].includes(scenario)){
      assert.ok(['upload','merge'].includes(decision.action),scenario+': '+decision.action);
      assert.equal(decision.snapshot.aiSettings.apiKey,"synthetic-local-key");
      if(scenario==='mixed')assert.equal(decision.partial.items.length,1);
    }else{
      assert.ok(!decision.snapshot?.aiSettings.apiKey,scenario);
      assert.ok(decision.action==="blocked"||decision.partial,scenario);
    }
  }
});
test("an explicit disable clears only the cloud copy and a saved rotation updates the key even when all nonsecret fields match",async()=>{
  for(const scenario of ['toggle','clear','save','passive']){
    const {base,left,right,intent,action}=await connection();
    for(const state of [base,left,right]){
      state.aiSettings.syncApiKeyToCloud=true;
      state.aiSettings.apiKey="synthetic-old";
    }
    if(scenario==='toggle')left.aiSettings.syncApiKeyToCloud=false;
    else left.aiSettings.apiKey=scenario==='clear'?"":"synthetic-new";
    if(scenario!=='passive')intent(scenario);
    const decision=action();
    if(scenario==='passive'){
      assert.ok(decision.action==="blocked"||decision.partial);
      assert.notEqual(decision.snapshot?.aiSettings.apiKey,"synthetic-new");
    }else{
      assert.ok(['upload','merge'].includes(decision.action),scenario+': '+decision.action);
      assert.equal(decision.snapshot.aiSettings.apiKey,scenario==='save'?'synthetic-new':'');
      assert.equal(right.aiSettings.apiKey,"synthetic-old");
      if(scenario==='toggle')assert.equal(left.aiSettings.apiKey,"synthetic-old");
    }
  }
});

test("an entirely new date retains the identity of each acknowledged sibling in a partial checkpoint",async()=>{
  const {base,left,right,inspect,partial,edit}=await pair();
  delete base.dailyLogs[date];
  edit(left,0,{reps:15});edit(right,0,{reps:17});
  const report=inspect();
  const next=partial(base,left,right,report);
  assert.ok(next);
  assert.deepEqual(Array.from(groups(next.base),s=>s.id),["s1","s2"]);
  edit(next.local,1,{reps:13});
  assert.equal(inspect(next.base,next.local,next.remote).items.length,1);
});
test("a mixed decision never assigns the other side's endpoint to a stored key",async()=>{
  const {left,right,inspect,bulk,edit}=await pair();
  left.aiSettings.apiKey="demo-not-real";
  right.aiSettings.apiBaseUrl="https://other.invalid";
  edit(left,0,{reps:11});edit(right,0,{reps:13});
  const result=inspect();
  assert.equal(result.items.length,2);
  const choices=bulk(result.items,"cloud");
  assert.equal(choices.r0,"preserve");assert.equal(choices.r1,"cloud");
});
test("a deferred set deletion does not generate new tombstones on each retry",async()=>{
  const {base,left,right,inspect,partial,edit}=await pair();
  edit(left,0,{reps:12});edit(right,0,{deletedAt:'2026-12-16T11:00:00Z'});
  edit(left,2,{reps:16});
  const next=partial(base,left,right,inspect());
  assert.ok(next);
  assert.equal(values(next.remote)[2],16);
  const retry=partial(next.base,next.local,next.remote,inspect(next.base,next.local,next.remote));
  assert.deepEqual(clone(groups(next.remote)),clone(groups(retry.remote)));
});


test("a one-sided two-day swap involving actual work cannot be accepted halfway",async()=>{
  for(const week of [false,true]){
    const {base,left,right,inspect,choose,run}=await pair();
    for(const s of [base,left,right])modular(s);
    assign(right,2,4,week);assign(right,4,2,week);
    const review=inspect();
    assert.equal(review.items.length,1,JSON.stringify(review.items));
    const names=s=>Array.from(s.planTemplate.days,(_,i)=>run("snapshotPlanDay")(s,i).moduleId);
    assert.deepEqual(names(choose("local")),names(left));
    assert.deepEqual(names(choose("cloud")),names(right));
    assert.deepEqual(values(choose("local")),[10,10,10]);
  }
});
test("deferred unknown IDs do not prevent an independent equipment addition",async()=>{
  const {base,left,right,inspect,partial}=await pair();
  groups(left)[0].id="unknown";right.personalEquipment={"dumbbell:6":2};
  const pending=inspect(),next=partial(base,left,right,pending);
  assert.ok(next);
  assert.equal(groups(next.local)[0].id,"unknown");
  assert.equal(groups(next.remote)[0].id,"s0");
  assert.equal(next.local.personalEquipment["dumbbell:6"],2);
});
test("simultaneous daily note edits leave independent sets and separate measurements alone",async()=>{
  const {left,right,inspect,choose,edit}=await pair();
  left.dailyLogs[date].note="local note";right.dailyLogs[date].note="remote note";
  left.dailyLogs[date].weight="70";right.dailyLogs[date].sleep="8";edit(left,0,{reps:13});
  const report=inspect();
  assert.equal(report.items.length,1);
  const saved=choose("cloud");
  assert.equal(saved.dailyLogs[date].note,"remote note");
  assert.equal(saved.dailyLogs[date].weight,"70");
  assert.equal(saved.dailyLogs[date].sleep,"8");
  assert.equal(groups(saved)[0].reps,13);
});

function modular(s){
  const t=s.planTemplate;
  t.modules=t.days.map((day,i)=>({id:'m'+i,name:'模板'+i,focus:'模块'+i,protein:'',
    items:['深蹲 2组 × 10次','俯卧撑 2组 × 12次'],rowIds:['a'+i,'b'+i]}));
  t.libraryIds=t.modules.map(m=>m.id);
  t.schedule={moduleOrder:t.libraryIds.slice()};
  for(const i of t.days.keys())assign(s,i,i);
}
function assign(s,i,j,week=false){
  const t=s.planTemplate,day=t.days[i],m=t.modules[j];
  const d={day:day.day,weekday:i+1,focus:m.focus,protein:m.protein,moduleId:m.id,moduleName:m.name,
    items:m.items.slice(),rowIds:m.rowIds.slice()};
  if(week)s.tempDailyPlanOverrides[i]={...d,source:'week_order',weekStart:'2026-12-14'};
  else{t.schedule.moduleOrder[i]=m.id;t.days[i]=d}
}
test("two intersecting default and weekly swaps can only be accepted as a whole",async()=>{
  for(const week of [false,true]){
    const {base,left,right,inspect,choose,run}=await pair();
    for(const s of [base,left,right])modular(s);
    assign(left,1,4,week);assign(left,4,1,week);
    assign(right,4,5,week);assign(right,5,4,week);
    const result=inspect();
    assert.equal(result.items.length,1,JSON.stringify(result.items));
    const order=s=>s.planTemplate.days.map((_,i)=>run('snapshotPlanDay')(s,i).moduleId);
    for(const side of ['local','cloud']){
      const selected=choose(side);
      assert.deepEqual(Array.from(order(selected)),order(side==='local'?left:right));
      assert.deepEqual(values(selected),[10,10,10]);
    }
  }
});

test("a template dose tiebreak retains a separate row added on the other device",async()=>{
  const {base,left,right,inspect,choose}=await pair();
  for(const s of [base,left,right])modular(s);
  const [a,b]=[left,right].map(s=>s.planTemplate.modules[0]);
  a.items[0]='深蹲 2组 × 12次';b.items[0]='深蹲 2组 × 14次';
  b.items.push("平板支撑 2组 × 30秒");b.rowIds.push("new");
  assign(left,0,0);assign(right,0,0);
  const result=inspect();
  assert.equal(result.items.length,1,JSON.stringify(result.items));
  const saved=choose("local");
  assert.deepEqual(Array.from(saved.planTemplate.modules[0].items),[a.items[0],a.items[1],b.items[2]]);
  assert.deepEqual(Array.from(saved.planTemplate.days[0].items),[a.items[0],a.items[1],b.items[2]]);
});

test("a deferred change to a trained day cannot silently replace the local plan",async()=>{
  const {base,left,right,inspect,partial,edit,run}=await pair();
  for(const s of [base,left,right])modular(s);
  assign(right,2,5,true);
  edit(left,0,{reps:16});
  right.personalEquipment={"dumbbell:6":2};
  const review=inspect();
  assert.equal(review.items.length,1,JSON.stringify(review.items));
  const next=partial(base,left,right,review);
  assert.ok(next);
  assert.equal(run("snapshotPlanDay")(next.local,2).moduleId,"m2");
  assert.equal(run("snapshotPlanDay")(next.remote,2).moduleId,"m5");
  assert.equal(next.local.personalEquipment['dumbbell:6'],2);
});

test("a different provider connection keeps settings isolated and never leaks the secret in the review",async()=>{
  const {base,left,right,inspect,partial,bulk,edit}=await pair();
  left.aiSettings.apiKey="synthetic-value";right.aiSettings.apiBaseUrl="https://t.invalid";
  edit(left,0,{reps:17});
  const report=inspect();
  assert.equal(bulk(report.items,'local'),null);
  assert.doesNotMatch(JSON.stringify(report.items),/synthetic-value|t\.invalid/);
  const next=partial(base,left,right,report);
  assert.ok(next);
  assert.equal(next.remote.aiSettings.apiBaseUrl,"https://t.invalid");
  assert.equal(next.local.aiSettings.apiBaseUrl,base.aiSettings.apiBaseUrl);
  assert.equal(groups(next.remote)[0].reps,17);
});
