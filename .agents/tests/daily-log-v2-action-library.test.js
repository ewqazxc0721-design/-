const { readAppBeforeDom } = require("./webapp-sources");
const assert = require("node:assert/strict");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const ROOT = path.resolve(__dirname, "..", "..");

function createElement(id, value = "") {
  return {
    id,
    value,
    textContent: "",
    innerHTML: "",
    style: {},
    dataset: {},
    classList: {
      add() {},
      remove() {},
      toggle() {},
      contains() { return false; }
    },
    addEventListener() {},
    removeEventListener() {},
    querySelector() { return null; },
    querySelectorAll() { return []; },
    appendChild() {},
    closest() { return null; },
    focus() {},
    setAttribute() {},
    getAttribute() { return ""; }
  };
}

function createLocalStorage(initial = {}) {
  const store = { ...initial };
  return {
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null;
    },
    setItem(key, value) {
      store[key] = String(value);
    },
    removeItem(key) {
      delete store[key];
    },
    clear() {
      Object.keys(store).forEach((key) => delete store[key]);
    },
    _store: store
  };
}

function loadApp({ localStorageValues = {}, now = new Date(2026, 4, 11, 12, 0, 0) } = {}) {
  const elements = new Map();
  const document = {
    body: createElement("body"),
    documentElement: { dataset: {}, style: {}, classList: { add() {}, remove() {}, toggle() {} } },
    getElementById(id) {
      if(!elements.has(id)) elements.set(id, createElement(id));
      return elements.get(id);
    },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    createElement(tag) { return createElement(tag); }
  };
  const localStorage = createLocalStorage(localStorageValues);
  const window = {
    document,
    localStorage,
    navigator: { standalone: false },
    crypto: { randomUUID: () => "daily-log-v2-test-id" },
    addEventListener() {},
    removeEventListener() {},
    AudioContext: undefined,
    webkitAudioContext: undefined,
    matchMedia() { return { matches: false, addEventListener() {}, removeEventListener() {} }; },
    supabase: {
      createClient() {
        return {
          auth: {
            onAuthStateChange() {},
            getUser: async () => ({ data: { user: null }, error: null }),
            getSession: async () => ({ data: { session: null } }),
            signInWithOAuth: async () => ({ error: null }),
            signOut: async () => ({ error: null })
          },
          from() {
            return {
              select() { return this; },
              insert() { return this; },
              update() { return this; },
              upsert() { return this; },
              eq() { return this; },
              limit() { return this; },
              single: async () => ({ data: null, error: null })
            };
          }
        };
      }
    }
  };

  const context = vm.createContext({
    console,
    document,
    window,
    navigator: window.navigator,
    crypto: window.crypto,
    localStorage,
    alert() {},
    confirm() { return true; },
    requestAnimationFrame(callback) { return callback(); },
    cancelAnimationFrame() {},
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    fetch: async () => ({ ok: false, json: async () => ({ actions: [] }) }),
    Date
  });

  vm.runInContext(readAppBeforeDom(), context, { filename: "training-app.js" });
  vm.runInContext(`
    globalThis.__testApi = {
      ensureDailyLogSnapshot,
      getDailyLogs,
      getExerciseLibrary,
      getExerciseLibraryMediaKeys,
      readExerciseLibraryAction,
      renderExerciseLibrary,
      openExerciseLibraryGuideModal,
      getPlanGuideModalState: () => ({
        display: document.getElementById("planGuideModal").style.display,
        html: document.getElementById("planGuideModalContent").innerHTML,
        detailHtml: document.getElementById("exerciseLibraryDetail").innerHTML
      }),
      createExerciseTemplateDraft,
      confirmExerciseTemplateDraft,
      getExerciseTemplateDrafts,
      handleCharacterTrainingCapture,
      undoTrainingCaptureRecord,
      collectDailyFacts,
      renderCalendarDetailForDate: (dateKey) => {
        selectedCalendarDate = dateKey;
        renderCalendarDetail();
        return document.getElementById("calendarDetail").innerHTML;
      },
      formatDateKey
    };
  `, context);
  vm.runInContext(`Date.now = () => ${now.getTime()};`, context);
  return { api: context.__testApi, localStorage, document, context };
}

