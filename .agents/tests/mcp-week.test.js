const assert = require('node:assert/strict');
const test = require('node:test');
const vm = require('node:vm');
const {webcrypto} = require('node:crypto');
const {read} = require('./webapp-sources');
const ctx = vm.createContext({crypto:webcrypto,TextEncoder});
for(const file of ['training-plan-view.js','training-core.js','mcp-plan.js','mcp-week.js']){
  vm.runInContext(read(file),ctx);
}
const {week,change}=ctx.TrainingWeek;
const now=new Date('2026-12-19T02:00:00Z'),date='2026-12-19';
const library=JSON.parse(read('训练动作库/actions.json')).actions;
const shell={
  date,allItems:['俯卧撑 2组'],planProgressItems:[{snapshotItemText:'俯卧撑 2组',targetAmount:2,completedAmount:0,status:'active'}],
  completedCount:0,completedItems:[],exerciseEntries:[],note:'保留',bodyState:{sleep:'8'},
  aiCaptureRecords:[{recordType:'body_metric'}],snapshotVersion:1
};
const edit={date,items:['平板支撑 3组 × 30秒','俯卧撑 4组 × 10次'],focus:'核心',preview:false};

test('login shell can be replaced and edited again without changing other dates or non-training fields',async()=>{
  const row={form_json:{},daily_logs_json:{[date]:shell,other:{note:'keep'}}};
  const w=await week(row,library,now);
  assert.equal(w.days[5].editable,true);
  const {updated,result}=change(row,w,{...edit,revision:w.revision},now,library);
  const log=updated.daily_logs_json[date];
  assert.ok(result.calendarUpdated);
  assert.deepEqual(Array.from(log.allItems),edit.items);
  assert.deepEqual(log.bodyState,shell.bodyState);
  assert.equal(log.note,shell.note);
  assert.equal(log.planRevisions[0].allItems[0],'俯卧撑 2组');
  assert.equal(log.snapshotVersion,2);
  assert.equal(log.planProgressItems[0].plannedDurationText,'30秒');
  assert.equal(log.planProgressItems[1].planCheckKey,'d5_i1');
  assert.equal(log.planProgressItems[1].targetAmount,4);
  assert.equal(log.planProgressItems[1].completedAmount,0);
  assert.equal(updated.daily_logs_json.other.note,'keep');
  assert.deepEqual(updated.form_json.__dailyLogs,updated.daily_logs_json);
  assert.equal(row.daily_logs_json[date].snapshotVersion,1);
  const w2=await week(updated,library,now);
  assert.equal(w2.days[5].editable,true);
  assert.equal(w2.days[5].actual.length,0);
  assert.throws(()=>change(updated,w2,{...edit,revision:w.revision},now,library),/版本/);
  const again=change(updated,w2,{...edit,revision:w2.revision,focus:'休息',items:[]},now,library);
  const rest=again.updated.daily_logs_json[date];
  assert.equal(rest.dayType,'note_only');
  assert.equal(rest.planProgressItems.length,0);
  assert.equal(rest.totalItems,0);
  assert.equal(rest.planRevisions.length,2);
});

test('embedded logs preserve their storage shape and custom exercise identity',async()=>{
  const row={form_json:{__dailyLogs:{[date]:shell},__customExerciseLibrary:[{displayName:'测试自定义动作',exerciseKey:'my-action'}]}};
  const w=await week(row,library,now);
  const {updated}=change(row,w,{...edit,items:['测试自定义动作 3组'],revision:w.revision},now,library);
  assert.ok(!('daily_logs_json' in updated));
  assert.equal(updated.form_json.__dailyLogs[date].planProgressItems[0].exerciseKey,'my-action');
});

test('partial, extra, pending and legacy training remain protected even without checkmarks',async()=>{
  for(const facts of [
    {completedItems:['俯卧撑 2组']},{completedCount:1},{planProgressItems:[{completedAmount:1}]},
    {planProgressItems:[{status:'completed'}]},{exerciseEntries:[{sets:[{status:'completed'}]}]},
    {exerciseEntries:[{reconciliationState:'needs_confirmation'}]},{extraTrainingEvents:[{amount:1}]},
    {records:[{type:'plan_progress'}]},{aiCaptureRecords:[{recordType:'training_fact'}]}
  ]){
    const row={form_json:{},daily_logs_json:{[date]:{...shell,...facts}}};
    const w=await week(row,library,now);
    assert.equal(w.days[5].editable,false);
    assert.throws(()=>change(row,w,{...edit,revision:w.revision},now,library),/已有训练/);
  }
});

test('MCP edits and dated snapshots retain the same row IDs across a reorder',async()=>{
 const row={form_json:{},daily_logs_json:{[date]:shell}};
 const w=await week(row,library,now);
 const first=change(row,w,{...edit,revision:w.revision},now,library).updated;
 const ids=Array.from(first.form_json.__tempDailyPlanOverrides[5].rowIds);
 assert.equal(new Set(ids).size,2);
 assert.deepEqual(Array.from(first.daily_logs_json[date].planProgressItems,p=>p.itemId),ids.map(id=>date+'_'+id));
 const w2=await week(first,library,now);
 const second=change(first,w2,{...edit,items:edit.items.slice().reverse(),revision:w2.revision},now,library).updated;
 assert.deepEqual(Array.from(second.form_json.__tempDailyPlanOverrides[5].rowIds),ids.reverse());
 assert.deepEqual(Array.from(second.daily_logs_json[date].planProgressItems,p=>p.itemId),ids.map(id=>date+'_'+id));
});
