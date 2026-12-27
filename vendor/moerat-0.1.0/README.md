# @moerat/liquid-glass 0.1.0

[Source at b9844c3](https://github.com/unzoid/liquid-glass/tree/b9844c349a5412d02c7441ccaad6e849eb98bf07/packages/liquid-glass) · [Showcase](https://moerat.dev/liquid-glass) · [MIT](./LICENSE)

The app imports the complete DOM renderer, including DOM capture, the inline WebGL2 worker, frost, refraction, lighting, and motion. The entry also exports the upstream menu, search ring and iOS playback helpers. All runtime imports are local. React is unnecessary on this page.

[build.mjs](./build.mjs) documents the full delta against the pinned source. Both texture dimensions round up within the GPU limit so a fractional device pixel cannot invalidate the last row of frost tiles. An explicit selection tint bypasses the shader's vertical brightening. The app supplies the existing dark CSS token as that tint.

In the training app only the bottom navigation and workout switches use the renderer. The calendar, search and in-page selectors use HTML and CSS. On iOS, the native rail stays interactive during the initial seven presentation polls and for at least 120 ms from the first poll. The first drag can therefore start before the worker settles. The app defers a pending handoff through the end of the drag and its 300 ms snap.

On iOS labeled surfaces can share a packed WebGL frame. Each canvas copies only its assigned rectangle through a synchronized 2D context. The scene requests this path before the first glyph capture finishes, because the first context obtained for an OffscreenCanvas is permanent. Unlabeled panels keep the upstream direct transfer path.

The scene checks each surface's computed position before trimming canvas margins to document bounds. A fixed rail keeps the same margins when the library list scrolls or the browser toolbar changes the available height. The separate mirror style is available only for sibling canvases.

## Rebuild

From this directory, give the script an upstream checkout at the linked revision and an empty temporary build directory. Use Node 24.18 and npm 11.16 or compatible.

```sh
npm install --prefix ./tmp --legacy-peer-deps --ignore-scripts --no-save vite@8.4.5
node build.mjs /path/to/liquid-glass/packages/liquid-glass ./tmp
```

Publish only `tmp/dist/index.js` and `tmp/dist/chunks/*.js` alongside this README, the builder and license. Replace the filenames in `sw.js`, bump the shell cache, then run `node --test .agents/tests/liquid-glass-functional-ui.test.js` at the app root. The tests follow the complete module graph, including lazy imports.
