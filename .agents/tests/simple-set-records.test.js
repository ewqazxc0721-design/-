const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const C=require('../../training-core.js');
const push={exerciseKey:'push',displayName:'俯卧撑',recordingMode:'reps',primaryMuscles:['chest'],secondaryMuscles:['triceps']};
const squat={exerciseKey:'squat',displayName:'深蹲',recordingMode:'reps',primaryMuscles:['quadriceps'],secondaryMuscles:[]};
const plank={exerciseKey:'plank',displayName:'平板支撑',recordingMode:'time',primaryMuscles:['abs'],laterality:'unilateral'};
const specs=(count=3)=>[{action:push,plannedGroups:3,count}];
const fresh=()=>({date:'2026-11-09',schemaVersion:3,allItems:['俯卧撑 3组 x 12次'],planProgressItems:[{itemId:'p',planCheckKey:'d0_i0',sourcePlanItemIndex:0,exerciseKey:'push',targetAmount:3,unit:'组',snapshotItemText:'俯卧撑 3组 x 12次'}],exerciseEntries:[]});
const stats=log=>C.stats({[log.date]:log},[push,squat,plank]);
const record=(log,count)=>C.recordPlanGroups(log,'p',specs(count));
const check=log=>C.recordPlanGroups(log,'p',specs(),{complete:true,source:'plan_check'});

