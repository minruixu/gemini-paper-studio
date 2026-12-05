// MOTIVATION (M01–M03) — DuoDiscover English edition section module.
// Page 2 stays on top as a strip (each sentence read on the paper), a dark glass sheet carries the data:
//   M01 the full-width 20-hour budget — one 85-minute evaluation, then the dozen that fill it (p.2 Section 1)
//   M02 cheap proxy evaluators vs the true evaluations; a few small regions of code (targets) measured cheaply
//   M03 the three difficulties as the authors' reasoning chain (However -> Moreover -> Even), lit in the paper's order.
// Numbers only from p.2 Section 1: 85 minutes per true evaluation, a dozen evaluations, a 20-hour budget.
// The even spacing of the dozen blocks and every count of ticks / tiles is ours and tagged "schematic".
import { S, A, T, vis, el, sv, on, p, env, ease, clamp, lerp, keys, spring, sfx } from '../../../engine/core.js';
import { titleCard, APPLE } from '../../../engine/glassui.js';
import { frontKit, MC, FONT, hash } from './abstract.js';

const f2 = v => v.toFixed(2);

export default async function section(ctx) {
  const { scr, cam, at, st, en, B, SEC, REFS, F, read } = ctx;
  const K = frontKit(ctx);
  const { box, txt, kick, rv, svgIn, sheet, ride, orb, schem } = K;
  const B2 = B[2];
  const q = at;
  const TOPR = { l: 60, t: 100, r: 1860, b: 318 };
  const SY = 330;

  // ==================================================================== page 2: fly in, read each sentence on the paper
  titleCard(scr, 'Motivation', 'Section 1', SEC.mot - 0.05, 1.1);
  ctx.flight(SEC.mot - 0.4, SEC.mot + 0.75, { ...F(B2, [58, 192, 538, 241], TOPR), ry: 0 });
  sfx(SEC.mot - 0.3, 'whoosh_soft');
  read(B2, 'For instance, optimizing vLLM for multi-objective serving requires 85 minutes per true evaluation, limiting even frontier coding agents to a dozen evaluations within a 20-hour search budget.', st('M01') + 0.05, en('M01') - 0.1, { until: SEC.con, fend: en('M01') + 0.15, lh: 76, lw: 300 });
  read(B2, 'A natural solution is to guide search with cheap proxy evaluators instead of expensive true evaluations. This works because large speedups often come from focused edits to a few small regions of code, which we call targets, whose progress can be measured much more cheaply than the entire true evaluation.', st('M02') + 0.05, en('M02') - 0.1, { until: SEC.con, fend: en('M02') + 0.15, lh: 76, lw: 300 });
  const m3 = ['proxy evaluators are usually target-specific', 'requires jointly identifying promising targets and cheap, faithful proxies', 'Even faithful proxies can become unreliable as search exploits discrepancies'];
  const m3cue = [q('M03', 'proxies'), q('M03', 'must'), q('M03', 'degrade')];
  m3.forEach((ph, i) => read(B2, ph, m3cue[i], (m3cue[i + 1] ?? en('M03')) - 0.1, { until: SEC.con, color: 'rgba(255, 159, 10, 0.26)', fend: i === 2 ? en('M03') + 0.2 : (m3cue[i + 1] - 0.05), lh: 66, lw: 260 }));
  cam.move(st('M02') - 0.2, st('M02') + 0.6, F(B2, [58, 257, 538, 306], TOPR), ease.inOutQuint);
  cam.move(st('M03') - 0.25, st('M03') + 0.6, F(B2, [58, 297, 538, 374], TOPR), ease.inOutQuint);
  cam.move(st('M03') + 0.6, en('M03') - 0.3, { ...F(B2, [58, 297, 538, 374], TOPR), y: F(B2, [58, 297, 538, 374], TOPR).y + 6 }, ease.linear);

  const top = sheet([[SEC.mot + 0.35, 1100], [SEC.mot + 1.1, SY], [en('M03') + 0.45, SY], [en('M03') + 1.15, 1100]]);
  sfx(SEC.mot + 0.4, 'whoosh_soft', { db_offset: -4 });

  // ==================================================================== M01 · the 20-hour budget, a dozen 85-minute evaluations
  const BX = 120, BWID = 1680, BY = 606, BH = 92, N = 12, PITCH = BWID / N, BLK = BWID * 85 / 1200;
  const tV = q('M01', 'vLLM'), t85 = q('M01', '85'), tTrack = q('M01', 'limiting'), tAg = q('M01', 'frontier'), tDoz = q('M01', 'dozen'), t20 = q('M01', '20');
  const tShrink = st('M02') + 0.2;                   // M02: the band moves up and becomes the "expensive" reference
  const L1 = ride(top, SY, st('M01') - 0.1, en('M03') + 1.0, { fi: 0.3 });
  const yBand = t => lerp(BY, 392, p(t, tShrink, tShrink + 0.8, ease.inOutQuint)) + 0;
  const kBand = t => lerp(1, 0.62, p(t, tShrink, tShrink + 0.8, ease.inOutQuint));
  const bandOut = st('M03') + 0.3;
  {
    rv(kick(L1, 'vLLM · MULTI-OBJECTIVE SERVING', [BX, 380], 'rgba(255,255,255,.78)'), t85 - 0.2, tShrink + 0.3);
    const vl = txt(L1, `<div style="font:800 132px/1 GSans;letter-spacing:-.03em;color:#fff">vLLM</div><div style="margin-top:14px;font:650 32px/1.2 GSans;color:rgba(255,255,255,.82)">multi-objective serving</div>`, [960, 470], '', '#fff', { textAlign: 'center', transform: 'translateX(-50%)' });
    rv(vl, tV - 0.1, t85 + 0.05, { base: 'translateX(-50%)', s0: 0.92, dy: 22 });
    sfx(tV, 'ui_pop_soft', { db_offset: -4 });
    const G = svgIn(L1, [0, 0, 1920, 1080]);
    const GB = svgIn(L1, [0, 0, 1920, 1080]);
    const band = sv('g', {}, GB);
    const track = sv('rect', { x: BX - 10, y: -10, width: BWID + 20, height: BH + 20, rx: 22, fill: 'rgba(255,255,255,.05)', stroke: 'rgba(255,255,255,.18)', 'stroke-width': 1.5 }, band);
    const hours = [];
    for (let h = 0; h <= 20; h++) {
      const x = BX + (BWID * h) / 20;
      hours.push(sv('line', { x1: x, y1: BH + 14, x2: x, y2: BH + (h % 5 === 0 ? 30 : 22), stroke: 'rgba(255,255,255,.45)', 'stroke-width': h % 5 === 0 ? 2 : 1.2 }, band));
      if (h % 5 === 0) { const e = sv('text', { x, y: BH + 58, fill: 'rgba(255,255,255,.82)', 'font-family': 'GNum', 'font-size': 22, 'font-weight': 650, 'text-anchor': 'middle' }, band); e.textContent = `${h} h`; hours.push(e); }
    }
    const blocks = [...Array(N)].map((_, i) => sv('rect', { x: BX + i * PITCH + (PITCH - BLK) / 2, y: 0, width: BLK, height: BH, rx: 12, fill: APPLE.orange, style: `filter:drop-shadow(0 0 12px ${APPLE.orange}88)` }, band));
    // the first evaluation, large: "85 min / one true evaluation", then it settles into the band
    const hero = box(L1, [690, 430, 540, 140], { borderRadius: '24px', background: `linear-gradient(180deg, #ffb340, ${APPLE.orange})`, boxShadow: `0 20px 60px rgba(255,159,10,.35), inset 0 1.5px 0 rgba(255,255,255,.7)`, transformOrigin: '0 0' });
    hero.innerHTML = `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;gap:18px;color:#1b1206"><b style="font:850 76px/1 GNum">85 min</b><span style="font:700 26px/1.15 GSans;opacity:.85">one true<br>evaluation</span></div>`;
    const x0 = BX + (PITCH - BLK) / 2;
    on(t => {
      const show = p(t, t85 - 0.1, t85 + 0.25) * (1 - p(t, tTrack + 0.45, tTrack + 0.6));
      vis(hero, show); if (show <= 0) return;
      const u = p(t, tTrack - 0.1, tTrack + 0.55, ease.inOutQuint), sp = lerp(0.85, 1, clamp(spring(t - t85 + 0.1, 2.4, 0.7), 0, 1.1));
      const sx = lerp(sp, BLK / 540, u), sy = lerp(sp, BH / 140, u);
      const tx = lerp(690 + 270 * (1 - sp), x0, u) - 690, ty = lerp(430 + 70 * (1 - sp), BY, u) - 430;
      S(hero, 'transform', `translate(${f2(tx)}px,${f2(ty)}px) scale(${sx.toFixed(4)},${sy.toFixed(4)})`);
    });
    const dropT = i => (i === 0 ? tTrack + 0.5 : tAg + 0.15 + (i - 1) * 0.12);
    on(t => {
      const live = t >= st('M01') - 0.2 && t <= bandOut + 0.6;
      vis(GB, live ? 1 : 0); if (!live) return;
      const yb = yBand(t), kb = kBand(t), out = p(t, bandOut - 0.1, bandOut + 0.45);
      A(band, 'transform', `translate(0 ${f2(yb)}) translate(${BX} 0) scale(1 ${kb.toFixed(4)}) translate(${-BX} 0)`);
      A(band, 'opacity', (1 - out).toFixed(3));
      const tr = p(t, tTrack - 0.1, tTrack + 0.5, ease.outQuart);
      A(track, 'width', f2((BWID + 20) * tr)); A(track, 'opacity', tr > 0 ? 1 : 0);
      hours.forEach((h, k) => A(h, 'opacity', (p(t, tTrack + k * 0.025, tTrack + 0.2 + k * 0.025) * (1 - p(t, tShrink, tShrink + 0.4))).toFixed(3)));
      blocks.forEach((b, i) => {
        const d = dropT(i), u = p(t, d, d + 0.32, ease.outQuart);
        A(b, 'opacity', (i === 0 ? p(t, tTrack + 0.5, tTrack + 0.55) : u).toFixed(3));
        A(b, 'transform', i === 0 ? '' : `translate(0 ${f2(-70 * (1 - u))})`);
      });
    });
    // a dozen: bracket over the twelve blocks
    const brk = sv('path', { d: `M${BX} ${BY - 26} V${BY - 40} H${BX + BWID} V${BY - 26}`, fill: 'none', stroke: '#fff', 'stroke-width': 2.5, 'stroke-linecap': 'round' }, G);
    const bl = 2 * 14 + BWID; A(brk, 'stroke-dasharray', bl);
    on(t => { A(brk, 'stroke-dashoffset', f2(bl * (1 - p(t, tDoz - 0.25, tDoz + 0.35, ease.out)))); A(brk, 'opacity', (1 - p(t, tShrink - 0.2, tShrink + 0.2)).toFixed(3)); });
    const doz = txt(L1, `<b style="font:850 72px/1 GNum;color:#fff">a dozen</b><span style="font:650 28px/1 GSans;color:rgba(255,255,255,.85);margin-left:18px">true evaluations</span>`, [960, 452], '', '#fff', { transform: 'translateX(-50%)' });
    rv(doz, tDoz - 0.1, tShrink + 0.1, { base: 'translateX(-50%)', spring: true, s0: 0.75 });
    const bud = txt(L1, `<b style="font:850 56px/1 GNum;color:#fff">20 h</b><span style="font:650 26px/1 GSans;color:rgba(255,255,255,.85);margin-left:14px">search budget</span>`, [BX + BWID, 788], '', '#fff', { transform: 'translateX(-100%)' });
    rv(bud, t20 - 0.1, tShrink + 0.1, { base: 'translateX(-100%)' });
    rv(txt(L1, 'even frontier coding agents', [BX, 788], '650 26px/1 GSans', 'rgba(255,255,255,.85)'), tAg, tShrink + 0.1);
    schem(L1, 'evaluations drawn evenly spaced', [BX, 870], tTrack + 0.3, tShrink + 0.1);
    sfx(t85, 'ui_pop_soft'); sfx(tTrack + 0.1, 'whoosh_soft', { db_offset: -6 });
    for (let i = 1; i < N; i++) sfx(dropT(i) + 0.25, 'ui_tick', { db_offset: -10 });
    sfx(tDoz, 'lock_in', { variant: 1, db_offset: -4 });
  }

  // ==================================================================== M02 · cheap proxies; a few small regions of code (targets)
  {
    const a = st('M02'), b = st('M03') + 0.6;
    const tCh = q('M02', 'cheap'), tBig = q('M02', 'large'), tFew = q('M02', 'few'), tTg = q('M02', 'targets'), tMe = q('M02', 'measured');
    rv(kick(L1, 'EXPENSIVE TRUE EVALUATIONS', [BX, 352], APPLE.orange), tShrink + 0.5, b);
    // cheap proxy evaluations: many quick teal ticks between the true evaluations
    const G = svgIn(L1, [0, 0, 1920, 1080]);
    const NT = 150, TY = 470;
    on(t => vis(G, t >= a && t <= b + 0.5 ? 1 : 0));
    const ticks = [...Array(NT)].map((_, i) => sv('rect', { x: f2(BX + 6 + (i / NT) * (BWID - 12) + (hash(i + 3) - 0.5) * 6), y: TY, width: 4, height: 30, rx: 2, fill: APPLE.teal, opacity: 0 }, G));
    rv(kick(L1, 'CHEAP PROXY EVALUATORS', [BX, 516], APPLE.teal), tCh, b);
    on(t => { if (t < a || t > b + 0.5) return; const out = p(t, b - 0.45, b); ticks.forEach((r, i) => A(r, 'opacity', (0.9 * p(t, tCh + i * 0.009, tCh + 0.12 + i * 0.009) * (1 - out)).toFixed(3))); });
    // the code: a field of regions; large speedups come from a few small ones = targets
    const CX = 330, CY = 590, COLS = 26, ROWS = 3, CW = 40, CH = 26, CG = 10, RG = 24;
    const cx_ = i => CX + (i % COLS) * (CW + CG), cy_ = i => CY + Math.floor(i / COLS) * (CH + RG);
    const field = box(L1, [CX - 24, CY - 22, COLS * (CW + CG) + 38, ROWS * (CH + RG) + 30], { borderRadius: '22px', background: 'rgba(255,255,255,.04)', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.12)' });
    rv(field, tBig - 0.1, b);
    const C = svgIn(L1, [0, 0, 1920, 1080]);
    on(t => vis(C, t >= tBig - 0.3 && t <= b + 0.5 ? 1 : 0));
    const TG = [31, 48, 66];                          // three regions (schematic)
    const cells = [...Array(COLS * ROWS)].map((_, i) => sv('rect', { x: cx_(i), y: cy_(i), width: CW, height: CH, rx: 6, fill: 'rgba(255,255,255,.14)', opacity: 0 }, C));
    const rulers = TG.map(() => sv('g', { opacity: 0 }, C));
    TG.forEach((i, k) => {
      const x = cx_(i), y = cy_(i), g = rulers[k];
      sv('rect', { x: x - 3, y: y + CH + 6, width: CW + 6, height: 12, rx: 4, fill: 'rgba(48,209,220,.28)', stroke: APPLE.teal, 'stroke-width': 1.5 }, g);
      for (let j = 1; j < 6; j++) sv('line', { x1: x - 3 + j * (CW + 6) / 6, y1: y + CH + 6, x2: x - 3 + j * (CW + 6) / 6, y2: y + CH + 12, stroke: APPLE.teal, 'stroke-width': 1.4 }, g);
    });
    on(t => {
      if (t < tBig - 0.3 || t > b + 0.5) return;
      const out = p(t, b - 0.45, b);
      cells.forEach((c, i) => {
        const isT = TG.includes(i), k = TG.indexOf(i);
        const lit = isT ? p(t, tFew + k * 0.12, tFew + 0.3 + k * 0.12) : 0;
        A(c, 'fill', lit > 0.5 ? '#ffffff' : 'rgba(255,255,255,.14)');
        A(c, 'style', lit > 0.5 ? `filter:drop-shadow(0 0 10px rgba(255,255,255,.8))` : '');
        A(c, 'opacity', (p(t, tBig + (i % COLS) * 0.012 + Math.floor(i / COLS) * 0.05, tBig + 0.25 + (i % COLS) * 0.012 + Math.floor(i / COLS) * 0.05) * (isT ? 1 : lerp(1, 0.55, p(t, tFew, tFew + 0.4))) * (1 - out)).toFixed(3));
      });
      rulers.forEach((g, k) => A(g, 'opacity', (p(t, tMe + k * 0.14, tMe + 0.3 + k * 0.14) * (1 - out)).toFixed(3)));
    });
    // labels: targets (white), measured much more cheaply (teal)
    const lbl = txt(L1, `<span style="font:750 30px/1 GSans;color:#fff">targets</span><span style="font:600 24px/1 GSans;color:rgba(255,255,255,.8);margin-left:14px">a few small regions of code</span>`, [CX - 24, 800], '', '#fff');
    rv(lbl, tTg - 0.1, b);
    const lead = sv('g', { opacity: 0 }, C);
    TG.forEach(i => { const x = cx_(i) + CW / 2, y = cy_(i) + CH; sv('path', { d: `M${x} ${y + 22} L${x} 790`, stroke: 'rgba(255,255,255,.5)', 'stroke-width': 1.5, 'stroke-dasharray': '3 4' }, lead); });
    on(t => A(lead, 'opacity', (p(t, tTg, tTg + 0.4) * (1 - p(t, b - 0.45, b))).toFixed(3)));
    rv(txt(L1, 'progress measured much more cheaply', [CX + 760, 800], '650 26px/1 GSans', APPLE.teal), tMe, b);
    schem(L1, 'counts of ticks and regions', [BX, 870], tCh + 0.3, b);
    sfx(tCh, 'reveal_shimmer', { db_offset: -8 }); sfx(tFew, 'glass_tick'); sfx(tTg, 'ui_tick'); sfx(tMe, 'glass_tick', { db_offset: -4 });
  }

  // ==================================================================== M03 · why it is hard: the authors' chain, in order
  {
    const a = st('M03') + 0.45, b = en('M03') + 0.85;                 // panels rise after M02's field has gone
    const PW = 520, PH = 420, PY = 384, PX = [120, 700, 1280];
    const tP = m3cue, tImp = q('M03', 'cannot'), tWrong = q('M03', 'reliable'), tSearch = q('M03', 'exploits');
    const L = ride(top, SY, a - 0.1, b, { fi: 0.3 });
    const panels = PX.map((x, i) => {
      const pn = box(L, [x, PY, PW, PH], { borderRadius: '28px', background: 'rgba(255,255,255,.035)', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.12)' });
      on(t => { const lit = p(t, tP[i] - 0.15, tP[i] + 0.35); S(pn, 'boxShadow', `inset 0 0 0 ${(1 + lit).toFixed(2)}px ${lit > 0.5 ? 'rgba(255,159,10,.75)' : 'rgba(255,255,255,.12)'}, 0 0 ${(40 * lit).toFixed(0)}px rgba(255,159,10,${(0.16 * lit).toFixed(3)})`); S(pn, 'background', `rgba(255,255,255,${(0.035 + 0.03 * lit).toFixed(3)})`); });
      rv(pn, a + i * 0.12, b, { dy: 20 });
      const o = orb(L, String(i + 1), [x + 28, PY + 26], APPLE.orange, 44); rv(o, a + 0.1 + i * 0.12, b, { spring: true, s0: 0.5 });
      return pn;
    });
    // chain arrows (However -> Moreover -> Even)
    const W = svgIn(L, [0, 0, 1920, 1080]);
    [0, 1].forEach(i => {
      const x = PX[i] + PW + 10, y = PY + PH / 2;
      const ar = sv('path', { d: `M${x} ${y} H${x + 40} M${x + 30} ${y - 9} L${x + 41} ${y} L${x + 30} ${y + 9}`, fill: 'none', stroke: APPLE.orange, 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, W);
      on(t => A(ar, 'opacity', (p(t, tP[i + 1] - 0.2, tP[i + 1] + 0.2) * (1 - p(t, b - 0.4, b))).toFixed(3)));
    });
    const words = [['HOWEVER', 'target-specific proxies'], ['MOREOVER', 'jointly: targets × proxies'], ['EVEN', 'proxies drift under search']];
    words.forEach(([k, s], i) => {
      rv(kick(L, k, [PX[i] + 88, PY + 40], APPLE.orange), tP[i] - 0.1, b);
      rv(txt(L, s, [PX[i] + 28, PY + PH - 92], '700 28px/1.2 GSans', '#fff'), tP[i], b);
    });
    // 1 · each target needs its own proxy; one by hand per target is impractical
    {
      const x0 = PX[0] + 40, y0 = PY + 104;
      const G = svgIn(L, [0, 0, 1920, 1080]);
      const items = [...Array(12)].map((_, i) => {
        const g = sv('g', { opacity: 0 }, G), cx = x0 + (i % 4) * 112, cy = y0 + Math.floor(i / 4) * 64;
        sv('rect', { x: cx, y: cy, width: 44, height: 26, rx: 6, fill: '#fff' }, g);
        const r = sv('rect', { x: cx + 52, y: cy + 4, width: [40, 24, 34, 30][i % 4], height: 18, rx: 4, fill: i < 4 ? 'rgba(48,209,220,.35)' : 'none', stroke: APPLE.teal, 'stroke-width': 1.6, 'stroke-dasharray': i < 4 ? '' : '4 4' }, g);
        if (i >= 4) { const qm = sv('text', { x: cx + 66, y: cy + 19, fill: APPLE.teal, 'font-family': 'GSans', 'font-size': 18, 'font-weight': 800, 'text-anchor': 'middle' }, g); qm.textContent = '?'; }
        return g;
      });
      on(t => items.forEach((g, i) => A(g, 'opacity', (i < 4 ? p(t, tP[0] + i * 0.1, tP[0] + 0.3 + i * 0.1) : p(t, tImp + (i - 4) * 0.06, tImp + 0.3 + (i - 4) * 0.06)) * (1 - p(t, b - 0.4, b)).toFixed(3))));
      rv(txt(L, 'one by hand for every target?', [PX[0] + 28, PY + PH - 50], '600 22px/1.2 GSans', 'rgba(255,255,255,.8)'), tImp + 0.2, b);
    }
    // 2 · targets x proxies must be found together: one good pair in the grid
    {
      const x0 = PX[1] + 70, y0 = PY + 104, NC = 7, NR = 4, S_ = 48;
      const G = svgIn(L, [0, 0, 1920, 1080]);
      const ax = sv('g', { opacity: 0 }, G);
      const tx_ = sv('text', { x: x0 + NC * S_ / 2, y: y0 - 10, fill: 'rgba(255,255,255,.75)', 'font-family': 'GSans', 'font-size': 22, 'font-weight': 650, 'text-anchor': 'middle' }, ax); tx_.textContent = 'targets →';
      const ty_ = sv('text', { x: x0 - 14, y: y0 + NR * S_ / 2, fill: APPLE.teal, 'font-family': 'GSans', 'font-size': 22, 'font-weight': 650, 'text-anchor': 'middle', transform: `rotate(-90 ${x0 - 16} ${y0 + NR * S_ / 2})` }, ax); ty_.textContent = 'proxies';
      const cells = [...Array(NC * NR)].map((_, i) => sv('rect', { x: x0 + (i % NC) * S_ + 4, y: y0 + Math.floor(i / NC) * S_ + 4, width: S_ - 8, height: S_ - 8, rx: 8, fill: 'rgba(255,255,255,.08)', stroke: 'rgba(255,255,255,.16)', 'stroke-width': 1, opacity: 0 }, G));
      const GOOD = 2 * NC + 4, BAD = [NC + 1, 3 * NC + 6];
      on(t => {
        if (t < tP[1] - 0.3 || t > b + 0.3) return;
        const out = p(t, b - 0.4, b);
        A(ax, 'opacity', (p(t, tP[1], tP[1] + 0.3) * (1 - out)).toFixed(3));
        const scan = (t - tP[1] - 0.3) / 1.4;           // a scan line sweeps the grid
        cells.forEach((c, i) => {
          const col = i % NC, d = scan * (NC + 2) - col;
          const h = d > 0 && d < 1.2 ? 1 - Math.abs(d - 0.6) / 0.6 : 0;
          const good = i === GOOD && t > tWrong - 0.1, bad = BAD.includes(i) && t > tP[1] + 0.9 && t < tWrong + 0.4;
          A(c, 'opacity', (p(t, tP[1] + col * 0.03, tP[1] + 0.25 + col * 0.03) * (1 - out)).toFixed(3));
          A(c, 'fill', good ? APPLE.green : bad ? 'rgba(255,69,58,.55)' : `rgba(255,255,255,${(0.08 + 0.3 * h).toFixed(3)})`);
          A(c, 'style', good ? `filter:drop-shadow(0 0 12px ${APPLE.green})` : '');
        });
      });
      rv(txt(L, 'promising target + faithful proxy', [PX[1] + 28, PY + PH - 50], '600 22px/1.2 GSans', 'rgba(255,255,255,.8)'), tWrong, b);
    }
    // 3 · a faithful proxy drifts: the proxy score keeps rising, the true score does not
    {
      const x0 = PX[2] + 50, y0 = PY + 110, w = 350, h = 180;
      const G = svgIn(L, [0, 0, 1920, 1080]);
      const axes = sv('path', { d: `M${x0} ${y0} V${y0 + h} H${x0 + w}`, fill: 'none', stroke: 'rgba(255,255,255,.4)', 'stroke-width': 2, opacity: 0 }, G);
      const prox = sv('path', { d: '', fill: 'none', stroke: APPLE.teal, 'stroke-width': 4, 'stroke-linecap': 'round', style: `filter:drop-shadow(0 0 6px ${APPLE.teal})` }, G);
      const tru = sv('path', { d: '', fill: 'none', stroke: APPLE.orange, 'stroke-width': 4, 'stroke-linecap': 'round', 'stroke-dasharray': '1 0' }, G);
      const lp = sv('text', { x: x0 + w + 8, y: y0 + 10, fill: APPLE.teal, 'font-family': 'GSans', 'font-size': 22, 'font-weight': 700, opacity: 0 }, G); lp.textContent = 'proxy';
      const lt = sv('text', { x: x0 + w + 8, y: y0 + h * 0.62, fill: APPLE.orange, 'font-family': 'GSans', 'font-size': 22, 'font-weight': 700, opacity: 0 }, G); lt.textContent = 'true';
      const ls = sv('text', { x: x0 + w / 2, y: y0 + h + 30, fill: 'rgba(255,255,255,.7)', 'font-family': 'GSans', 'font-size': 22, 'font-weight': 650, 'text-anchor': 'middle', opacity: 0 }, G); ls.textContent = 'search →';
      const PXY = (u, k) => { const x = x0 + u * w; const yp = y0 + h - h * (0.12 + 0.82 * u); const yt = y0 + h - h * (0.12 + 0.82 * Math.min(u, 0.42) + 0.04 * Math.max(0, u - 0.42)); return k ? [x, yt] : [x, yp]; };
      on(t => {
        if (t < tP[2] - 0.3 || t > b + 0.3) return;
        const out = p(t, b - 0.4, b), sh = p(t, tP[2] - 0.1, tP[2] + 0.3) * (1 - out);
        [axes, lp, lt, ls].forEach(e => A(e, 'opacity', sh.toFixed(3)));
        const u = p(t, tP[2] + 0.2, tSearch + 1.0, ease.inOut);
        let dP = '', dT = '';
        for (let k = 0; k <= 40; k++) { const v = (k / 40) * u; const [xa, ya] = PXY(v, 0), [xb, yb] = PXY(v, 1); dP += `${k ? 'L' : 'M'}${f2(xa)} ${f2(ya)}`; dT += `${k ? 'L' : 'M'}${f2(xb)} ${f2(yb)}`; }
        A(prox, 'd', dP); A(tru, 'd', dT); A(prox, 'opacity', sh.toFixed(3)); A(tru, 'opacity', sh.toFixed(3));
        A(lt, 'y', f2(PXY(u, 1)[1] + 6)); A(lp, 'y', f2(PXY(u, 0)[1] + 6)); A(lt, 'x', f2(PXY(u, 1)[0] + 10)); A(lp, 'x', f2(PXY(u, 0)[0] + 10));
      });
      rv(txt(L, 'search exploits discrepancies', [PX[2] + 28, PY + PH - 50], '600 22px/1.2 GSans', 'rgba(255,255,255,.8)'), tSearch, b);
    }
    schem(L, '', [1700, 870], a + 0.3, b);
    tP.forEach(t => sfx(t, 'ui_tick'));
    sfx(tWrong, 'success_soft', { db_offset: -8 });
  }
}
