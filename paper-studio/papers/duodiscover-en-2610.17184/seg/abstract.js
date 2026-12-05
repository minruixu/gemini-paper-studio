// ABSTRACT (A01–A12) — DuoDiscover English edition section module.
// Every sentence is read on page 1 (read() on B[1]) and also gets its own main picture —
// graphics, numbers, and objects instead of cards that repeat the subtitles. The layout rotates:
//   A01 full-screen close-up of the abstract -> A02–A04 page strip on top + a dark glass sheet (gate, hours, two capsules)
//   -> A05–A06 page right / picture left (target + yardstick, tau meter) -> A07 page left / picture right (fleet + orchestrator)
//   -> A08–A12 the page lies down as a stage and the result cards stand up from their sentences into the opening's
//     computing stack (software -> systems -> GPU kernels -> chip).
// The toolkit and the paper icons are exported for seg/motivation.js and seg/contrib.js.
// Faithfulness: labels are the paper's words; numbers only from p.1 Abstract, p.2 Section 1, p.6 (SWE-fficiency 15.02x vs
// expert 6.90x; SOL-Exec 121 / 61 / 30 of 235), p.7–8 (vLLM 1.92x, SQLite 1.38x) and Table 2 (+6.31 / +3.82 / +3.52 %);
// arrangements that are ours (dots, scales, counts of tokens) carry a "schematic" tag.
import { S, A, T, vis, el, sv, on, p, env, ease, clamp, lerp, keys, spring, sfx } from '../../../engine/core.js';
import { spot } from '../../../engine/paper.js';
import { glassPanel } from '../../../engine/glass.js';
import { titleCard, enter, APPLE } from '../../../engine/glassui.js';

const f2 = v => v.toFixed(2);
export const hash = i => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
/** colour of each concept */
export const MC = { target: '#f2f4f8', yard: APPLE.teal, truth: APPLE.orange, orch: APPLE.purple, fid: APPLE.indigo, ok: APPLE.green, bad: APPLE.red };
export const FONT = { kick: '700 22px/1 GMono', lab: '650 24px/1.2 GSans', cap: '600 26px/1.3 GSans', sch: '600 18px/1 GMono' };

/** Figure 2 icons (original pixels: PNG alpha + JPEG colour pairs inside the p.3 vector page) */
const ICON = { agentA: 9, code: 13, agentC: 19, agentB: 23, agentD: 29, xmark: 33, agentE: 39, codebase: 43, trueEval: 47, human: 51, orch: 55, target: 76, fidelity: 84, gauge: 88 };
let icN = 0;

