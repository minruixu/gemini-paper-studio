// METHOD · §2.1 problem (P01–P03) — DuoDiscover English section module (owner: builder-method).
// Layout: the §2.1 paragraph read on the page in a wide top band (≈33 px text), under it one glass panel with a schematic
// state space that grows term by term with the narration (instead of three symbol cards):
//   X = a lattice of program states · x0 = the initial state · an edit hops to x′ · f lifts every state to a height
//   (higher is better), failed states drop to ⊥ · one call of f costs c_f · N agents (Figure 2's own robots) climb from x0
//   under one shared wall-clock budget · the goal: the highest state, max f(x).
// Only §2.1's own objects and words; the landscape, the paths and the counts are schematic (labelled).
import { S, A, vis, el, sv, on, p, env, ease, clamp, lerp, keys, sfx } from '../../../engine/core.js';
import { marker } from '../../../engine/paper.js';
import { gcard, APPLE } from '../../../engine/glassui.js';
import { tex, figIcons } from './overview.js';

export default async function section(ctx) {
  const { scr, cam, at, st, en, SEC, B, F, flight, read } = ctx;
  const B3 = B[3];
  const until = SEC.tgt + 0.2;
  const T = {
    X: at('P01', 'X denotes'), all: at('P01', 'all program states'), file: at('P01', 'single kernel'), base: at('P01', 'entire repository'), x0: at('P01', 'x zero'),
    init: at('P01', 'initial program'), edit: at('P01', 'each edit'), other: at('P01', 'another'),
    f: at('P02', 'true objective'), map: at('P02', 'maps'), hi: at('P02', 'higher is better'), fail: at('P02', 'returning invalid'), bot: at('P02', 'invalid'),
    call: at('P02', 'evaluation cost'), cf: at('P02', 'c sub f'),
    N: at('P03', 'N agents'), share: at('P03', 'shares'), budget: at('P03', 'budget'), goal: at('P03', 'aiming'), high: at('P03', 'highest possible'),
  };

  // ------------------------------------------------------------------ camera: Figure 2 -> the §2.1 paragraph in a wide top band
  const TOP = { l: 160, t: 104, r: 1760, b: 488 };
  flight(SEC.prob - 0.3, SEC.prob + 0.85, F(B3, [56, 440, 540, 556], TOP), 5);
  cam.move(st('P02') - 0.25, st('P02') + 1.3, F(B3, [56, 452, 540, 568], TOP), ease.inOut);
  cam.move(st('P03') - 0.35, st('P03') + 0.8, F(B3, [56, 467, 540, 583], TOP), ease.inOut);
  // the section heading on the page is the chapter title: soft wash + a hairline that draws under it
  marker(B3, [[62.4, 446.4, 367.8, 464.4]], SEC.prob + 0.2, SEC.prob + 0.9, { color: 'rgba(10,132,255,.18)', until: T.X + 0.4, ease: ease.inOut, skew: false, radius: 3 });
  const hair = sv('line', { x1: 62.4, y1: 466.2, x2: 62.4, y2: 466.2, stroke: APPLE.blue, 'stroke-width': 0.9, 'stroke-linecap': 'round' }, B3.ovs);
  on(t => { if (!B3.visible) return; const u = p(t, SEC.prob + 0.3, SEC.prob + 1.1, ease.inOut); A(hair, 'x2', lerp(62.4, 367.8, u).toFixed(2)); vis(hair, u > 0 ? 1 - p(t, T.X, T.X + 0.5) : 0); });
  sfx(SEC.prob + 0.3, 'glass_tick', { variant: 2, db_offset: -6 });

  // ------------------------------------------------------------------ reading (the paper's own sentences, phrase by phrase)
  const R = { until };
  read(B3, 'Let X be the space of program states, from a single file (e.g., kernel code) to an entire codebase,', T.X - 0.1, T.x0 - 0.2, { ...R, fend: en('P01') + 0.1 });
  read(B3, 'and let 𝑥0 ∈X be the initial program state.', T.x0 - 0.1, T.edit - 0.2, { ...R, focus: false });
  read(B3, 'An edit by an agent turns one state into another', T.edit, en('P01') - 0.1, { ...R, focus: false });
  read(B3, 'The expensive true objective 𝑓: X →ℝ∪{⊥} maps a state to a scalar score, where higher is better,', st('P02') + 0.05, T.fail - 0.15, { ...R, fend: en('P02') + 0.1 });
  read(B3, 'or to ⊥(a failure value) if any correctness check fails.', T.fail, T.call - 0.25, { ...R, focus: false });
  read(B3, 'We denote the cost of one call to 𝑓by 𝑐𝑓(e.g.,', T.call, en('P02') - 0.05, { ...R, focus: false });
  read(B3, 'Within a run, 𝑁agents work under one shared wall-clock budget and evaluation resources.', st('P03') - 0.1, T.goal - 0.1, { ...R, fend: en('P03') + 0.3 });
  read(B3, 'The goal of a run is to find a state that scores as high as possible under 𝑓.', T.goal, en('P03') - 0.05, { ...R, focus: false });

  // ------------------------------------------------------------------ the state-space panel
  const PA = T.X - 0.5, PB = SEC.tgt + 0.35;                     // panel window
  const BOX = [60, 500, 1800, 446], PW = BOX[2], PH = BOX[3];
  const card = gcard(scr, BOX, PA, PB, { pad: '0', r: 38, s0: 0.94 });
  const back = el('div', '', card.body, { position: 'absolute', inset: '0', borderRadius: '38px', background: 'radial-gradient(120% 140% at 50% 0%, rgba(20,24,40,.66), rgba(6,8,14,.84))' });
  const svg = sv('svg', { width: PW, height: PH, class: 'scrsvg' }, card.body);
  const lay = el('div', '', card.body, { position: 'absolute', inset: '0' });    // HTML labels over the SVG

  // lattice X (NX × NY states), schematic heights f(x) (one main peak, one shoulder), failed states ⊥
  const NX = 12, NY = 5;
  const G = (i, j, ci, cj, si, sj) => Math.exp(-((i - ci) ** 2) / (2 * si * si) - ((j - cj) ** 2) / (2 * sj * sj));
  const Hf = (i, j) => clamp(0.07 + 0.93 * Math.max(G(i, j, 9, 3, 2.0, 1.3), 0.6 * G(i, j, 3, 3, 1.7, 1.1)) + 0.045 * Math.sin(i * 1.7 + j * 2.3), 0.04, 1);
  const BOT = new Set(['0,3', '1,4', '5,0', '5,4', '7,1', '8,4', '10,0', '11,2']);
  const X0 = [1, 1], X1 = [2, 1], PEAK = [9, 3];
  const key = (i, j) => `${i},${j}`;
  // projection: slow orbit (yaw) around the lattice, fixed pitch
  const CX = 960, CY = 292, FL = 860, D = 10.5, TH = 0.5;
  const yaw = t => lerp(-0.13, 0.06, p(t, PA, PB, ease.linear));
  const proj = (x, y, z, ps) => {
    const c = Math.cos(ps), s = Math.sin(ps);
    const X = x * c + z * s, Z = -x * s + z * c;
    const yc = y * Math.cos(TH) + Z * Math.sin(TH), zc = -y * Math.sin(TH) + Z * Math.cos(TH) + D;
    return [CX + FL * X / zc, CY - FL * yc / zc, zc];
  };
  const W3 = (i, j) => [(i - (NX - 1) / 2) * 1.12, (j - (NY - 1) / 2) * 1.12];
  const HSC = 2.05;                                                  // world height of f = 1
  const pts = [];
  for (let j = NY - 1; j >= 0; j--) for (let i = 0; i < NX; i++) pts.push({ i, j, h: Hf(i, j), bot: BOT.has(key(i, j)) });
  const gFloor = sv('g', {}, svg), gPins = sv('g', {}, svg), gTop = sv('g', {}, svg);
  // floor grid lines (faint) for depth
  const grid = [];
  for (let j = 0; j < NY; j++) grid.push({ a: [0, j], b: [NX - 1, j], el: sv('line', { stroke: 'rgba(160,190,255,.16)', 'stroke-width': 1 }, gFloor) });
  for (let i = 0; i < NX; i++) grid.push({ a: [i, 0], b: [i, NY - 1], el: sv('line', { stroke: 'rgba(160,190,255,.10)', 'stroke-width': 1 }, gFloor) });
  const hcol = h => { const u = clamp(h); return `rgb(${Math.round(lerp(70, 255, u))},${Math.round(lerp(96, 190, u ** 1.4))},${Math.round(lerp(150, 60, u))})`; };
  for (const q of pts) {
    q.dot = sv('circle', { r: 3, fill: 'rgba(205,220,255,.78)' }, gFloor);
    q.pin = sv('line', { 'stroke-linecap': 'round', stroke: hcol(q.h) }, gPins);
    q.cap = sv('circle', { fill: hcol(q.h) }, gPins);
    if (q.bot) { q.bx = sv('text', { 'text-anchor': 'middle', fill: APPLE.red, style: 'font: 700 22px GSerif' }, gPins); q.bx.textContent = '⊥'; }
  }
  const at0 = q => Math.hypot(q.i - X0[0], (q.j - X0[1]) * 1.6);   // reveal order: a wave from x0
  const tFail = q => T.fail + 0.18 + 0.1 * ((q.i * 7 + q.j * 3) % 9);
  // per-state height at time t: pins rise in a wave on "maps a state to a score"; failed states drop to ⊥
  const hAt = (q, t) => {
    const up = p(t, T.map - 0.3 + q.i * 0.055, T.map + 0.35 + q.i * 0.055, ease.outQuart);
    return q.h * up * (q.bot ? 1 - p(t, tFail(q), tFail(q) + 0.35, ease.inOut) : 1);
  };
  const where = (i, j, t, lift = 0) => { const [x, z] = W3(i, j); const q = pts.find(r => r.i === i && r.j === j); return proj(x, (hAt(q, t) * HSC) + lift, z, yaw(t)); };

  // x0, the edit arc to x′, the c_f probe, the peak
  const ring0 = sv('circle', { r: 11, fill: 'none', stroke: '#fff', 'stroke-width': 2.2 }, gTop);
  const arc = sv('path', { fill: 'none', stroke: '#9fd0ff', 'stroke-width': 3, 'stroke-linecap': 'round' }, gTop);
  const arcHead = sv('circle', { r: 5, fill: '#cfe7ff' }, gTop);
  const ring1 = sv('circle', { r: 9, fill: 'none', stroke: '#9fd0ff', 'stroke-width': 2 }, gTop);
  const probe = sv('circle', { r: 20, fill: 'none', stroke: APPLE.orange, 'stroke-width': 3.2, 'stroke-linecap': 'round', transform: '' }, gTop);
  const probeBg = sv('circle', { r: 20, fill: 'rgba(255,159,10,.10)', stroke: 'rgba(255,159,10,.35)', 'stroke-width': 1.5 }, gTop);
  gTop.insertBefore(probeBg, probe);
  const peakGlow = sv('circle', { r: 17, fill: APPLE.yellow, opacity: 0 }, gTop);
  peakGlow.style.mixBlendMode = 'screen';
  const PL = 2 * Math.PI * 20;
  A(probe, 'stroke-dasharray', `${PL.toFixed(1)} ${PL.toFixed(1)}`);

  // N agents = Figure 2's own robots, climbing from x0 (schematic paths, never through ⊥, ending short of the peak)
  const icons = await figIcons(B3);
  const ROB = await Promise.all([[160.8, 112.9, 185.1, 137.2], [273.9, 113.2, 298.4, 137.7], [186.4, 208.6, 211.9, 234.1], [251.5, 209.0, 277.0, 234.4]].map(b => icons.get(b)));
  const PATHS = [
    [[1, 1], [2, 1], [3, 2], [4, 2], [5, 2], [6, 2], [7, 3]],
    [[1, 1], [1, 2], [2, 3], [3, 3], [4, 3], [5, 3], [6, 3]],
    [[1, 1], [2, 0], [3, 0], [3, 1], [4, 1], [5, 1], [6, 1]],
    [[1, 1], [0, 2], [1, 3], [2, 4], [3, 4], [4, 4], [6, 4]],
  ];
  const TCOL = ['#a8e0b8', '#f3b98e', '#f5d76e', '#f4a9cb'];          // the robots' own body colours (Figure 2: A, C, D, E)
  const STEP = 0.52, S0 = T.N + 0.55;
  const agents = PATHS.map((path, k) => {
    const glow = sv('polyline', { fill: 'none', stroke: TCOL[k], 'stroke-width': 7, opacity: 0.18, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, gTop);
    const trail = sv('polyline', { fill: 'none', stroke: TCOL[k], 'stroke-width': 2.6, opacity: 0.9, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, gTop);
    const img = sv('image', { href: ROB[k], width: 52, height: 52 }, gTop);
    return { path, trail, glow, img, t0: S0 + k * 0.13 };
  });

  // budget bar (one shared wall-clock budget, depleting) and the labels
  const bud = el('div', '', lay, { position: 'absolute', left: '40px', top: '198px', width: '300px', height: '12px', borderRadius: '6px', background: 'rgba(255,255,255,.12)', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.18)' });
  const budFill = el('div', '', bud, { position: 'absolute', left: '0', top: '0', bottom: '0', width: '100%', borderRadius: '6px', background: 'linear-gradient(90deg, #9fc2ff, #e8f0ff)', boxShadow: '0 0 14px rgba(159,194,255,.7)' });
  const lab = (html, css = {}) => { const d = el('div', '', lay, { position: 'absolute', left: '0', top: '0', whiteSpace: 'nowrap', color: '#fff', font: '600 24px/1.2 GSans', ...css }); d.innerHTML = html; return d; };
  const kx = s => `<span class="kx" style="font-size:1.25em">${tex(s)}</span>`;
  const L = {
    X: lab(`${kx('\\mathcal{X}')}<span style="margin-left:12px">program states</span>`, { font: '650 28px/1.2 GSans' }),
    span: lab('<span class="gchip" style="font-size:22px">single file (e.g. kernel code)</span><span style="margin:0 10px;opacity:.6">→</span><span class="gchip" style="font-size:22px">entire codebase</span>'),
    x0: lab(`${kx('x_0')}<span style="margin-left:8px;font-size:22px;opacity:.88">initial program state</span>`),
    x1: lab(`${kx("x'")}`),
    ed: lab('<span style="font:700 24px GSans;color:#cfe7ff">edit</span>'),
    f: lab(`${kx('f:\\mathcal{X}\\to\\mathbb{R}\\cup\\{\\bot\\}')}`, { font: '600 26px/1.2 GSans' }),
    fsub: lab('<span style="color:#ffd08a">true objective</span> · higher is better ↑', { font: '600 22px/1.2 GSans', color: 'rgba(255,255,255,.88)' }),
    bot: lab(`<span style="color:${APPLE.red};font:700 30px GSerif">⊥</span><span style="margin-left:8px">failure value</span><span style="opacity:.78;margin-left:8px;font-size:22px">a correctness check fails</span>`, { font: '600 22px/1.2 GSans' }),
    cf: lab(`${kx('c_f')}<span style="margin-left:8px">cost of one call to</span><span style="margin-left:6px">${tex('f')}</span>`, { font: '600 22px/1.2 GSans', color: '#ffd08a' }),
    cfn: lab('minutes to hours in the paper’s runs (Table 8)', { font: '500 19px/1.2 GSans', color: 'rgba(255,255,255,.72)' }),
    N: lab(`${kx('N')}<span style="margin-left:8px">agents</span>`, { font: '650 26px/1.2 GSans' }),
    bud: lab('one shared wall-clock budget', { font: '600 22px/1.2 GSans', color: 'rgba(220,232,255,.9)' }),
    max: lab(`<span style="font-size:1.5em">${tex('\\max_{x}\\, f(x)')}</span>`, { font: '650 28px/1.2 GSans', color: APPLE.yellow, textShadow: '0 0 18px rgba(255,214,10,.65)' }),
    goal: lab('a state that scores as high as possible', { font: '600 22px/1.2 GSans', color: 'rgba(255,240,200,.9)' }),
    sch: lab('schematic · §2.1', { font: '600 18px/1 GSans', color: 'rgba(255,255,255,.72)' }),
  };
  // labels that sit inside the landscape get a dark backing so they read over the pins
  for (const k of ['x0', 'x1', 'ed', 'cf', 'cfn', 'max', 'goal']) Object.assign(L[k].style, { background: 'rgba(8,10,18,.72)', padding: '5px 12px 6px', borderRadius: '12px', boxShadow: '0 6px 18px rgba(0,0,0,.35)' });
  const place = (d, x, y, o = 1, ax = 0, ay = 0) => { vis(d, o); if (o > 0) S(d, 'transform', `translate(${(x).toFixed(1)}px,${(y).toFixed(1)}px) translate(${-ax * 100}%,${-ay * 100}%)`); };

  on(t => {
    if (t < PA - 0.05 || t > PB + 0.05) return;
    const ps = yaw(t);
    // grid + states
    const gridO = p(t, T.X - 0.2, T.X + 0.8);
    for (const g of grid) {
      const [x1, z1] = W3(...g.a), [x2, z2] = W3(...g.b);
      const a = proj(x1, 0, z1, ps), b = proj(x2, 0, z2, ps);
      A(g.el, 'x1', a[0].toFixed(1)); A(g.el, 'y1', a[1].toFixed(1)); A(g.el, 'x2', b[0].toFixed(1)); A(g.el, 'y2', b[1].toFixed(1)); vis(g.el, gridO);
    }
    for (const q of pts) {
      const [x, z] = W3(q.i, q.j);
      const f0 = proj(x, 0, z, ps), sc = 9.2 / f0[2];
      const show = p(t, T.X - 0.1 + at0(q) * 0.06, T.X + 0.25 + at0(q) * 0.06, ease.out);
      vis(q.dot, show);
      A(q.dot, 'cx', f0[0].toFixed(1)); A(q.dot, 'cy', f0[1].toFixed(1)); A(q.dot, 'r', (4.2 * sc * (0.6 + 0.4 * show)).toFixed(2));
      const h = hAt(q, t), top = proj(x, h * HSC, z, ps);
      const pinO = h > 0.004 ? 1 : 0;
      vis(q.pin, pinO); vis(q.cap, pinO);
      if (pinO) {
        const bright = 0.55 + 0.45 * p(t, T.hi, T.hi + 0.5) * q.h;
        A(q.pin, 'x1', f0[0].toFixed(1)); A(q.pin, 'y1', f0[1].toFixed(1)); A(q.pin, 'x2', top[0].toFixed(1)); A(q.pin, 'y2', top[1].toFixed(1));
        A(q.pin, 'stroke-width', (6.4 * sc).toFixed(2)); A(q.pin, 'opacity', (bright * lerp(0.45, 0.92, q.h)).toFixed(3));
        A(q.cap, 'cx', top[0].toFixed(1)); A(q.cap, 'cy', top[1].toFixed(1)); A(q.cap, 'r', (5.6 * sc).toFixed(2)); A(q.cap, 'opacity', (bright * lerp(0.6, 1, q.h)).toFixed(3));
      }
      if (q.bot) { const u = p(t, tFail(q) + 0.15, tFail(q) + 0.45); vis(q.bx, u); if (u > 0) { A(q.bx, 'x', f0[0].toFixed(1)); A(q.bx, 'y', (f0[1] - 6 * sc).toFixed(1)); } }
    }
    // x0 and the edit
    const p0 = where(...X0, t), p1 = where(...X1, t);
    const r0 = p(t, T.x0 - 0.05, T.x0 + 0.4, ease.out);
    vis(ring0, r0 * (1 - 0.6 * p(t, T.N + 0.4, T.N + 0.9))); A(ring0, 'cx', p0[0].toFixed(1)); A(ring0, 'cy', p0[1].toFixed(1)); A(ring0, 'r', lerp(22, 11, r0).toFixed(1));
    const ea = p(t, T.edit + 0.05, T.edit + 0.75, ease.inOut);
    const mx = (p0[0] + p1[0]) / 2, my = Math.min(p0[1], p1[1]) - 46;
    vis(arc, ea > 0 ? 1 - 0.55 * p(t, T.f, T.f + 0.6) : 0);
    if (ea > 0) {
      const N_ = 24, pt = [];
      for (let k = 0; k <= N_ * ea; k++) { const u = k / N_; pt.push(`${((1 - u) ** 2 * p0[0] + 2 * u * (1 - u) * mx + u * u * p1[0]).toFixed(1)},${((1 - u) ** 2 * p0[1] + 2 * u * (1 - u) * my + u * u * p1[1]).toFixed(1)}`); }
      A(arc, 'd', 'M' + pt.join(' L'));
      const u = ea; A(arcHead, 'cx', ((1 - u) ** 2 * p0[0] + 2 * u * (1 - u) * mx + u * u * p1[0]).toFixed(1)); A(arcHead, 'cy', ((1 - u) ** 2 * p0[1] + 2 * u * (1 - u) * my + u * u * p1[1]).toFixed(1));
    }
    vis(arcHead, ea > 0 && ea < 1 ? 1 : 0);
    const r1 = p(t, T.edit + 0.7, T.edit + 1.0, ease.out);
    vis(ring1, r1 * (1 - p(t, T.N + 0.4, T.N + 0.9))); A(ring1, 'cx', p1[0].toFixed(1)); A(ring1, 'cy', p1[1].toFixed(1));
    // one call of f at x′ costs c_f: an orange evaluation ring fills like a clock
    const pr = env(t, T.call - 0.1, T.N + 0.6, 0.25, 0.4), fillU = p(t, T.call, T.cf + 0.2, ease.inOut);
    vis(probe, pr); vis(probeBg, pr);
    if (pr > 0) {
      const top1 = where(...X1, t, 0);
      for (const c of [probe, probeBg]) { A(c, 'cx', top1[0].toFixed(1)); A(c, 'cy', top1[1].toFixed(1)); }
      A(probe, 'stroke-dashoffset', (PL * (1 - fillU)).toFixed(1));
      A(probe, 'transform', `rotate(-90 ${top1[0].toFixed(1)} ${top1[1].toFixed(1)})`);
    }
    // the peak: the goal of a run
    const pk = where(...PEAK, t), gl = p(t, T.goal + 0.1, T.high + 0.2);
    A(peakGlow, 'cx', pk[0].toFixed(1)); A(peakGlow, 'cy', pk[1].toFixed(1)); A(peakGlow, 'opacity', (0.55 * gl * (0.85 + 0.15 * Math.sin(6 * t))).toFixed(3));
    // agents
    for (const a of agents) {
      const k = Math.max(0, (t - a.t0) / STEP), n = a.path.length - 1, s = Math.min(n, Math.floor(k)), u = Math.min(1, k - s);
      const pop = p(t, T.N - 0.05, T.N + 0.35, ease.out) * (1 - p(t, PB - 0.4, PB));
      vis(a.img, pop); vis(a.trail, pop); vis(a.glow, pop);
      if (pop <= 0) continue;
      const A0 = a.path[s], A1 = a.path[Math.min(n, s + 1)];
      const ue = ease.inOut(s >= n ? 1 : u);
      const q0 = where(...A0, t, 0.12), q1 = where(...A1, t, 0.12);
      const hx = lerp(q0[0], q1[0], ue), hy = lerp(q0[1], q1[1], ue) - 18 * Math.sin(Math.PI * ue);
      const sc = 9.2 / lerp(q0[2], q1[2], ue), sz = 62 * sc;
      A(a.img, 'x', (hx - sz / 2).toFixed(1)); A(a.img, 'y', (hy - sz * 0.92).toFixed(1)); A(a.img, 'width', sz.toFixed(1)); A(a.img, 'height', sz.toFixed(1));
      const tr = [];
      for (let m = 0; m <= s; m++) { const q = where(...a.path[m], t, 0.12); tr.push(`${q[0].toFixed(1)},${q[1].toFixed(1)}`); }
      tr.push(`${hx.toFixed(1)},${(hy + 18 * Math.sin(Math.PI * ue)).toFixed(1)}`);
      A(a.trail, 'points', tr.join(' ')); A(a.glow, 'points', tr.join(' '));
    }
    // budget
    const bo = env(t, T.share - 0.1, PB, 0.35, 0.35);
    vis(bud, bo); S(budFill, 'width', `${(100 * (1 - 0.82 * p(t, T.share, PB, ease.linear))).toFixed(2)}%`);
    // labels (positions follow the lattice)
    const corner = proj(...(() => { const [x, z] = W3(0, NY - 1); return [x - 0.4, 0, z + 0.2]; })(), ps);
    place(L.X, 36, 44, p(t, T.X - 0.05, T.X + 0.35));
    place(L.span, 36, 98, p(t, T.file, T.file + 0.35) * (1 - p(t, T.f - 0.2, T.f + 0.2)));
    place(L.x0, p0[0] - 30, p0[1] + 22, r0 * (1 - p(t, T.f - 0.3, T.f + 0.1)), 0.5, 0);
    place(L.x1, p1[0] + 16, p1[1] - 52, r1 * (1 - p(t, T.N + 0.4, T.N + 0.8)));
    place(L.ed, mx, my - 6, p(t, T.edit + 0.3, T.edit + 0.6) * (1 - p(t, T.f - 0.2, T.f + 0.2)), 0.5, 1);
    place(L.f, PW - 40, 40, p(t, T.f, T.f + 0.4), 1, 0);
    place(L.fsub, PW - 40, 92, p(t, T.hi - 0.05, T.hi + 0.35), 1, 0);
    place(L.bot, 36, 98, p(t, T.bot - 0.1, T.bot + 0.3) * (1 - p(t, T.N - 0.3, T.N + 0.1)));
    place(L.cf, p1[0] + 34, p1[1] - 18, p(t, T.cf - 0.15, T.cf + 0.25) * (1 - p(t, T.N + 0.3, T.N + 0.7)));
    place(L.cfn, p1[0] + 34, p1[1] + 16, p(t, T.cf + 0.1, T.cf + 0.45) * (1 - p(t, T.N + 0.3, T.N + 0.7)));
    place(L.N, 36, 98, p(t, T.N - 0.05, T.N + 0.35));
    place(L.bud, 38, 156, bo);
    place(L.max, pk[0] - 30, pk[1] - 6, gl, 1, 0.5);
    place(L.goal, pk[0] - 30, pk[1] + 34, p(t, T.high - 0.1, T.high + 0.3), 1, 0.5);
    place(L.sch, PW - 28, PH - 24, p(t, PA + 0.3, PA + 0.8), 1, 1);
    void corner;
  });
  sfx(T.X, 'glass_tick', { db_offset: -6 }); sfx(T.x0, 'ui_tick', { db_offset: -8 }); sfx(T.edit + 0.1, 'ui_tick', { variant: 2, db_offset: -8 });
  sfx(T.map - 0.2, 'reveal_shimmer', { db_offset: -8 }); sfx(T.fail + 0.2, 'error_buzz_soft', { db_offset: -12 });
  sfx(T.call, 'glass_tick', { variant: 3, db_offset: -6 }); sfx(T.N, 'ui_pop_soft', { db_offset: -6 }); sfx(T.goal + 0.1, 'glass_tick', { variant: 4, db_offset: -5 });
}
