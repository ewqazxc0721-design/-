// DOM equivalent of upstream useActionPress. Preserve native click targets,
// form semantics, author transforms and solid fills for custom surfaces.
import { createPressMachine, forecast, lookAhead, press } from "./vendor/moerat-0.1.0/index.js?v=4";

const quiet = matchMedia("(prefers-reduced-motion: reduce)");
const passive = { capture:true, passive:true };
const target = "button,a[href],summary,[data-lg-select-option],select:not([multiple]),[role=button]";
const rows = ".wo-item,.wo-history-bar,.day-row,summary,.exercise-library-entry,[role=option]";
const actions = ".wo-link,.pe-grip,.pe-remove,svg [data-muscle],[data-lg-menu-item],a:not(.btn,.btn-outline)";
const current = new WeakMap();

export function installPress(getScene) {
  let held;
  const running = new Set();

  function begin(el, event) {
    if (!el || quiet.matches || el.matches(":disabled,[aria-disabled=true],.tab,.day-tab,.view-tab,.wo-switch,.day-row,.calendar-cell,.exercise-library-entry,.wo-item,.wo-history-bar,.character-card-item,summary")) return;
    finish();
    const old = current.get(el);
    old?.stop();
    const box = el.getBoundingClientRect();
    const w = el.offsetWidth ?? box.width, h = el.offsetHeight ?? box.height;
    if (!box.width || !box.height || !w || !h) return;
    const scale = el.matches(rows) ? .98 : el.matches(actions) ? .945 : undefined;
    const machine = old?.machine ?? createPressMachine({
      scale, pullLimit:scale ? press.actionLimit : press.pullLimit, reducedMotion:() => quiet.matches
    });
    const scene = getScene();
    const playback = scene?.controllers && el instanceof HTMLElement && !el.style.transform && getComputedStyle(el).transform === "none";
    const point = e => ({ x:(e.clientX - box.left) * w / box.width, y:(e.clientY - box.top) * h / box.height });
    const style = ({body:b}) => ({ transform:"translate3d(" + (b.x + (b.width-w)/2) +
      "px," + (b.y + (b.height-h)/2) + "px,0) scale(" + b.width/w + "," + b.height/h + ")" });
    let cancel, raf, last;
    function stop() {
      running.delete(stop);
      cancel?.();
      cancelAnimationFrame(raf);
      if (playback) { scene.glide(el, null); el.style.transform = ""; }
      el.removeAttribute("data-glass-press");
      el.style.removeProperty("--press-scale");
      el.style.removeProperty("--press-offset");
      current.delete(el);
    }
    function draw(now, dt) {
      const frame = machine.advance(dt);
      if (!el.isConnected || quiet.matches || (!machine.pressed && !frame.moving)) {
        stop();
        return false;
      }
      if (playback) {
        const ahead = frame.moving && lookAhead(machine.revision, () => forecast(machine, t => machine.advance(t)));
        scene.glide(el, style(frame), ahead ? ahead.plan(style) : undefined);
      } else {
        const b = frame.body;
        el.style.setProperty("--press-scale", b.width/w + " " + b.height/h);
        el.style.setProperty("--press-offset", (b.x + (b.width-w)/2) + "px " + (b.y + (b.height-h)/2) + "px");
      }
      return frame.moving;
    }
    // Standalone diagnostic pages disallow blob workers. Use the same
    // motion on the browser clock, without changing their CSP.
    function tick(now) {
      raf = 0;
      const dt = Math.min(.05, (now - last)/1000);
      last = now;
      if (draw(now, dt)) raf = requestAnimationFrame(tick);
    }
    function wake() {
      if (scene && !scene.error) scene.requestFrame();
      else if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
    }
    machine.size(w,h);
    machine.press(event.pointerId == null ? undefined : point(event));
    el.setAttribute("data-glass-press", "");
    running.add(stop);
    current.set(el, { machine, stop });
    if (scene && !scene.error) cancel = scene.animate(draw, { movesLayout:!scale });
    wake();
    held = {
      id:event.pointerId, key:event.key,
      move(e) { machine.move(point(e)); wake(); },
      release() { machine.release(); wake(); }
    };
  }

  function finish(e) {
    if (!held || (e?.pointerId != null && held.id !== e.pointerId)) return;
    held.release();
    held = null;
  }
  document.addEventListener("pointerdown", e => {
    // A long touch can turn into a scroll. Keep its feedback inside the
    // original button via :active, without a growing compositor layer.
    if (e.pointerType === "touch" || e.pointerType === "pen") return;
    if (e.button === 0 && e.isPrimary) begin(e.target.closest(target), e);
  }, passive);
  window.addEventListener("pointermove", e => { if (held?.id === e.pointerId) held.move(e); }, passive);
  for (const type of ["pointerup","pointercancel","lostpointercapture"]) window.addEventListener(type, finish, passive);
  document.addEventListener("keydown", e => {
    if (!e.repeat && (e.key === "Enter" || e.key === " ") && e.target.matches(target)) begin(e.target,e);
  }, passive);
  document.addEventListener("keyup", e => { if (held?.key === e.key) finish(); }, passive);
  window.addEventListener("blur", finish);
  function reset() {
    held = null;
    for (const stop of running) stop();
  }
  quiet.addEventListener("change", reset);
  return reset;
}