test('checking a plan immediately records its prescribed work groups in statistics',()=>{
 const input=fresh(),log=check(input),s=stats(log);
 assert.equal(s.groups,3);assert.equal(s.muscles.chest.primary,3);assert.equal(s.muscles.triceps.secondary,3);assert.equal(log.planProgressItems[0].status,'completed');
 assert.equal(s.reps,0);assert.equal(s.seconds,0);assert.equal(s.volume,0);assert.ok(log.exerciseEntries[0].sets.every(s=>s.countOnly&&s.phase==='work'));assert.equal(input.exerciseEntries.length,0);
});
test('repeated completion and saving unchanged counts never duplicate groups',()=>{
 const first=check(fresh()),second=check(first),third=record(second,3);
 assert.equal(stats(third).groups,3);assert.equal(third.exerciseEntries.length,1);assert.deepEqual(third.exerciseEntries[0].sets,first.exerciseEntries[0].sets);
});
test('unchecking retracts groups and rechecking restores the same identities',()=>{
 const log=check(fresh()),ids=log.exerciseEntries[0].sets.map(s=>s.id),cleared=record(log,0),restored=check(cleared);
 assert.equal(stats(cleared).groups,0);assert.equal(cleared.planProgressItems[0].status,'active');assert.equal(cleared.completedItems.length,0);assert.ok(cleared.exerciseEntries[0].sets.every(s=>s.deletedAt));
 assert.equal(stats(restored).groups,3);assert.deepEqual(restored.exerciseEntries[0].sets.map(s=>s.id),ids);
});
test('topping up ignores a manually removed last set and pending or revoked measurements',()=>{
 const log=check(fresh()),sets=log.exerciseEntries[0].sets;
 sets[2]=C.editSet(sets[2],{deletedAt:'2026-11-09T10:00:00Z',removedIndividually:true,reps:7,externalLoadKg:20});
 sets.push({id:'draft',status:'pending',phase:'work',reps:9},{id:'revoked',status:'completed',phase:'work',revoked:true,reps:11});
 const restored=check(log),current=C.activeSets(restored.exerciseEntries[0]);
 assert.equal(current.length,3);
 assert.deepEqual(restored.exerciseEntries[0].sets.slice(0,5),sets);
 assert.ok(!sets.some(s=>s.id===current[2].id));
 assert.equal(current[2].externalLoadKg,null);
 assert.equal(stats(restored).reps,0);
 assert.equal(stats(restored).volume,0);
});
test('editing count updates plan progress and completion tops up only missing groups',()=>{
 let log=record(fresh(),2);assert.equal(stats(log).groups,2);assert.equal(log.planProgressItems[0].completedAmount,2);
 log=check(log);assert.equal(stats(log).groups,3);log=record(log,5);assert.equal(log.planProgressItems[0].setRecordExtraAmount,2);assert.equal(stats(check(log)).groups,5);
});
test('actual groups retain extra work and independent counts for compound exercises',()=>{
 const targets=[...specs(5),{action:squat,plannedGroups:2,count:0}];
 let log=C.recordPlanGroups(fresh(),'p',targets);
 assert.deepEqual(C.planGroups(log,log.planProgressItems[0]).map(x=>[x.actual,x.target]),[[5,3],[0,2]]);
 assert.equal(stats(log).groups,5);
 assert.equal(log.completedCount,0);
 log=C.recordPlanGroups(log,'p',targets.map(s=>({...s,count:0})));
 assert.deepEqual(C.planGroups(log,log.planProgressItems[0]).map(x=>x.actual),[0,0]);
 assert.equal(stats(log).trainingDays,0);
});
test('weekly reset retracts plan groups while retaining manual sets and deletion revisions',()=>{
 const log=check(fresh()),original=C.copy(log);
 log.exerciseEntries.push({id:'manual',exerciseKey:'squat',sets:[{id:'unrelated',status:'completed',reps:8}]});
 assert.equal(C.clearQuickGroups(log),1);
 assert.equal(C.clearQuickGroups(log),0);
 log.exerciseEntries=C.mergeEntries(original.exerciseEntries,log.exerciseEntries);
 C.rebuildSetProgress(log);
 assert.equal(log.completedCount,0);
 assert.equal(stats(log).groups,1);
 assert.equal(stats(log).reps,8);
 assert.equal(stats(log).muscles.chest.primary,0);
});
test('compound completion uses each action target instead of summing toward the first action',()=>{
 const spec=[...specs(3),{action:squat,plannedGroups:2,count:0}];
 let log=C.recordPlanGroups(fresh(),'p',spec);assert.equal(stats(log).groups,3);assert.equal(log.planProgressItems[0].status,'active');
 log=C.recordPlanGroups(log,'p',spec,{complete:true});assert.equal(stats(log).groups,5);assert.equal(log.planProgressItems[0].status,'completed');assert.equal(stats(log).muscles.quadriceps.primary,2);
});
test('two occurrences of the same exercise in a block have independent counters',()=>{
 const spec=[...specs(3),{action:push,occurrence:1,plannedGroups:2,count:1}];
 const partial=C.recordPlanGroups(fresh(),'p',spec);
 assert.equal(partial.completedCount,0);
 assert.deepEqual(C.planGroups(partial,partial.planProgressItems[0]).map(g=>g.actual),[3,1]);
 const full=C.recordPlanGroups(partial,'p',spec,{complete:true});
 assert.equal(full.completedCount,1);
 assert.equal(stats(full).groups,5);
 assert.equal(stats(full).muscles.chest.primary,5);
 assert.equal(new Set(full.exerciseEntries.map(e=>e.id)).size,2);
});
test('completion reuses existing detailed sets without changing their recorded quantities',()=>{
 const input=fresh();input.exerciseEntries=[{id:'detail',exerciseKey:'push',planItemId:'p',sets:[{id:'s',revisionId:'r',phase:'work',status:'completed',reps:10,externalLoadKg:5}]}];
 const log=check(input);assert.equal(stats(log).groups,3);assert.equal(stats(log).reps,10);assert.equal(stats(log).volume,50);assert.deepEqual(log.exerciseEntries[0].sets[0],input.exerciseEntries[0].sets[0]);
});
test('timed unilateral group checks do not fabricate duration or side quantities',()=>{
 const log=C.recordPlanGroups(fresh(),'p',[{action:plank,plannedGroups:2,count:2}]);
 assert.equal(stats(log).groups,2);assert.equal(stats(log).seconds,0);
 const validation=C.validateSet(log.exerciseEntries[0].sets[0],'time','unilateral');assert.equal(validation.ok,true);assert.equal(validation.set.leftSeconds,null);
});
test('legacy projections are replaced when the user records the same planned groups',()=>{
 const input=fresh();input.planProgressItems[0].completedAmount=3;input.aiCaptureRecords=[{id:'old',recordType:'training_fact',originalValue:{sets:3,repsPerSet:12},structuredWrite:{itemId:'p'}}];
 assert.equal(stats(check(input)).groups,3);assert.equal(stats(fresh()).groups,0);
});
test('invalid group counts leave all original facts untouched',()=>{
 const input=check(fresh()),original=C.copy(input);
 for(const n of [-1,1.5,201,NaN])assert.throws(()=>record(input,n),/组数/);
 assert.deepEqual(input,original);
});
test('stale cloud copies cannot resurrect cancelled automatic groups',()=>{
 const old=check(fresh()),gone=record(old,0);
 for(const [a,b] of [[old,gone],[gone,old]]){
  const merged={...gone,exerciseEntries:C.mergeEntries(a.exerciseEntries,b.exerciseEntries)};C.rebuildSetProgress(merged);
  assert.equal(stats(merged).groups,0);assert.equal(merged.planProgressItems[0].status,'active');
 }
});
test('two separate plan rows for the same action retain independent group counts',()=>{
 const input=fresh();input.planProgressItems.push({...input.planProgressItems[0],itemId:'p2',planCheckKey:'d0_i1',sourcePlanItemIndex:1});
 const first=check(input),both=C.recordPlanGroups(first,'p2',specs(2));assert.equal(stats(both).groups,5);assert.equal(both.exerciseEntries.length,2);
 assert.equal(stats(record(both,0)).groups,2);
});

