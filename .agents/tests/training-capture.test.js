const { cloudTable } = require("./cloud-fixture");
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
    className: "",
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

function createLocalStorage(initial = {}, options = {}) {
  const store = { ...initial };
  const throwOnSetKeys = new Set(options.throwOnSetKeys || []);
  return {
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null;
    },
    setItem(key, value) {
      if(throwOnSetKeys.has(String(key))){
        const err = new Error(`simulated storage failure for ${key}`);
        err.name = "QuotaExceededError";
        throw err;
      }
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

function createFixedDateClass(now) {
  const NativeDate = Date;
  const fixedMs = new NativeDate(now).getTime();
  return class FixedDate extends NativeDate {
    constructor(...args) {
      super(...(args.length ? args : [fixedMs]));
    }
    static now() {
      return fixedMs;
    }
    static parse(value) {
      return NativeDate.parse(value);
    }
    static UTC(...args) {
      return NativeDate.UTC(...args);
    }
  };
}

function makeSevenDayPlan(items) {
  const names = ["\u5468\u4e00", "\u5468\u4e8c", "\u5468\u4e09", "\u5468\u56db", "\u5468\u4e94", "\u5468\u516d", "\u5468\u65e5"];
  return {
    version: 1,
    days: names.map((day) => ({
      day,
      focus: "\u8bad\u7ec3",
      items,
      protein: ""
    }))
  };
}

function loadApp({ formValues = {}, localStorageValues = {}, localStorageOptions = {}, now = new Date(2026, 4, 12, 12, 0, 0), viewportWidth = 1024 } = {}) {
  const elements = new Map();
  const body = createElement("body");
  body.clientWidth = viewportWidth;
  const document = {
    body,
    documentElement: { dataset: {}, style: {}, clientWidth: viewportWidth, classList: { add() {}, remove() {}, toggle() {} } },
    getElementById(id) {
      if(!elements.has(id)){
        elements.set(id, createElement(id, formValues[id] || ""));
      }
      return elements.get(id);
    },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    createElement(tag) { return createElement(tag); }
  };
  const localStorage = createLocalStorage(localStorageValues, localStorageOptions);
  const TestDate = createFixedDateClass(now);
  const window = {
    document,
    localStorage,
    innerWidth: viewportWidth,
    navigator: { standalone: false },
    crypto: { randomUUID: () => "capture-test-id" },
    addEventListener() {},
    removeEventListener() {},
    AudioContext: undefined,
    webkitAudioContext: undefined,
    matchMedia(query) {
      return {
        matches: /max-width:\s*480px/.test(String(query)) ? viewportWidth <= 480 : false,
        addEventListener() {},
        removeEventListener() {}
      };
    },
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
    AbortController,
    fetch: async () => ({ ok: true, json: async () => ({}) }),
    Date: TestDate
  });

  vm.runInContext(readAppBeforeDom(), context, { filename: "training-app.js" });
  vm.runInContext(`
    globalThis.__testApi = {
      classifyCharacterTrainingIntent,
      extractLocalTrainingCaptureIntent,
      handleCharacterTrainingCapture,
      writeTrainingCaptureIntent,
      undoTrainingCaptureRecord,
      getDailyLogs,
      getPlanChecks,
      setPlanChecks,
      getAiSettings,
      createSupabaseRowsFromAppStateSnapshot,
      getCharacterChatHistory,
      setCharacterChatHistory,
      buildCharacterTrainingContext,
      shouldAttachTrainingContextToCharacterChat,
      generateAiDailySummaryForLog,
      generateAiWeeklySummaryDraft,
      summarizeTrainingCaptureRecord,
      getLocalSnapshot,
      formatDateKey,
      getTrainingCaptureCards,
      clearTrainingCaptureCards,
      expireTrainingCaptureToasts,
      dismissTrainingCaptureToast,
      startTrainingSession,
      continueTrainingSession,
      finishTrainingSession,
      getTrainingSession,
      setTrainingSession,
      setDailyLogs,
      getDomainPersistenceWriteLog: () => domainPersistence.getWriteLog(),
      clearDomainPersistenceWriteLog: () => domainPersistence.clearWriteLog(),
      exportAppStateSnapshot: () => appState.exportSnapshot(),
      importAppStateSnapshot: (snapshot) => appState.importSnapshot(snapshot || {}, { source:"cloud sync test import" }),
      createCloudSyncForTest: (cloudAdapter, stamps = ["2026-05-19T10:05:00.000Z"], cloudOptions = {}) => {
        let tick = 0;
        return createCloudSync({
          appState,
          cloudAdapter,
          now: () => new Date(stamps[Math.min(tick++, stamps.length - 1)]),
          ...cloudOptions
        });
      },
      getLocalUpdatedAt,
      chooseAutoSyncDirection,
      setupCloud(client,journal){
        sb=client;
        cloudJournal=journal;
        window.indexedDB={};
        applyAppStateToUi=()=>{};
        initialCloudBase=checkpointContent(appState.load());
      },
      readLocal:()=>appState.load(),
      changeLocal(patch){
        appState.importSnapshot({...appState.load(),...patch});
        queueAutoSync("test edit");
      },
      runCloud:()=>resolveAutoSyncState("test"),
      hint:()=>$("cloudSyncHint").textContent,
      prepareCloudExchange,
      checkpointContent,
      inferSnapshotContentUpdatedAt,
      togglePlanCheckForTest: (key) => {
        togglePlanCheck(key);
        return getPlanChecks();
      },
      getArchitectureSeamStatus: () => ({
        planReconciliationWriter:
          typeof planReconciliationWriter.applyTrainingFact === "function" &&
          typeof planReconciliationWriter.reconcile === "function",
        characterChatCaptureOrchestrator:
          typeof characterChatCaptureOrchestrator.runSuccess === "function" &&
          typeof characterChatCaptureOrchestrator.runFailure === "function",
        domainPersistence:
          typeof domainPersistence.setJson === "function" &&
          typeof domainPersistence.getWriteLog === "function",
        testEntryPublicApi:true
      }),
      saveWeek,
      getHistory,
      entryToSummaryText
    };
  `, context);
  return { api: context.__testApi, localStorage, context };
}

test("character chat intent classifier keeps ordinary chat out of training capture", () => {
  const { api } = loadApp();

  assert.equal(api.classifyCharacterTrainingIntent("我想吃火锅").action, "none");
  assert.equal(api.classifyCharacterTrainingIntent("今天好累啊").action, "none");
  assert.equal(api.classifyCharacterTrainingIntent("比如我今天做了 15 个引体向上，你会怎么记？").action, "none");
  assert.equal(api.classifyCharacterTrainingIntent("今天做了 15 个引体向上").action, "capture");
  assert.equal(api.classifyCharacterTrainingIntent("今天练完腿特别酸").action, "capture");
  assert.equal(api.classifyCharacterTrainingIntent("胸闷头晕还要不要硬练").action, "safety");
  assert.equal(api.classifyCharacterTrainingIntent("我要开始今天训练了").action, "start_training_session");
  assert.equal(api.classifyCharacterTrainingIntent("我今天该练什么").action, "none");
  assert.equal(api.classifyCharacterTrainingIntent("怎么开始训练").action, "none");
  assert.equal(api.classifyCharacterTrainingIntent("结束训练并保存").action, "finish_training_session");
  assert.equal(api.classifyCharacterTrainingIntent("放弃训练").action, "discard_training_session");
  assert.equal(api.classifyCharacterTrainingIntent("怎么结束训练").action, "none");
});

test("clear training facts write AI capture records without overwriting user notes", () => {
  const { api } = loadApp({
    localStorageValues: {
      "gain-daily-logs": JSON.stringify({
        "2026-05-12": { date: "2026-05-12", note: "用户手写备注", completedItems: [], totalItems: 0 }
      }),
      "gain-character-cards": JSON.stringify([{ id: "role-1", name: "教练搭子" }]),
      "gain-active-character-card-id": "role-1"
    }
  });

  const result = api.handleCharacterTrainingCapture("今天做了 15 个引体向上", {
    now: new Date(2026, 4, 12, 12, 0, 0)
  });

  const log = api.getDailyLogs()["2026-05-12"];
  assert.equal(result.status, "recorded");
  assert.equal(log.note, "用户手写备注");
  assert.equal(log.aiCaptureRecords.length, 1);
  assert.equal(log.aiCaptureRecords[0].sourceType, "character_chat");
  assert.equal(log.aiCaptureRecords[0].capturedRoleName, "教练搭子");
  assert.equal(log.aiCaptureRecords[0].recordType, "training_fact");
  assert.equal(log.aiCaptureRecords[0].currentValue.exercise, "引体向上");
  assert.equal(log.aiCaptureRecords[0].currentValue.reps, 15);
  assert.match(log.aiDailySummary.text, /引体向上/);
});

test("duration phrasing with 是 does not modify the latest record into reps", () => {
  const { api } = loadApp({
    localStorageValues: {
      "gain-daily-logs": JSON.stringify({
        "2026-05-12": {
          date: "2026-05-12",
          aiCaptureRecords: [{
            id: "old-pushup-record",
            date: "2026-05-12",
            capturedAt: "2026-05-17T04:00:00.000Z",
            recordType: "training_fact",
            currentValue: { exercise: "俯卧撑", reps: 10, text: "俯卧撑 10 个" },
            originalText: "俯卧撑 10 个",
            revoked: false
          }]
        },
        "2026-05-16": {
          date: "2026-05-16",
          aiCaptureRecords: []
        }
      }),
      "gain-character-cards": JSON.stringify([{ id: "role-1", name: "教练搭子" }]),
      "gain-active-character-card-id": "role-1"
    },
    now: new Date(2026, 4, 17, 13, 31, 0)
  });

  const result = api.handleCharacterTrainingCapture("这周六的平板支撑，每组的时间是60秒", {
    now: new Date(2026, 4, 17, 13, 31, 0)
  });

  assert.equal(result.status, "recorded");
  const logs = api.getDailyLogs();
  const oldRecord = logs["2026-05-12"].aiCaptureRecords[0];
  assert.equal(oldRecord.currentValue.reps, 10);
  assert.equal(oldRecord.userModified, undefined);

  const saturdayRecord = logs["2026-05-16"].aiCaptureRecords.at(-1);
  assert.equal(saturdayRecord.currentValue.exercise, "平板支撑");
  assert.equal(saturdayRecord.currentValue.duration, 60);
  assert.equal(saturdayRecord.currentValue.durationUnit, "秒");
  assert.equal(saturdayRecord.currentValue.reps, undefined);
  assert.match(api.summarizeTrainingCaptureRecord(saturdayRecord), /60秒/);
  assert.doesNotMatch(api.summarizeTrainingCaptureRecord(saturdayRecord), /60次/);
});

test("safety feedback is recorded but does not auto-complete a matching plan item", () => {
  const { api } = loadApp({ now: new Date(2026, 4, 16, 12, 0, 0) });

  const result = api.handleCharacterTrainingCapture("深蹲膝盖痛", {
    now: new Date(2026, 4, 16, 12, 0, 0)
  });

  const log = api.getDailyLogs()["2026-05-16"];
  const checks = api.getPlanChecks();
  assert.equal(result.status, "recorded");
  assert.equal(log.aiCaptureRecords[0].recordType, "safety_feedback");
  assert.equal(log.aiCaptureRecords[0].autoCompletedPlanChecks.length, 0);
  assert.equal(Object.values(checks).some(Boolean), false);
});

test("quantified completion can auto-complete a matching item, and undo only rolls back that automatic check", () => {
  const { api } = loadApp({
    now: new Date(2026, 4, 14, 12, 0, 0),
    localStorageValues: { "gain-plan-template": require("./webapp-sources").historicalPlan,
      "gain-plan-checks": JSON.stringify({ d3_i0: true })
    }
  });

  const result = api.handleCharacterTrainingCapture("我做完了4组侧平举，每组15次", {
    now: new Date(2026, 4, 14, 12, 0, 0)
  });
  let checks = api.getPlanChecks();
  assert.equal(checks.d3_i0, true, "existing manual check remains true");
  assert.equal(checks.d3_i4, true, "matching side raise item is auto-completed");

  api.undoTrainingCaptureRecord(result.recordId);
  checks = api.getPlanChecks();
  assert.equal(checks.d3_i0, true, "manual check is not removed by undo");
  assert.equal(checks.d3_i4, undefined, "auto-completed check is rolled back");
});

test("structured training capture keeps per-set duration mismatch pending before writing", () => {
  const fullStretch = "\u5168\u8eab\u62c9\u4f38";
  const today = "2026-05-17";
  const { api, localStorage } = loadApp({
    now: new Date(2026, 4, 17, 12, 0, 0),
    localStorageValues: {
      "gain-plan-template": JSON.stringify(makeSevenDayPlan([`${fullStretch} 2\u7ec4 \u6bcf\u7ec460\u79d2`]))
    }
  });
  const result = api.writeTrainingCaptureIntent({
    action: "write",
    date: today,
    recordType: "training_fact",
    completedExplicit: true,
    originalText: `\u4eca\u5929${fullStretch}\u505a\u4e862\u7ec4\uff0c\u6bcf\u7ec445\u79d2`,
    currentValue: {
      exercise: fullStretch,
      sets: 2,
      duration: 45,
      durationUnit: "second",
      text: `\u4eca\u5929${fullStretch}\u505a\u4e862\u7ec4\uff0c\u6bcf\u7ec445\u79d2`
    }
  });

  const log = api.getDailyLogs()[today];
  const stretch = log.planProgressItems.find((item) => item.snapshotItemText.includes(fullStretch));
  assert.equal(result.status, "pending_confirmation");
  assert.equal(stretch.completedAmount, 0);
  assert.equal(stretch.status, "active");
  assert.notEqual(api.getPlanChecks()[stretch.planCheckKey], true);
  assert.equal(log.extraTrainingEvents.length, 0);
  assert.equal((log.aiCaptureRecords || []).length, 0);
  const pending = JSON.parse(localStorage.getItem("gain-plan-reconciliation-pending"));
  assert.equal(pending.mode, "dose_revision");
  assert.equal(pending.reportedDose.duration, 45);
});

test("structured training capture asks before checking a matching plan item without quantity", () => {
  const fullStretch = "\u5168\u8eab\u62c9\u4f38";
  const today = "2026-05-17";
  const { api, localStorage } = loadApp({
    now: new Date(2026, 4, 17, 12, 0, 0),
    localStorageValues: {
      "gain-plan-template": JSON.stringify(makeSevenDayPlan([`${fullStretch} 2\u7ec4 \u6bcf\u7ec460\u79d2`]))
    }
  });

  const result = api.handleCharacterTrainingCapture(`\u6211\u5b8c\u6210\u4e86${fullStretch}`, {
    now: new Date(2026, 4, 17, 12, 0, 0)
  });

  const log = api.getDailyLogs()[today];
  const stretch = log.planProgressItems.find((item) => item.snapshotItemText.includes(fullStretch));
  assert.equal(result.status, "pending_confirmation");
  assert.equal(stretch.completedAmount, 0);
  assert.notEqual(api.getPlanChecks()[stretch.planCheckKey], true);
  assert.equal((log.aiCaptureRecords || []).length, 0);
  assert.equal((log.extraTrainingEvents || []).length, 0);
  const pending = JSON.parse(localStorage.getItem("gain-plan-reconciliation-pending"));
  assert.equal(pending.mode, "planned_dose_confirmation");
});

test("structured training capture splits surplus same-dose work into plan progress plus extra training", () => {
  const fullStretch = "\u5168\u8eab\u62c9\u4f38";
  const today = "2026-05-17";
  const { api } = loadApp({
    now: new Date(2026, 4, 17, 12, 0, 0),
    localStorageValues: {
      "gain-plan-template": JSON.stringify(makeSevenDayPlan([`${fullStretch} 2\u7ec4 \u6bcf\u7ec460\u79d2`]))
    }
  });

  const result = api.writeTrainingCaptureIntent({
    action: "write",
    date: today,
    recordType: "training_fact",
    completedExplicit: true,
    originalText: `\u4eca\u5929${fullStretch}\u5b8c\u6210\u4e863\u7ec4\uff0c\u6bcf\u7ec460\u79d2`,
    currentValue: {
      exercise: fullStretch,
      sets: 3,
      duration: 60,
      durationUnit: "second",
      text: `\u4eca\u5929${fullStretch}\u5b8c\u6210\u4e863\u7ec4\uff0c\u6bcf\u7ec460\u79d2`
    }
  });

  const log = api.getDailyLogs()[today];
  const stretch = log.planProgressItems.find((item) => item.snapshotItemText.includes(fullStretch));
  assert.equal(result.status, "recorded");
  assert.equal(stretch.completedAmount, 2);
  assert.equal(stretch.status, "completed");
  assert.equal(api.getPlanChecks()[stretch.planCheckKey], true);
  assert.equal(log.extraTrainingEvents.length, 1);
  assert.equal(log.extraTrainingEvents[0].amount, 1);
  assert.equal(log.extraTrainingEvents[0].duration, 60);
});

test("capture settings prevent writes and prevent hidden training context", () => {
  const disabledAuto = loadApp({
    localStorageValues: {
      "gain-ai-settings": JSON.stringify({ autoTrainingCapture: false })
    }
  }).api;
  assert.equal(disabledAuto.handleCharacterTrainingCapture("今天做了 15 个引体向上").status, "disabled");
  assert.equal(Object.keys(disabledAuto.getDailyLogs()).length, 0);

  const disabledIntent = loadApp({
    localStorageValues: {
      "gain-ai-settings": JSON.stringify({ trainingIntentTrigger: false })
    }
  }).api;
  assert.equal(disabledIntent.shouldAttachTrainingContextToCharacterChat("今天做了 15 个引体向上"), false);
  assert.equal(disabledIntent.handleCharacterTrainingCapture("今天做了 15 个引体向上").status, "disabled");
});

test("daily and weekly summaries are derived from daily facts and exported with the app snapshot", () => {
  const { api } = loadApp();

  api.handleCharacterTrainingCapture("今天做了 15 个引体向上", {
    now: new Date(2026, 4, 12, 12, 0, 0)
  });
  api.handleCharacterTrainingCapture("昨天跑了 10 分钟", {
    now: new Date(2026, 4, 12, 12, 0, 0)
  });

  const logs = api.getDailyLogs();
  assert.match(api.generateAiDailySummaryForLog(logs["2026-05-12"]).text, /引体向上/);
  assert.match(api.generateAiWeeklySummaryDraft(new Date(2026, 4, 12)).text, /2 天/);

  const snapshot = api.getLocalSnapshot();
  assert.ok(snapshot.dailyLogs["2026-05-12"].aiCaptureRecords.length);
  assert.ok(snapshot.aiWeeklySummaries["2026-05-11"]);
});

test("training session capture notifications are transient toasts without affecting the session", () => {
  const now = new Date(2026, 4, 12, 12, 0, 0);
  const api = loadApp({ now, viewportWidth: 390 }).api;
  const session = api.startTrainingSession(1);
  const card = api.getTrainingCaptureCards()[0];

  assert.equal(card.trainingSessionActions, true);
  assert.ok(card.expiresAt >= now.getTime() + 5000);
  assert.equal(card.expandedUntil, undefined);
  assert.equal(card.collapsed, undefined);

  api.expireTrainingCaptureToasts(now.getTime() + 5001);

  assert.equal(api.getTrainingCaptureCards().length, 0);
  assert.equal(api.getTrainingSession().id, session.id);
});

test("legacy capture notifications without expiry are upgraded and can be dismissed", () => {
  const now = new Date(2026, 4, 12, 12, 0, 0);
  const { api } = loadApp({
    now,
    viewportWidth: 390,
    localStorageValues: {
      "gain-training-capture-cards": JSON.stringify([
        { id: "legacy-toast", kind: "success", title: "训练会话已开始", message: "旧版通知" }
      ])
    }
  });

  let cards = api.getTrainingCaptureCards();
  assert.equal(cards.length, 1);
  assert.equal(cards[0].id, "legacy-toast");
  assert.equal(cards[0].expiresAt, now.getTime() + 5000);

  api.expireTrainingCaptureToasts(now.getTime() + 5001);
  assert.equal(api.getTrainingCaptureCards().length, 0);

  api.startTrainingSession(1);
  cards = api.getTrainingCaptureCards();
  assert.ok(cards.length);
  api.dismissTrainingCaptureToast(cards[0].id);
  assert.equal(api.getTrainingCaptureCards().some((card) => card.id === cards[0].id), false);
});

test("training sessions expose continue, finish-save, and discard exits", () => {
  const first = loadApp().api;
  const session = first.startTrainingSession(1);
  assert.equal(session.status, "active");
  assert.equal(first.getTrainingSession().dayIndex, 1);
  assert.ok(first.getTrainingCaptureCards().some((card) => card.trainingSessionActions));
  assert.equal(first.continueTrainingSession().status, "continued");

  const saved = first.finishTrainingSession({ save: true });
  assert.equal(saved.status, "finished");
  assert.equal(first.getTrainingSession(), null);
  assert.ok(first.getDailyLogs()[session.date].aiCaptureRecords.some((record) => record.sourceType === "training_session"));

  const second = loadApp().api;
  second.startTrainingSession(2);
  const discarded = second.finishTrainingSession({ save: false });
  assert.equal(discarded.status, "discarded");
  assert.equal(second.getTrainingSession(), null);
  assert.equal(Object.keys(second.getDailyLogs()).length, 0);
});

test("active training session chat records quantified completion against the selected plan day and auto-checks that page", () => {
  const { api, localStorage } = loadApp({ localStorageValues:{ "gain-plan-template": require("./webapp-sources").historicalPlan }, now: new Date(2026, 4, 12, 12, 0, 0) });
  const session = api.startTrainingSession(3);

  const result = api.handleCharacterTrainingCapture("我做完了4组侧平举，每组15次", {
    now: new Date(2026, 4, 12, 12, 0, 0)
  });

  const logs = api.getDailyLogs();
  const checks = api.getPlanChecks();
  assert.equal(result.status, "checked");
  assert.equal(result.date, session.date);
  assert.equal(checks.d3_i4, true, "the selected training page item should be checked");
  assert.equal(logs[session.date].completedItems.includes("侧平举 4组 × 15–20次"), true);
  assert.equal(logs[session.date].aiCaptureRecords.length, 0, "full planned-item completion should not create an AI capture record");

  const summaries = JSON.parse(localStorage.getItem("gain-ai-weekly-summaries") || "{}");
  assert.match(summaries["2026-05-11"].text, /侧平举/, "weekly summary draft should include completed calendar items even without AI capture records");
});

test("active training session records one completed set with planned reps from the matched item", () => {
  const { api } = loadApp({ localStorageValues:{ "gain-plan-template": require("./webapp-sources").historicalPlan }, now: new Date(2026, 4, 12, 12, 0, 0) });
  const session = api.startTrainingSession(1);

  const result = api.handleCharacterTrainingCapture("我完成了一组单臂哑铃划船", {
    now: new Date(2026, 4, 12, 12, 0, 0)
  });

  const record = api.getDailyLogs()[session.date].aiCaptureRecords[0];
  assert.equal(result.status, "recorded");
  assert.equal(record.currentValue.exercise, "单臂哑铃划船");
  assert.equal(record.currentValue.sets, 1);
  assert.equal(record.currentValue.plannedRepsText, "每侧12–15次");
  assert.equal(api.getPlanChecks().d1_i2, undefined, "one set should not complete the full 4-set plan item");
  assert.match(api.summarizeTrainingCaptureRecord(record), /1组/);
  assert.match(api.summarizeTrainingCaptureRecord(record), /每侧12–15次/);
});

test("active training session records extra completed work instead of only checking the plan item", () => {
  const { api } = loadApp({ now: new Date(2026, 4, 12, 12, 0, 0) });
  const session = api.startTrainingSession(3);

  const result = api.handleCharacterTrainingCapture("我额外多做了一组侧平举", {
    now: new Date(2026, 4, 12, 12, 0, 0)
  });

  const log = api.getDailyLogs()[session.date];
  assert.equal(result.status, "recorded");
  assert.equal(api.getPlanChecks().d3_i4, undefined, "extra work alone should not mark the whole planned item complete");
  assert.equal(log.aiCaptureRecords[0].currentValue.exercise, "侧平举");
  assert.equal(log.aiCaptureRecords[0].currentValue.sets, 1);
});

test("weekly feedback keeps edited fields across a draft reload without freezing live statistics", () => {
  const {context,api}=loadApp();
  const run=source=>vm.runInContext(source,context);
  const field=id=>context.document.getElementById(id);
  const health={weights:[{date:"2026-05-11",kg:60},{date:"2026-05-12",kg:61}],sleepDays:2,avgSleep:"7小时30分",latestSleep:"01:05"};
  let consent=false;
  context.window.AppleHealth={weeklyFeedback:()=>health,canShareWithCoach:()=>consent,refresh:()=>{},month:()=>{},showDay:()=>{}};
  const workout={trainingDays:2,pushupBest:23,pullupBest:7,pullupTotal:16};
  context.window.TrainingCore={weeklyFeedbackMetrics:()=>({...workout})};
  field("weeklyFeedbackModal").open=true;
  run("refreshWeeklyFeedback()");
  assert.equal(field("autoAvg").textContent,"60.50");
  assert.equal(field("latestSleep").value,"01:05");
  assert.equal(field("pullupBest").value,"7");
  assert.equal(run("getForm('draft').weight1"),"");
  assert.equal(run("getForm('draft').trainingDays"),"");
  assert.equal(run("buildCoachJsonPayload().body.averageWeightKg"),"");
  assert.equal(run("buildCoachJsonPayload().body.averageSleep"),"");
  field("weight1").value="62";
  field("pushupBest").value="";
  field("pullupBest").value="9";
  run('["weight1","pushupBest","pullupBest"].forEach(markFeedbackEdit);updateSummary()');
  const draft=api.readLocal().form;
  assert.equal(draft.weight1,"62");
  assert.equal(draft.weight2,"");
  assert.equal(draft.avgSleep,"");
  assert.equal(draft.pullupBest,"9");
  workout.pullupTotal=24;
  health.weights[1].kg=60;
  health.avgSleep="8小时";
  run("data=>setForm(data)")(draft);
  assert.equal(field("autoAvg").textContent,"61.00");
  assert.equal(field("pushupBest").value,"");
  assert.equal(field("pullupBest").value,"9");
  assert.equal(field("pullupTotal").value,"24");
  assert.equal(field("avgSleep").value,"8小时");
  api.saveWeek();
  const entry=api.getHistory()[0];
  assert.equal(entry.avgWeight,"61.00");
  assert.equal(entry.avgSleep,"8小时");
  assert.equal(run("getHistoryForCoach()[0].avgWeight"),"62.00");
  assert.equal(run("getHistoryForCoach()[0].latestSleep"),"");
  consent=true;
  assert.equal(run("getHistoryForCoach()[0].avgWeight"),"61.00");
  assert.equal(run("buildCoachJsonPayload().body.latestSleep"),"01:05");
  run("setForm(getHistory()[0])");
  health.weights[1].kg=58;
  run("refreshWeeklyFeedback()");
  assert.equal(field("weight2").value,"60");
  run("restoreWeeklyAutomatic()");
  assert.equal(field("pushupBest").value,"23");
  assert.equal(field("pullupBest").value,"7");
  assert.equal(field("weight2").value,"58");
  assert.equal(api.getHistory()[0].weight2,"60");
});

test("saving a weekly record keeps its plan snapshot without adding the retired draft", () => {
  const { api } = loadApp({ now: new Date(2026, 4, 12, 12, 0, 0) });
  api.startTrainingSession(3);
  api.handleCharacterTrainingCapture("我做完了4组侧平举，每组15次", {
    now: new Date(2026, 4, 12, 12, 0, 0)
  });

  api.saveWeek();

  const entry = api.getHistory()[0];
  assert.ok(entry.planSummary);
  assert.equal(entry.aiWeeklySummaryDraft,undefined);
  assert.doesNotMatch(api.entryToSummaryText({...entry,aiWeeklySummaryDraft:{text:"legacy draft"}}), /AI 周总结草稿|legacy draft/);
});

test("high-risk persistence setters write once per domain and hydrate cleanly after reload", () => {
  const { api, localStorage } = loadApp();

  api.clearDomainPersistenceWriteLog();
  api.setDailyLogs({ "2026-05-12": { date: "2026-05-12", aiCaptureRecords: [] } });
  api.setPlanChecks({ d1_i0: true });
  api.setCharacterChatHistory([{ role: "user", content: "persistence check", at: "2026-05-12T00:00:00.000Z" }]);
  api.setTrainingSession({ id: "session-check", status: "active", date: "2026-05-12", dayIndex: 1 });

  const writes = api.getDomainPersistenceWriteLog().map((entry) => entry.key);
  assert.equal(JSON.stringify(writes), JSON.stringify([
    "gain-daily-logs",
    "gain-plan-checks",
    "gain-character-chat-history",
    "gain-training-session"
  ]));

  const reloaded = loadApp({ localStorageValues: localStorage._store }).api;
  assert.equal(reloaded.getDailyLogs()["2026-05-12"].date, "2026-05-12");
  assert.equal(reloaded.getPlanChecks().d1_i0, true);
  assert.equal(reloaded.getCharacterChatHistory()[0].content, "persistence check");
  assert.equal(reloaded.getTrainingSession().id, "session-check");
});

test("manual plan check toggles exactly one key and survives reload", () => {
  const { api, localStorage } = loadApp({
    localStorageValues: {
      "gain-plan-template": JSON.stringify({
        version: 1,
        days: [
          { day:"周一", weekday:1, focus:"训练", items:["动作 A", "动作 B"], protein:"" },
          { day:"周二", weekday:2, focus:"训练", items:["动作 C", "动作 D"], protein:"" }
        ]
      })
    }
  });

  const checks = api.togglePlanCheckForTest("d0_i0");
  assert.deepEqual(Object.keys(checks), ["d0_i0"]);
  assert.equal(JSON.parse(localStorage.getItem("gain-plan-checks")).d0_i0, true);

  const reloaded = loadApp({ localStorageValues: localStorage._store }).api;
  assert.deepEqual(Object.keys(reloaded.getPlanChecks()), ["d0_i0"]);
});

test("plan check save survives non-critical local sync metadata write failure", () => {
  const { api, localStorage } = loadApp({
    localStorageOptions: {
      throwOnSetKeys: ["gain-local-state-meta"]
    }
  });

  const originalWarn = console.warn;
  console.warn = () => {};
  try{
    assert.doesNotThrow(() => api.setPlanChecks({ d1_i0: true }));
  }finally{
    console.warn = originalWarn;
  }

  assert.equal(JSON.parse(localStorage.getItem("gain-plan-checks")).d1_i0, true);
  assert.equal(localStorage.getItem("gain-local-state-meta"), null);
  assert.ok(Date.parse(api.getLocalUpdatedAt()), "volatile local timestamp should still protect this session");
});

test("local version falls back to persisted plan check metadata", () => {
  const { api } = loadApp({
    localStorageValues: {
      "gain-plan-check-meta": JSON.stringify({
        d1_i0: { source:"manual", updatedAt:"2026-05-20T10:00:00.000Z" }
      })
    }
  });

  assert.equal(api.getLocalUpdatedAt(), "2026-05-20T10:00:00.000Z");
  assert.equal(api.chooseAutoSyncDirection({dirty:true,sameVersion:false}), "merge");
  assert.equal(api.chooseAutoSyncDirection({dirty:false,sameVersion:false}), "restore");
  assert.equal(api.chooseAutoSyncDirection({dirty:true,sameVersion:true}), "upload");
  assert.equal(api.chooseAutoSyncDirection({dirty:false,sameVersion:true}), "idle");
  assert.equal(api.chooseAutoSyncDirection({missing:true,known:true}), "blocked");
});

function device(db,values={},journal=new Map(),localStorageOptions={}){
  const {api,localStorage,context}=loadApp({localStorageValues:{"supabase-auto-sync-enabled":"1",...values},localStorageOptions});
  api.setupCloud(db.client,async(key,value,{keepExisting=false}={})=>{
    if(value!==undefined&&(!keepExisting||!journal.has(key)))journal.set(key,structuredClone(value));
    return journal.get(key);
  });
  return {api,localStorage,context,journal,run:api.runCloud,
    reload:()=>device(db,localStorage._store,journal),state:()=>api.readLocal(),
    edit:patch=>api.changeLocal(patch)};
}

test("legacy schemas keep every available training column and restore weekly history",async()=>{
  for(const missing of [["plan_template_json"],["updated_at"],["daily_logs_json","history_json"],["plan_checks_json","history_json","updated_at"]]){
    const db=cloudTable(),a=device(db);
    db.validateWrite=row=>{
      const key=missing.find(k=>k in row);
      if(key)return {code:"PGRST204",message:"Could not find the '"+key+"' column of 'app_state' in the schema cache"};
    };
    for(const n of [1,2]){
      a.edit({history:[{id:n}],dailyLogs:{"2026-05-12":{note:String(n)}},planChecks:{["d1_i"+n]:true}});
      assert.ok(await a.run(),a.api.hint());
    }
    const b=device(db);
    assert.ok(await b.run(),b.api.hint());
    assert.equal(b.state().history[0].id,2);
    assert.equal(b.state().dailyLogs["2026-05-12"].note,"2");
    assert.deepEqual(Object.keys(b.state().planChecks),["d1_i2"]);
    for(const k of ["daily_logs_json","history_json","plan_checks_json","plan_template_json","updated_at"]){
      assert.equal(k in db.row,!missing.includes(k),k);
    }
  }
});

test("a refused column or incomplete training receipt cannot mark the device as synced",async()=>{
  const date="2026-05-12";
  for(const field of ["permission","history_json","daily_logs_json","plan_checks_json","__dailyLogs","__planCheckMeta","__aiWeeklySummaries"]){
    const db=cloudTable(),a=device(db);
    if(field==="permission")db.validateWrite=()=>({code:"42501",message:"permission denied for column daily_logs_json"});
    else db.afterWrite=()=>{delete (field.startsWith("__")?db.row.form_json:db.row)[field];};
    a.edit({dailyLogs:{[date]:{note:"saved locally"}},planChecks:{d1_i2:true},history:[{id:5}]});
    assert.equal(await a.run(),false,field);
    assert.equal(db.attempts,1);
    assert.match(a.api.hint(),field==="permission"?/permission denied/:/返回的训练数据/);
    assert.ok(JSON.parse(a.localStorage.getItem("gain-cloud-marker-v2")).dirty);
    assert.equal(a.reload().state().dailyLogs[date].note,"saved locally");
  }
});

test("an AI record correction survives a peer check and incompatible corrections keep both copies",async()=>{
  const date="2026-05-12";
  const record=(reps,extra=false)=>({dailyLogs:{[date]:{date,records:[{recordId:"exercise",currentValue:{reps}}],
    completedItems:extra?["squat"]:[]}},planChecks:extra?{d1_i2:true}:{}});
  for(const reverse of [false,true]){
    const db=cloudTable(),a=device(db),b=device(db);
    a.edit(record(10));assert.ok(await a.run());assert.ok(await b.run());
    a.edit(record(8));b.edit(record(10,true));
    const [x,y]=reverse?[b,a]:[a,b];
    assert.ok(await x.run());assert.ok(await y.run());assert.ok(await x.run());
    assert.equal(db.row.daily_logs_json[date].records[0].currentValue.reps,8);
    assert.ok(db.row.plan_checks_json.d1_i2);
    a.edit(record(9,true));b.edit(record(7,true));
    assert.ok(await a.run());assert.equal(await b.run(),false);
    assert.match(b.api.hint(),/同一条训练记录/);
    assert.equal(db.row.daily_logs_json[date].records[0].currentValue.reps,9);
    assert.equal(b.state().dailyLogs[date].records[0].currentValue.reps,7);
  }
});

test("an old device with existing checks and no common checkpoint cannot be overwritten",async()=>{
  const db=cloudTable(), a=device(db);
  a.edit({form:{notes:"new"},planChecks:{d3_i2:true}});
  assert.equal(await a.run(),true);
  const b=device(db,{"gain-plan-checks":JSON.stringify({d2_i1:true}),
    "gain-local-state-meta":JSON.stringify({updated_at:"2099-10-10T00:00:00Z"}),
    "gain-ai-settings":JSON.stringify({apiKey:"private",syncApiKeyToCloud:false})});
  assert.equal(await b.run(),false);
  assert.match(b.api.hint(),/共同版本/);
  assert.deepEqual(Object.keys(b.state().planChecks),["d2_i1"]);
  assert.equal(b.journal.size,0);
  assert.ok(!JSON.stringify([...b.journal]).includes("private"));
  assert.equal(b.api.getAiSettings().apiKey,"private");
  assert.equal(await b.reload().run(),false);
  assert.equal(db.attempts,1);
});

function withCommonVersion(db,values,opts){
  const marker={owner:"tester",version:"prior",slot:0,dirty:""};
  const journal=new Map(),b=device(db,{...values,"gain-cloud-marker-v2":JSON.stringify(marker)},journal,opts);
  journal.set("base:tester:0",{version:"prior",base:b.api.checkpointContent(b.state())});
  return b;
}

test("a failed restore rolls back the log, checks and cloud marker together",async()=>{
  const db=cloudTable(),a=device(db);
  a.edit({form:{notes:"remote"},dailyLogs:{"2026-05-12":{note:"remote"}},planChecks:{d1_i1:true}});
  assert.ok(await a.run());
  const local={
    "gain-tracker-form":JSON.stringify({notes:"before"}),
    "gain-tracker-history":JSON.stringify([{id:9}]),
    "gain-daily-logs":JSON.stringify({"2026-05-12":{note:"old"}}),
    "gain-plan-checks":JSON.stringify({d1_i2:true})
  };
  for(const key of ["gain-plan-checks","gain-ai-settings","gain-cloud-marker-v2"]){
    const b=withCommonVersion(db,local,{throwOnSetKeys:[key]});
    const before=structuredClone(b.localStorage._store);
    assert.equal(await b.run(),false,key);
    assert.deepEqual(b.localStorage._store,before,key);
    assert.equal(b.state().form.notes,"before");
    const retry=b.reload();
    assert.ok(await retry.run());
    assert.equal(retry.state().form.notes,"remote");
    assert.equal(retry.journal.get("base:tester:0").base.form.notes,"before");
  }
});

test("a later saved edit recovers a failed marker and a view error reports the actual storage result",async()=>{
  const db=cloudTable(),a=device(db);
  a.edit({form:{notes:"start"}});assert.ok(await a.run());
  const set=a.localStorage.setItem;
  a.localStorage.setItem=(k,v)=>{
    if(k==="gain-cloud-marker-v2")throw Error("temporarily full");
    set(k,v);
  };
  a.edit({form:{notes:"local only"}});
  assert.equal(await a.run(),false);
  assert.equal(db.row.form_json.notes,"start");
  a.localStorage.setItem=set;
  a.edit({planChecks:{d1_i1:true}});
  assert.ok(await a.run());
  assert.equal(db.row.form_json.notes,"local only");
  assert.equal(db.row.plan_checks_json.d1_i1,true);
  const b=withCommonVersion(db,{"gain-tracker-form":JSON.stringify({notes:"before"})});
  b.context.applyAppStateToUi=()=>{throw Error("render failed");};
  assert.equal(await b.run(),false);
  assert.match(b.api.hint(),/已写入本机.*刷新失败/);
  assert.equal(b.state().form.notes,"local only");
  assert.equal(b.journal.get("base:tester:0").base.form.notes,"before");
  assert.ok(await b.reload().run());
  assert.equal(db.attempts,2);
});

test("the first account backup survives a retry and an export cannot follow an account switch",async()=>{
  const db=cloudTable(),a=device(db);
  a.edit({form:{notes:"remote"}});assert.ok(await a.run());
  const b=device(db);
  assert.ok(await b.run());
  const first=structuredClone(b.journal.get("legacy:tester"));
  assert.ok(first);
  const c=device(db,{},b.journal);
  assert.ok(await c.run());
  assert.deepEqual(c.journal.get("legacy:tester"),first);
  const button=c.context.document.getElementById("cloudLegacyBackupBtn"),files=[];
  c.context.downloadJson=(name,data)=>files.push([name,data.form.notes]);
  assert.equal(button.hidden,false);
  await button.onclick();
  assert.deepEqual(files,[["首次同步前的本机备份.json",first.form.notes]]);
  c.context.cloudJournal=async()=>{throw Error("read failed");};
  await button.onclick();assert.match(c.api.hint(),/导出失败/);
  assert.equal(button.disabled,false);
  let release;
  c.context.cloudJournal=()=>new Promise(resolve=>{release=resolve;});
  const pending=button.onclick();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(button.disabled,true);
  c.context.setCloudAccount("another");
  assert.equal(button.hidden,true);
  release(c.journal.get("legacy:tester"));await pending;
  assert.equal(files.length,1);
});

test("unreadable sync metadata never prevents local recording or starts an automatic upload",async()=>{
  const db=cloudTable(),a=device(db);
  a.edit({form:{notes:"remote"}});assert.ok(await a.run());
  for(const value of ["{","null","[]",'{"owner":"tester"}']){
    const b=device(db,{"gain-cloud-marker-v2":value});
    b.edit({form:{notes:"local"},planChecks:{d0_i1:true}});
    assert.equal(await b.run(),false);
    assert.match(b.api.hint(),/标记损坏/);
    assert.equal(b.state().form.notes,"local");assert.ok(b.state().planChecks.d0_i1);
    assert.equal(b.localStorage.getItem("gain-cloud-marker-v2"),value);
    assert.equal(await b.context.resolveAutoSyncState("restore",{manual:true,forceRestore:true}),false);
    assert.equal(b.state().form.notes,"local");
    assert.equal(await b.reload().run(),false);
  }
  assert.equal(db.writes,1);
});

test("a confirmed restore stops on edits or account changes while waiting for a tab lock, login or download",async()=>{
  for(const stage of ["lock","login","download","logout","switch"]){
    const db=cloudTable(),a=device(db),b=device(db,{"gain-tracker-form":JSON.stringify({notes:"before"})});
    a.edit({form:{notes:"remote"}});assert.ok(await a.run());
    const edit=()=>b.edit({form:{notes:"mine"},planChecks:{d1_i1:true}});
    b.context.setCloudAccount("tester");
    if(stage==="lock")b.context.navigator.locks={request:async(...args)=>{edit();return args.at(-1)();}};
    if(stage==="download")db.onRead=edit;
    db.client.auth.getUser=async()=>{
      if(stage==="login")edit();
      if(stage==="logout"||stage==="switch")b.context.setCloudAccount(stage==="switch"?"another":"");
      return {data:{user:{id:"tester"}}};
    };
    assert.equal(await b.context.resolveAutoSyncState("restore",{manual:true,forceRestore:true}),false,stage);
    if(stage==="switch"||stage==="logout"){
      assert.match(b.api.hint(),/账号已变更/);
      assert.equal(b.state().form.notes,"before");
    }else{
      assert.match(b.api.hint(),/新修改/);
      assert.equal(b.state().form.notes,"mine");
      assert.ok(b.state().planChecks.d1_i1);
    }
    assert.equal(db.attempts,1);
  }
});

test("malformed cloud collections never replace a local record and valid legacy logs still restore",async()=>{
  const db=cloudTable(),a=device(db);
  a.edit({form:{notes:"remote"},history:[{id:1}],dailyLogs:{"2026-05-12":{note:"remote"}}});
  assert.ok(await a.run());
  const good=structuredClone(db.row),b=device(db,{
    "gain-tracker-form":JSON.stringify({notes:"keep"}),
    "gain-tracker-history":JSON.stringify([{id:2}]),
    "gain-daily-logs":JSON.stringify({"2026-05-12":{note:"mine"}}),
    "gain-plan-checks":JSON.stringify({d1_i0:true})
  });
  const before=structuredClone(b.localStorage._store);
  for(const patch of [
    {history_json:{}},{daily_logs_json:[]},{plan_checks_json:"invalid"},
    {form_json:{...good.form_json,__dailyLogs:[{}]}},
    {form_json:{...good.form_json,__planChecks:[]}},
    {daily_logs_json:{"2026-05-12":{exerciseEntries:[{sets:"invalid"}]}}}
  ]){
    db.row={...good,...patch};
    assert.equal(await b.run(),false);
    assert.match(b.api.hint(),/云端存档格式异常/);
    assert.deepEqual(b.localStorage._store,before);
    assert.equal(b.journal.size,0);
  }
  db.row=good;
  delete db.row.daily_logs_json;
  delete db.row.plan_checks_json;
  assert.equal(await b.run(),false);
  assert.equal(b.state().dailyLogs["2026-05-12"].note,"mine");
  const empty=device(db);
  assert.ok(await empty.run());
  assert.equal(empty.state().dailyLogs["2026-05-12"].note,"remote");
  assert.equal(db.attempts,1);
});

test("invalid or cancelled backup imports and storage errors leave all existing records untouched",()=>{
  const b=device(cloudTable());
  b.edit({form:{notes:"keep"},history:[{id:2}],planChecks:{d0_i1:true}});
  const before=structuredClone(b.localStorage._store);
  const parse=b.context.parseRecordBackup;
  for(const data of [{},{form:{},history:"bad"},{form:{},history:[],dailyLogs:[]},{form:{},history:[],planChecks:null},
    {form:{__dailyLogs:[]},history:[],dailyLogs:{}},{form:{__planChecks:"bad"},history:[]},
    {form:{},history:[],dailyLogs:{"2026-05-12":{exerciseEntries:[{sets:[null]}]}}}]){
    assert.throws(()=>parse(JSON.stringify(data)),/备份|记录/);
  }
  assert.throws(()=>parse('{"days":[{"items":[]}]}'),/训练计划模板/);
  assert.equal(parse("\uFEFF"+JSON.stringify(b.state())).form.notes,"keep");
  const legacy=parse('{"form":{"__dailyLogs":{"2026-05-12":{"note":"kept"}}},"history":[],"dailyLogs":{}}');
  assert.equal(legacy.dailyLogs["2026-05-12"].note,"kept");
  b.context.FileReader=class {readAsText(data){this.onload({target:{result:data}});}};
  b.context.confirm=()=>false;
  b.context.importData('{"form":{},"history":[]}');
  assert.deepEqual(b.localStorage._store,before);
  const c=device(cloudTable(),before,new Map(),{throwOnSetKeys:["gain-plan-checks"]});
  assert.throws(()=>c.api.importAppStateSnapshot({form:{notes:"new"},history:[]}),/storage failure/);
  assert.deepEqual(c.localStorage._store,before);
  const fresh=device(cloudTable()),alerts=[];
  Object.assign(fresh.context,{
    FileReader:b.context.FileReader,confirm:()=>true,alert:msg=>alerts.push(msg),
    applyAppStateToUi:()=>{throw Error("render failed");},console:{...console,error:()=>{}}
  });
  fresh.context.importData('{"form":{"notes":"saved"},"history":[]}');
  assert.equal(fresh.state().form.notes,"saved");
  assert.ok(JSON.parse(fresh.localStorage.getItem("gain-cloud-marker-v2")).dirty);
  assert.match(alerts[0],/已写入本机.*刷新失败/);
});

test("offline edits survive restart, a remote uncheck and history deletion do not resurrect",async()=>{
  const db=cloudTable(), a=device(db), b=device(db);
  a.edit({history:[{id:"old"}],planChecks:{d0_i0:true,d0_i1:true}});
  assert.ok(await a.run()); assert.ok(await b.run());
  db.offline=true;
  b.edit({planChecks:{d0_i0:true,d0_i1:true,d1_i0:true},dailyLogs:{"2026-05-12":{note:"offline"}}});
  assert.equal(await b.run(),false);
  assert.equal(db.attempts,1);
  db.offline=false;
  a.edit({planChecks:{d0_i1:true},history:[],recordDeletions:{"week:old":1},dailyLogs:{"2026-05-10":{note:"remote"}}});
  assert.ok(await a.run());
  const fresh=b.reload();
  assert.ok(await fresh.run());
  assert.deepEqual(db.row.plan_checks_json,{d0_i1:true,d1_i0:true});
  assert.deepEqual(db.row.history_json,[]);
  assert.equal(db.row.daily_logs_json["2026-05-12"].note,"offline");
  assert.equal(db.row.daily_logs_json["2026-05-10"].note,"remote");
  assert.equal(fresh.state().planChecks.d0_i0,undefined);
  assert.equal(db.writes,3);
});

test("compare-and-swap fails when a second device commits between read and write, then the first rereads and merges",async()=>{
  const db=cloudTable(), a=device(db), b=device(db);
  assert.ok(await a.run());assert.ok(await b.run());
  a.edit({form:{notes:"A"}});b.edit({form:{weight1:"65"}});
  db.beforeWrite=async()=>{db.beforeWrite=null;assert.ok(await b.run());};
  assert.ok(await a.run());
  assert.equal(db.row.form_json.notes,"A");assert.equal(db.row.form_json.weight1,"65");
  assert.equal(db.writes,3);assert.equal(db.attempts,4);
  assert.equal(a.state().form.weight1,"65");
});

test("conflicting edits stay separate, invalid replies and missing known rows never authorize a write",async()=>{
  const db=cloudTable(),a=device(db),b=device(db);
  assert.ok(await a.run()); assert.ok(await b.run());
  a.edit({form:{notes:"A"}});b.edit({form:{notes:"B"}});
  assert.ok(await a.run());assert.equal(await b.run(),false);
  assert.equal(db.row.form_json.notes,"A");assert.equal(b.state().form.notes,"B");
  db.invalid=true;assert.equal(await b.run(),false);db.invalid=false;
  db.row=null;assert.equal(await b.run(),false);
  assert.equal(db.attempts,2);assert.equal(b.state().form.notes,"B");
});

test("an edit made during cloud download or upload is kept for synchronization",async()=>{
  const db=cloudTable(),a=device(db),b=device(db);
  assert.ok(await a.run());assert.ok(await b.run());
  a.edit({form:{notes:"A"}});assert.ok(await a.run());
  db.onRead=()=>{db.onRead=null;b.edit({form:{weight1:"71"}});};
  db.afterWrite=()=>{db.afterWrite=null;b.edit({form:{weight1:"72"}});};
  assert.ok(await b.run());
  assert.equal(b.state().form.weight1,"72");assert.equal(b.state().form.notes,"A");
  assert.ok(await b.reload().run());
  assert.equal(db.row.form_json.weight1,"72");
  assert.equal(db.row.form_json.notes,"A");
});


test("a concurrent deletion and edit on one date pause with both versions intact",async()=>{
  const db=cloudTable(),a=device(db),b=device(db),date="2026-05-12";
  a.edit({dailyLogs:{[date]:{date,note:"original"}}});
  assert.ok(await a.run());assert.ok(await b.run());
  a.edit({dailyLogs:{},recordDeletions:{["day:"+date]:1}});
  b.edit({dailyLogs:{[date]:{date,note:"keep this"}}});
  assert.ok(await a.run());assert.equal(await b.run(),false);
  assert.equal(b.state().dailyLogs[date].note,"keep this");
  assert.equal(db.row.daily_logs_json[date],undefined);
  assert.equal(db.row.form_json.__recordDeletions["day:"+date],1);
  assert.equal(db.attempts,2);
});

test("concurrent changes to independent facts regenerate one weekly draft",async()=>{
  const db=cloudTable(),a=device(db),b=device(db),date="2026-05-12",start="2026-05-11";
  assert.ok(await a.run());assert.ok(await b.run());
  const edit=(name)=>({
    dailyLogs:{[date]:{date,records:[{recordId:name,exerciseName:name}],completedItems:[name]}},
    aiWeeklySummaries:{[start]:{weekStart:start,text:name,source:"ai_weekly_summary"}}
  });
  a.edit(edit("walk"));b.edit(edit("squat"));
  assert.ok(await a.run());assert.ok(await b.run(),b.api.hint());
  assert.equal(db.row.daily_logs_json[date].records.length,2);
  assert.equal(db.row.form_json.__aiWeeklySummaries[start].completedItemCount,2);
});

test("persistent write contention is bounded and never clears pending local edits",async()=>{
  const db=cloudTable(),a=device(db);
  assert.ok(await a.run());
  a.edit({form:{notes:"pending"}});
  let counter=0;
  db.beforeWrite=()=>{db.row.form_json.__syncRevision="r"+(++counter);};
  assert.equal(await a.run(),false);
  assert.equal(counter,3);
  assert.equal(db.writes,1);
  db.beforeWrite=null;
  assert.ok(await a.reload().run());
  assert.equal(db.row.form_json.notes,"pending");
});

test("a new check made on the first offline launch does not publish old unrelated marks",async()=>{
  const db=cloudTable(),a=device(db),b=device(db,{"gain-plan-checks":JSON.stringify({d0_i1:true})});
  a.edit({planChecks:{d0_i2:true}});
  assert.ok(await a.run());
  b.edit({planChecks:{d0_i1:true,d1_i0:true}});
  assert.equal(await b.reload().run(),false);
  assert.deepEqual(db.row.plan_checks_json,{d0_i2:true});
  assert.deepEqual(structuredClone(b.state().planChecks),{d0_i1:true,d1_i0:true});
});


test("cloud sync timeout aborts the underlying upload", async () => {
  const { api } = loadApp();
  let aborted = false;
  let completedAfterTimeout = false;
  const hangingPush = api.createCloudSyncForTest({
    async pullSnapshot(){
      return null;
    },
    pushSnapshot({ signal } = {}){
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          completedAfterTimeout = true;
          resolve({ ok:true });
        }, 80);
        if(signal){
          signal.addEventListener("abort", () => {
            aborted = true;
            clearTimeout(timer);
            reject(new Error("aborted"));
          }, { once:true });
        }
      });
    },
    toAppSnapshot(record){
      return record && record.snapshot;
    }
  }, ["2026-05-12T10:00:00.000Z"], { operationTimeoutMs:20 });

  await assert.rejects(
    () => hangingPush.pushSnapshot({ userId:"sync-user", reason:"timeout check" }),
    /Cloud push timed out/
  );
  await new Promise((resolve) => setTimeout(resolve, 100));
  assert.equal(aborted, true, "timeout should abort the adapter request");
  assert.equal(completedAfterTimeout, false, "aborted upload must not complete later");
});

