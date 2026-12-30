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

function loadScriptApi({ ResizeObserver } = {}) {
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
    ResizeObserver,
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
      createLiquidDock, dockLens, dockGeometry, nearestDockIndex, dayWindowStart, dragDayWindow,
      focusDock(dock){mainDock=dock;layoutNavigation({cancel:false});},
      buildCharacterChatLogHtml
    };
  `, context);
  return context.__testApi;
}

function slots(width, count = 7, visible = count){
  const inset = 5;
  const size = (width - inset * 2) / visible;
  return Array.from({ length:count }, (_, i) => ({
    width:size, left:inset + i * size, center:inset + (i + .5) * size
  }));
}

test("iOS day indicator clamp keeps the dark pill inside the visible nav bounds", () => {
  const { dockLens } = loadScriptApi();
  for(const width of [260,339.5,374,550,1050]){
    const boxes = slots(width);
    for(const center of [-10, 0, 22, width / 2, width - 8, width + 15]){
      const lens = dockLens(boxes, center);
      assert.ok(lens.left >= 4.99);
      assert.ok(lens.left + boxes[lens.index].width <= width - 4.99);
    }
  }
});

test("iOS day indicator stays centered on the selected day label near nav edges", () => {
  const { dockLens } = loadScriptApi();
  const boxes = slots(342);
  for(const index of [6,0,4,2,3,1,5,6,0]){
    const box = boxes[index], lens = dockLens(boxes, box.center);
    assert.equal(lens.index, index);
    assert.ok(Math.abs(lens.left - box.left) < .01);
  }
});

test("weekly plan day dock does not double-subtract side padding from tab geometry", () => {
  const html = readPageWithAssets();
  assert.match(html, /\.tab, \.day-tab\s*\{[^}]*flex:1 1 0/);
  const { dockGeometry } = loadScriptApi();
  assert.match(html, /@media \(max-width:599\.98px\)[^{]*\{\s*\.day-tab\s*\{[^}]*flex:1 0 25%/);
  const boxes = slots(348.25,7,4);
  const shift = 3*boxes[0].width;
  const strip = {
    parentElement:{getBoundingClientRect:()=>({left:17.5,width:338.25})},
    getBoundingClientRect:()=>({left:17.5-shift}),
    style:{getPropertyValue:()=>"3"}
  };
  const root = {
    getBoundingClientRect:()=>({left:12.5,width:348.25}),
    querySelector:s=>s===".day-strip"?strip:{},
    querySelectorAll:()=>boxes.map(box=>({
      getBoundingClientRect:()=>({left:12.5+box.left-shift,width:box.width})
    }))
  };
  const result = dockGeometry(root, ".day-tab");
  assert.equal(result.left, 12.5);
  assert.equal(result.first,3);
  assert.equal(result.visible,4);
  result.boxes.forEach((box,i) => assert.ok(Math.abs(box.center - boxes[i].center)<.01));
  strip.style.getPropertyValue=()=>"NaN";
  assert.equal(dockGeometry(root, ".day-tab").first,0);
  const width=boxes[0].width;
  boxes[0].width=0;
  assert.equal(dockGeometry(root, ".day-tab"),null);
  boxes[0].width=width;
  strip.parentElement.getBoundingClientRect=()=>({left:17.5,width:0});
  assert.equal(dockGeometry(root, ".day-tab"),null);
});

test("weekday drag follows fractional movement with no easing or layout reads", () => {
  const { dockLens } = loadScriptApi();
  const boxes = slots(342.75);
  const html = readPageWithAssets();
  const dock = html.slice(html.indexOf("function createLiquidDock"),html.indexOf("let mainDock, dayDock"));
  const drag = dock.slice(dock.indexOf("function track(clientX)"),dock.indexOf('"pointerup"'));
  assert.match(drag,/paint\(m.indicator, lens.left\)/);
  assert.doesNotMatch(drag,/requestAnimationFrame|scrollLeft|getBoundingClientRect|measure\(|setTimeout/);
  assert.match(html,/\.day-tabs\.tracking > \[data-lens\][^{]*\{ transition:none/);
  for(const x of [305.5,287.25,130,70,45.1,247.75,152.15]){
    const lens = dockLens(boxes, x);
    assert.ok(Math.abs(lens.left + boxes[lens.index].width/2 - x)<.01);
  }
});

test("four-day window exposes both neighbors and leaves interior taps stationary", () => {
  const { dayWindowStart } = loadScriptApi();
  for(let first=0;first<=3;first++){
    for(let index=0;index<7;index++){
      const next = dayWindowStart(first,4,index,7);
      assert.ok(next >= 0 && next <= 3);
      assert.ok(next <= Math.max(0,index-1) && next+3 >= Math.min(6,index+1));
      if(index===first+1 || index===first+2) assert.equal(next,first);
      if(index>=first && index<=first+3) assert.ok(Math.abs(next-first)<=1);
      assert.equal(dayWindowStart(next,4,index,7),next);
      assert.equal(dayWindowStart(first,4,index,7,false),index<first?index:index>first+3?index-3:first);
      assert.equal(dayWindowStart(first,7,index,7),0);
    }
  }
  assert.equal(dayWindowStart(3,4,3,7),2);
  assert.equal(dayWindowStart(0,4,3,7),1);
});

test("active day scrubs the full week and inactive label pans the four-day window", () => {
  const { dragDayWindow } = loadScriptApi();
  for(const width of [270,340,377.5,480]){
    const boxes = slots(width,7,4), w=boxes[0].width;
    for(const first of [0,1,2,3]){
      const m={boxes,first,visible:4,limit:3};
      for(let active=first;active<first+4;active++){
        for(const d of [-3,-2.3,-1,-.32,0,.12,1.6,3]){
          const pose=dragDayWindow(m,active,w*d,false);
          const x=boxes[0].left + Math.min(3,Math.max(0,active-first+d))*w;
          assert.ok(Math.abs(pose.left-x)<.01);
          assert.ok(pose.first>=0 && pose.first<=3);
          if(Math.abs(d)===3)assert.equal(pose.index,d<0?0:6);
          if(!d)assert.equal(pose.index,active);
          const pan=dragDayWindow(m,active,w*d,true);
          assert.ok(Math.abs(pan.first-Math.min(3,Math.max(0,first-d)))<.01);
          assert.ok(pan.index>=0 && pan.index<7);
        }
      }
    }
  }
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
  assert.doesNotMatch(html, /scrollDayDock|preserveDayDockScroll|dockScrollTarget/);
  assert.match(html, /function renderPlan\(\)[\s\S]*?dayDock\?\.sync\(\)/);
  const swipe = html.slice(html.indexOf("function switchPlanDayByOffset"),html.indexOf("function onPlanSwipeStart"));
  assert.match(swipe,/setActivePlanDay\(next\)/);
  assert.doesNotMatch(swipe,/setTimeout|requestAnimationFrame/);
});

test("bottom navigation drag keeps the iOS touch chain locked until release", () => {
  const html = readPageWithAssets();
  assert.match(html, /\.tabs\s*\{[^}]*touch-action:none/);
  assert.match(html, /\.tab, \.day-tab\s*\{[^}]*touch-action:inherit/);
  assert.match(html, /\.day-tabs\s*\{[^}]*touch-action:pan-y/);
  assert.match(html, /root\.setPointerCapture\(event.pointerId\)/);
  assert.match(html, /root\.releasePointerCapture\(p.id\)/);
  assert.match(html, /"pointercancel", "lostpointercapture"/);
  assert.doesNotMatch(html, /document\.body\.style\.touchAction/);
});

test("the bottom dock handles vertical jitter, fast release and focus during a drag", () => {
  const { createLiquidDock, focusDock } = loadScriptApi();
  const classes = new Set(), selected = [], events = {};
  const buttons = slots(290, 4).map((box, i) => ({
    classList: { add() {}, remove() {}, contains: name => name === "active" && i === 1 },
    getBoundingClientRect: () => box
  }));
  let captured = false;
  const root = {
    addEventListener: (type, fn) => { events[type] = fn; },
    classList: { add: (...keys) => keys.forEach(k => classes.add(k)), remove: (...keys) => keys.forEach(k => classes.delete(k)) },
    querySelectorAll: () => buttons, querySelector: s => s === "[data-lens]" ? { style:{} } : null,
    getBoundingClientRect: () => ({ left:0, width:290, top:700, bottom:766 }),
    setPointerCapture() { captured = true; }, hasPointerCapture: () => captured,
    releasePointerCapture() { captured = false; }, contains: el => buttons.includes(el)
  };
  const dock = createLiquidDock(root, ".tab", button => selected.push(button));
  const touch = (type, clientX, clientY) => events[type]({
    target:{ closest: () => buttons[1] }, pointerId:1, pointerType:"touch",
    button:0, isPrimary:true, clientX, clientY
  });
  touch("pointerdown", 110, 730);
  touch("pointermove", 114, 728);
  assert.equal(classes.has("dragging"), false);
  touch("pointermove", 116, 708);
  assert.equal(captured, false);
  assert.equal(classes.has("tracking"), false);
  touch("pointerup", 181, 470);
  assert.deepEqual(selected, []);
  touch("pointerdown", 110, 730);
  touch("pointermove", 180, 732);
  touch("pointerup", 180, 732);
  assert.deepEqual(selected, [buttons[2]]);
  // A busy compositor may deliver the release before any move sample.
  touch("pointerdown", 110, 730);
  touch("pointerup", 248, 731);
  assert.deepEqual(selected, [buttons[2], buttons[3]]);
  touch("pointerdown", 110, 730);
  touch("pointerup", 119, 707);
  assert.equal(selected.length, 2, "vertical motion still cancels");
  touch("pointerdown", 110, 730);
  touch("pointerup", 111, 731);
  assert.equal(selected[2], buttons[1], "jitter still counts as a tap");
  touch("pointerdown", 110, 730);
  focusDock(dock);
  assert.equal(captured, true, "a focus event between down and move must preserve the new gesture");
  touch("pointermove", 181, 730);
  touch("pointerup", 181, 730);
  assert.equal(selected[3], buttons[2]);
});

test("a bottom rail release reuses current gesture geometry and measures again on the next press", () => {
  const { createLiquidDock } = loadScriptApi();
  const events = {}, lens = { style:{} };
  let reads = 0, active = 0, width = 300;
  const buttons = Array.from({ length:4 }, (_, i) => ({
    classList:{ add(){}, remove(){}, contains:key => key === "active" && active === i },
    getBoundingClientRect(){ reads++; return slots(width, 4)[i]; }
  }));
  const root = {
    addEventListener(type, fn){ events[type] = fn; },
    classList:{ add(){}, remove(){} },
    querySelectorAll:() => buttons, querySelector:q => q === "[data-lens]" ? lens : null,
    getBoundingClientRect(){ reads++; return { left:0, width, top:700, bottom:760 }; },
    setPointerCapture(){}, hasPointerCapture:() => false,
    contains:node => node === lens || buttons.includes(node)
  };
  const dock = createLiquidDock(root, ".tab", button => {
    active = buttons.indexOf(button);
    dock.sync({ animate:true });
  });
  const touch = (type, x) => events[type]({
    target:{ closest:() => buttons[active] }, pointerId:3, pointerType:"touch",
    button:0, isPrimary:true, clientX:x, clientY:730
  });
  touch("pointerdown", 40);
  const pressed = reads;
  touch("pointermove", 176);
  touch("pointerup", 199);
  assert.equal(active, 2);
  assert.equal(reads, pressed, "no forced layout between drag and release");
  width = 360;
  touch("pointerdown", 221);
  assert.ok(reads > pressed);
  touch("pointerup", 315);
  assert.equal(active, 3);
  assert.equal(lens.style.width, slots(width, 4)[3].width + "px");
  const after = reads;
  dock.sync();
  assert.ok(reads > after, "programmatic selection uses live bounds");
});

test("returning to a measured rail avoids forced layout but still handles replacement and a hidden edit", () => {
  let observe, reads = 0, width = 208, active = 0, lens = { style:{} };
  const { createLiquidDock } = loadScriptApi({
    ResizeObserver:class { constructor(fn){ observe = fn; } observe(){} }
  });
  const buttons = [0,1].map(i => ({
    classList:{ contains:name => name === "active" && active === i },
    getBoundingClientRect:() => slots(width, 2)[i]
  }));
  const rail = createLiquidDock({
    addEventListener(){}, classList:{add(){}}, contains:node => node === lens,
    querySelectorAll:() => buttons, querySelector:q => q === "[data-lens]" ? lens : null,
    getBoundingClientRect(){ reads++; return { left:0, width, top:12, bottom:56 }; }
  }, ".view-tab", () => {});
  const show = () => rail.sync({ onShow:true });
  show(); show();
  assert.equal(reads, 1);
  width = 0;
  observe([{contentRect:{width:0}}]);
  width = 208;
  show();
  assert.equal(reads, 1, "hiding a stable rail must not discard its alignment");
  width = 280;
  observe();
  assert.equal(lens.style.width,"135px");
  lens = { style:{} };
  show();
  assert.equal(lens.style.width,"135px");
  width = 0; active = 1;
  rail.sync();
  width = 280;
  show();
  assert.equal(lens.style.transform, "translate3d(140px,0,0)");
});

test("long presses on interactive training rows and rail gaps leave editable text and normal scrolling alone", () => {
  const source = readAppBeforeDom();
  const guards = source.slice(source.indexOf("function isEditableTarget("), source.indexOf("function switchTab("));
  const handlers = {};
  const document = { documentElement:{ dataset:{} }, addEventListener(type, fn) { handlers[type] = fn; } };
  class Element {
    constructor(...selectors) { this.selectors = selectors; }
    closest(query) { return this.selectors.some(s => query.split(/,\s*/).includes(s)) ? this : null; }
  }
  vm.runInNewContext(guards + "\nbindIosInteractionGuards();", { document, Element });
  for (const type of ["contextmenu","selectstart","dragstart"]) {
    function blocked(...selectors) {
      let prevented = false;
      handlers[type]({ target:new Element(...selectors), preventDefault() { prevented = true; } });
      return prevented;
    }
    for (const selector of ["button",".day-row.guide-clickable",".tabs",".day-tabs",".view-switch","summary"]) {
      assert.ok(blocked(selector), type + " on " + selector);
    }
    for (const selector of ["input","textarea","select","[contenteditable='true']"]) {
      assert.equal(blocked(".day-row.guide-clickable",selector), false, type + " in " + selector);
    }
    assert.equal(blocked(".plan-note"), false);
  }
  assert.ok(!handlers.touchstart && !handlers.touchmove, "do not swallow a swipe on the page");
});

test("mobile bottom navigation centers the active pill on edge tabs", () => {
  const { nearestDockIndex, dockLens } = loadScriptApi();
  const boxes = slots(263.5,4);
  boxes.forEach((box, index) => {
    assert.equal(nearestDockIndex(boxes, box.center - 2), index);
    assert.equal(nearestDockIndex(boxes, box.center + 2), index);
    assert.equal(dockLens(boxes, box.center).left, box.left);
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

test("AI settings have one capture switch and keep record diagnostics under advanced settings", () => {
  const html = readPageWithAssets();
  assert.equal(html.match(/id="aiAutoTrainingCaptureBtn"/g)?.length,1);
  assert.doesNotMatch(html,/id="(?:aiTrainingIntentTriggerBtn|importRecordProtocolBtn|exportRecordProtocolBtn|recordProtocolEnabledBtn|recordProtocolList)"/);
  assert.match(html, /<details[^>]*id="recordAdvanced"[^>]*>[\s\S]*?id="recordProtocolDebugBtn"[\s\S]*?<\/details>/);
  assert.match(html, /id="recordProtocolDebugPanel"/);
  assert.match(html, /function renderRecordProtocolUi\(/);
  assert.match(html, /recordProtocolDebugPanel[\s\S]*rawModelOutput/);
});

test("one record tab opens feedback, day and saved week dialogs without retired cards", () => {
  const html = readPageWithAssets();
  assert.deepEqual(Array.from(html.matchAll(/class="tab(?: active)?" data-tab="([^"]+)"/g),m=>m[1]),["plan","library","history","tools"]);
  assert.doesNotMatch(html,/id="(?:record|aiWeeklySummaryDraftCard|aiWeeklySummaryDraftContent|refreshAiWeeklyDraftBtn|aiNaturalLogInput|aiParseLogBtn|te-session-card|te-saved-entries)"/);
  assert.match(html,/id="calendarGrid"[\s\S]*id="openWeeklyFeedbackBtn"[\s\S]*id="weeklyHistoryCollapseBtn"[\s\S]*id="weeklyHistoryBody"/);
  for(const id of ["weeklyFeedbackModal","calendarDayModal","historyRecordModal"]){
    assert.ok(html.includes('<dialog id="'+id+'" class="record-dialog"'));
  }
});

test("the first cloud backup is a single full-width button between paired rows",()=>{
  const html=readPageWithAssets();
  assert.equal((html.match(/id="cloudLegacyBackupBtn"/g)||[]).length,1);
  assert.match(html,/id="cloudRestoreBtn"[^>]*>[^<]*<\/button>\s*<\/div>\s*<button class="btn-outline full" id="cloudLegacyBackupBtn" type="button" hidden>导出首次同步前的本机备份<\/button>\s*<div class="tool-row">\s*<button[^>]*id="cloudAutoSyncBtn"/);
  assert.match(html,/\.full\s*\{\s*width:\s*100%/);
});

test("offline page fallback never supplies HTML for Apple Health downloads", async () => {
  const origin = "https://test.invalid";
  const listeners = {};
  const self = {
    location: { origin, href: origin + "/-/sw.js" },
    addEventListener(type, callback) { listeners[type] = callback; }
  };
  const caches = { match: async key => key === "./index.html" ? "<html>" : undefined };
  const fetch = async () => { throw Error("offline"); };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "sw.js"), "utf8"), { self, URL, caches, fetch });
  function navigate(file) {
    let result;
    const request = { method: "GET", mode: "navigate", url: origin + "/-/" + file };
    listeners.fetch({ request, respondWith(promise) { result = promise; } });
    return result;
  }
  assert.equal(await navigate(""), "<html>");
  for (const file of ["TrainingHealth.shortcut", "TrainingHealth.zip?v=1", "mcp.html", "mcp.html?readonly=1"]) {
    assert.equal(await navigate(file), undefined);
  }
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
