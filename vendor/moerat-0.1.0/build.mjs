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
// Keep the last frost tile when the CSS viewport ends between device pixels.
patch("src/render/renderer.ts", ["vw", "vh"].map(axis => [
  "Math.round(" + axis + " * scale)",
  "Math.min(this.maxTexture, Math.ceil(" + axis + " * scale))",
]));
// A custom pill tint is an exact solid color, including in light appearance.
patch("src/render/shaders/glass.frag.glsl", [
  ["float lift = uOptics.x > 0.5 ?", "float lift = (uShapeTint[i].a > 0.0 || uOptics.x > 0.5) ?"],
]);
execFileSync(process.execPath, [join(build, "node_modules/vite/bin/vite.js"), "build"], {
  cwd: build, stdio: "inherit",
});
