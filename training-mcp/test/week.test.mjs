import test from 'node:test';
process.env.TZ = 'Asia/Shanghai';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
const base = fileURLToPath(new URL('../../', import.meta.url));
const ctx = vm.createContext({ crypto, TextEncoder });
for (const f of ['training-plan-view.js', 'training-core.js', 'mcp-plan.js', 'mcp-week.js'])
  vm.runInContext(readFileSync(join(base, f), 'utf8'), ctx);
const { calendar, week, change } = ctx.TrainingWeek;
const now = new Date('2026-12-18T16:00:01Z');
function sample() {
  return {
    user_id: 'test',
    updated_at: '2026-12-17T15:59:59Z',
    form_json: {
      __aiSettings: { key: 'not-for-model' },
      __updatedAt: '2026-12-17T15:59:59Z',
      __tempDailyPlanOverrides: { 2: { items: ['过期'], weekStart: '2026-12-07' } },
    },
    daily_logs_json: {
      '2026-12-14': {
        exerciseEntries: [
          {
            displayNameSnapshot: '引体',
            sets: [
              { status: 'completed' },
              { status: 'completed', deletedAt: 'y' },
              { status: 'completed', conflictVersions: [] },
            ],
          },
        ],
      },
    },
    plan_checks_json: { d0_i0: true },
    history_json: [{ secret: 'hidden' }],
  };
}
test('Shanghai Monday and year boundary', () => {
  assert.equal(calendar(new Date('2027-01-03T15:59:59Z')).start, '2026-12-28');
  assert.equal(calendar(new Date('2027-01-03T16:00:00Z')).start, '2027-01-04');
});
test('private fields, deleted sets and data beyond this week stay out', async () => {
  const w = await week(sample(), [], now);
  assert.equal(w.days[0].actual.length, 1);
  assert.equal(w.days[0].actual[0].reps, null);
  assert.ok(!('appleHealth' in w));
  assert.doesNotMatch(JSON.stringify(w), /过期|secret|not-for-model|hidden/);
});
test('apply temporary day with CAS, preserve unrelated data and expire it next week', async () => {
  const row = sample(),
    w = await week(row, [], now),
    before = JSON.stringify(row);
  const args = {
    date: '2026-12-20',
    revision: w.revision,
    items: ['拉伸 1组'],
    focus: '放松',
    preview: false,
  };
  const { updated } = change(row, w, args, now);
  assert.equal(JSON.stringify(row), before);
  assert.equal(updated.form_json.__aiSettings.key, 'not-for-model');
  assert.deepEqual(Object.keys(updated).sort(), ['form_json', 'updated_at']);
  const after = await week({ ...row, ...updated }, [], now);
  assert.equal(after.days[6].items[0], args.items[0]);
  assert.throws(() => change(row, after, args, now));
  const later = await week({ ...row, ...updated }, [], new Date('2026-12-21T00:00Z'));
  assert.equal(later.days[6].temporary, false);
  assert.equal(change(row, w, { ...args, preview: true }, now).result.preview, true);
  for (const bad of [
    { date: '2026-12-14' },
    { date: '2026-12-21' },
    { items: ['a', 'a'] },
    { focus: '<img>' },
    { revision: 'x' },
  ])
    assert.throws(() => change(row, w, { ...args, ...bad }, now));
});
test('empty log is editable, checks and open workouts remain locked', async () => {
  const row = sample();
  row.daily_logs_json['2026-12-19'] = {};
  row.plan_checks_json.d6_i1 = true;
  const w = await week(row, [], now);
  assert.equal(w.days[5].editable, true);
  assert.equal(w.days[6].editable, false);
  row.form_json.__trainingSession = { status: 'active' };
  assert.ok(!(await week(row, [], now)).days.some((d) => d.editable));
});

