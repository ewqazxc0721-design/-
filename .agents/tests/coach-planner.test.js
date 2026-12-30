"use strict";
const assert=require("node:assert/strict"),test=require("node:test"),vm=require("node:vm");
const {read}=require("./webapp-sources");
const C=require("../../training-core"),P=require("../../coach-planner"),E=require("../../coach-engine");
const library=require("../../训练动作库/actions.json").actions;
const copy=x=>JSON.parse(JSON.stringify(x));
const defaults=P.normalize(),bodyweight=P.catalog(defaults,library);
const saved=P.localPlan(defaults,bodyweight);
const today=new Date(2026,11,16,15,0,0);

// Share the production storage, log, coach and editor routines with the other
// plan tests. Only the DOM, wall clock, remote responses and timers are fakes.
async function app(storage={}){
  class Clock extends Date{
    constructor(...args){super(...(args.length?args:[today.getTime()]));}
    static now(){return today.getTime();}
  }
  const fixture=read(".agents/tests/daily-log-v2-action-library.test.js").split("\ntest(")[0];
  const env={require,__dirname,__filename,console,setTimeout,clearTimeout,setInterval,clearInterval,Date:Clock};
  vm.runInNewContext(fixture+"\nglobalThis.run=loadApp",env);
  const data=env.run({localStorageValues:storage,now:today});
  const {context:c,document,localStorage}=data,w=c.window;
  const el=id=>document.getElementById(id),view=el("aiCoachPanelContent"),handlers={};
  Object.assign(c,{AbortController,TextEncoder,createLiquidDock:()=>({sync(){},cancel(){}})});
  Object.assign(w,{TrainingCore:C,CoachEngine:E,CoachPlanner:P});
  el("coachWelcome").hidden=true;
  el("trainingBoot").hidden=true;
  document.addEventListener=()=>{};
  el("aiCoachPanelModal").querySelector=()=>el("sheet");
  el("sheet").querySelector=()=>el("nav");
  view.addEventListener=(name,fn)=>{handlers[name]=fn;};
  el("coachWelcomeSkip").addEventListener=(name,fn)=>{handlers.skip=fn;};
  await c.loadExerciseLibraryFromFiles(Promise.resolve({ok:true,json:async()=>({actions:library})}));
  for(const file of ["coach-runtime.js","coach-planner-ui.js","coach-panel.js"])vm.runInContext(read(file),c,{filename:file});
  const panel=w.CoachPanel;
  Object.assign(c,{renderPlan(){},renderHistory(){},updateSummary(){},showCoachBubble(){},switchTab(){},renderCharacterChat(){}});
  function input(field,value){handlers.input({target:{tagName:"INPUT",dataset:{field},value}});}
  const press=async (planner,extra={})=>{
    handlers.click({target:{closest:()=>({dataset:{planner,...extra}})}});
    await new Promise(resolve=>setImmediate(resolve));
  };
  const row=(part,value)=>handlers.input({target:{tagName:"INPUT",dataset:{part,row:"0"},value}});
  return {c,w,el,view,press,input,row,localStorage,panel,skip:handlers.skip,open:()=>panel.show("planner")};
}

function bootFixture({c,el,w}){
  const timers=new Map(),wrap=el("wrap"),doc=c.document;
  c.setTimeout=(fn,ms)=>{timers.set(ms,fn);return ms;};
  c.clearTimeout=id=>timers.delete(id);
  doc.querySelector=selector=>selector===".wrap"?wrap:null;
  wrap.inert=true;
  wrap.removeAttribute=key=>{if(key==="inert")wrap.inert=false;};
  doc.body.dataset.trainingStarting="";
  doc.body.removeAttribute=key=>{if(key==="data-training-starting")delete doc.body.dataset.trainingStarting;};
  const files=[];
  doc.head={appendChild:node=>files.push(node)};
  el("trainingRuntimeAssets").textContent=JSON.stringify({scripts:["app.js"],styles:["app.css"]});
  let reloads=0;
  w.location={reload:()=>reloads++};
  return {timers,wrap,files,cover:el("trainingBoot"),progress:el("trainingBootProgress"),
    retry:el("trainingBootRetry"),reloads:()=>reloads,boot:c.startTrainingBoot()};
}

