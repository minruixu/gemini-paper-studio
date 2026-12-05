// Screen layer (1920 x 1080, not moved by the camera): subtitles, chapter bar, page strip, source line,
// symbol sidebar, cards / chips / number pops, and "fly from an element on the paper to a screen slot".
import { S, T, vis, el, on, p, env, ease, clamp, lerp, spring } from './core.js';

/** subtitles from narration lines: chunks split at ，；：。 with ≤ max chars, timed by the aligned characters */
export function subtitles(scr, cues, o = {}) {
  const box = el('div', 'subs', scr), txt = el('span', '', box);
  const max = o.max || 24, chunks = [];
  const PUN = /[，。！？、；：“”‘’「」《》…—·\s,.!?;:]/;
  for (const L of cues.lines) {
    const disp = L.disp || L.text;
    const parts = disp.split(/(?<=[，；：。！？])/).map(s => s.trim()).filter(Boolean);
    // split long parts again at a space or the middle
    const pieces = [];
    for (const s of parts) {
      if ([...s].length <= max) { pieces.push(s); continue; }
      const n = Math.ceil([...s].length / max), step = Math.ceil([...s].length / n);
      for (let i = 0; i < [...s].length; i += step) pieces.push([...s].slice(i, i + step).join(''));
    }
    // map each piece to its first spoken char by proportional position (spoken text differs from subtitles)
    const total = pieces.reduce((a, s) => a + s.length, 0);
    let acc = 0;
    pieces.forEach((s, i) => {
      const a = L.start + (L.end - L.start) * (acc / total);
      acc += s.length;
      const b = i === pieces.length - 1 ? L.end + 0.15 : L.start + (L.end - L.start) * (acc / total);
      chunks.push({ a, b, s: s.replace(/[，；：。]$/, '') });
    });
  }
  // snap chunk starts to aligned speech: nearest char time
  for (const c of chunks) c.b = Math.max(c.b, c.a + 0.6);
  on(t => {
    const c = chunks.find(c => t >= c.a && t < c.b);
    if (!c) { vis(box, 0); return; }
    vis(box, 1); T(txt, c.s);
  });
  return chunks;
}

/** chapter bar: [{ label, a, b }] -> top-left steps, the current one lit */
export function chapters(scr, title, steps) {
  const bar = el('div', 'chap', scr);
  el('div', 'chap-title', bar).textContent = title;
  const items = steps.map((s, i) => {
    const d = el('div', 'chap-step', bar);
    el('span', 'chap-n', d).textContent = String(i + 1);
    el('span', 'chap-l', d).textContent = s.label;
    return { d, ...s };
  });
  on(t => {
    vis(bar, p(t, 0.6, 1.4));
    for (const it of items) {
      const u = Math.min(p(t, it.a - 0.2, it.a + 0.4), 1 - p(t, it.b - 0.2, it.b + 0.4));
      S(it.d, '--on', u.toFixed(3));
    }
  });
}

/** page strip: every page thumbnail; the page being read is lit. pages = [{ n, a, b }] */
export function pageStrip(scr, base, nPages, pages, o = {}) {
  const box = el('div', 'strip', scr);
  const label = el('div', 'strip-label', box);
  const row = el('div', 'strip-row', box);
  const th = [];
  for (let n = 1; n <= nPages; n++) {
    const d = el('div', 'thumb' + (n >= (o.refs || 99) ? ' ref' : '') + (n >= (o.appendix || 99) ? ' app' : ''), row);
    d.style.backgroundImage = `url(${base}/kit/thumbs/p${n}.png)`;
    th.push(d);
  }
  on(t => {
    vis(box, p(t, 0.8, 1.6));
    const cur = pages.find(q => t >= q.a && t < q.b);
    th.forEach((d, i) => S(d, '--on', cur && cur.n === i + 1 ? 1 : 0));
    T(label, cur ? `p.${cur.n} / ${nPages}` : '');
  });
}

/** source line bottom-left: [{ a, b, text }] */
export function source(scr, items, fixed = '') {
  const d = el('div', 'src', scr);
  const s = el('span', 'src-ref', d), f = el('span', 'src-fixed', d);
  f.textContent = fixed;
  on(t => {
    const it = items.filter(q => t >= q.a && t < q.b).pop();
    T(s, it ? it.text : '');
    vis(d, p(t, 0.8, 1.6));
  });
}

