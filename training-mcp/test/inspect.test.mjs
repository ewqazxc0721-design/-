import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { validateReport } from '../inspect.mjs';
import { read, setup } from './fixture.mjs';

const date='2026-12-19', weekStart='2026-12-14';
const plain=value=>JSON.parse(JSON.stringify(value));
function inspect(){
  const {run}=setup({different:true,items:['深蹲 2组 × 10次']});
  run(read('mcp-inspect.js'));
  const snapshot=plain(run('appState.load()'));
  const t=snapshot.planTemplate;
  t.days.forEach((day,i)=>Object.assign(day,{moduleId:'t'+i,moduleName:'独立模板 '+i}));
  t.modules=t.days.map(d=>({id:d.moduleId,name:d.moduleName,items:d.items,focus:d.focus}));
  t.libraryIds=t.modules.map(m=>m.id);
  t.schedule={moduleOrder:t.libraryIds.slice()};
  return {run,snapshot,...run('window.TrainingInspect')};
}
function freeze(x){
  if(x&&typeof x==='object'&&!Object.isFrozen(x)){
    Object.freeze(x);
    Object.values(x).forEach(freeze);
  }
  return x;
}

test('V2 worker and MCP agree on connection review, changed epoch and conflicting legacy copies',()=>{
  const worker=vm.createContext({crypto,TextEncoder,TextDecoder,URL,URLSearchParams,structuredClone,setTimeout,clearTimeout});
  worker.self=worker;
  worker.importScripts=(...paths)=>paths.forEach(p=>vm.runInContext(read(p.split('?')[0]),worker,{filename:p}));
  let reply;
  worker.postMessage=message=>{reply=structuredClone(message);};
  worker.importScripts('training-inspection-worker.js');
  const raw=structuredClone(setup({different:true}).row());
  raw.cloud_v2={epoch:'current',version:2};
  raw.form_json.__aiSettings={apiBaseUrl:'https://fiction.invalid',apiKey:'never-export',syncApiKeyToCloud:true};
  const input={action:'sync_status',raw,library:JSON.parse(read('训练动作库/actions.json')).actions,
    values:{},automatic:true,base:vm.runInContext('checkpointContent(appState.load())',worker)};
  function inspect(overrides={}){
    const marker={version:'old',dirty:'demo',vault:true,epoch:'current',...overrides};
    worker.onmessage({data:structuredClone({...input,marker})});
    assert.ifError(reply.error);
    const report=validateReport('sync_status',{},reply.value);
    assert.doesNotMatch(JSON.stringify(report),/never-export|fiction\.invalid/);
    assert.equal(report.allowAutoApply,false);
    assert.equal(report.reviewRequired,true);
    return report;
  }
  const review=inspect();
  assert.equal(review.status,'needs_review');
  assert.deepEqual(review.reviewItems,[{kind:'credentials',date:null,affectedSets:0}]);
  assert.equal(inspect({epoch:'replaced'}).status,'missing_baseline');
  const legacy=inspect({legacyMismatch:true});
  assert.equal(legacy.status,'conflict');
  assert.equal(legacy.complete,false);
});

test('inspection keeps temporary positions separate from confirmed template references',()=>{
  const {snapshot,view,integrity}=inspect();
  const temporary={weekStart,items:['深蹲 2组 × 10次'],focus:'临时练腿',source:'ai_daily_adjust'};
  snapshot.tempDailyPlanOverrides={1:temporary,4:{...temporary,moduleId:'t2'},5:{...temporary,moduleId:'invalid'}};
  freeze(snapshot);
  const week=view(snapshot,{tool:'schedule',scope:'week'}).days;
  assert.equal(week[1].displayName,'临时练腿');
  assert.equal(week[1].slotId,'day:1');
  assert.equal(week[1].templateId,null);
  assert.equal(week[1].defaultId,'t1');
  assert.equal(week[4].templateId,'t2');
  assert.equal(week[4].slotId,'day:4');
  assert.equal(week[5].templateId,null);
  const defaults=view(snapshot,{tool:'schedule',scope:'default'}).days;
  assert.equal(defaults[1].templateId,'t1');
  assert.equal(defaults[4].templateId,'t4');
  const list=view(snapshot,{tool:'templates',operation:'list'}).templates;
  assert.deepEqual(plain(list[1].dates),[]);
  assert.deepEqual(plain(list[2].dates),['2026-12-16','2026-12-18']);
  assert.deepEqual(plain(integrity(snapshot).issues.map(i=>i.code)),['independent_adjustment','missing_template']);
  assert.throws(()=>view(snapshot,{tool:'templates',operation:'delete',id:'t1'}),/只读/);
});