test("each document load shows the boot animation even with an old first-load marker",async()=>{
  const key="gain-training-first-load-v1";
  for(const previous of [null,"1"]){
    const a=await app(previous===null?{}:{[key]:previous});
    const {timers,wrap,boot,cover,progress}=bootFixture(a);
    assert.equal(cover.hidden,false);
    assert.equal(progress.value,0);
    boot.step("核对云端训练记录",96);
    assert.equal(a.el("trainingBootStep").textContent,"核对云端训练记录");
    assert.equal(a.el("trainingBootPercent").textContent,"96%");
    boot.finish();
    assert.equal(progress.value,100);
    assert.equal(timers.has(12000),false);
    // Ready pages only fade out. A cached launch has no minimum wait time.
    assert.deepEqual([...timers.keys()],[150]);
    assert.equal(cover.hidden,false);
    assert.equal(wrap.inert,true);
    timers.get(150)();
    assert.equal(cover.hidden,true);
    assert.equal(wrap.inert,false);
    assert.equal(a.c.document.body.dataset.trainingStarting,undefined);
    timers.clear();
    boot.step("返回前台",0);
    boot.finish();
    assert.equal(cover.hidden,true);
    assert.equal(progress.value,100);
    assert.equal(timers.size,0);
    assert.equal(a.localStorage.getItem(key),previous);
  }
});

test("startup counts actual assets and waits for library, controls and cloud even with reduced motion",async()=>{
  const a=await app({"supabase-auto-sync-enabled":"1"}),{c,w}=a;
  w.matchMedia=()=>({matches:true});
  const {boot,cover,progress,files,timers,wrap,retry}=bootFixture(a);
  let releaseLibrary,releaseCloud;
  c.fetch=()=>new Promise(resolve=>{releaseLibrary=resolve;});
  c.resolveAutoSyncState=()=>new Promise(resolve=>{releaseCloud=resolve;});
  c.startTrainingApp=async(library,day,advance)=>{
    assert.equal(day,3);
    await library;
    advance("整理训练计划和每日记录");
    advance("启用打卡和训练操作");
  };
  const ready=c.loadTrainingRuntime(boot,3);
  assert.equal(files.length,2);
  files[0].onload();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(progress.value,16);
  assert.equal(timers.has(6500),false);
  timers.get(12000)();
  assert.equal(retry.hidden,false);
  assert.equal(cover.hidden,false);
  assert.equal(wrap.inert,true);
  assert.equal(progress.value,16);
  files[1].onload();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(retry.hidden,true);
  assert.equal(progress.value,33);
  releaseLibrary();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(progress.value,83);
  assert.equal(cover.hidden,false);
  assert.equal(wrap.inert,true);
  releaseCloud(false);
  await ready;
  assert.equal(progress.value,100);
  assert.equal(cover.hidden,true);
  assert.equal(wrap.inert,false);
  assert.match(a.el("trainingBootStep").textContent,/本机记录/);
});

test("only a stalled cloud check can offer local entry and late sync cannot replay boot",async()=>{
  const a=await app({"supabase-auto-sync-enabled":"1"}),{c,w}=a;
  w.matchMedia=()=>({matches:true});
  const {boot,cover,progress,files,timers,wrap,retry}=bootFixture(a);
  let completeCloud;
  c.resolveAutoSyncState=()=>new Promise(resolve=>{completeCloud=resolve;});
  c.startTrainingApp=async(library,day,advance)=>{await library;advance();advance();};
  const ready=c.loadTrainingRuntime(boot);
  timers.get(12000)();
  assert.equal(retry.textContent,"重新加载");
  for(const asset of files)asset.onload();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(retry.hidden,true);
  timers.get(12000)();
  assert.equal(retry.textContent,"先用本机记录");
  assert.equal(retry.hidden,false);
  assert.equal(wrap.inert,true);
  assert.equal(cover.hidden,false);
  assert.equal(progress.value,83);
  retry.onclick();
  await ready;
  assert.equal(cover.hidden,true);
  assert.equal(wrap.inert,false);
  assert.equal(progress.value,100);
  completeCloud(true);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(cover.hidden,true);
  assert.equal(progress.value,100);
});

test("failed startup keeps the page locked and offers reload without counting late assets",async()=>{
  const a=await app();
  const {boot,cover,progress,files,wrap,retry,reloads}=bootFixture(a);
  const pending=a.c.loadTrainingRuntime(boot);
  files[0].onerror();
  await assert.rejects(pending,/app.css/);
  boot.fail();
  files[1].onload();
  await new Promise(resolve=>setImmediate(resolve));
  boot.finish();
  assert.equal(cover.hidden,false);
  assert.equal(wrap.inert,true);
  assert.equal(progress.value,0);
  assert.equal(retry.hidden,false);
  retry.onclick();
  assert.equal(reloads(),1);
});

