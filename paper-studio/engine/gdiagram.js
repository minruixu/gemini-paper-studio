// Glass diagrams in screen space: glass tiles for nodes, luminous edges that draw on with travelling light pulses,
// a glass capsule token that rides the edges, loop frames, badges and spinners. Pure functions of t.
import { S, A, T, vis, el, sv, on, p, env, ease, clamp, lerp, keys, spring } from './core.js';
import { glassPanel } from './glass.js';

const hexA = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
const kf = (k, t) => (k ? keys(t, k, ease.inOut) : 0);

export class GGraph {
  /** win = [[a, b], ...] visibility windows (fade 0.4 s) */
  constructor(scr, win) {
    this.root = el('div', 'ggraph', scr, { position: 'absolute', inset: '0' });
    this.svg = sv('svg', { width: 1920, height: 1080, class: 'scrsvg' }, this.root);
    this.defs = sv('defs', {}, this.svg);
    this.framesG = sv('g', {}, this.svg); this.edgesG = sv('g', {}, this.svg); this.fx = sv('g', {}, this.svg);
    this.nodesL = el('div', '', this.root, { position: 'absolute', inset: '0' });
    this.top = el('div', '', this.root, { position: 'absolute', inset: '0' });
    this.nodes = {}; this.edges = {}; this.mk = {}; this.win = win; this.u = 0;
    sv('filter', { id: 'gglow', x: '-50%', y: '-50%', width: '200%', height: '200%' }, this.defs).innerHTML =
      '<feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>';
    on(t => {
      let u = 0; for (const [a, b] of win) u = Math.max(u, env(t, a, b, 0.4, 0.4));
      this.u = u; vis(this.root, u);
    });
  }
  get on() { return this.u > 0.001; }
  arrow(color) {
    if (this.mk[color]) return this.mk[color];
    const id = 'ga' + (GGraph.n = (GGraph.n || 0) + 1);
    const m = sv('marker', { id, viewBox: '0 0 10 10', refX: 7.5, refY: 5, markerWidth: 4.2, markerHeight: 4.2, orient: 'auto-start-reverse' }, this.defs);
    sv('path', { d: 'M0,0.6 L9.4,5 L0,9.4 L2.4,5 Z', fill: color }, m);
    return (this.mk[color] = `url(#${id})`);
  }
  /** loop frame: rounded rect, faint fill, title text (English); box [x0, y0, x1, y1] */
  frame(box, color, title, at, o = {}) {
    const [x0, y0, x1, y1] = box;
    const r = sv('rect', { x: x0, y: y0, width: x1 - x0, height: y1 - y0, rx: 34, fill: hexA(color, 0.05), stroke: hexA(color, 0.55), 'stroke-width': 2 }, this.framesG);
    const tt = el('div', '', this.top, { position: 'absolute', left: (o.tx ?? (x0 + x1) / 2) + 'px', top: (o.ty ?? (o.bottom ? y1 - 46 : y0 + 16)) + 'px', transform: 'translateX(-50%)', font: '700 22px/1 GSans', color, letterSpacing: '0.02em', whiteSpace: 'nowrap' });
    tt.innerHTML = title;
    on(t => { if (!this.on) return; const u = p(t, at, at + 0.6) * (o.hide ? 1 - p(t, o.hide, o.hide + 0.4) : 1); vis(r, u); vis(tt, u); A(r, 'stroke-width', 2 + 2 * kf(o.lit, t)); A(r, 'fill', hexA(color, 0.05 + 0.08 * kf(o.lit, t))); });
    return r;
  }
  /**
   * node(id, { x, y, w, h, label (English), sub (中文), color, at, lit kf, dim kf, hide, labelKf [[t,'text']] })
   * a glass tile with a coloured rim that glows when lit
   */
  node(id, o) {
    const g = glassPanel(this.nodesL, [o.x - o.w / 2, o.y - o.h / 2, o.w, o.h], { r: o.r ?? 20, tone: 'dark', edge: 10, bezel: 18, blur: 10, sat: 1.9 });
    g.style.transformOrigin = '50% 50%';
    const lab = el('div', '', g, { position: 'absolute', inset: '0', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: '0 10px' });
    const l1 = el('div', '', lab, { font: `700 ${o.fs ?? 25}px/1.1 GSans`, color: '#fff', letterSpacing: '-0.01em' });
    l1.innerHTML = o.label;
    const l2 = o.sub ? el('div', '', lab, { font: '500 22px/1.2 GSans', color: 'rgba(255,255,255,.74)', marginTop: '6px' }) : null;
    if (l2) l2.innerHTML = o.sub;
    const col = o.color || '#9aa4b2';
    const n = { ...o, g, l1, l2 };
    this.nodes[id] = n;
    on(t => {
      if (!this.on) return;
      const sp = o.at === undefined ? 1 : spring(t - o.at, 2.3, 0.72);
      const hide = o.hide ? 1 - p(t, o.hide, o.hide + 0.35) : 1;
      const dim = 1 - 0.65 * kf(o.dim, t);
      vis(g, clamp(sp * 1.5) * hide * dim);
      if (sp <= 0) return;
      const L = kf(o.lit, t);
      S(g, 'transform', `scale(${lerp(0.7, 1, clamp(sp)).toFixed(4)})`);
      S(g, 'boxShadow', `0 18px 44px rgba(0,0,0,.4), inset 0 1.2px .5px rgba(255,255,255,.55), 0 0 0 ${(1.5 + 1.5 * L).toFixed(2)}px ${hexA(col, 0.55 + 0.45 * L)}, 0 0 ${(10 + 46 * L).toFixed(1)}px ${hexA(col, 0.15 + 0.55 * L)}`);
      if (o.labelKf) { let s = o.labelKf[0][1]; for (const [tt, v] of o.labelKf) if (t >= tt) s = v; if (l1._s !== s) { l1.innerHTML = s; l1._s = s; } }
      if (o.subKf && l2) { let s = o.subKf[0][1]; for (const [tt, v] of o.subKf) if (t >= tt) s = v; if (l2._s !== s) { l2.innerHTML = s; l2._s = s; } }
    });
    return n;
  }
  pt(id, side, off = 0) {
    const n = this.nodes[id];
    return side === 'l' ? [n.x - n.w / 2, n.y + off] : side === 'r' ? [n.x + n.w / 2, n.y + off] : side === 't' ? [n.x + off, n.y - n.h / 2] : [n.x + off, n.y + n.h / 2];
  }
  /** edge(id, points, { color, at, dur, label, lpos, curve, dashed, pulse: [a, b, period], hide, lit }) */
  edge(id, pts, o = {}) {
    const P = pts.map(q => (typeof q[0] === 'string' ? this.pt(...q) : q));
    let d = `M${P[0][0]},${P[0][1]}`;
    if (o.curve && P.length === 2) {
      const [a, b] = P, mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, nx = -(b[1] - a[1]), ny = b[0] - a[0], L = Math.hypot(nx, ny) || 1;
      d += ` Q${mx + (nx / L) * o.curve},${my + (ny / L) * o.curve} ${b[0]},${b[1]}`;
    } else for (const q of P.slice(1)) d += ` L${q[0]},${q[1]}`;
    const color = o.color || '#c7ccd6';
    const g = sv('g', {}, this.edgesG);
    const glow = sv('path', { d, fill: 'none', stroke: color, 'stroke-width': 9, 'stroke-linecap': 'round', opacity: 0, filter: 'url(#gglow)' }, g);
    const path = sv('path', { d, fill: 'none', stroke: color, 'stroke-width': o.width ?? 3.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);
    let lab = null;
    if (o.label) {
      const mid = P.length === 2 ? [(P[0][0] + P[1][0]) / 2, (P[0][1] + P[1][1]) / 2] : P[Math.floor(P.length / 2)];
      lab = el('div', '', this.top, { position: 'absolute', left: mid[0] + (o.lpos?.[0] || 0) + 'px', top: mid[1] + (o.lpos?.[1] ?? -26) + 'px', transform: 'translate(-50%,-50%)', font: '600 22px/1 GSans', color: o.lcolor || hexA(color, 0.95), whiteSpace: 'nowrap', textShadow: '0 1px 8px rgba(0,0,0,.6)' });
      lab.innerHTML = o.label;
    }
    const pulses = o.pulse ? [0, 1, 2].map(() => sv('circle', { r: 5.5, fill: '#fff', filter: 'url(#gglow)' }, this.fx)) : [];
    const e = { path, g, lab, o, len: 0, P };
    this.edges[id] = e;
    on(t => {
      if (!this.on) return;
      if (!e.len) e.len = path.getTotalLength();
      const u = o.at === undefined ? 1 : p(t, o.at, o.at + (o.dur ?? 0.55), ease.inOut);
      const hide = o.hide ? 1 - p(t, o.hide, o.hide + 0.35) : 1;
      vis(g, (u > 0 ? 1 : 0) * hide * (1 - 0.7 * kf(o.dim, t)));
      if (o.dashed) { A(path, 'stroke-dasharray', '9 9'); A(path, 'opacity', u); }
      else { A(path, 'stroke-dasharray', `${e.len} ${e.len}`); A(path, 'stroke-dashoffset', (e.len * (1 - u)).toFixed(1)); }
      A(path, 'marker-end', u > 0.97 && o.arrow !== false ? this.arrow(color) : 'none');
      A(glow, 'opacity', (0.55 * kf(o.lit, t)).toFixed(3));
      if (lab) vis(lab, p(t, (o.at ?? 0) + (o.dur ?? 0.55) * 0.5, (o.at ?? 0) + (o.dur ?? 0.55) + 0.3) * hide);
      if (pulses.length) {
        const [a, b, per] = o.pulse;
        pulses.forEach((c, i) => {
          const ph = (t - a) / per - i / 3;
          const on_ = t >= a && t <= b && ph >= 0;
          if (!on_) { vis(c, 0); return; }
          const f = ph - Math.floor(ph), q = path.getPointAtLength(f * e.len);
          vis(c, Math.sin(Math.PI * f) * Math.min(1, (b - t) / 0.3)); A(c, 'cx', q.x.toFixed(1)); A(c, 'cy', q.y.toFixed(1));
        });
      }
    });
    return e;
  }
  along(id, s) { const e = this.edges[id]; if (!e.len) e.len = e.path.getTotalLength(); const q = e.path.getPointAtLength(clamp(s) * e.len); return [q.x, q.y]; }
  /** token capsule (light glass) — route [{t0, at:[x,y]} | {t0, t1, edge, rev} | {t0, t1, from, to}], o: {a, b, text: [[t, s]], w, h, dy} */
  token(route, o) {
    const w = o.w ?? 150, h = o.h ?? 48;
    const g = glassPanel(this.top, [0, 0, w, h], { r: h / 2, tone: 'light', edge: 9, bezel: 16, blur: 4, sat: 1.5, bright: 1.08 });
    const tx = el('div', '', g, { position: 'absolute', inset: '0', display: 'flex', alignItems: 'center', justifyContent: 'center', font: '750 22px/1 GSans', color: '#0b0b0f', whiteSpace: 'nowrap' });
    g.style.boxShadow = `0 10px 30px rgba(0,0,0,.35), 0 0 28px ${hexA(o.color || '#ffd60a', 0.55)}, inset 0 1px .5px rgba(255,255,255,.9)`;
    on(t => {
      if (!this.on) return;
      const u = env(t, o.a, o.b, 0.25, 0.3); vis(g, u);
      if (u <= 0) return;
      let s = o.text[0][1]; for (const [tt, v] of o.text) if (t >= tt) s = v; T(tx, s);
      let pos = null;
      for (const r of route) {
        if (t < r.t0) break;
        if (r.at) pos = r.at;
        else if (r.from) { const k = p(t, r.t0, r.t1, r.ease || ease.inOut); pos = [lerp(r.from[0], r.to[0], k), lerp(r.from[1], r.to[1], k)]; }
        else { const k = p(t, r.t0, r.t1, r.ease || ease.inOut); pos = this.along(r.edge, r.rev ? 1 - k : k); }
      }
      if (!pos) { const r = route[0]; pos = r.at || r.from || this.along(r.edge, r.rev ? 1 : 0); }
      const pop = lerp(0.6, 1, spring(t - o.a, 2.6, 0.72));
      S(g, 'transform', `translate(${(pos[0] - w / 2).toFixed(1)}px,${(pos[1] - h / 2 + (o.dy ?? 0)).toFixed(1)}px) scale(${pop.toFixed(3)})`);
    });
    return g;
  }
  /** badge pill at [x, y] (centre) */
  badge(x, y, html, color, a, b, o = {}) {
    const d = el('div', 'gbadge', this.top, { position: 'absolute', left: x + 'px', top: y + 'px', padding: '8px 16px 9px', borderRadius: '999px', background: color, color: o.ink || '#0b0b0f', font: '800 22px/1 GSans', whiteSpace: 'nowrap', boxShadow: `0 8px 24px rgba(0,0,0,.35), 0 0 24px ${hexA(color, 0.6)}`, transform: 'translate(-50%,-50%)' });
    d.innerHTML = html;
    on(t => { if (!this.on) return; const u = env(t, a, b, 0.2, 0.25); vis(d, u); if (u > 0) S(d, 'transform', `translate(-50%,-50%) scale(${lerp(0.5, 1, spring(t - a, 2.8, 0.7)).toFixed(3)})`); });
    return d;
  }
  /** circular arrows spinning at (cx, cy) radius r; speed deg/s during [a, b] */
  spinner(cx, cy, r, color, a, b, speed = 360) {
    const g = sv('g', {}, this.fx), mk = this.arrow(color);
    for (const i of [0, 1]) {
      const R = d => [cx + r * Math.cos((d * Math.PI) / 180), cy + r * Math.sin((d * Math.PI) / 180)];
      const [x0, y0] = R(i * 180 + 20), [x1, y1] = R(i * 180 + 150);
      sv('path', { d: `M${x0},${y0} A${r},${r} 0 0 1 ${x1},${y1}`, fill: 'none', stroke: color, 'stroke-width': 3.5, 'stroke-linecap': 'round', 'marker-end': mk, filter: 'url(#gglow)' }, g);
    }
    on(t => { if (!this.on) return; const u = env(t, a, b, 0.3, 0.3); vis(g, u); if (u > 0) A(g, 'transform', `rotate(${(((t - a) * speed) % 360).toFixed(1)} ${cx} ${cy})`); });
    return g;
  }
  /** free HTML label at [x, y] */
  label(x, y, html, a, b, o = {}) {
    const d = el('div', '', this.top, { position: 'absolute', left: x + 'px', top: y + 'px', transform: o.center === false ? 'none' : 'translate(-50%,-50%)', font: o.font || '600 22px/1.3 GSans', color: o.color || 'rgba(255,255,255,.82)', whiteSpace: 'nowrap', textAlign: 'center' });
    d.innerHTML = html;
    on(t => { if (!this.on) return; vis(d, env(t, a, b, 0.3, 0.3)); });
    return d;
  }
}
