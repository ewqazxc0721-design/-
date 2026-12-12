const { readAppBeforeDom, readPageWithAssets } = require("./webapp-sources");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const ROOT = path.resolve(__dirname, "..", "..");

function createElement(id) {
  return {
    id,
    value: "",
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
    setAttribute() {},
    getAttribute() { return ""; }
  };
}

function loadScriptApi() {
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
  const localStorage = {
    getItem() { return null; },
    setItem() {},
    removeItem() {}
  };
  const context = vm.createContext({
    console,
    document,
    window: {
      document,
      localStorage,
      navigator: { standalone: false },
      addEventListener() {},
      removeEventListener() {},
      matchMedia() { return { matches: false, addEventListener() {}, removeEventListener() {} }; },
      supabase: { createClient: () => ({ auth: { onAuthStateChange() {} } }) }
    },
    navigator: { standalone: false },
    localStorage,
    alert() {},
    confirm() { return true; },
    requestAnimationFrame(callback) { return callback(); },
    cancelAnimationFrame() {},
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    fetch: async () => ({ ok: true, json: async () => ({}) })
  });
  vm.runInContext(readAppBeforeDom(), context, { filename: "training-app.js" });
  vm.runInContext(`
    globalThis.__testApi = {
      dockLens, dockGeometry, dockScrollTarget, nearestDockIndex,
      buildCharacterChatLogHtml
    };
  `, context);
  return context.__testApi;
}

function slots(width, count = 7, visible = 4){
  const inset = 5;
  const size = (width - inset * 2) / visible;
  const boxes = Array.from({ length:count }, (_, i) => ({
    width:size, left:inset + i * size, center:inset + (i + .5) * size
  }));
  return { width, inset, boxes, maxScroll:Math.round((count - visible) * size) };
}

test("iOS day indicator clamp keeps the dark pill inside the visible nav bounds", () => {
  const { dockLens } = loadScriptApi();
  for(const width of [260, 339.5, 374]){
    const m = slots(width);
    for(const center of [-10, 0, 22, width / 2, width - 8, width + 15]){
      for(const scale of [1, 1.04, 1.16]){
        const lens = dockLens(m, center, m.boxes[0].width, scale);
        assert.ok(lens.left >= m.inset);
        assert.ok(lens.left + lens.width <= width - m.inset + .01);
      }
    }
  }
});

test("iOS day indicator stays centered on the selected day label near nav edges", () => {
  const { dockLens, dockScrollTarget } = loadScriptApi();
  const m = slots(342);
  m.boxes.forEach((box, index) => {
    const scroll = dockScrollTarget(m, index);
    const lens = dockLens(m, box.center - scroll, box.width);
    assert.equal(lens.left + scroll + lens.width / 2, box.center);
    assert.equal(lens.width, box.width);
  });
});

