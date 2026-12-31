const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const { buildFunctionalHtml } = require("../scripts/generate-liquid-glass-functional");
const { readAppScripts } = require("./webapp-sources");

const ROOT = path.resolve(__dirname, "..", "..");
const INDEX_HTML = path.join(ROOT, "index.html");
const LIQUID_GLASS_FUNCTIONAL_HTML = path.join(ROOT, "index-liquid-glass-functional.html");

function collectHtmlIds(html) {
  return new Set(Array.from(html.matchAll(/\bid="([^"]+)"/g), (match) => match[1]));
}

function runtimeAssets(html) {
  const manifest = html.match(/<script id="trainingRuntimeAssets" type="application\/json">([\s\S]*?)<\/script>/);
  assert.ok(manifest, "missing trainingRuntimeAssets");
  return JSON.parse(manifest[1]);
}

function scriptSources(html) {
  const direct = Array.from(html.matchAll(/<script src="([^"]+)"/g), match => match[1]);
  return [...direct, ...runtimeAssets(html).scripts];
}

test("liquid glass functional UI copy preserves the production feature surface", () => {
  assert.ok(fs.existsSync(LIQUID_GLASS_FUNCTIONAL_HTML), "functional liquid-glass UI copy should exist");
  const production = fs.readFileSync(INDEX_HTML, "utf8");
  const liquid = fs.readFileSync(LIQUID_GLASS_FUNCTIONAL_HTML, "utf8");
  assert.equal(liquid, buildFunctionalHtml(production), "functional liquid-glass UI copy should be generated from index.html");
  assert.deepEqual(scriptSources(liquid), scriptSources(production));
  assert.ok(scriptSources(liquid).some(src => src.startsWith("./training-app.js?")));
  const productionIds = collectHtmlIds(production);
  const liquidIds = collectHtmlIds(liquid);
  const missingIds = Array.from(productionIds).filter((id) => !liquidIds.has(id));

  assert.deepEqual(missingIds, [], "new UI copy should keep every production DOM id so existing JS wiring still works");
  const scripts = readAppScripts();
  [
    "const APP_VERSION",
    "function processRecordCandidates(",
    "function renderRecordProtocolUi(",
    "function handleCharacterTrainingCapture(",
    "function startTrainingSession(",
    "function renderCalendar(",
    "function renderPlan(",
    "function callAiCoach("
  ].forEach((marker) => assert.ok(scripts.includes(marker), `shared scripts should include ${marker}`));
  assert.match(liquid, /data-liquid-glass-functional-ui/);
  assert.match(liquid, /--lgf-surface/);
  assert.match(liquid, /max-width:1180px !important/);
  assert.match(liquid, /safe-area-inset-bottom/);
  assert.match(liquid, /100svh/);
  assert.doesNotMatch(liquid, /data-liquid-glass-structure/);
  assert.doesNotMatch(liquid, /class="lgf-workbench"/);
  assert.doesNotMatch(liquid, /data-lgf-tab-target=/);
  assert.doesNotMatch(liquid, /data-lgf-open-ai/);
  assert.doesNotMatch(liquid, /\.tabs\s*\{[\s\S]*?position:fixed !important/);
  assert.doesNotMatch(liquid, /\.tab\s*\{[\s\S]*?min-height:48px !important/);
  assert.match(liquid, /#plan\.section\.active[\s\S]*grid-template-columns/);
  assert.match(liquid, /#library\.section\.active\s*\{[\s\S]*grid-template-columns:1fr/);
  assert.match(liquid, /:where\(html\[data-liquid-glass-functional-ui\]\) #library\.section\.active/,
    "the alternate layout must allow the compact two-column library to override its defaults");
  assert.doesNotMatch(liquid, /#library\.section\.active > \.card:first-child\s*\{[\s\S]*display:grid/);
  assert.match(liquid, /#tools\.section\.active\s*\{[\s\S]*grid-template-columns:1fr/);
});

const glassStyle = "./training-glass.css?v=11";
const glassModule = "./training-glass.js?v=14";
const vendor = "./vendor/moerat-0.1.0/";

// Follow the emitted files, including the lazy capture and worker imports.
// Preserve query strings because the offline cache matches the entire URL.
function glassAssets(entry) {
  const assets = new Map();
  const base = "https://local.invalid/training/";
  function visit(url) {
    if (assets.has(url)) return;
    const file = url.split("?")[0];
    const css = file.endsWith(".css");
    const source = fs.readFileSync(path.join(ROOT, file), "utf8");
    assets.set(url, source);
    const imports = css
      ? /@import\s+(?:url\(\s*)?["']?([^"'\s)]+)/g
      : /\b(?:from\s+|import\s*(?:\(\s*)?)["']([^"'\s]+)["']/g;
    for (const [, specifier] of source.matchAll(imports)) {
      const asset = new URL(specifier, new URL(url, base));
      assert.ok(asset.href.startsWith(base), url + " must load a local dependency: " + specifier);
      visit("./" + asset.href.slice(base.length));
    }
  }
  visit(entry);
  return assets;
}

test("both entry points share the glass stylesheet and keep the optional module outside the startup queue", () => {
  for (const file of [INDEX_HTML, LIQUID_GLASS_FUNCTIONAL_HTML]) {
    const html = fs.readFileSync(file, "utf8");
    const { styles, scripts } = runtimeAssets(html);
    assert.ok(styles.includes(glassStyle), file + " must load " + glassStyle);
    assert.ok(!scripts.some(src => src.split("?")[0] === "./training-glass.js"), file + " must not gate startup on glass effects");
    const modules = html.match(/<script\b[^>]*\btype="module"[^>]*>/g) || [];
    assert.ok(modules.some(tag => tag.includes('src="' + glassModule + '"')), file + " must include the glass module");
  }
});

test("support pages load the same glass stylesheet and module directly", () => {
  for (const file of ["apple-health.html", "cloud-check.html", "mcp.html"]) {
    const html = fs.readFileSync(path.join(ROOT, file), "utf8");
    const links = html.match(/<link\b[^>]*\brel="stylesheet"[^>]*>/g) || [];
    assert.ok(links.some(tag => tag.includes('href="' + glassStyle + '"')), file + " must load " + glassStyle);
    const modules = html.match(/<script\b[^>]*\btype="module"[^>]*>/g) || [];
    assert.ok(modules.some(tag => tag.includes('src="' + glassModule + '"')), file + " must load " + glassModule);
  }
});

test("control enhancements use solid fills and preserve the plan's dark primary buttons", () => {
  const glass = [...glassAssets(glassStyle).values()].join("\n").replace(/\/\*[\s\S]*?\*\//g, "");
  const plan = fs.readFileSync(path.join(ROOT, "training-plan.css"), "utf8");
  assert.doesNotMatch(glass, /gradient\s*\(/i, "control enhancements must not introduce gradients");
  assert.match(glass, /\bbutton\b[^{}]*\{[^{}]*background-image\s*:\s*none\s*!important/);
  assert.doesNotMatch(glass, /--dark-glass-surface\s*:/, "the shared palette belongs to training-plan.css");
  const dark = Array.from(plan.matchAll(/--dark-glass-surface\s*:\s*([^;}]+)/g), m => m[1].replace(/\s/g, ""));
  assert.deepEqual(dark, ["rgba(31,41,55,.88)", "#1f2937"], "preserve both normal and reduced-transparency colors");
  assert.match(plan, /\.btn\s*(?:,[^{}]*)?\{[^{}]*--surface\s*:\s*var\(\s*--dark-glass-surface\s*\)/);
});

test("the service worker precaches every local glass dependency, including lazy chunks", async () => {
  const cached = new Set();
  const handlers = {};
  const self = { addEventListener: (name, fn) => { handlers[name] = fn; }, skipWaiting() {} };
  const caches = { open: async () => ({ addAll: async urls => urls.forEach(url => cached.add(url)) }) };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "sw.js"), "utf8"), { self, caches, URL });
  const pending = [];
  handlers.install({ waitUntil: promise => pending.push(promise) });
  await Promise.all(pending);

  const modules = glassAssets(glassModule);
  assert.ok(modules.has(vendor + "index.js?v=5"), "the app must import the full engine");
  const expected = [...glassAssets(glassStyle).keys(), ...modules.keys()];
  const installed = [...cached].filter(url => /^\.\/(?:training-glass\.|glass-)/.test(url) || url.startsWith(vendor));
  assert.deepEqual(installed.sort(), expected.sort(), "precache must match actual imports, including their versions");
  assert.match(fs.readFileSync(path.join(ROOT, vendor, "LICENSE"), "utf8"), /MIT License/i);
});

test("the shipped WebGL worker covers fractional viewport edges and keeps custom pills flat", () => {
  const modules = glassAssets(vendor + "index.js");
  const worker = [...modules.values()].find(source => source.includes("new Worker("));
  assert.ok(worker && worker.includes("webgl2") && worker.includes("OffscreenCanvas"), "missing WebGL2 worker");
  assert.ok([...modules.keys()].some(url => url.startsWith(vendor + "chunks/capture-")), "missing DOM capture");
  // Rounding either dimension down leaves the last frost tiles unpainted at fractional DPR.
  const dimensions = worker.match(/\.viewport;[^;]*;[^;]*this\.maxTexture\/[^;]+;/)?.[0] || "";
  assert.equal(dimensions.match(/Math\.ceil\(/g)?.length, 2, "round both texture dimensions up");
  assert.match(worker, /\(uShapeTint\[i\]\.a>0\.0\|\|uOptics\.x>0\.5\)\?1\.0:/,
    "skip the vertical lighting gradient for an explicit pill tint");
});

test("a fixed child canvas keeps its margins on short library pages", () => {
  const graph = glassAssets(glassModule);
  const scene = [...graph.values()].find(source => source.includes("copyByRegion:"));
  // Only sibling canvases get a mirror style. A child of the fixed dock
  // must skip both document edge trims even when its mirror is null.
  assert.match(scene, /if \(\w+\.computedStyle\?\.position !== "fixed"\) \{\s*let [^\n]*\.clientWidth[\s\S]{0,250}\.clientHeight/);
  const css = fs.readFileSync(path.join(ROOT, "training-app.css"), "utf8");
  assert.match(css, /\.exercise-library-list\s*\{[^}]*overscroll-behavior-y:contain/);
  assert.match(css, /html:has\(#library\.active\)\s*\{[^}]*overscroll-behavior-y:none/);
});

test("iOS rails present separate regions even before the first label capture is ready", () => {
  const graph = glassAssets(glassModule);
  const scene = [...graph.values()].find(source => source.includes("copyByRegion:"));
  assert.match(scene, /copyByRegion:\s*\w+\.options\.labelsInGlass/);
  assert.match(scene, /labelsAfter = performance\.now\(\) \+ 120/);
  assert.match(scene, /performance\.now\(\) >= \w+\.labelsAfter/);
  const bundle = [...graph.values()].find(source => source.includes("new Worker("));
  assert.match(bundle, /this\.open\([^)]*\.surface\.copyByRegion\)/);
  // Run the actual worker's presentation methods, without a GPU. The two
  // rails exceed the iOS direct-transfer threshold and share one snapshot.
  const methods = [["open","detach"],["present","discard"],["copy","resize"]].map(([name,next]) => {
    const start = bundle.indexOf("}" + name + "(") + 1;
    const end = bundle.indexOf("}" + next + "(", start) + 1;
    assert.ok(start && end > start, "missing renderer method " + name);
    return bundle.slice(start, end);
  });
  const renderer = vm.runInNewContext("({" + methods.join(",") + "})", { performance });
  renderer.desynchronized = true;
  const draws = [];
  const rail = (name, width, y) => {
    const canvas = {
      getContext(type, opts) {
        assert.equal(type, "2d", name + " must never take another rail's entire bitmap");
        assert.equal(opts.desynchronized, false);
        return { drawImage(image, ...args) { draws.push([name, image.id, ...args]); } };
      }
    };
    const slot = { canvas };
    renderer.open(slot, width * 300, true);
    return { slot, width, height:300, x:0, y, dx:0, dy:0, canvasWidth:width, canvasHeight:300 };
  };
  let closed = 0;
  const copies = [rail("plan", 1040, 0), rail("tabs", 930, 300)];
  for (const id of [1, 2]) {
    renderer.pictures = [{ bitmap:{ id, close() { closed++; } }, copies }];
    renderer.present();
    assert.deepEqual(draws.splice(0), [
      ["plan", id, 0,0,1040,300,0,0,1040,300],
      ["tabs", id, 0,300,930,300,0,0,930,300]
    ]);
  }
  assert.equal(closed, 2);
  const panel = { canvas:{ getContext(type) { return { type }; } } };
  renderer.open(panel, 1040 * 900, false);
  assert.equal(panel.direct.type, "bitmaprenderer", "preserve fast presentation for large panels");
});

function mockDom(t, dom) {
  for (const [name, value] of Object.entries(dom)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true });
    t.after(() => previous ? Object.defineProperty(globalThis, name, previous) : delete globalThis[name]);
  }
}

test("the browser entry links all adapter exports without starting capture on the pairing page", async t => {
  const document = Object.assign(new EventTarget(), {
    body: { hasAttribute: () => false },
    querySelector: selector => selector.includes("#summary") ? {} : null
  });
  mockDom(t, { document, window: new EventTarget(), matchMedia: () => new EventTarget() });
  await import("../../training-glass.js");
});

test("touch holds leave solid buttons in their hit boxes and keep mouse and keyboard feedback", async t => {
  const document = new EventTarget(), window = new EventTarget();
  mockDom(t, { document, window, matchMedia: () => new EventTarget(), cancelAnimationFrame() {} });
  const { installPress } = await import("../../glass-press.js");
  let pressed = false, starts = 0;
  const el = {
    closest: () => el, matches: selector => selector.split(",").includes("button"),
    getBoundingClientRect: () => ({ left:0, top:0, width:44, height:44 }),
    setAttribute() { pressed = true; }, removeAttribute() { pressed = false; },
    style: { removeProperty() {} }
  };
  const reset = installPress(() => ({ animate() { starts++; }, requestFrame() {} }));
  function send(type, pointerType) {
    const event = new Event(type, { cancelable: true });
    Object.defineProperty(event, "target", { value:el });
    Object.assign(event, { pointerType, isPrimary:true, button:0, clientX:22, clientY:22, key:"Enter" });
    if (pointerType) event.pointerId = 1;
    document.dispatchEvent(event);
    assert.equal(event.defaultPrevented, false, "press effects must not take over scrolling or clicks");
  }
  for (const source of ["touch", "pen"]) {
    send("pointerdown", source);
    assert.equal(pressed, false, source + " must not create a floating press layer");
    assert.equal(starts, 0);
  }
  send("pointerdown", "mouse");
  assert.equal(pressed, true);
  reset();
  send("keydown");
  assert.equal(pressed, true);
  reset();
  assert.equal(starts, 2);
});

test("rail and switch paint stays inside rounded bounds without shrinking the drag targets", () => {
  const css = fs.readFileSync(path.join(ROOT,"training-glass.css"),"utf8");
  assert.match(css,/body button\.wo-switch\[data-lg-switch\]\s*\{[^}]*clip-path:\s*inset\(0 round 999px\)/);
  assert.doesNotMatch(css,/button[^{}]*:active\s*\{[^{}]*scale:\s*1\.0*[1-9]/);
  const app = fs.readFileSync(path.join(ROOT,"training-app.css"),"utf8");
  assert.match(app,/\.exercise-library-list\s*\{[^}]*scrollbar-gutter:\s*stable/);
  const compact = app.slice(app.indexOf("@media (min-width:480px) and (max-height:475px)"),app.indexOf(".exercise-library-entry{"));
  assert.match(compact,/#exerciseLibraryBody \.te-toolbar\s*\{[^}]*grid-column:\s*2/);
  assert.match(compact,/\.exercise-library-list\s*\{[^}]*--row-count:\s*1/);
  assert.match(compact,/\.exercise-library-list\s*\{[^}]*--row-size:\s*62px/);
});

test("glass labels stay in the lifted lens without masks or colour inversion", () => {
  const read = f => fs.readFileSync(path.join(ROOT,f),"utf8");
  const dock = read("glass-docks.js"), css = read("training-glass.css");
  assert.match(dock,/labelsInGlass:\s*true,\s*steady:\s*true/);
  assert.doesNotMatch(css + dock,/data-lg-guard|data-lg-moving|mix-blend-mode:\s*(difference|darken)/);
  assert.doesNotMatch(read("training-glass.js").match(/const privateContent = (.*);/)[1],/\.tab\b|\.day-window|\.view-tab/);
  assert.match(css,/body \[data-lg-segmented\]\s*\{[^}]*clip-path:\s*inset\(-10px round 999px\)/,"protect nearby controls even before the first bitmap");
  assert.match(css,/body \.tabs > \.tab[^{]*\{[^}]*transition:none/,"no color tween on cold taps");
  assert.match(css,/body :is\(\.tabs,\.day-tabs,\.view-switch\)\[data-lg-entered\][^{]*\{[^}]*background:transparent !important/);
  assert.match(css,/canvas\[data-lg-canvas\][^{]*\{[^}]*pointer-events:none[^}]*z-index:-1/);
  // The fallback pill stays centered and visible until the labels are ready.
  assert.match(css,/\.tracking > \[data-lens\]\s*\{[^}]*scale:1 1\.08/);
  assert.match(css,/\[data-lg-segmented\]:not\(\[data-lg-labels\],\[data-lg-lifted\]\) > canvas\[data-lg-canvas\]\s*\{[^}]*opacity:0/);
  assert.match(css,/\[data-lg-segmented\]:is\(\[data-lg-labels\],\[data-lg-lifted\]\) > \[data-lens\]\s*\{[^}]*visibility:hidden/);
  const scene=[...glassAssets(glassModule).values()].find(source=>source.includes("copyByRegion:"));
  assert.match(scene,/copyByRegion:\s*\w+\.options\.labelsInGlass\s*\|\|\s*\w+\.options\.steady/);
});

test("sheet headers keep the close target and focus ring above scrolling content", () => {
  const read = f => fs.readFileSync(path.join(ROOT,f),"utf8");
  const shared=read("training-glass.css");
  assert.match(shared,/\.te-sheet > :is\(\.te-sheet-head,\.te-sheet-foot\)\s*\{[^}]*z-index:\s*1\b/);
  assert.match(shared,/\.te-sheet > \.te-sheet-body\s*\{[^}]*z-index:\s*0\b/);
  const focus=shared.match(/body :is\([^)]*button[^)]*\):focus-visible\s*\{\s*outline:(\d+)px solid var\(--control-focus\); outline-offset:(\d+)px/);
  const ring=Number(focus[1])+Number(focus[2]);
  assert.ok(ring>=4,"preserve keyboard focus");
  const styles=read("training-enhancements.css");
  assert.match(styles,/button\.wo-round\{width:44px;height:44px/);
  for(const [file,owner] of [[styles,"#te-overlay[data-workout]"],[read("plan-editor.css"),"#pe-overlay"]]) {
    const inset=part=>file.split(owner+" .te-sheet-"+part+"{padding:")[1].split(";")[0].split(" ").map(v=>parseFloat(v));
    const head=inset("head")[2], body=inset("body")[0];
    assert.ok(head>=ring+1 && body>=ring+1,owner+" needs clearance on both sides of the scroll boundary");
    assert.equal(head+body,12,"keep the original gap, including on short screens");
  }
});

test("cloud verification reserves its action row without revealing hidden account buttons", () => {
  const css=fs.readFileSync(path.join(ROOT,"training-app.css"),"utf8");
  const busy = css.match(/#cloudSyncBody \.cloud-auth-row:not\(:has\(button:not\(\[hidden\]\)\)\)[^{}]+\{([^}]*)\}/);
  assert.match(busy[0],/#cloudLoginBtn\[hidden\]/);
  assert.match(busy[0],/:has\(~ #cloudFirstHint\[hidden\]\) #cloudSwitchBtn\[hidden\]/);
  assert.match(busy[1],/display:block!important;\s*visibility:hidden;\s*pointer-events:none/);
  assert.match(css,/#cloudSyncBody \.cloud-auth-row button\[hidden\]\{display:none\}/);
});

test("first library visit keeps the prepared layout while later hides skip work", () => {
  const css=fs.readFileSync(path.join(ROOT,"training-app.css"),"utf8");
  assert.match(css,/#library\.section\[inert\]:not\(\.active\)\s*\{[^}]*height:0[^}]*overflow:clip[^}]*visibility:hidden/);
  assert.match(css,/#library\[inert\]\[data-visited\]\s*\{content-visibility:hidden\}/);
  assert.doesNotMatch(css,/\.exercise-library-entry\s*\{[^}]*content-visibility/,"do not clip the separators or estimate row heights");
  const app=readAppScripts();
  assert.match(app,/if\(name === "library"\)\{\s*section\.setAttribute\("data-visited", ""\);/);
});

test("steady rail startup survives a delayed first bitmap and stops polling if the GPU stalls", () => {
  const bundle=[...glassAssets(glassModule).values()].find(s=>s.includes("copyByRegion:"));
  const body=bundle.match(/function (\w+)\(\w+\) \{\s*if \(!\w+\.options\.steady\) return \w+\.enterPolls < 12;[^{}]*\.bitmapUntil[^{}]*\}/);
  assert.ok(body,"bounded wait must be in the shipped renderer");
  let now=100;
  const pending=vm.runInNewContext("("+body[0]+")",{performance:{now:()=>now}});
  const rail={options:{steady:true},enterPolls:0,bitmapUntil:0,labelsAfter:0};
  assert.equal(pending(rail),true);
  now+=145;
  rail.enterPolls=21;
  assert.equal(pending(rail),true,"a 144 Hz display can exceed twelve polls before first paint");
  assert.equal(pending({...rail,options:{steady:false}}),false);
  now+=505;
  assert.equal(pending(rail),false,"a permanently stalled worker must go idle");
  rail.labelsAfter=now+50;
  assert.equal(pending(rail),true,"honor the touch handoff after a late delivery");
  now+=60;
  assert.equal(pending(rail),false);
});

test("the guide scrolls independently of close and focus targets clear the fixed rail", () => {
  const read=f=>fs.readFileSync(path.join(ROOT,f),"utf8");
  assert.match(read("index.html"),/scroll-padding-bottom:\s*calc\(var\(--dock-size\) \+ var\(--dock-bottom\) \+ \d+px\)/);
  const css=read("training-app.css");
  assert.match(css,/#planGuideModal > div\s*\{[^}]*flex-direction:column[^}]*overflow:hidden/);
  assert.match(css,/#planGuideModalContent\s*\{[^}]*min-height:0[^}]*overflow-y:auto[^}]*overscroll-behavior:contain/);
  assert.match(css,/#planGuideModalContent \+ div\s*\{[^}]*flex:none/);
  assert.match(read("training-ui.js"),/box\.scrollTop\s*=\s*0/);
});

test("floating navigation has no bottom mask and reserves room for scrolling to controls", () => {
  const read=f=>fs.readFileSync(path.join(ROOT,f),"utf8");
  for(const f of ["index.html","index-liquid-glass-functional.html"]){
    const html=read(f);
    assert.doesNotMatch(html,/dock-area/);
    assert.match(html,/<\/nav>\s*<section id="plan"/);
    assert.match(html,/scroll-padding-bottom:calc\(var\(--dock-size\) \+ var\(--dock-bottom\) \+ 10px\)/);
    assert.match(html,/\.tabs\s*\{\s*position:fixed/);
  }
  assert.doesNotMatch(read("training-controls.js"),/installDockBoundary|\.clipPath\s*=/);
  assert.match(read("training-app.css"),/\.te-muscle-list\s*\{[^}]*100dvh - var\(--dock-size\) - var\(--dock-bottom\)/);
});

test("switch thumb retains a visible face when the renderer goes white", () => {
  const source=fs.readFileSync(path.join(ROOT,"glass-switch.js"),"utf8");
  const fn=source.match(/function faceOpacity\(progress\) \{[^}]+\}/)?.[0];
  assert.ok(fn);
  const face=vm.runInNewContext("("+fn+")");
  assert.equal(face(0),1);
  for (const t of [.1,.5,1,1.15]) assert.ok(face(t)>=.6&&face(t)<1);
  const css=fs.readFileSync(path.join(ROOT,"training-glass.css"),"utf8");
  assert.match(css,/\[data-lg-thumb-stage\]\s*\{[^}]*mix-blend-mode:multiply/);
  const bound=source.match(/function thumbOffset\(offset, travel, rtl\) \{[^}]+\}/)?.[0];
  assert.ok(bound);
  const place=vm.runInNewContext("("+bound+")");
  assert.deepEqual([-15,0,11,22,40].map(dx=>place(dx,22,false)),[0,0,11,22,22]);
  assert.deepEqual([-45,-22,-7,6].map(dx=>place(dx,22,true)),[-22,-22,-7,0]);
  assert.doesNotMatch(source,/face\.style\.inset|scale\(\$\{r\.width/);
  assert.match(source,/ahead\?\.plan\(f => \(\{ opacity: String\(faceOpacity\(f.progress\)\)/);
});

test("dock gestures lift a clear lens above the dark pill and respect cancellation", async t => {
  const { mountDock } = await import("../../glass-docks.js");
  // Give the real adapter and spring engine fixed DOM measurements. Record the
  // shapes sent to the renderer without requiring a GPU in the Node test suite.
  let resize;
  class Observer { observe() {} disconnect() {} }
  class Resize extends Observer { constructor(fn){ super(); resize=fn; } }
  mockDom(t, {
    window: new EventTarget(), devicePixelRatio: 1.25, ResizeObserver: Resize, MutationObserver: Observer,
    getComputedStyle: () => ({ getPropertyValue: key => key === "--dark-glass-surface" ? "rgba(31,41,55,.88)" : "" })
  });
  for (const tabBar of [true, false]) {
    let active = 0, draw, shapes, width = 300;
    const buttons = [5, 105, 205].map((left, i) => ({
      classList: { contains: name => name === "active" && i === active },
      getBoundingClientRect: () => ({ left:5+i*width/3, top: 5, width:width/3-10, height: 50 })
    }));
    const events = {};
    const state = new Set();
    const nav = {
      append() { assert.fail("do not cover the optical surface with a second pill"); },
      classList: { contains: name => state.has(name) },
      setAttribute() {}, removeAttribute() {},
      matches: selector => selector === ".tabs" && tabBar, get offsetWidth(){ return width; }, offsetHeight: 60,
      getBoundingClientRect: () => ({ left: 0, top: 0, width, height: 60 }),
      querySelectorAll: () => buttons, querySelector: selector => selector === "[data-lens]" ? {} : null,
      addEventListener: (type, handler) => { events[type] = handler; }
    };
    const unmount = mountDock(nav, {
      addSurface(nav, options) {
        assert.equal(options.labelsInGlass,true);
        assert.equal(options.steady,true);
        assert.ok(options.bleed >= 14 && options.bleed <= 24, "bound the canvas but leave room for the lifted lens");
        return { update() {}, remove() {}, setShapes(next) { shapes = next; } };
      },
      animate(fn) { draw = fn; return () => {}; }, requestFrame() {}
    });
    const send = (type, clientX, clientY = 30, pointerType = "mouse", index = 0, timeStamp) => events[type]({
      target: { closest: () => buttons[index] }, pointerId: 1, isPrimary: true, button: 0, clientX, clientY, pointerType, timeStamp
    });
    let now = performance.now();
    function advance() {
      for (let i = 0; i < 90; i++) draw(now += 1000 / 60, 1 / 60);
      return Object.fromEntries(shapes.map(shape => [shape.role, shape]));
    }
    function checkCorners(edge) {
      const { body, pill } = advance();
      assert.deepEqual(body.selectionColor,[1,1,1,1],"white ink on the selected segment");
      const side = edge === "left" ? pill.rect.x : body.rect.width - pill.rect.x - pill.rect.width;
      const top = pill.rect.y, bottom = body.rect.height - pill.rect.y - pill.rect.height;
      for (const inset of [side,top,bottom]) assert.ok(Math.abs(inset - 5) < .01, edge + " inset " + inset);
      assert.ok(Math.abs(body.radii[0] - pill.radii[0] - top) < .01, "concentric capsule ends");
    }
    checkCorners("left");
    if (tabBar) {
      // Test the live gesture, not just the resting shape 90 frames later.
      for(const hz of [60,120]){
        const dt=1/hz, steps=Math.round(.3*hz);
        const current=()=>shapes.find(s=>s.role==="pill").rect;
        const center=()=>current().x+current().width/2;
        state.add("tracking");
        send("pointerdown",60,30,"touch");
        state.add("dragging");
        let peak=0;
        for(let i=1;i<=steps;i++){
          const dx=200*i/steps;
          send("pointermove",60+dx,30,"touch");
          draw(now+=1000*dt,dt);
          peak=Math.max(peak,Math.abs(center()-50-dx));
        }
        assert.ok(peak<.1,hz+"Hz dragged center error "+peak);
        const lens=shapes.find(s=>s.role==="lens");
        assert.ok(lens.lift>.9 && lens.magnify>1.1);
        assert.ok(Math.abs(lens.rect.x+lens.rect.width/2-center())<.1);
        state.clear();
        active=2;
        send("pointerup",260,30,"touch");
        draw(now+=1000*dt,dt);
        assert.ok(Math.abs(center()-250)<1,"snap back on release at "+hz+"Hz");
        state.add("tracking");
        send("pointerdown",250,30,"touch",2);
        draw(now+=1000*dt,dt);
        assert.ok(Math.abs(center()-250)<1,"a fast second press exposed the old spring");
        state.clear();
        send("pointerup",250,30,"touch",2);
        checkCorners("right");
        state.add("tracking");state.add("dragging");
        send("pointerdown",250,30,"touch",2);
        send("pointermove",105,30,"touch",2);
        draw(now+=1000*dt,dt);
        assert.ok(Math.abs(center()-105)<.1);
        send("pointermove",228,30,"touch"); // queued but never drawn
        state.clear();
        send("pointercancel",228,30,"touch");
        draw(now+=1000*dt,dt);
        assert.ok(center()>=105 && center()<130,"cancel must start at the visible position");
        checkCorners("right");
        state.add("tracking");state.add("dragging");
        send("pointerdown",250,30,"touch",2);
        send("pointermove",192,30,"touch",2);
        draw(now+=1000*dt,dt);
        width=195;resize();state.clear();
        send("lostpointercapture",192,30,"touch");
        draw(now+=1000*dt,dt);
        assert.ok(Math.abs(center()-162.5)<1,"resize must drop stale drag coordinates");
        width=300;resize();
        checkCorners("right");
        active=0;
        send("pointerdown",50);
        send("pointerup",50);
        checkCorners("left");
      }
      // Timestamped touch samples exercise the bounded worker lead. It may
      // never change the release index, drift on hold, or lead a reversal.
      state.add("tracking");state.add("dragging");
      send("pointerdown",50,30,"touch",0,now);
      const sweep=x=>{
        send("pointermove",x,30,"touch",0,now+=8);
        draw(now,.008);
        const pill=shapes.find(s=>s.role==="pill").rect;
        return pill.x+pill.width/2;
      };
      for(const x of [62,74,86,98,110,122,134,146]){
        const at=sweep(x);
        assert.ok(at>=x-.01 && at<=x+2.01,"worker lead exceeds two pixels");
      }
      assert.ok(Math.abs(sweep(137)-137)<.01,"reverse stops prediction");
      sweep(129);sweep(121);
      draw(now+=32,.032);
      const held=shapes.find(s=>s.role==="pill").rect;
      assert.ok(Math.abs(held.x+held.width/2-121)<.01,"held lens must return to exact position");
      state.clear();send("pointercancel",121,30,"touch");
      checkCorners("left");
      state.add("tracking");
      send("pointerdown", 50, 30, "touch");
      send("pointermove", 54, 28, "touch");
      state.clear(); // The app chose vertical scrolling, capture loss is still queued.
      send("pointermove", 145, -185, "touch");
      checkCorners("left");
      assert.ok(!advance().lens?.lift, "vertical swipes must release the glass immediately");
      send("lostpointercapture", 145, -185, "touch");
    }
    state.add("tracking");
    send("pointerdown", 50, 30, "touch");
    advance();
    state.clear();
    send("pointermove", 95, -105, "touch");
    assert.ok(!advance().lens?.lift, "a vertical scroll must not leave a lifted lens while capture loss is pending");
    send("lostpointercapture", 95, -105, "touch");
    send("pointerdown", 50);
    send("pointermove", 250);
    const { body, pill, lens } = advance();
    assert.ok(lens.lift > 0 && lens.magnify > 1 && lens.rect.x > 150);
    assert.equal(lens.tint, null, "the lens must not tint the white labels");
    assert.deepEqual(body.selectionColor, [1, 1, 1, 1]);
    assert.deepEqual(pill.tint, [31 / 255, 41 / 255, 55 / 255, .88]);
    send("pointercancel", 250);
    for(let j=0;j<54;j++) draw(now+=1000/144,1/144);
    const restored=shapes.find(s=>s.role==="pill").rect;
    assert.ok(Math.abs(restored.x+restored.width/2-50)<1,"cancel must restore the center within 375 ms");
    assert.ok(advance().pill.rect.x < 10, "cancel must restore the previous selection");
    send("pointerdown", 50);
    send("pointermove", 250);
    active = 2; // Navigation is committed by the application, not by the renderer.
    send("pointerup", 250);
    assert.ok(advance().pill.rect.x > 190, "the lens must settle over the newly active tab");
    checkCorners("right");
    unmount();
  }
});

test("home screen counters isolate the first committed gesture and recent swipe bursts", async () => {
  assert.match(readAppScripts(),/mainDock = createLiquidDock\([^\n]+\n\s*if\(document\.body\.classList\.contains\("ios-standalone"\)\) installTabSmoothnessCheck\(tabs, \$\("tabSmoothness"\)\)/);
  const node = () => ({
    children: [], listeners: {}, attributes: new Set(),
    appendChild(el) { this.children.push(el); },
    addEventListener(name, fn) { this.listeners[name] = fn; },
    setAttribute(name) { this.attributes.add(name); },
    hasAttribute(name) { return this.attributes.has(name); },
    emit(name, props = {}) {
      this.listeners[name]({isTrusted:true, isPrimary:true, button:0, pointerId:7, target:{closest:() => this}, ...props});
    }
  });
  let now = 0, id = 0, page = "plan", canvas, clipboard;
  const frames = new Map(), nav = node(), host = node(), window = node(), document = node();
  nav.querySelector = selector => selector === ".tab.active" ? {dataset:{tab:page}} : canvas;
  document.createElement = node;
  host.hidden = true;
  // No storage, layout, fetch or training APIs are available to the observer.
  const ctx = {window, document, performance:{now:() => now},
    navigator:{clipboard:{writeText:text => {clipboard = text;}}},
    requestAnimationFrame(fn) { frames.set(++id,fn); return id; },
    cancelAnimationFrame(key) { frames.delete(key); }
  };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT,"training-controls.js"),"utf8"),ctx);
  ctx.installTabSmoothnessCheck(nav,host);
  assert.equal(host.hidden,false);
  const [,first,rapid,,row] = host.children, [reset,copy] = row.children;
  function frame(ms = 16) {
    assert.equal(frames.size,1,"only one sampling loop may run");
    const [fn] = frames.values();
    frames.clear();
    fn(now += ms);
  }
  function release(name) {
    page = name;
    nav.emit("pointerup");
    nav.emit("lostpointercapture");
  }
  function settle() {
    for(let i=0; i<24 && frames.size; i++) frame();
    assert.equal(frames.size,0);
  }
  nav.emit("pointerdown",{isTrusted:false});
  assert.equal(frames.size,0);
  for(const cancel of ["pointercancel","lostpointercapture"]){
    nav.emit("pointerdown"); frame(); nav.emit(cancel);
    assert.equal(frames.size,0);
  }
  nav.emit("pointerdown"); frame(); release("plan");
  assert.equal(frames.size,0);
  nav.emit("pointerdown"); frame();
  canvas = {width:300,height:65};
  nav.setAttribute("data-lg-entered");
  nav.setAttribute("data-lg-labels");
  release("tools"); frame(45);
  nav.setAttribute("data-lg-fallback"); frame();
  nav.attributes.delete("data-lg-fallback");
  canvas = {...canvas}; settle();
  assert.equal(first.textContent,"","keep the closed report idle");
  host.open = true; host.emit("toggle");
  assert.match(first.textContent,/1 次切页.*最长 45\.0 毫秒.*超过 25 毫秒 1\//);
  assert.match(first.textContent,/未就绪 1 帧.*兜底 1 帧.*中断 1 帧.*画布更换 1 次/);
  const original = first.textContent;
  for(const name of ["library","plan","history"]){
    now += 900;
    nav.emit("pointerdown"); frame(); release(name); settle();
  }
  assert.match(rapid.textContent,/暂无/);
  now += 900;
  for(const name of ["plan","library","tools"]){
    nav.emit("pointerdown"); frame(); release(name); frame();
  }
  settle();
  assert.equal(first.textContent,original);
  assert.match(rapid.textContent,/3 次切页.*最长 16\.0 毫秒/);
  await copy.onclick();
  assert.equal(clipboard,original+"\n"+rapid.textContent);
  reset.onclick();
  nav.emit("pointerdown"); frame(); window.emit("blur");
  nav.emit("pointerdown"); frame(); document.emit("visibilitychange");
  nav.emit("pointerdown"); frame(3100);
  assert.equal(frames.size,0);
  assert.ok(copy.disabled);
  assert.match(first.textContent,/暂无/);
  nav.emit("pointerdown"); now += 150; release("plan"); frame(10); settle();
  assert.match(first.textContent,/最长 160\.0 毫秒.*超过 25 毫秒 1\//,"count a blocked first callback");
});

test("rail shaders warm once after a successful boot without reading the page or delaying dismissal", async () => {
  const source = fs.readFileSync(path.join(ROOT,"training-glass.js"),"utf8").replace(/^import .*;$/gm,"");
  function boot({ native = false, contrast = false } = {}){
    let starting = true, leaving = false, update, resolveModule;
    const counts = { loads:0, workers:0, scenes:0 };
    const cover = { classList:{ contains:name => name === "leaving" && leaving } };
    const body = { hasAttribute:() => starting, matches:() => false, querySelectorAll:() => [] };
    const context = {
      document:{body, querySelector:s => s === "#trainingBoot" ? cover : native && s.includes("#summary") ? {} : null},
      matchMedia:() => ({matches:contrast,addEventListener(){}}),
      installPress:() => () => {},
      loadRenderClient:() => { counts.loads++; return new Promise(resolve => { resolveModule = resolve; }); },
      createGlassScene:() => { counts.scenes++; return {}; },
      IntersectionObserver:class {},
      MutationObserver:class {
        constructor(fn){ this.fn = fn; }
        observe(el, options){ if(el === cover || options.attributeFilter) update = this.fn; }
        disconnect(){}
      }
    };
    vm.runInNewContext(source,context);
    return { counts, fade(){ leaving = true; update(); }, dismiss(){ starting = false; update(); },
      async load(){ resolveModule({warmRenderWorker(){ counts.workers++; }}); await Promise.resolve(); } };
  }
  const normal = boot();
  assert.deepEqual(normal.counts,{loads:0,workers:0,scenes:0});
  normal.fade(); normal.fade(); await normal.load();
  assert.deepEqual(normal.counts,{loads:1,workers:1,scenes:0});
  normal.dismiss();
  assert.equal(normal.counts.scenes,1);
  const slow = boot();
  slow.fade(); slow.dismiss(); await slow.load();
  assert.deepEqual(slow.counts,{loads:1,workers:0,scenes:1});
  const reduced = boot();
  reduced.dismiss();
  assert.deepEqual(reduced.counts,{loads:0,workers:0,scenes:1});
  for(const opts of [{native:true},{contrast:true}]){
    const skipped = boot(opts);
    skipped.fade(); skipped.dismiss();
    assert.deepEqual(skipped.counts,{loads:0,workers:0,scenes:0});
  }
});

test("the shipped renderer queues both rail states and dispersion without guessing menu work", () => {
  const graph = glassAssets(glassModule);
  const client = [...graph.values()].find(source => source.includes("new Worker("));
  assert.match(client,/as warmRenderWorker/);
  assert.match(client,/this\.begin\(this\.resolve\(\w+\.Pills\)\),this\.begin\(this\.resolve\(\w+\.Bar\)\),this\.begin\(\w+\.TabDispersion\)/);
  const order = client.match(/function \w+\(\w+\)\{let \w+=\[\];for\(let \w+ of \w+\)[^{}]*?\.TabDispersion\);return\[\.\.\.new Set\(\w+\)\]\}/)?.[0];
  assert.ok(order,"keep speculative work limited to the installed controls");
  assert.match(order,/\.Switch/);
  assert.doesNotMatch(order,/\.(Multi|Extended|Slider)/);
});

test("cold-start glass waits for the end of a swipe burst and keeps a ready dock", () => {
  const timers = new Map();
  let tracking = true, ready = false, mounted = 0, removed = 0, changed, next = 0, delayMs;
  const nav = {
    isConnected:true, classList:{contains:key => key === "tracking" && tracking},
    matches:s => s === ".tabs" || (s.includes("data-lg-entered") && ready),
    querySelector:s => s === "[data-lens]" ? {} : null
  };
  let paint = 0, visible;
  const day = { ...nav, classList:{contains:() => false}, matches:s => s===".day-tabs,.view-switch" || s===".day-tabs", addEventListener(){}, removeEventListener(){} };
  const body = {
    matches:() => false, hasAttribute:() => false,
    querySelectorAll:s => s.split(",").includes(".tabs") ? [nav,day] : []
  };
  // Run the production observers and replace just the GPU and event sources.
  const source = fs.readFileSync(path.join(ROOT,"training-glass.js"),"utf8").replace(/^import .*;$/gm,"");
  const ctx = {
    document:{body,querySelector:s => s === ".tabs" ? nav : null},
    matchMedia:() => ({matches:false,addEventListener(){}}),
    installPress:() => () => {}, createGlassScene:() => ({destroy(){},invalidate(el){assert.equal(el,nav); retries++;}}),
    mountDock(el) { if(el===day){paint++;return ()=>paint--;}
      assert.equal(el,nav); mounted++; return () => { removed++; ready=false; }; },
    MutationObserver:class {
      constructor(fn){ this.fn = fn; }
      observe(el){ if(el === nav) changed = this.fn; }
      disconnect(){}
    },
    IntersectionObserver:class { constructor(fn){ visible=fn; } observe(){} disconnect(){} },
    setTimeout(fn,delay){ assert.ok(delay > 0); delayMs = delay; timers.set(++next,fn); return next; },
    clearTimeout(id){ timers.delete(id); }
  };
  vm.runInNewContext(source,ctx);
  visible([{target:day,isIntersecting:true}]);
  assert.equal(paint,0,"do not start a second renderer under a cold dock swipe");
  const move = value => { tracking = value; changed([{attributeName:"class"}]); };
  const resume = () => {
    move(false);
    assert.equal(timers.size,1);
    const [fn] = timers.values();
    timers.clear(); fn();
  };
  assert.equal(mounted,0,"boot completed under a pressed finger");
  move(false); move(true);
  assert.equal(timers.size,0,"a second press cancels the delayed handoff");
  resume();
  assert.equal(mounted,1);
  assert.equal(paint,1,"release must resume all visible rails");
  move(true);
  assert.equal(removed,1,"discard an unfinished first frame during the new press");
  assert.equal(paint,1,"a repeat press must preserve the in-page surface during handoff");
  resume();
  ready = true;
  move(true); move(false);
  assert.equal(paint,1,"a ready dock swipe must preserve its neighbour");
  assert.deepEqual([mounted,removed,timers.size],[2,1,0]);

  // A lost bitmap must not leave the native labels hidden for the whole hold.
  let rgba = [255,255,255,255], reads = 0, retries = 0;
  const canvas = {width:600,height:180};
  nav.querySelector = s => s === "[data-lens]" ? {} : canvas;
  nav.matches = s => s === ".tabs" || (ready && s.includes("data-lg-labels"));
  ctx.document.createElement = tag => {
    assert.equal(tag, "canvas");
    return {getContext:() => ({
      drawImage(source) { assert.equal(source,canvas); },
      getImageData() { reads++; if (!rgba) throw Error("readback disabled"); return {data:rgba}; }
    })};
  };
  function tick() {
    assert.equal(timers.size,1);
    const [fn] = timers.values();
    timers.clear(); fn();
  }
  move(true); move(false);
  assert.equal(timers.size,0,"a tap cancels the pending check");
  assert.equal(reads,0);
  move(true);
  const firstProbe = delayMs;
  assert.ok(firstProbe >= 100, "ordinary quick taps must not read pixels");
  tick();
  assert.ok(firstProbe + delayMs <= 180, "restore a failed press within 180 ms, including the retry");
  rgba = [31,41,55,255]; tick();
  assert.equal(removed,1,"a transient blank must keep the same renderer");
  move(false); move(true); tick();
  assert.equal(retries,1,"a healthy frame needs no repaint");
  assert.ok(firstProbe + delayMs >= 700, "also check the settled long press");
  tick();
  assert.equal(timers.size,0,"stop sampling after the long-press threshold");
  rgba = null;
  move(false); move(true); tick();
  assert.equal(removed,1,"unavailable canvas access is not a blank frame");
  rgba = [0,0,0,0];
  move(false); move(true); tick(); tick();
  assert.equal(removed,2,"reveal the native rail when both frames are blank");
  assert.equal(retries,2);
  assert.equal(paint,1,"other rails stay mounted");
  ready = false;
  resume();
  assert.equal(mounted,3,"retry glass after release");
  // A worker can acknowledge the very first image even if it is solid white.
  // No press should be required to get a usable rail back.
  const present = () => { ready=true; changed([{attributeName:"data-lg-labels"}]); };
  rgba=[255,255,255,255];
  present();
  assert.equal(removed,3,"reject an empty handoff before the browser paints");
  tick();
  assert.equal(mounted,4);
  present();
  assert.equal(removed,4);
  assert.equal(timers.size,0,"failed startup cannot loop on a broken GPU");
  assert.equal(paint,1,"the day renderer was never replaced");
  move(true);resume();
  rgba=[31,41,55,255];
  present();
  assert.equal(mounted,5);
  assert.equal(removed,4,"successful handoff retains the full glass effect");
  const atRest=reads;
  // The backdrop walker temporarily restores the DOM ink on every capture.
  // This is not a new canvas handoff.
  for(let i=0;i<8;i++)changed([{attributeName:"data-lg-labels"},{attributeName:"data-lg-labels"}]);
  assert.equal(reads,atRest,"never read back to recapture the existing ink");
  for(let i=0;i<15;i++){move(true);move(false);}
  assert.equal(reads,atRest,"never read back during quick navigation");
  canvas.width = 0;
  move(true); tick(); tick();
  assert.equal(removed,5,"a zero-sized canvas cannot keep the controls hidden");
  assert.equal(reads,atRest,"never try to sample an empty backing store");
  assert.equal(paint,1,"only repair the damaged rail");
});

test("opaque cards never own a glass surface or an opening animation", () => {
  const read = file => fs.readFileSync(path.join(ROOT,file),"utf8");
  const source = read("training-glass.js"), css = read("training-glass.css");
  assert.deepEqual(source.match(/const controls = "([^"]+)"/)[1].split(",").sort(),
    [".day-tabs",".tabs",".view-switch",".wo-switch","input[type=search]"]);
  assert.doesNotMatch(source + read("glass-fields.js"),/\.addSurface\(|mountPanel|data-glass-opening/);
  assert.doesNotMatch(css,/data-glass-opening|--glass-panel-/);
  const panels = css.match(/body \.card,[^{}]*\.te-sheet[^{}]*\.record-dialog[^{}]*\{([^}]*)\}/);
  assert.ok(panels,"app cards and dialogs share their opaque surface");
  for(const rule of [/background:\s*#fff\s*!important/,/backdrop-filter:\s*none/,/animation:\s*none/,/transition:\s*none/]){
    assert.match(panels[1],rule);
  }
  assert.match(panels[1],/border:\s*0\s*!important/);
  const nested = css.match(/body :is\(\s*\.softbox,[^{}]*\.day-row,[^{}]*\.pe-row[^{}]*\{([^}]*)\}/);
  assert.ok(nested);
  for(const name of [".calendar-day-tag","#pe-status:not([hidden])",".exercise-media-card"]){
    assert.ok(nested[0].includes(name),name+" must use the borderless white surface");
  }
  const fallback = read("training-app.js").split("function renderGuideMediaCard(")[1].split("function doesGuideMatchQuery(")[0];
  assert.match(fallback,/class="exercise-media-card"/);
  assert.doesNotMatch(fallback,/border(?:-(?:left|top|right|bottom))?:/);
  for(const rule of [/border:\s*0\s*!important/,/background:\s*#fff\s*!important/,/box-shadow:\s*none\s*!important/]){
    assert.match(nested[1],rule);
  }
  assert.doesNotMatch(css,/outline:\s*1px solid #e6e8ec|outline-color:\s*#8291a3/);
});

test("all segmented controls keep their glass renderer and the same charcoal selection", () => {
  const css = fs.readFileSync(path.join(ROOT,"training-glass.css"),"utf8");
  const js = fs.readFileSync(path.join(ROOT,"training-glass.js"),"utf8");
  const dock = fs.readFileSync(path.join(ROOT,"glass-docks.js"),"utf8");
  assert.match(js,/\.day-tabs,\.view-switch/);
  assert.match(js,/state\.rail \? mountDock/);
  assert.match(css,/body :is\(\.tabs,\.day-tabs,\.view-switch\)\[data-lg-entered\]/);
  assert.match(css,/\.day-tabs\[data-lg-surface\]\s*\{\s*overflow:visible/);
  assert.match(css,/body :is\(\.day-tabs,\.view-switch\)\s*\{[^}]*background-color:#edf1f5/);
  assert.match(dock,/resolveColor\("var\(--dark-glass-surface\)"/);
  const fills = [...css.matchAll(/([^{}]*> \[data-lens\][^{}]*)\{([^}]*)\}/g)]
    .filter(([,s,r]) => !s.includes(".tracking") && /background(?:-color)?\s*:/.test(r));
  assert.equal(fills.length,1,"a second fill would separate the day and record selectors from the dock");
  assert.match(fills[0][2],/var\(--dark-glass-surface\)/);
});

test("page titles and short controls share typography, inset and minimum hit targets", () => {
  const plan = fs.readFileSync(path.join(ROOT,"training-plan.css"),"utf8");
  assert.match(plan,/--text:#0f172a;/);
  assert.match(plan,/--bg:#f6f8fb;/);
  assert.match(plan,/@media\(max-width:600px\)[^@]*--card-heading-size:19px/);
  assert.match(plan,/@media \(max-width:360px\)[^@]*--card-heading-size:16px/);
  assert.match(plan,/\.card > h2,\s*:is\(#plan,#library,#tools,#te-logs,#history\) > \.card > :is\(\.collapsible-card-head,\.te-head\) > h2\s*\{[^}]*font-size:var\(--card-heading-size\)[^}]*color:var\(--text\)/);
  assert.match(plan,/\.collapsible-card-head > \.btn-outline[^{}]*\{[^}]*width:var\(--card-action-width\)[^}]*min-height:44px/);
});

test("adjacent training entries use a single inset separator without changing controls or outlining cards", () => {
  const glass = fs.readFileSync(path.join(ROOT,"training-glass.css"),"utf8");
  const dividers = glass.slice(glass.indexOf("/* List dividers"),glass.indexOf("/* Keep input hit areas"));
  for(const pair of [
    ".plan-day-items > .day-row + .day-row",
    ".exercise-library-list > .exercise-library-entry + .exercise-library-entry",
    ".calendar-progress-list > .calendar-progress-item + .calendar-progress-item",
    "#historyList > .history-card + .history-card",
    ".te-muscle-list > button + button",
    ".te-records > .te-record-row + .te-record-row",
    ".te-sheet-body > .te-record-row + .te-record-row",
    ".te-set + .te-set",
    ".wo-records > .wo-record + .wo-record",
    "#weeklyScheduleList > .pe-week-row + .pe-week-row",
    "#pe-rows > .pe-row + .pe-row",
    ".character-card-list > .character-card-item + .character-card-item",
    ".planner-week article > ul > li + li",
    "article.cp-box > .cp-row + .cp-row",
  ])assert.ok(dividers.includes(pair),pair);
  assert.match(dividers,/::before\s*\{[^}]*content:\s*""[^}]*position:\s*absolute[^}]*height:\s*1px[^}]*background:\s*var\(--line\)[^}]*pointer-events:\s*none/);
  assert.doesNotMatch(dividers,/border\s*:|box-shadow|\.calendar-cell|\.wo-item|\.pe-result/);
  for(const file of ["training-plan.css","index.html","index-liquid-glass-functional.html"]){
    const source = fs.readFileSync(path.join(ROOT,file),"utf8");
    const rule = selector => {
      const start = source.indexOf(selector + "{");
      assert.notEqual(start,-1,file+" missing "+selector);
      return source.slice(start+selector.length+1,source.indexOf("}",start));
    };
    const items = rule(".plan-day-items");
    assert.match(items,/(?:^|;)\s*display:\s*grid\s*(?:;|$)/,file);
    assert.match(items,/(?:^|;)\s*(?:row-)?gap:\s*8px\s*(?:;|$)/,file);
    assert.match(rule(".plan-day-items > .day-row"),/margin-top:\s*0(?:;|$)/,file);
    const row = rule("#planContainer .day-row");
    assert.match(row,/gap:\s*5px 9px(?:;|$)/,file);
    assert.match(row,/padding:\s*8px 12px(?:;|$)/,file);
    for(const selector of [".te-record-open",".check-btn"]){
      const control = rule("#planContainer .day-row>"+selector);
      assert.match(control,/grid-row:\s*2(?:;|$)/,file);
      assert.match(control,/(?:min-)?height:\s*44px(?:;|$)/,file);
    }
    assert.match(rule("#planContainer .day-row>.plan-progress-chip"),/grid-column:2;grid-row:1;place-self:end end/,file);
    for(const selector of [".day-item",".check-btn"]){
      assert.match(rule("#planContainer .day-row.day-reminder>"+selector),/grid-row:\s*1(?:;|$)/,file);
    }
  }
});

test("library capture skips only list rows outside the dock sampling area", () => {
  const source = fs.readFileSync(path.join(ROOT,"training-glass.js"),"utf8").replace(/^import .*;$/gm,"");
  let resize, disconnected, dirty=0, ignored=false, active=false, bottom=655;
  const panel={classList:{contains:key=>key==="active" && active}};
  const nav={getBoundingClientRect:()=>({top:740})};
  const list={
    closest:()=>panel,hasAttribute:()=>ignored,
    getBoundingClientRect:()=>({bottom,height:360}),
    toggleAttribute(key,on){assert.equal(key,"data-lg-ignore");ignored=on}
  };
  const events=new Map();
  const ctx={window:{scrollY:0,addEventListener(key,fn){events.set(key,fn)},removeEventListener(key,fn){if(events.get(key)===fn)events.delete(key)}},ResizeObserver:class {
    constructor(fn){resize=fn;} observe(){} disconnect(){disconnected=true;}
  },installPress:()=>()=>{},matchMedia:()=>({matches:true,addEventListener(){}}),
    document:{body:{hasAttribute:()=>false}}};
  vm.runInNewContext(source,ctx);
  const stop=ctx.limitLibraryCapture(list,nav,{invalidate(el){assert.equal(el,panel);dirty++}});
  assert.equal(ignored,true);
  active=true;
  resize();resize();
  assert.equal(ignored,true);
  assert.equal(dirty,0);
  bottom=704;
  resize();resize();
  assert.equal(ignored,false,"a shorter window must restore the backdrop");
  assert.equal(dirty,1);
  ctx.window.scrollY=280;bottom-=280;
  resize();
  assert.equal(ignored,false,"scrolling to the top could expose this list again");
  bottom=330;resize();
  assert.equal(ignored,true);
  nav.getBoundingClientRect=()=>({top:670});
  events.get("resize")();
  assert.equal(ignored,false,"viewport height can move the dock without resizing it");
  stop();
  assert.ok(disconnected&&!ignored&&!events.size);
});

test("tool capture skips only cards above the dock, including when scrolled or resized", () => {
  const source = fs.readFileSync(path.join(ROOT,"training-glass.js"),"utf8").replace(/^import .*;$/gm,"");
  const callbacks = [], scope = { scrollY:0, addEventListener(){},removeEventListener(){} };
  class Observer {
    constructor(fn){ callbacks.push(fn); }
    observe(){}
    disconnect(){}
  }
  const ctx = { window:scope, MutationObserver:Observer, ResizeObserver:Observer,
    installPress:()=>()=>{}, matchMedia:()=>({matches:true,addEventListener(){}}),
    document:{body:{hasAttribute:()=>false}} };
  vm.runInNewContext(source,ctx);
  const tools={ classList:{contains:()=>true} }, nav={ getBoundingClientRect:()=>({top:760}) };
  const card=(top,bottom)=>({parentElement:tools, top,bottom, ignored:false,querySelector:()=>null,
    getBoundingClientRect(){return {top:this.top,bottom:this.bottom,height:this.bottom-this.top}},
    hasAttribute(){return this.ignored},
    setAttribute(name){assert.equal(name,"data-lg-ignore");this.ignored=true;},
    removeAttribute(name){assert.equal(name,"data-lg-ignore");this.ignored=false;}
  });
  const counter=card(0,190), timer=card(200,560), near=card(575,745), lower=card(770,880);
  const cards=[counter,timer,near,lower];
  tools.querySelectorAll=()=>cards.filter(el=>el.parentElement===tools);
  let dirty=0;
  const stop=ctx.limitToolCapture(tools,nav,{invalidate(node){assert.equal(node,tools);dirty++}});
  const check=list=>{callbacks.forEach(fn=>fn());assert.deepEqual(cards.map(c=>c.ignored),list)};
  check([true,true,false,false]);
  const initial=dirty;
  check([true,true,false,false]);
  assert.equal(dirty,initial,"no extra work at unchanged bounds");
  timer.querySelector=()=>({});
  check([true,false,false,false]);
  timer.querySelector=()=>null;
  check([true,true,false,false]);
  timer.parentElement={};
  check([true,false,false,false]);
  timer.parentElement=tools;scope.scrollY=310;
  for(const el of cards){el.top-=310;el.bottom-=310}
  check([true,true,false,false]);
  nav.getBoundingClientRect=()=>({top:490});
  check([true,false,false,false]);
  assert.ok(dirty>initial);
  stop();
  assert.ok(!cards.some(c=>c.ignored));
});

test("mixed calendar days share one number track without shifting for logs, selection or health", () => {
  const css = fs.readFileSync(path.join(ROOT,"training-app.css"),"utf8");
  const glass = fs.readFileSync(path.join(ROOT,"training-glass.css"),"utf8");
  const rule = (file,name) => {
    const i = file.indexOf(name+"{");
    assert.ok(i>=0, name);
    return file.slice(i,file.indexOf("}",i));
  };
  const cell=rule(css,"#calendarGrid .calendar-cell");
  assert.match(cell,/display:grid/);
  assert.match(cell,/align-content:start/);
  assert.match(cell,/grid-template-columns:minmax\(0,1fr\)/);
  assert.match(rule(css,"#calendarGrid .calendar-day-num"),/font-variant-numeric:tabular-nums/);
  assert.match(rule(css,".calendar-cell.has-health .calendar-day-num::after"),/position:absolute/);
  assert.doesNotMatch(rule(glass,"body button.calendar-cell.selected .calendar-day-num "),/margin|padding|width|height/);
  assert.doesNotMatch(css,/#te-logs\s+\.calendar-cell\s*\{[^}]*justify-content:center/);
});

test("storage and other tool cards below the glass capture area return before scrolling into view", () => {
  const source = fs.readFileSync(path.join(ROOT,"training-glass.js"),"utf8").replace(/^import .*;$/gm,"");
  const events = new Map();
  const scope = {
    scrollY:0,
    addEventListener(type,fn,options) {
      if (type === "scroll") assert.equal(options.passive,true);
      events.set(type,fn);
    },
    removeEventListener(type,fn) { assert.equal(events.get(type),fn); events.delete(type); }
  };
  class Observer { observe(){} disconnect(){} }
  const ctx = { window:scope, MutationObserver:Observer, ResizeObserver:Observer,
    installPress:()=>()=>{}, matchMedia:()=>({matches:true,addEventListener(){}}),
    document:{body:{hasAttribute:()=>false}} };
  vm.runInNewContext(source,ctx);
  const card = (y,control=false,ignored=false) => ({
    ignored, querySelector:()=>control,
    getBoundingClientRect:()=>({top:y-scope.scrollY,bottom:y+80-scope.scrollY,height:80}),
    hasAttribute(){return this.ignored},
    setAttribute(name){assert.equal(name,"data-lg-ignore");this.ignored=true;},
    removeAttribute(name){assert.equal(name,"data-lg-ignore");this.ignored=false;}
  });
  const cards = [card(899),card(940),card(1150,true),card(1300,false,true)];
  let bottom = 820, active = true, dirty = 0;
  const tools = {classList:{contains:()=>active},querySelectorAll:()=>cards};
  const nav = {getBoundingClientRect:()=>({top:bottom-60,bottom})};
  const stop = ctx.limitToolCapture(tools,nav,{invalidate(){dirty++}});
  const check = hidden => assert.deepEqual(cards.map(c=>c.ignored),[false,hidden,false,true]);
  check(true);
  scope.scrollY = 200;
  events.get("scroll")();
  check(false);
  const count = dirty;
  events.get("scroll")();
  assert.equal(dirty,count);
  scope.scrollY = 0;
  events.get("scroll")();
  check(true);
  bottom = 960;
  events.get("resize")();
  check(false);
  bottom = 820;
  events.get("resize")();
  check(true);
  active = false;
  events.get("resize")();
  check(false);
  stop();
  assert.equal(events.size,0);
});
