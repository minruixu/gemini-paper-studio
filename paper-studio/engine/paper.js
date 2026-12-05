// Paper boards: vector PDF pages (or a clipped region of one) placed in the world, with overlays that share the page's
// coordinates (PDF points x k), so highlights / circles / redraws stay glued to the paper under any camera move.
import { S, A, vis, el, sv, on, p, ease, clamp, lerp, keys, FRAME } from './core.js';

const svgText = {}, wordsCache = {};
let inst = 0, swN = 0;
async function getText(url) { return svgText[url] ??= await (await fetch(url)).text(); }
export async function words(base, n) { return wordsCache[base + n] ??= await (await fetch(`${base}/kit/words/p${n}.json`)).json(); }

/** inline SVG text with every id made unique (fonts / clip paths are per page in PyMuPDF output) */
function uniq(txt, pfx) {
  return txt.replace(/\bid="([^"]+)"/g, `id="${pfx}$1"`).replace(/(xlink:href|href)="#([^"]+)"/g, `$1="#${pfx}$2"`)
    .replace(/url\(#([^)]+)\)/g, `url(#${pfx}$1)`);
}

const norm = s => s.toLowerCase().replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}%]+$/gu, '');

/**
 * Board = one PDF page or a clipped region of it.
 * opts: { base, n, x, y, k (world px per PDF pt), clip: [x0,y0,x1,y1] in pt, paper: true -> paper sheet look }
 */
