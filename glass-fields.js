// Native field adapter for @moerat/liquid-glass (MIT). Keep form ownership
// and events on the original fields, and use the upstream menu state machine.
import {
  createMorph, retarget, stepMorph, morphFrame, contentBlur, setFilter,
  createPressMachine, fitSearchRing
} from './vendor/moerat-0.1.0/index.js?v=3';

const nativeUI = matchMedia('(forced-colors: active), (prefers-contrast: more), (prefers-reduced-transparency: reduce)');
const radius = 28;
let nextId = 0;

function part(name, parent, tag = 'div') {
  const node = document.createElement(tag);
  node.setAttribute('data-lg-' + name, '');
  parent?.append(node);
  return node;
}

function icon(parent, path) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  const line = document.createElementNS(ns, 'path');
  line.setAttribute('d', path);
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.append(line);
  parent.append(svg);
  return svg;
}

// Use the original spring timings, panel/trigger merge and label transform.
// Only the empty surface and menu geometry go to the renderer.
function animateMenu(scene, surface, clip, list, el, bounds) {
  const motion = createMorph();
  let stop;
  return (open, done) => {
    stop?.();
    if (open == null) return;
    const instant = scene.reducedMotion || scene.error;
    retarget(motion, open, !!instant);
    function draw() {
      const { panel } = bounds;
      const frame = morphFrame(motion, bounds);
      const { x, y, width, height } = frame.panel;
      function body(rect, corner) {
        const r = Math.min(corner, rect.width / 2, rect.height / 2);
        return { role: 'body', rect, radii: [r,r,r,r], merge: frame.merge,
          lift: 0, magnify: 1, alpha: 1, tint: null, light: 0 };
      }
      const shapes = [body(frame.panel, frame.corner)];
      if (frame.buttonScale > .01) shapes.push(body(frame.button, Infinity));
      surface.setShapes(shapes, 'morph');
      el.style.setProperty('--field-face', frame.iconAlpha);
      clip.style.clipPath = open && frame.grown >= .998 ? '' :
        `inset(${y}px ${panel.width-x-width}px ${panel.height-y-height}px ${x}px round ${frame.corner}px)`;
      list.style.transformOrigin = frame.anchorRest;
      list.style.transform = `translate3d(${frame.shift.x}px,${frame.shift.y}px,0) scale(${frame.contentScale})`;
      list.style.opacity = frame.contentAlpha;
      setFilter(list, open ? contentBlur(frame.blur, frame.contentAlpha) : '');
    }
    function settle() {
      stop?.();
      if (open) {
        surface.setShapes([], 'morph');
        list.style.transform = '';
      } else done();
    }
    if (instant) {
      if (open) draw();
      settle();
      return;
    }
    draw();
    let last = performance.now();
    stop = scene.animate(now => {
      const moving = stepMorph(motion, Math.max(0, now - last) / 1000);
      last = Math.max(now, last);
      draw();
      if (moving && (open || motion.open.value > .006 || Math.abs(1-motion.trigger.value) >= .012)) return true;
      settle();
      return false;
    }, { movesLayout: false });
  };
}