test("returning to the library retains the existing buttons until the filtered rows change", () => {
  const { api, context, document } = loadApp();
  document.getElementById("library").classList.contains = name => name === "active";
  const list = document.getElementById("exerciseLibraryList");
  let writes = 0, html;
  Object.defineProperty(list, "innerHTML", { set(value){ writes++; html = value; } });
  api.renderExerciseLibrary();
  api.renderExerciseLibrary();
  assert.equal(writes, 1);
  assert.match(html, /data-exercise-key/);
  vm.runInContext('exerciseLibraryQuery="__no_result__";renderExerciseLibrary()', context);
  assert.match(html, /没有找到/);
  vm.runInContext('exerciseLibraryQuery="";renderExerciseLibrary()', context);
  assert.equal(writes, 3);
  assert.match(html, /data-exercise-key/);
});

test("library revisits skip catalogue copies until search, filters, status or data change", () => {
  const { context, document, api } = loadApp();
  document.getElementById("library").classList.contains = key => key === "active";
  const list = document.getElementById("exerciseLibraryList");
  const status = document.getElementById("exerciseLibraryStatus");
  const run = source => vm.runInContext(source, context);
  run(`
    let copies = 0, filter = 0;
    const readCatalogue = getExerciseLibrary;
    getExerciseLibrary = options => { copies++; return readCatalogue(options); };
    window.TrainingEnhancements = {
      libraryFilterVersion: () => filter,
      filterLibrary: rows => filter ? rows.slice(0,1) : rows
    };
    renderExerciseLibrary();
  `);
  const initial = run("copies");
  for(let i = 0; i < 8; i++) api.renderExerciseLibrary();
  assert.equal(run("copies"), initial);
  run("filter++; renderExerciseLibrary()");
  assert.equal(list.innerHTML.match(/data-exercise-key/g).length, 1);
  run('exerciseLibraryQuery = "__missing__"; renderExerciseLibrary()');
  assert.match(list.innerHTML, /没有找到/);
  run('filter = 0; exerciseLibraryQuery = ""; renderExerciseLibrary()');
  assert.ok(list.innerHTML.match(/data-exercise-key/g).length > 10);
  status.textContent = "正在刷新动作库...";
  api.renderExerciseLibrary();
  assert.equal(status.textContent, "");
  run("getExerciseLibrary({refresh:true})");
  const refreshed = run("copies");
  api.renderExerciseLibrary();
  assert.ok(run("copies") > refreshed);
  run("delete window.TrainingEnhancements.libraryFilterVersion; filter = 1; renderExerciseLibrary()");
  assert.equal(list.innerHTML.match(/data-exercise-key/g).length, 1);
  run("filter = 0; renderExerciseLibrary()");
  assert.ok(list.innerHTML.match(/data-exercise-key/g).length > 10);
});

test("library preparation spreads layout across frames without warming media or touching replacement results", () => {
  const { context, document, api } = loadApp();
  const list = document.getElementById("exerciseLibraryList");
  const panel = document.getElementById("library");
  const attrs = new Set();
  panel.setAttribute = key => attrs.add(key);
  panel.removeAttribute = key => attrs.delete(key);
  const frames = [];
  let media = 0, revealed = 0;
  context.requestAnimationFrame = fn => frames.push(fn);
  context.window.ExerciseMedia = { prepare(){ media++; } };
  Object.defineProperty(list, "children", { get(){
    return (list.innerHTML.match(/data-exercise-key/g)||[]).map(() => ({
      removeAttribute(){ revealed++; }
    }));
  } });
  vm.runInContext("prepareLibraryRows()", context);
  assert.ok(attrs.has("inert") && attrs.has("data-preparing"));
  assert.equal(media, 0);
  const count = list.children.length;
  assert.ok(count > 32 && frames.length === 1);
  frames.shift()();
  assert.ok(revealed > 0 && revealed < count && frames.length === 1);
  const before = revealed;
  panel.classList.contains = key => key === "active";
  vm.runInContext('exerciseLibraryQuery = "__missing__"', context);
  api.renderExerciseLibrary();
  assert.equal(media, 1);
  while(frames.length) frames.shift()();
  assert.equal(revealed, before);
  assert.ok(!attrs.has("data-preparing"));
  assert.match(list.innerHTML, /没有找到/);
});

