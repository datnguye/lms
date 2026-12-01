() => {
  const W = innerWidth, out = [];
  const name = (el) => `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).join('.') : ''} "${(el.innerText || el.getAttribute('aria-label') || '').trim().slice(0, 40)}"`;
  const hidden = (el) => { const d = el.closest('details:not([open])'); return d && !el.closest('summary'); };
  const visible = (el) => { if (hidden(el)) return false; const r = el.getBoundingClientRect(); return r.width > 1 && r.height > 1 && getComputedStyle(el).visibility !== 'hidden'; };
  const scrolls = 'svg.course, .art, .nav-wrap, .q-body, .table-wrap, .diagram-wrap, .board, dialog:not([open]), .sr-only, .skip';
  if (document.documentElement.scrollWidth > W + 1) out.push(`page scrolls sideways: ${document.documentElement.scrollWidth}px wide at ${W}px`);
  if (document.querySelector('main.exam-page, main.drive-page') && document.documentElement.scrollHeight > innerHeight + 1) out.push(`exam page scrolls: ${document.documentElement.scrollHeight}px tall at ${innerHeight}px`);
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest(scrolls) || !visible(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.right > W + 1) out.push(`${name(el)} runs past the right edge (${Math.round(r.right)} > ${W})`);
    const cs = getComputedStyle(el);
    if (['hidden', 'clip'].includes(cs.overflowX) && el.scrollWidth > el.clientWidth + 1) out.push(`${name(el)} clips its content`);
  }
  for (const el of document.querySelectorAll('body *')) { if (el.children.length || el.closest(scrolls) || !visible(el)) continue; if (/\b(undefined|NaN|null)\b/.test(el.textContent)) out.push(`${name(el)} shows a raw value`); }
  const hits = [...document.querySelectorAll('button, a, input, select, textarea, .pill')].filter((el) => !el.closest(scrolls) && visible(el));
  for (let i = 0; i < hits.length; i++) for (let j = i + 1; j < hits.length; j++) {
    const a = hits[i], b = hits[j];
    if (a.contains(b) || b.contains(a)) continue;
    if (!!a.closest('dialog[open]') !== !!b.closest('dialog[open]')) continue;
    const r = a.getBoundingClientRect(), s = b.getBoundingClientRect();
    const x = Math.min(r.right, s.right) - Math.max(r.left, s.left), y = Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top);
    if (x > 2 && y > 2) out.push(`${name(a)} overlaps ${name(b)}`);
  }
  return [...new Set(out)].slice(0, 15);
}