function showList(el, scene, onClosed) {
  const popup = part('menu-popup');
  popup.dataset.lgSelectPopup = '';
  popup.id = 'field-menu-' + ++nextId;
  popup.tabIndex = -1;
  popup.setAttribute('role', 'listbox');
  popup.setAttribute('aria-label', el.getAttribute('aria-label') ||
    el.labels?.[0]?.firstChild?.nodeValue?.trim() || '选择选项');
  const clip = part('menu-clip', popup);
  clip.dataset.lgIgnore = '';
  const list = part('menu-content', clip);
  const options = Array.from(el.options).filter(option => !option.hidden);
  const rows = options.map((option, i) => {
    const row = part('menu-item', list);
    row.id = popup.id + '-' + i;
    row.dataset.lgSelectOption = '';
    row.setAttribute('role', 'option');
    row.setAttribute('aria-selected', String(option.selected));
    if (option.disabled) row.setAttribute('aria-disabled', 'true');
    part('menu-label', row, 'span').textContent = option.label;
    if (option.selected) icon(row, 'M5 12l4 4 10-10').dataset.lgSelectCheck = '';
    return row;
  });
  (el.closest('dialog[open]') || document.body).append(popup);
  const surface = scene.addSurface(popup, { radius, body: true, floating: true,
    liftable: true, shadowLift: 1, material: 'regular', specular: false, labelsInGlass: false });
  const bounds = { seedless: false, radius, side: 'bottom' };
  const animate = animateMenu(scene, surface, clip, list, el, bounds);
  const events = new AbortController();
  const { signal } = events;
  const priorControls = el.getAttribute('aria-controls');
  const priorExpanded = el.getAttribute('aria-expanded');
  const watch = new MutationObserver(() => close(true));
  let active = options.findIndex(option => option.selected && !option.disabled);
  if (active < 0) active = options.findIndex(option => !option.disabled);
  const anchor = rows[active];
  let frame = 0;
  function position() {
    frame = 0;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return close(true);
    const viewport = window.visualViewport;
    const wp = viewport?.width || innerWidth, hp = viewport?.height || innerHeight;
    const left = viewport?.offsetLeft || 0, top = viewport?.offsetTop || 0;
    const w = Math.max(0, wp - 16), h = Math.max(0, hp - 16);
    popup.style.maxWidth = w + 'px';
    popup.style.minWidth = Math.min(rect.width, w) + 'px';
    popup.style.maxHeight = h + 'px';
    const width = popup.offsetWidth, height = popup.offsetHeight;
    if (!bounds.panel) list.scrollTop = anchor.offsetTop + (anchor.offsetHeight - height) / 2;
    const dy = anchor.offsetTop + anchor.offsetHeight / 2 - list.scrollTop;
    const x = Math.round(Math.max(left + 8, Math.min(rect.x, left + wp - width - 8)));
    const y = Math.round(Math.max(top + 8, Math.min(rect.y + rect.height / 2 - dy, top + hp - height - 8)));
    popup.style.left = x + 'px';
    popup.style.top = y + 'px';
    bounds.panel = { x: 0, y: 0, width, height };
    bounds.button = { x: rect.x-x, y: rect.y-y, width: rect.width, height: rect.height };
    surface.update({ overhang: Math.ceil(Math.max(0, x-rect.x, y-rect.y,
      rect.right-x-width, rect.bottom-y-height) + Math.min(rect.width, rect.height) * .43 + 8) });
  }
  function resize(event) {
    if (event.target !== list && !frame) frame = requestAnimationFrame(position);
  }
  function destroy() {
    animate(null);
    surface.remove();
    popup.remove();
    el.style.removeProperty('--field-face');
    delete el.dataset.fieldOpen;
    onClosed();
  }
  function close(immediate = false, restore = true) {
    if (!signal.aborted) {
      events.abort();
      watch.disconnect();
      cancelAnimationFrame(frame);
      popup.inert = true;
      el.removeAttribute('aria-controls');
      el.removeAttribute('aria-expanded');
      if (priorControls !== null) el.setAttribute('aria-controls', priorControls);
      if (priorExpanded !== null) el.setAttribute('aria-expanded', priorExpanded);
      if (restore && el.isConnected) el.focus({ preventScroll: true });
      if (!immediate) animate(false, destroy);
    }
    if (immediate && popup.isConnected) destroy();
  }
  function highlight(i, scroll = true) {
    if (!rows[i] || options[i].disabled) return;
    delete rows[active].dataset.lgMenuActive;
    active = i;
    rows[i].dataset.lgMenuActive = '';
    popup.setAttribute('aria-activedescendant', rows[i].id);
    if (!scroll) return;
    const y = rows[i].offsetTop, bottom = y + rows[i].offsetHeight;
    if (y < list.scrollTop + 6) list.scrollTop = y - 6;
    if (bottom > list.scrollTop + list.clientHeight - 6) list.scrollTop = bottom - list.clientHeight + 6;
  }
  function choose(i) {
    const option = options[i];
    if (!option || option.disabled || el.matches(':disabled') || !el.contains(option)) return;
    close();
    if (option.selected) return;
    el.selectedIndex = option.index;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }
  let prefix = '', typed = 0;
  popup.addEventListener('keydown', event => {
    const { key } = event;
    if (event.isComposing) return;
    if (key === 'Tab') return close(true);
    if (key === 'Escape') close();
    else if (key === 'Enter' || key === ' ') choose(active);
    else if (['Home','End','ArrowUp','ArrowDown'].includes(key)) {
      const delta = key === 'ArrowUp' || key === 'End' ? -1 : 1;
      let i = key === 'Home' ? -1 : key === 'End' ? 0 : active;
      for (let n = rows.length; n; n--) {
        i = (i + delta + rows.length) % rows.length;
        if (!options[i].disabled) { highlight(i); break; }
      }
    } else if (!event.ctrlKey && !event.metaKey && !event.altKey && key.length === 1) {
      prefix = (event.timeStamp - typed < 500 ? prefix : '') + key.toLocaleLowerCase();
      typed = event.timeStamp;
      highlight(options.findIndex(o => !o.disabled && o.label.toLocaleLowerCase().startsWith(prefix)));
    } else return;
    event.preventDefault();
    event.stopPropagation();
  }, { signal });
  const rowAt = event => rows.indexOf(event.target.closest('[role=option]'));
  list.addEventListener('pointermove', event => {
    if (event.pointerType !== 'touch') highlight(rowAt(event), false);
  }, { signal });
  list.addEventListener('click', event => choose(rowAt(event)), { signal });
  const outside = event => {
    if (event.target !== el && !popup.contains(event.target)) close(false, false);
  };
  document.addEventListener('pointerdown', outside, { signal, capture: true });
  document.addEventListener('focusin', outside, { signal, capture: true });
  window.addEventListener('blur', () => close(true, false), { signal });
  window.addEventListener('resize', resize, { signal });
  window.addEventListener('scroll', resize, { signal, capture: true, passive: true });
  window.visualViewport?.addEventListener('resize', resize, { signal });
  window.visualViewport?.addEventListener('scroll', resize, { signal });
  watch.observe(el, { childList: true, subtree: true, attributes: true,
    attributeFilter: ['disabled','hidden','selected','multiple','size','label'] });
  el.setAttribute('aria-controls', popup.id);
  el.setAttribute('aria-expanded', 'true');
  el.dataset.fieldOpen = '';
  position();
  if (signal.aborted) return () => {};
  highlight(active, false);
  popup.focus({ preventScroll: true });
  animate(true);
  return () => close(true, false);
}

