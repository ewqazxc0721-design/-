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
  assert.doesNotMatch(liquid, /#library\.section\.active > \.card:first-child\s*\{[\s\S]*display:grid/);
  assert.match(liquid, /#tools\.section\.active\s*\{[\s\S]*grid-template-columns:1fr/);
});

const glassStyle = "./training-glass.css?v=1";
const glassModule = "./training-glass.js?v=1";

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

test("support pages load the same glass stylesheet directly", () => {
  for (const file of ["apple-health.html", "cloud-check.html", "mcp.html"]) {
    const html = fs.readFileSync(path.join(ROOT, file), "utf8");
    const links = html.match(/<link\b[^>]*\brel="stylesheet"[^>]*>/g) || [];
    assert.ok(links.some(tag => tag.includes('href="' + glassStyle + '"')), file + " must load " + glassStyle);
  }
});

test("control enhancements use solid fills and preserve the plan's dark primary buttons", () => {
  const css = file => fs.readFileSync(path.join(ROOT, file), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const glass = css("training-glass.css");
  const plan = css("training-plan.css");
  assert.doesNotMatch(glass, /gradient\s*\(/i, "control enhancements must not introduce gradients");
  assert.doesNotMatch(glass, /--dark-glass-surface\s*:/, "the shared palette belongs to training-plan.css");
  assert.match(plan, /--dark-glass-surface\s*:/);
  assert.match(plan, /\.btn\s*(?:,[^{}]*)?\{[^{}]*--surface\s*:\s*var\(\s*--dark-glass-surface\s*\)/);
});

test("the service worker precaches the control enhancements and local motion module for offline use", async () => {
  const cached = new Set();
  const handlers = {};
  const self = { addEventListener: (name, fn) => { handlers[name] = fn; }, skipWaiting() {} };
  const caches = { open: async () => ({ addAll: async urls => urls.forEach(url => cached.add(url)) }) };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "sw.js"), "utf8"), { self, caches, URL });
  const pending = [];
  handlers.install({ waitUntil: promise => pending.push(promise) });
  await Promise.all(pending);

  const vendor = "./vendor/moerat-0.1.0/";
  const expected = [glassStyle, glassModule, vendor + "motion.js"];
  const installed = [...cached].filter(url => url.startsWith("./training-glass.") || url.startsWith(vendor));
  assert.deepEqual(installed.sort(), expected.sort(), "precache only the control styles and motion files");
  for (const url of installed) {
    assert.ok(fs.statSync(path.join(ROOT, url.split("?")[0])).isFile(), "missing asset " + url);
  }
  assert.match(fs.readFileSync(path.join(ROOT, vendor, "LICENSE"), "utf8"), /MIT License/i);
});