test('legacy overrides resolve a unique exact template for display without changing editable slots or stored data',()=>{
  const {snapshot,view,integrity,run}=inspect();
  const t=snapshot.planTemplate;
  const override=(i)=>({weekStart,focus:t.days[i].focus,items:t.days[i].items.slice(),source:'ai_daily_adjust'});
  t.days[4].exerciseKeys=['bodyweight-squat'];
  t.days[4].equipmentPresets=[{itemIndex:0,partIndex:0,exerciseKey:'bodyweight-squat',sets:[{count:1,kg:5}]}];
  snapshot.tempDailyPlanOverrides={1:override(1),2:{...override(2),items:['深蹲 2组 × 11次']},
    3:{...override(3),moduleId:'gone'},4:{...override(4),exerciseKeys:['bodyweight-squat'],
      equipmentPresets:[{sets:[{kg:5,count:1}],exerciseKey:'bodyweight-squat',partIndex:0,itemIndex:0}]},
    5:{...override(4),exerciseKeys:['other']},6:override(4)};
  const before=JSON.stringify(snapshot);
  const days=view(snapshot,{tool:'schedule',scope:'week'}).days;
  assert.equal(days[1].templateId,'t1');
  assert.equal(days[1].binding,'matched');
  assert.equal(days[1].temporary,true);
  assert.equal(days[2].templateId,null);
  assert.equal(days[3].templateId,null);
  assert.equal(days[3].binding,'missing');
  assert.equal(days[4].templateId,'t4');
  assert.equal(days[5].templateId,null);
  assert.equal(days[6].templateId,null);
  assert.equal(view(snapshot,{tool:'day',date:days[1].date}).templateId,'t1');
  assert.equal(view(snapshot,{tool:'week'}).days[4].templateId,'t4');
  assert.deepEqual(plain(view(snapshot,{tool:'templates',operation:'list'}).templates[1].dates),[days[1].date]);
  assert.ok(!integrity(snapshot).issues.some(i=>[days[1].date,days[4].date].includes(i.date)));
  assert.equal(JSON.stringify(snapshot),before);
  run(`localStorage.setItem(PLAN_TEMPLATE_KEY,${JSON.stringify(JSON.stringify(t))});localStorage.setItem(TEMP_DAILY_PLAN_OVERRIDES_KEY,${JSON.stringify(JSON.stringify(snapshot.tempDailyPlanOverrides))});`);
  assert.equal(run('trainingTemplateCatalog().weekSlots[1]'),'day:1');
  assert.equal(run('trainingTemplateCatalog().bindings[1].id'),'t1');
  assert.equal(run('getPlanDays()[1].moduleId'),'');
  const repeat={...t.modules[1],id:'another',name:'同一内容'};
  t.modules.push(repeat);t.libraryIds.push(repeat.id);
  const ambiguous=view(snapshot,{tool:'schedule',scope:'week'}).days[1];
  assert.equal(ambiguous.templateId,null);
  assert.equal(ambiguous.binding,'ambiguous');
  assert.ok(integrity(snapshot).issues.some(i=>i.code==='ambiguous_template'&&i.date===days[1].date));
});