function mountSelect(el, scene, signal) {
  let dismiss;
  function enabled() {
    return !scene.error && !nativeUI.matches && !el.multiple && el.size <= 1 &&
      !el.matches(':disabled') && !el.querySelector('optgroup') &&
      !!el.querySelector('option:not(:disabled,[hidden])');
  }
  function show(event) {
    if (event.defaultPrevented || !enabled()) return;
    event.preventDefault();
    dismiss?.();
    dismiss = showList(el, scene, () => { dismiss = null; });
  }
  // Suppress only the pointer picker. A programmatic or assistive-technology
  // click without a pointer keeps the native select action.
  el.addEventListener('mousedown', event => {
    if (event.button === 0 && enabled()) {
      event.preventDefault();
      el.focus({ preventScroll: true });
    }
  }, { signal });
  el.addEventListener('click', event => {
    if (event.detail && event.button === 0) show(event);
  }, { signal });
  el.addEventListener('keydown', event => {
    if (!event.isComposing && ['ArrowDown','ArrowUp','Enter',' ','F4'].includes(event.key)) show(event);
  }, { signal });
  return () => dismiss?.();
}

function mountSearch(el, scene, signal) {
  // The two search fields already live in grids. Stack their glass, text and
  // clear affordance in the same cell so the input keeps its label and parent.
  const glass = part('field', null, 'span');
  glass.dataset.lgField = 'search';
  glass.setAttribute('aria-hidden', 'true');
  icon(glass, 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM15 15l6 6');
  const ns = 'http://www.w3.org/2000/svg';
  const ring = document.createElementNS(ns, 'svg');
  ring.dataset.lgSearchRing = '';
  ring.setAttribute('fill', 'none');
  for (const width of [8,4.4,3]) {
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('stroke-width', width);
    if (width === 8) path.setAttribute('opacity', '.32');
    ring.append(path);
  }
  glass.append(ring);
  const clear = document.createElement('button');
  clear.type = 'button';
  clear.dataset.fieldClear = '';
  clear.setAttribute('aria-label', '清空搜索');
  icon(clear, 'M6 6l12 12M6 18 18 6');
  el.dataset.fieldSearch = '';
  el.before(glass);
  el.after(clear);
  const surface = scene.addSurface(glass, { radius: 'capsule', body: true, labelsInGlass: false,
    specular: el.id !== 'exerciseLibrarySearch' });
  const observer = new ResizeObserver(() => {
    if (glass.offsetWidth) fitSearchRing(ring, glass.offsetWidth, glass.offsetHeight);
  });
  observer.observe(glass);
  function reset(event) {
    if (!el.value || el.readOnly || el.matches(':disabled')) return;
    event.preventDefault();
    event.stopPropagation();
    el.value = '';
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('search', { bubbles: true }));
    el.focus({ preventScroll: true });
  }
  clear.addEventListener('mousedown', event => event.preventDefault(), { signal });
  clear.addEventListener('click', reset, { signal });
  el.addEventListener('keydown', event => {
    if (!event.isComposing && event.key === 'Escape') reset(event);
  }, { signal });
  return () => {
    observer.disconnect();
    surface.remove();
    glass.remove();
    clear.remove();
    delete el.dataset.fieldSearch;
  };
}