test("history revisits reuse month cells but reflect changes to the log, day and active catalogue", () => {
  const { context, document } = loadApp();
  const grid = document.getElementById("calendarGrid");
  let writes = 0, html;
  Object.defineProperty(grid, "innerHTML", { set(value){ writes++; html = value; } });
  const run = script => vm.runInContext(script, context);
  run('calendarCursor=new Date(2026,4,1);renderHistory();renderHistory()');
  assert.equal(document.getElementById("calendarDetail").innerHTML, "", "closed detail is not built");
  assert.equal(writes, 1);
  run('trainingRecords.storage.setItem(DAILY_LOGS_KEY,JSON.stringify({"2026-05-12":{completedCount:2,totalItems:4}}));renderHistory()');
  assert.match(html, /<div class="calendar-day-sub">完成 2\/<wbr>4<\/div>/);
  assert.match(html.replaceAll("<wbr>", ""), /完成 2\/4/);
  run('selectedCalendarDate="2026-05-13";renderHistory();renderHistory()');
  assert.match(html, /aria-pressed="true" aria-label="2026-05-13"/);
  assert.equal(writes, 3);
  run('getExerciseLibrary({refresh:true});renderHistory()');
  assert.equal(writes, 4);
  run('calendarCursor=new Date(2026,5,1);renderHistory()');
  assert.match(html, /2026-06-01/);
  run('document.getElementById("calendarDayModal").open=true;renderHistory()');
  assert.ok(document.getElementById("calendarDetail").innerHTML);
});

test("the weekly list is reused, invalidated by edits to the same id and cleared on deletion", () => {
  const { context, document, localStorage } = loadApp();
  const box = document.getElementById("historyList"), added = [];
  box.appendChild = card => added.push(card.innerHTML);
  const show = list => {
    localStorage.setItem("gain-tracker-history", JSON.stringify(list));
    vm.runInContext("renderHistory();renderHistory()", context);
  };
  show([{id:12,weekLabel:"saved"}]);
  assert.equal(added.length, 1);
  show([{id:12,weekLabel:"edited"}]);
  assert.equal(added.length, 2);
  assert.match(added[1], /edited/);
  show([]);
  assert.match(box.textContent, /暂无周记录/);
  show([{id:12,weekLabel:"edited"}]);
  assert.equal(added.length, 3);
});

test("DailyLog v2 snapshots separate training days from note-only recovery days", () => {
  const { api } = loadApp();

  const monday = api.ensureDailyLogSnapshot("2026-05-11");
  assert.equal(monday.dayType, "note_only");
  assert.deepEqual(Array.from(monday.planProgressItems, p=>p.exerciseKey), ["walk","general-stretch"]);

  const tuesday = api.ensureDailyLogSnapshot("2026-05-12");
  assert.equal(tuesday.schemaVersion, 2);
  assert.equal(tuesday.dayType, "training");
  assert.ok(tuesday.planProgressItems.length > 0);
  assert.equal(tuesday.planProgressItems[0].completedAmount, 0);
  assert.ok(tuesday.planProgressItems[0].exerciseKey);

  const saturday = api.ensureDailyLogSnapshot("2026-05-16");
  const sunday = api.ensureDailyLogSnapshot("2026-05-17");
  assert.equal(sunday.planProgressItems.length,8);
  assert.deepEqual(Array.from(sunday.planProgressItems, p=>p.targetAmount),[25,3,3,3,3,2,2,2]);
  assert.deepEqual([2,4,7].map(i=>sunday.planProgressItems[i].plannedRepsText),["每侧15次","每侧10-12次","每侧10次"]);
  assert.equal(saturday.schemaVersion, 2);
  assert.equal(saturday.dayType, "note_only");
  assert.equal(Array.isArray(saturday.planProgressItems), true);
  assert.ok(saturday.planProgressItems.some(p=>p.snapshotItemText.includes("腹式呼吸") && p.targetAmount===2));
  assert.ok(saturday.planProgressItems.some((item) => item.snapshotItemText.includes("散步")));
  assert.ok(saturday.planProgressItems.some((item) => item.snapshotItemText.includes("拉伸")));
  assert.equal(saturday.planProgressItems.some((item) => /体重|睡眠|多吃|多睡/.test(item.snapshotItemText)), false);
});