test('training-only adapter writes a guarded patch, reads it back and rejects a race', async () => {
  let row = sample(),
    writes = 0,
    conflict = false;
  const today = '2026-12-19';
  row.daily_logs_json[today] = { allItems: ['原动作'], note: '保留备注' };
  row.form_json.__syncRevision = 'version1';
  const client = {
    from(table) {
      assert.equal(table, 'app_state');
      const filters = {};
      let patch;
      return {
        update(v) {
          patch = v;
          return this;
        },
        eq(k, v) {
          filters[k] = v;
          return this;
        },
        select() {
          if (!patch) return this;
          assert.equal(filters.user_id, 'test');
          assert.equal(filters['form_json->>__updatedAt'], row.form_json.__updatedAt);
          assert.equal(filters.updated_at, row.updated_at);
          assert.equal(filters['form_json->>__syncRevision'], row.form_json.__syncRevision);
          if (conflict) return { data: [] };
          writes++;
          row = { ...row, ...patch };
          return { data: [{ user_id: 'test' }] };
        },
        limit() {
          return { data: [row] };
        },
      };
    },
  };
  const code = readFileSync(join(base, 'mcp-page.js'), 'utf8');
  assert.doesNotMatch(code, /health_daily|health_pair|AppleHealth/);
  const scope = code.slice(code.indexOf('  async function read()'), code.indexOf('  status(saved?'));
  const clock = class extends Date {
    constructor(...args) {
      super(...(args.length ? args : [+now]));
    }
    static now() {
      return +now;
    }
  };
  Object.assign(ctx, {
    client,
    live: false,
    uid: 'test',
    authorised: async () => true,
    fail: (s) => {
      throw Error(s);
    },
    $: () => ({}),
    window: {},
    localStorage: { getItem: () => null },
    Date: clock,
    fetch: async (path) => {
      assert.equal(path, '训练动作库/actions.json');
      return { json: () => ({ actions: [] }) };
    },
  });
  const run = vm.runInContext('(()=>{const {week,change}=TrainingWeek;' + scope + ';return run})()', ctx);
  ctx.localStorage.getItem = (k) =>
    k === 'gain-daily-logs'
      ? JSON.stringify({ [today]: { planProgressItems: [{ completedAmount: 1 }] } })
      : null;
  const blocked = await run({ action: 'week' });
  assert.match(blocked.days[5].lockReason, /本机/);
  await assert.rejects(
    run({
      action: 'edit',
      args: { date: today, revision: blocked.revision, focus: '测试', items: [], preview: false },
    }),
    /本机/,
  );
  ctx.localStorage.getItem = () => null;
  ctx.localStorage.length = 1;
  ctx.localStorage.key = () => 'gain-quick-draft-v1:test:' + today + ':draft';
  const pending = await run({ action: 'week' });
  assert.match(pending.days[5].lockReason,/草稿/);
  ctx.localStorage.key = () => 'gain-quick-draft-v1:other:' + today + ':draft';
  const w = await run({ action: 'week' });
  assert.ok(w.days[5].editable);
  ctx.localStorage.length = 0;
  const args = { date: today, revision: w.revision, focus: '测试', items: ['散步 20分钟'], preview: true };
  await run({ action: 'edit', args });
  assert.equal(writes, 0);
  args.preview = false;
  conflict = true;
  await assert.rejects(run({ action: 'edit', args }), /版本冲突/);
  assert.equal(writes, 0);
  conflict = false;
  assert.equal((await run({ action: 'edit', args })).verified, true);
  assert.equal(writes, 1);
  assert.equal((await run({ action: 'week' })).days[5].focus, '测试');
  assert.equal(row.daily_logs_json[today].note, '保留备注');
  assert.equal(row.form_json.__dailyLogs[today].planProgressItems[0].targetAmount, 20);
  await assert.rejects(run({ action: 'edit', args }), /版本已变化/);
});

test('week separates temporary edits from order swaps, carries gear by movement, and shows safe actuals', async () => {
  const library = JSON.parse(readFileSync(join(base,'训练动作库/actions.json'),'utf8')).actions;
  const row = sample();
  const template = vm.runInContext('normalizePlanTemplate(null)',ctx);
  row.plan_template_json = JSON.parse(JSON.stringify(template));
  const target = row.plan_template_json.days[5];
  const gear = {kind:'dumbbell',kg:8,count:2,source:'stock',hidden:'not-for-model'};
  const key='opengym-0289', text='哑铃平板卧推 3组 × 12/10/8次';
  const preset = {itemIndex:0,partIndex:0,exerciseKey:key,sets:[gear,gear,gear]};
  row.form_json.__tempDailyPlanOverrides[5] = {
    ...target,moduleId:'chest',moduleName:'胸部训练',focus:'胸',protein:'备注',
    source:'week_order',weekStart:'2026-12-14',items:[text,'平板支撑 2组 × 30秒'],
    exerciseKeys:[key,null],equipmentPresets:[preset]
  };
  row.daily_logs_json['2026-12-16']={exerciseEntries:[{
    exerciseKey:key,displayNameSnapshot:'哑铃平板卧推',mode:'reps',
    sets:[{id:'set',status:'completed',reps:12,source:'plan_check',quantitySource:'plan_confirmed',
      externalLoadKg:16,equipmentSnapshot:gear}]
  }]};
  const w = await week(row,library,now);
  const d=w.days[5];
  assert.equal(d.templateName,'胸部训练');
  assert.equal(d.temporary,false);
  assert.equal(d.reordered,true);
  assert.equal(d.note,'备注');
  assert.equal(d.plan[0].parts[0].equipment[1].kg,8);
  assert.equal(d.plan[0].parts[0].targets.join(','),'12,10,8');
  assert.equal(w.days[2].actual[0].equipment.count,2);
  assert.equal(w.days[2].actual[0].planOnly,true);
  assert.equal(w.stats.volume,12*16);
  assert.doesNotMatch(JSON.stringify(w),/not-for-model|hidden/);
  assert.equal(w.revision,(await week(row,library,now)).revision);
  const args = {date:d.date,revision:w.revision,focus:'推',items:['平板支撑 2组 × 30秒','哑铃平板卧推 2组 × 10次'],preview:true};
  const {updated,result}=change(row,w,args,now,library);
  const patch=updated.form_json.__tempDailyPlanOverrides[5];
  assert.equal(patch.protein,'备注');
  assert.equal(patch.moduleId,'chest');
  assert.equal(patch.equipmentPresets[0].itemIndex,1);
  assert.equal(patch.equipmentPresets[0].sets.length,2);
  assert.equal(result.after.plan[1].parts[0].equipment[0].kg,8);
  assert.doesNotMatch(JSON.stringify(result),/not-for-model|hidden/);
  const changed = change(row,w,{...args,note:'',items:['标准深蹲 2组 × 10次']},now,library);
  const again=await week({...row,...changed.updated},library,now);
  assert.equal(again.days[5].note,'');
  assert.equal(again.days[5].temporary,true);
  assert.equal(again.days[5].plan[0].parts[0].equipment.length,0);
  assert.equal(d.note,'备注');
});

