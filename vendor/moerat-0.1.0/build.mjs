// Run against packages/liquid-glass at the revision in README.md.
// Work on a copy. The upstream checkout and its lockfile stay untouched.
import { cpSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve, join } from "node:path";
import { execFileSync } from "node:child_process";
const source = resolve(process.argv[2]);
const build = resolve(process.argv[3]);
mkdirSync(build, { recursive: true });
cpSync(join(source, "src"), join(build, "src"), { recursive: true });
function patch(path, changes) {
  let code = readFileSync(join(source, path), "utf8").replaceAll("\r\n", "\n");
  for (const [before, after] of changes) {
    if (!code.includes(before)) throw Error("Unexpected source in " + path);
    code = code.replace(before, after);
  }
  writeFileSync(join(build, path), code);
}
// Use the original Vite config and shader plugin. Only the DOM entry point
// is needed. Expose helpers that the upstream React components use internally.
patch("vite.config.ts", [
  ['from "vite-plus"', 'from "vite"'],
  ['react: "src/react/index.ts",', ''],
]);
patch("src/index.ts", [['export * from "./motion/index";', [
  'export * from "./motion/index";',
  'export * from "./motion/menu";',
  'export * from "./scene/ios/forecast";',
  'export { press } from "./motion/constants";',
  'export * from "./react/search-ring";',
  'export { resolveColor } from "./core/color";',
].join("\n")]]);
// The first frame chooses a permanent canvas context. Use the requested
// label mode, even while the first glyph capture is still pending.
patch("src/protocol.ts", [
  ["export interface SurfaceFrame {", "export interface SurfaceFrame {\n  readonly copyByRegion?: boolean;"],
]);
patch("src/scene/scene.ts", [
  // Seven polls can be under 50 ms on high-refresh touch displays. Keep
  // the native dock responsive until the first packed frame has settled.
  ["labelsPolls: number;", "labelsPolls: number;\n  labelsAfter: number;"],
  ["labelsPolls: 0,", "labelsPolls: 0,\n      labelsAfter: 0,"],
  ["record.labelsPolls += 1;", [
    "if (record.labelsPolls === 0 && gesture) record.labelsAfter = performance.now() + 120;",
    "        if (record.labelsPolls < LABELS_OVERLAP - 1 || !gesture || performance.now() >= record.labelsAfter) {",
    "          record.labelsPolls += 1;",
    "        }",
  ].join("\n")],
  // A canvas inside a fixed rail has no sibling mirror style. Its bleed
  // belongs to the viewport and must not follow the document's overflow.
  ['if (record.style?.position !== "fixed") {', 'if (record.computedStyle?.position !== "fixed") {'],
  ["bleed: record.bleed,\n        labelsInGlass,", "bleed: record.bleed,\n        copyByRegion: record.options.labelsInGlass,\n        labelsInGlass,"],
]);
patch("src/render/renderer.ts", [
  // Keep the last frost tile when the CSS viewport ends between device pixels.
  ...["vw", "vh"].map(axis => [
    "Math.round(" + axis + " * scale)",
    "Math.min(this.maxTexture, Math.ceil(" + axis + " * scale))",
  ]),
  // iOS can show another rail's whole frame when multiple same-size
  // snapshots are transferred in one scroll tick. Use the existing packed
  // WebGL pass and synchronized, per-slot copies for labeled surfaces.
  ["this.open(slot, plan.width * plan.height);", "this.open(slot, plan.width * plan.height, plan.surface.copyByRegion);"],
  ["private open(slot: Slot, area: number): void {", "private open(slot: Slot, area: number, copyByRegion = false): void {"],
  ["if (this.desynchronized && area >= DIRECT_AREA", "const fast = this.desynchronized && !copyByRegion;\n    if (fast && area >= DIRECT_AREA"],
  ["desynchronized: this.desynchronized });", "desynchronized: fast });"],
  ["slot.context || (this.desynchronized && direct())", "slot.context || (fast && direct())"],
]);
// A custom pill tint is an exact solid color, including in light appearance.
patch("src/render/shaders/glass.frag.glsl", [
  ["float lift = uOptics.x > 0.5 ?", "float lift = (uShapeTint[i].a > 0.0 || uOptics.x > 0.5) ?"],
]);
execFileSync(process.execPath, [join(build, "node_modules/vite/bin/vite.js"), "build"], {
  cwd: build, stdio: "inherit",
});