test('history links require revision evidence, preserve the original measurements and exclude automatic reminders',()=>{
  const {snapshot,view,integrity}=inspect();
  const row='d5_i0',text='侧平举 1组 × 15次';
  snapshot.dailyLogs[date]={planRevisions:[{planProgressItems:[
    {itemId:'old',planCheckKey:row,snapshotItemText:text,exerciseKey:'lateral-raise'}]}],
    exerciseEntries:[{id:'old-entry',planText:text,previousPlanItemId:'old',exerciseKey:'lateral-raise',planCheckKey:row,
      reconciliationState:'unlinked',sets:[{id:'old-set',status:'completed',reps:15}]},
      {id:'other',exerciseKey:'standard-pushup',previousPlanItemId:'old',planCheckKey:row,reconciliationState:'unlinked',
        sets:[{id:'extra-set',status:'completed',reps:7}]},
      {id:'note',planText:'记录肩关节是否疼痛',exerciseKey:'custom_note',previousPlanItemId:'old',planCheckKey:row,
        sets:[{id:'auto',source:'plan_check',status:'completed',countOnly:true}]}]};
  const {days,issues,stats}=integrity(freeze(snapshot));
  assert.equal(days[5].historicalSets,1);
  assert.equal(days[5].unlinkedSets,1);
  assert.equal(days[5].ignoredReminderSets,1);
  assert.deepEqual(plain(issues.map(i=>i.code)),['historical_entry','unlinked_entry']);
  assert.equal(stats.groups,2);
  assert.equal(stats.reps,22);
  assert.equal(days[5].completed,0);
  const day=view(snapshot,{tool:'day',date});
  assert.equal(day.entries.length,2);
  assert.equal(day.actual.length,2);
  assert.equal(day.plan[0].parts[0].recorded,0);
});

test('a historical action cannot replace the planned action or fill its progress on a compound row',()=>{
  const {snapshot,integrity,view}=inspect();
  const text='深蹲2组 × 10次 + 侧平板支撑3组 × 每侧60秒';
  snapshot.planTemplate.days[5].items=[text];
  snapshot.dailyLogs[date]={allItems:[text],planProgressItems:[{itemId:'old',planCheckKey:'d5_i0',snapshotItemText:text,
    simpleSetTargets:[{exerciseKey:'bodyweight-squat',groups:2},{exerciseKey:'plank',groups:3}]}],
    exerciseEntries:[{id:'entry',planItemId:'old',exerciseKey:'plank',displayNameSnapshot:'平板支撑',
      mode:'time',laterality:'bilateral',reconciliationState:'accepted',sets:[
        {id:'set',durationSeconds:60,status:'completed',phase:'work'}]}]};
  freeze(snapshot);
  const result=view(snapshot,{tool:'day',date});
  const part=result.plan[0].parts[1];
  assert.equal(part.exerciseKey,'side-plank');
  assert.equal(part.recorded,0);
  assert.equal(part.accepted,0);
  assert.equal(part.recordedAs.exerciseKey,'plank');
  assert.equal(part.recordedAs.recorded,1);
  assert.equal(result.actual[0].exerciseKey,'plank');
  assert.equal(result.stats.seconds,60);
  assert.deepEqual(plain(integrity(snapshot).issues.find(i=>i.code==='exercise_key_mismatch').expected),['side-plank']);
});

test('inline exercise keys must be derived from the actual row before they are treated as valid',()=>{
  const {snapshot,integrity,run}=inspect();
  const item='测试自建动作 3组 × 9次';
  snapshot.planTemplate.days[0].items=[item,'另一个测试动作 2组 × 6次'];
  const valid=run("makeExerciseKey('custom',getPlanItemExerciseName('"+item+"'))");
  snapshot.planTemplate.days[0].exerciseKeys=[valid,valid];
  const issues=integrity(snapshot).issues.filter(i=>i.code==='unknown_exercise');
  assert.deepEqual(plain(issues.map(i=>i.row)),['d0_i1']);
});

