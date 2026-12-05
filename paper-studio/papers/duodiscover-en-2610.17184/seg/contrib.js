// CONTRIBUTIONS (K01–K03) — DuoDiscover English edition section module.
// The paper has no contribution list, so the three mechanisms come from the Abstract as three motif objects
// that the abstract already introduced (A05–A07): target + yardstick, the tau meter of the fidelity test,
// and a bottom-up fleet with a small orchestrator (Figure 2's own robots). They stand dim from the first second,
// light up and turn slowly as each is named; K03 runs a light along the domain bar from software to chip architecture.
// Keeps the film-wide dimmer: other modules push [a, b] windows into ctx.dimWin (never during a 3D window).
import { S, A, T, vis, el, sv, on, p, env, ease, clamp, lerp, spring, sfx } from '../../../engine/core.js';
import { titleCard, APPLE } from '../../../engine/glassui.js';
import { frontKit, MC, FONT } from './abstract.js';

const f2 = v => v.toFixed(2);

export default async function section(ctx) {
  const { scr, cam, at, st, en, B, SEC, dimWin, F } = ctx;
  // ==================================================================== CONTRIBUTIONS (K01–K03)
  titleCard(scr, 'Contributions', 'Three Mechanisms', SEC.con - 0.05, 1.0);
  cam.move(SEC.con - 0.2, SEC.con + 1.2, { ...F(B[2], [0, 0, 595, 842], { l: 300, t: 160, r: 1620, b: 980 }), rx: 10 });
  // film-wide full-screen dimmer (same element, same windows, same envelope)
  const dim = el('div', 'dimmer', null, { position: 'absolute', inset: '0', background: 'rgba(6,8,14,.55)', backdropFilter: 'blur(14px)' });
  scr.insertBefore(dim, scr.firstChild);
  dimWin.push([SEC.con + 0.1, SEC.ovr + 0.2]);   // later modules push their own 2D windows (never during a 3D window)
  on(t => { let o = 0; for (const [a, b] of dimWin) o = Math.max(o, env(t, a, b, 0.5, 0.55)); vis(dim, o); });

  const K = frontKit(ctx);
  const { box, txt, kick, rv, tile, svgIn, icon, orb } = K;
  const q = at;
  const a = SEC.con + 0.8, b = SEC.ovr + 0.1;          // objects stand from the first second of K01 (no empty cards)
  const tN = [q('K02', 'One'), q('K02', 'two'), q('K02', 'three')];
  const lit = (t, i) => p(t, tN[i] - 0.1, tN[i] + 0.45, ease.inOut);

  // source: there is no contribution list; the three mechanisms are the Abstract's
  const src = txt(scr, 'Source: Abstract — the paper has no separate contribution list', [960, 158], '600 22px/1 GSans', 'rgba(255,255,255,.82)', { transform: 'translateX(-50%)', padding: '11px 22px', borderRadius: '24px', background: 'rgba(255,255,255,.07)', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.16)' });
  rv(src, st('K01') + 0.1, b, { base: 'translateX(-50%)' });

  // ---------------------------------------------------------------- three motif objects in glass cases
  const TW = 500, TH = 380, TY = 232, TX = [150, 710, 1270];
  const COLS = [MC.yard, MC.fid, MC.orch];
  const cases = TX.map((x, i) => {
    const g = tile(x, TY, TW, TH, a + i * 0.15, b, { r: 30, s0: 0.86, motion: t => { const u = lit(t, i); return { s: 1 + 0.03 * Math.sin(Math.PI * p(t, tN[i] - 0.1, tN[i] + 0.6)) }; } });
    on(t => { const u = lit(t, i), c = COLS[i]; S(g, 'boxShadow', `0 24px 60px rgba(0,0,0,.4), 0 0 0 ${(1 + 1.5 * u).toFixed(2)}px ${c}${u > 0.5 ? 'cc' : '44'}, 0 0 ${(12 + 50 * u).toFixed(0)}px ${c}${u > 0.5 ? '55' : '14'}, inset 0 1.2px .5px rgba(255,255,255,.6)`); });
    // the object turns slowly inside its case once it is named (content only; the glass stays flat)
    const inner = box(g, [0, 0, TW, TH], { transformOrigin: '50% 55%' });
    on(t => {
      if (t < a - 0.2 || t > b + 0.8) return;               // only while the cases are on screen (keeps static-frame reuse working for the rest of the film)
      const u = lit(t, i), w = t - tN[i];
      const ry = u > 0 ? 9 * Math.sin(Math.max(0, w) * 0.9) * u : 0, rx = u > 0 ? 3 * Math.sin(Math.max(0, w) * 0.7 + 1) * u : 0;
      S(inner, 'transform', `perspective(900px) rotateY(${ry.toFixed(2)}deg) rotateX(${rx.toFixed(2)}deg)`);
      S(inner, 'filter', u < 0.99 ? `grayscale(${(0.85 * (1 - u)).toFixed(2)}) brightness(${lerp(0.62, 1, u).toFixed(3)})` : 'none');
    });
    return { g, inner };
  });
  // numbers on the cases' corners
  TX.forEach((x, i) => {
    const o = orb(scr, String(i + 1), [x - 18, TY - 22], COLS[i], 56);
    rv(o, q('K01', 'three') + i * 0.12, b, { spring: true, s0: 0.5, op: t => lerp(0.55, 1, lit(t, i)) });
  });

  // 1 · target + yardstick (co-discovery): the code region and the ruler tailored to it, chosen together
  {
    const { inner } = cases[0];
    const G = svgIn(inner, [0, 0, TW, TH]);
    const CX = 46, CY = 52;
    sv('rect', { x: CX - 16, y: CY - 22, width: 290, height: 268, rx: 18, fill: 'rgba(255,255,255,.05)', stroke: 'rgba(255,255,255,.16)', 'stroke-width': 1.2 }, G);
    const LN = [[0, 170], [1, 210], [1, 130], [2, 190], [2, 220], [2, 150], [1, 200], [0, 120]], REG = [3, 5];
    const band = sv('rect', { x: CX - 6, y: CY + REG[0] * 28 - 8, width: 268, height: (REG[1] - REG[0] + 1) * 28, rx: 9, fill: 'rgba(255,255,255,.14)', stroke: 'rgba(255,255,255,.8)', 'stroke-width': 1.6, opacity: 0 }, G);
    LN.forEach(([ind, w], k) => sv('rect', { x: CX + ind * 22, y: CY + k * 28, width: w, height: 10, rx: 5, fill: k >= REG[0] && k <= REG[1] ? 'rgba(255,255,255,.7)' : ['rgba(255,255,255,.24)', 'rgba(100,170,255,.36)', 'rgba(48,209,220,.32)'][k % 3] }, G));
    const RX = 360, RY = 40, RL = 260;
    const ruler = sv('g', {}, G);
    sv('rect', { x: RX, y: RY, width: 54, height: RL, rx: 13, fill: 'rgba(48,209,220,.18)', stroke: MC.yard, 'stroke-width': 2 }, ruler);
    for (let k = 1; k < 18; k++) { const y = RY + RL - k * RL / 18; sv('line', { x1: RX + 54, y1: y, x2: RX + 54 - (k % 5 === 0 ? 22 : 11), y2: y, stroke: MC.yard, 'stroke-width': k % 5 === 0 ? 2.2 : 1.5 }, ruler); }
    const win = sv('rect', { x: RX - 6, y: CY + REG[0] * 28 - 8, width: 66, height: (REG[1] - REG[0] + 1) * 28, rx: 9, fill: 'rgba(48,209,220,.25)', stroke: MC.yard, 'stroke-width': 1.5, opacity: 0 }, G);
    const tie = sv('path', { d: `M${CX + 262} ${CY + REG[0] * 28 - 8} H${RX - 6} M${CX + 262} ${CY + (REG[1] + 1) * 28 - 8} H${RX - 6}`, stroke: MC.yard, 'stroke-width': 2, 'stroke-dasharray': '5 6', fill: 'none', opacity: 0 }, G);
    const tT = q('K02', 'targets'), tY = q('K02', 'yardsticks'), tC = q('K02', 'discovery');
    on(t => {
      if (t < a || t > b + 0.2) return;
      A(band, 'opacity', p(t, tT - 0.05, tT + 0.35).toFixed(3));
      A(ruler, 'transform', `translate(${f2(36 * (1 - p(t, tY - 0.1, tY + 0.5, ease.outQuart)))} 0)`);
      A(win, 'opacity', p(t, tC - 0.1, tC + 0.3).toFixed(3)); A(tie, 'opacity', p(t, tC - 0.1, tC + 0.3).toFixed(3));
    });
    const tl = txt(inner, 'target', [CX + 214, CY + REG[0] * 28 - 46], '750 22px/1 GSans', '#0b0b10', { padding: '6px 12px', borderRadius: '16px', background: 'rgba(255,255,255,.95)' });
    rv(tl, tT, b, { spring: true, s0: 0.6 });
    const yl = txt(inner, 'yardstick', [RX + 27, RY + RL + 14], '750 24px/1 GSans', MC.yard, { transform: 'translateX(-50%)' });
    rv(yl, tY, b, { base: 'translateX(-50%)' });
    sfx(tT, 'glass_tick'); sfx(tY, 'glass_tick'); sfx(tC, 'lock_in', { variant: 1, db_offset: -6 });
  }
  // 2 · fidelity tests: the tau meter rechecks the ranking; the yardstick stays only while tau >= 0.5
  {
    const { inner } = cases[1];
    const G = svgIn(inner, [0, 0, TW, TH]);
    const MX = 250, MY = 220, MR = 140;
    const ang = v => Math.PI * (1 - (v + 1) / 2), P_ = (v, r) => [MX + r * Math.cos(ang(v)), MY - r * Math.sin(ang(v))];
    const arcD = (v0, v1, r) => { const [x0, y0] = P_(v0, r), [x1, y1] = P_(v1, r); return `M${f2(x0)} ${f2(y0)} A${r} ${r} 0 0 1 ${f2(x1)} ${f2(y1)}`; };
    sv('path', { d: arcD(-1, 1, MR), fill: 'none', stroke: 'rgba(255,255,255,.14)', 'stroke-width': 20, 'stroke-linecap': 'round' }, G);
    sv('path', { d: arcD(0.5, 1, MR), fill: 'none', stroke: 'rgba(48,209,88,.6)', 'stroke-width': 20, 'stroke-linecap': 'round' }, G);
    const [ax0, ay0] = P_(0.5, MR - 26), [ax1, ay1] = P_(0.5, MR + 26);
    sv('line', { x1: ax0, y1: ay0, x2: ax1, y2: ay1, stroke: '#fff', 'stroke-width': 3 }, G);
    const t5 = sv('text', { x: P_(0.5, MR + 46)[0], y: P_(0.5, MR + 46)[1] + 6, fill: '#fff', 'font-family': 'GNum', 'font-size': 24, 'font-weight': 700, 'text-anchor': 'middle' }, G); t5.textContent = '0.5';
    const needle = sv('line', { x1: MX, y1: MY, stroke: '#fff', 'stroke-width': 6, 'stroke-linecap': 'round', style: `filter:drop-shadow(0 0 8px ${MC.fid})` }, G);
    sv('circle', { cx: MX, cy: MY, r: 12, fill: MC.fid }, G);
    const tau = txt(inner, '', [MX, MY + 30], '800 44px/1 GNum', '#fff', { transform: 'translateX(-50%)' });
    const ok = txt(inner, '✓ validated', [MX, MY + 92], '750 26px/1 GSans', MC.ok, { transform: 'translateX(-50%)' });
    const tF = q('K02', 'fidelity'), tV = q('K02', 'validate');
    // schematic: the needle settles on a passing tau, then rechecks twice (continually)
    const V = t => { const u = p(t, tF - 0.1, tF + 0.8, ease.inOutQuint); let v = lerp(-0.2, 0.74, u); v += 0.08 * Math.sin(Math.PI * p(t, tV, tV + 0.5)) - 0.06 * Math.sin(Math.PI * p(t, tV + 0.6, tV + 1.1)); return v; };
    on(t => {
      if (t < a || t > b + 0.2) return;
      const v = V(t), [nx, ny] = P_(v, MR - 16);
      A(needle, 'x2', f2(nx)); A(needle, 'y2', f2(ny));
      T(tau, `τ = ${v.toFixed(2)}`); vis(tau, p(t, tF - 0.1, tF + 0.2));
      vis(ok, p(t, tV - 0.05, tV + 0.3));
    });
    sfx(tF, 'ui_pop_soft'); sfx(tV, 'success_soft', { db_offset: -6 }); sfx(tV + 0.6, 'glass_tick', { db_offset: -6 });
  }
  // 3 · bottom-up fleet + an orchestrator that only coordinates (Figure 2's robots)
  {
    const { inner } = cases[2];
    const G = svgIn(inner, [0, 0, TW, TH]);
    const AX = [80, 190, 300, 410], AY = 268, OR = [245, 92];
    const lines = AX.map(x => sv('path', { d: `M${OR[0]} ${OR[1] + 40} C ${OR[0]} ${OR[1] + 100}, ${x} ${AY - 110}, ${x} ${AY - 46}`, fill: 'none', stroke: 'rgba(191,90,242,.6)', 'stroke-width': 2, 'stroke-dasharray': '4 6', opacity: 0 }, G));
    const ups = AX.map(x => sv('line', { x1: x, x2: x, stroke: '#e8f4ff', 'stroke-width': 4, 'stroke-linecap': 'round', opacity: 0, style: 'filter:drop-shadow(0 0 6px #9fd8ff)' }, G));
    const ag = ['agentA', 'agentC', 'agentD', 'agentE'].map((n, k) => icon(n, inner, [AX[k] - 40, AY - 42, 80]));
    const orc = icon('orch', inner, [OR[0] - 44, OR[1] - 50, 88]);
    const tU = q('K02', 'bottom'), tO = q('K02', 'orchestrator');
    on(t => {
      if (t < a || t > b + 0.2) return;
      ups.forEach((l, k) => { const u = p(t, tU - 0.1 + k * 0.1, tU + 0.8 + k * 0.1, ease.inOut); A(l, 'y1', f2(AY - 50 - 140 * Math.max(0, u - 0.35) / 0.65)); A(l, 'y2', f2(AY - 50 - 140 * u)); A(l, 'opacity', (Math.sin(Math.PI * u) * 0.9).toFixed(3)); });
      lines.forEach((l, k) => A(l, 'opacity', (p(t, tO - 0.1 + k * 0.08, tO + 0.3 + k * 0.08)).toFixed(3)));
      ag.forEach((d, k) => S(d, 'transform', `translateY(${f2(-8 * Math.sin(Math.PI * p(t, tU + k * 0.1, tU + 0.5 + k * 0.1)))}px)`));
      S(orc, 'transform', `scale(${(1 + 0.08 * Math.sin(Math.PI * p(t, tO, tO + 0.6))).toFixed(3)})`);
    });
    sfx(tU, 'glass_tick'); sfx(tO, 'glass_tick', { db_offset: -4 });
  }
  // names under the cases (the Abstract's words)
  const NAMES = [['co-discovery', 'target &amp; yardstick'], ['fidelity tests', 'recheck rankings · invalidate drift'], ['bottom-up fleet', '+ a lightweight orchestrator']];
  NAMES.forEach(([h, s], i) => {
    const d = txt(scr, `<div style="font:750 34px/1 GSans;color:#fff">${h}</div><div style="margin-top:10px;font:600 24px/1.2 GSans;color:rgba(255,255,255,.8)">${s}</div>`, [TX[i] + TW / 2, TY + TH + 22], '', '#fff', { textAlign: 'center', transform: 'translateX(-50%)' });
    rv(d, tN[i] - 0.1, b, { base: 'translateX(-50%)' });
    sfx(tN[i], 'ui_pop_soft');
  });

  // ---------------------------------------------------------------- K03 · from software to chip architecture (domain bar)
  {
    const t0 = a + 0.7, tS = q('K03', 'software'), tE = q('K03', 'chip'), tOn = st('K03');
    const DOMS = [['SOFTWARE', APPLE.teal], ['SYSTEMS', APPLE.blue], ['GPU · TPU KERNELS', APPLE.green], ['CHIP', APPLE.orange]];
    const BX = 300, BW = 1320, BY = 838, BH = 84;
    const barT = tile(BX, BY, BW, BH, t0, b, { r: 42, s0: 0.92, motion: t => ({ o: lerp(0.5, 1, p(t, tOn - 0.2, tOn + 0.4)) }) });
    const G = svgIn(barT, [0, 0, BW, BH]);
    const XS = DOMS.map((_, i) => 120 + i * (BW - 240) / 3);
    const ln = sv('line', { x1: XS[0], y1: BH / 2, x2: XS[3], y2: BH / 2, stroke: 'rgba(255,255,255,.22)', 'stroke-width': 2 }, G);
    const glow = sv('line', { x1: XS[0], y1: BH / 2, x2: XS[0], y2: BH / 2, stroke: '#fff', 'stroke-width': 4, 'stroke-linecap': 'round', style: 'filter:drop-shadow(0 0 8px #ffffff)' }, G);
    const dots = DOMS.map(([, c], i) => sv('circle', { cx: XS[i], cy: BH / 2, r: 9, fill: c, style: `filter:drop-shadow(0 0 8px ${c})` }, G));
    const labs = DOMS.map(([s, c], i) => {
      const d = txt(barT, s, [XS[i], 14], '700 22px/1 GMono', c, { transform: 'translateX(-50%)', letterSpacing: '0.12em', padding: '4px 10px', borderRadius: '8px', background: 'rgba(8,10,16,.85)' });
      return d;
    });
    on(t => {
      if (t < t0 || t > b + 0.2) return;
      const u = p(t, tS - 0.05, tE + 0.35, ease.inOut), xe = lerp(XS[0], XS[3], u);
      A(glow, 'x2', f2(xe)); A(glow, 'opacity', u > 0 ? 1 : 0);
      dots.forEach((d, i) => { const on_ = u * 3 >= i - 0.02; A(d, 'r', f2(on_ ? 9 + 3 * Math.sin(Math.PI * clamp((u * 3 - i) * 2)) : 7)); A(d, 'opacity', on_ ? 1 : 0.4); });
      labs.forEach((d, i) => S(d, 'opacity', (u * 3 >= i - 0.02 ? 1 : 0.5).toFixed(2)));
    });
    rv(kick(scr, 'FROM SOFTWARE TO CHIP ARCHITECTURE', [960, BY - 40], 'rgba(255,255,255,.8)', { transform: 'translateX(-50%)' }), tOn, b, { base: 'translateX(-50%)' });
    K.schem(scr, 'objects redrawn from the Abstract’s three mechanisms', [150, 770], a + 0.8, b);
    sfx(tS, 'reveal_shimmer', { db_offset: -5 });
  }
}
