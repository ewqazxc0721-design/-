// Adapt Moerat's segmented control and floating tab bar to createLiquidDock.
// The app owns navigation, keyboard focus, haptics and the sliding week window.
import { createLensMachine, lensRoom, lensShapes, sameShapes, resolveColor } from "./vendor/moerat-0.1.0/index.js?v=3";

const items = ".tab,.day-tab,.view-tab";
const white = [1, 1, 1, 1];

export function mountDock(nav, scene) {
  nav.setAttribute("data-lg-segmented", "");
  const buttons = [...nav.querySelectorAll(items)];
  const tabBar = nav.matches(".tabs");
  const profile = tabBar ? "tabBar" : "segmented";
  const strip = nav.querySelector(".day-strip");
  const pill = nav.querySelector("[data-lens]");
  const active = () => Math.max(0, buttons.findIndex(el => el.classList.contains("active")));
  const events = new AbortController();
  const on = (el, type, fn) => el.addEventListener(type, fn, { signal:events.signal, passive:true });
  let machine, surface, layout, contact, previous = [], shade;
  let first = 0, scrollable = false;

  function measure() {
    const bounds = nav.getBoundingClientRect();
    if (!bounds.width || !bounds.height || !buttons.length) return;
    const bar = { x:0, y:0, width:nav.offsetWidth, height:nav.offsetHeight };
    const sx = bar.width / bounds.width, sy = bar.height / bounds.height;
    // This rail uses the same inset on all sides. Its hit columns already
    // include the space the upstream demo adds around a floating tab.
    const segments = buttons.map(btn => {
      const b = btn.getBoundingClientRect();
      return { x:(b.left - bounds.left) * sx, y:(b.top - bounds.top) * sy,
        width:b.width * sx, height:b.height * sy };
    });
    if (segments.some(s => !s.width || !s.height)) return;
    scrollable = strip && segments.length * segments[0].width > bar.width;
    if (scrollable) {
      first = Number(strip.style.getPropertyValue("--day-start")) || 0;
      const left = (strip.parentElement.getBoundingClientRect().left - bounds.left) * sx;
      segments.forEach((s, i) => { s.x = left + (i - first) * segments[0].width; });
    }
    layout = { bar, segments, disabled:buttons.map(b => b.disabled), dpr:devicePixelRatio || 1 };
    if (machine) machine.layout(layout);
    else machine = createLensMachine(layout, active(), { profile, reducedMotion:() => scene.reducedMotion });
    if (!machine.touching && active() !== machine.selected) machine.select(active());
    const room = lensRoom(layout, profile);
    if (surface) surface.update(room);
    else surface = scene.addSurface(nav, { ...room, radius:"capsule", smoothing:0, labelsInGlass:true, steady:true });
    shade = resolveColor("var(--dark-glass-surface)", nav);
    scene.requestFrame();
    return e => ({ x:(e.clientX - bounds.left) * sx, y:(e.clientY - bounds.top) * sy });
  }

  function paint(now, dt) {
    if (!machine) return false;
    const frame = machine.advance(dt, now);
    // The mobile week can pan while the active date stays fixed. Follow
    // its existing offset without measuring layout in a drag frame.
    if (scrollable && contact && nav.classList.contains("dragging")) {
      const left = parseFloat(pill.style.transform.split("(")[1]);
      if (Number.isFinite(left)) {
        const x = left + (layout.segments[0].width - frame.pill.width) / 2;
        frame.pill = frame.lens = { ...frame.pill, x };
      }
    }
    // Keep an opaque selection mask behind white glyphs during lift.
    const shapes = lensShapes({ ...frame, pillAlpha:1 }, {
      bar:"capsule", segment:null, restBar:layout.bar, tabBar, selectionColor:white
    });
    for (const s of shapes) {
      if (s.role === "pill" && s.rect === frame.pill) s.tint = shade;
    }
    if (!sameShapes(previous, shapes)) {
      surface.setShapes(shapes, "lens");
      previous = shapes;
    }
    return frame.moving;
  }

  function sync() {
    if (!machine || contact) return;
    if (scrollable && first !== Number(strip.style.getPropertyValue("--day-start"))) measure();
    if (active() !== machine.selected) machine.select(active());
    scene.requestFrame();
  }
  function release(commit) {
    if (!contact) return;
    contact = null;
    machine.release(commit);
    sync();
  }
  measure();
  const stop = scene.animate(paint, { movesLayout:false });
  const resize = new ResizeObserver(measure);
  resize.observe(nav);
  const changes = new MutationObserver(sync);
  for (const el of buttons) {
    resize.observe(el);
    changes.observe(el, { attributeFilter:["class", "aria-current"] });
  }
  if (strip) changes.observe(strip, { attributeFilter:["style"] });
  on(nav, "pointerdown", e => {
    const index = buttons.indexOf(e.target.closest(items));
    if (index < 0 || contact || !e.isPrimary || e.button !== 0) return;
    const point = measure();
    if (!point) return;
    contact = { id:e.pointerId, point };
    machine.press(index, point(e));
    scene.requestFrame();
  });
  on(nav, "pointermove", e => {
    if (contact?.id === e.pointerId) {
      // createLiquidDock decides the axis first. A vertical swipe can
      // cancel tracking before WebKit sends lostpointercapture.
      if (tabBar && e.pointerType === "touch" && !nav.classList.contains("dragging")) {
        if (!nav.classList.contains("tracking")) release(false);
        return;
      }
      machine.move(contact.point(e));
    } else if (machine && !contact && e.pointerType !== "touch") {
      const index = buttons.indexOf(e.target.closest(items));
      machine.hover(index < 0 ? null : index);
    } else return;
    scene.requestFrame();
  });
  on(nav, "pointerleave", () => { machine?.hover(null); scene.requestFrame(); });
  for (const type of ["pointerup","pointercancel","lostpointercapture"]) {
    on(nav, type, e => { if (contact?.id === e.pointerId) release(type === "pointerup"); });
  }
  on(window, "blur", () => release(false));
  return () => {
    events.abort();
    changes.disconnect();
    resize.disconnect();
    stop();
    surface?.remove();
    nav.removeAttribute("data-lg-segmented");
  };
}
