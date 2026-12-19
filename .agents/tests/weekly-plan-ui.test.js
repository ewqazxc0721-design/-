const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
function shell(localStorageValues={},now=new Date(2026,11,20,23,59,59)){
 // This app calculates week boundaries with new Date() as well as Date.now().
 // Keep both clocks local to this VM, including when a tab stays open overnight.
 class AppDate extends Date{
  constructor(...args){super(...(args.length?args:[AppDate.now()]));}
  static now(){return now.getTime();}
 }
 let source=fs.readFileSync(path.join(__dirname,'daily-log-v2-action-library.test.js'),'utf8').split('\ntest(')[0];
 source=source.replace('globalThis.__testApi = {','globalThis.__testApi = {normalizePlanTemplate,getPlanTemplate,getPlanDays,getCurrentWeekRange,setPlanTemplate,getWeeklyTrainingModules,weeklyModuleChoices,buildWeeklyPlanExport,applyWeeklyDayOrder,changeScheduledTrainingModule,persistVisualPlanDay,getPlanChecks,commitTrainingEntries,');
 source=source.replace('const window = {','const window = { TrainingCore:require("../../training-core.js"),');
 const env={require,__dirname,__filename,console,setTimeout,clearTimeout,setInterval,clearInterval,Date:AppDate};
 vm.runInNewContext(source+'\nglobalThis.run=loadApp;',env);
 return {...env.run({localStorageValues,now}),now:()=>new Date(AppDate.now()),advanceTo:date=>{AppDate.now=()=>date.getTime();}};
}
function visibleWeek(api){
 return Array.from(api.getPlanDays(),d=>({
  day:d.day,weekday:d.weekday,moduleId:d.moduleId||'',moduleName:d.moduleName||'',moduleType:d.moduleType||'',
  focus:d.focus,items:Array.from(d.items),protein:d.protein
 }));
}
function checklist(storage={}){
 const app=shell(storage,new Date(2026,11,19,20,14)),{context,api}=app;
 const read=file=>fs.readFileSync(path.join(__dirname,'../..',file),'utf8');
 context.document.addEventListener=()=>{};
 context.alert=message=>assert.fail(message);
 // Run both the real UI handlers and the set clock in the same isolated week.
 vm.runInContext(read('training-core.js')+'\nwindow.TrainingCore=TrainingCore;',context);
 vm.runInContext(read('training-ui.js').replace('  mount();','  window.testRecords={planGroupContext,saveEntries};mount();'),context);
 const date=api.getCurrentWeekRange().dates[5];
 return {...app,date,click:i=>context.togglePlanCheck('d5_i'+i),log:()=>api.getDailyLogs()[date],
   snapshot:()=>vm.runInContext('appState.load()',context),merge:(base,left,right)=>context.rebaseCloudEdits(base,left,right)};
}
function checkRows(app,expected){
 const keys=expected.map(i=>'d5_i'+i),log=app.log();
 assert.deepEqual(Object.keys(app.api.getPlanChecks()).filter(k=>k.startsWith('d5_')).sort(),keys);
 assert.deepEqual(Array.from(log.completedItems),expected.map(i=>log.allItems[i]));
 assert.equal(log.completedCount,expected.length);
 assert.match(app.api.renderCalendarDetailForDate(app.date),new RegExp('完成项：'+expected.length+'/6'));
 const html=app.document.getElementById('planContainer').innerHTML;
 assert.deepEqual([...html.matchAll(/data-check="(d5_i\d+)"[^>]+aria-pressed="true"/g)].map(m=>m[1]),keys);
}
function editedSaturday(app,focus){
 const {api,date}=app,day=api.getPlanDays()[5];
 api.ensureDailyLogSnapshot(date);
 api.persistVisualPlanDay(5,{...day,focus:focus||day.focus},'week',day.items.map((_,i)=>i));
}
test('edited recovery reminders and training rows stay checked independently',()=>{
 const app=checklist();
 editedSaturday(app);
 for(const [i,expected] of [[0,[0]],[3,[0,3]],[1,[0,1,3]],[4,[0,1,3,4]],[2,[0,1,2,3,4]],[3,[0,1,2,4]]]){
   app.click(i);checkRows(app,expected);
 }
 assert.equal(app.log().exerciseEntries.length,2);
 const next=checklist(app.localStorage._store);
 next.api.ensureDailyLogSnapshot(next.date);
 next.click(1);checkRows(next,[0,2,4]);
 next.context.completeDay(5);checkRows(next,[0,1,2,3,4,5]);
 next.context.togglePlanCheck('d1_i1');checkRows(next,[0,1,2,3,4,5]);
 next.click(4);checkRows(next,[0,1,2,3,5]);
 assert.equal(next.api.getPlanChecks().d1_i1,true);
 next.context.resetPlanChecks();checkRows(next,[]);
});
test('a reminder with a legacy progress row survives another check and stays off after cancellation',()=>{
 const app=checklist();
 editedSaturday(app,'调整');
 assert.equal(app.log().planProgressItems[0].planCheckKey,'d5_i0');
 app.click(0);app.click(3);checkRows(app,[0,3]);
 app.api.ensureDailyLogSnapshot(app.date);
 app.click(0);app.click(2);checkRows(app,[2,3]);
 assert.equal(app.log().planProgressItems[0].completedAmount,0);
 assert.equal(app.log().exerciseEntries.some(e=>e.planCheckKey==='d5_i0'),false);
});
test('cloud rebase keeps independent checks and respects a concurrent reminder cancellation',()=>{
 const app=checklist();
 editedSaturday(app);
 const base=app.snapshot(),other=checklist(app.localStorage._store);
 app.click(0);
 assert.equal(app.merge(base,app.snapshot(),base).planChecks.d5_i0,true);
 app.click(1);other.click(2);other.click(4);
 for(const [left,right] of [[app,other],[other,app]]){
   const merged=app.merge(base,left.snapshot(),right.snapshot());
   assert.deepEqual(Object.keys(merged.planChecks).sort(),['d5_i0','d5_i1','d5_i2','d5_i4']);
   assert.equal(merged.dailyLogs[app.date].completedCount,4);
 }
 const before=app.snapshot(),peer=checklist(app.localStorage._store);
 peer.click(4);app.click(0);
 const merged=app.merge(before,app.snapshot(),peer.snapshot());
 assert.deepEqual(Object.keys(merged.planChecks).sort(),['d5_i1','d5_i4']);
 assert.deepEqual(Array.from(merged.dailyLogs[app.date].completedItems),[app.log().allItems[1],app.log().allItems[4]]);
});
test('a moved reminder keeps its own check and a replacement row never inherits it',()=>{
 const app=checklist();
 editedSaturday(app);
 app.click(0);app.click(1);
 const before=app.snapshot(),day=app.api.getPlanDays()[5],order=[3,1,2,0,4,5];
 app.advanceTo(new Date(+app.now()+1000));
 app.api.persistVisualPlanDay(5,{...day,items:order.map(i=>day.items[i])},'week',order);
 app.click(2);checkRows(app,[1,2,3]);
 const merged=app.context.mergeCloudAppStateSnapshots(before,app.snapshot());
 assert.deepEqual(Object.keys(merged.planChecks).sort(),['d5_i1','d5_i2','d5_i3']);
 assert.equal(merged.dailyLogs[app.date].completedCount,3);
});
function trainingDay(app,items,origins=items.map(()=>-1)){
 app.advanceTo(new Date(+app.now()+1000));
 app.api.persistVisualPlanDay(5,{...app.api.getPlanDays()[5],focus:'力量训练',items},'week',origins);
}
function recordRow(app,row,values){
 const {api,date,context}=app,logs=api.getDailyLogs(),text=api.getPlanDays()[5].items[row];
 const q=context.window.testRecords.planGroupContext(5,text,'d5_i'+row,logs);
 const specs=q.specs.map((s,i)=>({...s,count:values[i].length,values:values[i].map(n=>[n])}));
 logs[date]=context.TrainingCore.recordPlanGroups(q.log,q.p.itemId,specs);
 api.commitTrainingEntries(logs,{},{planDates:[date]});
}
function totals(app,log=app.log()){
 const lib=app.api.getExerciseLibrary().map(a=>a.exerciseKey==='standard-pushup'?{...a,primaryMuscles:['chest']}:a);
 const s=app.context.TrainingCore.stats({[app.date]:log},lib);
 return [s.groups,s.reps,s.seconds,s.muscles.chest.primary];
}
test('reducing and cancelling one row preserves the other set measurements across reload and merge',()=>{
 const a=checklist();
 trainingDay(a,['标准俯卧撑3组×12次','深蹲2组×10次','平板支撑2组×30秒']);
 recordRow(a,0,[[11,9,8]]);recordRow(a,1,[[12,7]]);recordRow(a,2,[[28,35]]);
 const before=a.log(),others=structuredClone(before.exerciseEntries.slice(1));
 assert.deepEqual(totals(a),[7,47,63,3]);
 recordRow(a,0,[[11,6]]);
 assert.deepEqual(totals(a),[6,36,63,2]);
 assert.match(a.api.renderCalendarDetailForDate(a.date),/11 \/ 6次 · 共17次/);
 assert.deepEqual(structuredClone(a.log().exerciseEntries.slice(1)),others);
 a.click(0);a.click(0);
 const b=checklist(a.localStorage._store);
 for(const log of [b.log(),b.context.mergeCloudDailyLog(before,b.log()),b.context.mergeCloudDailyLog(b.log(),before)]){
   assert.deepEqual(totals(b,log),[4,19,63,0]);
   assert.deepEqual(structuredClone(log.exerciseEntries.slice(1)),others);
   assert.equal(log.completedCount,2);
 }
 const html=b.api.renderCalendarDetailForDate(b.date);
 assert.match(html,/正式组：4组/);assert.match(html,/12 \/ 7次 · 共19次/);assert.match(html,/28 \/ 35秒 · 共63秒/);
});
test('two devices can cancel and reduce different rows without changing the third row',()=>{
 const a=checklist();
 trainingDay(a,['标准俯卧撑3组×12次','深蹲2组×10次','平板支撑2组×30秒']);
 a.api.ensureDailyLogSnapshot(a.date);
 trainingDay(a,Array.from(a.api.getPlanDays()[5].items),[0,1,2]);
 recordRow(a,0,[[11,9,8]]);recordRow(a,1,[[12,7]]);recordRow(a,2,[[28,35]]);
 const base=a.snapshot(),b=checklist(a.localStorage._store);
 a.advanceTo(new Date(+a.now()+1000));b.advanceTo(a.now());
 a.click(0);recordRow(b,1,[[6]]);
 for(const [l,r] of [[a,b],[b,a]]){
   const merged=a.merge(base,l.snapshot(),r.snapshot()),log=merged.dailyLogs[a.date];
   assert.deepEqual(totals(a,log),[3,6,63,0]);
   assert.deepEqual(Object.keys(merged.planChecks),['d5_i2']);
   assert.deepEqual(structuredClone(log.exerciseEntries[2]),structuredClone(base.dailyLogs[a.date].exerciseEntries[2]));
 }
});
test('reordered same-name rows keep separate IDs including legacy collisions and stale cloud copies',()=>{
 const a=checklist(),items=['标准俯卧撑3组×10次','深蹲2组×15次','标准俯卧撑2组×9次'];
 trainingDay(a,items);recordRow(a,0,[[11,12,13]]);recordRow(a,1,[[15,14]]);
 const old=a.log(),order=[2,1,0];
 trainingDay(a,order.map(i=>items[i]),order);recordRow(a,0,[[9,8]]);
 const legacy=a.log(),[first,,last]=legacy.exerciseEntries;
 assert.notEqual(first.id,last.id);
 assert.deepEqual(totals(a),[7,82,0,5]);
 last.id=first.id;last.sets.forEach((s,i)=>s.id=first.sets[i].id);
 for(const log of [legacy,a.context.mergeCloudDailyLog(legacy,old),a.context.mergeCloudDailyLog(legacy,legacy)]){
   assert.deepEqual(totals(a,log),[7,82,0,5]);
 }
 const b=checklist({...a.localStorage._store,'gain-daily-logs':JSON.stringify({[a.date]:legacy})});
 assert.equal(new Set(b.log().exerciseEntries.flatMap(e=>e.sets.map(s=>s.id))).size,7);
 recordRow(b,0,[[7]]);
 assert.deepEqual(totals(b,b.context.mergeCloudDailyLog(legacy,b.log())),[6,72,0,4]);
 b.click(2);
 assert.deepEqual(totals(b,b.context.mergeCloudDailyLog(legacy,b.log())),[3,36,0,1]);
});
test('removing a middle set and adding a new one never shifts weights or restores a deleted measurement',()=>{
 const a=checklist(),C=a.context.TrainingCore;
 trainingDay(a,['标准俯卧撑3组×12次','深蹲2组×10次']);
 recordRow(a,0,[[12,8,6]]);a.click(1);
 const original=a.log(),e=original.exerciseEntries[0];
 e.sets.forEach((s,i)=>s.externalLoadKg=[10,20,30][i]);
 a.localStorage.setItem('gain-daily-logs',JSON.stringify({[a.date]:original}));
 const kept=structuredClone(e.sets[2]),removed=e.sets[1].id;
 const edited=a.log().exerciseEntries[0];
 edited.sets[1]=C.editSet(edited.sets[1],{deletedAt:a.now().toISOString(),removedIndividually:true});
 assert.equal(a.context.window.testRecords.saveEntries([edited],a.date)[0].reconciliationState,'accepted');
 assert.deepEqual(totals(a),[4,38,0,2]);
 recordRow(a,0,[[12,6,5]]);
 assert.deepEqual(structuredClone(C.activeSets(a.log().exerciseEntries[0])[1]),kept);
 a.click(0);a.click(0);
 const b=checklist(a.localStorage._store);
 for(const log of [b.log(),b.context.mergeCloudDailyLog(original,b.log()),b.context.mergeCloudDailyLog(b.log(),original)]){
   const rows=C.activeSets(log.exerciseEntries[0]);
   assert.deepEqual(Array.from(rows,s=>[s.reps,s.externalLoadKg]),[[12,10],[6,30],[5,null]]);
   assert.equal(rows[1].id,kept.id);
   assert.ok(rows.every(s=>s.id!==removed));
   assert.deepEqual(totals(b,log),[5,43,0,3]);
   assert.equal(C.stats({[b.date]:log},b.api.getExerciseLibrary()).volume,300);
   assert.deepEqual(structuredClone(log.exerciseEntries[1]),structuredClone(original.exerciseEntries[1]));
 }
 assert.match(b.api.renderCalendarDetailForDate(b.date),/12 \/ 6 \/ 5次 · 共23次/);
});
test('a confirmed dose remains editable and each compound exercise uses its own target',()=>{
 const a=checklist(),items=['标准俯卧撑3组×12次 + 深蹲2组×10次','平板支撑2组×30秒'];
 trainingDay(a,items);a.click(0);a.click(1);
 const {saveEntries}=a.context.window.testRecords,core=a.context.TrainingCore;
 const edit=(index,patch)=>{
   const e=a.log().exerciseEntries[index];
   e.sets[0]=core.editSet(e.sets[0],patch);
   return saveEntries([e],a.date)[0];
 };
 const changed=edit(0,{reps:8});
 assert.equal(changed.reconciliationState,'needs_confirmation');
 saveEntries([{...changed,acceptActualDose:true}],a.date);
 const legacy=a.log(),p=legacy.planProgressItems[0];
 delete p.doseRevisionOriginalText;
 legacy.allItems[0]=p.snapshotItemText='俯卧撑 3组（各组剂量按已确认实际记录）';
 const resolve=text=>a.context.window.testRecords.planGroupContext(5,text,p.planCheckKey,{[a.date]:legacy});
 assert.equal(resolve(items[0]).specs.length,2);
 assert.throws(()=>resolve('深蹲3组×12次'),/计划快照已变化/);
 assert.equal(edit(1,{deletedAt:a.now().toISOString()}).reconciliationState,'accepted');
 assert.deepEqual(totals(a),[6,42,60,3]);
 a.click(0);assert.deepEqual(totals(a),[7,52,60,3]);
 trainingDay(a,[items[0],'平板支撑1组×30秒'],[0,1]);
 assert.equal(a.api.getPlanChecks().d5_i0,true);
 assert.equal(a.log().planProgressItems[1].simpleSetTargets[0].groups,1);
 a.click(0);assert.deepEqual(totals(a),[2,0,60,0]);
});
test('calendar shows manual recovery rows without counting them as work sets',()=>{
 const a=checklist();a.click(0);a.click(3);a.click(0);
 const html=a.api.renderCalendarDetailForDate(a.date);
 assert.equal((html.match(/class="calendar-progress-item[ "]/g)||[]).length,6);
 assert.equal((html.match(/class="calendar-progress-item completed"/g)||[]).length,1);
 assert.match(html,/完成项：1\/6/);assert.deepEqual(totals(a),[0,0,0,0]);
});
function reordered(week,order){
 return order.map((source,i)=>({...week[source],day:week[i].day,weekday:week[i].weekday}));
}
function verifyWeek({api,localStorage,now},expected){
 assert.deepEqual(visibleWeek(api),expected);
 const reload=shell(localStorage._store,now());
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
const defaultOrder=['full_rest','pullup_back','legs_core','chest_strength','shoulders_core','recovery_core','posture_recovery'];
const defaultTitles=['完全休息','练背','腿部 + 核心','胸部主练 + 三头','练肩','休息 + 轻核心恢复','恢复 + 肩胛姿态修正'];
test('importing a matching prescription preserves all dated logs and check-ins despite renamed ids',()=>{
 const {api,localStorage}=shell();
 const saved=api.getPlanTemplate();
 for(const i of [1,4]){
  saved.modules[i].id=saved.days[i].moduleId=saved.schedule.moduleOrder[i]='day-'+i;
 }
 localStorage.setItem('gain-plan-template',JSON.stringify(saved));
 localStorage.setItem('gain-plan-checks',JSON.stringify({d0_i0:true,d1_i1:true}));
 for(const date of api.getCurrentWeekRange().dates)api.ensureDailyLogSnapshot(date,{persist:true});
 const before=localStorage.getItem('gain-daily-logs');
 const template=shell().api.getPlanTemplate();
 api.setPlanTemplate({modules:template.modules,schedule:template.schedule},true);
 assert.deepEqual(Array.from(api.getPlanTemplate().schedule.moduleOrder),defaultOrder);
 assert.equal(localStorage.getItem('gain-daily-logs'),before);
 assert.deepEqual(structuredClone(api.getPlanChecks()),{d0_i0:true,d1_i1:true});
});
test('old orders missing a week marker do not repeat in a later week',()=>{
 const {api}=shell({'gain-temp-daily-plan-overrides':JSON.stringify({
  0:{source:'week_order',items:['Old order'],updatedAt:'2026-12-10T10:00:00Z'},
  1:{source:'coach_week_order',items:['Undated order']}
 })});
 assert.deepEqual(visibleWeek(api),visibleWeek(shell().api));
});
test('Sunday swaps survive refresh and expire on Monday without carrying checks or rewriting history',()=>{
 const app=shell(),{api}=app,baseline=visibleWeek(api);
 const week=api.getCurrentWeekRange();
 assert.equal(week.start,'2026-12-14');
 assert.equal(week.end,'2026-12-20');
 api.changeScheduledTrainingModule(0,'chest_strength',3);
 const log=api.ensureDailyLogSnapshot(week.start,{persist:true});
 assert.deepEqual(Array.from(log.allItems),baseline[3].items);
 const core=require('../../training-core.js'),item=log.planProgressItems[1];
 const completed=core.recordPlanGroups(log,item.itemId,[{
  action:{exerciseKey:item.exerciseKey,displayName:item.snapshotDisplayName},
  plannedGroups:item.targetAmount,values:Array.from({length:item.targetAmount},()=>[12])
 }],{complete:true,source:'plan_check',now:app.now().toISOString()});
 api.commitTrainingEntries({...api.getDailyLogs(),[week.start]:completed},{},{planDates:[week.start]});
 const reload=verifyWeek(app,reordered(baseline,swapMondayThursday));
 assert.equal(reload.api.getPlanChecks()[item.planCheckKey],true);
 const history=structuredClone(reload.api.getDailyLogs()[week.start]);
 assert.deepEqual(history.exerciseEntries[0].sets.map(s=>s.reps),Array(item.targetAmount).fill(12));
 reload.advanceTo(new Date(2026,11,21,0,0,1));
 assert.equal(reload.api.getCurrentWeekRange().start,'2026-12-21');
 assert.ok(!reload.api.getPlanChecks()[item.planCheckKey]);
 const monday=verifyWeek(reload,baseline);
 assert.ok(!monday.api.getPlanChecks()[item.planCheckKey]);
 const nextLog=monday.api.ensureDailyLogSnapshot();
 assert.equal(nextLog.date,'2026-12-21');
 assert.deepEqual(Array.from(nextLog.allItems),baseline[0].items);
 assert.equal(nextLog.exerciseEntries?.length||0,0);
 assert.equal(nextLog.completedItems.length,0);
 assert.deepEqual(structuredClone(monday.api.getDailyLogs()[week.start]),history);
 assert.deepEqual(Array.from(currentSlots(monday.api),s=>s.id),baseline.map(d=>d.moduleId));
 const exported=verifyExport(monday.api);
 assert.equal(exported.schedule.weekStart,'2026-12-21');
 assert.deepEqual(Array.from(exported.schedule.moduleOrder),baseline.map(d=>d.moduleId));
});
test('the saved long-term template wins after weekly edits and coach reordering expire',()=>{
 const app=shell(),{api,localStorage}=app;
 api.persistVisualPlanDay(1,{...api.getPlanDays()[1],items:['引体向上 3组 × 7次']},'template');
 const saved=localStorage.getItem('gain-plan-template'),longTerm=visibleWeek(api);
 assert.deepEqual(longTerm[1].items,['引体向上 3组 × 7次']);
 api.persistVisualPlanDay(1,{...api.getPlanDays()[1],items:['引体向上 2组 × 5次']},'week');
 const weekly=visibleWeek(api),order=[1,0,2,3,4,5,6];
 assert.deepEqual(weekly[1].items,['引体向上 2组 × 5次']);
 api.applyWeeklyDayOrder(order,{source:'coach_week_order'});
 const reload=verifyWeek(app,reordered(weekly,order));
 assert.equal(reload.localStorage.getItem('gain-plan-template'),saved);
 const next=shell(reload.localStorage._store,new Date(2026,11,21,0,0,1));
 const refreshed=verifyWeek(next,longTerm);
 assert.equal(refreshed.localStorage.getItem('gain-plan-template'),saved);
 assert.deepEqual(Array.from(verifyExport(refreshed.api).days[1].items),longTerm[1].items);
});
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
 for(const i of [1,4]){
  delete template.days[i].moduleId;
  delete template.days[i].moduleName;
  template.schedule.moduleOrder[i]='day-'+i;
 }
 template.days[5].moduleId=template.schedule.moduleOrder[5]='full_rest';
 template.days[5].moduleName='完全休息';
 const app=shell({'gain-plan-template':JSON.stringify(template)}),{api}=app;
 const slots=currentSlots(api);
 assert.deepEqual(Array.from(slots,s=>s.id),defaultOrder);
 assert.deepEqual(Array.from(slots,s=>s.label),defaultTitles);
 const initial=visibleWeek(api);
 api.changeScheduledTrainingModule(3,'recovery_core',5);
 const reload=verifyWeek(app,reordered(initial,[0,1,2,5,4,3,6]));
 assert.equal(currentSlots(reload.api)[3].label,'休息 + 轻核心恢复');
 assert.ok(reload.api.getPlanTemplate().modules.some(m=>m.id==='special'));
 assert.ok(!verifyExport(reload.api).modules.some(m=>m.id==='special'));
});
test('editing a legacy recovery day does not replace the separate rest module',()=>{
 const template=shell().api.getPlanTemplate();
 template.modules=template.modules.filter(m=>m.id!=='recovery_core');
 template.days[5].moduleId=template.schedule.moduleOrder[5]='full_rest';
 template.days[5].moduleName='完全休息';
 const {api,localStorage}=shell({'gain-plan-template':JSON.stringify(template)});
 const monday=visibleWeek(api)[0];
 api.persistVisualPlanDay(5,{...api.getPlanDays()[5],focus:'周六轻恢复',items:['散步 18分钟']},'template');
 const reload=shell(localStorage._store),saved=reload.api.getPlanTemplate();
 assert.deepEqual(visibleWeek(reload.api)[0],monday);
 assert.deepEqual(Array.from(saved.modules.find(m=>m.id==='full_rest').items),monday.items);
 assert.equal(saved.days[5].moduleId,'recovery_core');
 assert.equal(saved.schedule.moduleOrder[5],'recovery_core');
 assert.equal(saved.modules.find(m=>m.id==='recovery_core').items[0],'散步 18分钟');
 assert.equal(reload.api.weeklyModuleChoices().slots[5].label,'休息 + 轻核心恢复');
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
test('the recurring default matches the seven-day export and rebuilds from its module order',()=>{
 const {api,localStorage}=shell(),template=api.getPlanTemplate();
 const days=template.days;
 assert.deepEqual(Array.from(days,d=>d.items.length),[3,7,6,6,6,6,8]);
 assert.deepEqual(Array.from(days,d=>d.moduleId),defaultOrder);
 assert.deepEqual(Array.from(days,d=>d.moduleName),defaultTitles);
 assert.deepEqual(Array.from(days,d=>d.moduleId),Array.from(template.schedule.moduleOrder));
 assert.deepEqual(Array.from(template.modules,m=>m.id),Array.from(template.schedule.moduleOrder));
 assert.equal(days[1].items[1],'引体向上 6组 × 10次');
 assert.equal(days[4].items.at(-1),'腹部补充：平板支撑2组 x 120秒');
 assert.match(days[5].items.at(-1),/腹式呼吸/);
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
