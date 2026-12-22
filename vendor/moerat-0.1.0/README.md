# @moerat/liquid-glass 0.1.0

[Upstream](https://github.com/unzoid/liquid-glass) · [Demos](https://moerat.dev/liquid-glass) · [MIT license](./LICENSE)

The training app uses `createPressMachine` and `createLensMachine`. Only the motion code is bundled. The browser renders the original controls, text and solid fills. No React, WebGL worker or DOM capture is included.

To reproduce `motion.js` in an empty directory, use the published npm package and Rollup.

```sh
npm pack @moerat/liquid-glass@0.1.0 --ignore-scripts
tar -xzf moerat-liquid-glass-0.1.0.tgz
echo 'export { createPressMachine, createLensMachine } from "./package/dist/index.js"' > motion-entry.js
npx --yes rollup@4.52.5 motion-entry.js --format es --file motion.js --no-treeshake.moduleSideEffects
```

Keep the package LICENSE alongside the result. Update the versioned path in the import, offline cache and tests together.