test("cloud sync upload reloads direct plan check writes before snapshotting", async () => {
  const { api } = loadApp();
  const base = api.exportAppStateSnapshot();
  let remoteRecord = {
    snapshot: {
      ...base,
      planChecks: { d0_i0:true },
      planCheckMeta: { d0_i0:{ source:"mobile" } },
      updatedAt: "2026-05-10T10:00:00.000Z"
    },
    updated_at: "2026-05-10T10:00:00.000Z"
  };
  const cloudSync = api.createCloudSyncForTest({
    async pullSnapshot(){
      return remoteRecord;
    },
    async pushSnapshot({ snapshot, updatedAt } = {}){
      remoteRecord = { snapshot, updated_at:updatedAt };
      return { ok:true, updatedAt };
    },
    toAppSnapshot(record){
      return record && record.snapshot;
    }
  }, ["2026-05-12T10:05:00.000Z"]);

  api.setPlanChecks({ d1_i0:true });
  const result = await cloudSync.pushSnapshot({
    userId:"sync-user",
    reason:"auto plan check sync",
  });

  assert.equal(result.ok, true);
  assert.equal(result.needsResync, false, "unchanged local state should finish in one upload");
  assert.equal(remoteRecord.snapshot.planChecks.d0_i0, true, "remote check should survive merge");
  assert.equal(remoteRecord.snapshot.planChecks.d1_i0, true, "local direct check should upload");
  const localAfterPush = api.exportAppStateSnapshot();
  assert.equal(localAfterPush.planChecks.d0_i0, true);
  assert.equal(localAfterPush.planChecks.d1_i0, true);
});