test("recovery-day capture updates visible plan progress and surplus extras", () => {
  const { api } = loadApp({ now: new Date(2026, 4, 16, 12, 0, 0) });
  const dateKey = "2026-05-16";
  const before = api.ensureDailyLogSnapshot(dateKey, { persist: true });
  assert.equal(before.dayType, "note_only");

  const result = api.handleCharacterTrainingCapture("\u4eca\u5929\u6563\u6b6530\u5206\u949f\uff0c\u62c9\u4f3815\u5206\u949f", {
    now: new Date(2026, 4, 16, 12, 0, 0),
    sourceType: "character_chat",
    createCard: false
  });

  assert.equal(result.status, "recorded");
  const log = api.getDailyLogs()[dateKey];
  const walking = log.planProgressItems.find((item) => item.snapshotItemText.includes("\u6563\u6b65"));
  const stretching = log.planProgressItems.find((item) => item.snapshotItemText.includes("\u62c9\u4f38"));
  assert.equal(walking.completedAmount, 25);
  assert.equal(walking.status, "completed");
  assert.equal(stretching.completedAmount, 8);
  assert.equal(stretching.status, "completed");
  assert.ok((log.extraTrainingEvents || []).some((event) => event.snapshotDisplayName === "\u6563\u6b65" && Number(event.amount) === 5));
  assert.ok((log.extraTrainingEvents || []).some((event) => event.snapshotDisplayName === "\u62c9\u4f38" && Number(event.amount) === 7));

  const html = api.renderCalendarDetailForDate(dateKey);
  assert.match(html, /\u5f53\u5929\u8ba1\u5212\u8fdb\u5ea6/);
  assert.match(html, /\u6563\u6b65/);
  assert.match(html, /\u62c9\u4f38/);
  assert.doesNotMatch(html, /\u5df2\u5b8c\u6210\s*0\/25\u5206\u949f/);
  assert.doesNotMatch(html, /\u5df2\u5b8c\u6210\s*0\/8\u5206\u949f/);
  assert.match(log.aiDailySummary.text, /\u8ba1\u5212\u8fdb\u5ea6/);
  assert.match(log.aiDailySummary.text, /\u989d\u5916\u8bad\u7ec3/);
});

test("exercise library can read every mapped media action through a stable exercise key", () => {
  const { api } = loadApp();
  const library = api.getExerciseLibrary();
  const mediaKeys = api.getExerciseLibraryMediaKeys();

  assert.ok(library.length > 20);
  assert.ok(mediaKeys.length > 25);
  for(const name of mediaKeys){
    const action = api.readExerciseLibraryAction(name);
    assert.ok(action, `missing library action for ${name}`);
    assert.ok(action.exerciseKey);
    assert.ok(action.displayName);
    assert.ok(action.media && action.media.path);
  }

  assert.notEqual(api.readExerciseLibraryAction("单臂哑铃划船").exerciseKey, api.readExerciseLibraryAction("俯身双哑铃划船").exerciseKey);
  assert.notEqual(api.readExerciseLibraryAction("单臂哑铃划船").exerciseKey, api.readExerciseLibraryAction("弹力绳划船").exerciseKey);
  assert.equal(api.readExerciseLibraryAction("坐姿拉背"), null);
});

test("opening another exercise starts at the top of the shared guide", () => {
  const { api, document } = loadApp();
  const panel = { scrollTop: 0 };
  document.getElementById("planGuideModalContent").parentElement = panel;
  assert.equal(api.openExerciseLibraryGuideModal("db-calf-raise").status, "opened");
  panel.scrollTop = 325;
  document.getElementById("planGuideModalContent").scrollTop = 325;
  assert.equal(api.openExerciseLibraryGuideModal("俯卧撑").status, "opened");
  assert.equal(document.getElementById("planGuideModalContent").scrollTop, 0);
  assert.equal(panel.scrollTop, 0);
});

test("exercise library actions open the shared guide modal card instead of rendering inline media", () => {
  const { api } = loadApp();

  api.renderExerciseLibrary();
  assert.doesNotMatch(api.getPlanGuideModalState().detailHtml, /<img\b/i);

  const result = api.openExerciseLibraryGuideModal("db-calf-raise");
  const state = api.getPlanGuideModalState();

  assert.equal(result.status, "opened");
  assert.equal(state.display, "flex");
  assert.match(state.html, /训练动作库/);
  assert.match(state.html, /哑铃提踵/);
  assert.match(state.html, /class="guide-result"/);
  assert.match(state.html, /ai_db_calf_raise_20261219\.gif/);
});

