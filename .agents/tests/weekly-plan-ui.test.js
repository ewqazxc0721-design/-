const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
function shell(localStorageValues={}){
 let source=fs.readFileSync(path.join(__dirname,'daily-log-v2-action-library.test.js'),'utf8').split('\ntest(')[0];
 source=source.replace('globalThis.__testApi = {','globalThis.__testApi = {normalizePlanTemplate,getPlanTemplate,getPlanDays,getCurrentWeekRange,setPlanTemplate,getWeeklyTrainingModules,weeklyModuleChoices,buildWeeklyPlanExport,applyWeeklyDayOrder,changeScheduledTrainingModule,persistVisualPlanDay,');
 source=source.replace('const window = {','const window = { TrainingCore:require("../../training-core.js"),');
 const env={require,__dirname,__filename,console,setTimeout,clearTimeout,setInterval,clearInterval};vm.runInNewContext(source+'\nglobalThis.run=loadApp;',env);return env.run({localStorageValues});
}
function visibleWeek(api){
 return Array.from(api.getPlanDays(),d=>({
  day:d.day,weekday:d.weekday,moduleId:d.moduleId||'',moduleName:d.moduleName||'',moduleType:d.moduleType||'',
  focus:d.focus,items:Array.from(d.items),protein:d.protein
 }));
}
function reordered(week,order){
 return order.map((source,i)=>({...week[source],day:week[i].day,weekday:week[i].weekday}));
}
function verifyWeek({api,localStorage},expected){
 assert.deepEqual(visibleWeek(api),expected);
 const reload=shell(localStorage._store);
 assert.deepEqual(visibleWeek(reload.api),expected);
 return reload;
}
function content({focus,items,protein}){
 return {focus,items:Array.from(items),protein};
}
function currentSlots(api){
 const choices=api.weeklyModuleChoices(),week=visibleWeek(api);
 assert.equal('unused' in choices,false);
 assert.deepEqual(Array.from(choices.slots,s=>s.index),[0,1,2,3,4,5,6]);
 assert.deepEqual(Array.from(choices.slots,s=>s.day),week.map(d=>d.day));
 assert.deepEqual(Array.from(api.getWeeklyTrainingModules(),content),week.map(content));
 return choices.slots;
}
function verifyExport(api){
 const exported=api.buildWeeklyPlanExport();
 const order=Array.from(exported.schedule.moduleOrder);
 assert.deepEqual(order,Array.from(exported.days,d=>d.moduleId));
 assert.deepEqual(Array.from(exported.modules,m=>m.id).sort(),[...new Set(order)].sort());
 const rebuilt=api.normalizePlanTemplate({modules:exported.modules,schedule:exported.schedule});
 assert.deepEqual(Array.from(rebuilt.days,content),visibleWeek(api).map(content));
 assert.deepEqual(visibleWeek(shell({'gain-plan-template':JSON.stringify(exported)}).api),visibleWeek({getPlanDays:()=>rebuilt.days}));
 return exported;
}
const swapMondayThursday=[3,1,2,0,4,5,6];
test('choosing an occupied module swaps Monday rest and Thursday chest in either direction',()=>{
 for(const [index,id] of [[3,'full_rest'],[0,'chest_strength']]){
  const app=shell(),initial=visibleWeek(app.api),template=app.api.getPlanTemplate();
  app.api.changeScheduledTrainingModule(index,id);
  const reload=verifyWeek(app,reordered(initial,swapMondayThursday));
  assert.deepEqual(structuredClone(reload.api.getPlanTemplate()),structuredClone(template));
  reload.api.changeScheduledTrainingModule(index,initial[index].moduleId);
  verifyWeek(reload,initial);
 }
});
test('when a saved plan repeats a module, the chosen source date disambiguates the swap',()=>{
 const template=shell().api.getPlanTemplate();
 template.days[6]={...template.days[0],day:'周日',weekday:7};
 template.schedule.moduleOrder[6]='full_rest';
 const app=shell({'gain-plan-template':JSON.stringify(template)});
 app.api.persistVisualPlanDay(6,{...app.api.getPlanDays()[6],items:['散步 29分钟']},'week');
 const initial=visibleWeek(app.api),slots=currentSlots(app.api);
 assert.equal(slots[0].id,slots[6].id);
 assert.equal(slots[0].label,slots[6].label);
 assert.throws(()=>app.api.changeScheduledTrainingModule(3,'full_rest'));
 assert.throws(()=>app.api.changeScheduledTrainingModule(3,'full_rest',1));
 assert.deepEqual(visibleWeek(app.api),initial);
 app.api.changeScheduledTrainingModule(3,'full_rest',6);
 const reload=verifyWeek(app,reordered(initial,[0,1,2,6,4,5,3]));
 assert.deepEqual(structuredClone(reload.api.getPlanTemplate()),structuredClone(template));
});
test('the selector moves both edited days from the visible week, including a prior temporary reorder',()=>{
 const app=shell(),{api}=app;
 api.applyWeeklyDayOrder(swapMondayThursday,{source:'coach_week_order'});
 api.persistVisualPlanDay(0,{...api.getPlanDays()[0],focus:'胸部调整',items:['宽距俯卧撑 2组 × 12次'],protein:'训练后加餐'},'week');
 api.persistVisualPlanDay(3,{...api.getPlanDays()[3],focus:'主动恢复',items:['散步 18分钟'],protein:'正常三餐'},'week');
 const edited=visibleWeek(api);
 assert.equal(edited[0].moduleId,'chest_strength');
 assert.equal(edited[3].moduleId,'full_rest');
 api.changeScheduledTrainingModule(0,'full_rest');
 verifyWeek(app,reordered(edited,swapMondayThursday));
});
test('selecting the current module leaves a custom prescription intact',()=>{
 const app=shell(),{api}=app;
 api.persistVisualPlanDay(3,{...api.getPlanDays()[3],items:['宽距俯卧撑 2组 × 9次']},'week');
 const edited=visibleWeek(api);
 api.changeScheduledTrainingModule(3,edited[3].moduleId);
 verifyWeek(app,edited);
});
test('moving an imported day without a module clears the destination label',()=>{
 const template=shell().api.getPlanTemplate();
 template.days[0]={day:'周一',weekday:1,focus:'个人安排',items:['散步 17分钟'],protein:''};
 const app=shell({'gain-plan-template':JSON.stringify(template)}),initial=visibleWeek(app.api);
 app.api.changeScheduledTrainingModule(0,'chest_strength');
 const reload=verifyWeek(app,reordered(initial,swapMondayThursday));
 const moved=reload.api.weeklyModuleChoices().slots[3];
 assert.equal(moved.label,'个人安排');
 reload.api.changeScheduledTrainingModule(0,moved.id,3);
 verifyWeek(reload,initial);
});
test('legacy template choices map only the seven actual days despite missing and stale module ids',()=>{
 const template=shell().api.getPlanTemplate();
 template.modules=template.modules.filter(m=>!['pullup_back','shoulders_core','recovery_core'].includes(m.id));
 template.modules.push({id:'special',name:'自选训练',items:[{name:'深蹲',sets:3,reps:8}]});
 for(const i of [1,4,5]){
  delete template.days[i].moduleId;
  delete template.days[i].moduleName;
  template.schedule.moduleOrder[i]='day-'+i;
 }
 template.days[6].moduleId=template.schedule.moduleOrder[6]='full_rest';
 template.days[6].moduleName='完全休息';
 const app=shell({'gain-plan-template':JSON.stringify(template)}),{api}=app;
 const slots=currentSlots(api);
 assert.deepEqual(Array.from(slots,s=>s.id),['full_rest','pullup_back','legs_core','chest_strength','shoulders_core','arms_core','recovery_core']);
 assert.deepEqual(Array.from(slots,s=>s.label),['完全休息','引体向上 + 背部','腿部 + 核心','胸部主练 + 三头','肩部 + 核心','手臂 + 腹部补强','休息 + 轻核心恢复']);
 const initial=visibleWeek(api);
 api.changeScheduledTrainingModule(3,'recovery_core',6);
 const reload=verifyWeek(app,reordered(initial,[0,1,2,6,4,5,3]));
 assert.equal(currentSlots(reload.api)[3].label,'休息 + 轻核心恢复');
 assert.ok(reload.api.getPlanTemplate().modules.some(m=>m.id==='special'));
 assert.ok(!verifyExport(reload.api).modules.some(m=>m.id==='special'));
});
test('editing a legacy recovery day does not replace the separate rest module',()=>{
 const template=shell().api.getPlanTemplate();
 template.modules=template.modules.filter(m=>m.id!=='recovery_core');
 template.days[6].moduleId=template.schedule.moduleOrder[6]='full_rest';
 template.days[6].moduleName='完全休息';
 const {api,localStorage}=shell({'gain-plan-template':JSON.stringify(template)});
 const monday=visibleWeek(api)[0];
 api.persistVisualPlanDay(6,{...api.getPlanDays()[6],focus:'周日轻恢复',items:['散步 18分钟']},'template');
 const reload=shell(localStorage._store),saved=reload.api.getPlanTemplate();
 assert.deepEqual(visibleWeek(reload.api)[0],monday);
 assert.deepEqual(Array.from(saved.modules.find(m=>m.id==='full_rest').items),monday.items);
 assert.equal(saved.days[6].moduleId,'recovery_core');
 assert.equal(saved.schedule.moduleOrder[6],'recovery_core');
 assert.equal(saved.modules.find(m=>m.id==='recovery_core').items[0],'散步 18分钟');
 assert.equal(reload.api.weeklyModuleChoices().slots[6].label,'休息 + 轻核心恢复');
});
test('a weekly override excludes the displaced template day from choices and export',()=>{
 const {api,localStorage}=shell();
 api.persistVisualPlanDay(3,{...api.getPlanDays()[0],day:'周四',weekday:4},'week');
 const app=shell(localStorage._store);
 assert.ok(!currentSlots(app.api).some(s=>s.id==='chest_strength'));
 assert.throws(()=>app.api.changeScheduledTrainingModule(3,'chest_strength'));
 assert.ok(!verifyExport(app.api).modules.some(m=>m.id==='chest_strength'));
 assert.equal(app.api.getPlanTemplate().days[3].moduleId,'chest_strength');
});
test('a saved variant sharing a preset id moves independently of the other day',()=>{
 const template=shell().api.getPlanTemplate();
 template.days[6]={...template.days[0],day:'周日',weekday:7,items:['散步 29分钟']};
 template.schedule.moduleOrder[6]='full_rest';
 const app=shell({'gain-plan-template':JSON.stringify(template)}),initial=visibleWeek(app.api);
 const source=currentSlots(app.api)[6];
 app.api.changeScheduledTrainingModule(3,source.id,source.index);
 const reload=verifyWeek(app,reordered(initial,[0,1,2,6,4,5,3]));
 verifyExport(reload.api);
});
test('same-name custom days without module ids swap by selected date',()=>{
 const days=visibleWeek(shell().api).map(({day,weekday},i)=>({day,weekday,focus:'自定背部',items:['划船 3组 × '+(i+6)+'次'],protein:'正常三餐'}));
 const app=shell({'gain-temp-daily-plan-overrides':JSON.stringify({...days})}),initial=visibleWeek(app.api);
 const slots=currentSlots(app.api),source=slots[3];
 assert.ok(slots.every(s=>!s.id && s.label==='自定背部'));
 app.api.changeScheduledTrainingModule(0,source.id,source.index);
 const reload=verifyWeek(app,reordered(initial,swapMondayThursday));
 verifyExport(reload.api);
});
test('a swapped weekly edit survives export and reimport without the original prescription',()=>{
 const app=shell(),{api}=app,initial=visibleWeek(api);
 api.persistVisualPlanDay(3,{...api.getPlanDays()[3],items:['宽距俯卧撑 2组 × 9次']},'week');
 const edited=visibleWeek(api),source=currentSlots(api)[3];
 api.changeScheduledTrainingModule(0,source.id,source.index);
 const reload=verifyWeek(app,reordered(edited,swapMondayThursday));
 const exported=verifyExport(reload.api);
 assert.equal(exported.days[3].moduleId,'full_rest');
 assert.ok(!exported.modules.some(m=>JSON.stringify(m.items)===JSON.stringify(initial[3].items)));
 assert.deepEqual(Array.from(reload.api.getPlanTemplate().days[3].items),initial[3].items);
});
test('a full reorder retargets progress but keeps completed work on its actual date and in stats',()=>{
 const app=shell(),{api,localStorage}=app,initial=visibleWeek(api),template=api.getPlanTemplate();
 const [mon,,,thu]=api.getCurrentWeekRange().dates;
 api.ensureDailyLogSnapshot(mon,{persist:true});
 api.ensureDailyLogSnapshot(thu,{persist:true});
 const logs=api.getDailyLogs(),item=logs[thu].planProgressItems[1];
 logs[thu].exerciseEntries=[{id:'actual',exerciseKey:item.exerciseKey,planItemId:item.itemId,planText:item.snapshotItemText,
   sets:[{id:'work-1',status:'completed',reps:12}]}];
 localStorage.setItem('gain-daily-logs',JSON.stringify(logs));
 api.applyWeeklyDayOrder(swapMondayThursday);
 const reload=verifyWeek(app,reordered(initial,swapMondayThursday));
 const saved=reload.api.getDailyLogs();
 assert.deepEqual(structuredClone(reload.api.getPlanTemplate()),structuredClone(template));
 for(const index of [0,3]){
  assert.equal(reload.api.getPlanDays()[index].isTemporary,false);
  assert.equal(reload.api.getPlanDays()[index].temporaryMessage,'');
 }
 for(const date of [mon,thu]){
  assert.equal(saved[date].planSource,'weekly_plan');
  assert.equal(saved[date].isTemporaryPlan,false);
 }
 assert.equal(saved[mon].dayType,'training');
 assert.equal(saved[thu].dayType,'note_only');
 assert.deepEqual(Array.from(saved[mon].planProgressItems,p=>p.snapshotItemText),initial[3].items);
 assert.deepEqual(Array.from(saved[thu].planProgressItems,p=>p.snapshotItemText),initial[0].items.slice(1));
 assert.deepEqual(Array.from(saved[thu].planProgressItems,p=>p.planCheckKey),['d3_i1','d3_i2']);
 assert.equal(saved[mon].exerciseEntries?.length||0,0);
 assert.equal(saved[thu].exerciseEntries[0].id,'actual');
 assert.equal(saved[thu].exerciseEntries[0].sets[0].reps,12);
 assert.equal(saved[thu].exerciseEntries[0].planItemId,null);
 const metrics=require('../../training-core.js').weeklyFeedbackMetrics(saved,api.getExerciseLibrary(),{from:mon,to:thu});
 assert.equal(metrics.trainingDays,1);
 assert.equal(metrics.pushupBest,12);
 assert.deepEqual(Array.from(saved[mon].allItems),initial[3].items);
 assert.deepEqual(Array.from(saved[thu].allItems),initial[0].items);
});
test('the default week keeps the exported daily edits, even after reselecting modules',()=>{
 const {api,localStorage}=shell(),template=api.getPlanTemplate();
 const days=template.days;
 assert.deepEqual(Array.from(days,d=>d.items.length),[3,7,6,6,6,6,6]);
 assert.deepEqual(Array.from(days,d=>d.moduleId),Array.from(template.schedule.moduleOrder));
 assert.deepEqual(Array.from(template.modules,m=>m.id),Array.from(template.schedule.moduleOrder));
 assert.equal(days[1].items[1],'引体向上 6组 × 10次');
 assert.equal(days[4].items.at(-1),'腹部补充：平板支撑2组 x 120秒');
 assert.notEqual(days[0].moduleId,days[6].moduleId);
 assert.match(days[6].items.at(-1),/腹式呼吸/);
 const rebuilt=api.normalizePlanTemplate({modules:template.modules,schedule:template.schedule});
 assert.deepEqual(rebuilt.days,days);
 template.modules.find(m=>m.id===days[1].moduleId).items[1]='编辑中';
 template.schedule.moduleOrder.reverse();
 assert.equal(localStorage.getItem('gain-plan-template'),null);
 assert.deepEqual(api.getPlanTemplate().days,days);
 assert.deepEqual(Array.from(api.getPlanTemplate().schedule.moduleOrder),Array.from(days,d=>d.moduleId));
 assert.equal(api.getPlanTemplate().modules.find(m=>m.id===days[1].moduleId).items[1],days[1].items[1]);
});
test('a saved plan and its check-ins take priority over the new default',()=>{
 const {api,localStorage}=shell();
 localStorage.setItem('gain-plan-template',require('./webapp-sources').historicalPlan);
 localStorage.setItem('gain-plan-checks',JSON.stringify({d0_i0:true}));
 const stored=JSON.stringify(localStorage._store);
 assert.equal(api.getPlanDays()[0].items[0],'侧平举 4组 × 15–20次');
 assert.equal(JSON.stringify(localStorage._store),stored);
});
test('module-based plans retain the module library and the chosen weekly order',()=>{
 const {api}=shell();const input={version:4,modules:[{id:'push',name:'胸部',focus:'胸',items:['俯卧撑 3组']},{id:'pull',name:'背部',focus:'背',items:['引体向上 4组']}],schedule:{weekStart:api.getPlanTemplate().meta.weekStart,moduleOrder:['pull','push','pull','push','pull','push','pull']}};
 const result=api.normalizePlanTemplate(input);assert.equal(result.modules.length,2);assert.equal(result.days[0].moduleId,'pull');assert.equal(result.days[0].items[0],'引体向上 4组');
});
test('whole-day moves preserve edited content while performed facts stay at their real date',()=>{
 const {api,localStorage}=shell();const template=api.getPlanTemplate();template.days[0].items=['俯卧撑 3组'];template.days[1].items=['深蹲 4组'];api.setPlanTemplate(template);
 api.persistVisualPlanDay(0,{...api.getPlanDays()[0],items:['俯卧撑 5组']},'week',[0]);
 localStorage.setItem('gain-daily-logs',JSON.stringify({'2026-11-02':{date:'2026-11-02',exerciseEntries:[{id:'actual',sets:[{id:'set',reps:12}]}]}}));
 api.applyWeeklyDayOrder([1,0,2,3,4,5,6]);assert.equal(api.getPlanDays()[0].items[0],'深蹲 4组');assert.equal(api.getPlanDays()[1].items[0],'俯卧撑 5组');assert.equal(api.getDailyLogs()['2026-11-02'].exerciseEntries[0].id,'actual');
});
test('off-week presets and invalid source dates cannot replace a scheduled day',()=>{
 const template=shell().api.getPlanTemplate();
 template.modules.push({id:'special',name:'自选训练',items:['深蹲 3组']});
 const app=shell({'gain-plan-template':JSON.stringify(template)}),{api,localStorage}=app;
 const before=visibleWeek(api),storage=JSON.stringify(localStorage._store);
 for(const id of ['special','shoulder_focus']){
  assert.throws(()=>api.changeScheduledTrainingModule(3,id));
  assert.throws(()=>api.changeScheduledTrainingModule(3,id,-1));
  assert.throws(()=>api.changeScheduledTrainingModule(3,id,0));
 }
 assert.throws(()=>api.changeScheduledTrainingModule(3,'full_rest',-1));
 assert.equal(JSON.stringify(localStorage._store),storage);
 verifyWeek(app,before);
});
test('invalid weekly orders do not overwrite plans',()=>{
 const {api,localStorage}=shell(),before=JSON.stringify(localStorage._store);assert.throws(()=>api.applyWeeklyDayOrder([0,0,1,2,3,4,5]));assert.equal(JSON.stringify(localStorage._store),before);
});
