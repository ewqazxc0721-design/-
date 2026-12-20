import test from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './fixture.mjs';
import { extended } from '../tools.mjs';

const date = '2026-12-19';
const row = 'd5_i0';
const bench = 'opengym-0289';
const items = ['哑铃平板卧推 3组 × 10次', '平板支撑 2组 × 30秒'];
const weights = [6, 8, 10].map(kg => ({ kind: 'dumbbell', kg }));
const equipment = [10, 8, 6].map(kg => ({ equipmentId: 'dumbbell:' + kg }));
const data = value => JSON.parse(JSON.stringify(value));
const state = t => JSON.stringify([t.row(), t.run(`Array.from({length:localStorage.length},(_,i)=>{
  const k=localStorage.key(i);return [k,localStorage.getItem(k)]
})`)]);
function use(options = {}) {
  const t = setup({items, different:true, ...options});
  const request = (action, args = {}) => t.call(action, extended[action].schema.parse(args));
  const preview = async (action, args) => {
    const before = state(t);
    const result = await request(action, args);
    assert.equal(result.preview, true);
    assert.equal(state(t), before, action + ' changed data during preview');
    return result;
  };
  const save = async (action, args, read) => {
    const { revision, approval } = read || await preview(action, args);
    const result = await request(action, { ...args, revision, ...(approval ? {approval} : {}), preview:false });
    assert.equal(result.verified, true);
    return result;
  };
  const draft = (args = {}) => request('draft', {date, row, ...args});
  const edit = async (args, key = row) => {
    const a = {date, row:key, ...args, revision:(await draft({row:key})).revision};
    await preview('draft', a);
    return save('draft', a, a);
  };
  return {...t, request, save, preview, draft, edit};
}

test('library, pagination, paired dumbbells and removable inventory', async () => {
  const t = use();
  const {catalogue, inventory} = await t.request('equipment');
  assert.ok(catalogue.some(v=>v.kind==='fingerboard' && v.name==='指力板'));
  assert.ok(catalogue.some(v=>v.kind==='parallel-bars' && v.name==='双杠'));
  assert.equal(inventory.length,0);
  const page = await t.request('library',{limit:5});
  assert.ok(page.total >= 100);
  assert.equal(page.nextOffset,5);
  const lookup = async () => (await t.request('library',{exerciseKey:bench})).actions[0];
  const a = await lookup();
  assert.match(a.name,/哑铃.*卧推/);
  assert.equal(a.recording.choices.length,0);
  assert.ok((await t.request('library',{search:'卧推',muscle:'胸'})).actions.some(v=>v.exerciseKey===bench));
  const added = await t.save('equipment',{operation:'add',items:[...weights,{kind:'parallel-bars'},{kind:'fingerboard'}]});
  assert.equal(added.inventory.length,5);
  assert.equal(t.row().form_json.__personalEquipment['dumbbell:10'],2);
  assert.equal((await lookup()).recording.choices.find(v=>v.kg===10).totalKg,20);
  await t.save('equipment',{operation:'update',items:[{...weights[0],count:1}]});
  assert.ok(!(await lookup()).recording.choices.some(v=>v.kg===6));
  await t.save('equipment',{operation:'remove',items:[weights[0]]});
  assert.ok(!t.run('getPersonalEquipment()')['dumbbell:6']);
  await assert.rejects(t.request('equipment',{operation:'add',items:[weights[1]]}),/已有/);
  await assert.rejects(t.request('equipment',{operation:'add',items:[{kind:'band',kg:2}]}),/器材/);
  assert.equal(t.row().form_json.other,'keep');
});

