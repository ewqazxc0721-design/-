const {cloudTable}=require('./cloud-fixture');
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
 vm.runInContext(read('training-workout.js')+'\nwindow.TrainingWorkout=TrainingWorkout;',context);
 vm.runInContext(read('training-workout-ui.js'),context);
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
// Independent storage, clocks, random revision IDs and sync journals. The
// devices exchange data only via the same Supabase interface as the web app.
function syncedTrainingApp(db){
 const app=checklist({'supabase-auto-sync-enabled':'1'}),{context}=app,journal=new Map();
 context.crypto=require('node:crypto').webcrypto;
 context.TextEncoder=TextEncoder;
 context.testCloud=db.client;
 context.window.indexedDB={};
 context.cloudJournal=async(key,value,{keepExisting=false}={})=>{
   if(value!==undefined&&(!keepExisting||!journal.has(key)))journal.set(key,structuredClone(value));
   return journal.get(key);
 };
 vm.runInContext('sb=testCloud;applyAppStateToUi=()=>{renderPlan();renderHistory()};initialCloudBase=checkpointContent(appState.load())',context);
 const run=()=>context.resolveAutoSyncState('test');
 const hint=()=>app.document.getElementById('cloudSyncHint').textContent;
 const sync=async()=>assert.ok(await run(),hint());
 // Every decision below is explicit. A new object, date or group cannot
 // inherit a blanket preference for either side from a previous test step.
 const review=async(kind,...answers)=>{
   const writes=db.writes,before=structuredClone(app.snapshot().dailyLogs);
   assert.equal(await run(),false,'ordinary sync must stop before replacing recorded work');
   const api=context.window.TrainingReview;
   const report=await api.inspect();
   assert.equal(report.status,'needs_review',report.message);
   assert.deepEqual(Array.from(report.items,item=>[item.date,item.kind]),answers.map(()=>[app.date,kind]));
   const choices=Object.fromEntries(report.items.map((item,i)=>{
     assert.ok(item.options.some(option=>option.value===answers[i]));
     return [item.id,answers[i]];
   }));
   const preview=await api.preview(report.token,choices);
   assert.ok(preview.changes.length);
   assert.equal(db.writes,writes);
   assert.deepEqual(structuredClone(app.snapshot().dailyLogs),before);
   const receipt=await api.commit(preview.token);
   assert.equal(db.writes,writes+1);
   assert.equal(receipt.canUndo,true);
 };
 const advance=seconds=>app.advanceTo(new Date(+app.now()+seconds*1000));
 return {...app,run,hint,sync,review,advance};
}
const syncItems=['标准俯卧撑3组×12次','深蹲2组×10次','平板支撑2组×30秒'];
async function trainingPair(seed,items=syncItems){
 const db=cloudTable(),a=syncedTrainingApp(db),b=syncedTrainingApp(db);
 trainingDay(a,items);
 seed?.(a);
 await a.sync();await b.sync();
 a.advance(10);b.advance(20);
 return {a,b,db};
}
async function converge(a,b){
 await a.sync();await b.sync();await a.sync();
 assert.deepEqual(structuredClone(a.log()),structuredClone(b.log()));
 assert.deepEqual(structuredClone(a.api.getPlanChecks()),structuredClone(b.api.getPlanChecks()));
}
test('identical offline checks and cancellations converge once and accept later edits',async()=>{
 const {a,b}=await trainingPair();
 a.click(0);b.click(0);await converge(a,b);
 assert.deepEqual(totals(a),[3,36,0,3]);
 a.click(0);b.click(0);
 await b.review('set','local','local','local');await converge(a,b);
 assert.deepEqual(totals(a),[0,0,0,0]);
 assert.equal(a.log().completedCount,0);
 recordRow(b,0,[[11,9]]);
 await b.review('set','local','local');await a.review('set','cloud','cloud');
 await converge(b,a);
 assert.deepEqual(totals(a),[2,20,0,2]);
});

test('concurrent edits merge per set but never silently replace different values for the same set',async()=>{
 const {a,b}=await trainingPair(x=>x.click(0));
 recordRow(a,0,[[10,12,12]]);recordRow(b,0,[[12,11,12]]);
 await a.review('set','local');
 await b.review('set','cloud','local');
 await a.review('set','cloud');
 await converge(a,b);
 assert.deepEqual(totals(a),[3,33,0,3]);
 assert.match(a.api.renderCalendarDetailForDate(a.date),/10 \/ 11 \/ 12次 · 共33次/);
 recordRow(a,0,[[7,11,12]]);recordRow(b,0,[[8,11,12]]);
 await a.review('set','local');
 assert.equal(await b.run(),false);
 assert.match(b.hint(),/同一组训练/);
 assert.equal(totals(a)[1],30);
 assert.equal(totals(b)[1],31);
});

test('concurrent reorder and first check align by original row even for a repeated movement',async()=>{
 const items=[syncItems[0],syncItems[1],'标准俯卧撑2组×9次'];
 for(const same of [true,false])for(const reverse of [true,false]){
   const {a,b}=await trainingPair(null,items);
   trainingDay(a,items.slice().reverse(),[2,1,0]);a.click(same?2:0);b.click(0);
   await (reverse?converge(b,a):converge(a,b));
   assert.deepEqual(totals(b),same?[3,36,0,3]:[5,54,0,5]);
   assert.equal(a.log().completedCount,same?1:2);
   assert.deepEqual(Object.keys(b.api.getPlanChecks()).sort(),same?['d5_i2']:['d5_i0','d5_i2']);
   assert.equal(a.snapshot().aiWeeklySummaries['2026-12-14'].completedItemCount,same?1:2);
 }
});

test('replacing one movement preserves the other sets and never checks off its replacement',async()=>{
 const before='标准俯卧撑3组×12次 + 深蹲2组×10次',after='标准俯卧撑3组×12次 + 引体向上2组×10次';
 for(const recorded of [true,false]){
   const {a,b}=await trainingPair(recorded?x=>x.click(0):null,[before]);
   trainingDay(a,[after],[0]);if(!recorded)b.click(0);
   if(recorded)await a.review('plan','local');else await a.sync();
   await b.review('plan','cloud');
   await converge(a,b);
   assert.equal(a.log().completedCount,0);
   assert.equal(!!a.api.getPlanChecks().d5_i0,false);
   assert.deepEqual(totals(a),[5,56,0,3]);
   const p=a.log().planProgressItems[0];
   assert.deepEqual(Array.from(a.context.TrainingCore.planGroups(a.log(),p),x=>x.actual),[3,0]);
   assert.equal(a.log().exerciseEntries.find(e=>e.exerciseKey==='bodyweight-squat').planItemId,null);
   a.click(0);await converge(a,b);
   assert.deepEqual(totals(b),[7,76,0,3]);
 }
});

test('deleting a log and recording again before sync starts a new day without reviving previous sets',async()=>{
 const {a,b}=await trainingPair(x=>x.click(0));
 a.context.removeDailyRecord(a.date);
 assert.equal(a.context.ensureTodayDailyLogSnapshot(),null);
 assert.equal(a.log(),undefined);
 a.click(1);b.context.completeDay(1);
 await b.sync();await a.review('set','local');await b.review('set','cloud');
 await converge(b,a);
 assert.deepEqual(totals(b),[2,20,0,0]);
 assert.equal(!!a.api.getPlanChecks().d5_i0,false);
 assert.equal(a.api.getPlanChecks().d5_i1,true);
 assert.ok(a.api.getDailyLogs()['2026-12-15'].completedCount>0);
 a.context.removeDailyRecord(a.date);b.click(2);
 await a.review('set','local');
 assert.equal(await b.run(),false);
 assert.match(b.hint(),/训练和删除操作/);
 assert.equal(a.log(),undefined);
 assert.equal(b.log().completedCount,2);
});

test('restored stale progress uses the surviving sets for the calendar, statistics and summaries',async()=>{
 const {a,b,db}=await trainingPair(x=>x.click(0));
 const f=db.row.form_json,entry=f.__dailyLogs[a.date].exerciseEntries[0];
 entry.sets[0]=a.context.TrainingCore.editSet(entry.sets[0],{deletedAt:a.now().toISOString()});
 db.row.daily_logs_json=structuredClone(f.__dailyLogs);
 f.__syncRevision='legacy-update';
 assert.equal(db.writes,1);
 await b.review('set','cloud');
 assert.equal(b.log().completedCount,0);
 assert.equal(!!b.api.getPlanChecks().d5_i0,false);
 assert.equal(b.log().planProgressItems[0].completedAmount,2);
 assert.deepEqual(totals(b),[2,24,0,2]);
 assert.match(b.log().aiDailySummary.text,/共24次/);
 assert.equal(b.snapshot().aiWeeklySummaries['2026-12-14'].completedItemCount,0);
 const stable=b.snapshot();
 b.context.repairLocalTrainingViews();
 assert.deepEqual(structuredClone(b.snapshot().dailyLogs),structuredClone(stable.dailyLogs));
 assert.equal(db.writes,2); // includes one explicitly approved receipt
});

test('a slower device shows pending changes until the calendar log is acknowledged',async()=>{
 const {a,b}=await trainingPair(x=>x.click(0));
 a.advance(86400);a.click(1);await a.sync();await b.sync();
 const label=b.document.getElementById('calendarCloudStatus');
 b.api.renderCalendarDetailForDate(b.date);
 b.document.getElementById('calendarDayModal').open=true;
 b.click(0);
 assert.match(b.context.getDailyLogCloudStatus(b.log()),/待同步/);
 assert.match(label.textContent,/待同步/);
 await b.review('set','local','local','local');
 assert.match(label.textContent,/已同步/);
});

function calendarDraft(app,values){
 const get=id=>app.document.getElementById(id);
 app.api.renderCalendarDetailForDate(app.date);
 get('calendarDayModal').open=true;get('calendarDetail').dataset.editing=app.date;
 for(const field of ['Weight','Sleep','Note']){
   const key=field.toLowerCase();
   get('calendar'+field+'Input').value=values[key]??app.log()?.[key]??'';
 }
 return get('saveCalendarDetailBtn').onclick;
}

test('calendar saves merge independent fields even when a sync completes with the dialog open',async()=>{
 const {a,b}=await trainingPair();
 calendarDraft(a,{weight:'65'})();calendarDraft(b,{sleep:'7 h'})();
 await converge(a,b);
 assert.equal(a.log().weight,'65');
 assert.equal(a.log().bodyState.sleep,'7 h');
 const save=calendarDraft(b,{note:'form draft'});
 calendarDraft(a,{weight:'66'})();a.click(0);await a.sync();await b.sync();
 save();await converge(b,a);
 assert.equal(a.log().weight,'66');
 assert.equal(a.log().bodyState.weight,'66');
 assert.equal(a.log().note,'form draft');
 assert.deepEqual(totals(a),[3,36,0,3]);
 const stale=calendarDraft(b,{note:'unsaved'});
 calendarDraft(a,{note:'new note'})();await a.sync();await b.sync();
 let warning='';
 b.context.confirm=m=>{warning=m;return false;};
 stale();
 assert.match(warning,/new note/);
 assert.equal(b.log().note,'new note');
 assert.equal(b.document.getElementById('calendarNoteInput').value,'unsaved');
});

