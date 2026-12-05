// METHOD · overview (O01–O03) — DuoDiscover English section module (owner: builder-method).
// Figure 2 is the map of the whole method (the §2.3 3D segment returns to this exact frame and lays it down as a stage).
// The camera rides the figure station by station, like a metro line: map -> fleet -> the orchestrator's three actions ->
// along the zoom lines into one agent (fast loop) -> slow loop (= the 2D frame §2.3 starts from). Everything it lights is
// the figure's own geometry: arrows (vector paths taken from the PDF), boxes, icons and words (kit/words). No label sits on
// the figure: the figure's own words are highlighted in place; the two extra tags (fleet, inside one agent) sit in the
// white band above the figure with a hairline leader.
// Also exports small helpers shared with seg/problem.js and seg/targets.js (Figure 2 icons, KaTeX, leader tags, glow SVG).
import { S, A, vis, el, sv, on, p, env, ease, clamp, lerp, keys, sfx } from '../../../engine/core.js';
import { marker } from '../../../engine/paper.js';
import { glassPanel } from '../../../engine/glass.js';
import { enter, chapterCard, APPLE } from '../../../engine/glassui.js';
import katex from '../../../engine/node_modules/katex/dist/katex.mjs';

// ====================================================================================== shared helpers (method2d)
/** KaTeX -> html string */
export const tex = (s, o = {}) => katex.renderToString(s, { trust: true, output: 'html', strict: false, displayMode: false, ...o });

