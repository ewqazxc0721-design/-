// Optional enhancement, independent of the vault, sync and startup queue.
import { createGlassScene, loadRenderClient } from "./vendor/moerat-0.1.0/index.js?v=5";
import { mountDock } from "./glass-docks.js?v=9";
import { installPress } from "./glass-press.js?v=7";
import { mountField } from "./glass-fields.js?v=5";
import { mountSwitch } from "./glass-switch.js?v=5";

const controls = ".tabs,.day-tabs,.view-switch,input[type=search],.wo-switch";
// The scene culls hidden controls. Preserve their last paint across page changes.
const persistent = "#dayTabs,#planMapNav,#historyNav";
const privateContent = "input,textarea,select,[contenteditable],[data-lens],.character-chat-log,#aiCoachPanelContent,#summary,video,iframe,img[src^='http']";
const contrast = matchMedia("(forced-colors:active),(prefers-contrast:more),(prefers-reduced-transparency:reduce)");
let engine;
const resetPress = installPress(() => engine?.scene);

// The only glass on the tools page is the fixed bottom rail. A card above
// its sampling area at scrollTop 0 can only move farther away on scroll.
// Exclude lower cards only until they approach the rail on scroll.
// This affects the backdrop recorder, never the actual DOM.
function limitToolCapture(tools, nav, scene) {
  const skipped = new Set();
  function refreshBounds() {
    const active = tools.classList.contains("active");
    const dock = active && nav.getBoundingClientRect();
    const cutoff = active ? dock.top - Math.max(0,window.scrollY) - 80 : 0;
    const below = active && Number.isFinite(dock.bottom) ? dock.bottom + 80 : Infinity;
    const next = new Set();
    if (active) {
      for (const card of tools.querySelectorAll(":scope > .card")) {
        if (!skipped.has(card) && card.hasAttribute("data-lg-ignore")) continue;
        const box = card.getBoundingClientRect();
        if (box.height && (box.bottom < cutoff || box.top > below) && !card.querySelector(controls)) next.add(card);
      }
    }
    let changed = false;
    for (const card of skipped) if (!next.has(card)) {
      card.removeAttribute("data-lg-ignore");
      skipped.delete(card);
      changed = true;
    }
    for (const card of next) if (!skipped.has(card)) {
      card.setAttribute("data-lg-ignore", "");
      skipped.add(card);
      changed = true;
    }
    if (changed && active) scene.invalidate(tools);
  }
  // Recheck on entry, rotation and when the timer moves to a workout sheet.
  const change = new MutationObserver(refreshBounds);
  change.observe(tools, {attributeFilter:["class"],childList:true});
  const resize = new ResizeObserver(refreshBounds);
  resize.observe(tools);
  resize.observe(nav);
  const scroll = () => { if (tools.classList.contains("active")) refreshBounds(); };
  window.addEventListener("scroll", scroll, {passive:true});
  window.addEventListener("resize", refreshBounds);
  refreshBounds();
  return () => {
    window.removeEventListener("scroll", scroll);
    window.removeEventListener("resize", refreshBounds);
    change.disconnect();
    resize.disconnect();
    for (const card of skipped) card.removeAttribute("data-lg-ignore");
  };
}

// The library's rows scroll inside a clipped list. Do not capture hundreds
// of labels when even the bottom edge cannot reach the glass at scrollY 0.
// ResizeObserver runs after layout, including when the hidden panel opens.
function limitLibraryCapture(list, nav, scene) {
  const panel = list.closest("#library");
  if (!panel || list.hasAttribute("data-lg-ignore")) return;
  function refresh() {
    if (!panel.classList.contains("active")) return;
    const box = list.getBoundingClientRect();
    const skip = box.height > 0 && box.bottom + Math.max(0, window.scrollY) < nav.getBoundingClientRect().top - 80;
    if (skip === list.hasAttribute("data-lg-ignore")) return;
    list.toggleAttribute("data-lg-ignore", skip);
    scene.invalidate(panel);
  }
  list.toggleAttribute("data-lg-ignore", true);
  const resize = new ResizeObserver(refresh);
  resize.observe(panel);
  resize.observe(list);
  resize.observe(nav);
  window.addEventListener("resize", refresh);
  refresh();
  return () => {
    window.removeEventListener("resize", refresh);
    resize.disconnect();
    list.toggleAttribute("data-lg-ignore", false);
  };
}