test('matching plan changes merge across clocks while different row orders pause',async()=>{
 const {a,b}=await trainingPair(x=>x.click(0));
 const move=(app,order)=>trainingDay(app,order.map(i=>syncItems[i]),order);
 move(a,[1,0,2]);move(b,[1,0,2]);a.click(0);b.click(2);
 await a.sync();await b.review('plan','cloud');
 await converge(a,b);
 assert.deepEqual(totals(a),[7,56,60,3]);
 assert.equal(a.log().completedCount,3);
 a.advance(10);b.advance(20);
 const reorder=(app,order)=>trainingDay(app,order.map(i=>app.api.getPlanDays()[5].items[i]),order);
 reorder(a,[2,0,1]);reorder(b,[2,1,0]);
 await a.sync();
 assert.equal(await b.run(),false);
 assert.match(b.hint(),/训练计划/);
 assert.deepEqual(totals(b),[7,56,60,3]);
});

test('a pending dose stays pending across other set edits and an explicit confirmation survives another check',async()=>{
 const {a,b}=await trainingPair(x=>x.click(0));
 const entry=a.log().exerciseEntries[0];
 entry.sets[0]=a.context.TrainingCore.editSet(entry.sets[0],{reps:11});
 a.context.window.testRecords.saveEntries([entry],a.date);
 recordRow(b,0,[[12,12,9]]);
 await b.review('set','local');
 await a.review('set','local','cloud');
 await b.review('set','cloud');
 await converge(b,a);
 assert.deepEqual(totals(a),[3,32,0,3]);
 assert.equal(a.log().exerciseEntries[0].reconciliationState,'needs_confirmation');
 assert.equal(a.log().completedCount,0);
 // Simulate a clock behind the other device's latest measurement.
 a.context.window.testRecords.saveEntries([{...a.log().exerciseEntries[0],acceptActualDose:true}],a.date);
 b.click(1);
 await converge(b,a);
 assert.equal(b.log().exerciseEntries[0].reconciliationState,'accepted');
 assert.equal(b.log().completedCount,2);
 assert.deepEqual(totals(b),[5,52,0,3]);
});