test('long-term templates include name, note, ordered movements, doses and per-set presets', async () => {
  const t = use();
  await t.save('equipment',{operation:'add',items:weights});
  const id = (await t.request('templates')).templates[5].id;
  const get = () => t.request('templates',{operation:'get',id});
  const next = {operation:'update',id,name:'胸部重点',note:'动作备注',focus:'训练重点',rows:[
    {index:0,exerciseKey:bench,groups:3,quantity:'12/10/8',equipment},{index:1},
  ]};
  const view = await t.preview('templates',next);
  assert.equal(view.name,next.name);
  assert.equal(view.note,next.note);
  await t.save('templates',next,view);
  const saved = await get();
  assert.equal(saved.rows[0].quantity,'12/10/8');
  assert.deepEqual(data(saved.rows[0].equipment.map(v=>v.kg)),[10,8,6]);
  assert.equal(t.row().plan_template_json.days[5].moduleName,next.name);
  const day = await t.day(date);
  assert.equal(day.note,next.note);
  assert.equal(day.templateName,next.name);
  assert.deepEqual(data(day.plan[0].parts[0].targets),[12,10,8]);
  assert.deepEqual(data(day.plan[0].parts[0].equipmentPresets.map(g=>g.totalKg)),[20,16,12]);
  const moved = await t.save('templates',{operation:'update',id,rows:[{index:1},{index:0}]});
  assert.equal(moved.rows[1].exerciseKey,bench);
  assert.equal(moved.rows[1].equipment[0].kg,10);
  await assert.rejects(t.request('templates',{operation:'update',id,rows:[{index:0},{index:0}]}));
  await assert.rejects(t.request('templates',{operation:'update',id,rows:[{exerciseKey:bench,groups:3,quantity:'3/2'}]}));
});

test('weekly swap and reorder are permutations, preserving the long-term program', async () => {
  const t = use();
  const start = await t.request('schedule'), dates = start.days.map(d=>d.date);
  const plan = JSON.stringify(t.row().plan_template_json);
  const moved = await t.save('schedule',{operation:'swap',dates:[dates[0],dates[5]]});
  assert.equal(moved.days[0].focus,start.days[5].focus);
  assert.equal(moved.days[5].focus,start.days[0].focus);
  assert.equal(new Set(moved.days.map(v=>v.templateId)).size,7);
  assert.equal(plan,JSON.stringify(t.row().plan_template_json));
  assert.equal((await t.request('schedule')).localDiffers,false);
  const reversed = await t.save('schedule',{operation:'reorder',dates:dates.slice().reverse()});
  assert.deepEqual(data(reversed.days.map(v=>v.focus)),data(moved.days.map(v=>v.focus)).reverse());
  assert.equal(plan,JSON.stringify(t.row().plan_template_json));
  await assert.rejects(t.request('schedule',{operation:'swap',dates:[date,date]}),/不重复/);
  await assert.rejects(t.request('schedule',{operation:'swap',dates:[date,'2026-12-21']}),/本周/);
});

test('standalone template creation, edits and deletion leave both schedules untouched', async () => {
  const t=use();
  await t.save('equipment',{operation:'add',items:weights});
  const assignments=async()=>data((await t.request('schedule')).days.map(d=>[d.weekId,d.defaultId]));
  const before=await assignments();
  const create={operation:'create',name:'卧推练习',focus:'胸部',note:'器材预设',rows:[
    {exerciseKey:bench,groups:3,quantity:'12/10/8',equipment},
  ]};
  const preview=await t.preview('templates',create);
  assert.equal(preview.id,null);
  assert.deepEqual(data(preview.rows[0].equipment.map(v=>v.kg)),[10,8,6]);
  const {id}=await t.save('templates',create,preview);
  assert.ok(id);
  const list=await t.request('templates');
  const standalone=list.templates.find(m=>m.id===id);
  assert.deepEqual(data(standalone.dates),[]);
  assert.deepEqual(data(standalone.weekdays),[]);
  assert.ok(t.row().plan_template_json.modules.some(m=>m.id===id));
  await t.save('templates',{operation:'update',id,name:'单独卧推'});
  const saved=await t.request('templates',{operation:'get',id});
  assert.equal(saved.name,'单独卧推');
  assert.equal(saved.rows[0].quantity,'12/10/8');
  assert.equal(saved.note,create.note);
  const removed=await t.save('templates',{operation:'delete',id});
  assert.equal(removed.deletedId,id);
  await assert.rejects(t.request('templates',{operation:'get',id}),/找不到/);
  assert.ok(!t.row().plan_template_json.modules.some(m=>m.id===id));
  assert.deepEqual(await assignments(),before);
  assert.equal(t.row().form_json.other,'keep');
});