test('inspection uses the requested side for schedules, templates, dated logs and equipment',()=>{
  const {run,snapshot,view}=inspect();
  const remote=structuredClone(snapshot);
  remote.planTemplate.days[5].items=['哑铃飞鸟 1组 × 15次','热身：深蹲 2组 × 10次 + 俯卧撑 1组 × 12次'];
  remote.planTemplate.days[5].equipmentPresets=[{itemIndex:0,partIndex:0,exerciseKey:'db-fly',
    sets:[{kind:'dumbbell',kg:8,count:2,source:'stock'}]}];
  remote.personalEquipment={'dumbbell:8':2};
  remote.planTemplate.modules[5].name='独立训练';
  remote.planChecks={d5_i0:true};
  remote.dailyLogs[date]={dayType:'training',exerciseEntries:[
    {id:'entry',displayNameSnapshot:'哑铃飞鸟',exerciseKey:'db-fly',mode:'reps',
      sets:[{id:'actual',reps:13,status:'completed'},{id:'revoked',reps:20,status:'completed',deletedAt:'gone'}]}]};
  const state=run('JSON.stringify(localStorage._store)');
  freeze(remote);
  const local=view(snapshot,{tool:'day',date}),cloud=view(remote,{tool:'day',date});
  assert.equal(local.name,'独立模板 5');
  assert.equal(local.stats.detail,0);
  assert.equal(cloud.name,'独立训练');
  assert.equal(cloud.plan[0].parts[0].exerciseKey,'db-fly');
  assert.equal(cloud.plan[0].parts[0].equipment[0].kg,8);
  assert.equal(cloud.progress.total,3);
  assert.equal(cloud.progress.completed,1);
  assert.equal(cloud.entries[0].sets.length,1);
  assert.equal(cloud.entries[0].sets[0].reps,13);
  assert.equal(cloud.stats.reps,13);
  const t=view(remote,{tool:'templates',operation:'get',id:'t5'});
  assert.equal(t.rowCount,3);
  assert.equal(t.rows[0].equipment[0].kg,8);
  assert.equal(t.rows[0].equipment[0].available,true);
  const week=view(remote,{tool:'week'});
  assert.equal(week.stats.detail,1);
  assert.equal(week.days[5].actual[0].reps,13);
  assert.equal(view(remote,{tool:'day',date:'2026-12-12'}).plan.length,0);
  assert.equal(run('JSON.stringify(localStorage._store)'),state);
});

test('integrity identifies detached entries, reminders with work sets and changed actions without relinking anything',()=>{
  const {snapshot,integrity}=inspect();
  const set={status:'completed',phase:'work'};
  snapshot.planTemplate.days[5].items=['折刀俯卧撑3组 x 15次','哑铃弯举3组 × 15次'];
  snapshot.dailyLogs[date]={
    planProgressItems:[{itemId:'push',planCheckKey:'d5_i0',snapshotItemText:'折刀俯卧撑3组 x 15次'}],
    exerciseEntries:[
      {id:'push',exerciseKey:'standard-pushup',planItemId:'push',reconciliationState:'accepted',sets:[{...set,id:'p',reps:15}]},
      {id:'raise',exerciseKey:'lateral-raise',previousPlanItemId:'old',planCheckKey:'d5_i1',reconciliationState:'unlinked',
        sets:[{...set,id:'r',reps:15}]},
      {id:'reminder',exerciseKey:'custom_1',displayNameSnapshot:'记录肩、肘、腕和膝关节是否出现疼痛',previousPlanItemId:'old2',
        reconciliationState:'unlinked',sets:[{...set,id:'n',countOnly:true}]},
      {id:'extra',exerciseKey:'pullup',source:'manual',reconciliationState:'unlinked',sets:[{...set,id:'e',reps:8}]}
    ]
  };
  freeze(snapshot);
  const result=integrity(snapshot);
  assert.equal(result.days[5].unlinkedSets,1);
  assert.equal(result.days[5].ignoredReminderSets,1);
  assert.equal(result.stats.detail,3);
  assert.equal(result.stats.groups,3);
  assert.equal(result.stats.reps,38);
  assert.deepEqual(plain(result.issues.map(i=>i.code)),['exercise_key_mismatch','unlinked_entry']);
  assert.deepEqual(plain(result.issues[0].expected),['pike-pushup']);
  assert.ok(!result.issues.some(i=>i.code==='reminder_with_sets'));
  assert.ok(!result.issues.some(i=>i.exerciseKey==='pullup'));
});