test('a dated set stays in the correct week and an old embedded log cannot undo a deletion',async()=>{
 const {a,b,db}=await trainingPair(x=>x.click(0));
 const f=db.row.form_json;
 f.__dailyLogs[a.date].planProgressItems[0].groupRecordUpdatedAt='2026-12-21T08:00:00Z';
 db.row.daily_logs_json=structuredClone(f.__dailyLogs);
 f.__syncRevision='later-clock';
 await b.sync();
 assert.equal(b.api.getPlanChecks().d5_i0,true);
 b.advance(3*86400);
 assert.equal(b.api.getPlanChecks().d5_i0,undefined);
 db.row.daily_logs_json={};db.row.plan_checks_json={};
 f.__recordDeletions={['day:'+a.date]:1};
 f.__syncRevision='cleared';
 await a.review('set','cloud');
 assert.equal(a.log(),undefined);
 assert.equal(a.api.getPlanChecks().d5_i0,undefined);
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

function visibleExerciseCards(app){
 const {api,context}=app;
 return context.window.TrainingEnhancements.planCards(api.getPlanDays()[5],5,api.getDailyLogs(),api.getPlanChecks());
}
function tapCard(app,index){
 const card=visibleExerciseCards(app)[index];
  return app.context.window.TrainingEnhancements.checkCard({dataset:{check:card.key,workoutCard:String(index)}});
}
test('one card per movement keeps legacy plan slots independent, including repeated movements',()=>{
 const a=checklist();
 trainingDay(a,['标准俯卧撑2组×10次 + 深蹲2组×8次','标准俯卧撑1组×12次','平板支撑2组×30秒']);
 const cards=visibleExerciseCards(a);
 assert.equal(cards.length,3);
 assert.deepEqual(Array.from(cards,c=>[c.goal,c.items.length]),[[3,2],[2,1],[2,1]]);
 tapCard(a,0);
 assert.deepEqual(Array.from(visibleExerciseCards(a),c=>[c.done,c.actual]),[[true,3],[false,0],[false,0]]);
 assert.deepEqual(totals(a),[3,32,0,3]);
 const grouped=a.api.renderCalendarDetailForDate(a.date);
 assert.match(grouped,/10 \/ 10 \/ 12次 · 共32次/);
 assert.equal((grouped.match(/class="calendar-progress-item /g)||[]).length,3);
 tapCard(a,1);tapCard(a,2);
 assert.deepEqual(totals(a),[7,48,60,3]);
 const before=structuredClone(a.log().exerciseEntries.filter(e=>e.exerciseKey!=='standard-pushup'));
 tapCard(a,0);
 assert.deepEqual(totals(a),[4,16,60,0]);
 assert.deepEqual(structuredClone(a.log().exerciseEntries.filter(e=>e.exerciseKey!=='standard-pushup')),before);
 assert.deepEqual(Array.from(visibleExerciseCards(a),c=>c.done),[false,true,true]);
 a.context.window.TrainingEnhancements.completeDay(5);
 assert.deepEqual(totals(a),[7,48,60,3]);
});
test('equipment survives cloud restore, concurrent additions, a removal and unrelated check edits',async()=>{
 const {a,b}=await trainingPair(x=>x.context.savePersonalEquipment({'dumbbell:10':2,fingerboard:1}));
 const stock=x=>structuredClone(x.context.getPersonalEquipment());
 assert.deepEqual(stock(b),{'dumbbell:10':2,fingerboard:1});
 a.context.savePersonalEquipment({...stock(a),'parallel-bars':1,'dumbbell:8':2});
 b.context.savePersonalEquipment({...stock(b),'barbell:40':1});
 a.click(0);b.click(1);
 await converge(a,b);
 const common={'dumbbell:10':2,'dumbbell:8':2,'parallel-bars':1,fingerboard:1,'barbell:40':1};
 assert.deepEqual(stock(a),common);assert.deepEqual(stock(b),common);
 const removed=stock(a);delete removed['dumbbell:10'];
 a.context.savePersonalEquipment(removed);
 b.context.savePersonalEquipment({...stock(b),'dumbbell:6':2});
 await converge(a,b);
 assert.deepEqual(stock(a),{...removed,'dumbbell:6':2});
 assert.deepEqual(stock(b),stock(a));
 assert.deepEqual(totals(a),[5,56,0,3]);
 a.context.savePersonalEquipment({});
 await converge(a,b);
 assert.deepEqual(stock(b),{});
});
test('load snapshots survive removal from inventory, full-day check, cloud sync, and cancellation of a different action',async()=>{
 const {a,b}=await trainingPair(null,['哑铃飞鸟3组×15次','标准俯卧撑3组×10次']);
 const {api,date,context}=a,logs=api.getDailyLogs(),text=api.getPlanDays()[5].items[0];
 const q=context.window.testRecords.planGroupContext(5,text,'d5_i0',logs);
 const loads=[10,8,6].map(kg=>({kind:'dumbbell',kg,count:2,source:'stock'}));
 context.savePersonalEquipment({'dumbbell:10':2,'dumbbell:8':2,'dumbbell:6':2});
 logs[date]=context.TrainingCore.recordPlanGroups(q.log,q.p.itemId,[{...q.specs[0],count:3,values:[[12],[11],[9]],loads}]);
 api.commitTrainingEntries(logs,{},{planDates:[date]});
 context.window.TrainingEnhancements.completeDay(5);
 context.savePersonalEquipment({});
 await converge(a,b);
 b.click(1);
 await b.review('set','local','local','local');await a.review('set','cloud','cloud','cloud');
 await converge(b,a);
 for(const app of [a,b]){
   const entry=app.log().exerciseEntries.find(e=>e.exerciseKey===q.specs[0].action.exerciseKey);
   const actual=app.context.TrainingCore.activeSets(entry);
   assert.deepEqual(Array.from(actual,s=>[s.reps,s.externalLoadKg,s.equipmentSnapshot.kg]),[[12,20,10],[11,16,8],[9,12,6]]);
   assert.match(visibleExerciseCards(app)[0].detail,/10 kg × 2 只/);
   assert.doesNotMatch(visibleExerciseCards(app)[0].detail,/共|kg·次/);
   assert.deepEqual(structuredClone(app.context.getPersonalEquipment()),{});
 }
});
test('explicit per-set unit and equipment count override generic action defaults for new records',async()=>{
 const a=checklist();
 const library=JSON.parse(fs.readFileSync(path.join(__dirname,'../../训练动作库/actions.json'),'utf8'));
 await a.context.loadExerciseLibraryFromFiles({ok:true,json:async()=>library});
 const specs=text=>a.context.getPlanGroupSpecs(text,{},null).specs[0];
 const W=a.context.window.TrainingWorkout;
 assert.equal(specs('主动悬垂 2组 × 30次').action.recordingMode,'reps');
 assert.equal(specs('主动悬垂 2组 × 30秒').action.recordingMode,'time');
 assert.equal(W.loadProfile(specs('双哑铃杯式深蹲 4组 × 15次').action).pair,true);
 assert.equal(W.loadProfile(specs('哑铃杯式深蹲 4组 × 15次').action).pair,false);
 assert.equal(W.loadProfile(specs('弹力绳肩外旋 2组 × 每侧12次').action),null);
 assert.deepEqual(Array.from(W.loadProfile(specs('双杠臂屈伸 3组 × 15次').action).kinds),['belt','vest']);
});

test('split movement counts agree across the calendar and the coach, and unchecking one keeps the other measurements',()=>{
 const a=checklist(),ui=a.context.window.TrainingEnhancements;
 trainingDay(a,['热身：肩绕环1分钟 + 弹力绳肩外旋2组 x 每侧12次','折刀俯卧撑3组 x 15次',
   '哑铃肩推3组 x 15次','哑铃侧平举4组 x 15次','弹力绳面拉3组 x 20次','腹部补充：平板支撑2组 x 120秒']);
 const day=a.api.getPlanDays()[5];
 recordRow(a,2,[[9,11,13]]);
 tapCard(a,0);
 const saved=a.log(),original=JSON.stringify(saved);
 const progress=()=>ui.dayProgress(day,5,a.log(),a.api.getPlanChecks());
 assert.equal(progress().total,7);
 assert.equal(progress().pending.length,5);
 assert.match(progress().pending[0],/^弹力绳肩外旋/);
 const grid=ui.calendarProgress(saved);
 assert.deepEqual([grid.completed,grid.total],[2,7]);
 const monthTargets=new Map();
 assert.equal(ui.calendarProgress(saved,monthTargets).completed,2);
 const targetCount=monthTargets.size;
 assert.ok(targetCount>0);
 assert.equal(JSON.stringify(saved),original);
 const detail=a.api.renderCalendarDetailForDate(a.date);
 assert.match(detail,/完成项：2\/7/);
 assert.match(detail,/肩绕环 · 实际 1组 \/ 计划 1组 · 60秒/);
 assert.doesNotMatch(detail,/肩绕环1分钟 \+ 弹力绳/);
 assert.match(detail,/9 \/ 11 \/ 13次 · 共33次/);
 const engine=require('../../coach-engine.js');
 const result=engine.query('我今天还剩哪些动作没做？',{logs:a.api.getDailyLogs(),library:a.api.getExerciseLibrary(),days:a.api.getPlanDays(),checks:a.api.getPlanChecks(),today:a.date},{},progress);
 assert.equal(result.items.length,5);assert.doesNotMatch(result.answer,/肩绕环|哑铃肩推/);
 tapCard(a,0);
 assert.equal(progress().pending.length,6);
 assert.equal(ui.calendarProgress(a.log()).completed,1);
 assert.equal(ui.calendarProgress(a.log(),monthTargets).completed,1);
 assert.equal(monthTargets.size,targetCount);
 assert.equal(ui.calendarProgress(saved,monthTargets).completed,2);
 assert.match(a.api.renderCalendarDetailForDate(a.date),/完成项：1\/7/);
 assert.match(a.api.renderCalendarDetailForDate(a.date),/9 \/ 11 \/ 13次 · 共33次/);
 // An old calendar date still reflects the plan from that day.
 trainingDay(a,['平板支撑1组×30秒']);
 assert.equal(ui.calendarProgress(saved).total,7);
 assert.equal(JSON.stringify(saved),original);
});

const presetItems=['哑铃飞鸟 3组 × 15次','标准俯卧撑 2组 × 10次'];
const testGear=kg=>({kind:'dumbbell',kg,count:2,source:'stock'});
function presetDay(a,weights=[10,8,6],scope='week'){
 const day=a.api.getPlanDays()[5],exerciseKey=a.context.getPlanGroupSpecs(presetItems[0],{},null).specs[0].action.exerciseKey;
 const equipmentPresets=weights.length?[{itemIndex:0,partIndex:0,exerciseKey,sets:weights.map(testGear)}]:[];
 const stock={'dumbbell:10':2,'dumbbell:8':2,'dumbbell:6':2};
 a.context.savePersonalEquipment(stock);
 a.advanceTo(new Date(+a.now()+1000));
 a.api.persistVisualPlanDay(5,{...day,focus:'力量训练',items:presetItems,equipmentPresets},scope,[0,1]);
}
const presetWeights=day=>Array.from(day.equipmentPresets?.[0]?.sets||[],g=>g?.kg);
test('equipment follows the selected weekday, exported days and modules, and clears without changing the template',()=>{
 const a=checklist(),{api}=a,weights=[10,8,6];
 presetDay(a,weights,'template');
 assert.deepEqual(presetWeights(api.getPlanTemplate().days[5]),weights);
 assert.deepEqual(presetWeights(api.getWeeklyTrainingModules()[5]),weights);
 const plan=api.buildWeeklyPlanExport(),days=a.context.parseTrainingPlanImport(JSON.stringify({...plan,days:undefined})).days;
 assert.deepEqual(presetWeights(plan.days[5]),weights);
 assert.deepEqual(presetWeights(days[5]),weights);
 const swap=[0,1,2,3,5,4,6];
 api.applyWeeklyDayOrder(swap);
 assert.deepEqual(presetWeights(api.getPlanDays()[4]),weights);
 assert.deepEqual(presetWeights(api.getPlanDays()[5]),[]);
 api.applyWeeklyDayOrder(swap);
 assert.deepEqual(presetWeights(api.getPlanDays()[5]),weights);
 presetDay(a,[],'week');
 assert.deepEqual(presetWeights(api.getPlanDays()[5]),[]);
 assert.deepEqual(presetWeights(api.getPlanTemplate().days[5]),weights);
 a.advanceTo(new Date(2026,11,21,0,0,1));
 assert.deepEqual(presetWeights(api.getPlanDays()[5]),weights);
 presetDay(a,[],'template');
 assert.deepEqual(presetWeights(api.getPlanTemplate().days[5]),[]);
 a.advanceTo(new Date(2026,11,28,12));
 assert.deepEqual(presetWeights(api.getPlanDays()[5]),[]);
});
test('presets stay on their original movement when a plan is reordered, resized or replaced',()=>{
 const a=checklist(),{api}=a;
 presetDay(a);
 const change=(items,order)=>{
   const day=api.getPlanDays()[5];
   a.advanceTo(new Date(+a.now()+1000));
   return api.persistVisualPlanDay(5,{...day,items,equipmentPresets:undefined},'week',order,day);
 };
 const reordered=change([presetItems[1],'哑铃飞鸟 2组 × 10次'],[1,0]);
 assert.equal(reordered.equipmentPresets[0].itemIndex,1);
 assert.deepEqual(presetWeights(reordered),[10,8]);
 tapCard(a,1);
 assert.match(visibleExerciseCards(a)[1].detail,/10 kg × 2 只/);
 assert.match(visibleExerciseCards(a)[1].detail,/8 kg × 2 只/);
 assert.doesNotMatch(visibleExerciseCards(a)[1].detail,/6 kg/);
 const changed=change([presetItems[1],'哑铃卧推 2组 × 10次'],[0,1]);
 assert.deepEqual(presetWeights(changed),[]);
});
test('cloud fixture syncs presets, filled loads and measured loads with a second browser',async()=>{
 const {a,b}=await trainingPair(x=>presetDay(x),presetItems);
 assert.deepEqual(presetWeights(b.api.getPlanDays()[5]),[10,8,6]);
 const {api,date,context}=b,logs=api.getDailyLogs(),text=api.getPlanDays()[5].items[0];
 const q=context.window.testRecords.planGroupContext(5,text,'d5_i0',logs);
 logs[date]=context.TrainingCore.recordPlanGroups(q.log,q.p.itemId,[{...q.specs[0],count:1,values:[[12]],loads:[testGear(6)]}]);
 api.commitTrainingEntries(logs,{},{planDates:[date]});
 b.context.window.TrainingEnhancements.completeDay(5);
 await converge(b,a);
 for(const app of [a,b]){
   const entry=app.log().exerciseEntries.find(e=>e.exerciseKey===q.specs[0].action.exerciseKey);
   const actual=app.context.TrainingCore.activeSets(entry);
   assert.deepEqual(Array.from(actual,s=>[s.reps,s.externalLoadKg]),[[12,12],[15,16],[15,12]]);
   assert.deepEqual(presetWeights(app.api.getPlanDays()[5]),[10,8,6]);
   const calendar=app.api.renderCalendarDetailForDate(app.date);
   assert.match(calendar,/12 \/ 15 \/ 15次/);
   assert.match(calendar,/6 kg × 2 \/ 8 kg × 2 \/ 6 kg × 2/);
 }
});
test('removed specs are skipped for new sets while stored measurements and the plan stay intact',()=>{
 const a=checklist();presetDay(a);
 a.context.savePersonalEquipment({'dumbbell:8':2,'dumbbell:10':1});
 tapCard(a,0);
 const saved=()=>Array.from(a.context.TrainingCore.activeSets(a.log().exerciseEntries[0]),s=>s.externalLoadKg);
 assert.deepEqual(saved(),[null,16,null]);
 a.context.savePersonalEquipment({});
 a.context.window.TrainingEnhancements.completeDay(5);
 assert.deepEqual(saved(),[null,16,null]);
 assert.deepEqual(presetWeights(a.api.getPlanDays()[5]),[10,8,6]);
});

function editModule(a,id,edit=()=>{}){
 const {context:c}=a,module=c.trainingTemplateCatalog().modules.get(id);
 const draft={name:module.name,focus:module.focus,protein:module.protein,rows:c.trainingTemplateRows(module)};
 const signature=c.trainingTemplateSignature(module);
 edit(draft);
 a.advanceTo(new Date(+a.now()+1100));
 c.saveTrainingTemplate(id,draft,signature);
}
function recurringOnSaturday(a,items){
 const tpl=a.api.getPlanTemplate(),day=tpl.days[5];
 Object.assign(day,{focus:'力量训练',items,moduleType:'training'});
 Object.assign(tpl.modules.find(m=>m.id===day.moduleId),{focus:day.focus,items,type:day.moduleType});
 a.api.setPlanTemplate(tpl);
 return day.moduleId;
}
test('editing the moved back template changes this week and the recurring module without retargeting its original weekday',()=>{
 const a=checklist(),{api,context:c}=a;
 const initial=visibleWeek(api),swap=[0,5,2,3,4,1,6];
 assert.deepEqual(Array.from(c.trainingTemplateCatalog().modules.values(),m=>m.name),defaultTitles);
 api.applyWeeklyDayOrder(swap);
 const before=visibleWeek(api);
 assert.equal(before[5].moduleId,'pullup_back');
 editModule(a,'pullup_back',draft=>{
   draft.focus='练背更新';draft.protein='计划备注';draft.rows[0].text='热身：肩胛引体 3组 × 9次';
   draft.rows[6].sets=[testGear(8),testGear(6)];
 });
 const changed=api.getPlanTemplate(),days=api.getPlanDays();
 assert.deepEqual(Array.from(changed.schedule.moduleOrder),defaultOrder);
 assert.equal(changed.days[1].focus,'练背更新');
 assert.equal(changed.modules.find(m=>m.id==='pullup_back').protein,'计划备注');
 assert.deepEqual(Array.from(days,d=>d.moduleId),swap.map(i=>initial[i].moduleId));
 assert.equal(days[5].items[0],'热身：肩胛引体 3组 × 9次');
 assert.deepEqual(presetWeights(days[5]),[8,6]);
 assert.deepEqual(visibleWeek(api)[1],before[1]);
 const restored=checklist(a.localStorage._store);
 assert.deepEqual(visibleWeek(restored.api),visibleWeek(api));
 restored.advanceTo(new Date(2026,11,21,1));
 assert.equal(restored.api.getPlanDays()[1].items[0],days[5].items[0]);
 assert.deepEqual(presetWeights(restored.api.getPlanDays()[1]),[8,6]);
 assert.deepEqual(visibleWeek(restored.api)[5],initial[5]);
});
test('the template editor separates both old compound entries and retains their sets, checks, doses and actual date after reordering',()=>{
 const a=checklist();
 const id=recurringOnSaturday(a,['标准俯卧撑 2组 × 12次 + 深蹲 2组 × 10次','哑铃飞鸟 3组 × 10次']);
 recordRow(a,0,[[11,9],[8,6]]);
 recordRow(a,1,[[7,6]]);
 const prior=structuredClone(a.log().exerciseEntries),facts=totals(a);
 editModule(a,id,d=>{d.rows=[d.rows[1],d.rows[2],d.rows[0]];d.rows[1].sets=[testGear(8),testGear(6)];});
 assert.equal(a.log().allItems.length,3);
 assert.deepEqual(totals(a),facts);
 for(const before of prior){
   const now=a.log().exerciseEntries.find(e=>e.id===before.id);
   assert.deepEqual(structuredClone(now.sets),before.sets);
   assert.equal(now.reconciliationState,'accepted');
   const p=a.log().planProgressItems.find(p=>p.itemId===now.planItemId);
   assert.equal(p.simpleSetTargets[0].exerciseKey,now.exerciseKey);
 }
 assert.deepEqual(Object.keys(a.api.getPlanChecks()).sort(),['d5_i0','d5_i2']);
 assert.deepEqual(Array.from(visibleExerciseCards(a),card=>card.actual),[2,2,2]);
 const reload=checklist(a.localStorage._store);
 assert.deepEqual(totals(reload),facts);
 tapCard(reload,0);
 assert.deepEqual(Array.from(visibleExerciseCards(reload),card=>card.actual),[0,2,2]);
 assert.equal(reload.log().date,a.date);
});
test('changing a module preserves a replaced movement in history without crediting an unrelated action',()=>{
 const a=checklist(),c=a.context,id=recurringOnSaturday(a,['标准俯卧撑 2组 × 10次','深蹲 2组 × 10次']);
 recordRow(a,0,[[9,8]]);tapCard(a,1);
 const actual=structuredClone(a.log().exerciseEntries[0]),summary=totals(a);
 editModule(a,id,d=>{
   const replacement=c.trainingTemplateRows({items:['平板支撑 2组 × 30秒']})[0];
   d.rows[0]={...replacement,origin:-1};
 });
 assert.deepEqual(totals(a),summary);
 assert.deepEqual(structuredClone(a.log().exerciseEntries.find(e=>e.id===actual.id).sets),actual.sets);
 assert.deepEqual(Array.from(visibleExerciseCards(a),x=>x.done),[false,true]);
 assert.deepEqual(Array.from(visibleExerciseCards(a),x=>x.actual),[0,2]);
 assert.deepEqual(Object.keys(a.api.getPlanChecks()),['d5_i1']);
 assert.match(a.api.renderCalendarDetailForDate(a.date),/调整前的训练记录[\s\S]+俯卧撑[\s\S]+9 \/ 8次/);
});
test('saving a shared recurring module updates its assigned slots only and never adds unused suggestions',()=>{
 const a=checklist(),t=a.api.getPlanTemplate();
 t.days[6]={...t.days[1],day:'周日',weekday:7};
 t.modules.push({id:'unused',name:'不在本周的模板',focus:'备用',items:['散步 30分钟']});
 t.schedule.moduleOrder[6]=t.days[1].moduleId;
 a.api.setPlanTemplate(t);
 const list=a.context.trainingTemplateCatalog();
 assert.equal(list.modules.size,6);
 assert.equal(list.modules.has('unused'),false);
 editModule(a,'pullup_back',d=>{d.focus='同模板共用';});
 assert.deepEqual(Array.from(a.api.getPlanDays(),(d,i)=>d.focus==='同模板共用'?i:-1).filter(i=>i>=0),[1,6]);
 assert.equal(a.api.getPlanTemplate().modules.some(m=>m.id==='unused'),true);
});
test('failed template writes and stale editor drafts leave schedule, logs and measurements intact',()=>{
 const a=checklist(),c=a.context;
 a.api.applyWeeklyDayOrder([0,5,2,3,4,1,6]);tapCard(a,1);
 const raw=()=>structuredClone([a.api.getPlanTemplate(),a.api.getPlanDays(),a.api.getDailyLogs(),a.api.getPlanChecks()]);
 const before=raw(),set=a.localStorage.setItem.bind(a.localStorage);
 let failed=false;
 try{
   a.localStorage.setItem=(k,v)=>{if(!failed&&k==='gain-plan-template'){failed=true;throw Error('quota failure');}return set(k,v);};
   assert.throws(()=>editModule(a,'pullup_back',d=>{d.focus='未写入';}),/quota failure/);
 }finally{a.localStorage.setItem=set;}
 assert.deepEqual(raw(),before);
 const previous=c.trainingTemplateCatalog().modules.get('pullup_back');
 editModule(a,'pullup_back',d=>{d.focus='已保存版本';});
 const saved=raw();
 assert.throws(()=>c.saveTrainingTemplate('pullup_back',{focus:'过期版本'},c.trainingTemplateSignature(previous)),/其他页面更新/);
 assert.deepEqual(raw(),saved);
});
test('synced browsers receive the edited template and swapped week without altering existing equipment or measurements',async()=>{
 const db=cloudTable(),a=syncedTrainingApp(db),b=syncedTrainingApp(db);
 a.api.applyWeeklyDayOrder([0,5,2,3,4,1,6]);
 a.context.savePersonalEquipment({'dumbbell:10':2,'dumbbell:6':2});
 recordRow(a,0,[[9,7]]);
 await a.sync();await b.sync();a.advance(10);b.advance(20);
 editModule(b,'pullup_back',d=>{d.focus='练背模板';d.rows[6].sets=[testGear(10),testGear(6)];});
 await b.review('plan','local');await a.review('plan','cloud');
 await converge(b,a);
 assert.equal(a.api.getPlanTemplate().days[1].focus,'练背模板');
 assert.equal(a.api.getPlanDays()[5].focus,'练背模板');
 assert.deepEqual(presetWeights(a.api.getPlanDays()[5]),[10,6]);
 assert.deepEqual(Array.from(a.log().exerciseEntries[0].sets,s=>s.reps),[9,7]);
 tapCard(a,6);await converge(a,b);
 assert.deepEqual(Array.from(b.log().exerciseEntries[1].sets,s=>s.externalLoadKg),[20,12]);
});

test('two editors can split an old compound while another device records it',async()=>{
 const db=cloudTable(),a=syncedTrainingApp(db),b=syncedTrainingApp(db);
 const id=recurringOnSaturday(a,['标准俯卧撑 2组 × 12次 + 深蹲 2组 × 10次','哑铃飞鸟 3组 × 10次']);
 await a.sync();await b.sync();a.advance(9);b.advance(15);
 editModule(a,id,d=>{d.rows.reverse();});
 recordRow(b,0,[[9,8],[10,10]]);
 const facts=totals(b);
 await a.sync();await b.review('plan','cloud');
 await converge(a,b);
 for(const client of [a,b]){
  assert.deepEqual(totals(client),facts);
  assert.deepEqual(Array.from(visibleExerciseCards(client),card=>card.actual),[0,2,2]);
  assert.deepEqual(Object.keys(client.api.getPlanChecks()).sort(),['d5_i1','d5_i2']);
  assert.equal(client.log().exerciseEntries.every(e=>e.planItemId&&e.reconciliationState==='accepted'),true);
 }
});
test('module picker resolves stale aliases in imported templates before saving a different module',()=>{
 const template=shell().api.getPlanTemplate();
 template.modules=template.modules.filter(m=>!['pullup_back','shoulders_core','recovery_core'].includes(m.id));
 for(const i of [1,4]){
  delete template.days[i].moduleId;
  delete template.days[i].moduleName;
  template.schedule.moduleOrder[i]='day-'+i;
 }
 template.days[5].moduleId=template.schedule.moduleOrder[5]='full_rest';
 template.days[5].moduleName='完全休息';
 const a=checklist({'gain-plan-template':JSON.stringify(template)});
 const catalog=a.context.trainingTemplateCatalog();
 assert.deepEqual(Array.from(catalog.modules.values(),m=>m.name),defaultTitles);
 assert.deepEqual(Array.from(catalog.order),defaultOrder);
 a.api.applyWeeklyDayOrder([5,1,2,3,4,0,6]);
 editModule(a,'recovery_core',d=>{d.focus='修改恢复课';});
 assert.equal(a.api.getPlanDays()[0].focus,'修改恢复课');
 assert.equal(a.api.getPlanDays()[5].moduleId,'full_rest');
 assert.equal(a.api.getPlanTemplate().days[5].focus,'修改恢复课');
 assert.equal(a.api.getPlanTemplate().days[0].moduleId,'full_rest');
});

test('template rename follows the swapped module and preserves the original calendar, sets, and note after reload',()=>{
 const a=checklist(),{api,context:c}=a;
 api.applyWeeklyDayOrder([0,5,2,3,4,1,6]);
 recordRow(a,0,[[9,8]]);
 const original=structuredClone(api.getPlanDays()[5]),sibling=visibleWeek(api)[1];
 const facts=()=>JSON.stringify([api.getDailyLogs(),api.getPlanChecks(),totals(a)]),prior=facts();
 const label='周三 · 背部 <力量> & 体能',remark='第一行\n第二行：训练后记下感受';
 editModule(a,'pullup_back',m=>{m.name='  '+label+'  ';});
 assert.equal(api.getPlanDays()[5].protein,original.protein);
 assert.equal(api.getPlanDays()[5].moduleName,label);
 assert.equal(api.getPlanDays()[5].focus,original.focus);
 assert.deepEqual(visibleWeek(api)[1],sibling);
 assert.equal(c.trainingTemplateCatalog().modules.get('pullup_back').name,label);
 editModule(a,'pullup_back',m=>{m.protein=remark;});
 assert.equal(facts(),prior);
 assert.equal(api.getPlanTemplate().days[1].moduleName,label);
 assert.equal(api.getPlanDays()[5].protein,remark);
 assert.equal(currentSlots(api)[5].label,label);
 assert.equal(c.getDayProgressContext(5).templateName,label);
 assert.equal(c.getDayProgressContext(5).note,remark);
 assert.equal(verifyExport(api).modules.find(m=>m.id==='pullup_back').name,label);
 const fresh=checklist(a.localStorage._store);
 assert.deepEqual(visibleWeek(fresh.api),visibleWeek(api));
 fresh.advanceTo(new Date(2026,11,21,1));
 assert.equal(currentSlots(fresh.api)[1].label,label);
 assert.equal(fresh.api.getPlanDays()[1].protein,remark);
 assert.equal(currentSlots(fresh.api)[5].label,defaultTitles[5]);
 editModule(fresh,'pullup_back',m=>{m.protein='';});
 assert.equal(fresh.api.getPlanDays()[1].protein,'');
});
test('template rename does not reformat an existing compound or remove a day-specific adjustment',()=>{
 const a=checklist(),{api}=a;
 const id=recurringOnSaturday(a,['标准俯卧撑 2组 × 10次 + 深蹲 2组 × 8次','哑铃卧推 2组 × 10次']);
 recordRow(a,0,[[9,8],[8,7]]);
 const before=structuredClone(api.getPlanTemplate().days[5]),facts=JSON.stringify(a.log());
 editModule(a,id,m=>{m.name='双项热身';m.protein='和同伴一起练';});
 assert.deepEqual(structuredClone(api.getPlanDays()[5].items),before.items);
 assert.equal(JSON.stringify(a.log()),facts);
 const first=api.getPlanDays()[5];
 api.persistVisualPlanDay(5,{...first,items:[...first.items,'平板支撑 2组 × 20秒'],protein:'今天提前结束'},'week');
 const revised=structuredClone(api.getPlanDays()[5]),log=JSON.stringify(a.log());
 editModule(a,id,m=>{m.name='练习日';m.protein='早上训练';});
 const current=api.getPlanDays()[5];
 assert.equal(current.moduleName,'练习日');
 assert.equal(current.protein,'今天提前结束');
 assert.equal(current.source,revised.source);
 assert.deepEqual(structuredClone(current.items),revised.items);
 assert.equal(JSON.stringify(a.log()),log);
 assert.equal(api.getPlanTemplate().days[5].protein,'早上训练');
});
test('template rename allows matching titles without merging ids or changing a second prescription',()=>{
 const a=checklist(),t=a.api.getPlanTemplate();
 const day={...t.days[1],day:'周日',weekday:7,moduleId:'other_back',moduleName:'练背二'};
 t.days[6]=day;t.schedule.moduleOrder[6]=day.moduleId;
 t.modules.push({...t.modules[1],name:day.moduleName,id:day.moduleId});
 a.api.setPlanTemplate(t);
 editModule(a,'other_back',m=>{m.name='练背';});
 const exported=verifyExport(a.api);
 assert.deepEqual([exported.days[1].moduleId,exported.days[6].moduleId],['pullup_back','other_back']);
 assert.equal(exported.days[6].moduleName,'练背');
 editModule(a,'other_back',m=>{m.protein='只改第二份';});
 assert.notEqual(a.api.getPlanDays()[1].protein,'只改第二份');
 assert.equal(a.api.getPlanDays()[6].protein,'只改第二份');
 const saved=JSON.stringify(a.api.getPlanTemplate());
 assert.throws(()=>editModule(a,'other_back',m=>{m.name='   ';}),/模板名称/);
 assert.equal(JSON.stringify(a.api.getPlanTemplate()),saved);
});
test('template rename and a peer checking the same movement converge without rewriting the workout',async()=>{
 const db=cloudTable(),a=syncedTrainingApp(db),b=syncedTrainingApp(db);
 a.api.applyWeeklyDayOrder([0,5,2,3,4,1,6]);
 await a.sync();await b.sync();a.advance(10);b.advance(21);
 editModule(a,'pullup_back',m=>{m.name='背部拉力';m.protein='记下动作节奏';});
 recordRow(b,0,[[12,7]]);
 const measured=structuredClone(b.log().exerciseEntries[0].sets);
 await converge(a,b);
 for(const client of [a,b]){
  assert.equal(currentSlots(client.api)[5].label,'背部拉力');
  assert.equal(client.api.getPlanDays()[5].protein,'记下动作节奏');
  assert.deepEqual(structuredClone(client.log().exerciseEntries[0].sets),measured);
  assert.equal(client.api.getPlanChecks().d5_i0,true);
 }
});

test('standalone templates survive reload, a default change, a weekly replacement and the calendar boundary',()=>{
 const a=checklist(),{context:c,api}=a;
 recurringOnSaturday(a,['标准俯卧撑 2组 × 10次']);
 const week=visibleWeek(api),prior=c.trainingTemplateCatalog();
 recordRow(a,0,[[10,8]]);
 const facts=JSON.stringify(api.getDailyLogs()),checks=JSON.stringify(api.getPlanChecks());
 const id=c.createTrainingTemplate({name:'另一个上肢日',focus:'力量',protein:'小重量',
   rows:c.trainingTemplateRows({items:['哑铃飞鸟 3组 × 12次']})});
 assert.equal(c.trainingTemplateCatalog().modules.size,8);
 assert.deepEqual(visibleWeek(api),week);
 const stale=c.trainingScheduleSignature();
 const order=Array.from(prior.order);[order[0],order[5]]=[order[5],order[0]];
 c.saveTrainingSchedule('default',order,stale);
 assert.throws(()=>c.saveTrainingSchedule('week',prior.week,stale),/已变化/);
 assert.deepEqual(visibleWeek(api),week);
 assert.equal(JSON.stringify(api.getDailyLogs()),facts);
 assert.equal(JSON.stringify(api.getPlanChecks()),checks);
 const current=Array.from(c.trainingTemplateCatalog().weekSlots);current[2]=id;
 c.saveTrainingSchedule('week',current,c.trainingScheduleSignature());
 assert.equal(api.getPlanDays()[2].moduleId,id);
 assert.equal(JSON.stringify(api.getDailyLogs()),facts);
 const reload=checklist(a.localStorage._store),catalog=()=>reload.context.trainingTemplateCatalog();
 assert.deepEqual(Array.from(catalog().order),order);
 assert.deepEqual(Array.from(catalog().week),current);
 reload.advanceTo(new Date(2026,11,21,0,1));
 assert.deepEqual(Array.from(catalog().week),order);
 assert.equal(catalog().modules.get(id).name,'另一个上肢日');
 assert.equal(JSON.stringify(reload.api.getDailyLogs()),facts);
});

test('deleting a scheduled template needs a replacement and retains completed sets at their actual date',()=>{
 const a=checklist(),{context:c,api}=a;
 recurringOnSaturday(a,['标准俯卧撑 2组 × 10次']);
 recordRow(a,0,[[9,7]]);
 const sets=structuredClone(a.log().exerciseEntries[0].sets);
 const {modules,order}=c.trainingTemplateCatalog(),id=order[5],sig=c.trainingTemplateSignature(modules.get(id));
 assert.throws(()=>c.deleteTrainingTemplate(id,null,sig),/替换/);
 assert.throws(()=>c.deleteTrainingTemplate(id,id,sig),/替换/);
 c.deleteTrainingTemplate(id,order[1],sig);
 const reload=checklist(a.localStorage._store),next=reload.context.trainingTemplateCatalog();
 assert.equal(next.modules.has(id),false);
 assert.equal(api.getPlanTemplate().modules.some(m=>m.id===id),false);
 assert.equal(next.order[5],order[1]);
 assert.equal(next.week[5],order[1]);
 assert.equal(reload.log().date,a.date);
 assert.deepEqual(structuredClone(reload.log().exerciseEntries[0].sets),sets);
 reload.advanceTo(new Date(2026,11,21,0,1));
 assert.equal(reload.api.getPlanDays()[5].moduleId,order[1]);
});

test('separate legacy days with identical contents stay independent through creation and swapping',()=>{
 const daily={items:[],focus:'休息',protein:''};
 const a=checklist({'gain-plan-template':JSON.stringify({days:['周一','周二'].map(day=>({...daily,day}))})});
 const c=a.context;
 const initial=Array.from(c.trainingTemplateCatalog().order);
 assert.equal(new Set(initial).size,2);
 c.createTrainingTemplate({name:'练手臂',focus:'手臂',protein:'',rows:[]});
 assert.deepEqual(Array.from(c.trainingTemplateCatalog().order),initial);
 c.saveTrainingSchedule('week',initial.slice().reverse(),c.trainingScheduleSignature());
 assert.deepEqual(Array.from(c.trainingTemplateCatalog().week),[initial[1],initial[0]]);
 editModule(a,initial[0],draft=>{draft.protein='独立备注';});
 assert.deepEqual(Array.from(a.api.getPlanDays(),d=>d.protein),['','独立备注']);
});

test('swapping a customized occurrence of a repeated template retains the adjustment after editing its source',()=>{
 const a=checklist(),{context:c,api}=a;
 recurringOnSaturday(a,['标准俯卧撑 2组 × 10次']);
 const id=c.trainingTemplateCatalog().order[1];
 const ids=Array.from(c.trainingTemplateCatalog().week);ids[0]=id;
 c.saveTrainingSchedule('week',ids,c.trainingScheduleSignature());
 const monday=api.getPlanDays()[0];
 api.persistVisualPlanDay(0,{...monday,items:['深蹲 2组 × 12次']},'week');
 const slots=Array.from(c.trainingTemplateCatalog().weekSlots);
 assert.notEqual(slots[0],slots[1]);
 [slots[0],slots[1]]=[slots[1],slots[0]];
 c.saveTrainingSchedule('week',slots,c.trainingScheduleSignature());
 editModule(a,id,d=>{d.focus='调整长期重点';});
 const visible=api.getPlanDays();
 assert.equal(visible[0].focus,'调整长期重点');
 assert.deepEqual(Array.from(visible[1].items),['深蹲 2组 × 12次']);
 assert.notEqual(visible[1].focus,'调整长期重点');
});

test('the library and a new recurring assignment synchronize without touching the current week',async()=>{
 const db=cloudTable(),a=syncedTrainingApp(db),b=syncedTrainingApp(db),c=a.context;
 const week=visibleWeek(a.api);
 const id=c.createTrainingTemplate({name:'随时可用',focus:'核心',protein:'',rows:[]});
 const order=Array.from(c.trainingTemplateCatalog().order);order[3]=id;
 c.saveTrainingSchedule('default',order,c.trainingScheduleSignature());
 await a.sync();await b.sync();
 assert.equal(b.context.trainingTemplateCatalog().modules.get(id).name,'随时可用');
 assert.deepEqual(visibleWeek(b.api),week);
 assert.deepEqual(Array.from(b.context.trainingTemplateCatalog().order),order);
});

test('identical rows keep distinct dated identities, checks, equipment and quantities after moving',()=>{
 const a=checklist(),text='哑铃飞鸟 2组 × 10次';
 const id=recurringOnSaturday(a,[text,text]);
 editModule(a,id,d=>{
   d.rows[0].sets=[testGear(8),testGear(6)];
   d.rows[1].sets=[testGear(10),testGear(8)];
 });
 recordRow(a,0,[[8,7]]);recordRow(a,1,[[6]]);
 const original=structuredClone(a.log()),ids=original.planProgressItems.map(p=>p.itemId);
 assert.equal(new Set(ids).size,2);
 assert.equal(original.allItems.length,2);
 editModule(a,id,d=>d.rows.reverse());
 const b=checklist(a.localStorage._store);
 b.api.ensureDailyLogSnapshot(b.date);
 assert.deepEqual(Array.from(b.log().planProgressItems,p=>p.itemId),ids.slice().reverse());
 assert.deepEqual(Array.from(b.log().planProgressItems,p=>p.completedAmount),[1,2]);
 assert.deepEqual(Object.keys(b.api.getPlanChecks()),['d5_i1']);
 assert.deepEqual(Array.from(b.api.getPlanDays()[5].equipmentPresets,p=>p.sets[0].kg),[10,8]);
 assert.deepEqual(structuredClone(b.log().exerciseEntries.map(e=>e.sets)),original.exerciseEntries.map(e=>e.sets));
 assert.equal(b.log().completedCount,1);
});

test('changing only the group goal recomputes progress while keeping each measured repetition',()=>{
 const a=checklist(),id=recurringOnSaturday(a,['标准俯卧撑 2组 × 10次']);
 recordRow(a,0,[[8,7]]);
 const itemId=a.log().planProgressItems[0].itemId,sets=structuredClone(a.log().exerciseEntries[0].sets);
 for(const target of [3,1]){
   editModule(a,id,d=>{d.rows[0].text='标准俯卧撑 '+target+'组 × 10次';});
   const p=a.log().planProgressItems[0];
   assert.equal(p.targetAmount,target);assert.equal(p.itemId,itemId);
   assert.equal(p.completedAmount,Math.min(2,target));assert.equal(!!a.api.getPlanChecks().d5_i0,target===1);
   assert.deepEqual(structuredClone(a.log().exerciseEntries[0].sets),sets);
 }
});

test('legacy IDs survive an explicit move, fresh template instances stay independent across dates',()=>{
 const a=checklist(),c=a.context;
 const before=a.api.getPlanDays()[1],date=a.api.getCurrentWeekRange().dates[1];
 assert.equal(before.rowIds,undefined);
 a.api.ensureDailyLogSnapshot(date);
 const old=a.api.getDailyLogs()[date].planProgressItems[0].itemId;
 editModule(a,before.moduleId,d=>d.rows.reverse());
 const after=a.api.getPlanDays()[1],row=after.rowIds.at(-1);
 assert.ok(row);
 assert.equal(a.api.getDailyLogs()[date].planProgressItems.at(-1).itemId,old);
 const slots=Array.from(c.trainingTemplateCatalog().weekSlots);slots[5]=before.moduleId;
 c.saveTrainingSchedule('week',slots,c.trainingScheduleSignature());
 a.api.ensureDailyLogSnapshot(a.date);
 const p=a.log().planProgressItems.at(-1);
 assert.equal(p.rowId,row);assert.notEqual(p.itemId,old);
 assert.equal(p.itemId,a.date+'_'+row);
});

test('replacing a template with the same text cannot inherit prior sets or a completed check',()=>{
 const a=checklist(),c=a.context,text='标准俯卧撑 2组 × 10次';
 c.crypto.randomUUID=require('node:crypto').randomUUID;
 const old=recurringOnSaturday(a,[text]);
 recordRow(a,0,[[8,7]]);
 const previous=structuredClone(a.log().exerciseEntries[0]);
 const id=c.createTrainingTemplate({name:'另一个模板',focus:'新的训练',protein:'',rows:c.trainingTemplateRows({items:[text]})});
 c.deleteTrainingTemplate(old,id,c.trainingTemplateSignature(c.trainingTemplateCatalog().modules.get(old)));
 const entry=a.log().exerciseEntries[0];
 assert.equal(entry.previousPlanItemId,previous.planItemId);
 assert.equal(entry.planItemId,null);
 assert.equal(a.log().completedCount,0);
 assert.deepEqual(structuredClone(entry.sets),previous.sets);
 assert.equal(!!a.api.getPlanChecks().d5_i0,false);
});

function planEditPair(edit,blocked=false){
 const a=checklist(),b=checklist(),c=a.context;
 a.context.crypto.randomUUID=b.context.crypto.randomUUID=require('node:crypto').randomUUID;
 const base=a.snapshot();
 edit(a,0);edit(b,1);
 const left=a.snapshot(),right=b.snapshot();
 const diagnostic=c.diagnoseCloudMerge(base,left,right);
 if(blocked){
   assert.ok(diagnostic.conflicts.length);
   assert.throws(()=>a.merge(base,left,right),e=>!!e.cloudConflict);
   return;
 }
 assert.equal(diagnostic.conflicts.length,0,JSON.stringify(diagnostic.conflicts));
 const result=a.merge(base,left,right),reverse=a.merge(base,right,left);
 for(const name of ['planTemplate','tempDailyPlanOverrides']){
   assert.ok(c.sameCloudValue(result[name],reverse[name]),name);
 }
 return {base,left,right,result};
}

test('independent first edits of a date share row identities and reproject its empty log',()=>{
 const {result,left,right}=planEditPair((a,n)=>{
   const day=a.api.getPlanDays()[1],items=Array.from(day.items);
   a.api.ensureDailyLogSnapshot(a.api.getCurrentWeekRange().dates[1]);
   items[n]=items[n].replace(/\d+组/,'9组');
   a.api.persistVisualPlanDay(1,{...day,items},'week',day.items.map((_,i)=>i));
 });
 const day=result.tempDailyPlanOverrides[1],log=result.dailyLogs['2026-12-15'];
 assert.notEqual(left.tempDailyPlanOverrides[1].rowIds[0],right.tempDailyPlanOverrides[1].rowIds[0]);
 assert.match(day.items[0],/9组/);assert.match(day.items[1],/9组/);
 assert.equal(new Set(day.rowIds).size,day.items.length);
 assert.deepEqual(Array.from(log.planProgressItems,p=>p.rowId),Array.from(day.rowIds));
 assert.equal(log.completedCount,0);
});

test('a first reorder and independent dosage edit retain the changed action at its new position',()=>{
 const {result,left,right}=planEditPair((a,n)=>editModule(a,'pullup_back',d=>{
   if(n)d.rows[1].text=d.rows[1].text.replace(/\d+组/,'9组');
   else d.rows.reverse();
 }));
 const day=result.planTemplate.days[1];
 assert.equal(day.items.at(-2),right.planTemplate.days[1].items[1]);
 assert.equal(day.items.length,left.planTemplate.days[1].items.length);
 assert.deepEqual(Array.from(day.rowOrigins),Array.from(left.planTemplate.days[1].rowOrigins));
});

test('legacy compound rows split on both peers only once with their exact initial part references',()=>{
 const {result}=planEditPair((a,n)=>editModule(a,'legs_core',d=>{
   d.rows[2+n].text=d.rows[2+n].text.replace(/\d+组/,'9组');
 }));
 const day=result.planTemplate.days[2];
 assert.deepEqual(Array.from(day.rowOrigins),[0,0,1,2,3,4,5,5]);
 assert.deepEqual(Array.from(day.rowParts),[0,1,0,0,0,0,0,1]);
 assert.equal(new Set(day.rowIds).size,8);
 assert.match(day.items[2],/9组/);assert.match(day.items[3],/9组/);
});

test('different default weekday swaps materialize one consistent library and leave this week pinned',()=>{
 const {result,base}=planEditPair((a,n)=>{
   const c=a.context,order=Array.from(c.trainingTemplateCatalog().order),i=n*2;
   [order[i],order[i+1]]=[order[i+1],order[i]];
   c.saveTrainingSchedule('default',order,c.trainingScheduleSignature());
 });
 const ids=Array.from(base.planTemplate.days,d=>d.moduleId);
 const expected=[ids[1],ids[0],ids[3],ids[2],...ids.slice(4)];
 assert.deepEqual(Array.from(result.planTemplate.schedule.moduleOrder),expected);
 assert.deepEqual(Array.from(result.planTemplate.days,d=>d.moduleId),expected);
 assert.deepEqual(ids.slice(0,4),[0,1,2,3].map(i=>result.tempDailyPlanOverrides[i].moduleId));
});

test('parallel first edits to distinct templates keep both names and never change their IDs',()=>{
 const {result,base}=planEditPair((a,n)=>editModule(a,a.api.getPlanDays()[n].moduleId,d=>{d.name='模板'+n;}));
 for(const i of [0,1]){
   const id=base.planTemplate.days[i].moduleId;
   assert.equal(result.planTemplate.days[i].moduleId,id);
   assert.equal(result.planTemplate.days[i].moduleName,'模板'+i);
   assert.equal(result.planTemplate.modules.find(m=>m.id===id).name,'模板'+i);
 }
});

test('two different doses for one row and deletion versus dose edit both require review',()=>{
 for(const remove of [true,false])planEditPair((a,n)=>editModule(a,'pullup_back',d=>{
   if(remove&&!n)d.rows.shift();
   else d.rows[0].text=d.rows[0].text.replace(/\d+组/,n?'8组':'9组');
 }),true);
});

test('a legacy inferred template reference remains display-only through a rename and independent date edit',()=>{
 const day=checklist().api.getPlanDays()[1];
 const override={...day,source:'week_order',weekStart:'2026-12-14',moduleId:'',moduleName:''};
 const a=checklist({'gain-temp-daily-plan-overrides':JSON.stringify({1:override})});
 const catalog=a.context.trainingTemplateCatalog();
 assert.equal(catalog.bindings[1].kind,'matched');
 assert.equal(catalog.bindings[1].id,day.moduleId);
 assert.equal(catalog.weekSlots[1],'day:1');
 editModule(a,day.moduleId,d=>{d.name='仅更新模板库';});
 const prev=a.api.getPlanDays()[1];
 assert.equal(prev.moduleId,'');assert.equal(prev.moduleName,'');
 a.api.persistVisualPlanDay(1,{...prev,focus:'本周独立安排'},'week');
 assert.equal(a.api.getPlanDays()[1].moduleId,'');
});

test('adopting a new coach module assigns identities on its reusable source even when the date is pinned',()=>{
 const a=checklist(),t=a.api.getPlanTemplate();
 const day=t.days[1],m=t.modules.find(m=>m.id===day.moduleId);
 const old=Array.from(day.items);
 a.api.persistVisualPlanDay(1,{...day,focus:'本周独立安排'},'week');
 m.id=day.moduleId=t.schedule.moduleOrder[1]='new-coach-module';
 m.items=day.items=['标准俯卧撑 2组 × 10次'];
 a.api.setPlanTemplate(t,true,{keepLibrary:true});
 const saved=a.api.getPlanTemplate(),module=saved.modules.find(m=>m.id==='new-coach-module');
 assert.deepEqual(Array.from(a.api.getPlanDays()[1].items),old);
 assert.equal(module.rowIds.length,1);
 assert.equal(saved.days[1].rowIds[0],module.rowIds[0]);
});

// Account snapshots, clock and Supabase responses are in-memory only.
test('review uses expiring previews, a single receipt, scoped undo and a cross-week barrier',async()=>{
 for(const scenario of ['double','stale','other edit','same edit','week','backup']){
   const {a,db}=await trainingPair(x=>x.click(0));
   const ui=a.context.window.TrainingReview,writes=db.writes;
   recordRow(a,0,[[11,12,12]]);
   const ticket=await ui.inspect();
   assert.equal(ticket.items.length,1);
   await assert.rejects(ui.preview(ticket.token,{}),/核对/);
   const preview=await ui.preview(ticket.token,{r0:'local'});
   assert.equal(db.writes,writes);
   if(scenario==='stale'){
     db.row.form_json.__syncRevision='newer';
     await assert.rejects(ui.commit(preview.token),/过期/);
     assert.equal(db.writes,writes);
     continue;
   }
   if(scenario==='backup'){
     const journal=a.context.cloudJournal;
     a.context.cloudJournal=async(key,...args)=>{
       if(key.startsWith('review-backup:'))throw Error('quota');
       return journal(key,...args);
     };
     await assert.rejects(ui.commit(preview.token),/quota/);
     assert.equal(db.writes,writes);continue;
   }
   const [first,second]=await Promise.all([ui.commit(preview.token),ui.commit(preview.token)]);
   assert.equal(first.id,second.id);assert.equal(db.writes,writes+1);
   assert.equal((await ui.commit(preview.token)).id,first.id);
   if(scenario==='week'){
     a.advance(7*86400);await assert.rejects(ui.undoPreview(first.id),/训练周/);continue;
   }
   if(scenario==='same edit'){
     recordRow(a,0,[[9,12,12]]);
     await assert.rejects(ui.undoPreview(first.id),/新修改/);continue;
   }
   if(scenario==='other edit')a.context.savePersonalEquipment({'dumbbell:7':2});
   const undo=await ui.undoPreview(first.id);
   assert.equal(db.writes,writes+1);
   const receipt=await ui.commit(undo.token);
   assert.equal(receipt.canUndo,false);assert.equal(db.writes,writes+2);
   assert.equal(db.row.daily_logs_json[a.date].exerciseEntries[0].sets[0].reps,12);
   assert.equal(a.log().exerciseEntries[0].sets[0].reps,11);
   if(scenario==='other edit')assert.equal(a.snapshot().personalEquipment['dumbbell:7'],2);
   assert.equal(await a.run(),false);assert.equal(db.writes,writes+2);
 }
});
test('a lost reply is checked against content and revision before completing only the remaining steps',async()=>{
 for(const mode of ['lost','corrupt','offline']){
   const {a,db}=await trainingPair(x=>x.click(0)),ui=a.context.window.TrainingReview;
   recordRow(a,0,[[9,12,12]]);
   const report=await ui.inspect(),preview=await ui.preview(report.token,{r0:'local'});
   const writes=db.writes;
   if(mode==='offline')db.beforeWrite=()=>{throw Error('network');};
   else db.afterWrite=()=>{
     if(mode==='corrupt'){db.row.daily_logs_json={};db.row.form_json.__dailyLogs={};}
     else throw Error('reply lost');
   };
   await assert.rejects(ui.commit(preview.token),/回执/);
   const after=await ui.inspect();
   assert.equal(a.log().exerciseEntries[0].sets[0].reps,9);
   assert.equal(await a.run(),false);
   if(mode==='corrupt'){
     assert.equal(after.status,'blocked');assert.equal(after.token,undefined);
   }else{
     assert.equal(after.items[0].id,'finish');
     const resume=await ui.preview(after.token,{finish:'finish'});
     await ui.commit(resume.token);
   }
   assert.equal(db.writes,writes+(mode==='offline'?0:1));
 }
});
test('an incomplete merge, migrated group or changed phase cannot be reported as safe',async()=>{
 const {a,b}=await trainingPair(x=>x.click(0));
 const base=structuredClone(a.snapshot()),next=()=>structuredClone(base);
 for(const change of ['link','phase','id','entry']){
   const remote=next(),log=remote.dailyLogs[a.date],e=log.exerciseEntries[0];
   if(change==='link')e.planItemId=log.planProgressItems[1].itemId;
   if(change==='phase')e.sets[0].phase='warmup';
   if(change==='id')e.sets[0].id+='-new';
   if(change==='entry')e.id+='-new';
   const report=a.context.reviewTrainingCopies(base,next(),remote);
   assert.ok(report.items.length,change);
   if(change!=='phase')assert.equal(report.items[0].options.length,0,change);
 }
 a.context.removeDailyRecord(a.date);a.click(1);
 trainingDay(b,['侧平板3组×15秒','引体向上2组×10次','平板支撑2组×30秒'],[-1,-1,2]);
 const mixed=a.context.reviewTrainingCopies(base,a.snapshot(),b.snapshot());
 assert.equal(mixed.items[0].options.length,0);
 assert.throws(()=>a.context.reviewTrainingCopies(base,a.snapshot(),b.snapshot(),{r0:'local'}),/核对/);
});
test('MCP and the gate catch a zero-field-conflict replacement without rewriting groups or old unrelated dates',async()=>{
 const {a,b,db}=await trainingPair(x=>x.click(0)),old=structuredClone(a.snapshot());
 const check=()=>b.context.prepareCloudExchange(old,{remote:{updated_at:'new'},snapshot:a.snapshot()},
   {marker:{dirty:''},checkpoint:{base:old,version:'old'}});
 trainingDay(a,['哑铃卧推3组×12次',...syncItems.slice(1)],[-1,1,2]);
 const decision=check();
 assert.equal(decision.action,'blocked');assert.equal(decision.review.diagnostic.conflicts.length,0);
 assert.equal(decision.review.items[0].affectedSets,3);
 assert.doesNotMatch(a.context.getDailyLogCloudStatus({date:'2025-01-01'}),/待同步/);
 const writes=db.writes;
 assert.equal(await a.run(),false);assert.equal(db.writes,writes);
 const review=await a.context.window.TrainingReview.inspect();
 assert.equal(review.status,'needs_review');
 assert.equal(review.items[0].date,a.date);assert.equal(db.writes,writes);
});

test('restoring one set of a cancelled entry never restores its unselected siblings',async()=>{
 const {a}=await trainingPair(x=>x.click(0)),base=structuredClone(a.snapshot());
 const getEntry=s=>s.dailyLogs[a.date].exerciseEntries[0];
 for(const flag of ['deletedAt','deleted','revoked']){
   const local=structuredClone(base),remote=structuredClone(base);
   const entry=getEntry(remote);
   entry[flag]=flag==='deletedAt'?'2026-12-20T10:00:00Z':true;
   entry.updatedAt='2026-12-20T12:00:00Z';
   getEntry(local).sets[0].effort={scale:'RPE',value:7};
   const review=a.context.reviewTrainingCopies;
   const report=review(base,local,remote);
   assert.equal(report.items.length,3);
   assert.match(report.items[0].local,/RPE 7/);
   const selected=review(base,local,remote,{r0:'local',r1:'cloud',r2:'cloud'}).candidate;
   const result=a.context.window.TrainingCore.trainingSets(getEntry(selected),selected.dailyLogs[a.date]);
   assert.deepEqual(Array.from(result,s=>s.id),[entry.sets[0].id]);
   assert.equal(getEntry(remote)[flag],entry[flag]);
 }
});

// Real plan snapshots, a bounded Storage and a detached copy of the journal.
// Exercise the actual card handler with a bounded store and an isolated journal.
async function quotaCards({room=0,first=false,tiny=false}={}){
 const a=checklist(),{context:c,localStorage:s}=a;
 await c.loadExerciseLibraryFromFiles({ok:true,json:async()=>require('../../训练动作库/actions.json')});
 trainingDay(a,['深蹲 3组 × 8次','平板支撑 2组 × 15秒','引体向上 5组 × 5次',
   '弹力绳面拉 3组 × 20次','团身前水平 3组 × 30秒','卷腹 3组 × 10次']);
 for(let i=0;i<4;i++)await tapCard(a,i);
 const key='gain-training-v3-backup',journal=new Map(),alerts=[],denied=[];
 s.removeItem('gain-plan-editor-v1-backup');
 s.removeItem('gain-cloud-marker-v2');
 if(first)s.removeItem(key);
 else if(tiny)s.setItem(key,JSON.stringify({values:{old:'x'.repeat(350)}}));
 else s.setItem(key,JSON.stringify({createdAt:'2026-10-01',values:{'gain-daily-logs':s.getItem('gain-daily-logs')}}));
 const initial={...s._store},put=s.setItem;
 // The VM's basic fake stores its keys under _store. Enumerate like the vault.
 c.localStorage=new Proxy(s,{
   ownKeys:()=>Object.keys(s._store),
   getOwnPropertyDescriptor:(_,k)=>Object.getOwnPropertyDescriptor(s._store,k)
 });
 const size=values=>Object.entries(values).reduce((n,[k,v])=>n+k.length+v.length,0);
 let limit=size(initial)+room;
 s.setItem=(k,v)=>{
   if(size({...s._store,[k]:v})>limit){
     denied.push(k);
     throw new DOMException('The quota has been exceeded.','QuotaExceededError');
   }
   put(k,v);
 };
 c.alert=message=>alerts.push(message);
 c.window.TrainingVault={id:'g-a',uid:'',active:()=>true};
 // The vault tests cover the physical codec. Here model only its recovered capacity.
 if(tiny)c.window.TrainingVault.compactDailyLogs=()=>{limit+=9000;return true;};
 c.window.indexedDB={open(){}};
 c.cloudJournal=async(k,v,{keepExisting=false}={})=>{
   if(v!==undefined&&(!keepExisting||!journal.has(k)))journal.set(k,structuredClone(v));
   return structuredClone(journal.get(k));
 };
 return {a,c,s,key,alerts,denied,initial,journal};
}
for(const tiny of [false,true])test('check-in quota: timed card keeps four checked rows and a '+(tiny?'tiny':'full')+' backup',async()=>{
 const {a,c,s,key,alerts,denied,initial}=await quotaCards({tiny});
 const before=structuredClone(a.log().exerciseEntries);
 await tapCard(a,4);
 assert.deepEqual(denied,['gain-daily-logs']);
 assert.deepEqual(alerts,[]);
 const again=checklist(s._store);
 const entries=again.log().exerciseEntries;
 assert.deepEqual(structuredClone(entries.slice(0,4)),before);
 assert.equal(entries.length,5);
 assert.equal(entries[4].exerciseKey,'fl-tuck');
 assert.deepEqual(Array.from(entries[4].sets,r=>r.durationSeconds),[30,30,30]);
 assert.equal(again.api.getPlanChecks().d5_i4,true);
 assert.deepEqual(structuredClone(await c.readTrainingBackup(key)),JSON.parse(initial[key]));
 assert.ok(JSON.parse(s.getItem('gain-cloud-marker-v2')).dirty);
});
test('check-in quota: initial copy goes directly to the journal when it cannot fit alongside records',async()=>{
 const {a,c,s,key,alerts,denied,initial}=await quotaCards({first:true,room:9000});
 await tapCard(a,4);
 assert.deepEqual(denied,[key]);
 assert.deepEqual(alerts,[]);
 assert.ok(JSON.parse(s.getItem(key)).journal);
 assert.equal(a.api.getPlanChecks().d5_i4,true);
 assert.deepEqual(structuredClone((await c.readTrainingBackup(key)).values),initial);
});
test('check-in quota: changes to logs, drafts or the active profile during recovery stop the retry',async()=>{
 for(const mode of ['logs','draft','profile','next week']){
   const {a,c,s,alerts,denied}=await quotaCards({room:100});
   const journal=c.cloudJournal;
   c.cloudJournal=async(...args)=>{
     const saved=await journal(...args);
     if(mode==='profile')c.window.TrainingVault.active=()=>false;
     if(mode==='next week')a.advanceTo(new Date(2026,11,28,12));
     if(mode==='draft')s.setItem('gain-quick-draft-v1:fixture','other draft');
     if(mode==='logs')s.setItem('gain-daily-logs','{"2026-12-14":{"note":"new"}}');
     return saved;
   };
   await tapCard(a,4);
   assert.deepEqual(denied,['gain-daily-logs']);
   assert.match(alerts[0],/已变化/);
   assert.ok(!a.api.getPlanChecks().d5_i4);
   if(mode==='draft')assert.equal(s.getItem('gain-quick-draft-v1:fixture'),'other draft');
   if(mode==='logs')assert.equal(a.api.getDailyLogs()['2026-12-14'].note,'new');
 }
});
test('check-in quota: repeated taps during recovery cannot add a second batch or undo the initial check',async()=>{
 const {a,alerts,denied}=await quotaCards();
 await Promise.all([tapCard(a,4),tapCard(a,4)]);
 assert.deepEqual(denied,['gain-daily-logs']);
 assert.match(alerts[0],/正在整理/);
 assert.equal(a.api.getPlanChecks().d5_i4,true);
 assert.equal(a.log().exerciseEntries.flatMap(e=>e.sets).length,16);
});
test('check-in quota: unavailable or unverifiable storage leaves original logs and backup untouched',async()=>{
 for(const invalid of [false,true]){
   const {a,c,s,initial,alerts,denied}=await quotaCards();
   c.cloudJournal=async()=>{if(invalid)return 'corrupt';throw Error('offline');};
   await tapCard(a,4);
   assert.deepEqual(denied,['gain-daily-logs']);
   assert.deepEqual({...s._store},initial);
   assert.match(alerts[0],invalid?/校验失败/:/本机网页存储空间不足/);
 }
});

// No device data or Supabase session participates in these quota tests.
const scheduleBackupKey='gain-plan-editor-v1-backup';
let scheduleLogFixture;
function quotaSchedule({existing=false,upgrade=false,room=100000}={}){
 const now=new Date(2026,11,23,0,40);
 if(!scheduleLogFixture){
   const sample=checklist(),logs={};
   for(let i=0;i<176;i++){
     const date=sample.api.formatDateKey(new Date(2026,11,23-i));
     logs[date]=sample.context.buildDailyLogShell(date,{});
   }
   sample.click(0);
   logs[sample.date]=sample.log();
   scheduleLogFixture=JSON.stringify(logs);
 }
 const initial={'gain-daily-logs':scheduleLogFixture};
 if(existing)initial[scheduleBackupKey]=JSON.stringify({createdAt:'2026-12-20T12:00:00Z',values:{...initial,'gain-plan-checks':'{"d5_i0":true}'}});
 if(upgrade)initial['gain-training-v3-backup']=JSON.stringify({createdAt:'2026-11-21T12:00:00Z',values:{...initial}});
 const app=shell(initial,now),{context:c,localStorage:s}=app,put=s.setItem;
 const size=values=>Object.values(values).reduce((n,v)=>n+v.length,0),limit=size(initial)+room;
 s.setItem=(key,value)=>{
   if(size({...s._store,[key]:value})>limit)throw new DOMException('The quota has been exceeded.','QuotaExceededError');
   put(key,value);
 };
 c.window.TrainingVault={id:'g-a',uid:'',active:()=>true};
 c.window.indexedDB={open(){}};
 const journal=new Map();
 c.cloudJournal=async(key,value,{keepExisting=false}={})=>{
   if(value!==undefined&&(!keepExisting||!journal.has(key)))journal.set(key,structuredClone(value));
   return structuredClone(journal.get(key));
 };
 const ids=Array.from(c.trainingTemplateCatalog().weekSlots),signature=c.trainingScheduleSignature();
 [ids[0],ids[1]]=[ids[1],ids[0]];
 const save=(scope='week')=>c.saveTrainingScheduleWithBackup(scope,ids,signature);
 return {...app,c,s,ids,signature,initial,save};
}

test('schedule quota: first swap backs up the original logs without a second full local copy',async()=>{
 const {c,s,ids,signature,initial,save}=quotaSchedule();
 assert.throws(()=>c.saveTrainingSchedule('week',ids,signature),{name:'QuotaExceededError'});
 assert.deepEqual({...s._store},initial);
 await save();
 const backup=await c.readTrainingBackup(scheduleBackupKey);
 assert.equal(backup.values['gain-daily-logs'],initial['gain-daily-logs']);
 const reload=shell(s._store,new Date(2026,11,23));
 assert.deepEqual(Array.from(reload.context.trainingTemplateCatalog().week),ids);
 const logs=JSON.parse(s.getItem('gain-daily-logs'));
 assert.equal(Object.keys(logs).length,176);
 assert.deepEqual(logs['2026-12-19'].exerciseEntries,JSON.parse(scheduleLogFixture)['2026-12-19'].exerciseEntries);
 assert.ok(JSON.parse(s.getItem('gain-cloud-marker-v2')).dirty);
});

test('schedule quota: a legacy backup frees space for the dated log and remains recoverable',async()=>{
 const {c,s,ids,initial,save}=quotaSchedule({existing:true,room:4000});
 await save();
 assert.deepEqual(Array.from(c.trainingTemplateCatalog().week),ids);
 assert.deepEqual(structuredClone(await c.readTrainingBackup(scheduleBackupKey)),JSON.parse(initial[scheduleBackupKey]));
 assert.ok(s.getItem('gain-daily-logs').length>initial['gain-daily-logs'].length);
});

test('schedule quota: a new default starts next week and leaves this week and logs unchanged',async()=>{
 const {c,s,api,ids,initial,save,advanceTo}=quotaSchedule();
 const before=visibleWeek(api);
 await save('default');
 assert.deepEqual(visibleWeek(api),before);
 assert.equal(s.getItem('gain-daily-logs'),initial['gain-daily-logs']);
 assert.deepEqual(Array.from(c.trainingTemplateCatalog().order),ids);
 advanceTo(new Date(2026,11,28,12));
 assert.deepEqual(Array.from(c.trainingTemplateCatalog().week),ids);
});

test('schedule quota: a failed log write rolls back the schedule and keeps the first backup',async()=>{
 const {c,s,initial,save}=quotaSchedule({existing:true,room:4000});
 const put=s.setItem;
 let failed=false;
 s.setItem=(key,value)=>{
   if(key==='gain-daily-logs'&&!failed){failed=true;throw new DOMException('The quota has been exceeded.','QuotaExceededError');}
   put(key,value);
 };
 await assert.rejects(save());
 assert.equal(failed,true);
 const { [scheduleBackupKey]:old,...before }=initial,{ [scheduleBackupKey]:marker,...after }=s._store;
 assert.deepEqual(after,before);
 assert.deepEqual(structuredClone(await c.readTrainingBackup(scheduleBackupKey)),JSON.parse(old));
});

test('schedule quota: changing profiles during backup cannot commit a pending swap',async()=>{
 const {c,s,initial,save}=quotaSchedule();
 const journal=c.cloudJournal;
 c.cloudJournal=async(...args)=>{
   const result=await journal(...args);
   c.window.TrainingVault.id='g-b';
   c.window.TrainingVault.active=()=>false;
   return result;
 };
 await assert.rejects(save());
 assert.equal(c.window.TrainingVault.id,'g-b');
 assert.deepEqual({...s._store},initial);
});

test('schedule quota: retry after moving the original upgrade copy keeps it exportable',async()=>{
 const key='gain-training-v3-backup';
 const {c,s,ids,initial,save}=quotaSchedule({upgrade:true,room:2000});
 await save();
 assert.deepEqual(Array.from(c.trainingTemplateCatalog().week),ids);
 assert.deepEqual(structuredClone(await c.readTrainingBackup(key)),JSON.parse(initial[key]));
 assert.ok(s.getItem(key).length<200);
 const backup=c.window.TrainingCore.buildBackup(s,Object.keys(s._store));
 assert.ok(!Object.hasOwn(backup.values,key)&&!Object.hasOwn(backup.values,scheduleBackupKey));
});

test('schedule quota: failed verification cannot replace the old backup or apply a swap',async()=>{
 const {c,s,initial,save}=quotaSchedule({existing:true});
 c.cloudJournal=async()=>'{corrupted';
 await assert.rejects(save(),/校验失败/);
 assert.deepEqual({...s._store},initial);
});

test('schedule quota: an unavailable journal still requires a complete local backup',async()=>{
 for(const room of [100000,1000000]){
   const {c,s,initial,save}=quotaSchedule({room});
   c.cloudJournal=async()=>{throw Error('unavailable');};
   if(room<1000000){
     await assert.rejects(save(),{name:'QuotaExceededError'});
     assert.deepEqual({...s._store},initial);
   }else{
     await save();
     assert.equal(JSON.parse(s.getItem(scheduleBackupKey)).values['gain-daily-logs'],initial['gain-daily-logs']);
   }
 }
});

test('schedule quota: changes made during the archive are never overwritten',async()=>{
 const {c,s,initial,save}=quotaSchedule();
 const journal=c.cloudJournal;
 c.cloudJournal=async(...args)=>{
   const result=await journal(...args);
   s.setItem('gain-plan-checks','{"d2_i0":true}');
   return result;
 };
 await assert.rejects(save(),/已变化/);
 assert.deepEqual({...s._store},{...initial,'gain-plan-checks':'{"d2_i0":true}'});
});

test('schedule quota: a completely full store never accumulates unreachable snapshots on retry',async()=>{
 const {c,s,initial,save}=quotaSchedule({room:0});
 let attempts=0;
 c.cloudJournal=async()=>{attempts++;};
 for(let i=0;i<3;i++)await assert.rejects(save(),{name:'QuotaExceededError'});
 assert.deepEqual({...s._store},initial);
 assert.equal(attempts,0);
});

test('startup can upgrade a legacy day at capacity and reopens it without rewriting unchanged logs',async()=>{
 const {c,s,initial}=quotaSchedule({existing:true,room:0});
 const logs=JSON.parse(initial['gain-daily-logs']),date='2026-12-23';
 logs[date]={date,note:'keep me',schemaVersion:1};
 const raw=JSON.stringify(logs);
 s.setItem('gain-daily-logs',raw);
 s.setItem('fixture','x'.repeat(initial['gain-daily-logs'].length-raw.length));
 assert.throws(()=>c.hydrateTrainingRecords(),{name:'QuotaExceededError'});
 await c.withTrainingBackupSpace(c.hydrateTrainingRecords);
 const today=JSON.parse(s.getItem('gain-daily-logs'))[date];
 assert.equal(today.note,'keep me');
 assert.equal(today.schemaVersion,2);
 assert.equal(s.getItem('gain-cloud-marker-v2'),null);
 assert.deepEqual(structuredClone(await c.readTrainingBackup(scheduleBackupKey)),JSON.parse(initial[scheduleBackupKey]));
 c.hydrateTrainingRecords();
 const put=s.setItem;
 s.setItem=(k,v)=>{assert.notEqual(k,'gain-daily-logs');put(k,v);};
 c.hydrateTrainingRecords();
});