test("training capture updates plan progress first and writes extra events only after target is met", () => {
  const { api } = loadApp({ localStorageValues:{ "gain-plan-template": require("./webapp-sources").historicalPlan }, now: new Date(2026, 4, 11, 12, 0, 0) });
  api.ensureDailyLogSnapshot("2026-05-11");

  api.handleCharacterTrainingCapture("今天侧平举一组", { now: new Date(2026, 4, 11, 12, 0, 0) });
  let log = api.getDailyLogs()["2026-05-11"];
  let sideRaise = log.planProgressItems.find((item) => item.snapshotDisplayName === "侧平举");
  assert.equal(sideRaise.completedAmount, 1);
  assert.equal(sideRaise.targetAmount, 4);
  assert.equal(log.extraTrainingEvents.length, 0);

  api.handleCharacterTrainingCapture("侧平举三组", { now: new Date(2026, 4, 11, 12, 5, 0) });
  api.handleCharacterTrainingCapture("又加练一组侧平举", { now: new Date(2026, 4, 11, 12, 10, 0) });

  log = api.getDailyLogs()["2026-05-11"];
  sideRaise = log.planProgressItems.find((item) => item.snapshotDisplayName === "侧平举");
  assert.equal(sideRaise.completedAmount, 4);
  assert.equal(sideRaise.status, "completed");
  assert.equal(log.extraTrainingEvents.length, 1);
  assert.equal(log.extraTrainingEvents[0].amount, 1);
});

test("daily facts are collected by category instead of reading only legacy AI capture records", () => {
  const { api } = loadApp({ localStorageValues:{ "gain-plan-template": require("./webapp-sources").historicalPlan }, now: new Date(2026, 4, 11, 12, 0, 0) });
  api.ensureDailyLogSnapshot("2026-05-11");
  api.handleCharacterTrainingCapture("今天侧平举一组", { now: new Date(2026, 4, 11, 12, 0, 0) });
  api.handleCharacterTrainingCapture("肩膀有点不舒服", { now: new Date(2026, 4, 11, 12, 2, 0) });

  const facts = api.collectDailyFacts("2026-05-11");
  assert.ok(facts.planProgress.some((item) => item.displayName === "侧平举" && item.completedAmount === 1));
  assert.ok(facts.safetyFeedback.length >= 1);
  assert.equal(facts.safetyFeedback[0].countsTowardTraining, false);
});

test("daily facts and calendar detail include record protocol writes", () => {
  const { api } = loadApp({
    localStorageValues: {
      "gain-daily-logs": JSON.stringify({
        "2026-05-16": {
          date: "2026-05-16",
          dayType: "training",
          records: [{
            recordId: "protocol-plank-1",
            type: "extra_training",
            targetDateIso: "2026-05-16",
            exerciseName: "平板支撑",
            amount: 2,
            unit: "set",
            sets: 2,
            duration: 60,
            durationUnit: "second",
            evidenceText: "这周六的平板支撑，每组的时间是60秒"
          }]
        }
      })
    }
  });

  const facts = api.collectDailyFacts("2026-05-16");
  const plank = facts.extraTraining.find((item) => item.source === "record_protocol");
  assert.equal(plank.displayName, "平板支撑");
  assert.equal(plank.amount, 2);
  assert.equal(plank.unit, "组");
  assert.equal(plank.duration, 60);
  assert.equal(plank.durationUnit, "秒");

  const html = api.renderCalendarDetailForDate("2026-05-16");
  assert.match(html, /平板支撑/);
  assert.match(html, /60秒/);
  assert.match(html, /AI 协议记录/);
});

test("training calendar detail shows completed and unfinished amounts for every planned action", () => {
  const { api } = loadApp({ localStorageValues:{ "gain-plan-template": require("./webapp-sources").historicalPlan }, now: new Date(2026, 4, 14, 12, 0, 0) });
  api.ensureDailyLogSnapshot("2026-05-14");

  api.handleCharacterTrainingCapture("今天侧平举一组", { now: new Date(2026, 4, 14, 12, 0, 0) });

  const html = api.renderCalendarDetailForDate("2026-05-14");
  assert.match(html, /当天计划进度/);
  assert.match(html, /侧平举/);
  assert.match(html, /已完成 1\/4组/);
  assert.match(html, /未完成 3组/);
  assert.match(html, /反向卷腹/);
  assert.match(html, /已完成 0\/3组/);
  assert.match(html, /未完成 3组/);
});