test('the current weekly plan lists custom actions with stable revisions on undated legacy overrides', async () => {
  const row=sample();
  row.form_json.__customExerciseLibrary=[{
    exerciseKey:'my-special',displayName:'专用训练动作',recordingMode:'reps',laterality:'bilateral',
    exerciseType:'strength',primaryMuscles:['chest'],aliases:[]
  }];
  row.form_json.__tempDailyPlanOverrides[5]={items:['专用训练动作 2组 × 9次'],exerciseKeys:['my-special'],weekStart:'2026-12-14'};
  const w=await week(row,[],now);
  assert.equal(w.days[5].plan[0].parts[0].exerciseKey,'my-special');
  assert.equal((await week(row,[],now)).revision,w.revision);
});

test('legacy week comparisons use the custom exercise catalogue from each side independently',async()=>{
  const src=readFileSync(join(base,'mcp-page.js'),'utf8');
  const code=src.slice(src.indexOf('  async function read()'),src.indexOf('  status(saved?'));
  const raw=sample(),custom=[{exerciseKey:'local-only'}];
  raw.form_json.__customExerciseLibrary=[{exerciseKey:'cloud-only'}];
  const calls=[];
  const c=vm.createContext({
    live:false,readOnly:true,uid:'test',authorised:async()=>true,$:()=>({}),PLAN_CHECK_META_KEY:'meta',
    client:{from:()=>({select(){return this},eq(){return this},limit:()=>({data:[raw]})})},
    localStorage:{getItem:key=>key==='gain-exercise-library-custom'?JSON.stringify(custom):null},
    getTempDailyPlanOverrides:()=>({}),getTrainingSession:()=>null,getPlanTemplate:()=>({}),getDailyLogs:()=>({}),getPlanChecks:()=>({}),
    safeJsonParse:(s,defaultValue)=>s?JSON.parse(s):defaultValue,fetch:async()=>({json:()=>({actions:[]})}),
    week:s=>{calls.push(s.form_json.__customExerciseLibrary[0].exerciseKey);return {days:[]}}
  });
  const run=vm.runInContext('(()=>{'+code+';return run})()',c);
  await run({action:'week'});
  assert.deepEqual(calls,['cloud-only','local-only']);
});
test('legacy pairing needs explicit extended rights and revocation is checked again on submit', async()=>{
  const page=readFileSync(join(base,'mcp-page.js'),'utf8');
  const code=page.slice(page.indexOf('  async function read()'),page.indexOf('  status(saved?'));
  let version=1, paired=true, served=0;
  const context=vm.createContext({
    live:true,client:{},uid:'fixture',get:()=>({version}),authorised:async()=>paired,
    fail:message=>{throw Error(message);},
    window:{TrainingLive:{run:async(job,io)=>{
      served++;
      return {action:job.action,canWrite:io.canWrite};
    }}}
  });
  const run=vm.runInContext('(()=>{'+code+';return run})()',context);
  assert.equal((await run({action:'day'})).action,'day');
  for(const action of ['equipment','templates','schedule','planner','workout','personal_records','library','draft']){
    await assert.rejects(run({action}),/新版训练功能/);
  }
  await assert.rejects(run({action:'record',args:{operation:'complete_day'}}),/新版训练功能/);
  assert.equal(served,1);
  version=2;
  const reply=await run({action:'templates',args:{operation:'update'}});
  assert.equal(await reply.canWrite(),true);
  version=1;
  assert.equal(await reply.canWrite(),false);
  paired=false;
  await assert.rejects(run({action:'day'}),/配对/);
});