test("private AI connection survives cloud restore, backup import and a newer remote merge", async () => {
  const local={apiKey:"device-only",apiBaseUrl:"https://local.example/v1",syncApiKeyToCloud:false};
  const {api}=loadApp({localStorageValues:{"gain-ai-settings":JSON.stringify(local)}});
  const remote={updatedAt:"2026-06-01T00:00:00Z",aiSettings:{
    apiBaseUrl:"https://other.example",apiKey:"",syncApiKeyToCloud:true,coachTone:"gentle"
  }};
  let uploaded;
  const sync=api.createCloudSyncForTest({
    async pullSnapshot(){return {snapshot:remote};},
    async pushSnapshot({snapshot}){uploaded=snapshot;}
  });
  const check=()=>{
    const settings=api.getAiSettings();
    assert.equal(settings.apiKey,local.apiKey);
    assert.equal(settings.apiBaseUrl,local.apiBaseUrl);
    assert.equal(settings.syncApiKeyToCloud,false);
  };
  sync.restoreSnapshot(remote);
  check();
  assert.equal(api.getAiSettings().coachTone,"gentle");
  sync.restoreSnapshot({...remote,aiSettings:{...remote.aiSettings,apiKey:"remote-key"}});
  check();
  api.importAppStateSnapshot(api.getLocalSnapshot());
  check();
  const rows=api.createSupabaseRowsFromAppStateSnapshot("test",api.exportAppStateSnapshot(),remote.updatedAt);
  assert.doesNotMatch(JSON.stringify(rows),/device-only/);
  await sync.pushSnapshot({userId:"test"});
  assert.equal(uploaded.aiSettings.apiKey,"");
  assert.doesNotMatch(JSON.stringify(uploaded),/device-only/);
  check();
});

