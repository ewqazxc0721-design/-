import { createSwitchMachine, forecast, lookAhead, sameShapes, thumbShapes } from './vendor/moerat-0.1.0/index.js?v=5';

function decoration(name, value = '') {
  const node = document.createElement('i');
  node.setAttribute(name, value);
  node.setAttribute('aria-hidden', 'true');
  return node;
}

// Keep the native thumb perceptible even at full glass lift, including the
// predicted frames the iOS compositor may play without a main-thread draw.
function faceOpacity(progress) {
  return Math.max(.65, 1 - progress);
}

// The decorative lens can stretch past the end stops. The native state
// indicator must keep its entire silhouette inside the 28px track.
function thumbOffset(offset, travel, rtl) {
  return rtl ? Math.max(-travel, Math.min(0, offset)) : Math.min(travel, Math.max(0, offset));
}

// DOM adapter for moerat's Switch. The workout page owns the checked state
// and all wake-lock side effects through its existing delegated click handler.
export function mountSwitch(el, scene) {
  const thumb = el.querySelector(':scope > span');
  if (!thumb || !scene || scene.error || el.hasAttribute('data-lg-switch')) return () => {};

  const checked = () => el.getAttribute('aria-checked') === 'true';
  const disabled = () => el.disabled || el.getAttribute('aria-disabled') === 'true';
  const machine = createSwitchMachine(checked(), { reducedMotion: () => scene.reducedMotion });
  const track = decoration('data-lg-switch-track', 'off');
  const well = decoration('data-lg-switch-track', 'on');
  const stage = scene.controllers ? decoration('data-lg-thumb-stage') : null;
  const face = decoration('data-lg-thumb-face');
  face.setAttribute('data-lg-ignore', '');
  el.setAttribute('data-lg-switch', '');
  el.toggleAttribute('data-lg-on', checked());
  thumb.setAttribute('data-lg-switch-thumb', '');
  if (stage) {
    thumb.setAttribute('data-lg-ignore', '');
    el.prepend(stage);
  }
  el.prepend(track, well);
  thumb.append(face);

  const controller = new AbortController();
  const { signal } = controller;
  let surface, pad, stop, resize, observer;
  let active = null, releasedAt = -Infinity;
  let previous = [], offset, opacity, fill, rtl, travel, thumbSize;
  let awake = true, lastSize;

  function wake() {
    awake = true;
    scene.requestFrame();
  }

  function layout() {
    const style = getComputedStyle(thumb);
    const width = parseFloat(getComputedStyle(el).width) || el.clientWidth;
    rtl = style.direction === 'rtl';
    thumbSize = {
      width: parseFloat(style.width) || thumb.offsetWidth || 37,
      height: parseFloat(style.height) || thumb.offsetHeight || 24
    };
    const inset = parseFloat(style.insetInlineStart) || 0;
    travel = Math.max(0, width - thumbSize.width - 2 * inset);
    machine.layout({ width, travel, rtl, thumbSize });
    wake();
  }

  function paint(now, dt) {
    if (!awake && lastSize === surface.size) return false;
    lastSize = surface.size;
    const frame = machine.advance(dt, now);
    const ahead = stage && frame.moving
      ? lookAhead(machine.revision, () => forecast(machine, (dt, at) => machine.advance(dt, now + at * 1000)))
      : null;
    const x = thumbOffset(frame.offset, travel, rtl);
    if (!stage && offset !== x) {
      offset = x;
      thumb.style.translate = offset + 'px 0';
    }
    if (fill !== frame.well) {
      fill = frame.well;
      well.style.opacity = String(fill);
    }
    if (ahead || opacity !== faceOpacity(frame.progress)) {
      opacity = faceOpacity(frame.progress);
      scene.glide(face, { opacity: String(opacity) }, ahead?.plan(f => ({ opacity: String(faceOpacity(f.progress)) })));
    }
    el.toggleAttribute('data-lg-on', frame.on);
    const size = stage ? thumbSize : surface.size;
    let shapes = thumbShapes(size, frame);
    // iOS keeps the glass canvas across the full travel and moves the DOM
    // face in the compositor. Other browsers move the canvas with the thumb.
    if (stage) {
      const base = rtl ? surface.size.width - size.width : 0;
      const placement = f => ({ transform:'translate3d(' + thumbOffset(f.offset, travel, rtl) + 'px,0,0)' });
      scene.glide(thumb, placement(frame), ahead?.plan(placement));
      shapes = shapes.map(shape => ({
        ...shape, rect: { ...shape.rect, x: shape.rect.x + base + frame.offset }
      }));
    }
    if (!sameShapes(previous, shapes)) {
      previous = shapes;
      surface.setShapes(shapes, 'thumb');
    }
    awake = frame.moving;
    return awake;
  }

  function press(source, x) {
    if (disabled() || machine.pressed || !el.isConnected) return false;
    active = source;
    layout();
    machine.press(x, performance.now());
    return true;
  }

  function drag(x) {
    machine.drag(x);
    wake();
  }

  function release(commit) {
    if (!machine.pressed) return;
    if (active !== 'keyboard') releasedAt = performance.now();
    active = null;
    const next = machine.release(commit && !disabled() && el.isConnected, performance.now());
    // iOS drag pads and drags outside the track may not produce a click.
    // Only send a click for an actual change, never for preview or cancel.
    if (next !== null && next !== checked()) el.click();
    machine.setChecked(checked());
    wake();
  }

  function localX(e) {
    const rect = el.getBoundingClientRect();
    return (e.clientX - rect.left) * el.offsetWidth / (rect.width || 1);
  }

  function cleanup() {
    controller.abort();
    observer?.disconnect();
    resize?.disconnect();
    stop?.();
    pad?.destroy();
    surface?.remove();
    if (stage) {
      scene.glide(thumb, null);
      scene.glide(face, null);
      thumb.removeAttribute('data-lg-ignore');
      thumb.style.removeProperty('transform');
      stage.remove();
    }
    track.remove();
    well.remove();
    face.remove();
    thumb.style.removeProperty('translate');
    thumb.removeAttribute('data-lg-switch-thumb');
    el.removeAttribute('data-lg-padded');
    el.removeAttribute('data-lg-on');
    el.removeAttribute('data-lg-switch');
  }

  try {
    // Match the upstream thumb's vertical lift and horizontal stretch bounds.
    layout();
    surface = scene.addSurface(stage || thumb, {
      radius: 'capsule', material: 'clear', body: false,
      lensHeight: Math.ceil(thumbSize.height * 1.7),
      overhang: Math.ceil(thumbSize.width * .62 + (stage ? 12 : 0))
    });
    paint(performance.now(), 0);
    stop = scene.animate(paint, { movesLayout: !stage });
    if (typeof ResizeObserver !== 'undefined') {
      resize = new ResizeObserver(layout);
      resize.observe(el);
      resize.observe(thumb);
    }
    observer = new MutationObserver(() => {
      if (disabled()) release(false);
      machine.setChecked(checked());
      wake();
    });
    observer.observe(el, { attributeFilter: ['aria-checked', 'disabled', 'aria-disabled'] });

    pad = scene.createDragPad(el, {
      down: ({ x }) => press('touch', x),
      move: ({ x }) => { if (active === 'touch') drag(x); },
      up: commit => { if (active === 'touch') release(commit); }
    });
    if (pad) el.setAttribute('data-lg-padded', '');

    el.addEventListener('pointerdown', e => {
      if (e.defaultPrevented || e.button !== 0 || (pad && e.pointerType === 'touch')) return;
      if (!press(e.pointerId, localX(e))) return;
      try { el.setPointerCapture?.(e.pointerId); } catch { /* A short tap may already have ended. */ }
    }, { signal });
    el.addEventListener('pointermove', e => {
      if (e.pointerId === active) drag(localX(e));
    }, { signal });
    el.addEventListener('pointerleave', e => {
      if (e.pointerId === active && !el.hasPointerCapture?.(e.pointerId)) release(false);
    }, { signal });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      el.addEventListener(type, e => {
        if (e.pointerId === active) release(type === 'pointerup' && !e.defaultPrevented);
      }, { signal });
    }
    // Keep native keyboard, assistive and programmatic clicks (detail === 0).
    // training-ui handles clicks on document in the capture phase. Suppress
    // the duplicate physical click before it reaches that delegated handler.
    window.addEventListener('click', e => {
      if (!el.contains(e.target)) return;
      if (!disabled() && !((e.detail > 0 || e.pointerType) && performance.now() - releasedAt < 500)) return;
      releasedAt = -Infinity;
      e.preventDefault();
      e.stopImmediatePropagation();
    }, { signal, capture: true });
    el.addEventListener('keydown', e => {
      if (e.key === 'Escape') release(false);
      if (e.key !== ' ' && e.key !== 'Enter') return;
      if (e.repeat || active !== null) e.preventDefault();
      else if (!e.defaultPrevented) press('keyboard', 0);
    }, { signal });
    el.addEventListener('keyup', e => {
      if (active === 'keyboard' && (e.key === ' ' || e.key === 'Enter')) release(false);
    }, { signal });
    el.addEventListener('blur', () => { if (active === 'keyboard') release(false); }, { signal });
    window.addEventListener('blur', () => release(false), { signal });
    return cleanup;
  } catch (error) {
    cleanup();
    throw error;
  }
}
