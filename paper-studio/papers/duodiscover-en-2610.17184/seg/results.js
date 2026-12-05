// RESULTS (R01–R08) — DuoDiscover EN Full-Length Edition.
// One results wall with all 17 crops (Figures 1, 3–12 · Tables 1–6) on a dark light-table;
// camera opens on the full wall, then visits each group in narration order.
// Every number on screen is quoted from paper.pdf:
//   Table 1 p.6 · Figure 5 + App. C.3 p.21 · Figure 7 + text p.23 · Figure 3 / §3.2 p.7–8 · Figures 1, 8, 9 (p.1, 24, 27)
//   · Table 2 p.8 · Table 3 + Figure 4 p.9 · Tables 4–6 p.10 · Figure 10 / 11 + App. E.2 p.29–30.
import { S, A, vis, el, sv, on, p, ease, clamp, lerp, keys, spring, sfx } from '../../../engine/core.js';
import { fit } from '../../../engine/camera.js';
import { Board, marker, outline, colorSweep } from '../../../engine/paper.js';
import { glassPanel } from '../../../engine/glass.js';
import { chapterCard, APPLE } from '../../../engine/glassui.js';

const DUO = '#4aa3ff', CC = '#ff5a4f', TEAL = APPLE.teal, GREY = '#aeb4c2', TAN = '#e0b07a', RED = '#ff5a4f';
const rgba = (hex, a) => { const h = hex.replace('#', ''); return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${a})`; };
const dot = c => `<i style="display:inline-block;width:14px;height:14px;border-radius:7px;background:${c};box-shadow:0 0 12px ${c};margin-right:10px;vertical-align:1px"></i>`;

export default async function section(ctx) {
  const { world, scr, cam, base, at, st, en, END, G, SEC, REFS, BLUE_HL } = ctx;
  const T0 = SEC.res;

  // ================================================================== cues (English script)
  const tCut = T0 + 0.15;                                      // entry: camera cuts to the wall under a frosted glass pane
  const tc = {
    deal: tCut - 0.32, every: at('R01', 'every method'), h8: at('R01', '8 hours'),
    tab1: at('R02', 'Table 1'), duo: at('R02', 'DuoDiscover'), above: at('R02', 'outperforms'), six: at('R02', 'six benchmarks'),
    r03: st('R03'), sol: at('R03', 'SOL-Exec'), first: at('R03', 'ranks first'), n121: at('R03', '121'), fa4: at('R03', 'FA4'), tpu: at('R03', 'TPU'),
    real: at('R04', 'real systems'), vllm: at('R04', 'vLLM'), free: at('R04', 'FreeToken'), sqlite: at('R04', 'SQLite'), zstd: at('R04', 'zstd'),
    beats: at('R04', 'beats'), n192: at('R04', '1.92'), vllm2: at('R04', 'vLLM', 1),
    chip: at('R05', 'chip design'), dpc4: at('R05', 'DPC4'), tab2: at('R05', 'Table 2'), arch: at('R05', 'ArchAgent'), human: at('R05', 'best human'),
    r06: st('R06'), yard: at('R06', 'Yardsticks'), n22: at('R06', '22'), faster: at('R06', 'faster'), ccfin: at('R06', 'Claude Code'), h28: at('R06', '2.8 hours'),
    abl: at('R07', 'ablations'), step: at('R07', 'adding each'), full: at('R07', 'raises performance'), untested: at('R07', 'untested'), remove: at('R07', 'removing'),
    r08: st('R08'), gem: at('R08', 'Gemini'), same: at('R08', 'same pattern'), fleet: at('R08', 'fleet'), n16: at('R08', '16 agents'), n8596: at('R08', '85.96'),
  };
  const tF4 = tc.ccfin - 0.15;

  // ================================================================== the wall: re-place the 17 crops (world x >= 6000, y >= 2600)
  // row 1, left -> right: G0 Table 1 · G1 Figure 5 over [Figure 6 | Figure 7] · G2 [Figure 1 | Figure 3] / [Figure 8 | Figure 9]
  // row 2, right -> left: G3 Table 2 · G4 [Figure 4] [Table 3 / Figure 12] · G5 [Table 4 | Table 5] · G6 [Figure 10 | Figure 11 | Table 6]
  const GAP = 60, GG = 150, P = {};
  const W = id => G[id].w, Hh = id => G[id].h;
  const X = id => P[id][0], Y = id => P[id][1], R = id => P[id][0] + W(id), Bm = id => P[id][1] + Hh(id);
  const put = (id, x, y) => { P[id] = [x, y]; };
  put('T1', 0, 0);
  const g1 = R('T1') + GG;
  put('F6', g1, Hh('F5') + GAP); put('F7', R('F6') + GAP, Y('F6'));
  put('F5', (g1 + R('F7')) / 2 - W('F5') / 2, 0);
  put('T1', 0, Y('F6') - Hh('T1') - GAP / 2);                     // Table 1 sits level between Figure 5 and Figures 6–7
  const g2 = R('F7') + GG;
  put('F1', g2, Y('F6')); put('F3', R('F1') + GAP, Y('F6'));
  const r2 = Math.max(Bm('F1'), Bm('F3')) + GAP;
  put('F8', g2, r2); put('F9', X('F3'), r2);
  const y2 = Math.max(Bm('F8'), Bm('F9'), Bm('F7')) + GG;
  put('T2', R('F9') - W('T2'), y2);
  put('T3', X('T2') - GG - W('T3'), y2); put('F12', X('T3'), Bm('T3') + GAP);
  put('F4', X('T3') - GAP - W('F4'), y2);
  put('T5', X('F4') - GG - W('T5'), y2); put('T4', X('T5') - GAP - W('T4'), y2);
  put('T6', X('T4') - GG - W('T6'), y2); put('F11', X('T6') - GAP - W('F11'), y2); put('F10', X('F11') - GAP - W('F10'), y2);
  const ox = 6000 - Math.min(...Object.values(P).map(v => v[0])), oy = 2600 - Math.min(...Object.values(P).map(v => v[1]));
  for (const id in P) { const b = G[id]; b.x = ox + P[id][0]; b.y = oy + P[id][1]; Object.assign(b.root.style, { left: b.x + 'px', top: b.y + 'px' }); }
  const wb = id => [G[id].x, G[id].y, G[id].x + G[id].w, G[id].y + G[id].h];
  const U = bs => bs.reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]);
  const box = (...ids) => U(ids.map(wb));
  const shot = (bx, [l, t, r, b]) => fit(bx, { l, t, r, b });
  const ORDER = ['T1', 'F5', 'F6', 'F7', 'F1', 'F3', 'F8', 'F9', 'T2', 'T3', 'F12', 'F4', 'T5', 'T4', 'T6', 'F11', 'F10'];

  // ================================================================== light: the visited crops are lit, the wall stays dim
  const LIT = {};
  const light = (ids, a, b) => ids.forEach(id => (LIT[id] ||= []).push([a, b]));
  const litAt = (id, t) => (LIT[id] || []).reduce((m, [a, b]) => Math.max(m, Math.min(p(t, a - 0.25, a + 0.35), 1 - p(t, b - 0.35, b + 0.25))), 0);
  const tDim = tc.every + 0.35;
  const floor = t => lerp(0.6, 0.24, p(t, tDim, tDim + 0.9));
  const dealT = id => tc.deal + ORDER.indexOf(id) * 0.03;
  const opa = {};
  for (const id of ORDER) {
    const b = G[id], t0 = dealT(id);
    opa[id] = t => clamp((t - t0) / 0.2) * (floor(t) + (1 - floor(t)) * litAt(id, t));
    b.update = t => {                                           // replaces the default show() window of film.js
      const o = opa[id](t);
      vis(b.root, o); b.visible = o > 0.001;
      if (!b.visible) return;
      const u = clamp(spring(t - t0, 1.5, 0.82));               // the crops are dealt onto the table from depth
      S(b.root, 'transform', u > 0.999 ? 'none' : `translateZ(${(-700 * (1 - u)).toFixed(1)}px)`);
    };
  }
  light(['T1'], tc.every + 0.2, tc.r03 + 0.2);
  light(['F5'], tc.r03 - 0.2, tc.fa4 + 0.3);
  light(['F6', 'F7'], tc.fa4 - 0.4, tc.real + 0.3);
  light(['F3'], tc.real - 0.2, tc.chip + 0.5);
  light(['F1', 'F8', 'F9'], tc.beats - 0.3, tc.chip + 0.5);
  light(['T2'], tc.chip + 0.1, tc.r06 + 0.3);
  light(['T3', 'F12'], tc.r06 - 0.2, tF4 + 0.2);
  light(['F4'], tF4 - 0.3, tc.abl + 0.3);
  light(['T4', 'T5'], tc.abl - 0.2, tc.r08 + 0.3);
  light(['T6'], tc.r08 - 0.3, tc.fleet + 0.3);
  light(['F10', 'F11'], tc.fleet - 0.4, END + 2);

  // non-data parts (captions, sub-captions, the method diagram of Figure 1 (a)) dim while a crop is lit (pt boxes)
  const DIMS = {
    T1: [[60, 72, 535, 149]], F5: [[62, 251, 525, 278]], F6: [[62, 405, 535, 433]], F7: [[62, 465, 535, 493]],
    F1: [[60, 542, 205, 669], [60, 669, 535, 695]], F3: [[60, 226, 535, 253]], F8: [[60, 251, 535, 322]], F9: [[60, 254, 536, 326]],
    T2: [[296, 336, 535, 427]], T3: [[60, 79, 536, 129]], F12: [[60, 291, 536, 319]], F4: [[60, 312, 536, 340]],
    T4: [[68, 79, 302, 116]], T5: [[318, 79, 530, 116]], T6: [[297, 244, 533, 282]], F10: [[305, 232, 535, 260]], F11: [[325, 348, 535, 376]],
  };
  const DIMFROM = { T1: tc.tab1, F5: tc.sol + 0.3, F6: tc.fa4 + 0.4, F7: tc.fa4 + 0.4, F3: tc.vllm, F1: tc.beats + 0.6, F8: tc.beats + 0.6, F9: tc.beats + 0.6,
    T2: tc.tab2, T3: tc.faster, F12: tc.faster, F4: tF4 + 0.4, T4: tc.step, T5: tc.step, T6: tc.gem + 0.3, F10: tc.fleet + 0.5, F11: tc.fleet + 0.5 };
  for (const id of ORDER) {
    const b = G[id], [cx0, cy0, cx1, cy1] = b.c, from = DIMFROM[id];
    const d = DIMS[id].map(([x0, y0, x1, y1]) => `M${Math.max(x0, cx0 - 1)} ${Math.max(y0, cy0 - 1)}H${Math.min(x1, cx1 + 1)}V${Math.min(y1, cy1 + 1)}H${Math.max(x0, cx0 - 1)}Z`).join('');
    const path = sv('path', { d, fill: '#070910' }, b.ovs);
    on(t => { if (b.visible) vis(path, 0.5 * litAt(id, t) * p(t, from, from + 0.6)); });
  }

  // soft light pool on the table under the visited group (world layer, behind the paper)
  const pool = el('div', '', null, { position: 'absolute', left: '0', top: '0', width: '1000px', height: '1000px', borderRadius: '50%', pointerEvents: 'none',
    transformOrigin: '0 0', background: 'radial-gradient(closest-side, rgba(90,150,255,.30), rgba(90,150,255,.11) 48%, rgba(90,150,255,0) 100%)' });
  world.insertBefore(pool, world.firstChild);
  const PK = [];                                                // [t, [cx, cy, w, h]]
  const poolAt = (t0, t1, bx, kx = 1.5, ky = 1.9) => { const v = [(bx[0] + bx[2]) / 2, (bx[1] + bx[3]) / 2, (bx[2] - bx[0]) * kx, (bx[3] - bx[1]) * ky]; if (PK.length) PK.push([t0, PK[PK.length - 1][1]]); PK.push([t1, v]); };
  on(t => {
    const o = p(t, tc.deal, tc.deal + 0.8); vis(pool, o); if (o <= 0 || !PK.length) return;
    const [cx, cy, w, h] = keys(t, PK, ease.inOut);
    S(pool, 'transform', `translate3d(${(cx - w / 2).toFixed(1)}px,${(cy - h / 2).toFixed(1)}px,-4px) scale(${(w / 1000).toFixed(4)},${(h / 1000).toFixed(4)})`);
  });

  // ================================================================== camera: one shot per beat, flights pass over the wall
  const fly = (t0, t1, to, o = {}) => {
    const from = cam.pose(t0);
    cam.move(t0, t1, { x: to.x, y: to.y, z: to.z, ...(o.reset ? { ry: 0, rz: 0 } : {}) }, ease.inOutQuint);
    const m = (t0 + t1) / 2, tilt = o.tilt ?? 4;
    if (tilt) { cam.move(t0, m, { rx: tilt }, ease.inOut); cam.move(m, t1, { rx: 0 }, ease.inOut); }
    if (o.dip) cam.move(t0, t1, { z: Math.min(from.z, to.z) * o.dip }, u => Math.sin(Math.PI * u) ** 2);   // short crane-out mid-flight
    sfx(t0 + 0.05, 'whoosh_soft', { db_offset: -7 });
  };
  const drift = (t0, t1, o = {}) => { const c = cam.pose(t0); cam.move(t0, t1, { x: c.x + (o.dx || 0), y: c.y + (o.dy || 0), z: c.z * (o.dz ?? 1.03) }, ease.sine); };

  const ALL = Object.keys(P), bWall = box(...ALL);
  const pWall = shot(bWall, [80, 150, 1840, 930]);
  // entry (no empty frames): the previous view pushes in a little while a frosted pane slides across; under full cover the
  // camera cuts to a close view of the wall, then pulls back to the whole wall as the crops are dealt onto it
  { const c = cam.pose(tCut - 0.45); cam.move(tCut - 0.45, tCut, { z: c.z * 1.06 }, ease.in); }
  cam.cut(tCut, { x: pWall.x, y: pWall.y, z: pWall.z * 1.3, rx: 0, ry: 0, rz: 0 });
  cam.move(tCut, tCut + 1.25, { x: pWall.x, y: pWall.y, z: pWall.z }, ease.out);
  const pane = el('div', '', scr, { position: 'absolute', left: '0', top: '-240px', width: '3200px', height: '1560px', pointerEvents: 'none',
    backdropFilter: 'blur(34px) saturate(1.25) brightness(0.6)', background: 'linear-gradient(90deg, rgba(20,26,40,.18), rgba(20,26,40,.36) 50%, rgba(20,26,40,.18))',
    WebkitMaskImage: 'linear-gradient(90deg, transparent 0, #000 320px, #000 2880px, transparent 3200px)', maskImage: 'linear-gradient(90deg, transparent 0, #000 320px, #000 2880px, transparent 3200px)' });
  el('div', '', pane, { position: 'absolute', top: '0', bottom: '0', left: '2830px', width: '70px', background: 'linear-gradient(90deg, rgba(255,255,255,0), rgba(190,215,255,.30), rgba(255,255,255,0))' });
  el('div', '', pane, { position: 'absolute', top: '0', bottom: '0', left: '300px', width: '70px', background: 'linear-gradient(90deg, rgba(255,255,255,0), rgba(190,215,255,.22), rgba(255,255,255,0))' });
  const PANE = [[tCut - 0.36, -3700], [tCut - 0.05, -660], [tCut + 0.06, -560], [tCut + 0.46, 2400]];
  on(t => {
    const on_ = t > PANE[0][0] && t < PANE[3][0]; vis(pane, on_ ? 1 : 0); if (!on_) return;
    S(pane, 'transform', `translateX(${keys(t, PANE, ease.inOut).toFixed(1)}px) skewX(-12deg)`);
  });
  sfx(tCut - 0.3, 'whoosh_soft', { db_offset: -5 });
  poolAt(tc.deal, tc.deal + 0.01, bWall, 1.1, 1.3);
  const bT1 = box('T1');
  const tFly1 = Math.max(tCut + 1.3, tc.every + 0.25);
  const tS1 = Math.max(tFly1 + 0.9, tc.h8 + 0.1);
  drift(tCut + 1.25, tFly1, { dz: 1.08, dx: ((bT1[0] + bT1[2]) / 2 - pWall.x) * 0.1, dy: ((bT1[1] + bT1[3]) / 2 - pWall.y) * 0.1 });
  fly(tFly1, tS1, shot(bT1, [110, 118, 1810, 800]), { tilt: 5 }); poolAt(tFly1, tS1, bT1);
  drift(tS1, tc.r03 - 0.25, { dz: 1.035, dx: 10 });
  const tS2 = tc.r03 + 0.75;
  fly(tc.r03 - 0.25, tS2, shot(box('F5'), [110, 118, 1810, 790]), { dip: 0.8 }); poolAt(tc.r03 - 0.25, tS2, box('F5'));
  drift(tS2, tc.fa4 - 0.3, { dz: 1.03, dx: -8 });
  const tS3 = tc.fa4 + 0.55;
  fly(tc.fa4 - 0.3, tS3, shot(box('F6', 'F7'), [70, 172, 1850, 935]), { tilt: 3 }); poolAt(tc.fa4 - 0.3, tS3, box('F6', 'F7'), 1.3, 1.5);
  drift(tS3, tc.real - 0.15, { dz: 1.02 });
  const tS4 = Math.max(tc.real + 0.7, tc.vllm - 0.05);
  fly(tc.real - 0.15, tS4, shot(box('F3'), [100, 116, 1820, 706]), { dip: 0.72 }); poolAt(tc.real - 0.15, tS4, box('F3'));
  drift(tS4, tc.beats - 0.2, { dz: 1.025, dx: 6 });
  const tS5 = tc.beats + 0.75;
  fly(tc.beats - 0.2, tS5, shot(box('F1', 'F3', 'F8', 'F9'), [100, 104, 1820, 900]), { tilt: 3 }); poolAt(tc.beats - 0.2, tS5, box('F1', 'F3', 'F8', 'F9'), 1.3, 1.4);
  drift(tS5, tc.chip + 0.1, { dz: 1.02 });
  const tS6 = tc.chip + 1.1;
  fly(tc.chip + 0.1, tS6, shot(box('T2'), [70, 118, 1190, 945]), { dip: 0.8 }); poolAt(tc.chip + 0.1, tS6, box('T2'), 1.9, 1.7);
  drift(tS6, tc.r06 - 0.1, { dz: 1.035, dx: -6 });
  const tS7 = tc.r06 + 0.85;
  fly(tc.r06 - 0.1, tS7, shot(box('T3', 'F12'), [70, 112, 1110, 945]), { tilt: 4 }); poolAt(tc.r06 - 0.1, tS7, box('T3', 'F12'), 1.6, 1.4);
  drift(tS7, tF4 - 0.2, { dz: 1.025 });
  const tS8 = tF4 + 0.65;
  fly(tF4 - 0.2, tS8, shot(box('F4'), [110, 118, 1810, 680]), { tilt: 3 }); poolAt(tF4 - 0.2, tS8, box('F4'));
  drift(tS8, tc.abl - 0.15, { dz: 1.03, dx: 8 });
  const tS9 = tc.abl + 0.85;
  fly(tc.abl - 0.15, tS9, shot(box('T4', 'T5'), [110, 118, 1810, 700]), { dip: 0.85 }); poolAt(tc.abl - 0.15, tS9, box('T4', 'T5'));
  drift(tS9, tc.r08 - 0.35, { dz: 1.04, dx: -10 });
  const tS11 = tc.r08 + 0.6;
  fly(tc.r08 - 0.35, tS11, shot(box('T6'), [90, 118, 1180, 945]), { tilt: 4 }); poolAt(tc.r08 - 0.35, tS11, box('T6'), 1.9, 1.7);
  drift(tS11, tc.fleet - 0.3, { dz: 1.03 });
  const tS12 = tc.fleet + 0.55;
  fly(tc.fleet - 0.3, tS12, shot(box('F10', 'F11'), [110, 118, 1810, 712]), { tilt: 3 }); poolAt(tc.fleet - 0.3, tS12, box('F10', 'F11'));
  drift(tS12, END + 0.5, { dz: 1.05, dx: 12 });

  // ================================================================== building blocks
  // --- rows that lift off the page: a copy of the row (same vector page, clipped, pruned) rises in 3D over a recess
  function prune(b) {
    const root = b.svg, inv = root.getCTM().inverse(), [cx0, cy0, cx1, cy1] = b.c;
    for (const e of [...root.querySelectorAll('use, path, image, rect, line, polyline, polygon, circle, text')]) {
      if (e.closest('defs,clipPath,mask,symbol,pattern')) continue;
      let bb; try { bb = e.getBBox(); } catch { continue; }
      const m = inv.multiply(e.getCTM());
      const a = new DOMPoint(bb.x, bb.y).matrixTransform(m), c = new DOMPoint(bb.x + bb.width, bb.y + bb.height).matrixTransform(m);
      if (Math.max(a.x, c.x) < cx0 - 2 || Math.min(a.x, c.x) > cx1 + 2 || Math.max(a.y, c.y) < cy0 - 2 || Math.min(a.y, c.y) > cy1 + 2) e.remove();
    }
  }
  async function lift(id, ptBox, t0, t1, o = {}) {
    const b = G[id], [wx0, wy0] = b.world(ptBox);
    const rb = await Board.make(world, { base, n: b.n, x: wx0, y: wy0, k: b.k, clip: ptBox });
    prune(rb);
    const col = o.col || DUO, z = o.z ?? 46, sc = o.s ?? 0.03;
    Object.assign(rb.root.style, { borderRadius: '5px', transformOrigin: '50% 50%', boxShadow: 'none' });
    el('div', '', rb.root, { position: 'absolute', inset: '0', borderRadius: '5px', pointerEvents: 'none', background: rgba(col, o.tint ?? 0.08), mixBlendMode: 'multiply' });
    const [lx0, ly0, lx1, ly1] = b.local(ptBox);
    const slot = el('div', '', b.ov, { position: 'absolute', left: lx0 + 'px', top: ly0 + 'px', width: lx1 - lx0 + 'px', height: ly1 - ly0 + 'px', borderRadius: '5px',
      background: 'rgba(14,18,32,.14)', boxShadow: 'inset 0 3px 9px rgba(0,0,0,.30)' });
    const prog = t => clamp(spring(t - t0, 1.7, 0.8)) * (1 - (t1 ? p(t, t1, t1 + 0.45) : 0));
    on(t => {
      const op = opa[id](t), u = prog(t);
      rb.visible = op > 0.001;
      // kept laid out (near-zero opacity) while flat, so anchors on it are valid before and after the lift
      vis(rb.root, rb.visible ? (u > 0.004 ? op : 0.004) : 0); vis(slot, rb.visible ? u * op : 0);
      if (!rb.visible) return;
      S(rb.root, 'transform', `translateZ(${(0.6 + z * u).toFixed(2)}px) scale(${(1 + sc * u).toFixed(4)})`);
      S(rb.root, 'boxShadow', u > 0.004 ? `0 ${(16 * u).toFixed(1)}px ${(36 * u).toFixed(1)}px rgba(0,0,0,${(0.5 * u).toFixed(3)}), 0 0 0 ${(2 * u).toFixed(2)}px ${rgba(col, (0.95 * u).toFixed(3))}, 0 0 ${(34 * u).toFixed(1)}px ${rgba(col, (0.45 * u).toFixed(3))}` : 'none');
    });
    if (o.sound !== false) sfx(t0, 'ui_pop_soft', { db_offset: -9 });
    return { rb, anchor: bx => rb.anchor(bx) };
  }
  // small red "lower" marker at the right end of a table row (world layer, stays on the page)
  function lowerMark(id, ptBox, t0) {
    const b = G[id], [, ly0, lx1, ly1] = b.local(ptBox), s = 12 * b.k;
    const d = el('div', '', b.ov, { position: 'absolute', left: lx1 + 3 * b.k + 'px', top: (ly0 + ly1) / 2 - s / 2 + 'px', width: s + 'px', height: s + 'px', borderRadius: '50%',
      background: RED, color: '#fff', font: `800 ${Math.round(9 * b.k)}px/${s}px GSans`, textAlign: 'center', boxShadow: `0 0 ${4 * b.k}px ${rgba(RED, 0.8)}` });
    d.textContent = '↓';
    on(t => { if (!b.visible) return; const u = clamp(spring(t - t0, 2.4, 0.7)); vis(d, clamp((t - t0) / 0.12)); S(d, 'transform', `scale(${lerp(0.3, 1, u).toFixed(3)})`); });
  }

  // --- citation lines (screen layer, under the hero cards): number -> the cell / label it is printed in
  const CS = sv('svg', { class: 'scrsvg', width: 1920, height: 1080 }, scr);
  function cite(fromEl, toEl, t0, t1, o = {}) {
    const col = o.col || '#7cc0ff', g = sv('g', {}, CS);
    const glow = sv('path', { fill: 'none', stroke: col, 'stroke-width': 9, 'stroke-linecap': 'round', opacity: 0.18 }, g);
    const ln = sv('path', { fill: 'none', stroke: col, 'stroke-width': o.w ?? 2.6, 'stroke-linecap': 'round' }, g);
    const d0 = sv('circle', { r: 5.5, fill: col }, g);
    const ring = sv('rect', { fill: col, 'fill-opacity': 0, stroke: col, 'stroke-width': 2.8, rx: 8 }, g);
    const head = sv('circle', { r: 4.5, fill: '#fff' }, g);
    on(t => {
      const show = Math.min(p(t, t0 - 0.02, t0 + 0.08), 1 - p(t, t1 - 0.3, t1));
      if (show <= 0) { vis(g, 0); return; }
      const fr = fromEl.getBoundingClientRect(), tr = toEl.getBoundingClientRect();
      if (fr.width < 1 || tr.width < 1 || tr.right < 0 || tr.left > 1920 || tr.bottom < 0 || tr.top > 1080) { vis(g, 0); return; }
      vis(g, show);
      const pd = o.pad ?? 5, r0 = [tr.left - pd, tr.top - pd, tr.right + pd, tr.bottom + pd];
      const tcx = (r0[0] + r0[2]) / 2, tcy = (r0[1] + r0[3]) / 2, fcx = (fr.left + fr.right) / 2 + (o.dx || 0), fcy = (fr.top + fr.bottom) / 2;
      const vert = o.dir ? o.dir === 'v' : Math.abs(tcy - fcy) > Math.abs(tcx - fcx) * 0.6;
      let sx, sy, ex, ey, d;
      if (vert) {
        const up = tcy < fcy; sx = fcx; sy = up ? fr.top - 8 : fr.bottom + 8; ex = tcx; ey = up ? r0[3] : r0[1];
        const k = Math.abs(ey - sy) * 0.55, sg = Math.sign(ey - sy);
        d = `M${sx.toFixed(1)},${sy.toFixed(1)} C${sx.toFixed(1)},${(sy + sg * k).toFixed(1)} ${ex.toFixed(1)},${(ey - sg * k).toFixed(1)} ${ex.toFixed(1)},${ey.toFixed(1)}`;
      } else {
        const lf = tcx < fcx; sx = lf ? fr.left - 8 : fr.right + 8; sy = fcy + (o.dy || 0); ex = lf ? r0[2] : r0[0]; ey = tcy;
        const k = Math.abs(ex - sx) * 0.55, sg = Math.sign(ex - sx);
        d = `M${sx.toFixed(1)},${sy.toFixed(1)} C${(sx + sg * k).toFixed(1)},${sy.toFixed(1)} ${(ex - sg * k).toFixed(1)},${ey.toFixed(1)} ${ex.toFixed(1)},${ey.toFixed(1)}`;
      }
      A(ln, 'd', d); A(glow, 'd', d);
      const L = ln.getTotalLength(), u = p(t, t0, t0 + 0.5, ease.out), da = `${L.toFixed(1)} ${(L + 2).toFixed(1)}`, off = (L * (1 - u)).toFixed(1);
      A(ln, 'stroke-dasharray', da); A(ln, 'stroke-dashoffset', off); A(glow, 'stroke-dasharray', da); A(glow, 'stroke-dashoffset', off);
      A(d0, 'cx', sx.toFixed(1)); A(d0, 'cy', sy.toFixed(1));
      const hp = ln.getPointAtLength(L * u); vis(head, u > 0 && u < 1 ? 1 : 0); A(head, 'cx', hp.x.toFixed(1)); A(head, 'cy', hp.y.toFixed(1));
      const v = p(t, t0 + 0.36, t0 + 0.72, ease.out), rw = r0[2] - r0[0], rh = r0[3] - r0[1], per = 2 * (rw + rh);
      A(ring, 'x', r0[0].toFixed(1)); A(ring, 'y', r0[1].toFixed(1)); A(ring, 'width', rw.toFixed(1)); A(ring, 'height', rh.toFixed(1));
      A(ring, 'stroke-dasharray', `${per.toFixed(1)} ${(per + 2).toFixed(1)}`); A(ring, 'stroke-dashoffset', (per * (1 - v)).toFixed(1));
      A(ring, 'fill-opacity', (0.13 * v).toFixed(3));
    });
    if (o.sound) sfx(t0, 'glass_tick', { db_offset: -8 });
  }

  // --- hero number card: glass, kicker, big number settling digit by digit, unit, sub-lines (staged)
  function hero(o) {
    const [x, y, w, h] = o.box, size = o.size ?? 132, col = o.col || DUO, row = o.layout === 'row';
    const card = glassPanel(scr, [x, y, w, h], { r: 30, tone: 'dark', edge: 16, bezel: 28, blur: 18, sat: 1.7 });
    card.style.transformOrigin = '50% 50%';
    card.style.background = 'linear-gradient(180deg, rgba(28,32,46,.52), rgba(9,11,19,.66))';
    const body = el('div', '', card, { position: 'absolute', inset: '0', display: 'flex', flexDirection: row ? 'row' : 'column', alignItems: row ? 'center' : 'flex-start',
      justifyContent: 'center', gap: row ? '38px' : '0px', padding: row ? '0 40px' : '0 42px', boxSizing: 'border-box' });
    const kick = el('div', '', null, { font: '600 22px/1.2 GMono', letterSpacing: '0.1em', color: rgba(col, 0.95), whiteSpace: 'nowrap' });
    kick.innerHTML = o.kicker;
    const numBox = el('div', '', null, { position: 'relative', isolation: 'isolate', font: `800 ${size}px/1 GNum`, letterSpacing: '-0.025em', color: '#fff', whiteSpace: 'nowrap', flex: 'none',
      margin: row ? '0' : '10px 0 6px -4px' });
    const halo = el('div', '', numBox, { position: 'absolute', left: '50%', top: '52%', width: size * 3 + 'px', height: size * 1.7 + 'px', marginLeft: -size * 1.5 + 'px',
      marginTop: -size * 0.85 + 'px', borderRadius: '50%', zIndex: '-1', background: `radial-gradient(closest-side, ${rgba(col, 0.55)}, ${rgba(col, 0)})` });
    const digs = [], units = [];
    for (const [txt, kind] of o.parts) {
      if (kind === 'd') { for (const ch of txt) { const d = el('span', '', numBox, { display: 'inline-block' }); d.textContent = ch; digs.push(d); } continue; }
      const u = el('span', '', numBox, { display: 'inline-block', whiteSpace: 'pre', font: `${kind === 'x' ? 600 : 750} ${Math.round(size * (kind === 'x' ? 0.4 : 0.44))}px/1 GNum`,
        color: kind === 'x' ? 'rgba(255,255,255,.5)' : rgba(col, 1), marginLeft: '0.05em', letterSpacing: '0' });
      u.textContent = txt; units.push(u);
    }
    const txt = el('div', '', null, { display: 'flex', flexDirection: 'column', gap: '10px', minWidth: '0' });
    if (row) { body.append(numBox, txt); txt.append(kick); } else body.append(kick, numBox, txt);
    const sub = o.sub ? el('div', '', txt, { font: '500 26px/1.3 GSans', color: 'rgba(255,255,255,.86)', whiteSpace: 'nowrap' }) : null;
    if (sub) sub.innerHTML = o.sub;
    const lines = (o.lines || []).map(([t, html, css]) => { const d = el('div', '', txt, { font: '600 26px/1.25 GSans', color: '#fff', whiteSpace: 'nowrap', ...(css || {}) }); d.innerHTML = html; return [t, d]; });
    const sweepEl = el('div', '', card, { position: 'absolute', top: '-20px', bottom: '-20px', left: '0', width: Math.round(w * 0.42) + 'px', pointerEvents: 'none', zIndex: '4',
      background: 'linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,.13) 50%, rgba(255,255,255,0))', mixBlendMode: 'screen' });
    const tn = o.tn, tEnd = tn + digs.length * 0.05 + 0.22;
    on(t => {
      const e = Math.min(p(t, o.a, o.a + 0.32, ease.out), 1 - p(t, o.b - 0.32, o.b, ease.in));
      vis(card, e); if (e <= 0) return;
      const sp = clamp(spring(t - o.a, 2.3, 0.8)), out = p(t, o.b - 0.32, o.b), [dx, dy] = o.move ? o.move(t) : [0, 0];
      S(card, 'transform', `translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px) scale(${(lerp(0.93, 1, sp) - 0.03 * out).toFixed(4)})`);
      const bl = (1 - clamp(sp * 1.3)) * 10 + out * 6;
      S(card, 'filter', bl > 0.2 ? `blur(${bl.toFixed(1)}px)` : 'none');
      S(kick, 'opacity', p(t, o.a + 0.05, o.a + 0.4).toFixed(3));
      digs.forEach((d, i) => {
        const tt = t - (tn + i * 0.05), u = clamp(spring(tt, 2.0, 0.8));
        S(d, 'opacity', clamp(tt / 0.14).toFixed(3));
        S(d, 'transform', `translateY(${((1 - u) * size * 0.34).toFixed(1)}px)`);
        const db = (1 - u) * 9; S(d, 'filter', db > 0.15 ? `blur(${db.toFixed(1)}px)` : 'none');
      });
      units.forEach((d, i) => { const v = p(t, tEnd - 0.12 + i * 0.06, tEnd + 0.25 + i * 0.06, ease.out); S(d, 'opacity', v.toFixed(3)); S(d, 'transform', `translateX(${((1 - v) * -10).toFixed(1)}px)`); });
      const fl = t > tEnd ? Math.exp(-(t - tEnd) / 0.45) : 0;
      S(numBox, 'textShadow', `0 0 ${(16 + 34 * fl).toFixed(1)}px ${rgba(col, (0.42 + 0.45 * fl).toFixed(3))}`);
      const hv = p(t, tEnd - 0.12, tEnd + 0.85, ease.out); vis(halo, t > tEnd - 0.12 ? 0.6 * (1 - hv) : 0); S(halo, 'transform', `scale(${lerp(0.55, 1.5, hv).toFixed(3)})`);
      const sw = p(t, tEnd - 0.1, tEnd + 0.8, ease.inOut); vis(sweepEl, sw > 0 && sw < 1 ? Math.sin(Math.PI * sw) : 0);
      S(sweepEl, 'transform', `translateX(${lerp(-w * 0.45, w * 1.05, sw).toFixed(1)}px) skewX(-16deg)`);
      if (sub) { const v = p(t, tEnd - 0.05, tEnd + 0.35, ease.out); S(sub, 'opacity', v.toFixed(3)); S(sub, 'transform', `translateY(${((1 - v) * 10).toFixed(1)}px)`); }
      for (const [tl, d] of lines) { const v = p(t, tl, tl + 0.35, ease.out); S(d, 'opacity', v.toFixed(3)); S(d, 'transform', `translateX(${((1 - v) * -14).toFixed(1)}px)`); }
    });
    sfx(tn + 0.05, 'lock_in', { db_offset: -5 });
    return { card, num: numBox, lines: lines.map(q => q[1]), sub };
  }

  // --- small glass tag placed against an anchor's screen rect (follows the camera)
  function tag(html, anc, a, b, o = {}) {
    const w = o.w ?? 520, h = o.h ?? 52;
    const d = glassPanel(scr, [0, 0, w, h], { r: h / 2, tone: 'dark', edge: 9, bezel: 16, blur: 14 });
    const tx = el('div', '', d, { position: 'absolute', inset: '0', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', padding: '0 22px',
      font: '650 24px/1 GSans', color: '#fff', whiteSpace: 'nowrap' });
    tx.innerHTML = html;
    on(t => {
      const e = Math.min(p(t, a, a + 0.3, ease.out), 1 - p(t, b - 0.3, b));
      if (e <= 0) { vis(d, 0); return; }
      const r = anc.getBoundingClientRect(); if (r.width < 1) { vis(d, 0); return; }
      vis(d, e);
      const x = lerp(r.left, r.right, o.ax ?? 0) - w * (o.px ?? 0) + (o.dx || 0), y = lerp(r.top, r.bottom, o.ay ?? 0) - h * (o.py ?? 1) + (o.dy ?? -14);
      S(d, 'transform', `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${lerp(0.85, 1, clamp(spring(t - a, 2.4, 0.78))).toFixed(3)})`);
    });
    sfx(a, 'ui_pop_soft', { db_offset: -8 });
    return d;
  }
  const whole = id => G[id].anchor(G[id].c);

  // ================================================================== title (chapter card over the wall as it is dealt)
  chapterCard(scr, { num: '§3–4', en: 'Results', zh: 'Figures 1, 3–12 · Tables 1–6', a: T0 - 0.1, dur: 1.75, ghost: false });
  sfx(T0 - 0.1, 'reveal_shimmer', { db_offset: -4 }); sfx(tc.deal + 0.15, 'paper_slide', { db_offset: -6 });
  REFS.push([T0 + 0.2, '§3–4 · Figs 1, 3–12 · Tables 1–6'], [tFly1, 'p.5 §3 · p.6 Table 1'], [tc.r03 - 0.2, 'p.21 · Figure 5 · App. C.3'],
    [tc.fa4 - 0.3, 'p.22–23 · Figures 6–7'], [tc.real - 0.15, 'p.7 · Figure 3 · §3.2'], [tc.beats - 0.2, 'p.1, 7, 24, 27 · Figs 1, 3, 8, 9'],
    [tc.chip + 0.1, 'p.8 · Table 2 · §3.2'], [tc.r06 - 0.1, 'p.9, 31 · Table 3 · Figure 12'], [tF4 - 0.2, 'p.9 · Figure 4'],
    [tc.abl - 0.15, 'p.9–10 · Tables 4–5'], [tc.r08 - 0.35, 'p.10 · Table 6'], [tc.fleet - 0.3, 'p.29–30 · Figures 10–11']);

  // ================================================================== R01 — default budget (Table 1 caption; §3 p.5)
  const T1 = G.T1;
  const phr = marker(T1, '8-hour, four-agent budget', tc.h8 - 0.15, tc.h8 + 0.35, { color: BLUE_HL, until: tc.tab1 - 0.1, skew: false, radius: 2.5, ease: ease.linear, within: [60, 72, 535, 95] });
  const h1 = hero({ box: [400, 790, 1120, 156], layout: 'row', a: tc.h8 - 0.15, b: tc.tab1 + 0.15, tn: tc.h8, size: 120,
    parts: [['8', 'd'], [' h', 'u'], ['  ×  ', 'x'], ['4', 'd'], [' agents', 'u']],
    kicker: 'DEFAULT BUDGET · §3 · TABLE 1',
    sub: '<span style="font-size:22px;line-height:1.3;color:rgba(255,255,255,.8)">“All methods are evaluated under the same<br>wall-clock time and number of agents.” — p.5</span>' });
  cite(h1.num, T1.anchor(phr.box), tc.h8 + 0.05, tc.tab1 + 0.1, { sound: true });

  // ================================================================== R02 — Table 1: above every baseline on all six benchmarks
  const rowT1 = await lift('T1', [76.5, 246.6, 516.3, 260.9], tc.duo, null, { z: 50 });
  const HEADS = [[176, 171, 233, 203], [242, 171, 300, 203], [309, 171, 351, 203], [361, 171, 387, 203], [396, 171, 442, 203], [449, 171, 512, 203]];
  HEADS.forEach((bx, i) => outline(T1, bx, tc.six - 0.25 + i * 0.1, tc.r03 + 0.2, { color: DUO, width: 1.0, pad: 1.5, rx: 3, dur: 0.35 }));
  const CELLS1 = [[192.8, 248.6, 216.2, 259.6], [259.7, 248.6, 283.1, 259.6], [318.6, 248.6, 342.0, 259.6], [362.5, 248.6, 385.9, 259.6], [410.1, 248.6, 427.6, 259.6], [471.2, 248.6, 488.7, 259.6]];
  CELLS1.forEach((bx, i) => { if (i !== 1) outline(rowT1.rb, bx, tc.above + i * 0.1, null, { color: DUO, width: 0.9, pad: 1.2, rx: 2.5, dur: 0.3 }); });
  const h2 = hero({ box: [560, 128, 780, 250], a: tc.tab1 - 0.05, b: tc.r03 + 0.3, tn: tc.tab1 + 0.15,
    parts: [['15.02', 'd'], ['×', 'u']], kicker: 'TABLE 1 · SWE-fficiency',
    sub: `best baseline ${dot(CC)}Claude Code <b style="font:700 28px GNum">12.81×</b>` });
  cite(h2.num, rowT1.anchor([259.7, 248.6, 283.1, 259.6]), tc.duo + 0.25, tc.r03 + 0.25, { sound: true });

  // ================================================================== R03 — Figure 5 leaderboard; Figures 6, 7 per configuration
  const F5 = G.F5;
  colorSweep(F5, tc.sol - 0.1, tc.n121 - 0.15);
  const rowF5 = await lift('F5', [64, 106.6, 521, 127.4], tc.first + 0.05, null, { z: 40, s: 0.02 });
  const h3 = hero({ box: [700, 770, 1030, 170], layout: 'row', a: tc.first - 0.15, b: tc.fa4 + 0.2, tn: tc.n121, size: 128,
    parts: [['121', 'd'], [' / 235', 'u']], kicker: 'FIGURE 5 · SOL-EXEC LEADERBOARD',
    sub: 'kernels ranked 1st', lines: [[tc.n121 + 0.35, `top-3 on <b style="font:750 30px GNum">212</b> · mean SOL <b style="font:750 30px GNum">79.74%</b>`, { font: '500 26px/1.25 GSans', color: 'rgba(255,255,255,.82)' }]] });
  cite(h3.num, rowF5.anchor([215.4, 110.4, 230.3, 122.6]), tc.n121 + 0.3, tc.fa4 + 0.15, { dx: -60, sound: true });
  colorSweep(G.F6, tc.fa4 + 0.1, tc.fa4 + 1.6);
  colorSweep(G.F7, tc.tpu, tc.tpu + 1.5);
  tag(`${dot(DUO)}Figure 6 · FA4 · 24 configurations`, whole('F6'), tc.fa4 + 0.25, tc.real + 0.2, { w: 520 });
  tag(`${dot(DUO)}Figure 7 · TPU-Inference · 1st on <b style="font:750 26px GNum;margin-left:6px">5 / 7</b>&nbsp;kernels`, whole('F7'), tc.tpu, tc.real + 0.2, { w: 640 });

  // ================================================================== R04 — Figure 3: four real systems; vLLM 1.92× (Figures 1, 3, 8, 9)
  const F3 = G.F3;
  colorSweep(F3, tc.real + 0.35, tc.real + 0.85, { skip: bb => bb[1] > 104 });       // legend
  const PAN = [[98, 186], [208, 297], [319, 407], [430, 518]], PT = [[121, 101, 163, 118], [221, 101, 285, 118], [341, 101, 386, 118], [456, 101, 492, 118]];
  [tc.vllm, tc.free, tc.sqlite, tc.zstd].forEach((t, k) => {
    colorSweep(F3, t - 0.05, t + 0.9, { x0: PAN[k][0], x1: PAN[k][1], skip: bb => bb[1] <= 104 || bb[0] < PAN[k][0] - 4 || bb[2] > PAN[k][1] + 4 });
    outline(F3, PT[k], t - 0.05, tc.beats + 0.2, { color: DUO, width: 1.1, pad: 1.5, rx: 3, dur: 0.35 });
  });
  colorSweep(G.F1, tc.beats + 0.1, tc.beats + 1.3, { skip: bb => bb[0] < 205 });
  colorSweep(G.F8, tc.beats + 0.2, tc.beats + 1.45);
  colorSweep(G.F9, tc.beats + 0.3, tc.beats + 1.55);
  const h4 = hero({ box: [380, 776, 1160, 168], layout: 'row', a: tc.n192 - 0.15, b: tc.chip + 0.55, tn: tc.n192 + 0.05, size: 124,
    parts: [['1.92', 'd'], ['×', 'u']], kicker: 'vLLM · GAIN OVER BASE CODE · FIGURES 1, 3, 8',
    sub: `${dot(CC)}Claude Code <b style="font:700 28px GNum">1.07×</b>`,
    lines: [[tc.vllm2 + 0.05, 'FreeToken <b style="font:700 26px GNum">1.44×</b> · SQLite <b style="font:700 26px GNum">1.38×</b> · zstd <b style="font:700 26px GNum">1.16×</b>', { font: '500 26px/1.2 GSans', color: 'rgba(255,255,255,.8)' }]] });
  cite(h4.num, F3.anchor([162.7, 152.6, 182.2, 164.2]), tc.n192 + 0.25, tc.chip + 0.5, { dx: 40, pad: 4, sound: true });
  cite(h4.num, G.F1.anchor([301.0, 578.0, 322.5, 590.5]), tc.n192 + 0.4, tc.chip + 0.5, { dx: -40, pad: 4 });
  cite(h4.num, G.F8.anchor([227.1, 179.6, 247.9, 192.1]), tc.n192 + 0.55, tc.chip + 0.5, { dx: 0, pad: 4 });

  // ================================================================== R05 — Table 2 (DPC4): above ArchAgent v2 and the best human design
  const T2 = G.T2;
  marker(T2, 'Official DPC4 scores,', tc.dpc4 - 0.05, tc.dpc4 + 0.45, { color: BLUE_HL, until: tc.tab2 + 0.4, skew: false, radius: 2.5, ease: ease.linear, within: [296, 336, 535, 358] });
  const rowDuo2 = await lift('T2', [298.3, 480.6, 532.3, 495.8], tc.tab2, null, { z: 52 });
  const rowArch = await lift('T2', [298.3, 465.3, 532.3, 476.9], tc.arch, null, { col: GREY, tint: 0.06, z: 30, s: 0.02 });
  const rowBert = await lift('T2', [298.3, 453.6, 532.3, 465.3], tc.human, null, { col: TAN, tint: 0.07, z: 30, s: 0.02 });
  const h5 = hero({ box: [1236, 236, 630, 520], a: tc.tab2 - 0.25, b: tc.r06 + 0.3, tn: tc.tab2, size: 132,
    parts: [['+6.31', 'd'], ['%', 'u']], kicker: 'TABLE 2 · DPC4 · OVERALL GAIN', sub: 'DuoDiscover · CPU data prefetcher',
    lines: [[tc.arch, `${dot(GREY)}ArchAgent v2 <b style="font:750 40px GNum;margin-left:10px">+3.82%</b>`, { marginTop: '18px' }],
      [tc.human, `${dot(TAN)}best human (BertiGO) <b style="font:750 40px GNum;margin-left:10px">+3.52%</b>`]] });
  cite(h5.num, rowDuo2.anchor([494.0, 482.4, 527.7, 494.2]), tc.tab2 + 0.3, tc.r06 + 0.25, { dir: 'h', sound: true });
  cite(h5.lines[0].querySelector('b'), rowArch.anchor([494.6, 465.8, 527.1, 476.4]), tc.arch + 0.2, tc.r06 + 0.25, { col: GREY, w: 2 });
  cite(h5.lines[1].querySelector('b'), rowBert.anchor([494.6, 454.2, 527.1, 464.9]), tc.human + 0.2, tc.r06 + 0.25, { col: TAN, w: 2 });

  // ================================================================== R06 — Table 3 / Figure 12: yardsticks 22–53× faster; Figure 4: 2.8 h
  const T3 = G.T3;
  colorSweep(G.F12, tc.yard - 0.1, tc.yard + 1.7);
  const rowSwe = await lift('T3', [120.2, 154.0, 475.0, 167.6], tc.faster, null, { col: TEAL, z: 36, s: 0.018 });
  const rowSol = await lift('T3', [120.2, 167.6, 475.0, 181.3], tc.faster + 0.12, null, { col: TEAL, z: 36, s: 0.018, sound: false });
  const h6 = hero({ box: [1170, 300, 700, 420], a: tc.yard + 0.05, b: tF4 + 0.2, tn: tc.n22, size: 132, col: TEAL,
    parts: [['22–53', 'd'], ['×', 'u']], kicker: 'TABLE 3 · YARDSTICK vs TRUE EVAL',
    sub: '“Faster by” · yardstick vs true evaluation', lines: [[tc.faster + 0.2, `SWE-fficiency <b style="font:700 28px GNum">40 s</b> vs <b style="font:700 28px GNum">15 min</b>`, { font: '500 26px/1.25 GSans', color: 'rgba(255,255,255,.82)', marginTop: '6px' }],
      [tc.faster + 0.35, `SOL-Exec <b style="font:700 28px GNum">16 s</b> vs <b style="font:700 28px GNum">14 min</b>`, { font: '500 26px/1.25 GSans', color: 'rgba(255,255,255,.82)' }]] });
  cite(h6.num, rowSwe.anchor([326.3, 156.2, 342.4, 166.8]), tc.faster + 0.15, tF4 + 0.15, { col: TEAL, dir: 'h', dy: -14, sound: true });
  cite(h6.num, rowSol.anchor([326.3, 167.8, 342.4, 178.4]), tc.faster + 0.3, tF4 + 0.15, { col: TEAL, dir: 'h', dy: 14 });
  const F4 = G.F4;
  colorSweep(F4, tF4, tF4 + 1.4);
  const h7 = hero({ box: [470, 708, 980, 220], layout: 'row', a: tc.ccfin, b: tc.abl + 0.25, tn: tc.h28, size: 128,
    parts: [['2.8', 'd'], [' h', 'u']], kicker: 'FIGURE 4 (a) · SOL-EXEC · 50 KERNELS',
    sub: `to reach ${dot(CC)}Claude Code’s final <b style="font:700 28px GNum">69.12%</b>`,
    lines: [[tc.h28 + 0.35, 'same point: <b style="font:700 26px GNum">0.93M</b> tokens · <b style="font:700 26px GNum">13</b> true evaluations', { font: '500 26px/1.2 GSans', color: 'rgba(255,255,255,.78)' }]] });
  cite(h7.num, F4.anchor([130.5, 206.6, 150.6, 217.8]), tc.h28 + 0.25, tc.abl + 0.2, { sound: true });
  cite(h7.sub.querySelector('b'), F4.anchor([194.5, 224.2, 216.9, 235.6]), tc.ccfin + 0.2, tc.abl + 0.2, { col: CC, w: 2 });

  // ================================================================== R07 — Tables 4, 5: ablations
  const T4 = G.T4, T5 = G.T5;
  const R4 = [[154.0, 165.5], [165.5, 177.0], [177.0, 188.5], [188.5, 200.0], [200.0, 211.5], [211.5, 224.8]].map(([a, b]) => [68.8, a, 302.4, b]);
  for (let i = 0; i < 5; i++) await lift('T4', R4[i], tc.step + i * 0.2, tc.step + i * 0.2 + 0.5, { z: 24 + 4 * i, s: 0.015, sound: i === 0 });
  const rowOrch = await lift('T4', R4[5], tc.full - 0.05, null, { z: 54 });
  await lift('T4', R4[2], tc.untested, null, { col: RED, tint: 0.08, z: 34, s: 0.02 });
  lowerMark('T4', R4[2], tc.untested + 0.25);
  const R5 = [[152.0, 166.2], [166.2, 177.0], [177.0, 188.5], [188.5, 200.0], [200.0, 211.5], [211.5, 224.8]].map(([a, b]) => [318.5, a, 526.4, b]);
  await lift('T5', R5[0], tc.remove - 0.05, null, { z: 46 });
  for (let i = 1; i < 6; i++) { const t = tc.remove + 0.2 + (i - 1) * 0.2; await lift('T5', R5[i], t, t + 0.55, { col: RED, tint: 0.07, z: 28, s: 0.015, sound: i === 1 }); lowerMark('T5', R5[i], t + 0.3); }
  const h8 = hero({ box: [360, 724, 1200, 210], layout: 'row', a: tc.full - 0.3, b: tc.r08 + 0.15, tn: tc.full, size: 128,
    parts: [['80.80', 'd'], ['%', 'u']], kicker: 'TABLE 4 · SOL-EXEC · FULL DUODISCOVER',
    sub: `from <b style="font:700 28px GNum">69.12%</b> · Claude Code (N = 4)`,
    lines: [[tc.full + 0.45, `SWE-fficiency <b style="font:700 28px GNum">12.85×</b> → <b style="font:700 28px GNum">14.93×</b>`, { font: '500 26px/1.25 GSans', color: 'rgba(255,255,255,.82)' }],
      [tc.untested + 0.2, `${dot(RED)}+ yardstick, no fidelity test: <b style="font:700 28px GNum;color:${RED}">10.33×</b> · <b style="font:700 28px GNum;color:${RED}">66.91%</b>`, { font: '500 26px/1.25 GSans', color: 'rgba(255,255,255,.86)' }]] });
  cite(h8.num, rowOrch.anchor([269.3, 212.6, 292.7, 223.2]), tc.full + 0.3, tc.r08 + 0.1, { sound: true });

  // ================================================================== R08 — Table 6 (Gemini 3.8 Flash); Figures 10, 11: N = 16 -> 85.96%
  const T6 = G.T6;
  await lift('T6', [301.0, 345.6, 529.4, 358.9], tc.gem, tc.same, { col: GREY, tint: 0.06, z: 30, s: 0.02 });
  const rowGemDuo = await lift('T6', [301.0, 358.9, 529.4, 372.6], tc.same - 0.05, null, { z: 50 });
  await lift('T6', [301.0, 330.9, 529.4, 344.4], tc.same + 0.15, null, { z: 34, s: 0.02, sound: false });
  const h9 = hero({ box: [1236, 280, 640, 440], a: tc.gem + 0.2, b: tc.fleet + 0.2, tn: tc.gem + 0.55, size: 104,
    parts: [['73.26', 'd'], ['%', 'u']], kicker: 'TABLE 6 · GEMINI 3.8 FLASH',
    sub: `SOL-Exec · from <b style="font:700 28px GNum">58.79%</b> without DuoDiscover`,
    lines: [[tc.same + 0.1, `SWE-fficiency <b style="font:700 30px GNum;color:rgba(255,255,255,.62)">9.72×</b> <span style="color:${DUO}">→</span> <b style="font:750 40px GNum">12.66×</b>`, { marginTop: '14px' }]] });
  cite(h9.num, rowGemDuo.anchor([495.3, 360.2, 518.7, 371.2]), tc.same + 0.25, tc.fleet + 0.15, { w: 2.4, sound: true });
  cite(h9.lines[0].querySelectorAll('b')[1], rowGemDuo.anchor([442.3, 360.2, 465.7, 371.2]), tc.same + 0.45, tc.fleet + 0.15, { w: 2 });
  colorSweep(G.F10, tc.fleet + 0.3, tc.fleet + 1.7);
  colorSweep(G.F11, tc.fleet + 0.5, tc.n8596 - 0.3);
  const h10 = hero({ box: [430, 740, 1060, 196], layout: 'row', a: tc.n8596 - 0.3, b: END + 1, tn: tc.n8596, size: 132,
    parts: [['85.96', 'd'], ['%', 'u']], kicker: 'FIGURE 11 · N = 16 AGENTS',
    sub: `${dot(CC)}Claude Code at N = 16 <b style="font:700 28px GNum">72.20%</b>` });
  cite(h10.num, G.F11.anchor([525.2, 241.5, 528.7, 244.9]), tc.n8596 + 0.35, END + 1, { pad: 7, sound: true });
}