// A visible rail always contains dark ink or a selected pill. Inspect only
// its own bitmap on handoff or a stationary hold, never in the drag loop.
function blankRail(el) {
  const canvas = el.querySelector("canvas[data-lg-canvas]");
  if (!canvas?.width || !canvas.height) return true;
  try {
    const sample = document.createElement("canvas");
    sample.width = 32;
    sample.height = 4;
    const ctx = sample.getContext("2d", {willReadFrequently:true});
    ctx.drawImage(canvas, 0, 0, sample.width, sample.height);
    const { data } = ctx.getImageData(0, 0, sample.width, sample.height);
    for (let i = 0; i < data.length; i += 4) {
      if (data[i+3] > 16 && Math.min(data[i],data[i+1],data[i+2]) < 225) return false;
    }
    return true;
  } catch {
    // A browser can disable canvas readback even when painting works.
    return false;
  }
}

function start() {
  const tracked = new Map();
  const nav = document.querySelector(".tabs");
  const presented = "[data-lg-entered]:is([data-lg-labels],[data-lg-lifted])";
  function visit(root, selector, apply) {
    if (root.matches(selector)) apply(root);
    root.querySelectorAll(selector).forEach(apply);
  }
  const protect = el => el.setAttribute("data-lg-ignore", "");
  visit(document.body, privateContent, protect);
  const scene = createGlassScene({ root:document.body, appearance:"light", adaptive:false, specular:true });

  function hide(state) {
    state.dispose?.();
    state.dispose = null;
    state.checked = false;
  }
  function show(el) {
    const state = tracked.get(el);
    if (!state?.visible || state.dispose || !el.isConnected || scene.error) return;
    if (state.rail && (state.resume || state.held || el.classList.contains("tracking") || !el.querySelector("[data-lens]"))) return;
    // All rails share the worker. A cold in-page mount can start its first
    // render even after the tab bar itself has deferred startup.
    if (state.rail && nav && el !== nav && !tracked.get(nav)?.dispose &&
        (nav.classList.contains("tracking") || tracked.get(nav)?.resume)) return;
    const mount = state.rail ? mountDock : el.matches("input") ? mountField : mountSwitch;
    try {
      state.dispose = mount(el, scene);
    } catch (err) {
      scene.surfaceOf(el)?.remove();
      console.warn("Glass control unavailable", err.name);
    }
  }
  // Keep each rail independent. A first touch must never swap native labels
  // for a canvas under the finger, nor reset an already painted neighbour.
  function protectGesture(el, state) {
    let firstPress = true, retried = false, probe;
    const labeled = "[data-lg-entered][data-lg-labels]:not([data-lg-fallback])";
    const stationary = () => (state.held || el.classList.contains("tracking")) && !el.classList.contains("dragging");
    function checkRail(retry = false, late = false) {
      if (document.hidden || !state.visible || !state.dispose || !stationary() ||
          !el.matches(labeled)) return;
      if (!blankRail(el)) {
        if (!late) probe = setTimeout(() => checkRail(false, true), 600);
        return;
      }
      // Give a transient empty frame a chance to repaint. Only this rail
      // falls back to its live DOM controls until release and handoff.
      if (retry) hide(state);
      else {
        scene.invalidate(el);
        probe = setTimeout(() => checkRail(true, late), 40);
      }
    }
    function handoff() {
      clearTimeout(probe);
      if (scene.error) return;
      if (el.matches(presented)) {
        if (stationary()) probe = setTimeout(checkRail, 120);
        return;
      }
      clearTimeout(state.resume);
      state.resume = 0;
      if (state.held || el.classList.contains("tracking")) {
        hide(state);
        // Cancel only work queued at boot. A later press may overlap the
        // next page entering the viewport and must leave its surface intact.
        if (el === nav && firstPress) {
          firstPress = false;
          for (const [peer, other] of tracked) {
            if (other.rail && other.dispose && !peer.matches("[data-lg-entered]")) hide(other);
          }
        }
        return;
      }
      // Let both the 300 ms native snap and a burst of swipes finish.
      if (state.visible && !state.dispose) state.resume = setTimeout(() => {
        state.resume = 0;
        show(el);
        if (el === nav) for (const [peer, other] of tracked) {
          if (peer !== nav && other.rail && other.visible && !other.dispose) show(peer);
        }
      }, 320);
    }
    const gestures = new MutationObserver(records => {
      // The worker may have acknowledged an empty bitmap. Reject it in
      // the same microtask as the label handoff, before losing the DOM ink.
      // Capture temporarily reveals/restores the labels on the same canvas.
      // Only the first reveal per mount is a handoff.
      if (!state.checked && records.some(r => r.attributeName === "data-lg-labels") && state.dispose &&
          state.visible && !document.hidden && el.matches(labeled)) {
        if (blankRail(el)) {
          hide(state);
          if (!retried) {
            retried = true;
            handoff();
          }
          return;
        }
        state.checked = true;
        retried = false;
      }
      if (records.some(r => r.attributeName === "class")) handoff();
    });
    gestures.observe(el, { attributeFilter:["class","data-lg-labels"] });
    // Panning from an unselected day captures before crossing the drag threshold.
    function capture(event) {
      if (!event.isPrimary) return;
      state.held = event.type === "gotpointercapture";
      handoff();
    }
    if (el.matches(".day-tabs")) {
      el.addEventListener("gotpointercapture", capture);
      el.addEventListener("lostpointercapture", capture);
    }
    return () => {
      clearTimeout(probe);
      clearTimeout(state.resume);
      gestures.disconnect();
      if (el.matches(".day-tabs")) {
        el.removeEventListener("gotpointercapture", capture);
        el.removeEventListener("lostpointercapture", capture);
      }
    };
  }
  const viewport = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      const state = tracked.get(target);
      if (!state) continue;
      state.visible = isIntersecting;
      if (isIntersecting) show(target);
      else if (state.dispose && !target.matches(persistent) &&
               (!state.rail || !target.getClientRects().length)) hide(state);
    }
  }, { rootMargin:"60px" });
  function watch(el) {
    if (tracked.has(el)) return;
    const fixed = el.matches(".tabs");
    const state = { rail:fixed || el.matches(".day-tabs,.view-switch"), visible:fixed || el.matches("input") };
    tracked.set(el, state);
    if (state.rail) state.stopGesture = protectGesture(el, state);
    // The fixed tab bar and the small search adornments need no layout probe.
    if (state.visible) show(el);
    else viewport.observe(el);
  }
  const list = document.querySelector("#exerciseLibraryList");
  const stopLibrary = nav && list && limitLibraryCapture(list, nav, scene);
  let stopTools;
  function watchTools() {
    if (!nav || stopTools) return;
    const tools = document.querySelector("#tools");
    if (tools) stopTools = limitToolCapture(tools, nav, scene);
  }
  const changes = new MutationObserver(records => {
    watchTools();
    let prune = false;
    const rebuilt = new Set();
    for (const { addedNodes, removedNodes, target } of records) {
      if (removedNodes.length) prune = true;
      // Plan edits replace the week strip. Rebind only when the lens itself
      // changes, never when the active button or the page changes.
      if (tracked.get(target)?.rail &&
          [...addedNodes, ...removedNodes].some(n => n.nodeType === 1 && n.matches("[data-lens]"))) rebuilt.add(target);
      for (const node of addedNodes) {
        if (node.nodeType !== 1 || node.hasAttribute("data-lg-canvas")) continue;
        visit(node, privateContent, protect);
        visit(node, controls, watch);
      }
    }
    if (prune) for (const [el, state] of tracked) {
      if (el.isConnected) continue;
      viewport.unobserve(el);
      state.stopGesture?.();
      hide(state);
      tracked.delete(el);
    }
    for (const el of rebuilt) {
      if (!tracked.has(el)) continue;
      hide(tracked.get(el));
      show(el);
    }
  });
  changes.observe(document.body, { childList:true, subtree:true });
  watchTools();
  visit(document.body, controls, watch);
  return {
    scene,
    stop() {
      resetPress();
      stopTools?.();
      stopLibrary?.();
      changes.disconnect();
      viewport.disconnect();
      for (const state of tracked.values()) {
        state.stopGesture?.();
        hide(state);
      }
      tracked.clear();
      scene.destroy();
    }
  };
}