test('assign, swap and reorder keep default and current schedules independent, delete replaces all uses', async () => {
  const t=use();
  const {id}=await t.save('templates',{operation:'create',name:'休息',rows:[]});
  const get=async scope=>data((await t.request('schedule',{scope})).days.map(d=>d.templateId));
  const initial=await get('week'),replacementId=initial[0];
  const assign={operation:'assign',templateId:id};
  const first=await t.save('schedule',{...assign,date});
  assert.equal(first.scope,'week');
  assert.equal(first.days[5].weekday,6);
  assert.equal(first.days[5].name,'休息');
  await t.save('schedule',{...assign,weekday:7});
  assert.deepEqual(await get('default'),initial);
  const week=await get('week');
  assert.deepEqual(week,[...initial.slice(0,5),id,id]);
  const added=await t.save('schedule',{...assign,scope:'default',weekday:1});
  assert.equal(added.days[0].weekId,initial[0]);
  assert.equal(added.days[0].defaultId,id);
  const moved=await t.save('schedule',{operation:'swap',scope:'default',weekdays:[1,3]});
  assert.equal(moved.days[2].templateId,id);
  await t.save('schedule',{operation:'reorder',scope:'default',weekdays:[7,6,5,4,3,2,1]});
  assert.deepEqual(await get('default'),[initial[6],initial[5],initial[4],initial[3],id,initial[1],initial[2]]);
  assert.deepEqual(await get('week'),week);
  const remove={operation:'delete',id};
  const before=state(t);
  for(const invalid of [undefined,id,'missing']){
    await assert.rejects(t.request('templates',{...remove,replacementId:invalid}),/replacementId/);
  }
  assert.equal(state(t),before);
  const changed=await t.save('templates',{...remove,replacementId});
  assert.deepEqual(data(changed.dates),[date,'2026-12-20']);
  assert.deepEqual(data(changed.weekdays),[5]);
  assert.deepEqual(await get('week'),[...initial.slice(0,5),replacementId,replacementId]);
  assert.equal((await get('default'))[4],replacementId);
  assert.equal((await t.request('templates')).localDiffers,false);
});

test('invalid template and schedule requests cannot overwrite temporary adjustments or change storage', async () => {
  const t=use();
  const overrides={0:{source:'local_mcp',weekday:1,day:'周一',focus:'临时安排',items:['深蹲 2组'],weekStart:'2026-12-14',
    createdAt:'2026-12-14T01:00:00Z',updatedAt:'2026-12-14T01:00:00Z'}};
  t.run(`trainingRecords.save({[TEMP_DAILY_PLAN_OVERRIDES_KEY]:${JSON.stringify(overrides)}})`);
  t.row().form_json.__tempDailyPlanOverrides=overrides;
  const {days}=await t.request('schedule');
  assert.equal(days[0].temporary,true);
  assert.equal(days[0].slotId,'day:0');
  assert.equal(days[0].templateId,null);
  assert.equal(days[0].displayName,'临时安排');
  const templateId=days[1].templateId;
  const before=state(t);
  for(const args of [
    {weekday:1,templateId:'day:0'},{date:'2026-12-21',templateId},{weekday:1,date,templateId},
    {weekday:1},{templateId},{weekday:1,templateId:'unknown'},
  ])await assert.rejects(t.request('schedule',{operation:'assign',...args}));
  for(const operation of ['export','import'])assert.equal(extended.schedule.schema.safeParse({operation}).success,false);
  await assert.rejects(t.request('templates',{operation:'create',name:'新模板',rows:[{index:0}]}),/原行/);
  await assert.rejects(t.request('templates',{operation:'create',id:templateId,name:'新模板'}),/名称/);
  assert.equal(state(t),before);
  const unchanged=await t.save('schedule',{operation:'assign',weekday:3,templateId});
  assert.equal(unchanged.days[0].focus,'临时安排');
  assert.equal(unchanged.days[0].temporary,true);
});