test("first-use welcome waits for cloud and ignores empty daily snapshots",async()=>{
  const {c,el,panel,skip,localStorage}=await app();
  c.ensureDailyLogSnapshot("2026-12-16",{persist:true});
  panel.planner.refreshWelcome();assert.equal(el("coachWelcome").hidden,true);
  panel.planner.ready();assert.equal(el("coachWelcome").hidden,false);
  skip();panel.planner.refreshWelcome();assert.equal(el("coachWelcome").hidden,true);
  const skipped=await app(copy(localStorage._store));skipped.panel.planner.ready();
  assert.equal(skipped.el("coachWelcome").hidden,true);
  const existing=await app();
  existing.c.ensureDailyLogSnapshot("2026-12-16",{persist:true});
  existing.c.togglePlanCheck("d2_i0");
  existing.panel.planner.ready();assert.equal(existing.el("coachWelcome").hidden,true);
  const returning=await app();
  let trained=false;
  returning.w.TrainingVault={cache:{summaries:()=>({"2025-11-06":{trained}})}};
  returning.panel.planner.ready();
  assert.equal(returning.el("coachWelcome").hidden,false,"empty archived shells still allow onboarding");
  trained=true;
  returning.panel.planner.refreshWelcome();
  assert.equal(returning.el("coachWelcome").hidden,true,"past training remains visible to onboarding after trimming");
  const custom=await app();
  custom.c.setPlanTemplate(P.buildTemplate(defaults,bodyweight,saved));
  custom.panel.planner.ready();assert.equal(custom.el("coachWelcome").hidden,true);
});

test("chat onboarding recognizes goals, body units, schedules and equipment without stealing training facts",()=>{
  const input=P.fromChat("身高172厘米，体重125斤，21岁，一周练四天，想练肩背，有哑铃和弹力绳，帮我制定训练计划");
  assert.equal(input.age,21);assert.equal(input.weight,62.5);assert.equal(input.height,172);
  assert.deepEqual(input.targets,["背部","肩部"]);assert.deepEqual(input.gear,["哑铃","弹力带"]);
  assert.deepEqual(input.weekdays,[1,2,4,6]);
  const specified=P.fromChat("帮我设计一周训练计划，每周一、三、五练胸和背，没有哑铃，避免跳跃");
  assert.deepEqual(specified.weekdays,[1,3,5]);assert.deepEqual(specified.gear,[]);
  assert.equal(specified.constraints,"避免跳跃");
  assert.deepEqual(P.fromChat("请制定训练计划，周二周四周六训练").weekdays,[2,4,6]);
  assert.ok(P.fromChat("刚开始，请帮我生成一份完整的训练计划"));
  for(const s of ["今天追加两组飞鸟，一组15","今天做了两组俯卧撑","这周训练计划复盘","对调周二和周三","帮我调整今天的训练计划","不要生成健身计划","今天的训练计划完成了"]){
    assert.equal(P.fromChat(s),null,s);
  }
  assert.throws(()=>P.normalize({weekdays:[]}));
  assert.throws(()=>P.normalize({age:-1}));
  assert.throws(()=>P.normalize({weight:"not a number"}));
});

test("without body or history every supported schedule generates seven dated modules using available equipment",()=>{
  for(const goal of P.goals)for(const minutes of P.minutes)for(const level of P.levels)for(const gear of P.gear)
    for(const target of P.targets)for(let days=1;days<=7;days++){
      const profile=P.normalize({goal,days,gear:[gear],level,minutes,targets:[target]});
      const pool=P.catalog(profile,library),plan=P.localPlan(profile,pool);
      const t=P.buildTemplate(profile,pool,plan);
      assert.equal(t.modules.length,7);assert.equal(new Set(t.schedule.moduleOrder).size,7);
      assert.equal(t.modules.filter(m=>m.type==="training").length,days);
      assert.ok(t.modules.filter(m=>m.type==="rest").every(m=>m.items.length===0));
      assert.deepEqual(plan.days.filter(d=>d.items.length).map(d=>d.weekday),profile.weekdays);
      if(gear==="徒手")assert.ok(pool.every(a=>a.equipment.every(s=>s==="bodyweight")));
    }
});