test('integrity exposes invalid slots without promoting a fallback template into a source reference',()=>{
  const {snapshot,integrity}=inspect();
  const t=snapshot.planTemplate;
  t.schedule.moduleOrder[3]='missing';
  t.libraryIds.push('absent');
  t.days[0].weekday=2;
  const {issues}=integrity(freeze(snapshot));
  assert.ok(issues.some(i=>i.code==='invalid_weekdays'));
  assert.ok(issues.some(i=>i.code==='invalid_default_template'&&i.templateId==='missing'));
  assert.ok(issues.some(i=>i.code==='missing_library_template'&&i.templateId==='absent'));
});

test('single-side reports exclude credentials, account data, health records, drafts, user notes and chat messages',()=>{
  const {snapshot,integrity,view}=inspect();
  const secret='DO_NOT_RETURN';
  snapshot.aiSettings={apiKey:secret};
  snapshot.characterChatHistory=[{message:secret}];
  snapshot.form={weight:secret,sleep:secret};
  snapshot.dailyLogs[date]={note:secret,bodyState:{weight:secret,sleep:secret},aiDailySummary:{text:secret},records:[{note:secret}]};
  snapshot.trainingSession={id:secret,notes:secret};
  freeze(snapshot);
  for(const report of [integrity(snapshot),...['week','day','templates','schedule'].map(tool=>view(snapshot,{tool,date}))]){
    assert.ok(!JSON.stringify(report).includes(secret));
  }
});

// A private, in-memory log with a stale check, not a connected account.
function projectedFixture(items,log,checks={}){
  const app=setup({items,different:true}),{row,run}=app;
  row().daily_logs_json[date]={date,...log};
  row().plan_checks_json=checks;
  run('localStorage.setItem(DAILY_LOGS_KEY,'+JSON.stringify(JSON.stringify(row().daily_logs_json))+');'+
      'localStorage.setItem(PLAN_CHECKS_KEY,'+JSON.stringify(JSON.stringify(checks))+');');
  for(const file of ['mcp-inspect.js','mcp-plan.js','mcp-week.js','coach-engine.js'])run(read(file));
  run('const projectionUi=window.createWorkoutUI({esc:escapeHtml,planGroupContext:window.TrainingLiveAdapter.planGroupContext});');
  return {...app,source:run('appState.load()'),inspect:run('window.TrainingInspect'),
    ui:run('projectionUi'),projection:run('projectedPlanRows'),coach:run('CoachEngine'),core:run('TrainingCore'),
    week:()=>run('TrainingWeek.week')(row(),run('library'),new Date(date+'T12:00:00+08:00')),
    prior:run('renderEarlierPlanEntries'),summary:run('generateAiDailySummaryForLog')};
}