export class Board {
  static async make(world, o) { const b = new Board(world, o); await b.load(); return b; }
  constructor(world, o) {
    Object.assign(this, { k: 2, paper: true, ...o });
    this.root = el('div', 'board' + (this.paper ? ' sheet' : ''), world);
    this.svgHost = el('div', 'board-svg', this.root);
    this.ov = el('div', 'board-ov', this.root);          // HTML overlays (pt * k coordinates)
    this.ovs = sv('svg', { class: 'board-ovs' }, this.root); // SVG overlays (pt coordinates through viewBox)
    this.windows = [];
  }
  async load() {
    const txt = await getText(`${this.base}/kit/svg/p${this.n}.svg`);
    this.svgHost.innerHTML = uniq(txt, `b${inst++}_`);
    this.svg = this.svgHost.querySelector('svg');
    const vb = this.svg.viewBox.baseVal;
    this.page = [vb.x, vb.y, vb.x + vb.width, vb.y + vb.height];
    const c = this.clip || this.page;
    this.c = c;
    const w = (c[2] - c[0]) * this.k, h = (c[3] - c[1]) * this.k;
    Object.assign(this.root.style, { left: this.x + 'px', top: this.y + 'px', width: w + 'px', height: h + 'px' });
    this.svg.setAttribute('viewBox', `${c[0]} ${c[1]} ${c[2] - c[0]} ${c[3] - c[1]}`);
    this.svg.setAttribute('width', w); this.svg.setAttribute('height', h);
    this.svg.setAttribute('preserveAspectRatio', 'none');
    this.ovs.setAttribute('viewBox', `${c[0]} ${c[1]} ${c[2] - c[0]} ${c[3] - c[1]}`);
    this.ovs.setAttribute('width', w); this.ovs.setAttribute('height', h);
    this.words = await words(this.base, this.n);
    this.w = w; this.h = h;
    return this;
  }
  /** visible during [a, b] (with fades); outside it the board is display:none */
  show(a, b, fi = 0.4, fo = 0.4) { this.windows.push([a, b, fi, fo]); return this; }
  update(t) {
    let o = 0;
    for (const [a, b, fi, fo] of this.windows) o = Math.max(o, Math.min(fi ? p(t, a, a + fi, ease.out) : +(t >= a), fo ? 1 - p(t, b - fo, b, ease.in) : +(t < b)));
    vis(this.root, o);
    this.visible = o > 0.001;
  }
  // ---- coordinates ----
  /** pt box -> world px box */
  world([x0, y0, x1, y1]) {
    const [cx, cy] = this.c, k = this.k;
    return [this.x + (x0 - cx) * k, this.y + (y0 - cy) * k, this.x + (x1 - cx) * k, this.y + (y1 - cy) * k];
  }
  /** pt box -> local px box inside the board */
  local([x0, y0, x1, y1]) { const [cx, cy] = this.c, k = this.k; return [(x0 - cx) * k, (y0 - cy) * k, (x1 - cx) * k, (y1 - cy) * k]; }
  /**
   * find a phrase in this page's words -> one box per text line (pt). n = which occurrence, within = limit to a pt box
   */
  find(phrase, n = 0, within = null) {
    // 2026-11-01: Chinese phrases match per character (kit/words of Chinese papers hold one box per CJK char); English unchanged
    const cjk = t => (/[\u3400-\u9fff\uf900-\ufaff]/.test(t) ? t.match(/[\u3400-\u9fff\uf900-\ufaff]|[^\u3400-\u9fff\uf900-\ufaff]+/g) : [t]);
    const W = this.words, want = phrase.split(/\s+/).flatMap(cjk).map(norm).filter(Boolean);
    const inBox = w => !within || (w[0] >= within[0] - 1 && w[2] <= within[2] + 1 && w[1] >= within[1] - 1 && w[3] <= within[3] + 1);
    let hits = 0;
    for (let i = 0; i < W.length; i++) {
      if (!inBox(W[i])) continue;
      const idx = []; let j = i, ok = true;
      for (let q = 0; q < want.length; q++) {
        if (j >= W.length) { ok = false; break; }
        const w = norm(W[j][4]);
        const last = q === want.length - 1, first = q === 0;
        if (w === want[q] || (last && w.startsWith(want[q])) || (first && w.endsWith(want[q]) && want[q].length > 2)) { idx.push(j); j++; continue; }
        // hyphenated line break: "eval-" + "uation"
        if (W[j][4].endsWith('-') && j + 1 < W.length && norm(W[j][4].slice(0, -1) + W[j + 1][4]) === want[q]) { idx.push(j, j + 1); j += 2; continue; }
        ok = false; break;
      }
      if (ok && hits++ === n) {
        const lines = new Map();
        for (const m of idx) {
          const w = W[m], key = w[5] + ':' + w[6];
          const r = lines.get(key);
          lines.set(key, r ? [Math.min(r[0], w[0]), Math.min(r[1], w[1]), Math.max(r[2], w[2]), Math.max(r[3], w[3])] : [w[0], w[1], w[2], w[3]]);
        }
        return [...lines.values()].sort((a, b) => a[1] - b[1] || a[0] - b[0]);
      }
    }
    throw new Error(`phrase not found on p${this.n}: "${phrase}"`);
  }
  /** union box of a phrase (pt) */
  box(phrase, n = 0, within = null) {
    const r = this.find(phrase, n, within);
    return r.reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]);
  }
  /** invisible anchor element over a pt box (screen rect via getBoundingClientRect, for things that fly off the page) */
  anchor(box) {
    const [x0, y0, x1, y1] = this.local(box);
    return el('div', 'anchor', this.ov, { left: x0 + 'px', top: y0 + 'px', width: x1 - x0 + 'px', height: y1 - y0 + 'px' });
  }
}

/** css colour (#rgb, #rrggbb, rgb(), rgba()) -> [r, g, b, a] */
function rgbaOf(c) {
  const m = String(c).match(/rgba?\(([^)]+)\)/);
  if (m) { const v = m[1].split(',').map(Number); return [v[0], v[1], v[2], v[3] ?? 1]; }
  let h = String(c).replace('#', ''); if (h.length === 3) h = [...h].map(x => x + x).join('');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), 1];
}

/**
 * Highlighter strokes over phrase lines, drawn left -> right line by line during [t0, t1], kept until `until`.
 * color: CSS colour (multiply blend keeps the ink dark). Returns { lines (pt), box (pt) }.
 * o.settle = { t, to: 'line' | 0.3, dur = 0.5, a = 0.6, th = 1.1 }: from t the wash settles into a thin underline
 * (th pt thick, colour alpha a) or fades to `to` x its opacity, so lines read earlier do not keep the page blue.
 */