/** a screen-space card / element with an appear window; returns the element. mode: 'pop' | 'up' | 'fade' | 'left' */
export function card(scr, html, box, a, b, o = {}) {
  const d = el('div', 'card ' + (o.cls || ''), scr, { left: box[0] + 'px', top: box[1] + 'px', ...(box[2] ? { width: box[2] + 'px' } : {}) });
  d.innerHTML = html;
  const mode = o.mode || 'up';
  on(t => {
    const u = env(t, a, b, o.fi ?? 0.45, o.fo ?? 0.35);
    vis(d, u);
    if (u <= 0) return;
    const s = spring(t - a, 2.1, 0.8);
    const tr = mode === 'pop' ? `scale(${lerp(0.86, 1, s)})` : mode === 'left' ? `translateX(${lerp(-40, 0, s)}px)` :
      mode === 'right' ? `translateX(${lerp(40, 0, s)}px)` : mode === 'fade' ? 'none' : `translateY(${lerp(26, 0, s)}px)`;
    S(d, 'transform', tr);
  });
  return d;
}

/**
 * Fly: element `node` (already in the screen layer, laid out at its final rect `to` = [x, y]) starts over `from`
 * (an element on the paper — its live screen rect is read every frame) and travels to its slot during [a, a + dur].
 */
export function fly(node, from, to, a, dur = 0.8, o = {}) {
  node.style.left = to[0] + 'px'; node.style.top = to[1] + 'px';
  node.classList.add('flyer');
  on(t => {
    const show = o.until ? env(t, a, o.until, 0.15, 0.4) : (t >= a ? 1 : 0);
    vis(node, show);
    if (show <= 0) return;
    const u = p(t, a, a + dur, ease.inOutQuint);
    if (u >= 1) { S(node, 'transform', 'none'); return; }
    const r = from.getBoundingClientRect(), w = node.offsetWidth || 1, h = node.offsetHeight || 1;
    const sx = r.width / w, sy = r.height / h, s0 = Math.max(0.15, Math.min(sx, sy * 1.6));
    const x = lerp(r.left - to[0], 0, u), y = lerp(r.top + r.height / 2 - h * s0 / 2 - to[1], 0, u), s = lerp(s0, 1, u);
    S(node, 'transform', `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${s.toFixed(4)})`);
  });
  return node;
}

/** symbol sidebar on the right; add() returns the entry element (use with fly) */
export class SymbolBar {
  constructor(scr, a, b) {
    this.box = el('div', 'symbar', scr);
    el('div', 'symbar-h', this.box).textContent = '符号表';
    this.list = el('div', 'symbar-list', this.box);
    this.n = 0;
    on(t => { const u = env(t, a, b, 0.5, 0.5); vis(this.box, u); S(this.box, 'transform', `translateX(${lerp(60, 0, u)}px)`); });
  }
  /** sym: HTML for the symbol (serif italic), mean: Chinese meaning; appears at time a (flying from `from` if given) */
  add(sym, mean, a, from, o = {}) {
    const row = el('div', 'sym', this.list);
    row.innerHTML = `<span class="sym-s">${sym}</span><span class="sym-m">${mean}</span>`;
    const ghost = el('div', 'sym sym-ghost', this.box.parentNode);
    ghost.innerHTML = row.innerHTML;
    const slot = () => row.getBoundingClientRect();
    // the row reserves its place once it appears; the ghost flies into it
    on(t => {
      const u = p(t, a + 0.75, a + 0.95);
      vis(row, u);
      S(row, 'height', t >= a ? '' : '0px');
      if (o.pulse) S(row, '--pulse', o.pulse.reduce((m, [x, y]) => Math.max(m, env(t, x, y, 0.2, 0.4)), 0).toFixed(3));
    });
    const gate = { getBoundingClientRect: () => from.getBoundingClientRect() };
    on(t => {
      if (t < a || t > a + 1.0) { vis(ghost, 0); return; }
      const r0 = gate.getBoundingClientRect(), r1 = slot();
      const u = p(t, a, a + 0.9, ease.inOutQuint);
      const x = lerp(r0.left, r1.left, u), y = lerp(r0.top + r0.height / 2, r1.top + r1.height / 2, u);
      S(ghost, 'left', '0px'); S(ghost, 'top', '0px');
      S(ghost, 'transform', `translate(${x.toFixed(1)}px,${(y - 22).toFixed(1)}px) scale(${lerp(0.7, 1, u).toFixed(3)})`);
      vis(ghost, Math.min(1, p(t, a, a + 0.12)) * (1 - p(t, a + 0.85, a + 1.0)));
    });
    return row;
  }
}

/** big number that lifts off a table cell (anchor) and lands at `to` */
export function numPop(scr, html, anchor, to, a, b, o = {}) {
  const d = el('div', 'numpop ' + (o.cls || ''), scr);
  d.innerHTML = html;
  fly(d, anchor, to, a, o.dur || 0.85, { until: b });
  return d;
}