test('a full set count for a different movement cannot complete a target in any projection',async()=>{
  const text='深蹲2组 × 10次 + 侧平板支撑3组 × 每侧60秒',key='d5_i0';
  const app=projectedFixture([text],{allItems:[text],completedItems:[text],dayType:'training',
    planProgressItems:[{itemId:'p',planCheckKey:key,snapshotItemText:text,sourcePlanItemIndex:0,
      completedAmount:2,targetAmount:2,status:'completed',setRecordManaged:true,
      simpleSetTargets:[{exerciseKey:'bodyweight-squat',groups:2},{exerciseKey:'plank',groups:3}]}],
    exerciseEntries:[{id:'e',planItemId:'p',exerciseKey:'plank',displayNameSnapshot:'平板支撑',
      mode:'time',laterality:'bilateral',reconciliationState:'accepted',
      sets:[0,1,2].map(i=>({id:'example-'+i,status:'completed',phase:'work',durationSeconds:60}))}]},{[key]:true});
  const {source,inspect,ui,run}=app,original=JSON.stringify(app.row()),local=run('JSON.stringify(localStorage._store)');
  const log=source.dailyLogs[date],day=source.planTemplate.days[5];
  const normal=await app.day(date),strict=inspect.view(source,{tool:'day',date}),week=await app.week();
  const expected={rawRows:1,total:2,completed:0,pending:['深蹲2组 × 10次','侧平板支撑3组 × 每侧60秒']};
  for(const view of [strict,normal,week.days[5],inspect.view(source,{tool:'week'}).days[5]]){
    assert.deepEqual(plain(view.progress),expected);
    assert.equal(view.needsReviewSets,3);
    assert.deepEqual(plain(view.completedItems),[]);
    assert.equal(view.plan[0].checked,false);
    assert.equal(view.plan[0].parts[1].recorded,0);
    assert.equal(view.plan[0].parts[1].recordedAs.exerciseKey,'plank');
    assert.equal(view.plan[0].parts[1].recordedAs.recorded,3);
  }
  for(const s of [normal.stats,strict.stats,week.stats]){
    assert.deepEqual([s.groups,s.seconds],[3,180]);
    assert.equal(s.muscles.find(m=>m.key==='abs').primary,3);
    assert.equal(s.muscles.find(m=>m.key==='obliques').primary,0);
  }
  assert.equal(normal.entries[0].link,'needs_review');
  assert.equal(strict.actual[0].link,'needs_review');
  assert.deepEqual(plain(ui.dayProgress(day,5,log,source.planChecks)),expected);
  assert.deepEqual(Array.from(ui.planCards(day,5,source.dailyLogs,source.planChecks),c=>c.done),[false,false]);
  const calendar=ui.calendarProgress(log);
  assert.deepEqual([calendar.completed,calendar.total],[0,2]);
  assert.match(app.prior(log),/归属待核对[\s\S]*平板支撑[\s\S]*180秒/);
  const analysis=app.coach.analyses(source.dailyLogs,run('getExerciseLibrary()'),date).current;
  assert.deepEqual([analysis.completed,analysis.planned,analysis.groups,analysis.seconds],[0,2,3,180]);
  assert.equal(analysis.byExercise[0].link,'needs_review');
  assert.match(app.summary(log).text,/归属待核对 平板支撑 3组/);
  for(const view of [run('getDayProgressContext(5)'),run('getPlanCheckSummaryJson().days[5]'),run('getRecentDailyLogsBrief()[0]')]){
    assert.equal(view.completedCount,0);
    assert.equal(view.totalCount??view.totalItems,2);
    assert.deepEqual(plain(view.completedItems),[]);
  }
  assert.match(run('buildPlanSummary()'),/总打卡统计：0\/14/);
  assert.equal(JSON.stringify(app.row()),original);
  assert.equal(run('JSON.stringify(localStorage._store)'),local);
  await assert.rejects(app.write({operation:'check',row:key,part:1},date),/原记录与当前动作不一致/);
  assert.equal(JSON.stringify(app.row()),original);
});