test('cloud reconciliation keeps explicit cancelled groups over an older legacy checkbox',()=>{
 let source=fs.readFileSync(path.join(__dirname,'daily-log-v2-action-library.test.js'),'utf8').split('\ntest(')[0];
 source=source.replace('globalThis.__testApi = {','globalThis.__testApi = {mergeCloudDailyLog,');
 source=source.replace('const window = {','const window = { TrainingCore:require("../../training-core.js"),');
 const env={require,__dirname,__filename,console,setTimeout,clearTimeout,setInterval,clearInterval};vm.runInNewContext(source+'\nglobalThis.run=loadApp;',env);
 const {api}=env.run(),legacy=fresh();legacy.planProgressItems[0].completedAmount=3;legacy.planProgressItems[0].status='completed';
 const cancelled=record(check(legacy),0);
 for(const [a,b] of [[legacy,cancelled],[cancelled,legacy]]){
  const merged=api.mergeCloudDailyLog(a,b);assert.equal(merged.planProgressItems[0].status,'active');assert.equal(stats(merged).groups,0);
 }
});

const coach=require('../../coach-engine.js');
const review=log=>coach.analyses({[log.date]:log},[push,squat,plank],log.date).current;
test('editor preserves exercise names, units and notes, including paired prescriptions',()=>{
 assert.deepEqual(C.planGroupParts('俯卧撑+深蹲：3组×12次 + 2组×10次；休息30秒'),['俯卧撑 3组×12次','深蹲 2组×10次']);
 assert.equal(C.setPlanField('俯卧撑 12次','sets','3'),'俯卧撑 3组 × 12次');
 assert.equal(C.setPlanField('俯卧撑12次','amount',''),'俯卧撑');
 assert.equal(C.setPlanField('侧桥2组 × 每侧25-35秒','amount','30'),'侧桥2组 × 每侧30秒');
 assert.equal(C.planDose('深蹲3组，组间休息60秒').amount,'');
 assert.equal(C.planDose('引体4组，目标6/5/5/4；总次数目标20次').amount,'6/5/5/4');
 assert.equal(C.planDose(C.setPlanField('引体4组，目标6/5/5/4','amount','7')).amount,'7');
});
test('fixed reps, individual changes and reductions flow to the review exactly once',()=>{
 const spec={...specs()[0],dose:C.planDose('俯卧撑3组×12次')};
 const full=C.recordPlanGroups(fresh(),'p',[spec],{complete:true});
 assert.equal(stats(full).reps,36);
 const changed=C.recordPlanGroups(full,'p',[{...spec,values:[[12],[10],[8]]}]);
 const details=review(changed).byExercise[0];
 assert.deepEqual(details.setReps,[12,10,8]);
 assert.deepEqual(details.sources,['plan_confirmed','entered','entered']);
 assert.equal(details.reps,30);
 assert.equal(review(record(changed,2)).reps,22);
 assert.deepEqual(review(record(changed,0)).byExercise,[]);
 assert.equal(stats(changed).reps,30);
 assert.throws(()=>C.recordPlanGroups(full,'p',[{...spec,values:[[0]]}]),/整数/);
});
test('a check does not backfill earlier count-only records, range targets or unplanned sets',()=>{
 const old=record(fresh(),1),fixed={...specs(4)[0],dose:C.planDose('俯卧撑3组×12次')};
 const added=C.recordPlanGroups(old,'p',[fixed]);
 assert.deepEqual(review(added).byExercise[0].setReps,[null,12,12,null]);
 const range=C.recordPlanGroups(fresh(),'p',[{...specs()[0],dose:C.planDose('俯卧撑3组×8–12次'),values:[[9],[null]]}]);
 assert.deepEqual(review(range).byExercise[0].setReps,[9,null,null]);
 assert.equal(review(range).reps,9);
 const cleared=C.recordPlanGroups(range,'p',[{...specs()[0],values:[[null]]}]);
 assert.equal(review(cleared).byExercise[0].reps,null);
});
test('sequence and unilateral duration keep units, per-side values and totals separate',()=>{
 const parts=[{...specs()[0],dose:C.planDose('俯卧撑3组×12/10/8次')},{action:plank,plannedGroups:2,dose:C.planDose('侧桥2组×每侧30秒'),values:[[20,25]]}];
 const log=C.recordPlanGroups(fresh(),'p',parts,{complete:true});
 const {byExercise,reps,seconds}=review(log);
 assert.deepEqual(byExercise[0].setReps,[12,10,8]);
 assert.deepEqual(byExercise[1].setSeconds,[45,60]);
 assert.deepEqual(byExercise[1].leftRight,[[20,25],[30,30]]);
 assert.equal(reps,30);assert.equal(seconds,105);
 assert.match(C.planGroups(log,log.planProgressItems[0])[1].detail,/20\+25 \/ 30\+30秒/);
});

