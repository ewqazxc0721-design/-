process.env.TZ = 'Asia/Shanghai';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const project = new URL('../../', import.meta.url);
export const read = (p) => readFileSync(new URL(p, project), 'utf8');
const fixture = new URL('.agents/tests/training-capture.test.js', project);
export function setup({ items, different = false, planner = false } = {}) {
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
      focus: different ? '训练 ' + (i + 1) : '测试',
      items: items || [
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
  Object.defineProperty(c.localStorage,'length',{get:()=>Object.keys(c.localStorage._store).length});
  c.localStorage.key = i => Object.keys(c.localStorage._store)[i] ?? null;
  c.window.crypto = crypto;
  c.document.addEventListener ??= () => {};
  c.window.addEventListener ??= () => {};
  const run = (code) => vm.runInContext(code, c);
  run(read('training-core.js'));
  c.window.TrainingCore = c.TrainingCore;
  run(boot);
  run("cloudAccount='demo'");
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
      'window.TrainingLiveAdapter={planGroupContext,prepareEntry,workout:workout.controls,editing:()=>false};})();',
  );
  run(read('mcp-workout.js'));
  run(read('mcp-live.js'));
  if (planner) {
    run(read('coach-planner.js'));
    run(read('coach-planner-ui.js'));
    run(`window.TrainingEnhancements={personalStock:getPersonalEquipment};
      window.CoachRuntime={state:()=>({days:getPlanDays(),checks:getPlanChecks(),logs:getDailyLogs(),session:getTrainingSession()})};
      window.CoachPanel={planner:window.createCoachPlanner({
        view:{addEventListener(){}},
        weekState:state=>{
          const range=getCurrentWeekRange();
          return {range,slots:state.days.map((day,index)=>({day,index,
            locked:window.CoachPlanner.hasTraining(state.logs[range.dates[index]],window.TrainingCore.activeSets)}))};
        }
      })}`);
  }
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
    io,
    row: () => row,
    race: () => {
      conflict = true;
    },
  };
}