test('editor drafts, stale versions, unscheduled cloud changes and lost pairing stop plan writes', async () => {
  const t=use();
  const create={operation:'create',name:'独立模板'};
  const {id}=await t.save('templates',create);
  const assign={operation:'assign',weekday:1,templateId:id};
  const first=await t.preview('schedule',assign);
  const before=state(t);
  t.run('window.PlanEditor={hasAnyDraft:()=>true,hasDraft:()=>false}');
  await assert.rejects(t.save('schedule',assign,first),/版本/);
  await assert.rejects(t.request('templates',{operation:'delete',id}),/未保存/);
  await assert.rejects(t.request('schedule',assign),/未保存/);
  t.run('window.PlanEditor=undefined');
  t.io.canWrite=async()=>false;
  await assert.rejects(t.save('schedule',assign,first),/配对/);
  assert.equal(state(t),before);
  t.io.canWrite=async()=>true;
  t.row().plan_template_json.modules.find(m=>m.id===id).name='另一台设备刚改名';
  assert.equal((await t.request('templates')).localDiffers,true);
  assert.equal((await t.request('schedule')).localDiffers,true);
  await assert.rejects(t.request('schedule',assign),/同步/);
  await assert.rejects(t.request('templates',{operation:'delete',id}),/同步/);
});

test('replacing a template protects pending sets and keeps saved sets on the original date', async () => {
  const t=use();
  const {id:replacementId}=await t.save('templates',{operation:'create',name:'休息',rows:[]});
  const id=(await t.request('schedule')).days[5].templateId;
  const remove={operation:'delete',id,replacementId};
  await t.edit({operation:'increment',sets:[{group:1,reps:9}]});
  await assert.rejects(t.request('templates',remove),/草稿/);
  await assert.rejects(t.request('schedule',{operation:'assign',date,templateId:replacementId}),/草稿/);
  const checked=await t.write({operation:'check',row},date);
  assert.equal(checked.entries[0].sets[0].reps,9);
  const removed=await t.save('templates',remove);
  assert.deepEqual(data(removed.updatedDates),[date]);
  const day=await t.day(date);
  assert.equal(day.plan.length,0);
  assert.deepEqual(data(day.entries[0].sets),data(checked.entries[0].sets));
  assert.equal(day.localDiffers,false);
});

test('draft merges into a home check, completes the day and preserves confirmed values and personal records', async () => {
  const t = use();
  await t.save('equipment',{operation:'add',items:weights});
  const before = await t.day(date);
  const edited = await t.edit({operation:'update',count:0,sets:[
    {group:1,reps:9,equipmentId:'dumbbell:8'},{group:2,equipmentId:'dumbbell:6'},
  ]});
  assert.ok(edited.hasDraft);
  assert.ok(!t.row().daily_logs_json[date]);
  assert.equal((await t.draft()).sets[0].reps,9);
  await assert.rejects(t.write({operation:'check',row,revision:before.revision},date),/版本/);
  const checked = await t.write({operation:'check',row},date);
  assert.equal((await t.draft()).hasDraft,false);
  assert.deepEqual(data(checked.entries[0].sets.map(s=>[s.reps,s.kg])),[[9,16],[10,12],[10,null]]);
  assert.equal(checked.entries[0].sets[0].planOnly,false);
  assert.equal(checked.entries[0].sets[2].planOnly,true);
  assert.equal(checked.plan[0].checked,true);
  await t.edit({operation:'update',sets:[{group:1,seconds:26}]},'d5_i1');
  const done = await t.write({operation:'complete_day'},date);
  assert.equal(done.entries[1].sets[0].seconds,26);
  assert.equal(done.remainingGroups,0);
  assert.equal(done.stats.groups,5);
  assert.equal(done.entries[0].sets[0].kg,16);
  assert.equal((await t.draft({row:'d5_i1'})).hasDraft,false);
  const key = done.entries[0].exerciseKey;
  await t.save('equipment',{operation:'remove',items:[weights[1]]});
  const records = await t.request('personal_records',{exerciseKey:key});
  assert.ok(records.records.length>=1);
  assert.match(JSON.stringify(records),/16/);
  const reverted = await t.write({operation:'uncheck',row:'d5_i1'},date);
  assert.equal(reverted.entries[0].sets[0].kg,16);
  assert.equal(reverted.stats.groups,3);
  assert.equal(t.row().plan_checks_json[row],true);
});