export function marker(b, phrase, t0, t1, o = {}) {
  const lines = Array.isArray(phrase) ? phrase : b.find(phrase, o.n || 0, o.within);
  const color = o.color || 'rgba(255, 214, 64, 0.62)';
  const st = o.settle || null, toLine = st && st.to === 'line';
  const c0 = rgbaOf(color), a1 = st?.a ?? 0.6;
  const skew = o.skew === false ? '' : 'skewX(-6deg) ';
  const total = lines.reduce((s, r) => s + (r[2] - r[0]), 0);
  const strokes = lines.map(r => {
    const [x0, y0, x1, y1] = b.local([r[0] - 1.2, r[1] + 0.6, r[2] + 1.2, r[3] - 0.2]);
    const d = el('div', 'marker', b.ov, { left: x0 + 'px', top: y0 + 'px', height: y1 - y0 + 'px', background: color, ...(o.skew === false ? { transform: 'none', borderRadius: (o.radius ?? 3) + 'px' } : {}) });
    if (toLine) d.style.transformOrigin = '50% 100%';
    return { d, w: x1 - x0, len: r[2] - r[0], thin: Math.min(1, ((st?.th ?? 1.1) * b.k) / Math.max(1, y1 - y0)) };
  });
  on(t => {
    if (!b.visible) return;
    const fade = o.until ? 1 - p(t, o.until, o.until + 0.5) : 1;
    const k = st ? p(t, st.t, st.t + (st.dur ?? 0.5), ease.inOut) : 0;
    let u = p(t, t0, t1, o.ease || ease.inOut) * total;
    for (const s of strokes) {
      const f = clamp(u / s.len); u -= s.len;
      S(s.d, 'width', (s.w * f).toFixed(1) + 'px');
      if (toLine) {
        S(s.d, 'transform', k > 0 ? `${skew}scaleY(${lerp(1, s.thin, k).toFixed(4)})` : o.skew === false ? 'none' : '');
        S(s.d, 'background', k > 0 ? `rgba(${c0[0]}, ${c0[1]}, ${c0[2]}, ${lerp(c0[3], a1, k).toFixed(3)})` : color);
        vis(s.d, f > 0 ? fade : 0);
      } else vis(s.d, f > 0 ? fade * (st ? lerp(1, st.to, k) : 1) : 0);
    }
  });
  return { lines, box: lines.reduce((a, r) => [Math.min(a[0], r[0]), Math.min(a[1], r[1]), Math.max(a[2], r[2]), Math.max(a[3], r[3])]) };
}