test('calendar, coach, workout and both MCPs distinguish historical, unlinked and reminder sets',async()=>{
  const text='深蹲 1组 × 10次',old='引体向上 1组 × 8次',set={status:'completed',phase:'work'};
  const app=projectedFixture([text],{allItems:[text],dayType:'training',planProgressItems:[
    {itemId:'today',planCheckKey:'d5_i0',snapshotItemText:text,targetAmount:1,status:'active'}],
    planRevisions:[{planProgressItems:[{itemId:'prior',snapshotItemText:old,exerciseKey:'pullup'}]}],
    exerciseEntries:[
      {id:'a',previousPlanItemId:'prior',planText:old,displayNameSnapshot:'引体向上',exerciseKey:'pullup',sets:[{...set,id:'s',reps:8}]},
      {id:'mirror',previousPlanItemId:'prior',planText:old,displayNameSnapshot:'引体向上',exerciseKey:'pullup',sets:[{...set,id:'s',reps:8}]},
      {id:'b',previousPlanItemId:'unknown',displayNameSnapshot:'俯卧撑',exerciseKey:'standard-pushup',sets:[{...set,id:'t',reps:9}]},
      {id:'notice',previousPlanItemId:'gone',planText:'记录关节感受',exerciseKey:'custom_note',sets:[{...set,id:'hint',source:'plan_check',countOnly:true}]},
      {id:'deleted',deleted:true,exerciseKey:'pullup',sets:[{...set,id:'d',reps:10}]}
    ]});
  const {source,inspect,run}=app,log=source.dailyLogs[date];
  const strict=inspect.view(source,{tool:'day',date}),normal=await app.day(date),week=await app.week();
  for(const view of [strict,normal,week.days[5],inspect.integrity(source).days[5]]){
    assert.deepEqual([view.historicalSets,view.unlinkedSets,view.ignoredReminderSets],[1,1,1]);
  }
  assert.deepEqual([strict.stats.groups,strict.stats.reps,strict.entries.length,normal.entries.length,week.days[5].actual.length],[2,17,2,2,2]);
  const html=app.prior(log);
  assert.equal((html.match(/<li /g)||[]).length,2);
  assert.doesNotMatch(html,/记录关节感受/);
  assert.match(html,/调整前的训练记录[\s\S]*引体向上[\s\S]*归属待核对[\s\S]*俯卧撑/);
  const analysis=app.coach.analyses(source.dailyLogs,run('getExerciseLibrary()'),date).current;
  assert.deepEqual([analysis.byExercise.length,analysis.groups,analysis.reps],[2,2,17]);
  assert.deepEqual(Array.from(analysis.byExercise,x=>x.link),['historical','unlinked']);
});

test('identical exercise names require their own item identity, and user-confirmed old links remain historical',()=>{
  const text='深蹲 1组 × 8次',app=projectedFixture([text],{});
  const log={allItems:[text,text],completedItems:[text],planProgressItems:[
    {itemId:'a',rowId:'first',planCheckKey:'d5_i0',sourcePlanItemIndex:0,snapshotItemText:text,targetAmount:1,unit:'组',setRecordManaged:true},
    {itemId:'b',rowId:'second',planCheckKey:'d5_i1',sourcePlanItemIndex:1,snapshotItemText:text,status:'active'}],
    exerciseEntries:[{id:'e',planItemId:'a',exerciseKey:'bodyweight-squat',reconciliationState:'accepted',
      sets:[{status:'completed',id:'g',reps:8}]}]};
  app.core.rebuildSetProgress(log);
  assert.deepEqual(plain(log.completedItems),[text]);
  const rows=app.projection({items:[text,text],rowIds:['second','first']},5,log,{d5_i0:true});
  assert.deepEqual(Array.from(rows,r=>r.done),[false,true]);
  assert.deepEqual(Array.from(rows,r=>r.specs[0].recorded),[0,1]);
  const e={previousPlanItemId:'a',confirmedAsRecorded:true,exerciseKey:'plank',originalExercise:{key:'plank',planItemId:'a'}};
  assert.equal(app.core.entryLink(e,{}),'historical');
  assert.equal(app.core.entryLink({...e,confirmedAsRecorded:false},{}),'unlinked');
});