test('increment saves only at target, decrement and cancel leave actuals alone', async () => {
  const t = use();
  const a = await t.edit({operation:'increment',sets:[{group:1,reps:8,equipmentId:'manual',manualKg:9}]});
  assert.equal(a.count,1);
  assert.equal((await t.day(date)).movements[0].draftCount,1);
  assert.equal((await t.edit({operation:'decrement'})).count,0);
  await t.edit({operation:'increment'});
  await t.edit({operation:'increment'});
  const saved = await t.edit({operation:'increment'});
  assert.equal(saved.autoCompleted,true);
  assert.equal(saved.savedCount,3);
  assert.equal(saved.entries[0].sets[0].kg,18);
  assert.equal((await t.draft()).hasDraft,false);
  await t.edit({operation:'decrement'});
  const cancel = await t.edit({operation:'cancel'});
  assert.equal(cancel.cancelled,true);
  assert.equal((await t.day(date)).entries[0].sets.length,3);
  const partial = await t.edit({operation:'save',count:2});
  assert.equal(partial.entries[0].sets.length,2);
  assert.equal(partial.plan[0].checked,false);
});

test('workout status, wake preference, timer owner, start, finish and discard', async () => {
  const t = use();
  const before = await t.request('workout');
  assert.equal(before.remainingGroups,5);
  assert.ok(before.remainingSeconds>0);
  await t.save('workout',{operation:'keep_awake',enabled:true});
  assert.equal((await t.request('workout')).wake.enabled,true);
  assert.equal(t.row().form_json.__trainingSession,undefined);
  const start = await t.save('workout',{operation:'start',date});
  assert.equal(start.session.date,date);
  assert.equal(t.row().form_json.__trainingSession.workout,true);
  assert.equal((await t.call('timer',{operation:'start',row,date,seconds:45})).running,true);
  await t.call('timer',{operation:'reset'});
  await t.write({operation:'check',row},date);
  assert.equal((await t.request('workout')).remainingGroups,2);
  await t.save('workout',{operation:'finish'});
  assert.ok(!(await t.request('workout')).session);
  await t.save('workout',{operation:'start',date});
  await t.save('workout',{operation:'discard'});
  assert.ok(!(await t.request('workout')).session);
  assert.equal((await t.day(date)).entries[0].sets.length,3);
});

test('planner uses the page engine, requires approval for this exact proposal, respects locked dates', async () => {
  const t = use({planner:true});
  await t.write({operation:'check',row},date);
  const args = {profile:{goal:'增肌',weekdays:[1,3,5],minutes:30,targets:['胸部','背部']}};
  const view = await t.preview('planner',args);
  assert.equal(view.days.length,7);
  assert.equal(view.days.filter(v=>v.items.length).length,3);
  assert.ok(view.locked.includes(6));
  await assert.rejects(t.request('planner',{...args,preview:false,revision:view.revision}),/approval/);
  await assert.rejects(t.request('planner',{profile:{...args.profile,minutes:45},approval:view.approval,preview:false,revision:view.revision}),/approval/);
  await t.save('planner',args,view);
  const program = t.row().plan_template_json;
  assert.equal(program.schedule.moduleOrder.length,7);
  assert.equal(new Set(program.schedule.moduleOrder).size,7);
  assert.equal(program.modules.filter(m=>m.items[0]===items[0]).length,7);
  assert.equal(program.libraryIds.length,14);
  await t.save('planner',args);
  assert.deepEqual(t.row().plan_template_json.schedule.moduleOrder,program.schedule.moduleOrder);
  assert.equal(t.row().plan_template_json.libraryIds.length,14);
  assert.equal((await t.day(date)).entries[0].sets.length,3);
  assert.equal((await t.day(date)).plan[0].text,items[0]);
});

test('stale revisions, changed account and optimistic conflict cannot overwrite local data', async () => {
  const t = use();
  const args = {operation:'add',items:weights};
  const first = await t.preview('equipment',args);
  await assert.rejects(t.request('equipment',{...args,preview:false}),/版本/);
  t.run('savePersonalEquipment({band:1})');
  await assert.rejects(t.save('equipment',args,first),/版本/);
  t.run('savePersonalEquipment({})');
  t.race();
  await assert.rejects(t.save('equipment',args),/冲突/);
  assert.equal(Object.keys(t.run('getPersonalEquipment()')).length,0);
  t.run("cloudAccount='another'");
  await assert.rejects(t.request('templates'),/账号/);
  await assert.rejects(t.request('library'),/账号/);
});

