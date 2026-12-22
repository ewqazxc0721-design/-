// Optional motion only. Keep solid fills, labels and native hit areas in
// the DOM. The app remains the sole owner of clicks, drags and selection.
import { createLensMachine, createPressMachine } from "./vendor/moerat-0.1.0/motion.js";

const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const passive = { capture: true, passive: true };
const animated = new WeakMap();
let held;

// Only animate the pressed control and its release. No polling, canvas,
// element replacement or per-row listeners on the exercise catalogue.
function animate(el, sample) {
  animated.get(el)?.stop();
  let last = performance.now();
  let frame;
  function stop() {
    cancelAnimationFrame(frame);
    el.removeAttribute("data-glass-press");
    el.style.removeProperty("--press-scale");
    animated.delete(el);
  }
  function draw(now) {
    frame = 0;
    if (!el.isConnected || reduced.matches) return stop();
    const state = sample(Math.max(0, Math.min(.05, (now - last) / 1000)), now);
    last = now;
    if (!state.moving && !state.pressed) return stop();
    el.style.setProperty("--press-scale", state.scale);
    if (state.moving) frame = requestAnimationFrame(draw);
  }
  function run() {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(draw);
  }
  el.setAttribute("data-glass-press", "");
  animated.set(el, { stop });
  run();
  return run;
}

function pressButton(el) {
  const { width, height } = el.getBoundingClientRect();
  if (!width || !height) return;
  const spring = createPressMachine({ scale: 1 + Math.min(.06, 5 / width) });
  spring.size(width, height);
  spring.press();
  const run = animate(el, dt => {
    const state = spring.advance(dt);
    return { scale: state.scale.toFixed(4), moving: state.moving, pressed: spring.pressed };
  });
  return { release() { spring.release(); run(); } };
}

function pressTab(tab, event) {
  const nav = tab.closest(".tabs");
  const indicator = nav?.querySelector("[data-lens]");
  if (!indicator) return;
  const tabs = Array.from(nav.querySelectorAll(".tab"));
  const rect = nav.getBoundingClientRect();
  // Only read layout on contact. createLiquidDock positions the pill;
  // moerat's motion drives the change of shape independently.
  const segments = tabs.map(item => {
    const box = item.getBoundingClientRect();
    return { x:box.left - rect.left, y:box.top - rect.top, width:box.width, height:box.height };
  });
  const index = tabs.indexOf(tab);
  const { width, height } = segments[index];
  if (!width || !height) return;
  const lens = createLensMachine({
    bar:{ x:0, y:0, width:rect.width, height:rect.height }, segments, dpr:devicePixelRatio || 1
  }, Math.max(0, tabs.findIndex(item => item.classList.contains("active"))));
  const point = e => ({ x:e.clientX - rect.left, y:e.clientY - rect.top });
  lens.press(index, point(event));
  const run = animate(indicator, (dt, now) => {
    const state = lens.advance(dt, now);
    // Limit expansion to the rail inset, including at the screen edges.
    const x = Math.min(width + 8, state.lens.width) / width;
    const y = Math.min(height + 8, state.lens.height) / height;
    return { scale:x.toFixed(4) + " " + y.toFixed(4), moving:state.moving, pressed:lens.touching };
  });
  return {
    move(e) { lens.move(point(e)); run(); },
    release(commit) { lens.release(commit); run(); }
  };
}

function release(event) {
  if (!held || (event.pointerId != null && held.id !== event.pointerId)) return;
  held.motion.release(event.type === "pointerup");
  held = null;
}

document.addEventListener("pointerdown", event => {
  if (!event.isPrimary || event.button !== 0 || reduced.matches) return;
  release({ type:"cancel" });
  const el = event.target.closest("button, a.btn, a.btn-outline, summary, [role=button]:not(svg *)");
  if (!el || el.matches(":disabled,[aria-disabled=true],.day-tab,.view-tab,.pe-grip,.pe-remove,.wo-switch")) return;
  const motion = el.matches(".tab") ? pressTab(el, event) : pressButton(el);
  if (motion) held = { id:event.pointerId, motion };
}, passive);
document.addEventListener("pointermove", event => {
  if (held?.id === event.pointerId) held.motion.move?.(event);
}, passive);
for (const type of ["pointerup", "pointercancel", "lostpointercapture", "blur"]) {
  window.addEventListener(type, release, type === "blur" ? false : passive);
}
reduced.addEventListener("change", release);