test("key sync honors opt-in and preserves a clear or preference change during upload", async () => {
  const setting="gain-ai-settings";
  const initial={apiKey:"allowed-value",syncApiKeyToCloud:true};
  const {api,localStorage}=loadApp({localStorageValues:{[setting]:JSON.stringify(initial)}});
  const sent=[];
  const sync=api.createCloudSyncForTest({
    async pullSnapshot(){
      if(sent.length===1)localStorage.setItem(setting,JSON.stringify({...initial,syncApiKeyToCloud:false}));
      return null;
    },
    async pushSnapshot({snapshot}){
      sent.push(snapshot.aiSettings.apiKey);
      if(sent.length===2)localStorage.setItem(setting,JSON.stringify({apiKey:"",syncApiKeyToCloud:false}));
    }
  });
  await sync.pushSnapshot({userId:"test"});
  await sync.pushSnapshot({userId:"test"});
  assert.deepEqual(sent,["allowed-value",""]);
  assert.equal(api.getAiSettings().apiKey,"");
  assert.equal(api.getAiSettings().syncApiKeyToCloud,false);
});

test("cloud sync upload preserves local changes made while the request is in flight", async () => {
  const { api } = loadApp();
  let releasePush;
  let signalPushStarted;
  const pushStarted = new Promise((resolve) => { signalPushStarted = resolve; });
  const cloudSync = api.createCloudSyncForTest({
    async pullSnapshot(){
      return null;
    },
    pushSnapshot(){
      signalPushStarted();
      return new Promise((resolve) => { releasePush = resolve; });
    },
    toAppSnapshot(record){
      return record && record.snapshot;
    }
  }, ["2026-05-12T10:05:00.000Z"]);

  api.setPlanChecks({ before_upload:true });
  const inFlight = cloudSync.pushSnapshot({
    userId:"sync-user",
    reason:"concurrent edit check",
  });

  await pushStarted;
  api.setPlanChecks({ before_upload:true, changed_during_upload:true });
  releasePush({ ok:true });
  const result = await inFlight;

  const localAfterPush = api.exportAppStateSnapshot();
  assert.equal(localAfterPush.planChecks.changed_during_upload, true);
  assert.equal(result.needsResync, true, "concurrent local changes should request a follow-up upload");
});