test('templates and schedule changes cannot orphan another tab’s pending sets', async () => {
  const t = use();
  const id = (await t.request('templates')).templates[5].id;
  await t.edit({operation:'increment',sets:[{group:1,reps:8}]});
  const before=state(t);
  await assert.rejects(t.request('templates',{id,operation:'update',rows:[{index:1}]}),/草稿/);
  assert.equal(state(t),before);
  await t.save('templates',{id,operation:'update',name:'已改名',note:'不要修改器材'});
  assert.equal((await t.draft()).sets[0].reps,8);
  assert.equal((await t.draft()).conflict,false);
  const other = (await t.request('templates')).templates[6].id;
  await t.save('templates',{id:other,operation:'update',rows:[{index:1}]});
  await assert.rejects(t.request('schedule',{operation:'swap',dates:[date,'2026-12-20']}),/草稿/);
  assert.equal((await t.draft()).count,1);
  await t.edit({operation:'cancel'});
  assert.ok((await t.save('schedule',{operation:'swap',dates:[date,'2026-12-20']})).verified);
});

test('manual input, equipment correction, removal and PR stay in sync with dated records', async () => {
  const t = use();
  await t.save('equipment',{operation:'add',items:weights});
  await assert.rejects(t.write({operation:'replace',row,sets:[{reps:8,equipmentId:'manual',manualKg:9}]},date),/已有可用器材/);
  await assert.rejects(t.write({operation:'replace',row,sets:[{reps:8,kg:9}]},date),/可用器材/);
  const first = await t.write({operation:'replace',row,sets:[{reps:8,equipmentId:'dumbbell:10'},{reps:10,kg:16}]},date);
  const [a,b] = first.entries[0].sets;
  assert.equal(b.gear.kg,8);
  const fixed = await t.write({operation:'correct',setId:a.setId,sets:[{equipmentId:'dumbbell:6'}]},date);
  assert.equal(fixed.entries[0].sets[0].reps,8);
  assert.equal(fixed.entries[0].sets[0].kg,12);
  assert.equal(fixed.stats.volume,8*12+10*16);
  const removed = await t.write({operation:'remove',setId:b.setId},date);
  assert.equal(removed.entries[0].sets.length,1);
  assert.equal(removed.stats.volume,8*12);
  const best=await t.request('personal_records',{exerciseKey:first.entries[0].exerciseKey});
  assert.equal(best.records[0].history[0].load,12);
  assert.equal(best.records[0].history[0].best,8);
  await t.write({operation:'uncheck',row},date);
  assert.equal((await t.request('personal_records',{exerciseKey:first.entries[0].exerciseKey})).records.length,0);
});

test('an unsuccessful cloud write leaves the matching draft available for recovery', async () => {
  const t=use();
  await t.edit({operation:'update',count:1,sets:[{group:1,reps:7}]});
  const old=await t.draft();
  t.race();
  await assert.rejects(t.write({operation:'complete_day'},date),/冲突/);
  assert.equal((await t.draft()).sets[0].reps,7);
  assert.equal((await t.day(date)).entries.length,0);
  assert.equal((await t.draft()).revision,old.revision);
});

test('a concurrent draft change during cloud readback is preserved rather than cleared', async () => {
  const t=use();
  await t.edit({operation:'increment'});
  const read=t.io.read;
  let calls=0;
  t.io.read=async()=>{
    if(++calls===2)t.run(`{
      const k=Object.keys(localStorage._store).find(k=>k.startsWith('gain-quick-draft-v1:'));
      const d=JSON.parse(localStorage.getItem(k));d.version='another-tab';d.count=2;localStorage.setItem(k,JSON.stringify(d));
    }`);
    return read();
  };
  const d=await t.draft();calls=0;
  await assert.rejects(t.call('record',{operation:'check',date,row,revision:d.revision,preview:false}),/云端已保存/);
  assert.equal(t.run("Object.values(localStorage._store).some(v=>v.includes('another-tab'))"),true);
  assert.equal((await t.day(date)).localDiffers,true);
});