const feedbackLibrary=require('../../训练动作库/actions.json').actions;
const feedbackWeek={from:'2026-11-09',to:'2026-11-15'};
const weeklyMetrics=logs=>C.weeklyFeedbackMetrics(logs,feedbackLibrary,feedbackWeek);
const weeklyEntry=(exerciseKey,...reps)=>({id:'entry-'+exerciseKey,exerciseKey,sets:reps.map((v,i)=>({
  id:exerciseKey+'-'+i,status:'completed',...(typeof v==='object'&&v!==null?v:{reps:v})
}))});
const emptyWeek={trainingDays:null,pushupBest:null,pullupBest:null,pullupTotal:null};

test('weekly feedback counts distinct strength days in the inclusive week, using completed work sets only',()=>{
 const monday=weeklyEntry('pullup',6,5,{reps:30,phase:'warmup'},{reps:50,deletedAt:'2026-11-09'},{reps:90,conflictVersions:[{}]},{status:'planned',reps:80});
 const logs={
   '2026-11-08':{exerciseEntries:[weeklyEntry('pullup',80)]},
   '2026-11-09':{exerciseEntries:[monday,monday,weeklyEntry('standard-pushup',12,17,14)]},
   '2026-11-10':{exerciseEntries:[{...weeklyEntry('standard-pushup',88),planText:'热身：俯卧撑'}]},
   '2026-11-11':{exerciseEntries:[weeklyEntry('walk',{durationSeconds:180})]},
   '2026-11-12':{planProgressItems:[{itemId:'a',exerciseKey:'pullup',targetAmount:4,completedAmount:0,repsPerSet:30}]},
   '2026-11-15':{exerciseEntries:[weeklyEntry('pullup',7),weeklyEntry('wide-pushup',19)]},
   '2026-11-16':{exerciseEntries:[weeklyEntry('standard-pushup',80)]}
 };
 const snapshot=JSON.stringify(logs);
 assert.deepEqual(weeklyMetrics(logs),{trainingDays:2,pushupBest:19,pullupBest:7,pullupTotal:18});
 assert.equal(JSON.stringify(logs),snapshot);
 monday.sets[0].reps=9;
 logs['2026-11-15'].exerciseEntries=[];
 assert.deepEqual(weeklyMetrics(logs),{trainingDays:1,pushupBest:17,pullupBest:9,pullupTotal:14});
 logs['2026-11-09'].exerciseEntries=[];
 assert.deepEqual(weeklyMetrics(logs),emptyWeek);
});

test('weekly feedback matches full exercise variants and skips activation, holds and other pull movements',()=>{
 const excluded=['scapular-pull','horizontal-pullup','eccentric-pullup','pull-up-hold','dead-hang-grip','lat-pulldown-band','pullup-or-band-pulldown','scapular-pushup'];
 const entries=[weeklyEntry('opengym-3211',15),weeklyEntry('opengym-1326',4),weeklyEntry('opengym-0253',6),
   weeklyEntry('opengym-4718',5),...excluded.map(key=>weeklyEntry(key,80))];
 assert.deepEqual(weeklyMetrics({'2026-11-10':{exerciseEntries:entries}}),{trainingDays:1,pushupBest:15,pullupBest:6,pullupTotal:15});
});