test("a deliberate local uncheck removes a check only when it was in the last common version", () => {
  const {api}=loadApp();
  const base=api.exportAppStateSnapshot();
  base.planChecks={d0_i0:true};
  const local={...base,planChecks:{d1_i0:true}};
  const remote={...base,planChecks:{d0_i0:true,d4_i3:true}};
  const decision=api.prepareCloudExchange(local,{snapshot:remote,remote:{updated_at:"new"}},{
    marker:{dirty:"edit"},checkpoint:{version:"old",base:api.checkpointContent(base)}
  });
  assert.deepEqual(Object.keys(decision.snapshot.planChecks).sort(),["d1_i0","d4_i3"]);
});

test("cloud sync upload preserves remote daily logs when the local snapshot is newer", async () => {
  const { api } = loadApp();
  const base = api.exportAppStateSnapshot();
  const remoteMondayLog = {
    date: "2026-05-18",
    records: [{ recordId:"mobile-monday-walk", exerciseName:"walking", amount:20, unit:"minute" }],
    aiCaptureRecords: [{ id:"mobile-monday-capture", recordType:"training_fact" }],
    planProgressItems: [{ id:"monday-plan-walk", itemId:"d0_i0", snapshotItemText:"walking 20 min", completedAmount:20, targetAmount:20, unit:"minute", checked:true }],
    completedCount: 1,
    totalItems: 1
  };
  const localTuesdayLog = {
    date: "2026-05-19",
    records: [{ recordId:"desktop-tuesday-stretch", exerciseName:"stretch", amount:10, unit:"minute" }],
    aiCaptureRecords: [{ id:"desktop-tuesday-capture", recordType:"training_fact" }],
    completedCount: 1,
    totalItems: 1
  };
  let remoteRecord = {
    snapshot: {
      ...base,
      dailyLogs: { "2026-05-18": remoteMondayLog },
      planChecks: { d0_i0:true },
      planCheckMeta: { d0_i0:{ source:"mobile" } },
      updatedAt: "2026-05-18T10:00:00.000Z"
    },
    updated_at: "2026-05-18T10:00:00.000Z"
  };
  const cloudSync = api.createCloudSyncForTest({
    async pullSnapshot(){
      return remoteRecord;
    },
    async pushSnapshot({ snapshot, updatedAt } = {}){
      remoteRecord = { snapshot, updated_at:updatedAt };
      return { ok:true, updatedAt };
    },
    toAppSnapshot(record){
      return record && record.snapshot;
    }
  });

  api.importAppStateSnapshot({
    ...base,
    dailyLogs: { "2026-05-19": localTuesdayLog },
    planChecks: { d1_i0:true },
    planCheckMeta: { d1_i0:{ source:"desktop" } },
    updatedAt: "2026-05-19T10:00:00.000Z"
  });

  const result = await cloudSync.pushSnapshot({ userId:"sync-user", reason:"manual desktop sync" });

  assert.equal(result.ok, true);
  assert.ok(remoteRecord.snapshot.dailyLogs["2026-05-18"], "remote mobile Monday log must survive desktop upload");
  assert.ok(remoteRecord.snapshot.dailyLogs["2026-05-19"], "local desktop Tuesday log should still upload");
  assert.equal(remoteRecord.snapshot.planChecks.d0_i0, true);
  assert.equal(remoteRecord.snapshot.planChecks.d1_i0, true);
  const localAfterPush = api.exportAppStateSnapshot();
  assert.ok(localAfterPush.dailyLogs["2026-05-18"], "desktop local state should also receive the merged cloud log");
});

