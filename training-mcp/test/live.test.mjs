import test from 'node:test';
process.env.TZ = 'Asia/Shanghai';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const project = new URL('../../', import.meta.url);
const read = (p) => readFileSync(new URL(p, project), 'utf8');
const fixture = new URL('.agents/tests/training-capture.test.js', project);
function setup() {
  const src = read('.agents/tests/training-capture.test.js');
  const load = new Function(
    'require',
    '__dirname',
    src.slice(0, src.indexOf('  vm.runInContext(readAppBeforeDom()')) +
      '  return {context,boot:readAppBeforeDom()}; } return loadApp;',
  )(createRequire(fixture), fileURLToPath(new URL('.', fixture)));
  const names = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
  const template = {
    days: names.map((day, i) => ({
      day,
      weekday: i + 1,
      focus: '测试',
      items: [
        '俯卧撑 2组 x 10次',
        '深蹲 3组',
        '平板支撑 2组 x 30秒',
        '俯卧撑 2组 + 深蹲 3组',
        '双杠辅助臂屈伸3组 x 6-10次',
        '折刀俯卧撑3组 x 8-12次',
        '不进行俯卧撑、引体向上或力竭训练',
      ],
    })),
  };
  const { context: c, boot } = load({
    now: new Date(2026, 11, 19, 12),
    localStorageValues: { 'gain-plan-template': JSON.stringify(template) },
  });
  Object.assign(c, { TextEncoder, crypto, URL, URLSearchParams, setInterval: () => 1, clearInterval: () => {} });
  c.window.crypto = crypto;
  c.document.addEventListener ??= () => {};
  c.window.addEventListener ??= () => {};
  const run = (code) => vm.runInContext(code, c);
  run(read('training-core.js'));
  c.window.TrainingCore = c.TrainingCore;
  run(boot);
  c.library = JSON.parse(read('训练动作库/actions.json')).actions;
  run(
    'externalExerciseLibraryActions=library;library.forEach(a=>OFFICIAL_EXERCISE_LIBRARY_KEYS.add(a.exerciseKey));exerciseLibraryCache=null;',
  );
  run(
    'renderPlan=renderHistory=updateSummary=renderTrainingCaptureCards=unlockTimerAudio=()=>{};stopHtmlAlarm=stopFallbackBeepLoop=()=>{};',
  );
  run(read('training-workout.js'));
  c.window.TrainingWorkout = c.TrainingWorkout;
  run(read('training-workout-ui.js'));
  const ui = read('training-ui.js');
  run(
    ui.slice(0, ui.indexOf('  document.addEventListener(')) +
      'window.TrainingLiveAdapter={planGroupContext,prepareEntry,editing:()=>false};})();',
  );
  run(read('mcp-live.js'));
  let row = {
    user_id: 'demo',
    updated_at: '2026-11-01T12:00:00Z',
    daily_logs_json: {},
    plan_checks_json: {},
    plan_template_json: template,
    form_json: { __updatedAt: '2026-11-01T12:00:00Z', other: 'keep' },
  };
  let conflict = false;
  const io = {
    uid: 'demo',
    read: async () => structuredClone(row),
    canWrite: async () => true,
    client: {
      from(table) {
        assert.equal(table, 'app_state');
        let patch;
        const conditions = {};
        return {
          update(v) {
            patch = v;
            return this;
          },
          eq(k, v) {
            conditions[k] = v;
            return this;
          },
          select() {
            assert.equal(conditions['form_json->>__updatedAt'], row.form_json.__updatedAt);
            assert.equal(conditions['form_json->>__syncRevision'], row.form_json.__syncRevision);
            if (conflict) return { data: [] };
            row = JSON.parse(JSON.stringify({ ...row, ...patch }));
            const tick = c.Date.now() + 100;
            c.Date = class extends Date {
              constructor(...a) {
                super(...(a.length ? a : [tick]));
              }
              static now() {
                return tick;
              }
            };
            return { data: [{ user_id: 'demo' }] };
          },
        };
      },
    },
  };
  const call = (action, args) => c.window.TrainingLive.run({ action, args }, io);
  const day = (date = '2026-12-18', search) => call('day', { date, search });
  const write = async (args, date = '2026-12-18') =>
    call('record', { date, preview: false, revision: (await day(date)).revision, ...args });
  return {
    day,
    write,
    call,
    run,
    row: () => row,
    race: () => {
      conflict = true;
    },
  };
}
test('real login snapshot -> plan edit -> app reload -> check new prescribed dose', async () => {
  const { run, row, day, write } = setup(),
    date = '2026-12-19',
    now = new Date('2026-12-19T02:00:00Z');
  run(read('mcp-plan.js'));
  run(read('mcp-week.js'));
  const api = run('TrainingWeek'),
    library = run('library');
  const cloud = row();
  cloud.daily_logs_json[date] = run('ensureTodayDailyLogSnapshot()');
  const w = await api.week(cloud, library, now);
  assert.equal(w.days[5].editable, true);
  const args = {
    date,
    revision: w.revision,
    focus: '测试',
    items: ['平板支撑 3组 × 30秒', '俯卧撑 4组 × 10次'],
    preview: false,
  };
  const { updated } = api.change(cloud, w, args, now, library);
  Object.assign(cloud, updated);
  const put = (key, value) =>
    run('localStorage.setItem(' + JSON.stringify(key) + ',' + JSON.stringify(JSON.stringify(value)) + ')');
  put('gain-temp-daily-plan-overrides', updated.form_json.__tempDailyPlanOverrides);
  put('gain-daily-logs', updated.daily_logs_json);
  const fresh = run('ensureTodayDailyLogSnapshot()');
  assert.deepEqual(
    structuredClone(fresh.planProgressItems),
    structuredClone(updated.daily_logs_json[date].planProgressItems),
  );
  const current = await day(date);
  assert.equal(current.localDiffers, false);
  assert.equal(current.plan[1].parts[0].plannedGroups, 4);
  const done = await write({ operation: 'check', row: 'd5_i1' }, date);
  assert.equal(done.entries[0].sets.length, 4);
  assert.equal((await api.week(row(), library, now)).days[5].editable, false);
});
test('check, uncheck, restore and preserve identities', async () => {
  const { day, write, row } = setup();
  const input = { operation: 'check', row: 'd4_i0' };
  const a = await write(input);
  assert.equal(a.entries[0].sets.length, 2);
  assert.equal(a.entries[0].sets[0].reps, null);
  assert.equal((await day()).plan[0].checked, true);
  await write({ ...input, operation: 'uncheck' });
  assert.equal((await day()).entries.length, 0);
  const b = await write(input);
  assert.equal(a.entries[0].sets[0].setId, b.entries[0].sets[0].setId);
  assert.equal(row().form_json.other, 'keep');
});
test('each live write changes the sync revision and updates local and cloud weekly summaries together', async () => {
  const { write, row, run, day, call } = setup();
  const local = () => run("getAiWeeklySummaries()['2026-12-14']");
  const remote = () => row().form_json.__aiWeeklySummaries['2026-12-14'];
  const input = { operation: 'check', row: 'd4_i0' };
  await write(input);
  const version = row().form_json.__syncRevision;
  assert.ok(version);
  assert.equal(remote().completedItemCount, 1);
  assert.deepEqual(structuredClone(local()), remote());
  const { revision } = await day();
  row().form_json.__syncRevision = 'peer';
  await assert.rejects(call('record', { ...input, date: '2026-12-18', preview: false, revision }), /记录版本已变化/);
  await write({ ...input, operation: 'uncheck' });
  assert.notEqual(row().form_json.__syncRevision, 'peer');
  assert.equal(remote().completedItemCount, 0);
  assert.deepEqual(structuredClone(local()), remote());
});
test('live check never overwrites unsynced calendar fields or a local deletion', async () => {
  for (const edit of ["log.note='new'", "log.weight='60'", "log.bodyState.sleep='7'", "log.feedbackEvents=[{id:'f'}]", "markRemoved('day:2026-12-18')"]) {
    const { write, day, run, row } = setup();
    await write({ operation: 'check', row: 'd4_i0' });
    const version = row().form_json.__syncRevision;
    run("const logs=getDailyLogs(),log=logs['2026-12-18'];"+edit+";setDailyLogs(logs)");
    assert.equal((await day()).localDiffers, true, edit);
    await assert.rejects(write({ operation: 'check', row: 'd4_i1' }), /本机不一致/);
    assert.equal(row().form_json.__syncRevision, version);
  }
});
test('specific aliases and rest reminders never fabricate the wrong exercise', async () => {
  const { day, write, row } = setup();
  const info = await day();
  assert.equal(info.plan[4].parts[0].exerciseKey, 'opengym-1430');
  assert.equal(info.plan[5].parts[0].exerciseKey, 'pike-pushup');
  const r = await write({ operation: 'check', row: 'd4_i6' });
  assert.equal(r.entries.length, 0);
  assert.equal(r.plan[6].checked, true);
  const reminder = () => row().daily_logs_json['2026-12-18'].planProgressItems[6];
  assert.equal(reminder().status, 'completed');
  await write({ operation: 'check', row: 'd4_i0' });
  assert.equal((await day()).plan[6].checked, true);
  await write({ operation: 'uncheck', row: 'd4_i6' });
  assert.equal(reminder().completedAmount, 0);
  assert.equal((await day()).plan[0].checked, true);
});
test('quantities, corrections, deletion and stale revisions', async () => {
  const { write, day } = setup(),
    revision = (await day()).revision;
  const a = await write({
    operation: 'replace',
    row: 'd4_i0',
    sets: [
      { reps: 10, kg: 5 },
      { reps: 10, kg: 6 },
    ],
  });
  assert.equal(a.plan[0].checked, true);
  const setId = a.entries[0].sets[1].setId;
  await assert.rejects(write({ operation: 'remove', setId, revision }), /版本/);
  const b = await write({ operation: 'correct', setId, sets: [{ reps: 7 }] });
  assert.equal(b.entries[0].sets[1].kg, 6);
  assert.equal(b.entries[0].sets[1].reps, 7);
  assert.equal(b.entries[0].state, 'needs_confirmation');
  assert.equal(b.plan[0].checked, false);
  const d = await write({ operation: 'remove', setId });
  assert.equal(d.entries[0].sets.length, 1);
});
test('removing one accepted set keeps the other actual quantities and never refills the removed weight', async () => {
  const { write, row, run } = setup();
  const a = await write({
    operation: 'replace',
    row: 'd4_i0',
    sets: [{ reps: 10, kg: 5 }, { reps: 10, kg: 6 }],
  });
  // A prior quick entry on the website explicitly recorded fewer reps in the first set.
  const entry = row().daily_logs_json['2026-12-18'].exerciseEntries[0];
  entry.sets[0].reps = 8;
  row().form_json.__dailyLogs['2026-12-18'].exerciseEntries[0].sets[0].reps = 8;
  run('localStorage.setItem(DAILY_LOGS_KEY,' + JSON.stringify(JSON.stringify(row().daily_logs_json)) + ')');
  const setId = a.entries[0].sets[1].setId;
  const partial = await write({ operation: 'remove', setId });
  assert.equal(partial.entries[0].state, 'accepted');
  assert.equal(partial.plan[0].checked, false);
  const done = await write({ operation: 'check', row: 'd4_i0' });
  assert.equal(done.plan[0].checked, true);
  const [kept, next] = done.entries[0].sets;
  assert.equal(kept.setId, a.entries[0].sets[0].setId);
  assert.equal(kept.kg, 5);
  assert.equal(kept.reps, 8);
  assert.notEqual(next.setId, setId);
  assert.equal(next.kg, null);
});
test('compound completion requires all parts and duration is in seconds', async () => {
  const { write } = setup();
  const a = await write({ operation: 'replace', row: 'd4_i3', part: 0, sets: [{}, {}] });
  assert.ok(!a.plan[3].checked);
  const b = await write({ operation: 'replace', row: 'd4_i3', part: 1, sets: [{}, {}, {}] });
  assert.equal(b.plan[3].checked, true);
  const d = await write({ operation: 'replace', row: 'd4_i2', sets: [{ seconds: 30 }] });
  assert.equal(d.entries.at(-1).sets[0].seconds, 30);
});
test('extra on a historical date, no borrowed plan and no duplicate', async () => {
  const { day, write } = setup(),
    date = '2026-12-05',
    info = await day(date, '俯卧撑');
  assert.equal(info.plan.length, 0);
  const extra = { operation: 'extra', exerciseKey: info.matches[0].exerciseKey, sets: [{ reps: 10 }] };
  await write(extra, date);
  await assert.rejects(write(extra, date), /相同/);
  assert.equal((await day(date)).entries.length, 1);
  assert.ok(!(await day()).plan.some((x) => x.checked));
  await assert.rejects(day('2026-12-20'), /过去日期/);
});
test('preview and cloud race do not commit local state', async () => {
  const { write, day, race, row } = setup(),
    action = { operation: 'check', row: 'd4_i0' };
  await write({ ...action, preview: true });
  assert.equal((await day()).entries.length, 0);
  race();
  await assert.rejects(write(action), /冲突/);
  assert.equal((await day()).localDiffers, false);
  assert.deepEqual(row().daily_logs_json, {});
});
test('named timed extra and unilateral details', async () => {
  const { write } = setup();
  const a = await write({ operation: 'extra', exerciseName: '握力球计时练习', sets: [{ seconds: 120 }] });
  assert.equal(a.entries[0].sets[0].seconds, 120);
  const b = await write({
    operation: 'extra',
    exerciseName: '握力球分侧练习',
    sets: [{ left: 10, right: 11 }],
  });
  assert.equal(b.entries[1].sets[0].reps, 21);
});
test('health requires this control tab and account, sharing only this week’s weight and sleep', async () => {
  const { run, call, row } = setup();
  const before = structuredClone(row());
  run('window.self=window.top=window; location={search:"?mcp=1"}; document.addEventListener=()=>{};' +
      'document.getElementById("healthDay").replaceChildren=()=>{}; setTimeout=()=>1;' +
      'setSettingsToggle=setCollapsibleCardState=()=>{};');
  run(read('apple-health.js'));
  const health = run('window.AppleHealth');
  const toggle = run('document.getElementById("healthMcp")');
  const records = [
    { day: '2026-12-13', metrics: { weight_kg: 75, sleep_min: 150 } },
    { day: '2026-12-14', metrics: { weight_kg: 70, sleep_min: 480, bedtime_min: 1395, steps: 12000 } },
    { day: '2026-12-19', metrics: { sleep_min: 420, bedtime_min: 1520, rest_bpm: 57 } },
    { day: '2026-12-20', metrics: { weight_kg: 72, sleep_min: 390 } },
  ];
  let owner = 'demo', reads = 0;
  const client = {
    auth: { getSession: async () => ({ data: { session: { user: { id: owner } } } }) },
    rpc: async (name, { op }) => {
      assert.equal(name, 'health_pair');
      assert.equal(op, 'status');
      return { data: { paired: true } };
    },
    from(name) {
      reads++;
      assert.equal(name, 'health_daily');
      return {
        select() { return this; },
        eq(key, value) { assert.equal(key, 'user_id'); assert.equal(value, owner); return this; },
        gte() { return this; },
        order() { return this; },
        limit() { return { data: records }; },
      };
    },
  };
  run('(client)=>{getSupabaseClient=async()=>client}')(client);
  health.authChanged(owner);
  await assert.rejects(call('health', {}), /授权/);
  assert.equal(reads, 0);
  toggle.onclick();
  assert.equal(health.canShareWithCoach(), false);
  const result = await call('health', {});
  assert.deepEqual(structuredClone(result), {
    from: '2026-12-14', to: '2026-12-19', weights: [{ date: '2026-12-14', kg: 70 }],
    sleepDays: 2, avgSleep: '7小时30分', latestSleep: '01:20',
  });
  toggle.onclick();
  await assert.rejects(call('health', {}), /授权/);
  toggle.onclick();
  owner = 'another-user';
  await assert.rejects(call('health', {}), /登录/);
  await assert.rejects(call('health', {}), /授权/);
  assert.deepEqual(row(), before);
});
test('control native timer without writing cloud data', async () => {
  const { call, row } = setup(),
    cmd = (operation, seconds) => call('timer', { operation, seconds });
  assert.equal((await cmd('set', 90)).display, '01:30');
  assert.ok((await cmd('start')).running);
  assert.equal((await cmd('adjust', 10)).display, '01:40');
  assert.equal((await cmd('pause')).running, false);
  assert.equal((await cmd('adjust', -10)).display, '01:30');
  assert.ok((await cmd('resume')).running);
  assert.ok(!(await cmd('reset')).running);
  await assert.rejects(cmd('start', 6000));
  assert.deepEqual(row().daily_logs_json, {});
});
test('countdown ends and dismiss stops alarm without resetting another timer', async () => {
  const { call, run } = setup();
  run('ensureAlarmPlayback=()=>{};');
  const cmd = (operation, seconds) => call('timer', { operation, seconds });
  await cmd('start', 3);
  run('timerEndAt=Date.now()-1;tickTimer()');
  assert.equal((await cmd('status')).alarm, true);
  assert.equal((await cmd('dismiss')).alarm, false);
  await cmd('start', 30);
  assert.equal((await cmd('dismiss')).running, true);
});
test('upgrade v68 to current release and load the offline shell and all runtime assets', async () => {
  const base = 'https://example.test/-/',
    url = (x) => new URL(x, base).href;
  const old = 'gain-tracker-pwa-v68-mcp-alias';
  const stores = new Map([[old, new Map([[url('index.html'), 'old page']])]]);
  const handlers = {};
  const self = {
    location: new URL('sw.js', base),
    addEventListener: (name, fn) => (handlers[name] = fn),
    skipWaiting() {},
    clients: { claim() {} },
  };
  const caches = {
    keys: async () => [...stores.keys()],
    delete: async (name) => stores.delete(name),
    match: async (req) => {
      const k = url(req.url || req);
      for (const m of stores.values()) if (m.has(k)) return new Response(m.get(k));
    },
    open: async (name) => {
      if (!stores.has(name)) stores.set(name, new Map());
      const m = stores.get(name);
      return {
        keys: async () => [...m.keys()].map((url) => ({ url })),
        match: async (req) => (m.has(req.url) ? new Response(m.get(req.url)) : undefined),
        put: async (req, res) => m.set(url(req.url || req), await res.text()),
        addAll: async (files) => {
          for (const file of files) m.set(url(file), read(file.split('?')[0]));
        },
      };
    },
  };
  vm.runInNewContext(read('sw.js'), {
    self,
    URL,
    Response,
    caches,
    fetch: async () => {
      throw Error('offline');
    },
  });
  for (const name of ['install', 'activate']) {
    let done;
    handlers[name]({ waitUntil: (p) => (done = p) });
    await done;
  }
  assert.ok(!stores.has(old));
  async function serve(f, mode) {
    let done;
    handlers.fetch({ request: { url: url(f), method: 'GET', mode }, respondWith: (p) => (done = p) });
    return (await done).text();
  }
  const shell = await serve('./?mcp=1', 'navigate');
  assert.equal(shell, read('index.html'));
  const files = JSON.parse(
    shell.match(/<script id="trainingRuntimeAssets" type="application\/json">([\s\S]*?)<\/script>/)[1],
  );
  for (const f of [...files.styles, ...files.scripts])
    assert.equal(await serve(f, 'cors'), read(f.split('?')[0]));
});