test("short training reference only binds while the active v2 snapshot reference is valid", () => {
  const { api } = loadApp({ localStorageValues:{ "gain-plan-template": require("./webapp-sources").historicalPlan }, now: new Date(2026, 4, 11, 12, 0, 0) });
  api.ensureDailyLogSnapshot("2026-05-11");

  api.handleCharacterTrainingCapture("今天侧平举一组", { now: new Date(2026, 4, 11, 12, 0, 0) });
  api.handleCharacterTrainingCapture("又一组", { now: new Date(2026, 4, 11, 12, 1, 0) });

  const log = api.getDailyLogs()["2026-05-11"];
  const sideRaise = log.planProgressItems.find((item) => item.snapshotDisplayName === "侧平举");
  assert.equal(sideRaise.completedAmount, 2);
  assert.equal(log.extraTrainingEvents.length, 0);
});

test("undo rolls back structured plan progress and revokes linked extra events", () => {
  const { api } = loadApp({ localStorageValues:{ "gain-plan-template": require("./webapp-sources").historicalPlan }, now: new Date(2026, 4, 11, 12, 0, 0) });
  api.ensureDailyLogSnapshot("2026-05-11");

  const first = api.handleCharacterTrainingCapture("今天侧平举一组", { now: new Date(2026, 4, 11, 12, 0, 0) });
  api.undoTrainingCaptureRecord(first.recordId);
  let log = api.getDailyLogs()["2026-05-11"];
  let sideRaise = log.planProgressItems.find((item) => item.snapshotDisplayName === "侧平举");
  assert.equal(sideRaise.completedAmount, 0);

  api.handleCharacterTrainingCapture("侧平举四组", { now: new Date(2026, 4, 11, 12, 5, 0) });
  const extra = api.handleCharacterTrainingCapture("又加练一组侧平举", { now: new Date(2026, 4, 11, 12, 10, 0) });
  api.undoTrainingCaptureRecord(extra.recordId);
  log = api.getDailyLogs()["2026-05-11"];
  sideRaise = log.planProgressItems.find((item) => item.snapshotDisplayName === "侧平举");
  assert.equal(sideRaise.completedAmount, 4);
  assert.equal(log.extraTrainingEvents.filter((event) => !event.revoked).length, 0);
});

test("past cross-day training without an existing snapshot does not create structured progress", () => {
  const { api } = loadApp({ now: new Date(2026, 4, 14, 12, 0, 0) });

  const result = api.handleCharacterTrainingCapture("上周二引体向上三组", { now: new Date(2026, 4, 14, 12, 0, 0) });
  const log = api.getDailyLogs()["2026-05-05"];

  assert.equal(result.status, "not_recorded");
  assert.equal(log?.dayType, "note_only");
  assert.equal((log?.planProgressItems || []).some((item) => Number(item.completedAmount || 0) > 0), false);
  assert.equal((log?.extraTrainingEvents || []).length, 0);
});

test("ambiguous weekday body metrics resolve to the nearest past date", () => {
  const { api } = loadApp({ now: new Date(2026, 4, 11, 12, 0, 0) });

  api.handleCharacterTrainingCapture("周三体重 70kg，睡了 7 小时", { now: new Date(2026, 4, 11, 12, 0, 0) });
  const logs = api.getDailyLogs();

  assert.ok(logs["2026-05-06"], "Monday mentioning 周三 should target the previous Wednesday");
  assert.equal(logs["2026-05-06"].bodyState.weight, "70");
  assert.equal(logs["2026-05-06"].bodyState.sleep, "7小时");
  assert.equal(logs["2026-05-13"], undefined);
});

test("unknown exercise templates stay drafts until safety cautions and user confirmation exist", () => {
  const { api } = loadApp();

  const draftResult = api.createExerciseTemplateDraft("熊爬肩推", { sourceText: "熊爬肩推三组" });
  assert.equal(draftResult.status, "draft");
  assert.equal(api.confirmExerciseTemplateDraft(draftResult.draft.id).status, "needs_review");
  assert.equal(api.readExerciseLibraryAction("熊爬肩推"), null);

  const reviewed = api.createExerciseTemplateDraft("熊爬肩推", {
    sourceText: "熊爬肩推三组",
    cautions: ["肩部不适时停止", "动作放慢，避免塌腰"]
  });
  const confirmed = api.confirmExerciseTemplateDraft(reviewed.draft.id);
  assert.equal(confirmed.status, "confirmed");
  assert.equal(api.readExerciseLibraryAction("熊爬肩推").exerciseKey, confirmed.action.exerciseKey);
});