test("architecture seam status exposes stable deep-module harness capabilities", () => {
  const { api } = loadApp();
  const status = api.getArchitectureSeamStatus();

  assert.equal(status.planReconciliationWriter, true);
  assert.equal(status.characterChatCaptureOrchestrator, true);
  assert.equal(status.domainPersistence, true);
  assert.equal(status.testEntryPublicApi, true);
});

test("a new device must consent before initializing from the cloud and can defer without writes",async()=>{
  const db=cloudTable(),a=device(db);
  a.edit({form:{notes:"remote"}});assert.ok(await a.run());
  const b=device(db),before=db.attempts;
  let prompts=0;
  b.context.confirm=message=>{assert.match(message,/首次载入/);prompts++;return false;};
  assert.equal(await b.run(),false);
  assert.equal(await b.run(),false);
  assert.equal(prompts,1);
  assert.equal(b.localStorage.getItem("gain-cloud-marker-v2"),null);
  assert.notEqual(b.state().form.notes,"remote");
  assert.equal(db.attempts,before);
  b.context.confirm=()=>true;
  assert.ok(await b.context.resolveAutoSyncState("manual",{manual:true}),b.api.hint());
  assert.equal(b.state().form.notes,"remote");
  assert.equal(db.attempts,before);
});

test("clean background sync checks only revision fields, while changed and manual reads check the full snapshot",async()=>{
  const db=cloudTable(),a=device(db);
  a.edit({form:{notes:"probe"}});
  assert.ok(await a.run(),a.api.hint());
  const original=db.client.from,requests=[];
  let changed=false;
  db.client.from=table=>{
    const q=original(table);
    q.select=fields=>{
      requests.push(fields);
      if(fields!=="*"){
        q.then=resolve=>resolve({data:[{user_id:"tester",updated_at:db.row.updated_at,
          form_stamp:db.row.form_json.__updatedAt,sync_revision:changed?"new":db.row.form_json.__syncRevision}]});
      }
      return q;
    };
    return q;
  };
  assert.ok(await a.run(),a.api.hint());
  assert.equal(requests.length,1);
  assert.match(requests[0],/sync_revision/);
  assert.ok(!requests.includes("*"));
  requests.length=0;
  changed=true;
  assert.ok(await a.run(),a.api.hint());
  assert.equal(requests.length,2);
  assert.equal(requests[1],"*");
  requests.length=0;
  assert.ok(await a.context.resolveAutoSyncState("manual",{manual:true}),a.api.hint());
  assert.deepEqual(requests,["*"]);
  assert.equal(db.writes,1);
});
