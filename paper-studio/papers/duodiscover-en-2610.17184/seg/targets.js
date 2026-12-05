// METHOD · §2.2 targets & yardsticks (G01–G08) — DuoDiscover English section module (owner: builder-method).
// 77 s, so the layout rotates (never one "page left + card right" for long):
//   G01–G02  page left + an object panel: the worker agent's own loop of four steps (Figure 2's robot), then target T as a
//            region of code, X_T ⊆ X, and the AlphaEvolve contrast (Figure 2's user icon) -> the agent picks its own T
//   G03      hero over the dimmed page: Amdahl as 2.5D blocks (80 % grey + 20 % teal, the teal block squashes to 0,
//            the whole bar only gets 20 % shorter, "≤ 1.25×" big), the paper's sentence as a vector strip on top
//   G04–G05  page right + panel left: g_T as a script (score + correctness flag), c_g ≪ c_f, r = c_f / c_g measured by the
//            orchestrator and handed back to the agent; then the two rulers (only the order matters, sign(...) = sign(...))
//   G06      four small objects for the four yardstick kinds of Table 15, each kept until 1.5 s after the sentence
//   G07      hero: target and yardstick are chosen together (they dock into Figure 2's "target + yardstick"), with the two
//            conditions as crossing arrows; the paper's sentences as vector strips
//   G08      page in a wide top band + a strip: the docked pair gets the vLLM example's labels; "seconds" vs "85 minutes" on
//            one time axis from "seconds" to the end of §2.2 (the camera is still from L01 − 1 s on: lead's flight).
import { S, A, vis, el, sv, on, p, env, ease, clamp, lerp, keys, spring, sfx } from '../../../engine/core.js';
import { Board, marker } from '../../../engine/paper.js';
import { gcard, scrim, APPLE } from '../../../engine/glassui.js';
import { tex, figIcons } from './overview.js';

