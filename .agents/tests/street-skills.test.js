"use strict";
const assert=require("node:assert/strict"),test=require("node:test"),vm=require("node:vm");
const {read}=require("./webapp-sources");
const C=require("../../training-core"),P=require("../../coach-planner"),W=require("../../training-workout");
const actions=require("../../训练动作库/actions.json").actions;
const skills=actions.filter(a=>a.normalizationTags.includes("street-skill"));
const families=[
  ["front-lever",34,["前水平"]],
  ["planche",32,["俄挺","饿挺","俄式挺身"]],
  ["one-arm-pullup",28,["单手引体","单臂引体","单引"]]
];
const keys=rows=>Array.from(rows,a=>a.exerciseKey).sort();

async function app(){
  const fixture=read(".agents/tests/daily-log-v2-action-library.test.js").split("\ntest(")[0];
  const env={require,__dirname,__filename,console,setTimeout,clearTimeout,setInterval,clearInterval};
  vm.runInNewContext(fixture+"\nglobalThis.run=loadApp",env);
  const {context:c,document}=env.run();
  Object.assign(c.window,{TrainingCore:C,TrainingWorkout:W});
  const loaded=await c.loadExerciseLibraryFromFiles({ok:true,json:async()=>({actions})});
  assert.equal(loaded.status,"loaded");
  const search=vm.runInContext("query=>{exerciseLibraryQuery=query;return getFilteredExerciseLibrary(getExerciseLibrary());}",c);
  return {c,search,el:id=>document.getElementById(id)};
}

test("street skill search expands families only in the library and template picker, keeping filters",async()=>{
  const {c,search,el}=await app();
  assert.equal(skills.length,94);
  assert.deepEqual(keys(search("").filter(a=>a.normalizationTags.includes("street-skill"))),keys(skills));
  const doc=c.document;
  doc.body.append=doc.addEventListener=()=>{};
  el("pe-overlay").querySelector=()=>el("sheet");
  el("planModuleNameEdit").setCustomValidity=()=>{};
  el("pe-rows").children=[];
  c.createLiquidDock=()=>({cancel(){}});
  c.window.TrainingEnhancements={filterLibrary:rows=>rows,planLibrary:()=>true};
  vm.runInContext(read("plan-editor-ui.js"),c);
  c.window.PlanEditor.newTemplate();
  el("pe-add").onclick();
  const pick=q=>{
    el("pe-search").value=q;
    el("pe-search").oninput();
    return Array.from(el("pe-results").innerHTML.matchAll(/data-add-exercise="([^"]+)"/g),m=>m[1]).sort();
  };
  for(const [tag,size,queries] of families){
    const expected=keys(skills.filter(a=>a.normalizationTags.includes(tag)));
    assert.equal(expected.length,size,tag);
    for(const query of queries){
      assert.deepEqual(keys(search(query)),expected,query);
      assert.deepEqual(pick(query),expected,query);
    }
  }
  c.window.TrainingEnhancements.filterLibrary=rows=>rows.filter(a=>a.primaryMuscles.includes("abs"));
  el("pe-muscle").value="abs";
  const front=skills.filter(a=>a.normalizationTags.includes("front-lever"));
  assert.deepEqual(keys(search("前水平")),keys(front.filter(a=>a.primaryMuscles.includes("abs"))));
  assert.deepEqual(pick("前水平"),keys(front.filter(a=>[...a.primaryMuscles,...a.secondaryMuscles].includes("abs"))));
  assert.equal(search("无此专项运动").length,0);
});

