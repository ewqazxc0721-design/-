// Optional enhancement, independent of the vault, sync and startup queue.
import { createGlassScene, solveSpring } from "./vendor/moerat-0.1.0/index.js?v=3";
import { mountDock } from "./glass-docks.js?v=4";
import { installPress } from "./glass-press.js?v=3";
import { mountField } from "./glass-fields.js?v=4";
import { mountSwitch } from "./glass-switch.js?v=3";

const docks = ".tabs,.day-tabs,.view-switch";
// These five permanent controls belong to the page shell. The scene culls
// their hidden surfaces; preserve the last painted pixels across tab changes.
const persistent = ".tabs,#dayTabs,#historyNav,#planMapNav,#exerciseLibrarySearch";
const panels = ".te-sheet,.ai-coach-panel-card,.record-dialog,#planGuideModal>div,#timerDoneModal>div,.ai-coach-bubble";
const fields = "input:not([type=file],[type=hidden]),textarea,select";
const controls = [docks, panels, fields, ".wo-switch"].join(",");
const privateContent = "input,textarea,select,[contenteditable],[data-lens],.character-chat-log,#aiCoachPanelContent,#summary,video,iframe,img[src^='http']";
const contrast = matchMedia("(forced-colors:active),(prefers-contrast:more),(prefers-reduced-transparency:reduce)");
let engine;
const resetPress = installPress(() => engine?.scene);

function mountPanel(el, scene) {
  const surface = scene.addSurface(el, {
    floating:true, shadowLift:1, specular:false, overhang:28, steady:true, tintAmount:"tinted"
  });
  let stop;
  // Upstream dialog.tsx uses the alert spring for centered panels and a
  // separate shift and fade for bottom sheets. Keep the original content
  // and its focus trap together. Closing remains synchronous in the app.
  if (!scene.reducedMotion && !el.matches(".ai-coach-bubble")) {
    const sheet = el.matches(".te-sheet") && getComputedStyle(el.parentElement).alignItems === "flex-end";
    const travel = sheet ? el.offsetHeight + 40 : 0;
    const alert = { dampingRatio:1, response:2 * Math.PI * .404 / 9.233413476 };
    const shift = { dampingRatio:.82, response:.32 };
    const fade = { dampingRatio:1, response:.16 };
    const start = performance.now();
    const clear = () => {
      el.style.removeProperty("--glass-panel-scale");
      el.style.removeProperty("--glass-panel-shift");
      el.style.removeProperty("--glass-panel-alpha");
      el.removeAttribute("data-glass-opening");
    };
    el.setAttribute("data-glass-opening", "");
    const cancel = scene.animate(now => {
      const t = Math.max(0, now - start) / 1000;
      if (t >= .404 || scene.reducedMotion || !el.isConnected) {
        stop();
        return false;
      }
      const residual = solveSpring(sheet ? fade : alert, 1, 0, t).offset;
      el.style.setProperty("--glass-panel-alpha", 1 - residual);
      if (sheet) el.style.setProperty("--glass-panel-shift", solveSpring(shift, travel, 0, t).offset + "px");
      else el.style.setProperty("--glass-panel-scale", 1 + .2 * residual);
      return true;
    });
    stop = () => { cancel(); clear(); stop = null; };
  }
  return () => { stop?.(); surface.remove(); };
}

function start() {
  const tracked = new Map();
  function visit(root, selector, apply) {
    if (root.matches(selector)) apply(root);
    root.querySelectorAll(selector).forEach(apply);
  }
  const protect = el => el.setAttribute("data-lg-ignore", "");
  visit(document.body, privateContent, protect);
  const scene = createGlassScene({ root:document.body, appearance:"light", adaptive:false, specular:true });

  function hide(el) {
    tracked.get(el)?.();
    tracked.set(el, null);
  }
  function show(el) {
    if (tracked.get(el) || !el.isConnected || scene.error) return;
    const dock = el.matches(docks);
    if (dock && !el.querySelector("[data-lens]")) return;
    const mount = dock ? mountDock : el.matches(fields) ? mountField :
      el.matches(".wo-switch") ? mountSwitch : mountPanel;
    try {
      tracked.set(el, mount(el, scene));
    } catch (err) {
      scene.surfaceOf(el)?.remove();
      console.warn("Glass control unavailable", err.name);
    }
  }
  // The catalogue and hidden tabs share one renderer. The number of live
  // surfaces follows the viewport, including sheets inserted after boot.
  const viewport = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!tracked.has(target)) continue;
      if (isIntersecting) show(target);
      // A temporary rail can scroll out of view without losing its canvas.
      // Detached nodes (including permanent controls) are still disposed below.
      else if (tracked.get(target) && !target.matches(persistent) &&
               (!target.matches(docks) || !target.getClientRects().length)) hide(target);
    }
  }, { rootMargin:"60px" });
  function watch(el) {
    if (tracked.has(el)) return;
    tracked.set(el, null);
    viewport.observe(el);
  }
  const changes = new MutationObserver(records => {
    let prune = false;
    const rebuilt = new Set();
    for (const { addedNodes, removedNodes, target } of records) {
      if (removedNodes.length) prune = true;
      for (const node of addedNodes) {
        if (node.nodeType !== 1 || node.hasAttribute("data-lg-canvas")) continue;
        visit(node, privateContent, protect);
        visit(node, controls, watch);
        if (target.matches(docks) && node.matches("[data-lens]")) rebuilt.add(target);
      }
    }
    if (prune) for (const el of tracked.keys()) {
      if (el.isConnected) continue;
      viewport.unobserve(el);
      hide(el);
      tracked.delete(el);
    }
    // The app replaces the entire week strip when editing plans.
    for (const el of rebuilt) {
      hide(el);
      if (el.offsetWidth) show(el);
    }
  });
  changes.observe(document.body, { childList:true, subtree:true });
  visit(document.body, controls, watch);
  return {
    scene,
    stop() {
      resetPress();
      changes.disconnect();
      viewport.disconnect();
      for (const dispose of tracked.values()) dispose?.();
      tracked.clear();
      scene.destroy();
    }
  };
}

function refresh() {
  if (contrast.matches) { engine?.stop(); engine = null; }
  // The standalone connection and diagnostic pages use native controls
  // and solid actions. Never capture their pairing codes or open a worker.
  else if (!engine && !document.querySelector("meta[http-equiv='Content-Security-Policy' i],#summary")) {
    engine = start();
  }
}
function ready() {
  refresh();
  contrast.addEventListener("change", refresh);
}
if (document.body.hasAttribute("data-training-starting")) {
  const boot = new MutationObserver(() => {
    if (document.body.hasAttribute("data-training-starting")) return;
    boot.disconnect();
    ready();
  });
  boot.observe(document.body, { attributeFilter:["data-training-starting"] });
} else ready();
