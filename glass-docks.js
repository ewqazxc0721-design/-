// Adapt Moerat's segmented control and floating tab bar to createLiquidDock.
// The app owns navigation, keyboard focus, haptics and the sliding week window.
import { createLensMachine, lensRoom, lensShapes, sameShapes, resolveColor,
  createSpring, springTo, stepSpring } from "./vendor/moerat-0.1.0/index.js?v=5";

const items = ".tab,.day-tab,.view-tab";
const white = [1, 1, 1, 1];
const snap = { dampingRatio:.87, response:.24, clamp:true };

export function mountDock(nav, scene) {
  nav.setAttribute("data-lg-segmented", "");
  nav.setAttribute("data-lg-native-labels", "");
  const buttons = [...nav.querySelectorAll(items)];
  const tabBar = nav.matches(".tabs");
  const profile = tabBar ? "tabBar" : "segmented";
  const strip = nav.querySelector(".day-strip");
  const pill = nav.querySelector("[data-lens]");
  // Foreground ink and its contrast must survive a blank GPU layer. Keep
  // the inset backing on the same spring as the lens, without a readback.
  const guard = nav.ownerDocument.createElement("span");
  guard.setAttribute("aria-hidden", "true");
  guard.setAttribute("data-lg-ignore", "");
  guard.setAttribute("data-lg-guard", "");
  nav.append(guard);
  const active = () => Math.max(0, buttons.findIndex(el => el.classList.contains("active")));
  const events = new AbortController();
  const on = (el, type, fn, capture = false) => el.addEventListener(type, fn, { signal:events.signal, passive:true, capture });
  let machine, surface, layout, contact, previous = [], shade;
  let first = 0, scrollable = false;
  let awake = true, room, landing, drawnX, hovered = null;
  let guardWidth, guardHeight, crossing = false;

  function wake() {
    awake = true;
    scene.requestFrame();
  }
  function center(index) {
    const s = layout.segments[index];
    return s.x + s.width / 2;
  }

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
    const resized = tabBar && layout && (bar.width !== layout.bar.width || bar.height !== layout.bar.height);
    layout = { bar, segments, disabled:buttons.map(b => b.disabled), dpr:devicePixelRatio || 1 };
    if (guardWidth !== segments[0].width || guardHeight !== segments[0].height) {
      guardWidth = segments[0].width;
      guardHeight = segments[0].height;
      guard.style.width = guardWidth + "px";
      guard.style.height = guardHeight + "px";
    }
    if (machine) machine.layout(layout);
    else machine = createLensMachine(layout, active(), {
      profile, reducedMotion:() => scene.reducedMotion,
      // A stationary rail lets the renderer reuse the glass outside the
      // moving lens. Keep the lens lift, deformation and magnification.
      ...(tabBar ? { scale:1, pullLimit:0 } : {})
    });
    if (resized) {
      // A rotation can invalidate the last rendered center before capture loss.
      contact = landing = drawnX = null;
      machine.release(false);
      machine.select(active(), false);
    } else if (!machine.touching && active() !== machine.selected) machine.select(active());
    const next = lensRoom(layout, profile);
    // The rail itself stays put. Only the lifted lens and its soft edge
    // need extra pixels, not the engine's full floating-panel margin.
    if (!surface) surface = scene.addSurface(nav, { ...next, bleed:18, radius:"capsule", smoothing:0,
      labelsInGlass:false, steady:true, specular:false });
    else if (room.lensHeight !== next.lensHeight || room.overhang !== next.overhang) surface.update(next);
    room = next;
    shade = resolveColor("var(--dark-glass-surface)", nav);
    wake();
    return e => ({ x:(e.clientX - bounds.left) * sx, y:(e.clientY - bounds.top) * sy });
  }

  function paint(now, dt) {
    if (!machine || !awake) return false;
    const frame = machine.advance(dt, now);
    // Use the latest touch displacement, preserving the initial grab offset.
    // The spring model still supplies both axes of the lens's changing size.
    if (landing || (tabBar && contact?.x != null)) {
      if (landing) {
        const target = center(contact?.index ?? machine.selected);
        if (landing.target !== target) springTo(landing, target, snap);
        if (scene.reducedMotion) landing.value = landing.target;
        else stepSpring(landing, dt);
      }
      if (contact?.approach && (scene.reducedMotion || !stepSpring(contact.approach, dt))) {
        contact.approach = null;
      }
      // Account for work since the start of this frame plus a short worker
      // handoff. Only extrapolate steady touches, by at most two pixels.
      // Selection always uses the real release point in createLiquidDock.
      let lead = 0;
      if (contact?.lead && !scene.reducedMotion && now-contact.time < 18) {
        if (contact.fresh) {
          const horizon = Math.min(3, Math.max(0,performance.now()-now) + .5);
          contact.correction = Math.max(-2, Math.min(2,contact.lead*horizon));
          contact.fresh = false;
        }
        lead = contact.correction;
      }
      const follow = landing ? landing.value : Math.max(center(0),
        Math.min(center(buttons.length-1), contact.x + lead + (contact.approach?.value ?? 0)));
      const x = follow - frame.pill.width / 2;
      frame.pill = frame.lens = { ...frame.pill, x };
      if (landing && (scene.reducedMotion || (!landing.active && !frame.moving))) landing = null;
    }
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
      const r = frame.pill;
      guard.style.transform = "translate3d(" + r.x + "px," + r.y + "px,0) scale(" +
        r.width / guardWidth + "," + r.height / guardHeight + ")";
      surface.setShapes(shapes, "lens");
      previous = shapes;
      drawnX = frame.pill.x + frame.pill.width / 2;
    }
    awake = frame.moving || !!landing?.active || !!contact?.approach || !!(contact?.lead && now-contact.time < 18);
    const moving = awake || nav.classList.contains("dragging") || !!(contact && contact.index !== machine.selected);
    if (moving !== crossing) {
      crossing = moving;
      nav.toggleAttribute("data-lg-moving", moving);
    }
    return awake;
  }

  function sync() {
    if (!machine || contact) return;
    if (scrollable && first !== Number(strip.style.getPropertyValue("--day-start"))) measure();
    if (active() !== machine.selected) machine.select(active());
    wake();
  }
  function release(commit) {
    if (!contact) return;
    // Wide in-page segments can still be several pixels off-center after
    // the native snap. Land from the last painted center on these too.
    const x = tabBar && contact.x == null ? null : drawnX;
    contact = null;
    machine.release(commit);
    sync();
    // Do not expose the lagging internal spring on the first release frame.
    if (x != null && !scene.reducedMotion) {
      landing = createSpring(x);
      springTo(landing, center(machine.selected), snap);
    }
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
  // Measure the fixed rail during capture, before the native drag handler
  // changes the tracking classes. Moves and release keep their normal order.
  on(nav, "pointerdown", e => {
    const index = buttons.indexOf(e.target.closest(items));
    if (index < 0 || contact || !e.isPrimary || e.button !== 0) return;
    let point;
    // The ResizeObserver already measured all four cells. Only the screen
    // origin can move with a viewport shift during an otherwise stable layout.
    if (tabBar && layout) {
      const bounds = nav.getBoundingClientRect();
      if (bounds.width && bounds.height && Math.abs(bounds.width-layout.bar.width)<.5 &&
          Math.abs(bounds.height-layout.bar.height)<.5) {
        const sx = layout.bar.width / bounds.width, sy = layout.bar.height / bounds.height;
        point = e => ({ x:(e.clientX-bounds.left)*sx, y:(e.clientY-bounds.top)*sy });
      }
    }
    point ??= measure();
    if (!point) return;
    const origin = point(e);
    // Re-grabbing the rail must not resurrect the internal follow spring.
    const start = center(index);
    if (!tabBar) landing = null;
    contact = { id:e.pointerId, index, point, offset:start-origin.x, x:null,
      time:e.timeStamp, lead:0, velocity:0 };
    machine.press(index, origin);
    wake();
  }, tabBar);
  on(nav, "pointermove", e => {
    if (contact?.id === e.pointerId) {
      // createLiquidDock decides the axis first. A vertical swipe can
      // cancel tracking before WebKit sends lostpointercapture.
      if (e.pointerType === "touch" && !nav.classList.contains("dragging")) {
        // Browsing from an unselected day waits for the horizontal threshold
        // before tracking. Keep that capture, but never pull on vertical jitter.
        const waitingForPan = scrollable && contact.index !== active();
        if (!waitingForPan && !nav.classList.contains("tracking")) release(false);
        return;
      }
      const p = contact.point(e);
      if (tabBar) {
        // A tap on a different tab uses the original sliding selection.
        // If it becomes a drag, bridge any unfinished travel without a jump.
        if (contact.x == null && drawnX != null) {
          const gap = drawnX - center(contact.index);
          if (Math.abs(gap)>1 && !scene.reducedMotion) {
            contact.approach = createSpring(gap);
            springTo(contact.approach, 0, { ...snap, response:.105 });
          }
          landing = null;
        }
        const x = Math.max(center(0), Math.min(center(buttons.length-1), p.x + contact.offset));
        const elapsed = e.timeStamp-contact.time;
        const v = e.pointerType === "touch" && contact.x != null && elapsed >= 2 && elapsed <= 34 ? (x-contact.x)/elapsed : 0;
        contact.lead = v*contact.velocity > 0 ? Math.sign(v)*Math.min(1,Math.abs(v),Math.abs(contact.velocity)) : 0;
        contact.fresh = true;
        contact.x = x;
        contact.velocity = v;
        contact.time = e.timeStamp;
      }
      machine.move(p);
    } else if (!tabBar && machine && !contact && e.pointerType !== "touch") {
      const index = buttons.indexOf(e.target.closest(items));
      const next = index < 0 ? null : index;
      if (hovered === next) return;
      machine.hover(hovered = next);
    } else return;
    wake();
  });
  if (!tabBar) on(nav, "pointerleave", () => {
    if (hovered !== null) { machine?.hover(hovered = null); wake(); }
  });
  for (const type of ["pointerup","pointercancel","lostpointercapture"]) {
    on(nav, type, e => { if (contact?.id === e.pointerId) release(type === "pointerup"); });
  }
  on(window, "blur", () => release(false));
  if (typeof matchMedia === "function") on(matchMedia("(prefers-reduced-motion: reduce)"), "change", wake);
  return () => {
    events.abort();
    changes.disconnect();
    resize.disconnect();
    stop();
    surface?.remove();
    guard.remove();
    nav.removeAttribute("data-lg-moving");
    nav.removeAttribute("data-lg-native-labels");
    nav.removeAttribute("data-lg-segmented");
  };
}