/** Figure 2's own icons (masked rasters on p.3) as transparent PNG data URLs. get(ptBox) finds the icon at that box (±2 pt). */
const ICONS = new WeakMap();
export async function figIcons(board, px = 300) {
  if (ICONS.has(board)) return ICONS.get(board);
  const root = board.svg, doc = root.ownerDocument;
  const href = e => e.getAttribute('xlink:href') || e.getAttributeNS('http://www.w3.org/1999/xlink', 'href') || e.getAttribute('href');
  const deref = e => (e && e.tagName === 'use' ? doc.getElementById(href(e).slice(1)) : e);
  const list = [];
  for (const g of root.querySelectorAll('g[mask]')) {
    const id = (g.getAttribute('mask').match(/url\(#([^)]+)\)/) || [])[1];
    const mk = id && doc.getElementById(id);
    const ce = g.querySelector('image, use'), me = mk && mk.querySelector('image, use');
    const ci = deref(ce), mi = deref(me);
    if (!ci || !mi || !ce.parentNode.transform) continue;
    const m = ce.parentNode.transform.baseVal.consolidate()?.matrix;
    if (!m) continue;
    const w = +ci.getAttribute('width'), h = +ci.getAttribute('height');
    list.push({ box: [m.e, m.f, m.e + m.a * w, m.f + m.d * h], c: href(ci), m: href(mi) });
  }
  // plain (unmasked) rasters, e.g. the yardstick sheet in the fast loop
  for (const im of root.querySelectorAll('image')) {
    if (im.closest('mask, defs, g[mask]')) continue;
    const m = im.parentNode.transform && im.parentNode.transform.baseVal.consolidate()?.matrix;
    if (!m) continue;
    const w = +im.getAttribute('width'), h = +im.getAttribute('height');
    list.push({ box: [m.e, m.f, m.e + m.a * w, m.f + m.d * h], c: href(im), m: null });
  }
  const load = async src => { const im = new Image(); im.src = src; await im.decode(); return im; };
  const cache = new Map();
  const api = {
    list,
    async get(box) {
      const it = list.find(q => q.box.every((v, i) => Math.abs(v - box[i]) < 2));
      if (!it) throw new Error('no Figure 2 icon at ' + box.join(','));
      if (cache.has(it)) return cache.get(it);
      const [ci, mi] = await Promise.all([load(it.c), it.m ? load(it.m) : null]);
      const W = px, H = Math.max(1, Math.round(px * (it.box[3] - it.box[1]) / (it.box[2] - it.box[0])));
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d', { willReadFrequently: true });
      if (mi) {
        g.drawImage(mi, 0, 0, W, H); const md = g.getImageData(0, 0, W, H).data;
        g.clearRect(0, 0, W, H); g.drawImage(ci, 0, 0, W, H); const im = g.getImageData(0, 0, W, H);
        for (let i = 0; i < W * H; i++) im.data[i * 4 + 3] = md[i * 4];
        g.putImageData(im, 0, 0);
      } else {                                     // opaque raster on white paper: white -> transparent (colour-to-alpha)
        g.drawImage(ci, 0, 0, W, H); const im = g.getImageData(0, 0, W, H), d = im.data;
        for (let i = 0; i < W * H; i++) {
          const r = d[i * 4], gg = d[i * 4 + 1], bb = d[i * 4 + 2], a = 1 - Math.min(r, gg, bb) / 255;
          if (a < 0.004) { d[i * 4 + 3] = 0; continue; }
          d[i * 4] = Math.round((r - 255 * (1 - a)) / a); d[i * 4 + 1] = Math.round((gg - 255 * (1 - a)) / a); d[i * 4 + 2] = Math.round((bb - 255 * (1 - a)) / a); d[i * 4 + 3] = Math.round(255 * a);
        }
        g.putImageData(im, 0, 0);
      }
      const url = c.toDataURL('image/png'); cache.set(it, url); return url;
    },
  };
  ICONS.set(board, api);
  return api;
}

/** soft glow line without SVG filters (filters vanish on straight lines): 3 concentric strokes */
export function glowPath(parent, d, col, o = {}) {
  const g = sv('g', {}, parent);
  const w = o.w ?? 1.5;
  const ps = [[w * 4.4, 0.12], [w * 2.3, 0.3], [w, 1]].map(([sw, op]) => sv('path', { d, fill: 'none', stroke: col, 'stroke-width': sw, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: op }, g));
  return { g, ps, core: ps[2] };
}

/**
 * Glass tag placed relative to an anchor on a board (follows the camera) + a hairline leader from the tag to the anchor.
 * o.place(r, w, h) -> [x, y] top-left of the tag in screen px (r = anchor's screen rect); o.to(r) -> [x, y] leader end.
 */
export function leaderTag(scr, b, ptBox, html, a, b2, o = {}) {
  const anc = b.anchor(ptBox);
  const w = o.w ?? 220, h = o.h ?? 48, col = o.color ?? 'rgba(255,255,255,.85)';
  const svg = sv('svg', { width: 1920, height: 1080, class: 'scrsvg' }, scr);
  const ln = sv('path', { fill: 'none', stroke: col, 'stroke-width': 2, 'stroke-linecap': 'round' }, svg);
  const dot = sv('circle', { r: 5, fill: col, stroke: '#fff', 'stroke-width': 1.5 }, svg);
  const d = glassPanel(scr, [0, 0, w, h], { r: h / 2, tone: 'dark', edge: 9, bezel: 16, blur: 12 });
  const tx = el('div', '', d, { position: 'absolute', inset: '0', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', font: o.font || '650 22px/1 GSans', color: '#fff', whiteSpace: 'nowrap' });
  tx.innerHTML = html;
  d.style.background = 'linear-gradient(180deg, rgba(26,28,38,.62), rgba(10,11,17,.72))';
  d.style.boxShadow = `0 12px 30px rgba(0,0,0,.35), 0 0 0 1.5px ${o.ring || col}, inset 0 1px .5px rgba(255,255,255,.6)`;
  on(t => {
    const e = enter(t, a, b2, { s0: 0.8 });
    vis(d, e.o); vis(svg, e.o);
    if (e.o <= 0) return;
    const r = anc.getBoundingClientRect();
    const [x, y] = o.place(r, w, h);
    S(d, 'transform', `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${e.s.toFixed(3)})`);
    S(d, 'filter', e.b > 0.2 ? `blur(${e.b.toFixed(1)}px)` : 'none');
    const [ax, ay] = o.to ? o.to(r) : [(r.left + r.right) / 2, r.top];
    const sx = clamp(ax, x + h / 2, x + w - h / 2), sy = ay > y + h ? y + h : ay < y ? y : y + h / 2;
    const u = p(t, a + 0.15, a + 0.55, ease.out);
    A(ln, 'd', `M${sx.toFixed(1)},${sy.toFixed(1)} L${lerp(sx, ax, u).toFixed(1)},${lerp(sy, ay, u).toFixed(1)}`);
    A(dot, 'cx', ax.toFixed(1)); A(dot, 'cy', ay.toFixed(1)); vis(dot, u);
  });
  return d;
}

// ====================================================================================== the section
export default async function section(ctx) {
  const { scr, cam, at, st, en, SEC, B, F, FULL, flight, REFS } = ctx;
  const B3 = B[3];
  const T = {
    fig: at('O01', 'Figure 2'), left: at('O01', 'On the left'), fleet: at('O01', 'fleet'), each: at('O01', 'each worker'), copy: at('O01', 'own copy'),
    orch: at('O01', 'orchestrator'), coord: at('O01', 'coordination'),
    term: at('O02', 'terminates'), a: at('O02', 'in a'), A: at('O02', 'agents A'), C: at('O02', 'and C'), merge: at('O02', 'combines'), b: at('O02', 'in b'),
    brief: at('O02', 'sends'), bri: at('O02', 'briefings'), c: at('O02', 'in c'),
    right: Math.min(st('O03'), at('O03', 'On the right')), one: at('O03', 'single agent'), fast: at('O03', 'fast loop'), tg: at('O03', 'target'),
    ys: at('O03', 'yardstick'), cheap: at('O03', 'cheaply'), climb: at('O03', 'climb'),
    slow: at('O03', 'slow loop'), te: at('O03', 'true evaluations'), conf: at('O03', 'confirms'), gain: at('O03', 'gains'), fid: at('O03', 'fidelity test'),
  };
  const OUT = SEC.prob - 0.3;                       // the camera leaves Figure 2 for §2.1
  const UNTIL = OUT + 0.3;                          // every overlay fades with it

  // ------------------------------------------------------------------ camera: station by station
  const P0 = F(B3, [52, 82, 544, 288], FULL);      // the map (the frame §2.3's 3D segment starts from)
  const PF = F(B3, [58, 86, 306, 258], FULL);      // fleet (left half)
  const PO = F(B3, [132, 92, 308, 256], FULL);     // the orchestrator's actions
  const PO2 = { ...PO, z: PO.z * 1.045, y: PO.y + 6 };
  const PA = F(B3, [306, 88, 456, 200], FULL);     // inside one agent: fast loop
  const PS = F(B3, [300, 86, 532, 256], FULL);     // slow loop = §2.3's 2D frame P1
  flight(SEC.ovr - 0.3, SEC.ovr + 0.9, P0, 6);
  flight(T.left - 0.1, T.left + 0.95, PF, 4);
  flight(st('O02') - 0.4, st('O02') + 0.45, PO, 3);
  cam.move(st('O02') + 0.45, en('O02') + 0.05, PO2, ease.linear);     // slow push while the three actions play
  flight(T.right + 0.02, T.one + 0.85, PA, 5);                      // ride the zoom lines from Agent C into the agent
  flight(T.slow - 0.28, T.slow + 0.72, PS, 3);
  chapterCard(scr, { num: '§2', en: 'Method', zh: 'Overview · Figure 2', a: SEC.ovr - 0.32, dur: 1.85, color: APPLE.blue });
  sfx(SEC.ovr - 0.2, 'whoosh_soft');

  // ------------------------------------------------------------------ figure overlays (pt coordinates on p.3)
  const g0 = sv('g', { class: 'm2d-fig2' }, B3.ovs);
  const live = (t, t0, hold, rest, until) => (t < t0 ? 0 : keys(t, [[t0, 1], [hold, 1], [hold + 0.6, rest]])) * (1 - p(t, until, until + 0.45));
  /** pen-draw one of the figure's arrows in a semantic colour (+ its arrowhead), then settle to `rest` */
  const pen = (arw, col, t0, o = {}) => {
    const { g, ps } = glowPath(g0, arw.d, col, { w: o.w ?? 1.45 });
    const head = arw.h ? sv('polygon', { points: arw.h.map(q => q.join(',')).join(' '), fill: col, stroke: col, 'stroke-width': 0.6, 'stroke-linejoin': 'round' }, g) : null;
    const dur = o.dur ?? 0.45, hold = o.hold ?? t0 + dur + 1.0;
    let len = 0;
    on(t => {
      if (!B3.visible) return;
      if (!len) { len = ps[2].getTotalLength(); for (const e of ps) A(e, 'stroke-dasharray', `${len.toFixed(2)} ${len.toFixed(2)}`); }
      const u = p(t, t0, t0 + dur, ease.inOut);
      for (const e of ps) A(e, 'stroke-dashoffset', (len * (1 - u)).toFixed(2));
      vis(g, u > 0 ? live(t, t0, hold, o.rest ?? 0.4, o.until ?? UNTIL) : 0);
      if (head) vis(head, p(t, t0 + dur * 0.85, t0 + dur));
    });
    return ps[2];
  };
  /** glowing outline around one of the figure's boxes (+ a tint that flashes, then settles) */
  const ring = (box, col, t0, o = {}) => {
    const pad = o.pad ?? 1.4, [x0, y0, x1, y1] = box, r = o.r ?? 3.6;
    const geo = { x: x0 - pad, y: y0 - pad, width: x1 - x0 + 2 * pad, height: y1 - y0 + 2 * pad, rx: r };
    const g = sv('g', {}, g0);
    const fill = sv('rect', { ...geo, fill: col, opacity: 0 }, g);
    const k = o.ws ?? 1;
    const rs = [[4.2 * k, 0.11], [2.1 * k, 0.28], [0.95 * k, 1]].map(([sw, op]) => sv('rect', { ...geo, fill: 'none', stroke: col, 'stroke-width': sw, opacity: op }, g));
    const len = 2 * (geo.width + geo.height);
    rs.forEach(e => A(e, 'stroke-dasharray', `${len.toFixed(2)} ${len.toFixed(2)}`));
    const dur = o.dur ?? 0.5, hold = o.hold ?? t0 + 1.5;
    on(t => {
      if (!B3.visible) return;
      const u = p(t, t0, t0 + dur, ease.inOut);
      for (const e of rs) A(e, 'stroke-dashoffset', (len * (1 - u)).toFixed(2));
      vis(g, u > 0 ? live(t, t0, hold, o.rest ?? 0.35, o.until ?? UNTIL) : 0);
      const fl = t < t0 ? 0 : (o.fill ?? 0.1) + (o.flash ?? 0.16) * Math.exp(-5 * Math.max(0, t - t0 - 0.25));
      A(fill, 'opacity', fl.toFixed(3));
    });
    return g;
  };
  /** a glowing bead that runs along an overlay path during [a, b] */
  const bead = (path, col, a, b, o = {}) => {
    const g = sv('g', {}, g0), r = o.r ?? 2.3;
    const cs = [[r * 2.6, 0.22, col], [r, 1, col], [r * 0.45, 0.9, '#ffffff']].map(([rr, op, c]) => sv('circle', { r: rr, fill: c, opacity: op }, g));
    let len = 0;
    on(t => {
      if (!B3.visible) return;
      const show = env(t, a - 0.06, b + (o.hold ?? 0.12), 0.08, 0.16);
      vis(g, show); if (show <= 0) return;
      if (!len) len = path.getTotalLength();
      const u = p(t, a, b, o.ease || ease.inOut), q = path.getPointAtLength(len * (o.rev ? 1 - u : u));
      for (const c of cs) { A(c, 'cx', q.x.toFixed(2)); A(c, 'cy', q.y.toFixed(2)); }
    });
  };
  /** soft multiply halo behind one of the figure's icons */
  const halo = ([cx, cy], r, col, t0, t1) => {
    const c = sv('circle', { cx, cy, r, fill: col, opacity: 0 }, g0);
    c.style.mixBlendMode = 'multiply';
    on(t => { if (B3.visible) A(c, 'opacity', (0.34 * Math.min(p(t, t0, t0 + 0.35), 1 - p(t, t1, t1 + 0.5)) * (1 + 0.5 * Math.exp(-5 * Math.max(0, t - t0)) * (t > t0 ? 1 : 0))).toFixed(3)); });
    return c;
  };
  const hl = (box, col, t0, t1, until = UNTIL) => marker(B3, [box], t0, t1, { color: col, until, ease: ease.linear, skew: false, radius: 2 });
  const HL = { blue: 'rgba(10,132,255,.24)', purple: 'rgba(191,90,242,.30)', red: 'rgba(255,69,58,.30)', green: 'rgba(48,209,88,.32)',
    teal: 'rgba(48,209,220,.36)', orange: 'rgba(255,159,10,.34)', indigo: 'rgba(94,92,230,.30)' };
  const TEAL = '#14b8c8', AG = '#2f7cf6';           // a deeper teal and an agent blue that read on white paper

  // the figure's arrows (vector paths from the PDF, page pt; drawn in the arrow's direction) and arrowheads
  const ARW = {
    cb_a: { d: 'M104.70 123.47 L132.49 123.64', h: [[132.48, 124.8], [135.67, 123.66], [132.5, 122.49]] },
    a_o: { d: 'M164.59 139.56 C164.59 146.25 169.65 152.94 177.24 157.96 C181.04 160.47 185.47 162.56 190.21 164.02 C192.58 164.75 195.03 165.33 197.53 165.72 C198.15 165.82 198.77 165.90 199.40 165.98 C199.71 166.02 200.03 166.05 200.34 166.08 C200.50 166.10 200.66 166.11 200.81 166.13 L200.88 166.13', h: [[200.83, 167.29], [204.06, 166.28], [200.94, 164.98]] },
    c_o: { d: 'M276.47 139.55 C276.47 146.80 271.15 154.06 263.15 159.50 C259.16 162.22 254.49 164.49 249.50 166.07 C247.00 166.87 244.42 167.49 241.80 167.92 C241.14 168.02 240.48 168.12 239.82 168.20 C239.49 168.24 239.16 168.28 238.83 168.31 C238.66 168.33 238.50 168.34 238.33 168.36 L238.04 168.38', h: [[237.99, 167.23], [234.87, 168.52], [238.09, 169.54]] },
    o_d: { d: 'M205.71 176.48 C205.71 177.63 201.59 175.64 197.47 178.78 C195.40 180.34 193.34 183.18 191.80 187.06 C191.03 189.00 190.38 191.19 189.93 193.61 C189.82 194.22 189.72 194.84 189.63 195.47 C189.59 195.79 189.55 196.11 189.51 196.43 C189.49 196.59 189.47 196.76 189.46 196.92 L189.42 197.33', h: [[188.26, 197.28], [189.27, 200.5], [190.57, 197.39]] },
    o_e: { d: 'M232.30 175.75 C232.30 177.18 237.22 175.54 242.15 178.61 C244.61 180.15 247.07 182.86 248.91 186.54 C249.84 188.39 250.61 190.47 251.14 192.77 C251.28 193.35 251.40 193.94 251.50 194.54 C251.56 194.84 251.60 195.15 251.65 195.45 C251.67 195.61 251.69 195.76 251.71 195.92 L251.74 196.12', h: [[250.58, 196.19], [251.93, 199.29], [252.89, 196.05]] },
    c_r1: { d: 'M301.29 136.26 L318.08 151.28' }, c_r2: { d: 'M299.81 106.94 L320.69 102.93' },
    y_cy: { d: 'M418.29 141.27 L418.20 147.48', h: [[417.14, 147.47], [418.15, 150.39], [419.25, 147.5]] },
    edit: { d: 'M368.98 172.59 L390.60 172.40', h: [[390.61, 173.46], [393.51, 172.38], [390.59, 171.35]] },
    score: { d: 'M393.28 179.18 L372.58 179.34', h: [[372.57, 178.29], [369.68, 179.37], [372.59, 180.4]] },
    conf: { d: 'M345.50 184.16 L345.90 199.30', h: [[344.84, 199.33], [345.97, 202.2], [346.95, 199.27]] },
    tscore: { d: 'M369.35 229.12 L388.62 229.25', h: [[388.62, 230.3], [391.53, 229.27], [388.63, 228.19]] },
    val1: { d: 'M420.00 207.10 L419.91 188.39', h: [[420.97, 188.38], [419.9, 185.48], [418.85, 188.39]] },
    val2: { d: 'M415.08 185.43 L415.17 204.14', h: [[414.11, 204.15], [415.18, 207.04], [416.23, 204.14]] },
    gains: { d: 'M451.40 173.96 L479.19 174.14', h: [[479.18, 175.29], [482.36, 174.16], [479.19, 172.98]] },
  };
  // the figure's boxes and words (pt)
  const BOX = {
    A: [139.8, 105.8, 189.3, 139.6], B: [195.8, 105.8, 245.3, 139.5], C: [251.7, 105.8, 301.2, 139.5], D: [165.1, 201.6, 214.6, 235.4], E: [227.2, 201.5, 276.7, 235.3],
    fast: [318.2, 101.4, 442.9, 191.8], slow: [310.3, 95.9, 450.4, 248.4], WA: [322.7, 165.5, 367.5, 184.4], CY: [395.3, 165.4, 440.1, 184.4],
    TE: [324.5, 219.1, 369.4, 237.9], FT: [392.5, 219.3, 437.3, 238.1], tgt: [379.6, 112.6, 404.6, 143.6], ys: [405.6, 111.2, 434.6, 143.2], OC: [483.6, 138.6, 526.0, 204.4],
  };
  const WD = {
    a: [198.1, 96.3, 241.5, 102.5], b1: [166.8, 239.4, 207.1, 245.6], b2: [178.7, 247.8, 203.2, 254.1], c: [237.8, 239.0, 265.2, 245.2],
    orch: [200.6, 183.4, 242.5, 190.1], fast: [340.8, 104.8, 424.3, 111.5], slow: [340.7, 240.6, 420.8, 247.3],
    target: [384.4, 136.4, 400.8, 143.0], yard: [406.2, 135.9, 432.8, 142.5], conf: [323.8, 193.2, 343.6, 198.9], gains: [451.9, 177.4, 481.7, 192.7],
  };

  // ------------------------------------------------------------------ the map lights up (dim -> lit sweep), then a soft spotlight per station
  const lit = el('div', '', B3.ov, { position: 'absolute', borderRadius: '12px', pointerEvents: 'none' });
  { const [x0, y0, x1, y1] = B3.local([58, 84, 534, 260]); Object.assign(lit.style, { left: x0 + 'px', top: y0 + 'px', width: x1 - x0 + 'px', height: y1 - y0 + 'px' }); }
  const sw0 = T.fig - 0.45, sw1 = T.fig + 0.55;
  on(t => {
    if (!B3.visible) return;
    const o = t < sw1 + 0.05 ? p(t, SEC.ovr - 0.75, SEC.ovr - 0.35) : 0;
    vis(lit, o); if (o <= 0) return;
    const f = lerp(-16, 116, p(t, sw0, sw1, ease.inOut));
    S(lit, 'background', `linear-gradient(100deg, rgba(9,11,20,0) ${(f - 16).toFixed(1)}%, rgba(110,185,255,.30) ${(f - 2).toFixed(1)}%, rgba(9,11,20,.46) ${(f + 4).toFixed(1)}%, rgba(9,11,20,.46) 100%)`);
  });
  sfx(sw0 + 0.05, 'reveal_shimmer', { db_offset: -6 });
  const spot = el('div', '', B3.ov, { position: 'absolute', borderRadius: '22px', pointerEvents: 'none' });
  const HOLE = [[T.left - 0.1, [58, 84, 534, 260]], [T.left + 0.95, [60, 88, 306, 257]], [st('O02') - 0.4, [60, 88, 306, 257]], [st('O02') + 0.45, [136, 91, 306, 257]],
    [T.right + 0.02, [136, 91, 306, 257]], [T.one + 0.85, [314, 97, 447, 196]], [T.slow - 0.28, [314, 97, 447, 196]], [T.slow + 0.72, [306, 92, 529, 252]]];
  const DIM = [[T.left - 0.1, 0], [T.left + 0.9, 0.5], [OUT, 0.5], [OUT + 0.6, 0]];
  on(t => {
    if (!B3.visible) return;
    const al = keys(t, DIM);
    vis(spot, al > 0.004 ? 1 : 0); if (al <= 0.004) return;
    const [x0, y0, x1, y1] = B3.local(keys(t, HOLE, ease.inOutQuint));
    S(spot, 'left', x0.toFixed(1) + 'px'); S(spot, 'top', y0.toFixed(1) + 'px'); S(spot, 'width', (x1 - x0).toFixed(1) + 'px'); S(spot, 'height', (y1 - y0).toFixed(1) + 'px');
    const c = `rgba(8,10,19,${al.toFixed(3)})`;
    S(spot, 'boxShadow', `0 0 0 6000px ${c}, inset 0 0 30px 8px ${c}`);
  });

  // ------------------------------------------------------------------ O01 · left: the fleet, each agent on its own copy, the orchestrator
  leaderTag(scr, B3, BOX.A, '<b style="font-weight:750">fleet</b><span style="opacity:.72;font-weight:550">worker agents</span>', T.fleet, st('O02') + 0.1,
    { w: 270, color: '#7fb2ff', place: r => [r.left - 8, r.top - 96], to: r => [r.left + 26, r.top - 2] });
  ['A', 'B', 'C', 'D', 'E'].forEach((k, i) => ring(BOX[k], AG, T.each + i * 0.12, { hold: T.each + i * 0.12 + 0.9, rest: 0, fill: 0.08, flash: 0.12 }));
  pen(ARW.cb_a, AG, T.copy - 0.25, { dur: 0.35, hold: st('O02'), rest: 0 });
  const icons = await figIcons(B3);
  const cbUrl = await icons.get([73.0, 103.1, 102.6, 132.8]);           // the Codebase icon
  const CODE = [[147.5, 119.2, 161.3, 133.0], [203.4, 119.2, 217.2, 133.0], [256.8, 119.2, 270.6, 133.0], [172.8, 215.6, 186.6, 229.4], [235.6, 215.5, 249.3, 229.3]];
  const src = [73.0, 103.1, 102.6, 132.8];
  CODE.forEach((dst, i) => {
    const a = T.copy + 0.1 + i * 0.13, b = a + 0.62;
    const im = sv('image', { href: cbUrl, x: 0, y: 0, width: 1, height: 1, preserveAspectRatio: 'xMidYMid meet' }, g0);
    const flash = sv('circle', { r: 9, fill: 'none', stroke: AG, 'stroke-width': 1.2 }, g0);
    const [sx, sy] = [(src[0] + src[2]) / 2, (src[1] + src[3]) / 2], [dx, dy] = [(dst[0] + dst[2]) / 2, (dst[1] + dst[3]) / 2];
    const cx = (sx + dx) / 2, cy = dy < 150 ? Math.min(sy, dy) - 9 : (sy + dy) / 2 + 6;
    on(t => {
      if (!B3.visible) return;
      const u = p(t, a, b, ease.inOut), show = t < a ? 0 : 1 - p(t, b - 0.08, b + 0.12);
      vis(im, show * 0.92);
      if (show > 0) {
        const q = (1 - u) ** 2, m = 2 * u * (1 - u), r2 = u * u;
        const x = q * sx + m * cx + r2 * dx, y = q * sy + m * cy + r2 * dy, s = lerp(0.62 * (src[2] - src[0]), dst[2] - dst[0], u);
        A(im, 'x', (x - s / 2).toFixed(2)); A(im, 'y', (y - s / 2).toFixed(2)); A(im, 'width', s.toFixed(2)); A(im, 'height', s.toFixed(2));
      }
      const fu = p(t, b - 0.05, b + 0.5, ease.out);
      vis(flash, fu > 0 && fu < 1 ? 1 - fu : 0);
      if (fu > 0) { A(flash, 'cx', dx); A(flash, 'cy', dy); A(flash, 'r', lerp(6, 13, fu).toFixed(2)); }
    });
  });
  sfx(T.copy + 0.1, 'glass_tick', { variant: 2, db_offset: -7 });
  const orchHalo = sv('circle', { cx: 222.2, cy: 166.6, r: 19, fill: APPLE.purple, opacity: 0 }, g0);
  B3.ovs.insertBefore(orchHalo, B3.ovs.firstChild);
  on(t => { if (B3.visible) A(orchHalo, 'opacity', (0.2 * Math.min(p(t, T.orch, T.orch + 0.4), 1 - p(t, UNTIL - 0.4, UNTIL)) * (1 - 0.5 * p(t, st('O02'), st('O02') + 0.6))).toFixed(3)); });
  hl(WD.orch, HL.purple, T.orch + 0.05, T.orch + 0.55);
  sfx(T.orch, 'glass_tick', { variant: 3, db_offset: -6 });

  // ------------------------------------------------------------------ O02 · (a) terminate · (b) combine A + C -> D · (c) brief E
  const R2 = { hold: T.right, rest: 0.16 };
  ring(BOX.B, APPLE.red, T.term, { ...R2, fill: 0.14, flash: 0.22 });
  hl(WD.a, HL.red, T.a - 0.05, T.a + 0.35);
  ring(BOX.A, APPLE.green, T.A - 0.05, { ...R2, fill: 0.08 });
  ring(BOX.C, APPLE.green, T.C - 0.05, { ...R2, fill: 0.08 });
  const pa = pen(ARW.a_o, APPLE.green, T.merge - 0.12, { ...R2, dur: 0.42 });
  const pc = pen(ARW.c_o, APPLE.green, T.merge - 0.06, { ...R2, dur: 0.42 });
  const pd = pen(ARW.o_d, APPLE.green, T.merge + 0.42, { ...R2, dur: 0.36 });
  bead(pa, APPLE.green, T.merge + 0.02, T.merge + 0.5); bead(pc, APPLE.green, T.merge + 0.06, T.merge + 0.54);
  bead(pd, APPLE.green, T.merge + 0.56, T.merge + 0.98, { r: 2.9 });
  ring(BOX.D, APPLE.green, T.merge + 0.95, { ...R2, fill: 0.12, flash: 0.24 });
  hl(WD.b1, HL.green, T.b - 0.05, T.b + 0.3); hl(WD.b2, HL.green, T.b + 0.25, T.b + 0.45);
  const pe = pen(ARW.o_e, APPLE.purple, T.bri - 0.35, { ...R2, dur: 0.4 });
  bead(pe, APPLE.purple, T.bri - 0.05, T.bri + 0.45);
  ring(BOX.E, APPLE.purple, T.bri + 0.42, { ...R2, fill: 0.1, flash: 0.22 });
  hl(WD.c, HL.purple, T.c - 0.05, T.c + 0.3);
  sfx(T.term, 'glass_tick'); sfx(T.merge + 0.95, 'glass_tick', { variant: 2 }); sfx(T.bri + 0.42, 'glass_tick', { variant: 3 });

  // ------------------------------------------------------------------ O03 · ride the zoom lines into one agent: fast loop, then slow loop
  pen(ARW.c_r2, '#e08a2c', T.right + 0.05, { dur: 0.5, hold: T.one + 0.9, rest: 0.25 });
  pen(ARW.c_r1, '#e08a2c', T.right + 0.12, { dur: 0.5, hold: T.one + 0.9, rest: 0.25 });
  sfx(T.right + 0.05, 'whoosh_soft', { db_offset: -6 });
  leaderTag(scr, B3, [310.3, 95.9, 330, 100], '<b style="font-weight:750">inside one agent</b>', T.one - 0.05, T.slow + 0.1,
    { w: 250, color: '#ffd29a', place: r => [r.left - 6, r.top - 74], to: r => [r.left + 14, r.top + 2] });
  ring(BOX.fast, TEAL, T.fast - 0.05, { hold: T.slow - 0.2, fill: 0.04, flash: 0.07, r: 7, ws: 0.7 });
  hl(WD.fast, HL.teal, T.fast, T.fast + 0.55, OUT + 0.2);
  halo([391.5, 125.5], 15, TEAL, T.tg - 0.05, T.slow + 0.4);            // target (two code pages)
  hl(WD.target, HL.teal, T.tg, T.tg + 0.3);
  halo([420.5, 124.5], 15, TEAL, T.ys - 0.05, T.slow + 0.4);            // yardstick (sheet + gauge)
  hl(WD.yard, HL.teal, T.ys, T.ys + 0.35);
  pen(ARW.y_cy, TEAL, T.ys + 0.3, { dur: 0.3, hold: T.slow, w: 1.0 });
  ring(BOX.CY, TEAL, T.ys + 0.55, { hold: T.slow, fill: 0.08, ws: 0.8 });
  const pEd = pen(ARW.edit, TEAL, T.cheap - 0.3, { dur: 0.28, hold: T.slow + 0.3, w: 1.0 });
  const pSc = pen(ARW.score, TEAL, T.cheap - 0.1, { dur: 0.28, hold: T.slow + 0.3, w: 1.0 });
  [0, 1, 2].forEach(k => { const a = T.cheap + 0.1 + k * 0.62; bead(pEd, TEAL, a, a + 0.28, { r: 1.9 }); bead(pSc, TEAL, a + 0.31, a + 0.59, { r: 1.9 }); });
  sfx(T.fast, 'glass_tick', { variant: 4, db_offset: -6 }); sfx(T.cheap + 0.1, 'ui_tick', { db_offset: -8 });
  ring(BOX.slow, APPLE.orange, T.slow - 0.05, { hold: OUT, fill: 0.03, flash: 0.06, r: 8, rest: 0.6, ws: 0.8 });
  hl(WD.slow, HL.orange, T.slow, T.slow + 0.6, OUT + 0.2);
  const pCf = pen(ARW.conf, APPLE.orange, T.te - 0.05, { dur: 0.35, hold: OUT, rest: 0.6 });
  hl(WD.conf, HL.orange, T.te, T.te + 0.25);
  bead(pCf, APPLE.orange, T.te + 0.25, T.te + 0.6, { r: 2.1 });
  ring(BOX.TE, APPLE.orange, T.te + 0.5, { hold: OUT, fill: 0.1, flash: 0.2, rest: 0.6 });
  pen(ARW.gains, APPLE.green, T.conf + 0.05, { dur: 0.4, hold: OUT, rest: 0.6 });
  hl(WD.gains, HL.green, T.conf + 0.1, T.conf + 0.5);
  ring(BOX.OC, APPLE.green, T.gain + 0.05, { hold: OUT, fill: 0.08, flash: 0.2, r: 6, rest: 0.6 });
  pen(ARW.tscore, APPLE.orange, T.fid - 0.42, { dur: 0.32, hold: OUT, rest: 0.6 });
  ring(BOX.FT, APPLE.indigo, T.fid - 0.05, { hold: OUT, fill: 0.12, flash: 0.22, rest: 0.6 });
  pen(ARW.val2, APPLE.indigo, T.fid + 0.25, { dur: 0.3, hold: OUT, rest: 0.6 });
  pen(ARW.val1, APPLE.indigo, T.fid + 0.45, { dur: 0.3, hold: OUT, rest: 0.6 });
  sfx(T.slow, 'glass_tick', { variant: 2, db_offset: -6 }); sfx(T.gain + 0.05, 'success_soft', { db_offset: -8 }); sfx(T.fid, 'glass_tick', { variant: 3, db_offset: -6 });
  REFS.push([T.right + 0.6, 'p.3 · Figure 2 (right) · one agent']);
}