// Keep the live input, caret, validation and OS pickers in the native layer.
// Allocate a backdrop only for the focused field, including dynamic forms.
function mountFocus(el, scene, signal) {
  let remove;
  function attach() {
    if (remove || nativeUI.matches || scene.error || el.matches(':disabled,[readonly],[data-feedback-auto],[data-quick-count]')) return;
    const glass = document.createElement('span');
    glass.dataset.fieldBackdrop = '';
    glass.setAttribute('aria-hidden', 'true');
    glass.style.borderRadius = getComputedStyle(el).borderRadius;
    el.before(glass);
    el.dataset.fieldFocus = '';
    function place() {
      Object.assign(glass.style, { left: el.offsetLeft + 'px', top: el.offsetTop + 'px',
        width: el.offsetWidth + 'px', height: el.offsetHeight + 'px' });
    }
    place();
    const surface = scene.addSurface(glass, { body: true, labelsInGlass: false });
    const observer = new ResizeObserver(place);
    observer.observe(el);
    observer.observe(el.parentElement);
    remove = () => {
      observer.disconnect();
      surface.remove();
      glass.remove();
      delete el.dataset.fieldFocus;
      remove = null;
    };
  }
  el.addEventListener('focus', attach, { signal });
  el.addEventListener('blur', () => remove?.(), { signal });
  if (el === document.activeElement) attach();
  return () => remove?.();
}

// A native checkbox can be toggled by a label or the keyboard. Keep its
// checked state, focus and change handling entirely in the browser.
function mountCheck(el, scene, signal) {
  const press = createPressMachine({ scale: 1.16, reducedMotion: () => scene.reducedMotion });
  let stop;
  function run() {
    if (stop || scene.error || nativeUI.matches) return;
    stop = scene.animate((_, dt) => {
      const { scale, moving } = press.advance(dt);
      if (moving || press.pressed) el.style.scale = String(scale);
      else el.style.removeProperty('scale');
      if (!moving) { stop(); stop = null; }
      return moving;
    }, { movesLayout: false });
  }
  function down() {
    if (press.pressed || el.matches(':disabled')) return;
    press.size(el.offsetWidth, el.offsetHeight);
    press.press();
    run();
  }
  function up() {
    if (!press.pressed) return;
    press.release();
    run();
  }
  el.addEventListener('pointerdown', e => { if (e.button === 0) down(); }, { signal });
  for (const name of ['blur','pointerup','pointercancel','pointerleave']) el.addEventListener(name, up, { signal });
  el.addEventListener('keydown', e => { if (e.key === ' ') down(); }, { signal });
  el.addEventListener('keyup', up, { signal });
  el.addEventListener('change', () => { if (!stop) down(); up(); }, { signal });
  return () => { stop?.(); el.style.removeProperty('scale'); };
}

export function mountField(el, scene) {
  const events = new AbortController();
  const ignored = el.hasAttribute('data-lg-ignore');
  if (!ignored) el.dataset.lgIgnore = '';
  const select = el.tagName === 'SELECT' && mountSelect(el, scene, events.signal);
  let mount = mountFocus;
  if (el.type === 'search' && !nativeUI.matches) mount = mountSearch;
  if (el.type === 'checkbox' || el.type === 'radio') mount = mountCheck;
  const cleanup = mount(el, scene, events.signal);
  return () => {
    events.abort();
    if (select) select();
    cleanup();
    if (!ignored) delete el.dataset.lgIgnore;
  };
}