test('user-specified weekly plan is validated with the same exercise keys and exact dose', async () => {
  const t=use({planner:true});
  const profile={days:3,minutes:30};
  const generated=await t.preview('planner',{profile});
  const days=data(generated.days);
  const item=days.find(d=>d.items.length).items[0];
  item.amount+=1;
  const review=await t.preview('planner',{profile,days});
  assert.notEqual(review.approval,generated.approval);
  await assert.rejects(t.request('planner',{profile,days,preview:false,revision:review.revision,approval:generated.approval}),/approval/);
  item.exerciseKey='unknown-key';
  await assert.rejects(t.request('planner',{profile,days}));
  await assert.rejects(t.request('planner',{profile:{...profile,weekdays:[1,3]}}),/天数/);
  await assert.rejects(t.request('planner',{profile:{gear:['不存在的器材']}}),/器材/);
});

test('a check or group added on a phone protects the date even when the desktop has no snapshot', async () => {
  for(const mutate of [
    cloud=>{cloud.plan_checks_json[row]=true;},
    cloud=>{cloud.daily_logs_json[date]={exerciseEntries:[{exerciseKey:bench,sets:[{status:'completed',reps:11}]}]};},
    cloud=>{cloud.form_json.__recordDeletions={['day:'+date]:'revision-on-phone'};},
  ]){
    const t=use();
    mutate(t.row());
    const schedule=await t.request('schedule');
    assert.equal(schedule.localDiffers,true);
    assert.equal((await t.day(date)).localDiffers,true);
    const id = schedule.days[5].templateId;
    const before=state(t);
    await assert.rejects(t.request('templates',{operation:'update',id,rows:[{index:1}]}),/同步/);
    await assert.rejects(t.request('schedule',{operation:'swap',dates:[date,'2026-12-18']}),/同步/);
    assert.equal(state(t),before);
  }
});

test('search supports Chinese equipment names without requiring ownership',async()=>{
  const t=use();
  const match=(await t.request('library',{equipment:'哑铃',search:'卧推'})).actions;
  assert.ok(match.some(a=>a.exerciseKey===bench));
  assert.equal(match.find(a=>a.exerciseKey===bench).recording.choices.length,0);
  await assert.rejects(t.call('timer',{operation:'start',date,seconds:60}),/row/);
});

test('changed cloud equipment readback is reported and leaves the local inventory untouched', async()=>{
  const t=use();
  const add={operation:'add',items:weights};
  const view=await t.preview('equipment',add);
  const read=t.io.read;
  let calls=0;
  t.io.read=async()=>{
    const doc=await read();
    if(++calls===2)doc.form_json.__personalEquipment={};
    return doc;
  };
  await assert.rejects(t.save('equipment',add,view),/未确认/);
  assert.equal(t.run('Object.keys(getPersonalEquipment()).length'),0);
});

test('opening today before the first sync does not lock a pristine calendar shell or lose local annotations',async()=>{
  const t=use();
  const original=t.run('ensureTodayDailyLogSnapshot()');
  t.run('ensureTodayDailyLogSnapshot()');
  const id=(await t.request('templates')).templates[5].id;
  const change={operation:'update',id,rows:[{index:0,quantity:'12/10/8'},{index:1}]};
  await t.save('equipment',{operation:'add',items:weights});
  assert.equal(t.row().daily_logs_json[date],undefined);
  const s=await t.save('templates',change);
  assert.deepEqual(data(s.updatedDates),[date]);
  assert.equal(t.row().daily_logs_json[date].createdAt,original.createdAt);
  assert.deepEqual(data((await t.day(date)).plan[0].parts[0].targets),[12,10,8]);
  const peer=use();
  peer.run("ensureTodayDailyLogSnapshot();const logs=getDailyLogs();logs['2026-12-19'].note='本地备注';setDailyLogs(logs)");
  await assert.rejects(peer.request('templates',change),/同步/);
  assert.equal(peer.row().daily_logs_json[date],undefined);
});