export default async function section(ctx) {
  const { scr, cam, base, at, st, en, SEC, B, F, flight, read, REFS, dimWin, BLUE_HL } = ctx;
  const B3 = B[3], B4 = B[4];
  const until = SEC.loop;
  const icons = await figIcons(B3);
  const IC = {};
  for (const [k, box] of Object.entries({ robot: [335.5, 146.2, 356.1, 168.2], orch: [204.8, 149.9, 239.5, 184.6], user: [64.5, 148.4, 106.2, 190.1],
    ydoc: [408.3, 116.8, 427.6, 134.8], gauge: [408.2, 150.2, 428.9, 169.4], tdoc: [382.9, 116.7, 403.8, 136.2], tdoc2: [380.1, 113.9, 401.1, 133.4] })) IC[k] = await icons.get(box);

  // ------------------------------------------------------------------ helpers
  const kx = (s, size) => `<span class="kx" style="font-size:${size ?? 1.15}${size ? 'px' : 'em'}">${tex(s)}</span>`;
  const H = (parent, html, css = {}) => { const d = el('div', '', parent, { position: 'absolute', left: '0', top: '0', whiteSpace: 'nowrap', color: '#fff', font: '600 24px/1.25 GSans', ...css }); d.innerHTML = html; return d; };
  const put = (d, x, y, o = 1, ax = 0, ay = 0, s = 1) => { vis(d, o); if (o > 0) S(d, 'transform', `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(${-ax * 100}%,${-ay * 100}%) scale(${s.toFixed(4)})`); };
  const pop = (t, a, b = 1e9, fi = 0.35, fo = 0.3) => env(t, a, b, fi, fo);
  const card = (box, a, b, o = {}) => {
    const c = gcard(scr, box, a, b, { pad: '0', r: o.r ?? 34, s0: o.s0 ?? 0.94 });
    el('div', '', c.body, { position: 'absolute', inset: '0', borderRadius: (o.r ?? 34) + 'px', background: o.bg ?? 'linear-gradient(180deg, rgba(18,21,32,.74), rgba(7,9,15,.86))' });
    const lay = el('div', '', c.body, { position: 'absolute', inset: '0' });
    return { ...c, lay };
  };
  const svgIn = (parent, w, h) => sv('svg', { width: w, height: h, class: 'scrsvg' }, parent);
  const img = (parent, url, w, css = {}) => { const d = el('img', '', parent, { position: 'absolute', left: '0', top: '0', width: w + 'px', ...css }); d.src = url; return d; };
  /** hero backdrop: the page goes dim + blurred (shared dimmer) and a soft scrim under the top bar */
  const hero = (a, b) => {
    dimWin.push([a, b]);
    const d = scrim(scr, a, b, { fi: 0.5, fo: 0.5, bg: 'radial-gradient(ellipse 70% 64% at 50% 52%, rgba(4,6,12,.62), rgba(4,6,12,.44) 64%, rgba(4,6,12,.32))' });
    scr.insertBefore(d, scr.firstChild);
  };
  /** the paper's own sentence as a vector strip on screen (phrases highlighted as they are spoken) */
  const strip = async (clip, x, y, k, a, b) => {
    const R = await Board.make(scr, { base, n: 4, x, y, k, clip });
    R.show(a, b, 0.35, 0.35);
    on(t => { R.update(t); const u = p(t, a, a + 0.5, ease.outQuart), v = p(t, b - 0.4, b, ease.inOut); S(R.root, 'transform', `translateY(${lerp(-18, 0, u) + lerp(0, -14, v)}px)`); });
    return R;
  };
  const rd = (R, phrase, a, b, col = BLUE_HL) => marker(R, phrase, a, b, { color: col, until: 1e9, ease: ease.linear, skew: false, radius: 2.5, settle: { t: b + 0.6, to: 'line' } });

  // ================================================================== G01–G02 · page left + object panel right
  const T1 = {
    wa: at('G01', 'each worker'), llm: at('G01', 'LLM'), prof: at('G01', 'profiling'), sel: at('G01', 'target selection'), bld: at('G01', 'yardstick construction'), mk: at('G01', 'and edits'),
    self: at('G01', 'while'), orch: at('G01', 'orchestrator'), meas: at('G01', 'measurement'), coord: at('G01', 'coordination'),
    T: st('G02'), region: at('G02', 'code region'), func: at('G02', 'function'), XT: at('G02', 'X sub T'), only: at('G02', 'editing inside'), reach: at('G02', 'reachable'),
    not: at('G02', 'Unlike'), user: at('G02', 'users'), mark: at('G02', 'mark'), here: at('G02', 'agents choose'), own: at('G02', 'own targets'),
  };
  const LEFT2 = { l: 40, t: 150, r: 1300, b: 940 };
  flight(SEC.tgt - 0.3, SEC.tgt + 0.85, F(B3, [56, 590, 540, 690], LEFT2), 5);
  cam.move(st('G02') - 0.3, st('G02') + 0.9, F(B3, [56, 664, 540, 764], LEFT2), ease.inOut);
  marker(B3, [[62.4, 594.6, 298.7, 612.6]], SEC.tgt + 0.25, SEC.tgt + 0.9, { color: 'rgba(10,132,255,.18)', until: T1.wa + 1.6, ease: ease.inOut, skew: false, radius: 3 });
  const hair = sv('line', { x1: 62.4, y1: 614.4, x2: 62.4, y2: 614.4, stroke: APPLE.blue, 'stroke-width': 0.9, 'stroke-linecap': 'round' }, B3.ovs);
  on(t => { if (!B3.visible) return; const u = p(t, SEC.tgt + 0.35, SEC.tgt + 1.1, ease.inOut); A(hair, 'x2', lerp(62.4, 298.7, u).toFixed(2)); vis(hair, u > 0 ? 1 - p(t, T1.wa + 1.2, T1.wa + 1.7) : 0); });
  sfx(SEC.tgt + 0.35, 'glass_tick', { variant: 2, db_offset: -6 });
  read(B3, 'The building block of DuoDiscover is the worker agent, an off-the-shelf LLM coding agent', T1.wa - 0.1, T1.prof - 0.15, { until, fend: en('G01') + 0.1 });
  read(B3, 'The optimization steps (profiling, choosing a target, building a yardstick, and making edits) are all performed by the agent, while the orchestrator adds measurement and coordination.', T1.prof, en('G01') - 0.1, { until, focus: false });
  read(B3, 'We denote a target by 𝑇, which is a region of code (e.g., a single function in a kernel, or a module in a large codebase).', st('G02') + 0.05, T1.XT - 0.15, { until, fend: en('G02') + 0.1 });
  read(B3, 'The set X𝑇⊆X denotes the program states that can be reached by changing code only inside 𝑇.', T1.XT, T1.not - 0.15, { until, focus: false });
  read(B3, 'This is in contrast to AlphaEvolve (Novikov et al., 2025), where the user marks the code', T1.not, T1.here - 0.15, { until, focus: false, color: 'rgba(255,159,10,.24)' });
  read(B3, 'Each agent comes up with its own target', T1.here, en('G02') - 0.05, { until, focus: false, color: 'rgba(48,209,220,.26)' });

  const P1 = card([1330, 150, 556, 790], st('G01') - 0.25, at('G03', 'Each agent') + 0.1);
  const Lw = el('div', '', P1.lay, { position: 'absolute', inset: '0' }), Lt = el('div', '', P1.lay, { position: 'absolute', inset: '0' });
  const tSwap = st('G02') - 0.15;
  on(t => { vis(Lw, 1 - p(t, tSwap, tSwap + 0.3)); vis(Lt, p(t, tSwap + 0.15, tSwap + 0.45)); S(Lt, 'transform', `translateY(${lerp(16, 0, p(t, tSwap + 0.15, tSwap + 0.6, ease.outQuart)).toFixed(1)}px)`); });
  // -- G01: the worker agent and its own four steps (paper's words); the orchestrator stays outside the loop
  {
    const k1 = H(Lw, '§2.2 · THE BUILDING BLOCK', { font: '650 19px/1 GSans', letterSpacing: '.12em', color: 'rgba(255,255,255,.78)' });
    const t1 = H(Lw, 'worker agent', { font: '720 46px/1 GSans' });
    const s1 = H(Lw, 'an off-the-shelf LLM coding agent', { font: '550 25px/1 GSans', color: 'rgba(255,255,255,.84)' });
    const CXr = 278, CYr = 412, RR = 160;
    const svg = svgIn(Lw, 556, 790);
    const track = sv('circle', { cx: CXr, cy: CYr, r: RR, fill: 'none', stroke: 'rgba(255,255,255,.12)', 'stroke-width': 3 }, svg);
    const STEPS = [['profiling', '#9fc2ff', T1.prof], ['choose a target', APPLE.teal, T1.sel], ['build a yardstick', APPLE.teal, T1.bld], ['make edits', '#9fc2ff', T1.mk]];
    const arcs = STEPS.map((_, i) => {
      const a0 = (-90 + i * 90 + 14) * Math.PI / 180, a1 = (-90 + (i + 1) * 90 - 14) * Math.PI / 180;
      const d = `M${(CXr + RR * Math.cos(a0)).toFixed(1)},${(CYr + RR * Math.sin(a0)).toFixed(1)} A${RR},${RR} 0 0 1 ${(CXr + RR * Math.cos(a1)).toFixed(1)},${(CYr + RR * Math.sin(a1)).toFixed(1)}`;
      const g = sv('path', { d, fill: 'none', stroke: '#dff6ff', 'stroke-width': 9, opacity: 0.18, 'stroke-linecap': 'round' }, svg);
      const c = sv('path', { d, fill: 'none', stroke: '#dff6ff', 'stroke-width': 3.2, 'stroke-linecap': 'round' }, svg);
      const hd = sv('circle', { r: 6.5, fill: '#fff' }, svg);
      return { g, c, hd, a0, a1 };
    });
    const robot = img(Lw, IC.robot, 132, { transformOrigin: '50% 50%' });
    const chips = STEPS.map(([s, col]) => H(Lw, `<span class="gchip" style="font-size:22px;background:rgba(20,24,36,.92)"><i style="background:${col}"></i>${s}</span>`));
    const selfL = H(Lw, 'all performed by the agent', { font: '650 23px/1 GSans', color: '#dff6ff' });
    const orch = img(Lw, IC.orch, 92);
    const halo = el('div', '', Lw, { position: 'absolute', left: '50px', top: '650px', width: '120px', height: '120px', borderRadius: '60px', background: `radial-gradient(closest-side, ${APPLE.purple}66, ${APPLE.purple}00)` });
    Lw.insertBefore(halo, orch);
    const oT = H(Lw, `<b style="color:${APPLE.purple};font-weight:750">orchestrator</b>`, { font: '650 27px/1 GSans' });
    const oM = H(Lw, '<span class="om">measurement</span> <span style="opacity:.6">+</span> <span class="oc">coordination</span>', { font: '600 23px/1 GSans', color: 'rgba(255,255,255,.8)' });
    const [om, oc] = [oM.querySelector('.om'), oM.querySelector('.oc')];
    const schW = H(Lw, 'schematic · §2.2', { font: '600 18px/1 GSans', color: 'rgba(255,255,255,.72)' });
    const link = sv('path', { d: `M150,682 C190,640 196,620 ${CXr - RR * 0.72},${CYr + RR * 0.72}`, fill: 'none', stroke: APPLE.purple, 'stroke-width': 2.4, 'stroke-dasharray': '7 8', opacity: 0.85 }, svg);
    on(t => {
      if (t < st('G01') - 0.3 || t > tSwap + 0.4) return;
      put(k1, 38, 36, pop(t, st('G01') - 0.1)); put(t1, 38, 70, pop(t, T1.wa - 0.1)); put(s1, 38, 128, pop(t, T1.llm - 0.1));
      const ro = pop(t, T1.wa), rs = lerp(0.82, 1, clamp(spring(t - T1.wa, 1.8, 0.75)));
      put(robot, CXr, CYr, ro, 0.5, 0.5, rs * (1 + 0.04 * Math.sin(Math.PI * p(t, T1.self, T1.self + 0.6))));
      vis(track, pop(t, T1.prof - 0.4));
      STEPS.forEach(([, , tc], i) => {
        const ang = (-90 + i * 90) * Math.PI / 180, x = CXr + RR * Math.cos(ang), y = CYr + RR * Math.sin(ang);
        const u = p(t, tc - 0.05, tc + 0.3, ease.outQuart);
        put(chips[i], x, y, u, 0.5, 0.5, lerp(0.8, 1, u) * (1 + 0.06 * Math.exp(-6 * Math.max(0, t - tc)) * (t > tc ? 1 : 0)));
        const ar = arcs[i], next = i < 3 ? STEPS[i + 1][2] : T1.self;
        const w = p(t, tc + 0.15, next - 0.05, ease.inOut), full = p(t, T1.self, T1.self + 0.4);
        const L = 1.2 * RR * (ar.a1 - ar.a0) + 1;
        for (const e of [ar.g, ar.c]) { A(e, 'stroke-dasharray', `${L.toFixed(1)} ${L.toFixed(1)}`); A(e, 'stroke-dashoffset', (L * (1 - w)).toFixed(1)); }
        vis(ar.c, w > 0 ? 0.55 + 0.45 * full : 0); vis(ar.g, w > 0 ? 0.6 + 0.8 * full : 0);
        const ah = lerp(ar.a0, ar.a1, w);
        A(ar.hd, 'cx', (CXr + RR * Math.cos(ah)).toFixed(1)); A(ar.hd, 'cy', (CYr + RR * Math.sin(ah)).toFixed(1)); vis(ar.hd, w > 0 && w < 1 ? 1 : 0);
      });
      put(selfL, CXr, CYr + RR + 58, pop(t, T1.self + 0.1), 0.5, 0.5);
      const oo = pop(t, T1.orch - 0.1);
      put(orch, 64, 664, oo); vis(halo, oo * (0.7 + 0.3 * Math.sin(3 * t))); put(oT, 172, 676, oo); put(oM, 172, 716, pop(t, T1.meas - 0.15));
      S(om, 'color', t > T1.meas ? '#fff' : 'rgba(255,255,255,.6)'); S(oc, 'color', t > T1.coord ? '#fff' : 'rgba(255,255,255,.6)');
      vis(link, oo * 0.85);
      put(schW, 522, 30, pop(t, T1.prof - 0.3), 1, 0);
    });
    STEPS.forEach(([, , tc]) => sfx(tc, 'ui_tick', { db_offset: -9 }));
    sfx(T1.self + 0.05, 'glass_tick', { variant: 2, db_offset: -7 });
  }
  // -- G02: target T = a region of code; X_T ⊆ X; AlphaEvolve (the user marks the code) vs the agent picks its own T
  const codeObj = (parent, w, nLines, o = {}) => {
    const box = el('div', '', parent, { position: 'absolute', left: '0', top: '0', width: w + 'px', height: (o.h ?? 26 * nLines + 34) + 'px', borderRadius: '16px', background: 'rgba(255,255,255,.055)', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.12)' });
    const LW = [0.62, 0.48, 0.7, 0.4, 0.66, 0.55, 0.36, 0.6, 0.5, 0.44, 0.68, 0.52];
    const IND = [0, 1, 1, 0, 1, 2, 2, 1, 0, 1, 1, 0];
    const bars = [];
    for (let i = 0; i < nLines; i++) {
      const y = 18 + i * 26;
      el('div', '', box, { position: 'absolute', left: '14px', top: y - 2 + 'px', font: '500 15px/1 GMono', color: 'rgba(255,255,255,.28)' }).textContent = String(i + 1).padStart(2, ' ');
      bars.push(el('div', '', box, { position: 'absolute', left: 52 + IND[i % 12] * 26 + 'px', top: y + 'px', width: ((w - 90) * LW[i % 12] - IND[i % 12] * 26).toFixed(0) + 'px', height: '10px', borderRadius: '5px', background: 'rgba(255,255,255,.30)' }));
    }
    return { box, bars, lineY: i => 18 + i * 26 };
  };
  {
    const k2 = H(Lt, '§2.2 · TARGET', { font: '650 19px/1 GSans', letterSpacing: '.12em', color: 'rgba(255,255,255,.78)' });
    const t2 = H(Lt, `target ${kx('T', 46)}`, { font: '720 46px/1 GSans' });
    const code = codeObj(Lt, 484, 11);
    const reg = el('div', '', code.box, { position: 'absolute', left: '8px', top: code.lineY(3) - 9 + 'px', width: '468px', height: 4 * 26 + 2 + 'px', borderRadius: '10px', background: 'rgba(48,209,220,.13)', boxShadow: `inset 0 0 0 2px ${APPLE.teal}, 0 0 24px rgba(48,209,220,.35)` });
    const regT = H(Lt, kx('T', 34), { color: APPLE.teal });
    const regF = H(Lt, 'e.g. a single function', { font: '600 22px/1 GSans', color: '#bff3f7' });
    const aeBox = el('div', '', code.box, { position: 'absolute', left: '6px', top: code.lineY(8) - 9 + 'px', width: '472px', height: 3 * 26 + 2 + 'px', borderRadius: '10px', boxShadow: `inset 0 0 0 2px ${APPLE.orange}`, background: 'rgba(255,159,10,.08)' });
    const aeB = [H(code.box, '▸ begin', { font: '650 22px/1 GMono', color: APPLE.orange }), H(code.box, '◂ end', { font: '650 22px/1 GMono', color: APPLE.orange })];
    const user = img(Lt, IC.user, 74);
    const agent = img(Lt, IC.robot, 70);
    // X_T ⊆ X : a flat lattice of states; the ones reachable by changing code only inside T light up
    const lat = svgIn(Lt, 556, 790);
    const LX = 12, LY = 4, dots = [];
    const inT = (i, j) => Math.hypot((i - 3.6) / 2.6, (j - 1.6) / 1.5) < 1;
    for (let j = 0; j < LY; j++) for (let i = 0; i < LX; i++) dots.push({ i, j, c: sv('circle', { cx: 58 + i * 40, cy: 540 + j * 36, r: 5.5, fill: 'rgba(205,220,255,.55)' }, lat), t: inT(i, j) });
    const hull = sv('ellipse', { cx: 58 + 3.6 * 40, cy: 540 + 1.6 * 36, rx: 2.6 * 40 + 12, ry: 1.5 * 36 + 12, fill: 'rgba(48,209,220,.10)', stroke: APPLE.teal, 'stroke-width': 2, 'stroke-dasharray': '6 6' }, lat);
    lat.insertBefore(hull, lat.firstChild);
    const xl = H(Lt, `${kx('\\mathcal{X}_T \\subseteq \\mathcal{X}', 34)}`, {});
    const xs = H(Lt, 'reachable by changing code only inside <i>T</i>', { font: '550 22px/1.2 GSans', color: 'rgba(255,255,255,.82)' });
    const cA = H(Lt, `<span style="color:${APPLE.orange}">AlphaEvolve</span> · the user marks the code`, { font: '600 22px/1 GSans' });
    const cB = H(Lt, `<span style="color:${APPLE.teal}">DuoDiscover</span> · each agent picks its own target`, { font: '600 22px/1 GSans' });
    const strike = el('div', '', cA, { position: 'absolute', left: '0', top: '50%', height: '2px', width: '0%', background: 'rgba(255,255,255,.75)' });
    const schT = H(Lt, 'schematic · §2.2', { font: '600 18px/1 GSans', color: 'rgba(255,255,255,.72)' });
    on(t => {
      if (t < tSwap || t > at('G03', 'Each agent') + 0.2) return;
      put(k2, 38, 36, 1); put(t2, 38, 66, pop(t, T1.T - 0.15));
      put(code.box, 36, 128, pop(t, T1.T));
      const ru = p(t, T1.region - 0.05, T1.region + 0.45, ease.outQuart);
      vis(reg, ru); S(reg, 'transform', `scaleY(${lerp(0.4, 1, ru).toFixed(3)})`);
      put(regT, 20, 128 + code.lineY(3) + 44, ru, 0.5, 0.5);
      const fu = p(t, T1.func - 0.05, T1.func + 0.35);
      put(regF, 500, 128 + code.lineY(3) - 22, fu * (1 - p(t, T1.not - 0.2, T1.not + 0.2)), 1, 1);
      code.bars.forEach((b, i) => { if (i >= 3 && i <= 6) S(b, 'background', ru > 0.5 ? 'rgba(160,240,246,.62)' : 'rgba(255,255,255,.30)'); });
      // X_T
      const xo = p(t, T1.XT - 0.1, T1.XT + 0.4);
      vis(lat, xo);
      dots.forEach((d, n) => { const lit = d.t ? p(t, T1.only + 0.05 * n % 0.6, T1.only + 0.35 + 0.05 * n % 0.6) : 0; A(d.c, 'fill', lit > 0.5 ? APPLE.teal : 'rgba(205,220,255,.5)'); A(d.c, 'r', (5.5 + 1.8 * lit).toFixed(2)); });
      vis(hull, p(t, T1.reach - 0.1, T1.reach + 0.3));
      put(xl, 38, 498, xo, 0, 1); put(xs, 38, 676, p(t, T1.reach - 0.05, T1.reach + 0.3));
      // AlphaEvolve: the user marks the code with begin / end markers  ->  here the agent picks its own target
      const ae = p(t, T1.not - 0.05, T1.not + 0.35), mk = p(t, T1.mark - 0.05, T1.mark + 0.3, ease.outQuart), off = p(t, T1.here, T1.here + 0.45);
      put(user, 556 - 36 - 74, 128 + 4, ae * (1 - 0.75 * off));
      vis(aeBox, mk * (1 - 0.8 * off)); vis(aeB[0], mk * (1 - 0.8 * off)); vis(aeB[1], mk * (1 - 0.8 * off));
      put(aeB[0], 468, code.lineY(8) + 5, mk * (1 - 0.8 * off), 1, 0.5); put(aeB[1], 468, code.lineY(10) + 5, mk * (1 - 0.8 * off), 1, 0.5);
      put(cA, 38, 718, ae); S(strike, 'width', `${(100 * off).toFixed(1)}%`);
      put(agent, 556 - 36 - 70, 128 + code.lineY(3) + 8, p(t, T1.own - 0.15, T1.own + 0.25));
      put(cB, 38, 752, p(t, T1.own - 0.1, T1.own + 0.3)); put(schT, 522, 30, 1, 1, 0);
      S(reg, 'boxShadow', `inset 0 0 0 2px ${APPLE.teal}, 0 0 ${(24 + 26 * p(t, T1.own, T1.own + 0.4) * (1 - p(t, T1.own + 0.6, T1.own + 1.4))).toFixed(1)}px rgba(48,209,220,.45)`);
    });
    sfx(T1.region, 'glass_tick', { db_offset: -6 }); sfx(T1.only, 'ui_tick', { db_offset: -8 }); sfx(T1.mark, 'ui_tick', { variant: 2, db_offset: -8 }); sfx(T1.own, 'glass_tick', { variant: 3, db_offset: -6 });
  }

  // ================================================================== G03 · hero: Amdahl as 2.5D blocks
  const T3 = {
    a: at('G03', 'Each agent'), guess: at('G03', 'estimates'), share: at('G03', 'share'), wT: at('G03', 'w sub T'), amd: at('G03', 'Amdahl'), most: at('G03', 'ceiling speedup'),
    frac: at('G03', 'one over'), p20: at('G03', '20 percent'), max: at('G03', 'caps out'), v: at('G03', '1.25 times'),
  };
  const RIGHT2 = { l: 640, t: 150, r: 1900, b: 940 };
  flight(T3.a - 0.35, T3.a + 0.65, F(B4, [40, 100, 555, 220], { l: 60, t: 140, r: 1860, b: 945 }), 4);   // the page fills the frame behind the hero
  const H3a = T3.a + 0.25, H3b = st('G04') + 0.05;
  hero(H3a, H3b);
  REFS.push([T3.a, 'p.4 · §2.2 · Amdahl’s law']);
  const RS3 = await strip([56, 80.5, 540, 145.6], 331, 104, 2.6, T3.a + 0.1, H3b);
  rd(RS3, 'agent also writes down a rough guess, 𝑤𝑇∈[0, 1], of what share of the true score the target region might be responsible for.', T3.a + 0.2, T3.amd - 0.15);
  rd(RS3, 'by Amdahl’s law', T3.amd, T3.amd + 0.7);
  rd(RS3, 'the overall score could improve by at most a factor of 1/(1 −𝑤𝑇)', T3.most - 0.1, T3.p20 - 0.2);
  rd(RS3, 'a region that is responsible for 20% of the score cannot buy more than 1.25×).', T3.p20, en('G03') - 0.1);
  {
    const L = el('div', '', scr, { position: 'absolute', inset: '0', pointerEvents: 'none' });
    const svg = svgIn(L, 1920, 1080);
    const defs = sv('defs', {}, svg);
    const grad = (id, c0, c1) => { const g = sv('linearGradient', { id, x1: 0, y1: 0, x2: 0, y2: 1 }, defs); sv('stop', { offset: 0, 'stop-color': c0 }, g); sv('stop', { offset: 1, 'stop-color': c1 }, g); return `url(#${id})`; };
    const gF = grad('m2dAmGf', '#8e93a3', '#5d6170'), gT = grad('m2dAmGt', '#5ee6ef', '#1fb2be');
    const X0 = 230, X1 = 1690, Y = 448, HH = 128, DX = 58, DY = -38, XS = X0 + 0.8 * (X1 - X0);
    const face = (fill, op = 1) => sv('polygon', { fill, opacity: op }, svg);
    const gray = { top: face('#b7bccb'), front: face(gF), side: face('#4a4e5b') }, grayR = { top: face('#b7bccb'), front: face(gF), side: face('#4a4e5b') };
    const teal = { top: face('#a6f3f7'), front: face(gT), side: face('#159aa5') };
    const ghost = sv('rect', { fill: 'none', stroke: 'rgba(160,240,246,.7)', 'stroke-width': 2.5, 'stroke-dasharray': '9 8', rx: 4 }, svg);
    const shadow = sv('ellipse', { fill: 'rgba(0,0,0,.35)' }, svg);
    svg.insertBefore(shadow, svg.firstChild);
    const box3 = (f, x0, x1, h, sideOn) => {
      const yT = Y + HH - h;
      A(f.front, 'points', `${x0},${yT} ${x1},${yT} ${x1},${Y + HH} ${x0},${Y + HH}`);
      A(f.top, 'points', `${x0},${yT} ${x0 + DX},${yT + DY} ${x1 + DX},${yT + DY} ${x1},${yT}`);
      A(f.side, 'points', `${x1},${yT} ${x1 + DX},${yT + DY} ${x1 + DX},${Y + HH + DY} ${x1},${Y + HH}`);
      vis(f.side, sideOn ? 1 : 0);
    };
    const brk = sv('path', { fill: 'none', stroke: 'rgba(255,255,255,.75)', 'stroke-width': 2 }, svg);
    const brk2 = sv('path', { fill: 'none', stroke: APPLE.teal, 'stroke-width': 2.2 }, svg);
    const lTrue = H(L, 'true score', { font: '650 26px/1 GSans', color: 'rgba(255,255,255,.92)' });
    const lRest = H(L, `${kx('1-w_T')}<span class="v" style="margin-left:12px;font:800 30px GNum"></span>`, { font: '600 30px/1 GSans' });
    const lW = H(L, `${kx('w_T')}<span class="v" style="margin-left:10px;font:800 30px GNum;color:${APPLE.teal}"></span>`, { font: '600 30px/1 GSans', color: '#bff3f7' });
    const lWs = H(L, 'share of the true score from <i>T</i>', { font: '550 22px/1 GSans', color: 'rgba(191,243,247,.85)' });
    const [vRest, vW] = [lRest.querySelector('.v'), lW.querySelector('.v')];
    vRest.textContent = '= 80%'; vW.textContent = '= 20%';
    const lInf = H(L, '<i>T</i> made infinitely fast', { font: '600 22px/1 GSans', color: '#bff3f7' });
    const amd = H(L, '<span class="gchip" style="font-size:22px"><i style="background:#fff"></i>Amdahl’s law</span>');
    const fml = H(L, `<span class="f1">${tex('\\text{speedup}\\;\\le')}</span>&nbsp;<span class="f2">${tex('\\dfrac{1}{1-w_T}')}</span>`, { font: '600 64px/1 GSans' });
    fml.querySelectorAll('.katex').forEach(k => { k.style.fontSize = '64px'; });
    const [f1, f2] = [fml.querySelector('.f1'), fml.querySelector('.f2')];
    const big = H(L, '≤ 1.25×', { font: '800 132px/1 GNum', color: APPLE.teal, textShadow: '0 0 40px rgba(48,209,220,.55), 0 4px 24px rgba(0,0,0,.4)' });
    const bigS = H(L, `= 1 / 0.8 &nbsp;·&nbsp; <span style="opacity:.8">w<sub>T</sub> = 20%</span>`, { font: '650 26px/1 GSans', color: '#bff3f7' });
    const sch = H(L, 'schematic · bar length = share of the true score', { font: '600 18px/1 GSans', color: 'rgba(255,255,255,.72)' });
    on(t => {
      const o = env(t, H3a + 0.1, H3b + 0.05, 0.35, 0.4);
      vis(L, o); if (o <= 0) return;
      const rise = p(t, H3a + 0.2, H3a + 1.0, ease.outQuart), h = HH * rise;
      const lit = p(t, T3.wT - 0.1, T3.wT + 0.4, ease.out), sq = p(t, T3.most, T3.most + 1.0, ease.inOut);
      const xe = lerp(X1, XS, sq), gone = sq >= 0.999;
      box3(gray, X0, XS, h, gone);
      box3(grayR, XS, Math.max(XS + 0.5, xe), h, !gone); box3(teal, XS, Math.max(XS + 0.5, xe), h, !gone);
      for (const f of Object.values(grayR)) vis(f, gone ? 0 : 1 - lit);
      for (const f of Object.values(teal)) vis(f, gone ? 0 : lit);
      vis(gray.side, gone ? 1 : 0);
      const gh = p(t, T3.most + 0.2, T3.most + 0.6);
      vis(ghost, gh); A(ghost, 'x', XS); A(ghost, 'y', Y + HH - h); A(ghost, 'width', X1 - XS); A(ghost, 'height', h);
      A(shadow, 'cx', ((X0 + lerp(X1, XS, sq)) / 2 + 30).toFixed(1)); A(shadow, 'cy', Y + HH + 30); A(shadow, 'rx', ((lerp(X1, XS, sq) - X0) / 2 + 40).toFixed(1)); A(shadow, 'ry', 18); vis(shadow, rise * 0.8);
      // bracket under the whole bar: "true score"; bracket over the grey after the squeeze: 1 - w_T
      const bU = p(t, T3.share - 0.1, T3.share + 0.4), yb = Y + HH + 46;
      A(brk, 'd', `M${X0},${yb - 12} L${X0},${yb} L${lerp(X0, X1, bU)},${yb} L${lerp(X0, X1, bU)},${yb - 12}`); vis(brk, bU * (1 - p(t, T3.most, T3.most + 0.5)));
      put(lTrue, (X0 + X1) / 2, yb + 16, bU * (1 - p(t, T3.most, T3.most + 0.5)), 0.5, 0);
      const r2 = p(t, T3.most + 0.6, T3.most + 1.1), yb2 = Y + HH + 46;
      A(brk2, 'd', `M${X0},${yb2 - 12} L${X0},${yb2} L${XS},${yb2} L${XS},${yb2 - 12}`); vis(brk2, r2);
      put(lRest, (X0 + XS) / 2, Y - 64, Math.max(r2, p(t, T3.wT, T3.wT + 0.4)), 0.5, 1);
      S(vRest, 'opacity', p(t, T3.p20 - 0.05, T3.p20 + 0.3).toFixed(3)); S(vW, 'opacity', p(t, T3.p20 - 0.05, T3.p20 + 0.3).toFixed(3));
      put(lW, XS + (X1 - XS) / 2 + 20, Y - 64, lit, 0.5, 1); put(lWs, XS + (X1 - XS) / 2 + 20, Y - 22, lit * (1 - p(t, T3.most, T3.most + 0.4)), 0.5, 1);
      put(lInf, XS + (X1 - XS) / 2 + 20, Y + HH + 70, p(t, T3.most + 0.3, T3.most + 0.7) * (1 - p(t, T3.max - 0.3, T3.max)), 0.5, 0);
      put(amd, 230, 700, p(t, T3.amd - 0.1, T3.amd + 0.3));
      const fo = p(t, T3.most - 0.1, T3.most + 0.35);
      put(fml, 230, 760, fo); S(f2, 'opacity', p(t, T3.frac - 0.1, T3.frac + 0.35).toFixed(3));
      S(f2, 'textShadow', t > T3.max ? `0 0 ${(16 * p(t, T3.max, T3.max + 0.4)).toFixed(1)}px rgba(48,209,220,.8)` : 'none');
      const bo = p(t, T3.max - 0.05, T3.max + 0.35, ease.outQuart);
      put(big, 1690, 700, bo, 1, 0, lerp(0.86, 1, clamp(spring(t - T3.max + 0.05, 1.9, 0.78))));
      put(bigS, 1690, 852, p(t, T3.v + 0.2, T3.v + 0.55), 1, 0);
      put(sch, 1880, 1024 - 70, p(t, H3a + 0.6, H3a + 1.1), 1, 1);
    });
    sfx(H3a + 0.25, 'paper_slide', { db_offset: -8 }); sfx(T3.wT, 'glass_tick', { db_offset: -6 }); sfx(T3.most + 0.1, 'whoosh_soft', { db_offset: -9 });
    sfx(T3.max, 'lock_in', { variant: 2, db_offset: -6 });
  }

  // ================================================================== G04–G05 · page right + panel left: the yardstick
  const T4 = {
    gT: at('G04', 'g sub T'), script: at('G04', 'scoring script'), ret: at('G04', 'returning'), flag: at('G04', 'correctness flag'), cost: at('G04', 'at cost'), cg: at('G04', 'c sub g'),
    ll: at('G04', 'much lower'), cf: at('G04', 'than c sub f'), orc: at('G04', 'orchestrator'), ratio: at('G04', 'ratio'), give: at('G04', 'so the agent'), keep: at('G04', 'keep it'),
    abs: at('G05', 'absolute scale'), track: at('G05', 'match f'), order: at('G05', 'ranking'), two: at('G05', 'differences'), dg: at('G05', 'g sub T'), same: at('G05', 'same sign'), df: at('G05', 'differences in f'),
  };
  cam.move(st('G04') - 0.35, st('G04') + 0.85, F(B4, [56, 140, 540, 232], RIGHT2), ease.inOut);
  cam.move(st('G05') - 0.35, st('G05') + 0.75, F(B4, [56, 196, 540, 262], RIGHT2), ease.inOut);
  read(B4, 'We denote a yardstick for 𝑇by 𝑔𝑇: X𝑇→ℝ∪{⊥}, a scorer that is much cheaper to run than the true evaluation, 𝑐𝑔≪𝑐𝑓. The agent writes this as a script that returns a score and a correctness flag.', st('G04') + 0.1, T4.orc - 0.1, { until, fend: en('G04') + 0.1 });
  read(B4, 'The orchestrator measures how cheap a yardstick is as the ratio 𝑟= 𝑐𝑓/𝑐𝑔of the two costs, and passes it back to the agent, which decides whether to keep it.', T4.orc, en('G04') - 0.1, { until, focus: false });
  read(B4, 'The absolute value of a yardstick does not need to track 𝑓, only the order it puts edits in', st('G05') + 0.05, T4.two - 0.15, { until, fend: en('G05') + 0.1 });
  read(B4, 'For two edits 𝑥, 𝑥′ ∈X𝑇, we want', T4.two - 0.05, T4.dg - 0.1, { until, focus: false });
  read(B4, [[62.4, 238.5, 254.7, 260.5]], T4.dg, en('G05') - 0.1, { until, focus: false, loupe: false });
  const P4 = card([34, 150, 560, 790], st('G04') - 0.2, st('G06') - 0.05);
  const Ly = el('div', '', P4.lay, { position: 'absolute', inset: '0' }), Lr = el('div', '', P4.lay, { position: 'absolute', inset: '0' });
  const tSw4 = st('G05') - 0.2;
  on(t => { vis(Ly, 1 - p(t, tSw4, tSw4 + 0.3)); vis(Lr, p(t, tSw4 + 0.15, tSw4 + 0.45)); S(Lr, 'transform', `translateY(${lerp(16, 0, p(t, tSw4 + 0.15, tSw4 + 0.6, ease.outQuart)).toFixed(1)}px)`); });
  {
    const k = H(Ly, '§2.2 · YARDSTICK', { font: '650 19px/1 GSans', letterSpacing: '.12em', color: 'rgba(255,255,255,.78)' });
    const ti = H(Ly, `yardstick ${kx('g_T', 46)}`, { font: '720 46px/1 GSans', color: '#fff' });
    const def = H(Ly, kx('g_T:\\mathcal{X}_T\\to\\mathbb{R}\\cup\\{\\bot\\}', 34), {});
    // the script: Figure 2's yardstick sheet -> a score and a correctness flag
    const doc = img(Ly, IC.ydoc, 74), arrow = H(Ly, '→', { font: '600 34px/1 GSans', color: 'rgba(255,255,255,.7)' });
    const sc = H(Ly, `<span class="gchip" style="font-size:22px"><i style="background:${APPLE.teal}"></i>score</span>`), fl = H(Ly, `<span class="gchip" style="font-size:22px"><i style="background:${APPLE.green}"></i>correctness flag ✓</span>`);
    const scL = H(Ly, 'a script the agent writes', { font: '550 22px/1 GSans', color: 'rgba(255,255,255,.75)' });
    // c_g ≪ c_f : two cost bars
    const rowG = H(Ly, `${kx('c_g')}<span style="margin-left:10px;font:550 22px GSans;opacity:.8">yardstick</span>`, { font: '600 28px/1 GSans', color: '#bff3f7' });
    const rowF = H(Ly, `${kx('c_f')}<span style="margin-left:10px;font:550 22px GSans;opacity:.8">true evaluation</span>`, { font: '600 28px/1 GSans', color: '#ffd08a' });
    const barG = el('div', '', Ly, { position: 'absolute', left: '40px', top: '446px', height: '16px', width: '0px', borderRadius: '8px', background: APPLE.teal, boxShadow: `0 0 16px ${APPLE.teal}` });
    const barF = el('div', '', Ly, { position: 'absolute', left: '40px', top: '526px', height: '16px', width: '0px', borderRadius: '8px', background: APPLE.orange, boxShadow: `0 0 16px ${APPLE.orange}` });
    const ll = H(Ly, kx('c_g \\ll c_f', 40), {});
    // r = c_f / c_g measured by the orchestrator, passed back to the agent, who decides whether to keep it
    const orch = img(Ly, IC.orch, 78), rr = H(Ly, kx('r = c_f / c_g', 34), { color: '#e6c8ff' });
    const bot = img(Ly, IC.robot, 70);
    const keep = H(Ly, `<span class="gchip" style="font-size:22px"><i style="background:${APPLE.green}"></i>keep?</span>`);
    const svg = svgIn(Ly, 560, 790);
    const pass = sv('path', { d: 'M300,676 C350,676 380,676 420,676', fill: 'none', stroke: APPLE.purple, 'stroke-width': 3, 'stroke-linecap': 'round' }, svg);
    const passH = sv('polygon', { points: '420,668 434,676 420,684', fill: APPLE.purple }, svg);
    on(t => {
      if (t < st('G04') - 0.3 || t > tSw4 + 0.4) return;
      put(k, 38, 36, pop(t, st('G04') - 0.1)); put(ti, 38, 66, pop(t, st('G04')));
      put(def, 38, 134, pop(t, T4.gT - 0.1));
      const s0 = pop(t, T4.script - 0.1);
      put(doc, 40, 210, s0); put(scL, 40, 330, s0); put(arrow, 132, 236, pop(t, T4.ret - 0.1));
      put(sc, 182, 222, pop(t, T4.ret)); put(fl, 182, 270, pop(t, T4.flag - 0.1));
      put(rowG, 40, 404, pop(t, T4.cg - 0.1)); put(rowF, 40, 484, pop(t, T4.cf - 0.15));
      S(barG, 'width', `${(22 * p(t, T4.cg, T4.cg + 0.25)).toFixed(1)}px`);
      S(barF, 'width', `${(470 * p(t, T4.cf - 0.05, T4.cf + 0.8, ease.out)).toFixed(1)}px`);
      vis(barG, pop(t, T4.cg - 0.1)); vis(barF, pop(t, T4.cf - 0.15));
      put(ll, 520, 416, pop(t, T4.ll - 0.1), 1, 0);
      const oo = pop(t, T4.orc - 0.1);
      put(orch, 40, 636, oo); put(rr, 132, 676, pop(t, T4.ratio - 0.1), 0, 0.5);
      const pu = p(t, T4.give - 0.05, T4.give + 0.45, ease.inOut);
      vis(pass, pu > 0 ? 1 : 0); A(pass, 'stroke-dasharray', `${(120 * pu).toFixed(1)} 400`); vis(passH, p(t, T4.give + 0.35, T4.give + 0.45));
      put(bot, 440, 640, pop(t, T4.give - 0.1)); put(keep, 474, 724, pop(t, T4.keep), 0.5, 0, 1 + 0.06 * Math.sin(Math.PI * p(t, T4.keep, T4.keep + 0.5)));
    });
    sfx(T4.cg, 'ui_tick', { db_offset: -8 }); sfx(T4.cf, 'whoosh_soft', { db_offset: -10 }); sfx(T4.ratio, 'glass_tick', { db_offset: -6 }); sfx(T4.keep, 'ui_tick', { variant: 2, db_offset: -8 });
  }
  {
    // G05: only the order matters — the two rulers, then sign(g_T(x) − g_T(x′)) = sign(f(x) − f(x′))
    const k = H(Lr, '§2.2 · ONLY THE ORDER', { font: '650 19px/1 GSans', letterSpacing: '.12em', color: 'rgba(255,255,255,.78)' });
    const ti = H(Lr, 'same order, not same value', { font: '720 38px/1.1 GSans' });
    const svg = svgIn(Lr, 560, 790);
    const RUL = [['f', APPLE.orange, 300, 0.42, 0.7], ['g_T', APPLE.teal, 470, 0.14, 0.86]];
    const X0 = 96, X1 = 520;
    const rows = RUL.map(([nm, col, y, a1, a2]) => {
      const ln = sv('line', { x1: X0, y1: y, x2: X1, y2: y, stroke: col, 'stroke-width': 3, 'stroke-linecap': 'round' }, svg);
      const ticks = [];
      for (let i = 0; i <= 10; i++) ticks.push(sv('line', { x1: lerp(X0, X1, i / 10), y1: y - (i % 5 ? 7 : 13), x2: lerp(X0, X1, i / 10), y2: y, stroke: col, 'stroke-width': 2, opacity: 0.6 }, svg));
      const d1 = sv('circle', { cx: lerp(X0, X1, a1), cy: y, r: 11, fill: '#fff' }, svg), d2 = sv('circle', { cx: lerp(X0, X1, a2), cy: y, r: 11, fill: '#fff' }, svg);
      const ar = sv('path', { d: `M${lerp(X0, X1, a1) + 18},${y + 30} L${lerp(X0, X1, a2) - 18},${y + 30}`, stroke: col, 'stroke-width': 3.5, fill: 'none', 'stroke-linecap': 'round' }, svg);
      const ah = sv('polygon', { points: `${lerp(X0, X1, a2) - 18},${y + 22} ${lerp(X0, X1, a2) - 4},${y + 30} ${lerp(X0, X1, a2) - 18},${y + 38}`, fill: col }, svg);
      const lab = H(Lr, kx(nm, 34), { color: col }), l1 = H(Lr, kx("x'", 26)), l2 = H(Lr, kx('x', 26));
      return { y, a1, a2, ln, ticks, d1, d2, ar, ah, lab, l1, l2 };
    });
    const guide = sv('line', { stroke: 'rgba(255,255,255,.5)', 'stroke-width': 1.5, 'stroke-dasharray': '5 6' }, svg);
    const diff = H(Lr, 'different absolute values', { font: '550 22px/1 GSans', color: 'rgba(255,255,255,.8)' });
    const same = H(Lr, 'same order ✓', { font: '700 24px/1 GSans', color: APPLE.green });
    const fm = H(Lr, `${tex('\\operatorname{sign}\\big(')}<span class="a">${tex("g_T(x)-g_T(x')")}</span>${tex('\\big)=\\operatorname{sign}\\big(')}<span class="b">${tex("f(x)-f(x')")}</span>${tex('\\big)')}`, { font: '600 25px/1 GSans' });
    fm.querySelectorAll('.katex').forEach(e => { e.style.fontSize = '25px'; });
    const [fa, fb] = [fm.querySelector('.a'), fm.querySelector('.b')];
    const sch = H(Lr, 'schematic', { font: '600 18px/1 GSans', color: 'rgba(255,255,255,.72)' });
    on(t => {
      if (t < tSw4 || t > st('G06')) return;
      put(k, 38, 36, 1); put(ti, 38, 66, pop(t, st('G05') - 0.15));
      rows.forEach((r, i) => {
        const o = p(t, T4.abs - 0.2 + i * 0.25, T4.abs + 0.2 + i * 0.25);
        for (const e of [r.ln, r.d1, r.d2, ...r.ticks]) vis(e, o);
        put(r.lab, 40, r.y, o, 0, 0.5);
        put(r.l1, lerp(X0, X1, r.a1), r.y - 22, o, 0.5, 1); put(r.l2, lerp(X0, X1, r.a2), r.y - 22, o, 0.5, 1);
        const ao = p(t, (i ? T4.dg : T4.df) - 0.1, (i ? T4.dg : T4.df) + 0.35);
        A(r.ar, 'stroke-dasharray', `${(400 * ao).toFixed(1)} 600`); vis(r.ar, ao > 0 ? 1 : 0); vis(r.ah, p(t, (i ? T4.dg : T4.df) + 0.25, (i ? T4.dg : T4.df) + 0.4));
      });
      const go = p(t, T4.track - 0.1, T4.track + 0.3) * (1 - p(t, T4.order, T4.order + 0.4));
      const xg = lerp(X0, X1, 0.42); A(guide, 'x1', xg); A(guide, 'x2', xg); A(guide, 'y1', 280); A(guide, 'y2', 490); vis(guide, go);
      put(diff, 300, 384, go, 0.5, 0.5);
      put(same, 300, 384, p(t, T4.order - 0.05, T4.order + 0.3) * (1 - p(t, T4.dg - 0.2, T4.dg)) + p(t, T4.same, T4.same + 0.3), 0.5, 0.5);
      put(fm, 280, 620, p(t, T4.two - 0.2, T4.two + 0.25), 0.5, 0.5);
      S(fa, 'color', t > T4.dg ? APPLE.teal : ''); S(fb, 'color', t > T4.df ? APPLE.orange : '');
      S(fm, 'textShadow', t > T4.same ? `0 0 ${(14 * p(t, T4.same, T4.same + 0.4)).toFixed(1)}px rgba(48,209,88,.6)` : 'none');
      put(sch, 522, 762, 1, 1, 1);
    });
    sfx(T4.dg, 'ui_tick', { db_offset: -8 }); sfx(T4.same, 'success_soft', { db_offset: -9 });
  }

  // ================================================================== G06 · four kinds of yardstick (Appendix F.2, Table 15)
  const T6 = { all: st('G06'), kinds: at('G06', 'four families'), k1: at('G06', 'reduced'), k1b: at('G06', 'precision'), k2: at('G06', 'profiling'), k3: at('G06', 'relevant test'), k4: at('G06', 'static') };
  const T7 = {
    cod: at('G07', 'Co-discovery'), tg: at('G07', 'target'), ys: at('G07', 'yardstick'), tog: at('G07', 'together'), can: at('G07', 'actionable'), cheap: at('G07', 'cheap'),
    corr: at('G07', 'correlated'), tval: at('G07', 'exists'), chg: at('G07', 'only matters'), yuse: at('G07', 'moves f'),
  };
  const H6a = st('G06') - 0.35, H7b = st('G08') + 0.2;
  hero(H6a, H7b);
  cam.move(H6a + 0.05, st('G06') + 0.6, F(B4, [40, 210, 555, 330], { l: 60, t: 140, r: 1860, b: 945 }), ease.inOut);   // page fills the frame under the hero
  const K6end = en('G06') + 1.5;
  {
    const head = H(scr, 'four kinds of yardstick', { font: '720 46px/1 GSans', textShadow: '0 4px 24px rgba(0,0,0,.4)' });
    const src = H(scr, 'Appendix F.2 · Table 15 · “Scores a candidate on”', { font: '600 19px/1 GSans', color: 'rgba(255,255,255,.75)' });
    const leg = H(scr, 'faster than a true evaluation (Table 15): <span style="color:#fff">SOL-Exec kernels</span> · <span style="color:#fff">SWE-fficiency tasks</span> &nbsp;·&nbsp; objects schematic', { font: '600 20px/1 GSans', color: 'rgba(255,255,255,.75)' });
    on(t => { put(head, 960, 214, pop(t, T6.all - 0.15, st('G07') + 0.1), 0.5, 1); put(src, 960, 230, pop(t, T6.all, st('G07') + 0.1), 0.5, 0); put(leg, 960, 826, pop(t, T6.k4 + 0.4, K6end), 0.5, 0); });
    const KIND = [
      ['Reduced inputs', 'smaller or low-precision inputs', 'fewer elements or lower bit-width', '63×', '20×', T6.k1],
      ['Profiling harness', 'an isolated hot loop', 'microbenchmark of one hot region', '28×', '11×', T6.k2],
      ['Filtered test subsuite', 'tests on the changed code', 'only affected test cases', '78×', '31×', T6.k3],
      ['Static cost model', 'instruction or memory counts', 'analytical static estimate', '89×', '52×', T6.k4],
    ];
    KIND.forEach(([name, on_, note, fk, fr, tc], i) => {
      const x = 74 + i * 448, W = 424, Y0 = 330;
      const c = card([x, Y0, W, 470], T6.kinds + i * 0.1, K6end + 0.3, { r: 30 });
      const idx = H(c.lay, String(i + 1), { font: '200 150px/1 GNum', color: 'rgba(255,255,255,.16)' });
      const g = svgIn(c.lay, W, 240);
      const nm = H(c.lay, name, { font: '720 30px/1 GSans' });
      const sub = H(c.lay, on_, { font: '550 22px/1 GSans', color: 'rgba(255,255,255,.8)' });
      const z = H(c.lay, note, { font: '550 20px/1 GSans', color: 'rgba(255,255,255,.68)' });
      const fast = H(c.lay, `<span style="font:800 32px GNum">${fk}</span><span style="opacity:.55;margin:0 8px">·</span><span style="font:800 32px GNum">${fr}</span><span style="font:600 21px GSans;opacity:.78;margin-left:10px">faster</span>`, { font: '600 24px/1 GSans', color: '#bff3f7' });
      put(nm, 28, 262); put(sub, 28, 306); put(z, 28, 342); put(fast, 28, 404);
      for (const e of [nm, sub, z, fast]) vis(e, 0);
      const draws = [];
      if (i === 0) {          // smaller grid, then fewer colour levels (low precision)
        const cells = [];
        for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) cells.push({ a, b, r: sv('rect', { rx: 3, fill: '#fff' }, g) });
        draws.push(t => {
          const sh = p(t, tc + 0.05, tc + 0.6, ease.inOut), q = p(t, T6.k1b, T6.k1b + 0.25);
          const N = lerp(8, 4, sh), cs = lerp(20, 30, sh), gap = 4, w = 8 * (cs + gap);
          for (const e of cells) {
            const keepIt = e.a >= 2 && e.a < 6 && e.b >= 2 && e.b < 6;
            const o = keepIt ? 1 : 1 - sh;
            const aa = keepIt ? e.a - 2 * sh : e.a, bb = keepIt ? e.b - 2 * sh : e.b;
            const span = keepIt ? lerp(8, 4, sh) : 8;
            const X = W / 2 - (span * (cs + gap)) / 2 + aa * (cs + gap), Y = 120 - (span * (cs + gap)) / 2 + bb * (cs + gap);
            A(e.r, 'x', X.toFixed(1)); A(e.r, 'y', Y.toFixed(1)); A(e.r, 'width', cs.toFixed(1)); A(e.r, 'height', cs.toFixed(1)); vis(e.r, o);
            const v = (Math.sin(e.a * 0.9 + e.b * 0.6) + 1) / 2, vq = Math.round(v * 2) / 2, vv = lerp(v, vq, q);
            A(e.r, 'fill', `rgb(${Math.round(lerp(30, 160, vv))},${Math.round(lerp(120, 240, vv))},${Math.round(lerp(150, 246, vv))})`);
          }
          void N; void w;
        });
      } else if (i === 1) {   // a code block, the hot loop glows, lifts out into a harness and spins
        const bars = [0.7, 0.5, 0.62, 0.44, 0.58, 0.66, 0.4, 0.55].map((w_, k) => sv('rect', { x: 40 + (k >= 2 && k <= 4 ? 20 : 0), y: 30 + k * 24, width: 200 * w_, height: 10, rx: 5, fill: 'rgba(255,255,255,.32)' }, g));
        const frame = sv('rect', { x: 250, y: 70, width: 150, height: 100, rx: 14, fill: 'rgba(255,159,10,.10)', stroke: APPLE.orange, 'stroke-width': 2.5 }, g);
        const loop = sv('path', { d: 'M325,95 a28,28 0 1 1 -24,14', fill: 'none', stroke: '#ffd08a', 'stroke-width': 4, 'stroke-linecap': 'round' }, g);
        const loopH = sv('polygon', { points: '296,102 304,118 310,101', fill: '#ffd08a' }, g);
        const hot = sv('rect', { x: 32, y: 74, width: 196, height: 70, rx: 10, fill: 'rgba(255,120,40,.18)', stroke: 'rgba(255,140,60,.9)', 'stroke-width': 2 }, g);
        draws.push(t => {
          const h = p(t, tc - 0.05, tc + 0.3), lift = p(t, tc + 0.35, tc + 0.85, ease.inOut);
          vis(hot, h); A(hot, 'transform', `translate(${(lift * 218).toFixed(1)},${(lift * -4).toFixed(1)}) scale(${lerp(1, 0.7, lift).toFixed(3)})`);
          for (let k = 2; k <= 4; k++) A(bars[k], 'fill', h > 0.5 ? 'rgba(255,170,90,.75)' : 'rgba(255,255,255,.32)');
          vis(frame, lift); vis(loop, lift); vis(loopH, lift);
          const ang = lift >= 1 ? (t - tc - 0.85) * 300 : 0;
          A(loop, 'transform', `rotate(${ang.toFixed(1)} 325 120)`); A(loopH, 'transform', `rotate(${ang.toFixed(1)} 325 120)`);
        });
      } else if (i === 2) {   // a changed line -> only the related tests run
        const lines = [0.6, 0.45, 0.7, 0.5, 0.62, 0.4].map((w_, k) => sv('rect', { x: 30, y: 44 + k * 26, width: 130 * w_, height: 10, rx: 5, fill: 'rgba(255,255,255,.3)' }, g));
        const ch = sv('rect', { x: 24, y: 112, width: 120, height: 22, rx: 6, fill: 'rgba(48,209,220,.2)', stroke: APPLE.teal, 'stroke-width': 2 }, g);
        const REL = new Set([2, 3, 8, 9, 15]);
        const tests = [];
        for (let a = 0; a < 6; a++) for (let b = 0; b < 4; b++) tests.push({ k: b * 6 + a, r: sv('rect', { x: 200 + a * 32, y: 50 + b * 34, width: 24, height: 24, rx: 6, fill: 'rgba(255,255,255,.14)' }, g) });
        const ok = REL.size;
        draws.push(t => {
          const u = p(t, tc - 0.05, tc + 0.3);
          vis(ch, u); A(lines[3], 'fill', u > 0.5 ? 'rgba(160,240,246,.8)' : 'rgba(255,255,255,.3)');
          let n = 0;
          for (const e of tests) { const rel = REL.has(e.k); const lt = rel ? p(t, tc + 0.35 + 0.08 * n, tc + 0.55 + 0.08 * n) : 0; if (rel) n++; A(e.r, 'fill', rel ? `rgba(48,209,88,${(0.14 + 0.8 * lt).toFixed(3)})` : `rgba(255,255,255,${(0.14 - 0.07 * p(t, tc + 0.3, tc + 0.7)).toFixed(3)})`); }
          void ok;
        });
      } else {                // instruction / memory counts tally up (no numbers: the paper gives none here)
        const rows = ['instr', 'mem'].map((lb, k) => ({ lb: (() => { const d = sv('text', { x: 36, y: 86 + k * 80, fill: 'rgba(255,255,255,.8)', style: 'font: 600 20px GMono' }, g); d.textContent = lb; return d; })(), ticks: Array.from({ length: 12 }, (_, m) => sv('rect', { x: 120 + m * 22, y: 66 + k * 80, width: 12, height: 28, rx: 3, fill: k ? '#9fc2ff' : '#ffd08a' }, g)) }));
        const sig = sv('text', { x: 36, y: 214, fill: 'rgba(255,255,255,.78)', style: 'font: 600 22px GSans' }, g); sig.textContent = 'static';
        draws.push(t => { rows.forEach((r, k) => r.ticks.forEach((e, m) => vis(e, p(t, tc + 0.1 + k * 0.15 + m * 0.07, tc + 0.18 + k * 0.15 + m * 0.07)))); vis(sig, p(t, tc + 0.9, tc + 1.2)); });
      }
      on(t => {
        if (t < T6.kinds - 0.1 || t > K6end + 0.4) return;
        put(idx, W / 2, 200, 1 - p(t, tc - 0.15, tc + 0.15), 0.5, 0.5);
        vis(g, p(t, tc - 0.2, tc + 0.1));
        if (t < tc - 0.2) return;
        for (const d of draws) d(t);
        vis(nm, p(t, tc - 0.1, tc + 0.25)); vis(sub, p(t, tc, tc + 0.35)); vis(z, p(t, tc + 0.1, tc + 0.45)); vis(fast, p(t, tc + 0.6, tc + 0.9));
      });
      sfx(tc, 'glass_tick', { variant: 1 + i, db_offset: -6 });
    });
  }

  // ================================================================== G07 · hero: co-discovery (target and yardstick chosen together)
  REFS.push([T7.cod, 'p.4 · §2.2 · co-discovery']);
  const RS7a = await strip([56, 259.2, 540, 274.2], 331, 112, 2.6, T7.cod - 0.15, T7.can - 0.05);
  rd(RS7a, 'By co-discovery we mean that the target and the yardstick are chosen together.', T7.cod, T7.tog + 0.35);
  const RS7b = await strip([56, 300.4, 540, 343.4], 331, 100, 2.6, T7.can - 0.05, st('G08') + 0.1);
  rd(RS7b, 'Co-discovery is needed since a target is only valuable if a cheap yardstick that correlates with 𝑓can be built for it,', T7.can, T7.tval + 0.3);
  rd(RS7b, 'while a yardstick is only valuable for a target that can actually change 𝑓.', T7.chg, T7.yuse + 0.35);
  // the docked pair lives on its own layer: it is born in G07 and carried into G08's strip
  const PAIR = el('div', '', scr, { position: 'absolute', left: '0', top: '0', width: '1920px', height: '1080px', pointerEvents: 'none' });
  const pairA = T7.tg - 0.15, pairB = SEC.loop + 0.3;
  const tgt = el('div', '', PAIR, { position: 'absolute', left: '0', top: '0', width: '380px', height: '262px', borderRadius: '22px', background: 'linear-gradient(180deg, rgba(30,34,48,.94), rgba(12,14,22,.96))', boxShadow: '0 24px 60px rgba(0,0,0,.45), inset 0 1px 0 rgba(255,255,255,.35), inset 0 0 0 1px rgba(255,255,255,.12)' });
  const tcode = codeObj(tgt, 380, 8, { h: 262 });
  tcode.box.style.background = 'transparent'; tcode.box.style.boxShadow = 'none';
  const treg = el('div', '', tgt, { position: 'absolute', left: '8px', top: tcode.lineY(2) - 9 + 'px', width: '364px', height: 3 * 26 + 2 + 'px', borderRadius: '10px', background: 'rgba(48,209,220,.14)', boxShadow: `inset 0 0 0 2px ${APPLE.teal}` });
  const tLab = H(PAIR, `target ${kx('T', 30)}`, { font: '700 28px/1 GSans', color: '#bff3f7' });
  const ys = el('div', '', PAIR, { position: 'absolute', left: '0', top: '0', width: '360px', height: '120px', borderRadius: '20px', background: 'linear-gradient(180deg, rgba(30,34,48,.94), rgba(12,14,22,.96))', boxShadow: '0 24px 60px rgba(0,0,0,.45), inset 0 1px 0 rgba(255,255,255,.35), inset 0 0 0 1px rgba(255,255,255,.12)' });
  const ysv = svgIn(ys, 360, 120);
  sv('rect', { x: 92, y: 40, width: 248, height: 40, rx: 8, fill: 'rgba(48,209,220,.16)', stroke: APPLE.teal, 'stroke-width': 2 }, ysv);
  for (let i = 0; i <= 12; i++) sv('line', { x1: 100 + i * 19.3, y1: 40, x2: 100 + i * 19.3, y2: 40 + (i % 4 ? 12 : 22), stroke: APPLE.teal, 'stroke-width': 2 }, ysv);
  img(ys, IC.gauge, 70, { left: '14px', top: '22px' });
  const yLab = H(PAIR, `yardstick ${kx('g_T', 30)}`, { font: '700 28px/1 GSans', color: '#bff3f7' });
  const pairL = H(PAIR, '<span class="gchip" style="font-size:23px;background:rgba(20,24,36,.9)"><i style="background:#30d1dc"></i>target + yardstick</span><span style="font:600 18px GSans;opacity:.7;margin-left:10px">Figure 2</span>');
  const ringFx = el('div', '', PAIR, { position: 'absolute', left: '0', top: '0', width: '10px', height: '10px', borderRadius: '50%', boxShadow: `0 0 0 3px ${APPLE.teal}` });
  // G07 headline + the two conditions (crossing arrows: each one is valuable only with the other)
  const h7 = H(scr, 'co-discovery', { font: '760 66px/1 GSans', textShadow: '0 4px 30px rgba(0,0,0,.45)' });
  const h7s = H(scr, 'the target and the yardstick are chosen together', { font: '600 25px/1 GSans', color: 'rgba(255,255,255,.85)' });
  const csvg = svgIn(scr, 1920, 1080);
  const RA = 828, RB = 904;                              // row A: yardstick qualities -> target valuable; row B: target quality -> yardstick valuable
  const arcA = sv('path', { d: `M1136,${RA} L800,${RA}`, fill: 'none', stroke: APPLE.teal, 'stroke-width': 3.5, 'stroke-linecap': 'round' }, csvg);
  const arcAH = sv('polygon', { points: `800,${RA - 9} 784,${RA} 800,${RA + 9}`, fill: APPLE.teal }, csvg);
  const arcB = sv('path', { d: `M784,${RB} L1120,${RB}`, fill: 'none', stroke: APPLE.orange, 'stroke-width': 3.5, 'stroke-linecap': 'round' }, csvg);
  const arcBH = sv('polygon', { points: `1120,${RB - 9} 1136,${RB} 1120,${RB + 9}`, fill: APPLE.orange }, csvg);
  const chip = (html, col) => H(scr, `<span class="gchip" style="font-size:23px;background:rgba(20,24,36,.92)"><i style="background:${col}"></i>${html}</span>`);
  const cCheap = chip('cheap', APPLE.teal), cCorr = chip(`correlates with ${tex('f')}`, APPLE.teal), cChg = chip(`can actually change ${tex('f')}`, APPLE.orange);
  const vT = chip('target: valuable ✓', APPLE.green), vY = chip('yardstick: valuable ✓', APPLE.green);
  const sch7 = H(scr, 'schematic · §2.2', { font: '600 18px/1 GSans', color: 'rgba(255,255,255,.72)' });
  const POS = t => {      // hero (G07): side by side then docked; G08: carried down into the strip
    const dock = p(t, T7.tog - 0.05, T7.tog + 0.7, ease.inOutQuint), down = p(t, st('G08') - 0.3, st('G08') + 0.9, ease.inOutQuint);
    const S0 = 1.15, S1 = 0.62, k = S1 / S0;          // hero scale -> strip scale
    const tx = lerp(lerp(300, 532, dock), 110, down), ty = lerp(400, 560, down);
    const yx = lerp(lerp(1262, 974, dock), 110 + (974 - 532) * k, down), yy = lerp(lerp(470, 447, dock), 560 + (447 - 400) * k, down);
    return { tx, ty, yx, yy, s: lerp(S0, S1, down), dock, down };
  };
  on(t => {
    const o = env(t, pairA, pairB, 0.3, 0.35);
    vis(PAIR, o);
    if (o > 0) {
      const P = POS(t);
      const ti = pop(t, T7.tg - 0.15), yi = pop(t, T7.ys - 0.15);
      const sT = P.s * lerp(0.9, 1, clamp(spring(t - T7.tg + 0.15, 1.8, 0.78))), sY = P.s * lerp(0.9, 1, clamp(spring(t - T7.ys + 0.15, 1.8, 0.78)));
      vis(tgt, ti); S(tgt, 'transform', `translate(${P.tx.toFixed(1)}px,${P.ty.toFixed(1)}px) scale(${sT.toFixed(4)})`); S(tgt, 'transformOrigin', '0 0');
      vis(ys, yi); S(ys, 'transform', `translate(${P.yx.toFixed(1)}px,${P.yy.toFixed(1)}px) scale(${sY.toFixed(4)})`); S(ys, 'transformOrigin', '0 0');
      put(tLab, P.tx, P.ty - 16 * P.s, ti * (1 - P.dock * 0.0) * (1 - P.down), 0, 1);
      put(yLab, P.yx + 360 * P.s, P.yy - 16 * P.s, yi * (1 - P.dock), 1, 1);
      put(pairL, P.tx + (745 / 2) * P.s, P.ty + 286 * P.s, p(t, T7.tog + 0.45, T7.tog + 0.8) * (1 - P.down), 0.5, 0);
      const rf = p(t, T7.tog + 0.45, T7.tog + 1.1, ease.out);
      vis(ringFx, rf > 0 && rf < 1 ? (1 - rf) : 0);
      if (rf > 0 && rf < 1) { const cx = P.tx + 380 * P.s, cy = P.ty + 130 * P.s, R = lerp(40, 260, rf); S(ringFx, 'transform', `translate(${(cx - R).toFixed(1)}px,${(cy - R).toFixed(1)}px)`); S(ringFx, 'width', (2 * R).toFixed(1) + 'px'); S(ringFx, 'height', (2 * R).toFixed(1) + 'px'); }
      S(treg, 'boxShadow', `inset 0 0 0 2px ${APPLE.teal}, 0 0 ${(30 * p(t, T7.tval, T7.tval + 0.3) * (1 - p(t, T7.tval + 0.8, T7.tval + 1.6))).toFixed(1)}px rgba(48,209,88,.7)`);
    }
    put(h7, 960, 292, pop(t, T7.cod - 0.1, st('G08') - 0.1), 0.5, 1); put(h7s, 960, 304, pop(t, K6end - 0.1, st('G08') - 0.1), 0.5, 0);
    const end7 = st('G08') - 0.1;
    const aA = p(t, T7.can + 0.6, T7.tval - 0.1, ease.inOut), aB = p(t, T7.chg + 0.2, T7.yuse - 0.1, ease.inOut);
    A(arcA, 'stroke-dasharray', `${(340 * aA).toFixed(1)} 600`); vis(arcA, aA > 0 ? 1 - p(t, end7 - 0.3, end7) : 0); vis(arcAH, p(t, T7.tval - 0.25, T7.tval - 0.05) * (1 - p(t, end7 - 0.3, end7)));
    A(arcB, 'stroke-dasharray', `${(340 * aB).toFixed(1)} 600`); vis(arcB, aB > 0 ? 1 - p(t, end7 - 0.3, end7) : 0); vis(arcBH, p(t, T7.yuse - 0.25, T7.yuse - 0.05) * (1 - p(t, end7 - 0.3, end7)));
    put(cCheap, 1156, RA, pop(t, T7.cheap - 0.1, end7), 0, 0.5); put(cCorr, 1290, RA, pop(t, T7.corr - 0.1, end7), 0, 0.5);
    put(vT, 764, RA, pop(t, T7.tval - 0.05, end7), 1, 0.5);
    put(cChg, 764, RB, pop(t, T7.chg - 0.05, end7), 1, 0.5);
    put(vY, 1156, RB, pop(t, T7.yuse - 0.05, end7), 0, 0.5);
    put(sch7, 1880, 958, pop(t, T7.tg, end7), 1, 1);
  });
  sfx(T7.tog + 0.45, 'lock_in', { db_offset: -6 }); sfx(T7.tval, 'success_soft', { db_offset: -9 }); sfx(T7.yuse, 'success_soft', { variant: 2, db_offset: -9 });

  // ================================================================== G08 · the vLLM example: page on top, the pair + one time axis below
  const T8 = {
    vllm: at('G08', 'vLLM'), pick: at('G08', 'targeted'), sched: at('G08', 'scheduler'), ys: at('G08', 'simple'), dec: at('G08', 'decode'), model: at('G08', 'model'),
    sec: at('G08', 'seconds'), run: at('G08', 'compared'), te: at('G08', 'compared'), m85: at('G08', '85 minutes'), min: at('G08', 'true evaluation'),
  };
  REFS.push([st('G08') - 0.1, 'p.4 · §2.2 · the vLLM example']);
  const TOPB = { l: 160, t: 108, r: 1760, b: 452 };
  cam.move(st('G08') - 0.4, st('G08') + 0.95, F(B4, [56, 268, 540, 320], TOPB), ease.inOut);          // last camera move of §2.2 (ends ≈ 8.6 s before L01)
  read(B4, 'When optimizing vLLM for performance,', T8.vllm - 0.35, T8.pick - 0.15, { until, fend: SEC.loop - 0.25 });
  read(B4, 'one agent targeted the scheduler’s prefill batching', T8.pick - 0.05, T8.ys - 0.15, { until, focus: false });
  read(B4, 'and wrote a yardstick that was a simple model of decode-step time,', T8.ys - 0.05, T8.sec - 0.1, { until, focus: false });
  read(B4, 'which runs in seconds', T8.sec, T8.run + 0.15, { until, focus: false, color: 'rgba(48,209,220,.30)' });
  read(B4, 'while the true evaluation takes 85 minutes.', T8.te - 0.1, T8.min + 0.15, { until, focus: false, color: 'rgba(255,159,10,.30)' });
  {
    const S8 = card([60, 478, 1800, 458], st('G08') - 0.15, SEC.loop + 0.3, { r: 36 });
    scr.appendChild(PAIR);                               // the docked pair sits on the strip
    const lT = H(S8.lay, `<span style="opacity:.7;font-weight:550">target</span>&nbsp; scheduler’s prefill batching`, { font: '650 25px/1 GSans', color: '#fff' });
    const lY = H(S8.lay, `<span style="opacity:.7;font-weight:550">yardstick</span>&nbsp; simple model of decode-step time`, { font: '650 25px/1 GSans', color: '#fff' });
    const ex = H(S8.lay, 'EXAMPLE · vLLM (§2.2)', { font: '650 19px/1 GSans', letterSpacing: '.12em', color: 'rgba(255,255,255,.78)' });
    const AX0 = 900, AX1 = 1740, YA = 196, YB = 312;
    const svg = svgIn(S8.lay, 1800, 458);
    const axis = sv('line', { x1: AX0, y1: YB + 70, x2: AX1, y2: YB + 70, stroke: 'rgba(255,255,255,.45)', 'stroke-width': 2 }, svg);
    const t0 = sv('line', { x1: AX0, y1: YB + 62, x2: AX0, y2: YB + 78, stroke: 'rgba(255,255,255,.6)', 'stroke-width': 2 }, svg);
    const t1 = sv('line', { x1: AX1, y1: YB + 62, x2: AX1, y2: YB + 78, stroke: 'rgba(255,255,255,.6)', 'stroke-width': 2 }, svg);
    const tl0 = H(S8.lay, '0', { font: '650 22px/1 GNum', color: 'rgba(255,255,255,.78)' }), tl1 = H(S8.lay, '85 min', { font: '650 22px/1 GNum', color: 'rgba(255,255,255,.78)' });
    const axL = H(S8.lay, 'one time axis', { font: '600 22px/1 GSans', color: 'rgba(255,255,255,.75)' });
    const rowY = H(S8.lay, 'yardstick', { font: '650 23px/1 GSans', color: '#bff3f7' }), rowT = H(S8.lay, 'true evaluation', { font: '650 23px/1 GSans', color: '#ffd08a' });
    const hair = el('div', '', S8.lay, { position: 'absolute', left: AX0 + 'px', top: YA - 14 + 'px', width: '4px', height: '28px', borderRadius: '2px', background: '#a6f3f7', boxShadow: `0 0 14px ${APPLE.teal}, 0 0 4px #fff` });
    const secL = H(S8.lay, 'runs in seconds', { font: '700 30px/1 GSans', color: APPLE.teal, textShadow: '0 0 18px rgba(48,209,220,.5)' });
    const bar = el('div', '', S8.lay, { position: 'absolute', left: AX0 + 'px', top: YB - 18 + 'px', width: '0px', height: '36px', borderRadius: '10px', background: `linear-gradient(90deg, ${APPLE.orange}, #ffbf5a)`, boxShadow: `0 0 26px rgba(255,159,10,.55)` });
    const m85 = H(S8.lay, '85 min', { font: '800 66px/1 GNum', color: '#ffd08a', textShadow: '0 0 30px rgba(255,159,10,.6)' });
    on(t => {
      if (t < st('G08') - 0.2 || t > SEC.loop + 0.4) return;
      put(ex, 40, 36, pop(t, st('G08')));
      put(lT, 40, 282, pop(t, T8.sched - 0.1)); put(lY, 40, 328, pop(t, T8.ys - 0.05));
      const ax = pop(t, T8.sec - 0.25);
      for (const e of [axis, t0, t1]) vis(e, ax);
      put(tl0, AX0, YB + 88, ax, 0.5, 0); put(tl1, AX1, YB + 88, ax, 0.5, 0); put(axL, (AX0 + AX1) / 2, YB + 88, ax, 0.5, 0);
      put(rowY, AX0 - 24, YA, ax, 1, 0.5); put(rowT, AX0 - 24, YB, ax, 1, 0.5);
      vis(hair, pop(t, T8.sec - 0.05)); put(secL, AX0 + 30, YA, pop(t, T8.sec + 0.05), 0, 0.5);
      const g = p(t, T8.sec + 0.1, T8.m85 + 0.05, ease.out);
      vis(bar, g > 0 ? 1 : 0); S(bar, 'width', `${((AX1 - AX0) * g).toFixed(1)}px`);
      put(m85, AX1, YB - 30, p(t, T8.m85 - 0.05, T8.m85 + 0.3), 1, 1, lerp(0.9, 1, clamp(spring(t - T8.m85 + 0.05, 2, 0.8))));
    });
    sfx(T8.sec, 'ui_tick', { db_offset: -6 }); sfx(T8.sec + 0.15, 'whoosh_soft', { db_offset: -12 }); sfx(T8.m85, 'lock_in', { variant: 2, db_offset: -6 });
  }
}
