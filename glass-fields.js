// Search adornments stay in the input grid. Menus and other fields are native.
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

export function mountField(el) {
  const events = new AbortController(), signal = events.signal;
  // The two search fields already live in grids. Stack their icon, text and
  // clear affordance in the same cell so the input keeps its label and parent.
  const adornment = document.createElement('span');
  adornment.dataset.lgField = 'search';
  adornment.setAttribute('aria-hidden', 'true');
  icon(adornment, 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM15 15l6 6');
  const clear = document.createElement('button');
  clear.type = 'button';
  clear.dataset.fieldClear = '';
  clear.setAttribute('aria-label', '清空搜索');
  icon(clear, 'M6 6l12 12M6 18 18 6');
  el.dataset.fieldSearch = '';
  el.before(adornment);
  el.after(clear);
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
    events.abort();
    adornment.remove();
    clear.remove();
    delete el.dataset.fieldSearch;
  };
}