const nativeOnly = () => document.querySelector("meta[http-equiv='Content-Security-Policy' i],#summary");
function refresh() {
  if (contrast.matches) { engine?.stop(); engine = null; }
  // The standalone connection and diagnostic pages use native controls
  // and solid actions. Never capture their pairing codes or open a worker.
  else if (!engine && !nativeOnly()) {
    engine = start();
  }
}
function ready() {
  refresh();
  contrast.addEventListener("change", refresh);
}
if (document.body.hasAttribute("data-training-starting")) {
  const cover = document.querySelector("#trainingBoot");
  let warming = false;
  function onBoot() {
    if (!document.body.hasAttribute("data-training-starting")) {
      boot.disconnect();
      ready();
      return;
    }
    // After successful startup, compile shaders while the cover fades.
    // The worker needs no page data and the scene still waits for dismissal.
    if (warming || !cover?.classList.contains("leaving") || contrast.matches || nativeOnly()) return;
    warming = true;
    loadRenderClient().then(({warmRenderWorker}) => {
      if (!engine && !contrast.matches && !nativeOnly()) warmRenderWorker();
    }).catch(() => {}); // Scene startup retries the optional import.
  }
  const boot = new MutationObserver(onBoot);
  if (cover) boot.observe(cover, { attributeFilter:["class"] });
  boot.observe(document.body, { attributeFilter:["data-training-starting"] });
  onBoot();
} else ready();