test("exercise names and aliases resolve a single movement, including English before shorter partial names",async()=>{
  const {c}=await app(),library=c.getExerciseLibrary();
  for(const a of skills){
    for(const name of new Set([a.displayName,a.englishName,...a.aliases])){
      assert.equal(c.readExerciseLibraryAction(name)?.exerciseKey,a.exerciseKey,name);
      assert.equal(c.resolveExerciseMention(name,{exerciseLibrary:library}).exerciseKey,a.exerciseKey,name);
    }
    for(const name of [a.englishName.toLowerCase(),a.englishName.toUpperCase()]){
      assert.equal(c.readExerciseLibraryAction(name)?.exerciseKey,a.exerciseKey,name);
      assert.equal(c.getPlanGroupSpecs(name+" 2组").specs[0].action.exerciseKey,a.exerciseKey,name);
    }
  }
  for(const [name,key] of [["引体","pullup"],["PULL UP","pullup"],["PUSH-UP","standard-pushup"],
      ["scapular pull-up","scapular-pull"],["水平引体","horizontal-pullup"],["前水平","fl-full"],["俄挺","pl-full"],["单引","oap-full"]]){
    assert.equal(c.readExerciseLibraryAction(name)?.exerciseKey,key,name);
  }
  // A partial term works as a browse filter, but must not upgrade old records to advanced skills.
  for(const text of ["反手引体","单腿","悬挂"]){
    assert.ok(!c.readExerciseLibraryAction(text)?.normalizationTags.includes("street-skill"),text);
  }
});

test("manual skill selection keeps keys, record units, per-side quantities and previously recorded facts",async()=>{
  const {c}=await app();
  assert.equal(skills.filter(a=>a.recordingMode==="time").length,40);
  assert.equal(skills.filter(a=>a.laterality==="unilateral").length,34);
  for(const a of skills){
    const side=a.laterality==="unilateral",time=a.recordingMode==="time";
    const text=a.displayName+" 2组 × "+(side?"每侧":"")+"5"+(time?"秒":"次");
    for(const key of [undefined,a.exerciseKey]){
      const {specs}=c.getPlanGroupSpecs(text,{},null,key);
      assert.equal(specs.length,1,text);
      const [s]=specs;
      assert.equal(s.action.exerciseKey,a.exerciseKey,text);
      assert.equal(s.plannedGroups,2,text);
      assert.equal(s.dose.perSide,side,text);
      assert.equal(s.dose.unit,time?"秒":"次",text);
      assert.equal(C.prescribedValue(s,0),5,text);
      const log={date:"2026-12-27",planProgressItems:[{itemId:"x",exerciseKey:a.exerciseKey,snapshotItemText:text}]};
      const [e]=C.recordPlanGroups(log,"x",specs,{complete:true}).exerciseEntries;
      assert.equal(e.exerciseKey,a.exerciseKey,text);
      assert.equal(e.sets.length,2,text);
      const fields=side?(time?["leftSeconds","rightSeconds"]:["leftReps","rightReps"]):[time?"durationSeconds":"reps"];
      for(const set of e.sets)for(const field of fields)assert.equal(set[field],5,text+" "+field);
    }
  }
  const prior={itemId:"old",simpleSetTargets:[{exerciseKey:"pullup"}]};
  const log={exerciseEntries:[{exerciseKey:"pullup",displayNameSnapshot:"引体向上",planItemId:"old",
    mode:"reps",laterality:"bilateral",sets:[{status:"completed",phase:"work",reps:4}]}]};
  const [historical]=c.getPlanGroupSpecs("负重引体向上 1组 × 4次",log,prior).specs;
  assert.equal(historical.action.exerciseKey,"pullup");
  assert.equal(historical.recorded,1);
});

test("local and AI general plans retain the pre-existing candidate library at every level",()=>{
  const ordinary=actions.filter(a=>!skills.includes(a));
  for(const level of P.levels){
    const profile=P.normalize({level,gear:P.gear}),pool=P.catalog(profile,actions);
    assert.deepEqual(keys(pool),keys(P.catalog(profile,ordinary)));
    const draft=P.localPlan(profile,pool);
    assert.deepEqual(draft,P.localPlan(profile,P.catalog(profile,ordinary)));
    assert.deepEqual(keys(P.request(profile,pool).exerciseCatalog),keys(pool));
    draft.days[0].items[0].exerciseKey="pl-full";
    assert.throws(()=>P.validate(profile,pool,draft),/不在当前可用动作库/);
  }
});
