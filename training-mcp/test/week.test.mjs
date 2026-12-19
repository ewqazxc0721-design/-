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
  const w = await run({ action: 'week' });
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