test("weekly plan day dock does not double-subtract side padding from tab geometry", () => {
  const html = readPageWithAssets();
  assert.match(html, /\.day-tab\s*\{\s*flex:0 0 25%/);
  assert.match(html, /@media \(min-width:600px\)[\s\S]*?\.day-tab\s*\{ flex:1 1 0/);
  const { dockGeometry } = loadScriptApi();
  const m = slots(348.25);
  const scrollLeft = 130;
  const root = {
    scrollLeft, clientWidth:m.width, scrollWidth:m.width+m.maxScroll,
    getBoundingClientRect:()=>({left:12.5,width:m.width}),
    querySelector:()=>({}),
    querySelectorAll:()=>m.boxes.map(box=>({
      getBoundingClientRect:()=>({left:12.5+box.left-scrollLeft,width:box.width})
    }))
  };
  const result = dockGeometry(root, ".day-tab");
  assert.equal(result.inset, m.inset);
  assert.deepEqual(Array.from(result.boxes, box => box.center), m.boxes.map(box => box.center));
});

test("first and last day restore the correct scroll position after reload", () => {
  const { dockScrollTarget } = loadScriptApi();
  const m = slots(342);
  assert.equal(dockScrollTarget(m, 0), 0);
  assert.equal(dockScrollTarget(m, 6), m.maxScroll);
  for(const index of [0, 3, 6]) assert.equal(dockScrollTarget(slots(650,7,7), index), 0);
});

test("navigation listens for viewport, focus and page restoration without stale resize handlers", () => {
  const html = readPageWithAssets();
  assert.match(html, /new ResizeObserver\(/);
  for(const event of ["focus","pageshow","visibilitychange"]){
    assert.ok(html.includes('addEventListener("'+event+'"'));
  }
  assert.doesNotMatch(html, /attachTabPress\(|attachTabDrag\(/);
});

test("manual plan checks rerender without forcing the weekly day dock to scroll", () => {
  const html = readPageWithAssets();
  assert.match(html, /options\.scrollDayDock !== false && !options\.preserveDayDockScroll/);
  assert.match(html, /dayDock\?\.sync\(\{ reveal:revealDay \}\)/);
  assert.match(html, /function togglePlanCheck[\s\S]*renderPlan\(\{ scrollDayDock:false, preserveDayDockScroll:true \}\)/);
});

test("bottom navigation drag keeps the iOS touch chain locked until release", () => {
  const html = readPageWithAssets();
  assert.match(html, /\.tabs\s*\{[^}]*touch-action:none/);
  assert.match(html, /\.tab, \.day-tab\s*\{[^}]*touch-action:inherit/);
  assert.match(html, /root\.setPointerCapture\(event.pointerId\)/);
  assert.match(html, /root\.releasePointerCapture\(p.id\)/);
  assert.match(html, /"pointercancel", "lostpointercapture"/);
  assert.doesNotMatch(html, /document\.body\.style\.touchAction/);
});

test("mobile bottom navigation centers the active pill on edge tabs", () => {
  const { nearestDockIndex, dockLens } = loadScriptApi();
  const m = slots(263.5,4);
  m.boxes.forEach((box, index) => {
    assert.equal(nearestDockIndex(m.boxes, box.center - 2), index);
    assert.equal(nearestDockIndex(m.boxes, box.center + 2), index);
    assert.equal(dockLens(m, box.center, box.width).left, box.left);
  });
});


test("AI bubble chat modal layout keeps the text input visible in the panel", () => {
  const html = readPageWithAssets();

  assert.match(html, /class="[^"]*\bai-coach-panel-modal\b/);
  assert.match(html, /class="[^"]*\bai-coach-panel-card\b/);
  assert.match(html, /\.ai-coach-panel-card[\s\S]*display:flex/);
  assert.match(html, /\.ai-coach-panel-card[\s\S]*overflow:hidden/);
  assert.match(html, /\.ai-coach-chat-box[\s\S]*flex-direction:column/);
  assert.match(html, /#characterChatInput[\s\S]*flex:0 0 auto/);
  assert.match(html, /#characterChatInput[\s\S]*box-sizing:border-box/);
});

test("training capture notifications render as transient toasts outside the AI chat card", () => {
  const html = readPageWithAssets();
  const modalIndex = html.indexOf('id="aiCoachPanelModal"');
  const toastIndex = html.indexOf('id="trainingCaptureToastStack"');
  const cardIndex = html.indexOf('class="ai-coach-panel-card"', modalIndex);

  assert.notEqual(modalIndex, -1);
  assert.notEqual(toastIndex, -1);
  assert.notEqual(cardIndex, -1);
  assert.ok(toastIndex > modalIndex && toastIndex < cardIndex, "toast stack should sit in the modal overlay before the chat card");
  assert.doesNotMatch(html, /id="trainingCaptureCardStack"/);
  assert.match(html, /\.training-capture-toast-stack[\s\S]*position:fixed/);
  assert.match(html, /\.training-capture-toast-stack \.training-capture-card[\s\S]*pointer-events:auto/);
  assert.match(html, /data-capture-toast-dismiss/);
  assert.match(html, /class="training-capture-toast-close"/);
  assert.match(html, /TRAINING_CAPTURE_TOAST_MS\s*=\s*5000/);
});

test("AI bubble chat composer keeps the input and action buttons in separate rows", () => {
  const html = readPageWithAssets();

  assert.match(html, /class="[^"]*\bcharacter-chat-composer\b/);
  assert.match(html, /class="[^"]*\bcharacter-chat-actions\b/);
  assert.match(html, /\.character-chat-composer[\s\S]*display:grid/);
  assert.match(html, /\.character-chat-composer[\s\S]*grid-template-rows:auto auto/);
  assert.match(html, /\.character-chat-composer[\s\S]*gap:10px/);
  assert.match(html, /\.character-chat-composer[\s\S]*position:sticky/);
  assert.match(html, /\.character-chat-composer[\s\S]*z-index:30/);
  assert.match(html, /#characterChatInput[\s\S]*z-index:40/);
  assert.match(html, /#characterChatInput[\s\S]*border-radius:999px/);
  assert.match(html, /\.character-chat-actions[\s\S]*grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(html, /\.character-chat-actions[\s\S]*padding:10px/);
  assert.match(html, /\.character-chat-actions[\s\S]*border-radius:18px/);
  assert.match(html, /chatBox\.style\.display = "flex"/);
});

test("character chat renderer escapes user and assistant text", () => {
  const { buildCharacterChatLogHtml } = loadScriptApi();
  const html = buildCharacterChatLogHtml(
    { id: "role-1", name: "Coach", first_mes: "<b>hello</b>" },
    [
      { role: "user", content: "<img src=x onerror=alert(1)>" },
      { role: "assistant", content: "safe <script>alert(1)</script>" }
    ]
  );

  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.match(html, /safe &lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.doesNotMatch(html, /<img/);
  assert.doesNotMatch(html, /<script>/);
});

test("AI settings expose record protocol management and debug panel outside chat UI", () => {
  const html = readPageWithAssets();

  assert.match(html, /id="importRecordProtocolBtn"/);
  assert.match(html, /id="recordProtocolEnabledBtn"/);
  assert.match(html, /id="recordProtocolDebugBtn"/);
  assert.match(html, /id="recordProtocolList"/);
  assert.match(html, /id="recordProtocolDebugPanel"/);
  assert.match(html, /function renderRecordProtocolUi\(/);
  assert.match(html, /recordProtocolDebugPanel[\s\S]*rawModelOutput/);
});

test("weekly record page exposes the AI weekly summary draft and refresh control", () => {
  const html = readPageWithAssets();

  assert.match(html, /id="aiWeeklySummaryDraftCard"/);
  assert.match(html, /id="aiWeeklySummaryDraftContent"/);
  assert.match(html, /id="refreshAiWeeklyDraftBtn"/);
  assert.match(html, /基于训练日历/);
});

test("PWA manifest and exercise library assets referenced by the page exist", () => {
  const html = readPageWithAssets();
  const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");

  assert.match(html, /href="\.\/manifest\.webmanifest"/);
  assert.match(html, /href="\.\/icons\/app-icon\.svg"/);
  assert.ok(fs.existsSync(path.join(ROOT, "manifest.webmanifest")));
  assert.ok(fs.existsSync(path.join(ROOT, "icons", "app-icon.svg")));
  assert.match(sw, /训练动作库\/actions\.json/);
  assert.match(sw, /icons\/app-icon\.svg/);
  assert.ok(fs.existsSync(path.join(ROOT, "训练动作库", "actions.json")));
});