/** shared screen-layer toolkit for the front modules (abstract, motivation, contributions) */
export function frontKit(ctx) {
  const { scr, B } = ctx;
  const box = (parent, [x, y, w, h], style = {}) => el('div', '', parent, { position: 'absolute', left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px', ...style });
  const txt = (parent, html, [x, y], font, color = '#fff', style = {}) => {
    const d = el('div', '', parent, { position: 'absolute', left: x + 'px', top: y + 'px', font, color, whiteSpace: 'nowrap', ...style });
    d.innerHTML = html; return d;
  };
  const kick = (parent, s, [x, y], col, style = {}) => txt(parent, s, [x, y], FONT.kick, col, { letterSpacing: '0.16em', ...style });
  /** entrance / exit envelope (opacity, rise, de-blur); base = static transform prefix. Not for glass (use tile). */
  const rv = (node, a, b, o = {}) => {
    const fi = o.fi ?? 0.5, fo = o.fo ?? 0.45, dy = o.dy ?? 16, dx = o.dx ?? 0, s0 = o.s0 ?? 0.97, bl = o.blur ?? 8, base = o.base ? o.base + ' ' : '';
    on(t => {
      const u = p(t, a, a + fi, ease.outQuart), x = b == null ? 0 : p(t, b - fo, b, ease.in);
      const k = Math.min(u, 1 - x) * (typeof o.op === 'function' ? o.op(t) : o.op ?? 1);
      vis(node, k); if (k <= 0) return;
      const sc = o.spring ? lerp(s0, 1, clamp(spring(t - a, o.f ?? 2.2, o.z ?? 0.7), 0, 1.15)) : lerp(s0, 1, u);
      S(node, 'transform', `${base}translate(${f2(dx * (1 - u))}px,${f2(dy * (1 - u) - 6 * x)}px) scale(${sc.toFixed(4)})`);
      const bb = (1 - u) * bl + x * 4;
      S(node, 'filter', bb > 0.15 ? `blur(${bb.toFixed(1)}px)` : 'none');
    });
    return node;
  };
  /** Liquid Glass tile (direct child of #scr so it refracts the scene). o.motion(t) -> { dx, dy, s, o, f } */
  const tile = (x, y, w, h, a, b, o = {}) => {
    const d = glassPanel(scr, [x, y, w, h], { r: o.r ?? 26, tone: o.tone || 'dark', edge: o.edge ?? 12, bezel: o.bezel ?? 22, blur: o.blurBg ?? 12, sat: 1.7 });
    d.style.transformOrigin = o.origin || '50% 50%';
    if (o.bg) d.style.background = o.bg;
    if (o.ring) d.style.boxShadow = `0 18px 44px rgba(0,0,0,.36), 0 0 0 1.5px ${o.ring}99, 0 0 30px ${o.ring}30, inset 0 1.2px .5px rgba(255,255,255,.6)`;
    on(t => {
      const e = enter(t, a, b, { s0: o.s0 ?? 0.82, fi: o.fi ?? 0.35, fo: o.fo ?? 0.35 });
      const m = o.motion ? o.motion(t) : {};
      const op = e.o * (m.o ?? 1);
      vis(d, op); if (op <= 0) return;
      S(d, 'transform', `translate(${f2(m.dx ?? 0)}px,${f2(m.dy ?? 0)}px) scale(${(e.s * (m.s ?? 1)).toFixed(4)})`);
      const fl = `${e.b > 0.2 ? `blur(${e.b.toFixed(1)}px) ` : ''}${m.f || ''}`.trim();
      S(d, 'filter', fl || 'none');
    });
    return d;
  };
  /** an <svg> laid over a screen box (viewBox in screen px of that box) */
  const svgIn = (parent, [x, y, w, h]) => sv('svg', { width: w, height: h, viewBox: `0 0 ${w} ${h}`, style: `position:absolute;left:${x}px;top:${y}px;overflow:visible` }, parent);
  /** Figure 2 icon (original pixels) as a positioned div of width w */
  const B3 = B[3];
  const img = n => B3.svg.querySelector(`image[id$="_image_${n}"]`);
  const href = e => e.getAttribute('xlink:href') || e.getAttribute('href') || e.getAttributeNS('http://www.w3.org/1999/xlink', 'href');
  const icon = (name, parent, [x, y, w], style = {}) => {
    const n = ICON[name], m = img(n), c = img(n + 1);
    const W = +m.getAttribute('width'), H = +m.getAttribute('height'), h = w * H / W;
    const d = el('div', '', parent, { position: 'absolute', left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px', ...style });
    const s = sv('svg', { width: w, height: h, viewBox: `0 0 ${W} ${H}`, style: 'display:block;overflow:visible' }, d);
    const id = `fic${icN++}`;
    const mk = sv('mask', { id, maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: W, height: H }, sv('defs', {}, s));
    sv('image', { width: W, height: H, preserveAspectRatio: 'none' }, mk).setAttribute('href', href(m));
    sv('image', { width: W, height: H, preserveAspectRatio: 'none', mask: `url(#${id})` }, s).setAttribute('href', href(c));
    return d;
  };
  /** dark frosted sheet over the page; its top edge follows kf = [[t, y], ...] (y >= 1080 hidden). returns top(t) */
  const sheet = (kf) => {
    const d = el('div', 'fsheet', scr, { position: 'absolute', left: '0px', top: '0px', width: '1920px', height: '1110px', borderRadius: '46px 46px 0 0',
      background: 'linear-gradient(180deg, rgba(22,25,36,.80) 0%, rgba(10,11,18,.90) 18%, rgba(6,7,12,.94) 100%)',
      backdropFilter: 'blur(28px) saturate(1.35)', boxShadow: 'inset 0 1.5px 0 rgba(255,255,255,.42), inset 0 0 0 1px rgba(255,255,255,.06), 0 -30px 80px rgba(0,0,0,.42)' });
    const sheen = el('div', '', d, { position: 'absolute', left: '0', right: '0', top: '0', height: '160px', borderRadius: '46px 46px 0 0',
      background: 'radial-gradient(70% 100% at 30% 0%, rgba(255,255,255,.07), transparent 70%)' });
    const top = t => keys(t, kf, ease.inOutQuint);
    on(t => { const y = top(t); vis(d, y < 1079 ? 1 : 0); if (y < 1079) S(d, 'transform', `translateY(${f2(y)}px)`); });
    return top;
  };
  /** a container that rides on the sheet (shifts with its top edge relative to y0) and is visible in [a, b] */
  const ride = (top, y0, a, b, o = {}) => {
    const d = box(scr, [0, 0, 1920, 1080], { pointerEvents: 'none' });
    on(t => {
      const k = env(t, a, b, o.fi ?? 0.4, o.fo ?? 0.45);
      vis(d, k); if (k <= 0) return;
      S(d, 'transform', `translateY(${f2(Math.max(0, top(t) - y0))}px)`);
    });
    return d;
  };
  /** FLIP a positioned node (home = [x, y, w, h], transform-origin 0 0) from a board phrase's screen rect to home */
  const flyFrom = (node, home, b, ptBox, t0, dur, tEnd, o = {}) => {
    const [hx, hy, hw, hh] = home;
    node.style.transformOrigin = '0 0';
    const anc = b.anchor(ptBox);
    on(t => {
      const out = tEnd == null ? 0 : p(t, tEnd - (o.fo ?? 0.45), tEnd, ease.in);
      const k = t < t0 ? 0 : Math.min(p(t, t0, t0 + 0.18), 1 - out);
      vis(node, k); if (k <= 0) return;
      const u = p(t, t0, t0 + dur, o.e || ease.inOutQuint);
      let tx = 0, ty = 0, sc = 1;
      if (u < 1) {
        const r = anc.getBoundingClientRect();
        const s0 = Math.max(0.05, (r.height * (o.k ?? 1.5)) / hh);
        const x0 = (r.left + r.right) / 2 - (hw * s0) / 2, y0 = (r.top + r.bottom) / 2 - (hh * s0) / 2;
        tx = lerp(x0 - hx, 0, u); ty = lerp(y0 - hy, 0, u) - Math.sin(Math.PI * u) * (o.arc ?? 40); sc = lerp(s0, 1, u);
      }
      S(node, 'transform', `translate(${f2(tx)}px,${f2(ty - 6 * out)}px) scale(${sc.toFixed(4)})`);
      S(node, 'filter', out > 0.02 ? `blur(${(out * 4).toFixed(1)}px)` : 'none');
    });
    return node;
  };
  /** numbered orb (mechanism 1 / 2 / 3) */
  const orb = (parent, n, [x, y], col, d = 46) => {
    const o = box(parent, [x, y, d, d], { borderRadius: d / 2 + 'px', textAlign: 'center', font: `800 ${Math.round(d * 0.52)}px/${d}px GNum`, color: '#0b0b10',
      background: `radial-gradient(circle at 35% 30%, #ffffff, ${col} 62%)`, boxShadow: `0 0 0 1.5px rgba(255,255,255,.55), 0 0 26px ${col}aa` });
    o.textContent = n; return o;
  };
  /** small "schematic" tag (>= 18 px, >= 0.7 opacity) */
  const schem = (parent, s, [x, y], a, b, o = {}) => rv(txt(parent, `<span style="color:${APPLE.yellow};opacity:.95">schematic</span>${s ? ' · ' + s : ''}`, [x, y], FONT.sch, 'rgba(255,255,255,.78)', { letterSpacing: '0.06em', ...o.style }), a, b, { dy: 6 });
  return { box, txt, kick, rv, tile, svgIn, icon, sheet, ride, flyFrom, orb, schem };
}

export default async function section(ctx) {
  const { scr, cam, at, st, en, B, SEC, REFS, F, read, FULL } = ctx;
  const K = frontKit(ctx);
  const { box, txt, kick, rv, tile, svgIn, icon, sheet, ride, flyFrom, orb, schem } = K;
  const B1 = B[1];
  const q = at;                                    // cue: time a spoken fragment starts

  // ==================================================================== reading: all 12 sentences on page 1
  titleCard(scr, 'Abstract', 'Sentence by Sentence', SEC.abs - 0.05, 1.15);
  sfx(SEC.abs, 'whoosh_soft');
  const ABS = [
    ['A01', 'Evaluation has been central to advances in AI, and it is equally critical to autonomous discovery.'],
    ['A02', 'Yet scaling autonomous discovery to real-world engineering challenges faces a fundamental bottleneck: the cost of evaluating progress.'],
    ['A03', 'In real settings, a single true evaluation, such as a full benchmark or serving trace, can take hours, so a search can afford only a handful of true evaluations.'],
    ['A04', 'We present DuoDiscover, a search system that jointly discovers what to optimize and how to evaluate progress efficiently, through three mechanisms.'],
    ['A05', 'First, each worker in a fleet of coding agents co-discovers an optimization target and a fast, tailored proxy evaluator, which we call a yardstick. The agent then hill-climbs the yardstick rather than the true evaluation.'],
    ['A06', 'Second, since search can exploit gaps between a yardstick and the true objective, fidelity tests continually recheck each yardstick’s ranking and invalidate any that drift.'],
    ['A07', 'Third, the fleet is bottom-up, with no central decomposition of the problem. A lightweight orchestrator spawns and terminates agents, briefs running ones, and seeds new agents with others’ confirmed work.'],
    ['A08', 'DuoDiscover enables autonomous optimization from software to chip architecture. We demonstrate DuoDiscover on two repository-level benchmarks and four GPU and TPU kernel suites covering hundreds of kernels.'],
    ['A09', 'On SWE-fficiency, it doubles the average speedup of human experts.'],
    ['A10', 'On SOL-Exec, it ranks first on 121 of 235 kernels and in the top three on 212.'],
    ['A11', 'On the heavily optimized vLLM and SQLite engines, DuoDiscover achieves 1.92× and 1.38× gains over the base code.'],
    ['A12', 'On a CPU microarchitecture optimization task with evaluations of up to 28 hours, DuoDiscover surpasses both AlphaEvolve-based ArchAgent v2 and the best human design, with 1.65× ArchAgent v2’s gain in 16.7 days versus more than 40 days, advancing the frontier of autonomous chip design.'],
  ];
  const TILT0 = st('A08') - 0.3;                    // the page lies down as a stage from here on
  const LINE = {};
  ABS.forEach(([id, ph], i) => {
    const tilt = st(id) >= TILT0;
    const zbig = ['A01', 'A02', 'A03', 'A04'].includes(id);
    LINE[id] = read(B1, ph, st(id) + 0.05, en(id) - 0.1, {
      until: SEC.mot, fend: en(id) + (tilt ? 0.2 : 0.35),
      ...(tilt ? { focus: false, follow: false } : {}), ...(zbig ? { lh: 76, lw: 300 } : {}) });
    REFS.push([st(id) - 0.08, `p.1 · Abstract · ${i + 1} / 12`]);
  });

  // ==================================================================== camera
  const TOPR = { l: 60, t: 100, r: 1860, b: 318 };
  const SIDER = { l: 900, t: 140, r: 1890, b: 940 }, SIDEL = { l: 30, t: 140, r: 1020, b: 940 };
  const P01 = F(B1, [58, 244, 538, 302], FULL);
  cam.move(SEC.abs - 0.2, st('A01') + 0.7, { ...P01, rx: 0, ry: 0 }, ease.inOutQuint);
  cam.move(st('A01') + 0.7, en('A01') + 0.1, { z: P01.z * 1.035 }, ease.linear);
  cam.move(en('A01') - 0.05, st('A02') + 0.75, F(B1, [58, 248, 538, 300], TOPR), ease.inOutQuint);
  cam.move(st('A03') - 0.2, st('A03') + 0.65, F(B1, [58, 276, 538, 314], TOPR), ease.inOutQuint);
  cam.move(st('A04') - 0.2, st('A04') + 0.65, F(B1, [58, 291, 538, 342], TOPR), ease.inOutQuint);
  const PR5 = F(B1, [58, 320, 538, 370], SIDER);
  const PL7 = F(B1, [58, 377, 538, 413], SIDEL);
  // A06 -> A07: the picture rides with the page as one wide stage (same window / easing as the camera; z equal on both sides)
  const PR6 = F(B1, [58, 348, 538, 386], SIDER), PAN = (PR6.x - PL7.x) * PL7.z;              // ~ -870 px
  const pan = t => PAN * p(t, en('A06') - 0.05, st('A07') + 1.05, ease.inOutQuint);
  cam.move(en('A04') + 0.05, st('A05') + 1.0, PR5, ease.inOutQuint);
  cam.move(en('A04') + 0.05, en('A04') + 0.55, { rx: 4 }, ease.inOut); cam.move(en('A04') + 0.55, st('A05') + 1.0, { rx: 0 }, ease.inOut);
  cam.move(st('A06') - 0.15, st('A06') + 0.6, PR6, ease.inOutQuint);
  cam.move(en('A06') - 0.05, st('A07') + 1.05, PL7, ease.inOutQuint);
  cam.move(en('A06') - 0.05, en('A06') + 0.5, { rx: 4 }, ease.inOut); cam.move(en('A06') + 0.5, st('A07') + 1.05, { rx: 0 }, ease.inOut);
  // the stage: page tilted back like the opening; each result sentence slides to the front
  const TP = (y, x = 905, z = 1.12) => ({ x, y, z, rx: 31, ry: -4 });
  cam.move(TILT0, st('A08') + 1.3, TP(640), ease.inOutQuint);
  cam.move(st('A08') + 1.3, en('A08'), { ...TP(660), ry: -2 }, ease.linear);
  cam.move(st('A09') - 0.2, st('A09') + 0.7, TP(700), ease.inOut);
  cam.move(st('A10') - 0.2, st('A10') + 0.7, { ...TP(712), ry: -5 }, ease.inOut);
  cam.move(st('A11') - 0.2, st('A11') + 0.7, { ...TP(726), ry: -3 }, ease.inOut);
  cam.move(st('A12') - 0.2, st('A12') + 0.8, { ...TP(752), ry: -5 }, ease.inOut);
  cam.move(st('A12') + 0.8, en('A12') - 0.4, { ...TP(770, 905, 1.08), ry: -1 }, ease.linear);
  sfx(TILT0 + 0.1, 'whoosh_soft');

  // ==================================================================== A01 · evaluation is central (full-screen close-up)
  {
    const evw = B1.box('Evaluation', 1);                                  // the abstract's first word (n = 0 is in the title)
    const ring = el('div', '', B1.ov, { position: 'absolute', borderRadius: '10px', border: `2.2px solid ${APPLE.orange}`, boxShadow: `0 0 18px ${APPLE.orange}88` });
    const [x0, y0, x1, y1] = B1.local([evw[0] - 2.5, evw[1] - 1, evw[2] + 2, evw[3] + 1]);
    Object.assign(ring.style, { left: x0 + 'px', top: y0 + 'px', width: x1 - x0 + 'px', height: y1 - y0 + 'px', transformOrigin: '50% 50%' });
    const tR = q('A01', 'central');
    on(t => { const u = env(t, tR - 0.05, en('A01') + 1.0, 0.35, 0.5); vis(ring, u); if (u > 0) S(ring, 'transform', `scale(${lerp(1.25, 1, p(t, tR - 0.05, tR + 0.45, ease.outQuart)).toFixed(3)})`); });
    const ad = B1.box('autonomous discovery.', 1);                        // n = 0 is the title's "Autonomous Discovery"
    const ul = el('div', '', B1.ov, { position: 'absolute', height: '3px', borderRadius: '2px', background: APPLE.blue, boxShadow: `0 0 10px ${APPLE.blue}`, transformOrigin: '0 50%' });
    const [u0, , u1, u3] = B1.local(ad);
    Object.assign(ul.style, { left: u0 + 'px', top: u3 - 1 + 'px', width: u1 - u0 + 'px' });
    const tU = q('A01', 'autonomous');
    on(t => { const u = env(t, tU - 0.05, en('A01') + 1.0, 0.2, 0.5); vis(ul, u); if (u > 0) S(ul, 'transform', `scaleX(${p(t, tU - 0.05, tU + 0.5, ease.out).toFixed(3)})`); });
    sfx(tR, 'glass_tick', { db_offset: -4 }); sfx(tU, 'ui_tick');
  }

  // ==================================================================== A02–A04 · page strip + glass sheet
  const SY = 330;                                  // sheet top while up
  const top1 = sheet([[st('A02') - 0.05, 1100], [st('A02') + 0.75, SY], [en('A04') + 0.75, SY], [en('A04') + 1.5, 1100]]);
  sfx(st('A02') + 0.05, 'whoosh_soft', { db_offset: -3 });

  // ---------------------------------------------------------- A02–A03 · the evaluation gate (search piles up, a handful pass)
  {
    const a = st('A02') + 0.15, b = st('A04') + 0.9;
    const L = ride(top1, SY, a, b);
    const G = svgIn(L, [0, 0, 1920, 1080]);
    const GX = 1040, GY = 676, X0 = 150;
    const defs = sv('defs', {}, G);
    defs.innerHTML = `<radialGradient id="fgGlow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${APPLE.orange}" stop-opacity=".55"/><stop offset="1" stop-color="${APPLE.orange}" stop-opacity="0"/></radialGradient>
      <linearGradient id="fgPil" x1="0" x2="1"><stop offset="0" stop-color="#ffb340"/><stop offset=".5" stop-color="${APPLE.orange}"/><stop offset="1" stop-color="#c46d00"/></linearGradient>`;
    // funnel guides
    sv('path', { d: `M${X0} ${GY - 150} C 560 ${GY - 150}, 760 ${GY - 56}, ${GX - 30} ${GY - 50} M${X0} ${GY + 150} C 560 ${GY + 150}, 760 ${GY + 56}, ${GX - 30} ${GY + 50}`, fill: 'none', stroke: 'rgba(255,255,255,.10)', 'stroke-width': 1.5, 'stroke-dasharray': '3 7' }, G);
    // gate glow + ring timer
    const glow = sv('circle', { cx: GX, cy: GY, r: 190, fill: 'url(#fgGlow)' }, G);
    sv('circle', { cx: GX, cy: GY, r: 150, fill: 'none', stroke: 'rgba(255,255,255,.10)', 'stroke-width': 3 }, G);
    const RC = 2 * Math.PI * 150;
    const arc = sv('circle', { cx: GX, cy: GY, r: 150, fill: 'none', stroke: APPLE.orange, 'stroke-width': 6, 'stroke-linecap': 'round', 'stroke-dasharray': `${RC} ${RC}`, transform: `rotate(-90 ${GX} ${GY})`, style: `filter:drop-shadow(0 0 8px ${APPLE.orange})` }, G);
    const ticks = sv('g', {}, G);
    for (let k = 0; k < 12; k++) { const an = (k / 12) * 2 * Math.PI; sv('line', { x1: GX + 162 * Math.sin(an), y1: GY - 162 * Math.cos(an), x2: GX + 172 * Math.sin(an), y2: GY - 172 * Math.cos(an), stroke: 'rgba(255,255,255,.35)', 'stroke-width': 2.5, 'stroke-linecap': 'round' }, ticks); }
    // pillars (the slit narrows on "fundamental bottleneck")
    const pT = sv('rect', { x: GX - 20, width: 40, rx: 12, fill: 'url(#fgPil)', style: `filter:drop-shadow(0 0 14px ${APPLE.orange}aa)` }, G);
    const pB = sv('rect', { x: GX - 20, width: 40, rx: 12, fill: 'url(#fgPil)', style: `filter:drop-shadow(0 0 14px ${APPLE.orange}aa)` }, G);
    const tNarrow = q('A02', 'fundamental');
    // the stream: dots pile up in front of the gate, each place refilled by a newer dot
    const N = 170, DT = 0.075, V = 560, T0 = a + 0.1, QN = 60;
    const dots = [];
    for (let i = 0; i < N; i++) {
      const j = i % QN, col = j % 10, row = Math.floor(j / 10);
      const qx = GX - 42 - col * 16 - (row % 2) * 8, qy = GY + (row - 2.5) * 16;
      const y0 = GY + (hash(i) - 0.5) * 280, s = T0 + i * DT, ta = s + (qx - X0) / V;
      dots.push({ c: sv('circle', { r: 6, fill: '#dfe7ff' }, G), qx, qy, y0, s, ta, gone: i + QN < N ? T0 + (i + QN) * DT + (qx - X0) / V - 0.25 : 1e9 });
    }
    // a handful pass: each one is evaluated inside the gate (the ring sweeps), then lands on the rail
    const P = [st('A02') + 1.45, st('A02') + 3.55, st('A03') + 0.35, st('A03') + 2.4, st('A03') + 4.45], D = 1.65, RX = 1300, RS = 66;
    const rail = sv('g', {}, G);
    sv('line', { x1: RX - 40, y1: GY, x2: RX + RS * 8 + 40, y2: GY, stroke: 'rgba(255,255,255,.16)', 'stroke-width': 2 }, rail);
    const slots = [...Array(9)].map((_, k) => sv('circle', { cx: RX + k * RS, cy: GY, r: 15, fill: 'none', stroke: 'rgba(255,255,255,.22)', 'stroke-width': 1.6, 'stroke-dasharray': '3 4' }, rail));
    const toks = P.map(() => sv('circle', { r: 11, fill: APPLE.orange, style: `filter:drop-shadow(0 0 8px ${APPLE.orange})` }, G));
    const tHand = q('A03', 'handful');
    on(t => {
      if (t < a - 0.1 || t > b + 0.1) return;
      const slit = lerp(170, 40, p(t, tNarrow - 0.1, tNarrow + 0.55, ease.inOutQuint));
      A(pT, 'y', f2(GY - slit / 2 - 116)); A(pT, 'height', 116); A(pB, 'y', f2(GY + slit / 2)); A(pB, 'height', 116);
      A(glow, 'opacity', (0.55 + 0.45 * p(t, tNarrow - 0.1, tNarrow + 0.4)).toFixed(3));
      for (const d of dots) {
        if (t < d.s || t > d.gone + 0.3) { A(d.c, 'opacity', 0); continue; }
        const x = Math.min(d.qx, X0 + V * (t - d.s)), f = clamp((x - X0) / (d.qx - X0));
        const y = lerp(d.y0, d.qy, f ** 2.4);
        A(d.c, 'cx', f2(x)); A(d.c, 'cy', f2(y));
        A(d.c, 'opacity', (Math.min(p(t, d.s, d.s + 0.2), 1 - p(t, d.gone, d.gone + 0.3)) * (t < d.ta ? 0.9 : 0.5)).toFixed(3));
      }
      let ring = 0;
      P.forEach((t0, k) => {
        const c = toks[k], tIn = t0 + 0.35, tOut = tIn + D, tLand = tOut + 0.6;
        if (t < t0) { A(c, 'opacity', 0); return; }
        let x, y = GY;
        if (t < tIn) x = lerp(GX - 60, GX, p(t, t0, tIn, ease.inOut));
        else if (t < tOut) x = GX;
        else { const u = p(t, tOut, tLand, ease.inOutQuint); x = lerp(GX, RX + k * RS, u); y = GY - Math.sin(Math.PI * u) * 46; }
        A(c, 'cx', f2(x)); A(c, 'cy', f2(y)); A(c, 'opacity', p(t, t0, t0 + 0.2).toFixed(3));
        A(c, 'r', t >= tLand && t > tHand - 0.1 && t < tHand + 1.2 ? f2(11 + 4 * Math.sin(Math.PI * p(t, tHand - 0.1 + k * 0.08, tHand + 0.5 + k * 0.08))) : 11);
        if (t >= tIn && t <= tOut + 0.25) ring = Math.max(ring, p(t, tIn, tOut, ease.linear) * (1 - p(t, tOut, tOut + 0.25)));
      });
      A(arc, 'stroke-dashoffset', f2(RC * (1 - ring))); A(arc, 'opacity', ring > 0.001 ? 1 : 0);
      slots.forEach((s, k) => A(s, 'opacity', (0.5 + 0.5 * p(t, tHand - 0.2, tHand + 0.4)).toFixed(3)));
    });
    // labels (the paper's words)
    rv(kick(L, 'SEARCH', [X0, 430], 'rgba(255,255,255,.72)'), a + 0.2, b);
    const ti = icon('trueEval', L, [GX - 34, 346, 68]); rv(ti, a + 0.35, b);
    rv(kick(L, 'TRUE EVALUATION', [GX, 426], APPLE.orange, { transform: 'translateX(-50%)' }), a + 0.35, b, { base: 'translateX(-50%)' });
    const cap1 = txt(L, `<span style="color:${APPLE.orange}">a fundamental bottleneck:</span> the cost of evaluating progress`, [GX, 876], '650 30px/1.2 GSans', '#fff', { transform: 'translateX(-50%)' });
    rv(cap1, tNarrow + 0.1, st('A03') + 1.1, { base: 'translateX(-50%)' });
    const tg1 = txt(L, 'full benchmark', [GX + 132, 506], FONT.lab, '#fff', { padding: '9px 18px', borderRadius: '22px', background: 'rgba(255,159,10,.14)', boxShadow: `inset 0 0 0 1.5px ${APPLE.orange}aa` });
    const tg2 = txt(L, 'serving trace', [GX + 132, 562], FONT.lab, '#fff', { padding: '9px 18px', borderRadius: '22px', background: 'rgba(255,159,10,.14)', boxShadow: `inset 0 0 0 1.5px ${APPLE.orange}aa` });
    rv(tg1, q('A03', 'benchmark') - 0.1, b, { dx: -20 }); rv(tg2, q('A03', 'serving') - 0.1, b, { dx: -20 });
    const hrsSub = txt(L, 'one true evaluation can take', [GX - 30, 902], '650 26px/1 GSans', 'rgba(255,255,255,.85)', { transform: 'translateX(-100%)' });
    const hrs = txt(L, 'hours', [GX - 14, 864], '800 76px/1 GNum', APPLE.orange, { textShadow: `0 0 26px ${APPLE.orange}88` });
    rv(hrsSub, q('A03', 'take') - 0.05, b, { base: 'translateX(-100%)' });
    rv(hrs, q('A03', 'hours') - 0.05, b, { spring: true, s0: 0.7, dy: 10 });
    rv(kick(L, 'A SEARCH CAN AFFORD', [RX - 20, 722], 'rgba(255,255,255,.72)'), q('A03', 'leaving') - 0.05, b);
    rv(txt(L, 'only a handful of true evaluations', [RX - 20, 756], '700 30px/1.2 GSans', '#fff'), tHand - 0.1, b);
    schem(L, 'counts not to scale', [1520, 902], a + 0.6, b);
    P.forEach((t0, k) => { sfx(t0 + 0.3, 'glass_tick', { db_offset: -6 }); sfx(t0 + 0.35 + D + 0.55, 'ui_tick', { db_offset: -4 }); });
    sfx(tNarrow, 'lock_in', { variant: 1, db_offset: -6 });
    sfx(q('A03', 'hours'), 'ui_pop_soft');
  }

  // ---------------------------------------------------------- A04 · two things discovered jointly, three mechanisms
  {
    const a = st('A04') + 0.3, b = en('A04') + 1.2;
    const L = ride(top1, SY, a - 0.3, b + 0.2, { fi: 0.2 });
    const hw = q('A04', 'optimize'), hh = q('A04', 'evaluate'), hj = q('A04', 'jointly'), h3 = q('A04', 'three');
    rv(kick(L, 'DUODISCOVER · JOINTLY DISCOVERS', [960, 398], 'rgba(255,255,255,.72)', { transform: 'translateX(-50%)' }), hj - 0.1, b, { base: 'translateX(-50%)' });
    const cw = [300, 470, 520, 108], ch = [1000, 470, 640, 108];
    const flexIn = 'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;gap:16px';
    const capW = box(L, cw, { borderRadius: '54px', font: '750 40px/1 GSans', color: '#0b0b10',
      background: 'linear-gradient(180deg, rgba(255,255,255,.97), rgba(226,232,242,.92))', boxShadow: '0 18px 50px rgba(0,0,0,.45), inset 0 1.5px 0 #fff' });
    capW.innerHTML = `<div style="${flexIn}"><span style="font:700 30px/1 GMono;opacity:.55">&lt;/&gt;</span>what to optimize</div>`;
    const capH = box(L, ch, { borderRadius: '54px', font: '750 38px/1 GSans', color: '#fff',
      background: 'linear-gradient(180deg, rgba(48,209,220,.24), rgba(48,209,220,.10))', boxShadow: `0 18px 50px rgba(0,0,0,.45), inset 0 0 0 2px ${APPLE.teal}, 0 0 36px ${APPLE.teal}44` });
    capH.innerHTML = `<div style="${flexIn}">how to evaluate progress efficiently</div>`;
    flyFrom(capW, cw, B1, B1.box('what to optimize'), hw - 0.05, 0.8, b, { arc: 70 });
    flyFrom(capH, ch, B1, B1.box('how to evaluate progress efficiently,'), hh - 0.05, 0.8, b, { arc: 70 });
    // the joint: a bracket under both
    const J = svgIn(L, [0, 0, 1920, 1080]);
    const jp = sv('path', { d: 'M560 600 V640 Q560 664 584 664 H1296 Q1320 664 1320 640 V600', fill: 'none', stroke: 'rgba(255,255,255,.55)', 'stroke-width': 2.5, 'stroke-linecap': 'round' }, J);
    const jl = 1600;
    A(jp, 'stroke-dasharray', jl);
    const tJ = hh + 0.9;
    on(t => { if (t < a - 0.3 || t > b + 0.3) return; A(jp, 'stroke-dashoffset', f2(jl * (1 - p(t, tJ, tJ + 0.6, ease.out)))); A(jp, 'opacity', (1 - p(t, b - 0.45, b)).toFixed(3)); });
    // three mechanisms
    const M = [['1', 'target + yardstick', MC.yard], ['2', 'fidelity tests', MC.fid], ['3', 'fleet + orchestrator', MC.orch]];
    M.forEach(([n, s, col], i) => {
      const x = 660 + i * 300;
      const o = orb(L, n, [x - 32, 712], col, 64);
      rv(o, h3 + i * 0.14, b, { spring: true, s0: 0.5, dy: 24 });
      rv(txt(L, s, [x, 794], FONT.lab, 'rgba(255,255,255,.88)', { transform: 'translateX(-50%)' }), h3 + 0.1 + i * 0.14, b, { base: 'translateX(-50%)' });
      sfx(h3 + i * 0.14, 'glass_tick', { db_offset: -5 });
    });
    sfx(hw, 'ui_pop_soft'); sfx(hh, 'ui_pop_soft'); sfx(tJ, 'ui_tick');
  }

  // ==================================================================== A05–A06 · page right, picture left
  const tA5 = st('A05'), tA6 = st('A06');
  // ---------------------------------------------------------- A05 · target + yardstick (climb the yardstick, not the true evaluation)
  const RUL = { x: 592, y: 420, w: 62, len: 330 };
  const rulerLayer = box(scr, [0, 0, 1920, 1080], { pointerEvents: 'none' });
  on(t => S(rulerLayer, 'transform', `translateX(${f2(pan(t))}px)`));
  {
    const a = tA5 + 0.25, b = en('A05') + 1.15;
    const L = box(scr, [0, 0, 1920, 1080], { pointerEvents: 'none' });
    on(t => vis(L, env(t, a - 0.2, b, 0.3, 0.45)));
    const k1 = q('A05', 'First');
    const o1 = orb(L, '1', [84, 148], MC.yard); rv(o1, k1, en('A06') + 1.2, { spring: true, s0: 0.5 });
    rv(kick(L, 'TARGET + YARDSTICK', [146, 162], MC.yard), k1 + 0.1, b);
    // the agent (Figure 2's robot) and its own copy of the code
    const tAg = q('A05', 'coding');
    const ag = tile(84, 226, 132, 132, tAg - 0.1, b, { ring: 'rgba(255,255,255,.5)' });
    icon('agentA', ag, [18, 14, 96]);
    rv(txt(L, 'coding agent', [234, 262], FONT.lab, '#fff'), tAg, b);
    rv(txt(L, 'a worker in a fleet', [234, 296], '600 22px/1.2 GSans', 'rgba(255,255,255,.62)'), tAg + 0.15, b);
    const tT = q('A05', 'target');
    const code = tile(84, 400, 470, 350, tAg + 0.25, b, { r: 22 });
    const CS = svgIn(code, [0, 0, 470, 350]);
    const LINES = [[0, 220], [1, 300], [1, 180], [2, 260], [2, 330], [2, 210], [1, 280], [1, 160], [0, 240], [1, 300], [1, 120]];
    const REG = [3, 6];
    const hlBand = sv('rect', { x: 14, y: 30 + REG[0] * 27 - 8, width: 442, height: (REG[1] - REG[0] + 1) * 27 + 2, rx: 10, fill: 'rgba(255,255,255,.12)', stroke: 'rgba(255,255,255,.7)', 'stroke-width': 1.6 }, CS);
    const bars = LINES.map(([ind, w], i) => sv('rect', { x: 50 + ind * 28, y: 30 + i * 27, width: w, height: 10, rx: 5, fill: i >= REG[0] && i <= REG[1] ? 'rgba(255,255,255,.62)' : ['rgba(255,255,255,.22)', 'rgba(100,170,255,.34)', 'rgba(48,209,220,.30)'][i % 3] }, CS));
    const tgPill = txt(code, 'target', [356, 64], '750 26px/1 GSans', '#0b0b10', { padding: '9px 18px', borderRadius: '22px', background: 'rgba(255,255,255,.95)', boxShadow: '0 8px 24px rgba(0,0,0,.4)' });
    rv(tgPill, tT, b, { dx: 16, spring: true });
    on(t => { const u = p(t, tT - 0.05, tT + 0.4); A(hlBand, 'opacity', u.toFixed(3)); bars.forEach((r, i) => { if (i >= REG[0] && i <= REG[1]) A(r, 'opacity', (0.45 + 0.55 * u).toFixed(3)); }); });
    sfx(tT, 'glass_tick');
    // true evaluation: stays idle while the agent climbs the yardstick
    const tNot = q('A05', 'instead');
    const te = tile(624, 210, 116, 116, tAg + 0.4, b, { ring: APPLE.orange, motion: t => ({ o: lerp(1, 0.38, p(t, tNot - 0.1, tNot + 0.5)), f: p(t, tNot - 0.1, tNot + 0.5) > 0.02 ? `grayscale(${p(t, tNot - 0.1, tNot + 0.5).toFixed(2)})` : '' }) });
    icon('trueEval', te, [20, 18, 76]);
    rv(txt(L, 'true evaluation', [682, 336], '650 22px/1.2 GSans', APPLE.orange, { transform: 'translateX(-50%)' }), tAg + 0.5, b, { base: 'translateX(-50%)', op: t => lerp(1, 0.5, p(t, tNot - 0.1, tNot + 0.5)) });
    // dashed tie: the yardstick's window is tailored to the target region
    const TIE = svgIn(L, [0, 0, 1920, 1080]);
    const tie = sv('path', { d: `M554 ${400 + 30 + REG[0] * 27 - 8} H${RUL.x} M554 ${400 + 30 + (REG[1] + 1) * 27 - 6} H${RUL.x}`, stroke: MC.yard, 'stroke-width': 2, 'stroke-dasharray': '5 6', fill: 'none' }, TIE);
    const tTail = q('A05', 'tailored');
    on(t => A(tie, 'opacity', (p(t, tTail, tTail + 0.4) * (1 - p(t, tA6 - 0.1, tA6 + 0.3))).toFixed(3)));
    rv(txt(L, 'fast, tailored proxy evaluator', [84, 772], FONT.cap, 'rgba(255,255,255,.86)'), q('A05', 'proxy') - 0.1, en('A05') + 1.0);
    schem(L, 'code drawn as bars', [84, 880], tAg + 0.3, b);
    sfx(tAg, 'ui_pop_soft', { db_offset: -3 });
  }
  // ---------------------------------------------------------- the yardstick ruler (A05 -> A06: it becomes the left scale)
  const ruler = (() => {
    const tIn = q('A05', 'fast') - 0.1, tY = q('A05', 'yardstick'), tClimb = q('A05', 'climbing') - 0.25, tA6m = tA6 + 0.15, tInv = q('A06', 'invalidates'), tOut = en('A06') + 1.15;
    const R = box(rulerLayer, [0, 0, RUL.w, RUL.len], { transformOrigin: '0 0' });
    const RS = svgIn(R, [0, 0, RUL.w, RUL.len]);
    const body = sv('rect', { x: 0, y: 0, width: RUL.w, height: RUL.len, rx: 14, fill: 'rgba(48,209,220,.16)', stroke: MC.yard, 'stroke-width': 2 }, RS);
    const shine = sv('rect', { x: 5, y: 6, width: 6, height: RUL.len - 12, rx: 3, fill: 'rgba(255,255,255,.28)' }, RS);
    const tk = [];
    for (let i = 1; i < 22; i++) { const y = RUL.len - i * (RUL.len / 22); tk.push(sv('line', { x1: RUL.w, y1: y, x2: RUL.w - (i % 5 === 0 ? 26 : 13), y2: y, stroke: MC.yard, 'stroke-width': i % 5 === 0 ? 2.4 : 1.6, 'stroke-linecap': 'round' }, RS)); }
    // the tailored window (= the target region) and the climbing marker
    const win = sv('rect', { x: -6, y: 30 + 3 * 27 - 8 - 20, width: RUL.w + 12, height: 4 * 27 + 2, rx: 10, fill: 'rgba(48,209,220,.22)', stroke: MC.yard, 'stroke-width': 1.5 }, RS);
    const mk = sv('path', { d: 'M-22 -10 L-4 0 L-22 10 Z', fill: '#ffffff', style: `filter:drop-shadow(0 0 8px ${MC.yard})` }, RS);
    const trail = sv('path', { d: '', fill: 'none', stroke: MC.yard, 'stroke-width': 3, 'stroke-linejoin': 'round', style: `filter:drop-shadow(0 0 6px ${MC.yard})` }, RS);
    const lab = txt(R, 'yardstick', [RUL.w / 2, RUL.len + 16], '750 28px/1 GSans', MC.yard, { transform: 'translateX(-50%)', textShadow: `0 0 18px ${MC.yard}66` });
    const climb = txt(R, 'hill-climbs ↑', [RUL.w / 2, -46], '700 24px/1 GSans', '#fff', { textShadow: `0 0 14px ${MC.yard}` });
    const seal = txt(R, 'INVALIDATED', [RUL.w / 2, RUL.len * 0.42], '800 24px/1 GMono', MC.bad, { transform: 'translateX(-50%) rotate(-12deg)', padding: '10px 14px', borderRadius: '12px', letterSpacing: '0.12em',
      background: 'rgba(40,6,8,.86)', boxShadow: `inset 0 0 0 2.5px ${MC.bad}, 0 0 30px ${MC.bad}66` });
    const STEPS = [300, 262, 238, 196, 170, 128, 104];       // marker y on the ruler (bottom -> top)
    on(t => {
      const show = Math.min(p(t, tIn, tIn + 0.45, ease.outQuart), 1 - p(t, tOut - 0.45, tOut));
      vis(R, show); if (show <= 0) return;
      // A05: stands next to the code panel; A06: moves left and grows into the yardstick scale
      const m = p(t, tA6 - 0.1, tA6m + 0.7, ease.inOutQuint);
      const x = lerp(RUL.x, 150, m), y = lerp(RUL.y, 330, m) + 40 * (1 - p(t, tIn, tIn + 0.5, ease.outQuart)), sy = lerp(1, 440 / RUL.len, m);
      S(R, 'transform', `translate(${f2(x)}px,${f2(y)}px) scale(1,${sy.toFixed(4)})`);
      S(lab, 'transform', `translateX(-50%) scale(1,${(1 / sy).toFixed(4)})`); S(climb, 'transform', `translateX(-50%) scale(1,${(1 / sy).toFixed(4)})`);
      tk.forEach((l, i) => A(l, 'opacity', p(t, tIn + 0.1 + i * 0.025, tIn + 0.3 + i * 0.025).toFixed(3)));
      vis(lab, p(t, tY - 0.05, tY + 0.3) * (1 - p(t, tA6 - 0.1, tA6 + 0.2)));
      // tailored window: grows from a full-length band to the target region, then gives way in A06
      const tw = p(t, q('A05', 'tailored') - 0.05, q('A05', 'tailored') + 0.5, ease.inOutQuint);
      A(win, 'y', f2(lerp(4, 30 + 3 * 27 - 8 - 20, tw))); A(win, 'height', f2(lerp(RUL.len - 8, 4 * 27 + 2, tw)));
      A(win, 'opacity', (p(t, tIn + 0.3, tIn + 0.6) * (1 - p(t, tA6 - 0.1, tA6 + 0.25))).toFixed(3));
      // climb: the marker steps up the ruler (quick steps), leaving a staircase trail
      const ns = STEPS.length, cu = clamp((t - tClimb) / 1.2) * (ns - 1);
      const k = Math.floor(cu), fr = cu - k, my = k >= ns - 1 ? STEPS[ns - 1] : lerp(STEPS[k], STEPS[k + 1], ease.outQuart(clamp(fr * 2.2)));
      const vis_ = p(t, tClimb - 0.2, tClimb) * (1 - p(t, tA6 - 0.1, tA6 + 0.2));
      A(mk, 'transform', `translate(0 ${f2(my)})`); A(mk, 'opacity', vis_.toFixed(3));
      let d = `M-12 ${STEPS[0]}`; for (let i = 1; i <= Math.min(k + 1, ns - 1); i++) { const yy = i <= k ? STEPS[i] : my; d += ` V${f2(yy)}`; }
      A(trail, 'd', d); A(trail, 'opacity', (vis_ * p(t, tClimb, tClimb + 0.1)).toFixed(3));
      vis(climb, vis_ * p(t, tClimb + 0.1, tClimb + 0.4));
      // A06: drift -> invalidated (the ruler turns red, a seal snaps on)
      const r = p(t, tInv - 0.05, tInv + 0.35);
      A(body, 'stroke', r > 0.5 ? MC.bad : MC.yard); A(body, 'fill', r > 0.5 ? 'rgba(255,69,58,.16)' : 'rgba(48,209,220,.16)');
      tk.forEach(l => A(l, 'stroke', r > 0.5 ? MC.bad : MC.yard));
      const sl = p(t, tInv, tInv + 0.3, ease.outQuart);
      vis(seal, sl); if (sl > 0) S(seal, 'transform', `translateX(-50%) scale(${(lerp(1.5, 1, sl) / 1).toFixed(3)},${(lerp(1.5, 1, sl) / sy).toFixed(4)}) rotate(-12deg)`);
    });
    sfx(tIn, 'paper_slide', { db_offset: -6 });
    for (let i = 0; i < STEPS.length - 1; i++) sfx(tClimb + (i + 1) * 0.2 - 0.12, 'ui_tick', { db_offset: -8 });
    sfx(tInv, 'error_buzz_soft', { db_offset: -2 });
    return R;
  })();

  // ---------------------------------------------------------- A06 · fidelity tests: rankings drift apart, tau falls, the yardstick is invalidated
  {
    const a = tA6 + 0.2, b = en('A06') + 1.15;
    const L = box(scr, [0, 0, 1920, 1080], { pointerEvents: 'none' });
    on(t => { vis(L, env(t, a - 0.2, b, 0.3, 0.45)); S(L, 'transform', `translateX(${f2(pan(t))}px)`); });
    const k2 = q('A06', 'Second');
    const o2 = orb(L, '2', [84, 148], MC.fid); rv(o2, k2, b, { spring: true, s0: 0.5 });
    rv(kick(L, 'FIDELITY TESTS', [146, 162], '#9b9aff'), k2 + 0.1, b);
    // scales: yardstick (the ruler, left) and the true objective (right); five states, lines join their two positions
    const XY = 212, XT = 452, Y0 = 330, LEN = 440;
    const TS = svgIn(L, [0, 0, 1920, 1080]);
    const tScale = sv('rect', { x: XT, y: Y0, width: 62, height: LEN, rx: 14, fill: 'rgba(255,159,10,.14)', stroke: MC.truth, 'stroke-width': 2 }, TS);
    for (let i = 1; i < 22; i++) { const y = Y0 + LEN - i * (LEN / 22); sv('line', { x1: XT, y1: y, x2: XT + (i % 5 === 0 ? 26 : 13), y2: y, stroke: MC.truth, 'stroke-width': i % 5 === 0 ? 2.4 : 1.6 }, TS); }
    const tSc = tA6 + 0.5;
    on(t => A(tScale, 'opacity', p(t, tSc, tSc + 0.5).toFixed(3)));
    const yT = [372, 462, 552, 642, 732];             // true order: s1 best (top) ... s5
    const tGap = q('A06', 'exploit'), tChk = q('A06', 'continuously'), tFid = q('A06', 'fidelity'), tInv = q('A06', 'invalidates');
    const states = yT.map((y, i) => {
      const ln = sv('line', { x1: XY, x2: XT, stroke: 'rgba(255,255,255,.55)', 'stroke-width': 2.5 }, TS);
      const c0 = sv('circle', { cx: XY, r: 9, fill: '#fff' }, TS), c1 = sv('circle', { cx: XT, cy: y, r: 9, fill: '#fff' }, TS);
      return { ln, c0, c1, y };
    });
    const xing = [0, 1, 2, 3].map(() => sv('circle', { r: 7, fill: MC.bad, style: `filter:drop-shadow(0 0 6px ${MC.bad})` }, TS));
    const yDrift = 350;                                 // x5 games the yardstick: top of the yardstick, still last in truth
    on(t => {
      if (t < a - 0.3 || t > b + 0.2) return;
      const sIn = p(t, tSc + 0.2, tSc + 0.8);
      const g = p(t, tGap, tGap + 1.4, ease.inOutQuint);
      states.forEach((s, i) => {
        const yy = i === 4 ? lerp(s.y, yDrift, g) : s.y;
        A(s.c0, 'cy', f2(yy)); A(s.ln, 'y1', f2(yy)); A(s.ln, 'y2', s.y);
        const bad = i === 4 && g > 0.25;
        A(s.ln, 'stroke', bad ? MC.bad : 'rgba(255,255,255,.55)'); A(s.c0, 'fill', bad ? MC.bad : '#fff');
        [s.ln, s.c0, s.c1].forEach(e => A(e, 'opacity', sIn.toFixed(3)));
      });
      // crossing points of x5's line with the others (discordant pairs), counted by the fidelity test
      const y5 = lerp(yT[4], yDrift, g);
      xing.forEach((c, i) => {
        const yi = yT[i];                                   // line i is horizontal at yi; x5 runs from (XY, y5) to (XT, yT[4])
        const f = (yi - y5) / (yT[4] - y5 || 1);
        const ok = g > 0.05 && f > 0 && f < 1;
        A(c, 'cx', f2(lerp(XY, XT, clamp(f)))); A(c, 'cy', yi);
        A(c, 'opacity', ok ? p(t, tChk + i * 0.22, tChk + i * 0.22 + 0.2).toFixed(3) : 0);
      });
    });
    rv(txt(L, 'yardstick', [XY - 50, 790], '700 24px/1 GSans', MC.yard), tSc, b);
    rv(txt(L, 'true objective', [XT - 30, 790], '700 24px/1 GSans', MC.truth), tSc, b);
    rv(txt(L, 'search exploits the gap', [XY + 10, 284], '650 24px/1.2 GSans', 'rgba(255,255,255,.9)'), tGap + 0.4, b);
    // tau meter (Kendall tau, -1 ... 1; validated needs tau >= 0.5 — Section 2.4)
    const MX = 650, MY = 560, MR = 104;
    const M = svgIn(L, [0, 0, 1920, 1080]);
    const ang = v => Math.PI * (1 - (v + 1) / 2);
    const P_ = (v, r) => [MX + r * Math.cos(ang(v)), MY - r * Math.sin(ang(v))];
    const arcD = (v0, v1, r) => { const [x0, y0] = P_(v0, r), [x1, y1] = P_(v1, r); return `M${f2(x0)} ${f2(y0)} A${r} ${r} 0 0 1 ${f2(x1)} ${f2(y1)}`; };
    const mg = sv('g', {}, M);
    sv('path', { d: arcD(-1, 1, MR), fill: 'none', stroke: 'rgba(255,255,255,.14)', 'stroke-width': 16, 'stroke-linecap': 'round' }, mg);
    sv('path', { d: arcD(0.5, 1, MR), fill: 'none', stroke: 'rgba(48,209,88,.55)', 'stroke-width': 16, 'stroke-linecap': 'round' }, mg);
    const [tx0, ty0] = P_(0.5, MR - 22), [tx1, ty1] = P_(0.5, MR + 22);
    sv('line', { x1: tx0, y1: ty0, x2: tx1, y2: ty1, stroke: '#fff', 'stroke-width': 3 }, mg);
    const t05 = sv('text', { x: P_(0.5, MR + 40)[0], y: P_(0.5, MR + 40)[1] + 6, fill: '#fff', 'font-family': 'GNum', 'font-size': 22, 'font-weight': 700, 'text-anchor': 'middle' }, mg); t05.textContent = '0.5';
    [[-1, '−1'], [1, '1']].forEach(([v, s]) => { const e = sv('text', { x: P_(v, MR)[0], y: MY + 36, fill: 'rgba(255,255,255,.75)', 'font-family': 'GNum', 'font-size': 22, 'text-anchor': 'middle' }, mg); e.textContent = s; });
    const needle = sv('line', { x1: MX, y1: MY, stroke: '#fff', 'stroke-width': 5, 'stroke-linecap': 'round', style: `filter:drop-shadow(0 0 6px ${MC.fid})` }, mg);
    sv('circle', { cx: MX, cy: MY, r: 10, fill: MC.fid }, mg);
    const ro = txt(L, '', [MX, MY + 52], '800 44px/1 GNum', '#fff', { transform: 'translateX(-50%)' });
    const rl = txt(L, 'Kendall τ · ranking check', [MX, MY + 108], '600 22px/1.2 GSans', 'rgba(255,255,255,.8)', { transform: 'translateX(-50%)' });
    rv(txt(L, 'fidelity test', [MX, MY - MR - 70], '750 26px/1 GSans', '#a5a4ff', { transform: 'translateX(-50%)' }), tFid - 0.1, b, { base: 'translateX(-50%)' });
    const TAU = 0.2;                                    // schematic: x5 is discordant with x1–x4 -> n_c = 6, n_d = 4, tau = (6 - 4) / 10
    on(t => {
      const show = p(t, tFid - 0.1, tFid + 0.4);
      A(mg, 'opacity', show.toFixed(3)); vis(rl, show);
      if (show <= 0) { vis(ro, 0); return; }
      const v = lerp(1, TAU, p(t, tChk, tChk + 1.0, ease.inOutQuint));
      const [nx, ny] = P_(v, MR - 14);
      A(needle, 'x2', f2(nx)); A(needle, 'y2', f2(ny));
      vis(ro, show); T(ro, `τ = ${v.toFixed(2)}`);
      S(ro, 'color', v < 0.5 ? MC.bad : '#fff');
      A(t05, 'fill', v < 0.5 ? MC.bad : '#fff');
    });
    rv(txt(L, 'n<sub>c</sub> = 6 · n<sub>d</sub> = 4', [MX, MY + 142], '600 22px/1.2 GSans', 'rgba(255,255,255,.8)', { transform: 'translateX(-50%)' }), tChk + 1.0, b, { base: 'translateX(-50%)' });
    schem(L, 'five states', [84, 880], tSc, b);
    sfx(tFid, 'ui_pop_soft'); sfx(tGap + 0.6, 'whoosh_soft', { db_offset: -8 });
    [0, 1, 2, 3].forEach(i => sfx(tChk + i * 0.22, 'glass_tick', { db_offset: -7 }));
  }

  // ==================================================================== A07 · page left, picture right: a bottom-up fleet + a lightweight orchestrator
  {
    const a = st('A07') + 0.3, b = en('A07') + 0.75;
    const L = box(scr, [0, 0, 1920, 1080], { pointerEvents: 'none' });
    on(t => { vis(L, env(t, a - 0.6, b, 0.3, 0.45)); S(L, 'transform', `translateX(${f2(pan(t) - PAN)}px)`); });
    const k3 = q('A07', 'Third'), tFl = q('A07', 'fleet'), tBU = q('A07', 'bottom'), tNC = q('A07', 'without'), tOr = q('A07', 'lightweight'),
      tSp = q('A07', 'spawns'), tTe = q('A07', 'terminates'), tBr = q('A07', 'briefings'), tSe = q('A07', 'seeds');
    const o3 = orb(L, '3', [1190, 148], MC.orch); rv(o3, k3, b, { spring: true, s0: 0.5 });
    rv(kick(L, 'BOTTOM-UP FLEET + ORCHESTRATOR', [1252, 162], MC.orch), k3 + 0.1, b);
    const AX = [1262, 1432, 1602, 1772], AY = 640, AS = 132;
    const names = ['A', 'B', 'C', 'D'], ic = ['agentA', 'agentB', 'agentC', 'agentD'];
    const TOR = [1517, 300];
    const W = svgIn(L, [0, 0, 1920, 1080]);
    // coordination lines (orchestrator <-> agents), brief pulses, the seed token
    const lines = AX.map(x => sv('path', { d: `M${TOR[0]} ${TOR[1] + 62} C ${TOR[0]} ${TOR[1] + 170}, ${x} ${AY - AS / 2 - 110}, ${x} ${AY - AS / 2 - 4}`, fill: 'none', stroke: 'rgba(191,90,242,.45)', 'stroke-width': 2, 'stroke-dasharray': '4 6', opacity: 0 }, W));
    const streaks = AX.slice(0, 3).map(x => sv('line', { x1: x, x2: x, stroke: '#e8f4ff', 'stroke-width': 5, 'stroke-linecap': 'round', opacity: 0, style: 'filter:drop-shadow(0 0 8px #9fd8ff)' }, W));
    const pulses = [0, 2].map(() => sv('circle', { r: 9, fill: MC.orch, opacity: 0, style: `filter:drop-shadow(0 0 10px ${MC.orch})` }, W));
    const seed = sv('g', { opacity: 0 }, W);
    sv('circle', { r: 17, fill: MC.ok, style: `filter:drop-shadow(0 0 12px ${MC.ok})` }, seed);
    const ck = sv('path', { d: 'M-7 0 L-2 6 L8 -6', fill: 'none', stroke: '#06210f', 'stroke-width': 3.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, seed);
    on(t => {
      if (t < a - 0.3 || t > b + 0.2) return;
      lines.forEach((l, i) => A(l, 'opacity', (p(t, tOr + 0.2, tOr + 0.7) * (i === 3 ? p(t, tSp, tSp + 0.4) : i === 1 ? 1 - 0.7 * p(t, tTe, tTe + 0.5) : 1)).toFixed(3)));
      streaks.forEach((s, i) => { const u = p(t, tBU - 0.15 + i * 0.12, tBU + 0.75 + i * 0.12, ease.inOut); const y1 = AY - AS / 2 - 10, y0 = lerp(y1, y1 - 250, u); A(s, 'y1', f2(y1 - 250 * Math.max(0, u - 0.35) / 0.65)); A(s, 'y2', f2(y0)); A(s, 'opacity', (Math.sin(Math.PI * u) * 0.95).toFixed(3)); });
      pulses.forEach((c, k) => {
        const i = [0, 2][k], u = p(t, tBr + k * 0.15, tBr + 0.85 + k * 0.15, ease.inOut);
        const path = lines[i], L_ = path.getTotalLength ? path.getTotalLength() : 0;
        if (u <= 0 || u >= 1 || !L_) { A(c, 'opacity', 0); return; }
        const pt = path.getPointAtLength(L_ * u); A(c, 'cx', f2(pt.x)); A(c, 'cy', f2(pt.y)); A(c, 'opacity', Math.sin(Math.PI * u).toFixed(3));
      });
      const su = p(t, tSe + 0.2, tSe + 1.5, ease.inOutQuint);
      const sx = lerp(AX[0], AX[3], su), sy = AY - AS / 2 - 26 - Math.sin(Math.PI * su) * 120;
      A(seed, 'transform', `translate(${f2(sx)} ${f2(sy)}) scale(${(0.6 + 0.4 * p(t, tSe, tSe + 0.3)).toFixed(3)})`);
      A(seed, 'opacity', (p(t, tSe, tSe + 0.25) * (1 - p(t, tSe + 1.6, tSe + 2.0))).toFixed(3));
    });
    // agent tiles (Figure 2's robots); B is terminated, D is spawned and then seeded
    AX.forEach((x, i) => {
      const t0 = i === 3 ? tSp - 0.05 : tFl - 0.1 + i * 0.14;
      const tl = tile(x - AS / 2, AY - AS / 2, AS, AS, t0, b, { ring: i === 3 ? MC.ok : 'rgba(255,255,255,.45)', s0: i === 3 ? 0.4 : 0.82,
        motion: i === 1 ? t => { const u = p(t, tTe, tTe + 0.6, ease.inOut); return { dy: 26 * u, o: lerp(1, 0.45, u), f: u > 0.02 ? `grayscale(${u.toFixed(2)}) brightness(${lerp(1, 0.75, u).toFixed(2)})` : '' }; }
          : i === 3 ? t => ({ s: 1 + 0.08 * Math.sin(Math.PI * p(t, tSe + 1.4, tSe + 1.9)) }) : null });
      icon(ic[i], tl, [18, 12, 96]);
      if (i === 1) { const x_ = icon('xmark', tl, [30, 24, 72]); on(t => { const u = p(t, tTe, tTe + 0.3, ease.outQuart); vis(x_, u); if (u > 0) S(x_, 'transform', `scale(${lerp(1.6, 1, u).toFixed(3)})`); }); }
      rv(kick(L, names[i], [x, AY + AS / 2 + 14], 'rgba(255,255,255,.8)', { transform: 'translateX(-50%)' }), t0 + 0.1, b, { base: 'translateX(-50%)' });
      // each agent's own target: a small code strip with its own highlighted region (no central decomposition)
      if (i < 3) {
        const cs = box(L, [x - 52, AY + AS / 2 + 50, 104, 46], { borderRadius: '10px', background: 'rgba(255,255,255,.06)', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.14)' });
        [0, 1, 2, 3].forEach(r => box(cs, [10, 7 + r * 9, [60, 80, 50, 70][(r + i) % 4], 5], { borderRadius: '3px', background: r === [1, 2, 0][i] ? '#fff' : 'rgba(255,255,255,.28)' }));
        rv(cs, tNC + 0.1 + i * 0.12, b, { op: t => i === 1 ? lerp(1, 0.45, p(t, tTe, tTe + 0.6)) : 1 });
      }
    });
    rv(txt(L, 'each agent picks its own target · no central decomposition', [1190, 840], '600 22px/1.2 GSans', 'rgba(255,255,255,.82)'), tNC + 0.3, b);
    // the orchestrator: small and light (coordination only)
    const orT = tile(TOR[0] - 62, TOR[1] - 62, 124, 124, tOr - 0.05, b, { ring: MC.orch, s0: 0.5 });
    icon('orch', orT, [17, 14, 90]);
    rv(txt(L, 'orchestrator', [TOR[0] + 84, TOR[1] - 26], '750 26px/1 GSans', MC.orch), tOr + 0.1, b);
    rv(txt(L, 'lightweight', [TOR[0] + 84, TOR[1] + 10], '600 22px/1 GSans', 'rgba(255,255,255,.75)'), tOr + 0.25, b);
    // the four actions, in the paper's verbs
    const verb = (s, col, x, y, t0) => rv(txt(L, s, [x, y], '750 22px/1 GMono', col, { transform: 'translateX(-50%)', padding: '7px 12px', borderRadius: '10px', background: 'rgba(8,10,16,.72)', boxShadow: `inset 0 0 0 1.5px ${col}`, letterSpacing: '0.08em' }), t0, b, { base: 'translateX(-50%)', spring: true, s0: 0.6 });
    verb('SPAWN', MC.ok, AX[3], AY - AS / 2 - 52, tSp);
    verb('TERMINATE', MC.bad, AX[1], AY - AS / 2 - 52, tTe);
    verb('BRIEF', MC.orch, TOR[0] - 150, TOR[1] + 110, tBr);
    verb('SEED', MC.ok, (AX[0] + AX[3]) / 2, AY - AS / 2 - 190, tSe + 0.3);
    schem(L, 'after Figure 2', [1190, 890], tFl, b);
    sfx(tFl, 'ui_pop_soft'); sfx(tSp, 'success_soft', { db_offset: -4 }); sfx(tTe, 'error_buzz_soft', { db_offset: -6 }); sfx(tBr, 'glass_tick'); sfx(tSe + 1.5, 'lock_in', { variant: 1, db_offset: -6 });
  }

  // ==================================================================== A08–A12 · the page as a stage; results build the computing stack
  {
    const SX = 1110, SW = 750, SH = 116, SG = 12, SY0 = 128;
    const slotY = i => SY0 + i * (SH + SG);
    const HERO = [70, 128, 980, 500];
    const END_ = en('A12') + 0.7, OUT = SEC.mot + 0.15;
    const DARK = 'linear-gradient(180deg, rgba(24,27,38,.70), rgba(10,11,18,.80))';      // glass over the white page stays dark
    const DOM = [
      { k: 'SOFTWARE · REPOSITORIES', col: APPLE.teal, num: '2×', note: 'human experts', src: 'SWE-fficiency' },
      { k: 'SYSTEMS', col: APPLE.blue, num: '1.92× · 1.38×', note: 'vLLM · SQLite', src: 'over the base code' },
      { k: 'GPU · TPU KERNELS', col: APPLE.green, num: '1st on 121', note: 'of 235', src: 'SOL-Exec · top-3 on 212' },
      { k: 'CHIP · CPU MICROARCHITECTURE', col: APPLE.orange, num: '&gt; best human', note: 'design', src: '1.65× ArchAgent v2’s gain' },
    ];
    // page spotlight: everything but the sentence being read is dimmed (works on the tilted page, unlike the DOF)
    const SPOTB = { A08: [58, 406, 538, 456], A09: [58, 435, 538, 456], A10: [58, 435, 538, 470], A11: [58, 449, 538, 490], A12: [58, 463, 538, 528] };
    const IDS = ['A08', 'A09', 'A10', 'A11', 'A12'];
    IDS.forEach((id, k) => spot(B1, SPOTB[id], st(id) - 0.2, k < 4 ? st(IDS[k + 1]) + 0.25 : END_, { dim: 0.85, pad: 3 }));
    // ---- A08: the stack skeleton (software -> chip) and what the paper demonstrates
    const t8 = st('A08'), tSw = q('A08', 'software'), tRepo = q('A08', 'two'), tKs = q('A08', 'four'), tHun = q('A08', 'hundreds');
    const slots = DOM.map((d, i) => {
      const t0 = t8 + 0.85 + i * 0.12;
      const sl = tile(SX, slotY(i), SW, SH, t0, OUT, { r: 22, s0: 0.92, bg: DARK });
      const lab = kick(sl, d.k, [26, 18], d.col);
      const glowBar = box(sl, [0, 16, 5, SH - 32], { borderRadius: '3px', background: d.col, boxShadow: `0 0 16px ${d.col}` });
      return { sl, lab, glowBar, d };
    });
    // spine light: runs from software (top) to chip (bottom) on "software to chip architecture"; again at the end of A12
    const tFront = en('A12') - 0.15;
    on(t => slots.forEach((s, i) => {
      const u1 = Math.sin(Math.PI * p(t, tSw + i * 0.28, tSw + i * 0.28 + 0.7)), u2 = Math.sin(Math.PI * p(t, tFront + 0.15 + i * 0.18, tFront + 0.15 + i * 0.18 + 0.7));
      const u = Math.max(u1, u2);
      S(s.glowBar, 'opacity', (0.35 + 0.65 * u).toFixed(3));
      S(s.sl, 'boxShadow', `0 18px 44px rgba(0,0,0,.36), 0 0 0 ${(1 + 1.5 * u).toFixed(2)}px ${s.d.col}${u > 0.4 ? 'cc' : '55'}, 0 0 ${(10 + 40 * u).toFixed(0)}px ${s.d.col}${u > 0.4 ? '55' : '18'}, inset 0 1.2px .5px rgba(255,255,255,.6)`);
    }));
    // hero type: the paper's own claim (the hook's sentence, in the paper's words)
    const hero8 = box(scr, [HERO[0] + 10, HERO[1] + 40, HERO[2], 320], { pointerEvents: 'none' });
    hero8.innerHTML = `<div style="display:inline-block;padding:26px 34px 30px;border-radius:30px;background:rgba(8,10,16,.66);box-shadow:inset 0 1px 0 rgba(255,255,255,.25)">`
      + `<div style="font:700 22px/1 GMono;letter-spacing:.16em;color:rgba(255,255,255,.72)">AUTONOMOUS OPTIMIZATION</div>`
      + `<div style="margin-top:20px;font:780 84px/1.04 GSans;letter-spacing:-.02em;color:#fff">from <span class="g8">software</span><br>to <span class="g8b">chip architecture</span></div></div>`;
    for (const [c, g] of [['.g8', `linear-gradient(90deg, #ffffff, ${APPLE.teal})`], ['.g8b', `linear-gradient(90deg, ${APPLE.blue}, ${APPLE.green} 40%, ${APPLE.orange})`]]) Object.assign(hero8.querySelector(c).style, { backgroundImage: g, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' });
    rv(hero8, t8 + 0.2, st('A09') + 0.35, { dy: 24, blur: 10 });
    // A08 counts inside the slots: 2 repository-level benchmarks, 4 GPU & TPU kernel suites, hundreds of kernels
    const cnt = (i, n, s, t0, t1) => {
      const c = txt(slots[i].sl, `<b style="font:800 56px/1 GNum;color:#fff;margin-right:14px">${n}</b><span style="font:650 24px/1.2 GSans;color:rgba(255,255,255,.86)">${s}</span>`, [26, 48], '', '#fff', { display: 'flex', alignItems: 'baseline' });
      on(t => { const u = env(t, t0, t1, 0.4, 0.35); vis(c, u); if (u > 0) S(c, 'transform', `translateY(${f2(10 * (1 - p(t, t0, t0 + 0.45, ease.outQuart)))}px)`); });
      return c;
    };
    const dock = { A09: en('A09') + 0.85, A10: en('A10') + 0.85, A11: en('A11') + 0.85, A12: tFront };
    cnt(0, '2', 'repository-level benchmarks', tRepo, dock.A09 + 0.3);
    cnt(2, '4', 'GPU &amp; TPU kernel suites', tKs, dock.A10 + 0.3);
    const cloud = svgIn(slots[2].sl, [452, 26, 280, 62]);
    const cd = [...Array(110)].map((_, i) => sv('circle', { cx: f2(6 + hash(i + 7) * 268), cy: f2(5 + hash(i + 91) * 52), r: 3.2, fill: APPLE.green, opacity: 0 }, cloud));
    const hunL = txt(slots[2].sl, 'hundreds of kernels', [470, 86], '650 22px/1 GSans', 'rgba(255,255,255,.85)');
    schem(scr, 'dot cloud', [SX + 6, slotY(3) + SH + 14], tHun + 0.3, dock.A10 + 0.3, { style: { padding: '8px 14px', borderRadius: '12px', background: 'rgba(8,10,16,.8)' } });
    on(t => {
      const end = dock.A10 + 0.3;
      cd.forEach((c, i) => A(c, 'opacity', (0.85 * p(t, tHun + i * 0.006, tHun + 0.25 + i * 0.006) * (1 - p(t, end - 0.35, end))).toFixed(3)));
      vis(hunL, p(t, tHun + 0.3, tHun + 0.7) * (1 - p(t, end - 0.35, end)));
    });
    sfx(tSw, 'reveal_shimmer', { db_offset: -6 }); sfx(tRepo, 'glass_tick'); sfx(tKs, 'glass_tick'); sfx(tHun, 'ui_tick');

    // ---- hero result cards: each stands up from its sentence, shows the evidence, then drops into its slot
    const heroCard = (id, slot, phrase, build) => {
      const tIn = st(id) + 0.25, tDock = dock[id];
      const d = DOM[slot];
      const [hx, hy, hw, hh] = HERO;
      const g = glassPanel(scr, [hx, hy, hw, hh], { r: 34, tone: 'dark', edge: 16, bezel: 30, blur: 16, sat: 1.8 });
      g.style.transformOrigin = '0 0'; g.style.background = DARK;
      g.style.boxShadow = `0 30px 70px rgba(0,0,0,.45), 0 0 0 1.5px ${d.col}88, 0 0 40px ${d.col}22, inset 0 1.2px .5px rgba(255,255,255,.6)`;
      const body = box(g, [0, 0, hw, hh], {});
      kick(body, d.k, [40, 36], d.col);
      const anc = B1.anchor(B1.box(phrase));
      const sy = slotY(slot);
      on(t => {
        const k = t < tIn ? 0 : p(t, tIn, tIn + 0.2) * (1 - p(t, tDock + 0.25, tDock + 0.55));
        vis(g, k); if (k <= 0) return;
        let tx = 0, ty = 0, sc = 1;
        const u = p(t, tIn, tIn + 0.85, ease.inOutQuint);
        if (u < 1) {
          const r = anc.getBoundingClientRect(), s0 = Math.max(0.06, (r.width * 0.6) / hw);
          tx = lerp((r.left + r.right) / 2 - (hw * s0) / 2 - hx, 0, u); ty = lerp(r.top - hh * s0 - hy, 0, u) - Math.sin(Math.PI * u) * 50; sc = lerp(s0, 1, u);
        }
        const v = p(t, tDock, tDock + 0.55, ease.inOutQuint);
        if (v > 0) { tx = lerp(tx, SX - hx, v); ty = lerp(ty, sy - hy, v); sc = lerp(sc, SH / hh, v); }
        S(g, 'transform', `translate(${f2(tx)}px,${f2(ty)}px) scale(${sc.toFixed(4)})`);
      });
      build(body, tIn);
      // the slot's summary appears as the hero lands
      const sum = txt(slots[slot].sl, `<b style="font:800 56px/1 GNum;color:#fff;margin-right:14px">${d.num}</b><span style="font:650 24px/1.2 GSans;color:rgba(255,255,255,.86)">${d.note}</span>`, [26, 48], '', '#fff', { display: 'flex', alignItems: 'baseline' });
      const src = txt(slots[slot].sl, d.src, [SW - 26, 66], '600 20px/1 GSans', 'rgba(255,255,255,.75)', { transform: 'translateX(-100%)' });
      on(t => { const u = p(t, tDock + 0.3, tDock + 0.7); vis(sum, u); vis(src, u); if (u > 0) S(sum, 'transform', `translateY(${f2(8 * (1 - u))}px)`); });
      sfx(tIn, 'ui_pop_soft'); sfx(tDock + 0.5, 'lock_in', { variant: 2, db_offset: -5 });
    };
    const bar = (parent, [x, y, w], col, h = 18) => box(parent, [x, y, w, h], { borderRadius: h / 2 + 'px', background: col, boxShadow: `0 0 18px ${col}88`, transformOrigin: '0 50%' });
    const grow = (node, t0, dur = 0.7) => on(t => { const u = p(t, t0, t0 + dur, ease.outQuart); vis(node, p(t, t0 - 0.02, t0 + 0.04)); S(node, 'transform', `scaleX(${u.toFixed(4)})`); });
    const pop = (node, t0) => rv(node, t0, null, { spring: true, s0: 0.6, dy: 10 });

    // A09 · SWE-fficiency: 2x the human experts' average speedup (geometric mean 15.02x vs expert patches 6.90x, p.6)
    heroCard('A09', 0, 'it doubles the average speedup of human experts.', bd => {
      const tH = q('A09', 'human'), tD = q('A09', 'doubles');
      txt(bd, 'SWE-fficiency', [40, 74], '700 34px/1 GSans', '#fff');
      [['human experts', 6.90, '#8e8e93', tH], ['DuoDiscover', 15.02, APPLE.teal, tH + 0.45]].forEach(([n, v, col, tt], r) => {
        const y = 150 + r * 82, w = 500 * v / 15.02;
        rv(txt(bd, n, [40, y], '650 26px/1 GSans', '#fff'), tt - 0.1, null);
        grow(bar(bd, [250, y + 5, w], col), tt);
        rv(txt(bd, `${v.toFixed(2)}×`, [250 + w + 16, y - 4], '800 34px/1 GNum', '#fff'), tt + 0.5, null);
      });
      pop(txt(bd, '2×', [40, 312], '850 120px/1 GNum', APPLE.teal, { textShadow: `0 0 40px ${APPLE.teal}88` }), tD - 0.05);
      rv(txt(bd, 'the human experts’ average speedup', [212, 362], FONT.cap, 'rgba(255,255,255,.88)'), tD + 0.1, null);
      txt(bd, 'geometric-mean speedup · p.6', [40, 452], FONT.sch, 'rgba(255,255,255,.75)');
      sfx(tD, 'success_soft', { db_offset: -4 });
    });
    // A10 · SOL-Exec: 1st on 121 of 235, top-3 on 212 (121 / 61 / 30, p.6 and Figure 1c)
    heroCard('A10', 2, 'it ranks first on 121 of 235 kernels', bd => {
      const tAll = q('A10', '235'), t1 = q('A10', '121'), t3 = q('A10', '212');
      txt(bd, 'SOL-Exec leaderboard', [40, 74], '700 34px/1 GSans', '#fff');
      const G = svgIn(bd, [40, 150, 900, 110]);
      const COLS = 47, CELL = 19;
      const dots = [...Array(235)].map((_, i) => sv('rect', { x: (i % COLS) * CELL, y: Math.floor(i / COLS) * CELL, width: 14, height: 14, rx: 4, fill: 'rgba(255,255,255,.16)' }, G));
      on(t => dots.forEach((d, i) => {
        A(d, 'opacity', p(t, tAll - 0.1 + i * 0.0028, tAll + 0.15 + i * 0.0028).toFixed(3));
        const c = i < 121 ? (t >= t1 + i * 0.0065 ? APPLE.blue : null) : i < 182 ? (t >= t3 + (i - 121) * 0.006 ? APPLE.green : null) : i < 212 ? (t >= t3 + 0.37 + (i - 182) * 0.006 ? APPLE.orange : null) : null;
        A(d, 'fill', c || 'rgba(255,255,255,.16)');
      }));
      const lg = txt(bd, `<i style="background:${APPLE.blue}"></i>1st <i style="background:${APPLE.green}"></i>2nd <i style="background:${APPLE.orange}"></i>3rd <i style="background:rgba(255,255,255,.3)"></i>4th+`, [26, 116], '650 22px/1 GSans', 'rgba(255,255,255,.85)', {});
      lg.querySelectorAll('i').forEach(i => Object.assign(i.style, { display: 'inline-block', width: '15px', height: '15px', borderRadius: '4px', margin: '0 7px 0 14px', verticalAlign: '-2px' }));
      rv(lg, tAll, null);
      pop(txt(bd, `121<span style="font:700 40px/1 GNum;color:rgba(255,255,255,.75)"> / 235</span>`, [40, 300], '850 100px/1 GNum', APPLE.blue, { textShadow: `0 0 34px ${APPLE.blue}88` }), t1 + 0.8);
      rv(txt(bd, 'ranked 1st', [44, 410], FONT.cap, 'rgba(255,255,255,.88)'), t1 + 0.85, null);
      pop(txt(bd, '212', [560, 300], '850 100px/1 GNum', '#fff'), t3 + 0.7);
      rv(txt(bd, 'in the top three', [564, 410], FONT.cap, 'rgba(255,255,255,.88)'), t3 + 0.75, null);
      txt(bd, 'kernels, of 235 · p.6 · Figure 1(c)', [40, 456], FONT.sch, 'rgba(255,255,255,.75)');
      sfx(t1 + 0.8, 'success_soft', { db_offset: -4 }); sfx(t3 + 0.7, 'glass_tick');
    });
    // A11 · vLLM 1.92x, SQLite 1.38x over the base code
    heroCard('A11', 1, '1.92× and 1.38× gains over the base code.', bd => {
      const tV = q('A11', 'vLLM'), tS = q('A11', 'SQLite'), tB = q('A11', 'base'), t192 = q('A11', '1.92'), t138 = q('A11', '1.38');
      txt(bd, 'heavily optimized engines', [40, 74], '700 34px/1 GSans', '#fff');
      const X0 = 230, U = 260;                          // 1x = 260 px
      [['vLLM', 1.92, APPLE.blue, tV, t192], ['SQLite', 1.38, APPLE.teal, tS, t138]].forEach(([n, v, col, tl, tv], r) => {
        const y = 170 + r * 116;
        rv(txt(bd, n, [40, y - 4], '750 34px/1 GSans', '#fff'), tl - 0.1, null);
        grow(bar(bd, [X0, y + 4, U], 'rgba(255,255,255,.24)', 22), tl, 0.5);
        grow(bar(bd, [X0, y + 4, U * v], col, 22), tv - 0.1, 0.8);
        pop(txt(bd, `${v.toFixed(2)}×`, [X0 + U * v + 18, y - 16], '850 60px/1 GNum', '#fff', { textShadow: `0 0 26px ${col}88` }), tv + 0.45);
      });
      rv(box(bd, [X0 + U - 1, 150, 2, 236], { background: 'rgba(255,255,255,.85)' }), tB - 0.1, null);
      rv(txt(bd, 'base code = 1×', [X0 + U - 76, 398], '650 22px/1 GSans', 'rgba(255,255,255,.88)'), tB, null);
      txt(bd, 'gain over the base code · Abstract · p.7–8', [40, 456], FONT.sch, 'rgba(255,255,255,.75)');
      sfx(t192 + 0.4, 'glass_tick'); sfx(t138 + 0.4, 'glass_tick');
    });
    // A12 · CPU microarchitecture (DPC4): up to 28 h per evaluation; > ArchAgent v2 and the best human design (Table 2);
    // 1.65x ArchAgent v2's gain; 16.7 days vs more than 40 days
    heroCard('A12', 3, 'surpasses both AlphaEvolve-based ArchAgent v2 and the best human design,', bd => {
      const t28 = q('A12', '28'), tS1 = q('A12', 'surpasses'), tAA = q('A12', 'ArchAgent', 0), tHu = q('A12', 'human'),
        t165 = q('A12', '1.65'), t167 = q('A12', '16.7'), t40 = q('A12', '40');
      rv(txt(bd, `<span style="font:650 24px/1 GSans;color:rgba(255,255,255,.88);margin-right:14px">evaluations of up to</span><span style="font:850 64px/1 GNum;color:${APPLE.orange}">28 h</span>`, [40, 76], '', '#fff'), t28 - 0.1, null);
      const X0 = 290, U = 40;                           // 1 % = 40 px
      [['DuoDiscover', 6.31, APPLE.blue, tS1 + 0.1], ['ArchAgent v2', 3.82, '#8e8e93', tAA], ['best human design', 3.52, '#c7a27a', tHu]].forEach(([n, v, col, tt], r) => {
        const y = 176 + r * 56;
        rv(txt(bd, n, [40, y - 2], '700 26px/1 GSans', '#fff'), tt - 0.1, null);
        grow(bar(bd, [X0, y + 4, U * v], col, 20), tt);
        rv(txt(bd, `+${v.toFixed(2)}%`, [X0 + U * v + 14, y - 9], '800 40px/1 GNum', '#fff'), tt + 0.45, null);
      });
      rv(txt(bd, 'overall gain · Table 2 (DPC4)', [40, 348], FONT.sch, 'rgba(255,255,255,.75)'), tS1 + 0.3, null);
      pop(txt(bd, '1.65×', [728, 168], '850 84px/1 GNum', APPLE.yellow, { textShadow: `0 0 30px ${APPLE.yellow}66` }), t165 - 0.1);
      rv(txt(bd, 'ArchAgent v2’s gain', [732, 262], '650 24px/1.2 GSans', 'rgba(255,255,255,.9)'), t165 + 0.2, null);
      const DX = 290, DU = 9;                           // 1 day = 9 px
      [['DuoDiscover', 16.7, APPLE.blue, t167, '16.7 days'], ['ArchAgent v2', 40, '#8e8e93', t40, '&gt; 40 days']].forEach(([n, v, col, tt, s2], r) => {
        const y = 388 + r * 46;
        rv(txt(bd, n, [40, y - 2], '650 24px/1 GSans', 'rgba(255,255,255,.92)'), tt - 0.1, null);
        grow(bar(bd, [DX, y + 3, DU * v], col, 14), tt, 0.6);
        rv(txt(bd, (r ? '→ ' : '') + s2, [DX + DU * v + 14, y - 10], '800 34px/1 GNum', '#fff'), tt + 0.4, null);
      });
      sfx(t28, 'ui_pop_soft'); sfx(tS1 + 0.3, 'glass_tick'); sfx(t165, 'success_soft', { db_offset: -3 }); sfx(t167, 'ui_tick'); sfx(t40, 'ui_tick');
    });
    // the finished stack lights top -> bottom at the end of A12: the opening's computing stack, now with its evidence
    sfx(tFront + 0.2, 'reveal_shimmer', { db_offset: -4 });
  }
}