/** hand-drawn ellipse around a pt box, drawn on during [t0, t1] */
export function circle(b, box, t0, t1, o = {}) {
  const [x0, y0, x1, y1] = box, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const rx = (x1 - x0) / 2 + (o.pad ?? 4), ry = (y1 - y0) / 2 + (o.pad ?? 4) * 0.8;
  const pts = [];
  for (let i = 0; i <= 64; i++) {
    const a = -Math.PI * 0.62 + (i / 64) * Math.PI * 2.12, wob = 1 + 0.035 * Math.sin(i * 0.9);
    pts.push(`${(cx + rx * wob * Math.cos(a)).toFixed(2)},${(cy + ry * wob * Math.sin(a)).toFixed(2)}`);
  }
  const path = sv('path', { d: 'M' + pts.join(' L'), fill: 'none', stroke: o.color || '#e2453c', 'stroke-width': o.width || 1.3,
    'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'vector-effect': 'none' }, b.ovs);
  let len = 0;
  on(t => {
    if (!b.visible) return;
    if (!len) { len = path.getTotalLength(); A(path, 'stroke-dasharray', len); }
    A(path, 'stroke-dashoffset', len * (1 - p(t, t0, t1, ease.out)));
    vis(path, (t >= t0 ? 1 : 0) * (o.until ? 1 - p(t, o.until, o.until + 0.4) : 1));
  });
  return path;
}

/** dim everything on the board except box (pt), during [t0, t1] (ramps 0.5 s) */
export function spot(b, box, t0, t1, o = {}) {
  const [x0, y0, x1, y1] = b.local([box[0] - (o.pad ?? 5), box[1] - (o.pad ?? 5), box[2] + (o.pad ?? 5), box[3] + (o.pad ?? 5)]);
  const d = el('div', 'spot', b.ov, { left: x0 + 'px', top: y0 + 'px', width: x1 - x0 + 'px', height: y1 - y0 + 'px' });
  on(t => { if (b.visible) vis(d, Math.min(p(t, t0, t0 + 0.6), 1 - p(t, t1 - 0.5, t1)) * (o.dim ?? 1)); });
  return d;
}

/**
 * Reveal stroked vector paths of the figure left -> right (a sweep along the x axis, e.g. search time).
 * pick(path) -> true for the curves; x0 / x1 = sweep range in pt; [t0, t1] sweep time. Other paths are untouched.
 */
export function sweep(b, pick, x0, x1, t0, t1, o = {}) {
  const root = b.svg, paths = [...root.querySelectorAll('path, use')].filter(e => !e.closest('defs,clipPath,mask,symbol') && pick(e));
  const cps = [], glyphs = [];
  const rootInv = root.getCTM().inverse();
  for (const e of paths) {
    if (e.tagName === 'use') {          // text glyphs fade in whole when the sweep reaches them (no half letters)
      const bb = e.getBBox(), m = rootInv.multiply(e.getCTM());
      const a = new DOMPoint(bb.x, bb.y).matrixTransform(m), c = new DOMPoint(bb.x + bb.width, bb.y + bb.height).matrixTransform(m);
      glyphs.push({ e, x0: Math.min(a.x, c.x) });
      continue;
    }
    const parent = e.parentNode;
    // clip rect lives in the parent's user space: map page pt -> parent space
    const toRoot = root.getCTM().inverse().multiply(parent.getCTM ? parent.getCTM() : root.getCTM());
    const inv = toRoot.inverse();
    const id = `sw${++swN}`;
    const cp = sv('clipPath', { id, clipPathUnits: 'userSpaceOnUse' }, root.querySelector('defs') || sv('defs', {}, root));
    const r = sv('rect', {}, cp);
    const g = sv('g', { 'clip-path': `url(#${id})` });
    parent.insertBefore(g, e); g.appendChild(e);
    cps.push({ r, inv });
  }
  const yA = b.c[1] - 50, yB = b.c[3] + 50;
  on(t => {
    if (!b.visible) return;
    const xe = lerp(x0, x1, p(t, t0, t1, o.ease || ease.linear));
    for (const { e, x0 } of glyphs) A(e, 'opacity', clamp((xe - x0) / 4).toFixed(3));
    for (const { r, inv } of cps) {
      const pa = new DOMPoint(x0 - 5, yA).matrixTransform(inv), pb = new DOMPoint(xe, yB).matrixTransform(inv);
      A(r, 'x', Math.min(pa.x, pb.x)); A(r, 'y', Math.min(pa.y, pb.y));
      A(r, 'width', Math.abs(pb.x - pa.x)); A(r, 'height', Math.abs(pb.y - pa.y));
    }
  });
  return paths;
}

/** fill colour of an element as '#rrggbb' (or '') */
export const fillOf = e => strokeOf(e, 'fill');
/** stroke colour of a path element as '#rrggbb' (or '') */
export function strokeOf(e, attr = 'stroke') {
  const s = (e.getAttribute(attr) || '').toLowerCase();
  if (s.startsWith('#')) return s.length === 4 ? '#' + [...s.slice(1)].map(c => c + c).join('') : s;
  const m = s.match(/rgb\((\d+),\s*(\d+),\s*(\d+)/);
  return m ? '#' + m.slice(1).map(v => (+v).toString(16).padStart(2, '0')).join('') : '';
}

/** rounded outline drawn around a pt box during [t0, t0 + dur], kept until `until` (fades) */
export function outline(b, box, t0, until, o = {}) {
  const pad = o.pad ?? 2, [x0, y0, x1, y1] = box;
  const r = sv('rect', { x: x0 - pad, y: y0 - pad, width: x1 - x0 + 2 * pad, height: y1 - y0 + 2 * pad, rx: o.rx ?? 4,
    fill: o.fill || 'none', stroke: o.color || '#3fd0c4', 'stroke-width': o.width || 1.4 }, b.ovs);
  let len = 0;
  on(t => {
    if (!b.visible) return;
    if (!len) { len = 2 * (x1 - x0 + y1 - y0 + 4 * pad); A(r, 'stroke-dasharray', len); }
    A(r, 'stroke-dashoffset', (len * (1 - p(t, t0, t0 + (o.dur || 0.7), ease.inOut))).toFixed(2));
    vis(r, (t >= t0 ? 1 : 0) * (until ? 1 - p(t, until, until + 0.4) : 1));
  });
  return r;
}

/** translucent band over a pt box (table row / column), fades in at t0, out at t1 (optional faint level after) */
export function band(b, box, t0, t1, o = {}) {
  const [x0, y0, x1, y1] = b.local([box[0] - (o.pad ?? 1.5), box[1] + (o.inset ?? 1), box[2] + (o.pad ?? 1.5), box[3] - (o.inset ?? 1)]);
  const d = el('div', 'band', b.ov, { left: x0 + 'px', top: y0 + 'px', width: x1 - x0 + 'px', height: y1 - y0 + 'px',
    background: o.color || 'rgba(255, 214, 64, 0.42)', mixBlendMode: 'multiply', borderRadius: '3px' });
  on(t => {
    if (!b.visible) return;
    const on_ = p(t, t0, t0 + (o.fi ?? 0.35)), off = t1 ? p(t, t1, t1 + 0.4) : 0;
    vis(d, on_ * (1 - off * (1 - (o.after ?? 0))) * (o.until ? 1 - p(t, o.until, o.until + 0.4) : 1));
  });
  return d;
}

/** paper-coloured cover over a pt box (hide part of the original until t, or erase it from t) */
export function cover(b, box, kf, o = {}) {
  const r = sv('rect', { x: box[0], y: box[1], width: box[2] - box[0], height: box[3] - box[1], fill: o.fill || '#fbfaf5' }, b.ovs);
  if (o.under) b.ovs.insertBefore(r, b.ovs.firstChild);
  on(t => { if (b.visible) vis(r, keys(t, kf, ease.inOut)); });
  return r;
}

/** is a colour (#rrggbb) saturated enough to count as data ink (not black / grey / white text) */
function colorful(hex) {
  if (!hex || hex.length !== 7) return false;
  const r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  return mx - mn > 0.18 && mx > 0.25;
}
/**
 * Reveal every coloured mark (lines, bars, dots, coloured labels) inside the board's clip, left -> right during
 * [t0, t1]. Black text, axes and grids stay. Works for any vector chart exported by pdf_kit.
 */
export function colorSweep(b, t0, t1, o = {}) {
  const root = b.svg, inv = root.getCTM().inverse();
  const [cx0, cy0, cx1, cy1] = b.c;
  const pick = e => {
    if (e.closest('defs,clipPath,mask,symbol')) return false;
    const col = strokeOf(e) || '', fil = strokeOf(e, 'fill') || '';
    if (!colorful(col) && !colorful(fil)) return false;
    const bb = e.getBBox(), m = inv.multiply(e.getCTM());
    const a = new DOMPoint(bb.x, bb.y).matrixTransform(m), c = new DOMPoint(bb.x + bb.width, bb.y + bb.height).matrixTransform(m);
    const x0 = Math.min(a.x, c.x), x1 = Math.max(a.x, c.x), y0 = Math.min(a.y, c.y), y1 = Math.max(a.y, c.y);
    if (x1 < cx0 || x0 > cx1 || y1 < cy0 || y0 > cy1) return false;
    if (o.skip && o.skip([x0, y0, x1, y1], e)) return false;
    return true;
  };
  return sweep(b, pick, o.x0 ?? cx0, o.x1 ?? cx1, t0, t1, o);
}
