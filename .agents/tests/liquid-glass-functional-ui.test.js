const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const { buildFunctionalHtml } = require("../scripts/generate-liquid-glass-functional");
const { readAppScripts } = require("./webapp-sources");

const ROOT = path.resolve(__dirname, "..", "..");
const INDEX_HTML = path.join(ROOT, "index.html");
const LIQUID_GLASS_FUNCTIONAL_HTML = path.join(ROOT, "index-liquid-glass-functional.html");

function collectHtmlIds(html) {
  return new Set(Array.from(html.matchAll(/\bid="([^"]+)"/g), (match) => match[1]));
}

function scriptSources(html) {
  const direct = Array.from(html.matchAll(/<script src="([^"]+)"/g), match => match[1]);
  const manifest = html.match(/<script id="trainingRuntimeAssets" type="application\/json">([\s\S]*?)<\/script>/);
  return [...direct, ...JSON.parse(manifest[1]).scripts];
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