test("every offered movement round trips through the actual set editor with sides and units intact",async()=>{
  const {c}=await app();
  const profile=P.normalize({level:"规律训练",gear:["弹力带","单杠","健身房"]});
  const pool=P.catalog(profile,c.getExerciseLibrary());
  assert.ok(pool.length>=100);
  for(const action of pool){
    const text=P.itemText(action,{sets:2,amount:8}),{specs}=c.getPlanGroupSpecs(text);
    assert.equal(specs.length,1,text);
    const [r]=specs;
    assert.equal(r.action.exerciseKey,action.exerciseKey,text);assert.equal(r.plannedGroups,2,text);
    assert.equal(r.dose.amount,"8",text);assert.equal(r.dose.unit,action.unit,text);assert.equal(r.dose.perSide,action.perSide,text);
  }
});

test("invalid AI prescriptions cannot introduce invented actions, duplicates, wrong dates or unbounded doses",()=>{
  for(const change of [
    p=>p.days.shift(),p=>p.days[1].weekday=1,p=>p.days[1].items=p.days[0].items,
    p=>p.days[0].items[0].exerciseKey="db-floor-press",p=>p.days[0].items[0].exerciseKey="<script>",
    p=>p.days[0].items[0].sets=0,p=>p.days[0].items[0].amount="8",p=>p.days[0].items[0].amount=9999,
    p=>p.days[0].items.push(p.days[0].items[0]),p=>p.days[0].items=[],p=>p.days[2].items=[{exerciseKey:"walk",sets:3,amount:20}]
  ]){
    const candidate=copy(saved);change(candidate);
    assert.throws(()=>P.validate(defaults,bodyweight,candidate));
  }
  const plan=P.validate(defaults,bodyweight,{days:saved.days.filter(d=>d.items.length)});
  assert.deepEqual(plan,saved);
});

test("an edited draft needs confirmation, saves a repeating plan and never persists private inputs",async()=>{
  const {c,open,view,press,input,row,localStorage}=await app();
  open();input("age","37");input("weight","62.75");input("height","174.5");
  await press("local");assert.match(view.innerHTML,/一周计划预览/);
  await press("edit",{day:"0"});row("sets","3");row("amount","11");await press("save");
  assert.match(view.innerHTML,/3组 × 11次/);assert.equal(localStorage.getItem("gain-plan-template"),null);
  await press("apply");
  assert.match(c.getPlanDays()[0].items[0],/3组 × 11次/);
  assert.equal(c.getPlanDays().length,7);assert.deepEqual(copy(c.getPlanChecks()),{});
  assert.doesNotMatch(JSON.stringify(localStorage._store),/62\.75|174\.5/);
  const again=await app(copy(localStorage._store));again.open();await again.press("saved");
  assert.match(again.view.innerHTML,/3组 × 11次/);
  assert.equal(again.c.buildCharacterTrainingContext().goal,"均衡健身 · 全身");
  assert.equal(again.c.buildCoachJsonPayload().body.target,"均衡健身 · 全身");
});

test("AI generation and revision send only reviewed preferences and reject malformed replacements",async()=>{
  for(const apiMode of ["direct","proxy"]){
    const {c,w,panel,input,view,press,localStorage}=await app({"gain-ai-settings":JSON.stringify({
      apiMode,enabled:true,apiBaseUrl:"https://test.invalid",proxyUrl:"https://proxy.invalid",apiKey:"fixture-secret"
    })});
    let invalid=false;
    const requests=[];
    w.AppleHealth={forCoach(){throw Error("unexpected health request");}};
    c.fetch=async(url,opts)=>{
      const body=JSON.parse(opts.body),messages=body.messages||body.payload.messages;
      const payload=JSON.parse(messages[1].content.split("用户当前数据：\n")[1].split("\n输出要求")[0]);
      requests.push({body,payload});
      const plan=copy(saved);
      if(requests.length>1)plan.days[0].items[0].amount=11;
      if(invalid)plan.days[0].items[0].exerciseKey="unknown";
      const response=apiMode==="proxy"?{data:plan}:{choices:[{message:{content:JSON.stringify(plan)}}]};
      return {ok:true,json:async()=>response};
    };
    assert.equal(panel.planner.fromChat("我体重62.5kg，一周训练3天，请帮我设计训练计划"),true);
    assert.equal(requests.length,0);input("notes","不安排跳跃");await press("ai");
    assert.match(view.innerHTML,/AI 方案/);
    const {body,payload}=requests[0];
    assert.equal(payload.profile.weight,62.5);assert.deepEqual(payload.profile.weekdays,[1,3,5]);
    assert.equal(body.max_tokens||body.settings.maxTokens,8000);
    assert.doesNotMatch(JSON.stringify(body),/fixture-secret|actualTraining|appleHealth|58kg|exerciseEntries/);
    assert.ok(payload.exerciseCatalog.some(a=>a.exerciseKey==="plank"));
    assert.ok(!payload.exerciseCatalog.some(a=>a.exerciseKey==="db-curl"));
    input("revision","第一项改成每组11次");await press("revise");
    assert.equal(requests[1].payload.initialRequirements,"不安排跳跃");
    assert.equal(requests[1].payload.currentDraft.days.length,7);
    assert.match(view.innerHTML,/2组 × 11次/);
    invalid=true;input("revision","换一个动作");await press("revise");
    assert.match(view.innerHTML,/不在当前可用动作库/);assert.match(view.innerHTML,/2组 × 11次/);
    assert.equal(localStorage.getItem("gain-plan-template"),null);
    assert.doesNotMatch(JSON.stringify(localStorage._store),/62\.5|不安排跳跃/);
  }
});