test('weekly feedback leaves missing quantities blank and respects quick completion edits and undo',()=>{
 const metrics=log=>C.weeklyFeedbackMetrics({[log.date]:log},[push],feedbackWeek);
 assert.deepEqual(weeklyMetrics({}),emptyWeek);
 const log=fresh();
 log.planProgressItems[0].completedAmount=3;
 assert.deepEqual(metrics(log),{...emptyWeek,trainingDays:1});
 const counted=record(fresh(),2);
 assert.deepEqual(metrics(counted),{...emptyWeek,trainingDays:1});
 const written=C.recordPlanGroups(fresh(),'p',[{...specs(2)[0],dose:C.planDose('俯卧撑3组×12次')}]);
 assert.deepEqual(metrics(written),{...emptyWeek,trainingDays:1,pushupBest:12});
 assert.deepEqual(metrics(record(written,0)),emptyWeek);
});

test('weekly feedback reads explicit AI and legacy quantities once, keeping totals distinct from single-set bests',()=>{
 const log={
   aiCaptureRecords:[{id:'ai1',recordType:'training_fact',originalValue:{exercise:'引体向上',sets:3,reps:19,bestSetReps:8},structuredWrite:{itemId:'p'}}],
   planProgressItems:[{itemId:'p',exerciseKey:'pullup',completedAmount:3,unit:'组'}],
   records:[{recordId:'ai1',type:'plan_progress',exerciseKey:'pullup',sets:3,reps:19}],
   extraTrainingEvents:[{id:'mirror',sourceMessageId:'ai1',exerciseKey:'pullup',amount:19,unit:'次'}]
 };
 const logs={'2026-11-09':log,'2026-11-10':{records:[{recordId:'old',type:'extra_training',exerciseKey:'pullup',amount:2,unit:'组',repsPerSet:7}]},
   '2026-11-11':{extraTrainingEvents:[{id:'x',exerciseKey:'pullup',amount:30,unit:'次'},{id:'y',exerciseKey:'standard-pushup',bestSetReps:20}]}};
 assert.deepEqual(weeklyMetrics(logs),{trainingDays:3,pushupBest:20,pullupBest:8,pullupTotal:63});
 log.exerciseEntries=[{...weeklyEntry('pullup',5,6),linkedFactIds:['ai1'],planItemId:'p',replacedLegacyProgress:true}];
 assert.deepEqual(weeklyMetrics(logs),{trainingDays:3,pushupBest:20,pullupBest:7,pullupTotal:55});
 assert.deepEqual(weeklyMetrics({'2026-11-11':logs['2026-11-11']}),{trainingDays:1,pushupBest:20,pullupBest:null,pullupTotal:30});
});

test('an independent extra workout survives a same-exercise plan edit, without double counting its projection',()=>{
 const log={
   exerciseEntries:[{...weeklyEntry('pullup',5),planItemId:'a',replacedLegacyProgress:true}],
   planProgressItems:[{itemId:'a',exerciseKey:'pullup',completedAmount:1}],
   records:[{recordId:'r1',extraEventId:'x',type:'extra_training',exerciseKey:'pullup',sets:2,repsPerSet:6}],
   extraTrainingEvents:[{id:'x',exerciseKey:'pullup',amount:2,unit:'组',repsPerSet:6}],
   aiCaptureRecords:[{id:'pending',recordType:'training_fact',originalValue:{exercise:'引体向上',sets:4,repsPerSet:30},structuredWrite:{status:'pending_confirmation'}}]
 };
 assert.deepEqual(weeklyMetrics({'2026-11-10':log}),{trainingDays:1,pushupBest:null,pullupBest:6,pullupTotal:17});
 log.records[0].revoked=true;
 assert.deepEqual(weeklyMetrics({'2026-11-10':log}),{trainingDays:1,pushupBest:null,pullupBest:5,pullupTotal:5});
});

test('a rest day checklist is not a strength workout, but genuine extra exercises still count',()=>{
 const log={dayType:'note_only',exerciseEntries:[{...weeklyEntry('standard-pushup',1),planItemId:'rest',planText:'不进行俯卧撑、引体向上或力竭训练'}],
   planProgressItems:[{itemId:'rest',exerciseKey:'standard-pushup',completedAmount:1}]};
 assert.deepEqual(weeklyMetrics({'2026-11-10':log}),emptyWeek);
 log.exerciseEntries.push(weeklyEntry('pullup',3));
 assert.deepEqual(weeklyMetrics({'2026-11-10':log}),{trainingDays:1,pushupBest:null,pullupBest:3,pullupTotal:3});
});
