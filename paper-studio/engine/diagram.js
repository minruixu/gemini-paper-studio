// Redrawn diagrams in SVG (any user units: PDF points on a board, or screen px): nodes, edges that draw on,
// a token (the example) that travels along edges, loop spinners, a rank-correlation gauge and state badges.
import { S, A, T, vis, sv, on, p, env, ease, clamp, lerp, keys, spring } from './core.js';

const lit = (kf, t) => (kf ? keys(t, kf, ease.inOut) : 0);

export class Graph {
  /** svg = parent <svg> or <g>; o: { fs (label font size), visible: () => bool } */
  constructor(svg, o = {}) {
    this.root = sv('g', { class: 'graph', ...(o.paper ? { style: '--ink:#28221b;--mute:#6c6458;--node:#fffdf8;--line:#7d776d' } : {}) }, svg);
    this.edgesG = sv('g', {}, this.root);
    this.nodesG = sv('g', {}, this.root);
    this.topG = sv('g', {}, this.root);
    this.fs = o.fs || 7; this.visible = o.visible || (() => true);
    this.nodes = {}; this.edges = {};
    this.defs = sv('defs', {}, this.root);
    this.mk = {};
  }
  arrow(color) {
    if (this.mk[color]) return this.mk[color];
    const id = 'ar' + Object.keys(this.mk).length + Math.round(this.fs * 100) + (Graph.n = (Graph.n || 0) + 1);
    const m = sv('marker', { id, viewBox: '0 0 10 10', refX: 8.6, refY: 5, markerWidth: 5.2, markerHeight: 5.2, orient: 'auto-start-reverse', markerUnits: 'strokeWidth' }, this.defs);
    sv('path', { d: 'M0,0 L10,5 L0,10 L2.6,5 Z', fill: color }, m);
    return (this.mk[color] = `url(#${id})`);
  }
  /**
   * node(id, { x, y, w, h, label, sub, color, at, lit: [[t, v]...], dim: [[t, v]...], r, fill, ink, hide: [a, b] })
   * x, y = centre. Appears at `at` with a soft pop; `lit` 0..1 glows in `color`.
   */
  node(id, o) {
    const g = sv('g', { class: 'gn' }, this.nodesG);
    const r = o.r ?? Math.min(o.h * 0.22, this.fs * 0.9);
    const glow = sv('rect', { x: o.x - o.w / 2 - 2, y: o.y - o.h / 2 - 2, width: o.w + 4, height: o.h + 4, rx: r + 2, fill: 'none', stroke: o.color, 'stroke-width': this.fs * 0.5, opacity: 0 }, g);
    const box = sv('rect', { x: o.x - o.w / 2, y: o.y - o.h / 2, width: o.w, height: o.h, rx: r, fill: o.fill || 'var(--node)', stroke: o.color || 'var(--line)', 'stroke-width': this.fs * 0.14 }, g);
    const lines = String(o.label || '').split('\n');
    const subLines = o.sub ? String(o.sub).split('\n') : [];
    const lh = this.fs * 1.18, sfs = this.fs * 0.74, slh = sfs * 1.25;
    const totalH = lines.length * lh + subLines.length * slh;
    let y = o.y - totalH / 2 + lh * 0.78;
    const texts = lines.map(s => { const tx = sv('text', { x: o.x, y, 'text-anchor': 'middle', class: 'gl', 'font-size': this.fs, fill: o.ink || 'var(--ink)' }, g); tx.textContent = s; y += lh; return tx; });
    const subs = subLines.map(s => { const tx = sv('text', { x: o.x, y: y - lh + slh + sfs * 0.2, 'text-anchor': 'middle', class: 'gs', 'font-size': sfs, fill: o.subInk || 'var(--mute)' }, g); tx.textContent = s; y += slh; return tx; });
    const n = { ...o, g, box, glow, texts, subs };
    this.nodes[id] = n;
    on(t => {
      if (!this.visible()) return;
      const u = o.at === undefined ? 1 : spring(t - o.at, 2.2, 0.8);
      const hide = o.hide ? 1 - p(t, o.hide[0], o.hide[0] + 0.4) : 1;
      vis(g, clamp(u * 1.6) * hide * (1 - 0.72 * lit(o.dim, t)));
      const s = lerp(0.82, 1, clamp(u));
      A(g, 'transform', s === 1 ? '' : `translate(${o.x * (1 - s)},${o.y * (1 - s)}) scale(${s})`);
      A(glow, 'opacity', (0.85 * lit(o.lit, t)).toFixed(3));
      if (o.fillLit) A(box, 'fill', lit(o.lit, t) > 0.5 ? o.fillLit : (o.fill || 'var(--node)'));
    });
    return n;
  }
  /** anchor point on a node side: 'l' 'r' 't' 'b' (+ offset along the side) */
  pt(id, side, off = 0) {
    const n = this.nodes[id];
    return side === 'l' ? [n.x - n.w / 2, n.y + off] : side === 'r' ? [n.x + n.w / 2, n.y + off]
      : side === 't' ? [n.x + off, n.y - n.h / 2] : [n.x + off, n.y + n.h / 2];
  }
  /**
   * edge(id, [x,y] | [nodeId, side, off], ..., { color, at, dur, label, lpos [dx,dy], dashed, curve, width, lit })
   * points: start, optional via points, end. Draws on during [at, at + dur].
   */
  edge(id, pts, o = {}) {
    const P = pts.map(q => (typeof q[0] === 'string' ? this.pt(...q) : q));
    let d = `M${P[0][0]},${P[0][1]}`;
    if (o.curve && P.length === 2) {
      const [a, b] = P, mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      const nx = -(b[1] - a[1]), ny = b[0] - a[0], L = Math.hypot(nx, ny) || 1;
      d += ` Q${mx + nx / L * o.curve},${my + ny / L * o.curve} ${b[0]},${b[1]}`;
    } else for (const q of P.slice(1)) d += ` L${q[0]},${q[1]}`;
    const color = o.color || 'var(--line)';
    const g = sv('g', {}, this.edgesG);
    const path = sv('path', { d, fill: 'none', stroke: color, 'stroke-width': o.width || this.fs * 0.16, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...(o.arrow === false ? {} : { 'marker-end': this.arrow(o.mcolor || color) }) }, g);
    let lab = null;
    if (o.label) {
      const len0 = 0.5;
      lab = sv('text', { class: 'gs', 'font-size': this.fs * 0.74, 'text-anchor': 'middle', fill: o.lcolor || 'var(--mute)' }, g);
      lab.textContent = o.label;
      const mid = P.length === 2 ? [(P[0][0] + P[1][0]) / 2, (P[0][1] + P[1][1]) / 2] : P[Math.floor(P.length / 2)];
      A(lab, 'x', mid[0] + (o.lpos?.[0] || 0)); A(lab, 'y', mid[1] + (o.lpos?.[1] || -this.fs * 0.45));
    }
    const e = { path, g, lab, o, len: 0 };
    this.edges[id] = e;
    on(t => {
      if (!this.visible()) return;
      if (!e.len) e.len = path.getTotalLength();
      const u = o.at === undefined ? 1 : p(t, o.at, o.at + (o.dur || 0.6), ease.inOut);
      const hide = o.hide ? 1 - p(t, o.hide[0], o.hide[0] + 0.4) : 1;
      vis(g, (u > 0 ? 1 : 0) * hide * (1 - 0.72 * lit(o.dim, t)));
      if (o.dashed) { A(path, 'stroke-dasharray', `${this.fs * 0.5} ${this.fs * 0.4}`); A(path, 'opacity', u); }
      else { A(path, 'stroke-dasharray', `${e.len} ${e.len}`); A(path, 'stroke-dashoffset', (e.len * (1 - u)).toFixed(2)); }
      A(path, 'marker-end', u > 0.97 && o.arrow !== false ? this.arrow(o.mcolor || color) : 'none');
      if (lab) A(lab, 'opacity', p(t, (o.at || 0) + (o.dur || 0.6) * 0.6, (o.at || 0) + (o.dur || 0.6) + 0.3));
      if (o.lit) A(path, 'stroke-width', (o.width || this.fs * 0.16) * (1 + 1.2 * lit(o.lit, t)));
    });
    return e;
  }
  /** position along an edge path: s in 0..1 */
  along(id, s) {
    const e = this.edges[id];
    if (!e.len) e.len = e.path.getTotalLength();
    const q = e.path.getPointAtLength(clamp(s) * e.len);
    return [q.x, q.y];
  }
  /**
   * token: a labelled pill that travels. route = [{ t0, t1, edge, rev } | { t0, t1, at: [x, y] }];
   * text = [[t, 'label'], ...]; color; shows during [a, b].
   */
  token(route, o) {
    const g = sv('g', { class: 'tok' }, this.topG);
    const fs = o.fs || this.fs * 0.82;
    const rect = sv('rect', { rx: fs * 0.62, ry: fs * 0.62, fill: o.color || 'var(--hl)', stroke: 'rgba(0,0,0,.25)', 'stroke-width': fs * 0.06 }, g);
    const tx = sv('text', { class: 'gt', 'font-size': fs, 'text-anchor': 'middle', fill: o.ink || '#1b1408' }, g);
    let lastText = null, w = 0;
    on(t => {
      if (!this.visible()) return;
      const u = env(t, o.a, o.b, 0.3, 0.35);
      vis(g, u);
      if (u <= 0) return;
      let s = o.text[0][1];
      for (const [tt, v] of o.text) if (t >= tt) s = v;
      if (s !== lastText) { T(tx, s); lastText = s; w = tx.getComputedTextLength() + fs * 1.3; A(rect, 'width', w); A(rect, 'height', fs * 1.6); A(rect, 'x', -w / 2); A(rect, 'y', -fs * 0.8); A(tx, 'y', fs * 0.36); }
      let pos = null;
      for (const r of route) {
        if (t < r.t0) break;
        if (r.at) pos = r.at;
        else if (r.from) { const k = p(t, r.t0, r.t1, r.ease || ease.inOut); pos = [lerp(r.from[0], r.to[0], k), lerp(r.from[1], r.to[1], k)]; }
        else {
          const k = p(t, r.t0, r.t1, r.ease || ease.inOut);
          pos = this.along(r.edge, r.rev ? 1 - k : k);
        }
      }
      if (!pos) { const r = route[0]; pos = r.at || this.along(r.edge, r.rev ? 1 : 0); }
      const pop = lerp(0.6, 1, spring(t - o.a, 2.4, 0.75));
      A(g, 'transform', `translate(${pos[0].toFixed(2)},${(pos[1] + (o.dy || 0)).toFixed(2)}) scale(${pop.toFixed(3)})`);
    });
    return g;
  }
  /** small badge (✓ 通过 / ✕ 作废 ...) at [x, y] shown during [a, b] */
  badge(x, y, text, color, a, b, o = {}) {
    const g = sv('g', {}, this.topG);
    const fs = o.fs || this.fs * 0.78;
    const rect = sv('rect', { rx: fs * 0.55, fill: color, opacity: 0.96 }, g);
    const tx = sv('text', { class: 'gt', 'font-size': fs, 'text-anchor': 'middle', fill: o.ink || '#0d0c0b', y: fs * 0.36 }, g);
    tx.textContent = text;
    let w = 0;
    on(t => {
      if (!this.visible()) return;
      const u = env(t, a, b, 0.25, 0.3);
      vis(g, u);
      if (u <= 0) return;
      if (!w) { w = tx.getComputedTextLength() + fs * 1.2; A(rect, 'width', w); A(rect, 'height', fs * 1.55); A(rect, 'x', -w / 2); A(rect, 'y', -fs * 0.78); }
      const s = lerp(0.5, 1, spring(t - a, 2.6, 0.72));
      A(g, 'transform', `translate(${x},${y}) scale(${s.toFixed(3)})`);
    });
    return g;
  }
  /** circular arrows spinning around (cx, cy) while `speed` keys > 0: shows a loop running */
  spinner(cx, cy, r, color, kf, o = {}) {
    const g = sv('g', {}, this.topG);
    const mk = this.arrow(color);
    const arcs = [0, 1].map(i => sv('path', { d: arcD(cx, cy, r, i * 180 + 20, i * 180 + 150), fill: 'none', stroke: color, 'stroke-width': o.width || this.fs * 0.22, 'stroke-linecap': 'round', 'marker-end': mk }, g));
    on(t => {
      if (!this.visible()) return;
      const u = env(t, o.a, o.b, 0.3, 0.4);
      vis(g, u);
      if (u <= 0) return;
      // angle = integral of speed (deg/s) over time, sampled: keys of [t, speed]
      let ang = 0, prevT = o.a, prevV = 0;
      for (const [tk, v] of kf) { if (tk > t) break; ang += (Math.min(t, tk) - prevT) * prevV; prevT = tk; prevV = v; }
      ang += (t - prevT) * prevV;
      A(g, 'transform', `rotate(${(ang % 360).toFixed(2)} ${cx} ${cy})`);
    });
    return g;
  }
  /** rank-correlation gauge (τ from -1..1 mapped to a half circle) with a threshold tick; needle keys [[t, τ]] */
  gauge(cx, cy, r, thr, kf, a, b, o = {}) {
    const g = sv('g', {}, this.topG);
    const ang = v => Math.PI * (1 - (v + 1) / 2);
    const P = v => [cx + r * Math.cos(ang(v)), cy - r * Math.sin(ang(v))];
    sv('path', { d: `M${P(-1)} A${r},${r} 0 0 1 ${P(thr)}`, fill: 'none', stroke: 'var(--bad)', 'stroke-width': r * 0.14, opacity: 0.55 }, g);
    sv('path', { d: `M${P(thr)} A${r},${r} 0 0 1 ${P(1)}`, fill: 'none', stroke: 'var(--ok)', 'stroke-width': r * 0.14, opacity: 0.8 }, g);
    const tk = P(thr);
    sv('line', { x1: cx + (r * 0.78) * Math.cos(ang(thr)), y1: cy - (r * 0.78) * Math.sin(ang(thr)), x2: cx + (r * 1.2) * Math.cos(ang(thr)), y2: cy - (r * 1.2) * Math.sin(ang(thr)), stroke: 'var(--ink)', 'stroke-width': r * 0.04 }, g);
    const lab = sv('text', { x: cx + (r * 1.36) * Math.cos(ang(thr)), y: cy - (r * 1.36) * Math.sin(ang(thr)), 'font-size': r * 0.24, 'text-anchor': 'middle', class: 'gm', fill: 'var(--ink)' }, g);
    lab.textContent = o.thrLabel || `τ = ${thr}`;
    const ndl = sv('line', { x1: cx, y1: cy, x2: cx, y2: cy - r * 0.9, stroke: 'var(--ink)', 'stroke-width': r * 0.06, 'stroke-linecap': 'round' }, g);
    sv('circle', { cx, cy, r: r * 0.09, fill: 'var(--ink)' }, g);
    if (o.title) { const tt = sv('text', { x: cx, y: cy + r * 0.42, 'font-size': r * 0.22, 'text-anchor': 'middle', class: 'gs', fill: 'var(--mute)' }, g); tt.textContent = o.title; }
    on(t => {
      if (!this.visible()) return;
      const u = env(t, a, b, 0.35, 0.35);
      vis(g, u);
      if (u <= 0) return;
      const v = keys(t, kf, ease.inOut);
      const deg = 90 - (ang(v) * 180) / Math.PI;
      A(ndl, 'transform', `rotate(${deg.toFixed(2)} ${cx} ${cy})`);
      A(g, 'transform', `translate(${cx * (1 - lerp(0.85, 1, clamp(u)))},${cy * (1 - lerp(0.85, 1, clamp(u)))}) scale(${lerp(0.85, 1, clamp(u)).toFixed(3)})`);
    });
    return g;
  }
}

function arcD(cx, cy, r, a0, a1) {
  const R = d => [cx + r * Math.cos((d * Math.PI) / 180), cy + r * Math.sin((d * Math.PI) / 180)];
  const [x0, y0] = R(a0), [x1, y1] = R(a1);
  return `M${x0.toFixed(2)},${y0.toFixed(2)} A${r},${r} 0 0 1 ${x1.toFixed(2)},${y1.toFixed(2)}`;
}
