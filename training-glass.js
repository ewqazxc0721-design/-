// Optional enhancement, independent of the vault, sync and startup queue.
import { createGlassScene } from "./vendor/moerat-0.1.0/index.js?v=4";
import { mountDock } from "./glass-docks.js?v=5";
import { installPress } from "./glass-press.js?v=4";
import { mountField } from "./glass-fields.js?v=5";
import { mountSwitch } from "./glass-switch.js?v=4";

const controls = ".tabs,input[type=search],.wo-switch";
const privateContent = "input,textarea,select,[contenteditable],[data-lens],.character-chat-log,#aiCoachPanelContent,#summary,video,iframe,img[src^='http']";
const contrast = matchMedia("(forced-colors:active),(prefers-contrast:more),(prefers-reduced-transparency:reduce)");
let engine;
const resetPress = installPress(() => engine?.scene);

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
    const dock = el.matches(".tabs");
    if (dock && (el.classList.contains("tracking") || resume || !el.querySelector("[data-lens]"))) return;
    const mount = dock ? mountDock : el.matches("input") ? mountField : mountSwitch;
    try {
      tracked.set(el, mount(el, scene));
    } catch (err) {
      scene.surfaceOf(el)?.remove();
      console.warn("Glass control unavailable", err.name);
    }
  }
  // There is exactly one tab rail. Never switch from DOM labels to a canvas
  // midway through the first gesture, even if the worker finishes under it.
  const nav = document.querySelector(".tabs");
  let resume = 0;
  function handoff() {
    if (!nav || !tracked.has(nav) || scene.error) return;
    if (nav.matches("[data-lg-entered]:is([data-lg-labels],[data-lg-lifted])")) return;
    clearTimeout(resume);
    resume = 0;
    if (nav.classList.contains("tracking")) {
      if (tracked.get(nav)) hide(nav);
      return;
    }
    // Let both the 300 ms native snap and any burst of swipes finish.
    if (!tracked.get(nav)) resume = setTimeout(() => {
      resume = 0;
      if (tracked.has(nav)) show(nav);
    }, 320);
  }
  const gestures = new MutationObserver(handoff);
  if (nav) gestures.observe(nav, { attributeFilter:["class"] });
  const viewport = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!tracked.has(target)) continue;
      if (isIntersecting) show(target);
      else if (tracked.get(target)) hide(target);
    }
  }, { rootMargin:"60px" });
  function watch(el) {
    if (tracked.has(el)) return;
    tracked.set(el, null);
    // The fixed tab bar and the small search adornments need no layout probe.
    if (el.matches(".wo-switch")) viewport.observe(el);
    else show(el);
  }
  const changes = new MutationObserver(records => {
    let prune = false;
    for (const { addedNodes, removedNodes } of records) {
      if (removedNodes.length) prune = true;
      for (const node of addedNodes) {
        if (node.nodeType !== 1 || node.hasAttribute("data-lg-canvas")) continue;
        visit(node, privateContent, protect);
        visit(node, controls, watch);
      }
    }
    if (prune) for (const el of tracked.keys()) {
      if (el.isConnected) continue;
      viewport.unobserve(el);
      hide(el);
      tracked.delete(el);
    }
  });
  changes.observe(document.body, { childList:true, subtree:true });
  visit(document.body, controls, watch);
  return {
    scene,
    stop() {
      resetPress();
      clearTimeout(resume);
      gestures.disconnect();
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