test("adopting a plan preserves checked days, actual reps, and weekly changes while obsolete previews cannot write",async()=>{
  const {c,w,open,press,view,localStorage}=await app();
  c.ensureDailyLogSnapshot("2026-12-16",{persist:true});
  c.togglePlanCheck("d2_i0");
  const day=copy(c.getPlanDays()[2]),log=copy(c.getDailyLogs()["2026-12-16"]),checks=copy(c.getPlanChecks());
  const previous=c.getPlanDays()[4];
  c.persistVisualPlanDay(4,{...previous,items:["俯卧撑 3组 × 9次"]},"week");
  open();await press("local");assert.match(view.innerHTML,/保留原安排的日期有周三、周五/);
  const unmodified=copy(localStorage._store);
  w.PlanEditor={hasDraft:i=>i===3};
  await press("apply");assert.match(view.innerHTML,/未保存的修改/);
  assert.deepEqual(copy(localStorage._store),unmodified);
  w.PlanEditor=null;
  await press("apply");
  assert.deepEqual(copy(c.getPlanDays()[2].items),day.items);
  assert.deepEqual(copy(c.getPlanDays()[4].items),["俯卧撑 3组 × 9次"]);
  assert.notDeepEqual(copy(c.getPlanTemplate().days[2].items),day.items);
  assert.deepEqual(copy(c.getDailyLogs()["2026-12-16"]),log);assert.deepEqual(copy(c.getPlanChecks()),checks);
  open();await press("local");c.togglePlanCheck("d2_i1");
  const before=copy(localStorage._store);await press("apply");
  assert.match(view.innerHTML,/已经变化/);assert.deepEqual(copy(localStorage._store),before);
});

test("cloud startup restores a personalized template without replaying onboarding or sharing body fields",async()=>{
  const db=require("./cloud-fixture").cloudTable();
  async function device(){
    const a=await app({"supabase-auto-sync-enabled":"1"}),journal=new Map();
    a.c.crypto.randomUUID=require("node:crypto").randomUUID;
    a.c.testCloud=db.client;
    a.w.indexedDB={};
    a.c.applyAppStateToUi=()=>a.panel.planner.refreshWelcome();
    a.c.cloudJournal=async(key,value,{keepExisting=false}={})=>{
      if(value!==undefined&&(!keepExisting||!journal.has(key)))journal.set(key,structuredClone(value));
      return journal.get(key);
    };
    vm.runInContext("sb=testCloud;initialCloudBase=checkpointContent(appState.load())",a.c);
    a.sync=async()=>assert.ok(await a.c.resolveAutoSyncState("test"),a.el("cloudSyncHint").textContent);
    return a;
  }
  const first=await device(),second=await device();
  first.open();first.input("weight","61.75");first.input("height","172.25");
  await first.press("choose",{choice:"targets",value:"肩部"});
  await first.press("local");await first.press("apply");await first.sync();
  assert.doesNotMatch(JSON.stringify(db.row),/61\.75|172\.25/);
  db.onRead=()=>assert.equal(second.el("coachWelcome").hidden,true);
  await second.sync();
  assert.equal(second.el("coachWelcome").hidden,true);
  assert.deepEqual(copy(second.c.getPlanDays()),copy(first.c.getPlanDays()));
  assert.equal(second.c.getPlanTemplate().meta.goal,"均衡健身 · 肩部");
  second.open();await second.press("saved");
  assert.match(second.view.innerHTML,/一周计划预览/);
  assert.doesNotMatch(second.view.innerHTML,/61\.75|172\.25/);
});
