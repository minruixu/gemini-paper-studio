// §2.3 3D SEG 1 "one agent's two loops" (L01-L02) — DuoDiscover EN.
// Creates the shared p.3 stage ctx.S3.p3. If ctx.cfg.continuous3d (set by seg/fleet.js), the stage stays up after L02 and
// seg/fleet.js continues it (camera, light pool, pieces, the exit back to 2D); otherwise everything lands and the camera
// returns to the 2D §2.3 view. Faithfulness: only Figure 2's own boxes, arrows and words; schematic counts and speeds;
// the paragraph being read is on screen as the paper's vector text.
import { S, vis, el, on, p, env, ease, lerp, sfx } from '../../../engine/core.js';
import { Board, marker } from '../../../engine/paper.js';
import { glassPanel } from '../../../engine/glass.js';
import { titleCard, APPLE } from '../../../engine/glassui.js';
import { Stage3D } from '../../../engine/stage3d.js';

export default async function section(ctx) {
  const { scr, cam, base, canvas, at, st, en, B, F, FULL, SEC, REFS, flight, BLUE_HL } = ctx;
  const cont = !!ctx.cfg?.continuous3d;
  const B3 = B[3];
  const geom = await (await fetch(`${base}/kit/geom/p3.json`)).json();
  const T = {
    sec: at('L01', 'Section 2.3'), tgt: at('L01', 'each target'), two: at('L01', 'two nested loops'), fast: at('L01', 'fast loop'),
    most: at('L01', 'most of the time'), edit: at('L01', 'edit the target'), score: at('L01', 'score with'), keep: at('L01', 'keep improvements'),
    rev: at('L01', 'revert regressions'), slow: at('L02', 'slow loop'), te: at('L02', 'true evaluation'), conf: at('L02', 'confirm'), gain: at('L02', 'gains'),
  };
  T.land = cont ? st('L03') + 0.2 : en('L02') + 0.09;      // pieces settle back into Figure 2
  const A = st('L01') + 0.2;                                 // the WebGL stage takes over (after the 2D flight lands)
  const Bx = T.land + 1.3;                                   // non-continuous: back to the DOM page

  // ------------------------------------------------------------------ 2D: fly from p.4 to Figure 2 (the overview picture)
  const P0 = F(B3, [52, 82, 544, 288], FULL), P1 = F(B3, [300, 86, 532, 256], FULL);
  B3.show(st('L01') - 1.1, A + 0.6, 0.3, 0.3);
  flight(st('L01') - 0.9, A - 0.05, P0, 4);
  sfx(st('L01') - 0.8, 'whoosh_soft');
  titleCard(scr, 'Inside one agent', '§2.3 · Two nested loops', st('L01') - 0.6, 1.1, { w: 820 });
  if (!cont) { cam.cut(A + 0.2, P1); B3.show(Bx - 0.3, st('L03') + 1.6, 0, 0.4); }

  // ------------------------------------------------------------------ the stage
  const S3 = await Stage3D.make({ canvas, win: [[A, cont ? 1e9 : Bx]] });   // seg/fleet.js closes the window when continuous
  ctx.S3.p3 = S3; ctx.loops = { T, A, cont };
  await S3.page({ base, n: 3 });
  S3.light({ u: 395, v: 175, az: -135, el: 52 });
  const RHALF = [300, 86, 532, 256];
  S3.spot(RHALF, 18);
  S3.look.spot = [[A, RHALF], [T.land, RHALF]];
  const K0 = S3.fromDom(cam.pose(A), B3);
  S3.shots([
    [A, K0], [A + 0.15, K0],
    [A + 1.1, { u: 330, v: 150, h: 0, dist: 540, tilt: 30, yaw: -6, fov: 26 }],
    [Math.max(A + 2.4, T.two + 0.2), { u: 386, v: 166, h: 8, dist: 375, tilt: 50, yaw: -12, fov: 28 }],
    [T.score - 0.36, { u: 392, v: 164, h: 10, dist: 330, tilt: 53, yaw: 2, fov: 28 }],
    [T.rev + 0.5, { u: 392, v: 164, h: 10, dist: 325, tilt: 55, yaw: 14, fov: 28 }],
    [T.te + 0.33, { u: 396, v: 178, h: 6, dist: 410, tilt: 46, yaw: 6, fov: 28 }],
    [T.land, { u: 396, v: 178, h: 6, dist: 410, tilt: 44, yaw: 3, fov: 28 }],
  ]);
  const K8 = cont ? null : S3.fromDom(cam.pose(Bx), B3);
  if (!cont) S3.shots([[Bx, K8], [Bx + 0.2, K8]]);
  const tail = (arr, ...k) => (cont ? arr : arr.concat(k));
  S3.look = {
    ...S3.look,
    lit: tail([[A + 0.12, 0], [A + 1.2, 1]], [T.land, 1], [T.land + 1.15, 0]),
    dim: tail([[A + 0.12, 1], [A + 1.2, 0.24]], [T.land, 0.24], [T.land + 1.15, 1]),
    bokeh: tail([[A + 0.3, 0], [A + 1.6, 1.5], [T.rev + 0.5, 1.5], [T.te + 0.33, 1.1]], [T.land, 1.1], [T.land + 1.0, 0]),
    bloom: tail([[A + 0.5, 0], [A + 1.6, 0.8]], [T.land, 0.8], [T.land + 1.0, 0]),
    focusRange: tail([[A, 1.8], [A + 2.6, 1.4], [T.land, 1.6]], [Bx, 1.8]),
    exposure: tail([[A + 0.12, 1], [A + 1.2, 0.93]], [T.land, 0.93], [T.land + 1.15, 1]),
    key: [[A, 1], [T.slow, 1], [T.slow + 0.8, 0.75], [T.gain - 0.05, 0.75], [T.land, 1]],
    spot: S3.look.spot,
  };
  S3.focusAt = () => S3.pivot;
  S3.warm = [T.two + 0.5, T.edit + 0.3, T.rev + 0.2, T.te + 0.4, T.gain + 0.2];

  // figure boxes: the figure's own words -> the vector box that encloses them (+ the icon on top), right half only
  const fig = name => S3.boxOf(B3.box(name, 0, RHALF), geom);
  const WA = fig('Worker Agent'), CY = fig('Cheap Yardstick'), TE = fig('True Evaluation'), FT = fig('Fidelity Test');
  const CB = { rect: [331.5, 115.5, 357, 140], fill: '#fff6e9' };       // the code the agent works on (icon in the fast loop)
  const TY = { rect: [378.5, 112, 435.5, 143.5], fill: '#fff6e9' };     // "target + yardstick" (co-discovered together)
  const OC = { rect: [483, 138, 527, 205], fill: '#ffffff' };           // Optimized Code
  const L = T.land;
  S3.lift(CB, { t0: T.tgt, t1: L + 0.32, h: 10, tint: '#a5b4fc' });
  const ty = S3.lift(TY, { t0: T.tgt + 0.14, t1: L + 0.26, h: 17, tint: APPLE.teal });
  const wa = S3.lift(WA, { t0: T.two + 0.18, t1: L + 0.2, h: 22, tint: '#9fc2ff', flash: [{ t: T.keep, color: APPLE.green, dur: 0.7 }] });
  const cy = S3.lift(CY, { t0: T.two + 0.32, t1: L + 0.2, h: 30, tint: APPLE.teal,
    flash: [{ t: T.keep, color: APPLE.green, dur: 0.7 }, { t: T.rev + 0.05, color: APPLE.red, dur: 0.6 }] });
  const te = S3.lift(TE, { t0: T.two + 0.44, t1: L + 0.14, h: 16, tint: APPLE.orange,
    glow: [[0, 0.35], [T.te - 0.1, 0.35], [T.te + 0.6, 1]], flash: [{ t: T.conf, color: APPLE.green, dur: 0.9 }] });
  const ft = S3.lift(FT, { t0: T.two + 0.52, t1: L + 0.14, h: 11, tint: APPLE.indigo, glow: [[0, 0.35], [T.conf + 0.24, 0.35], [T.conf + 0.59, 0.85], [T.gain + 0.05, 0.5]] });
  const oc = S3.lift(OC, { t0: T.two + 0.6, t1: L + 0.08, h: 15, tint: APPLE.green,
    glow: [[0, 0.3], [T.gain - 0.05, 0.3], [T.gain + 0.4, 1]], flash: [{ t: T.gain + 0.35, color: '#b6ffcf', dur: 0.6 }] });
  ctx.loops.figs = { WA, CY, TE, FT, CB, TY, OC };
  // (S3.done() — releasing the CPU copy of the page — is called by the last module that lifts boxes from this page)
  if (!cont) S3.done();

  // the two loop walls rise from the figure's own frames: Fast Inner Loop (seconds) / Slow Outer Loop (hours)
  S3.fence([318.16, 101.4, 442.91, 191.78], { t0: T.two, t1: L + 0.44, h: 6, color: APPLE.teal, r: 5,
    glow: [[0, 0.6], [T.fast - 0.1, 0.6], [T.fast + 0.3, 1], [T.slow, 1], [T.slow + 0.6, 0.35]],
    marquee: [[T.fast, T.fast + 0.8, 1], [T.rev + 0.45, L, 6]] });
  S3.fence([310.27, 95.89, 450.37, 248.38], { t0: T.two + 0.08, t1: L + 0.5, h: 8, color: APPLE.orange, r: 6,
    glow: [[0, 0.55], [T.slow - 0.1, 0.55], [T.slow + 0.5, 1]], marquee: [[T.slow, T.slow + 1.4, 1]] });

  // arcs = the figure's arrows: edit / score (fast loop), confirm, true score, confirmed gains (slow loop)
  const UP = T.slow + 1.5;                                   // any time when every card is fully up
  const mid = f => [(f.rect[0] + f.rect[2]) / 2, (f.rect[1] + f.rect[3]) / 2];
  const [wu, wv] = mid(WA), [cu, cv] = mid(CY), [tu, tv] = mid(TE), [fu, fv] = mid(FT), [, ov] = mid(OC);
  const fastGlow = [[0, 1], [T.slow, 1], [T.slow + 0.6, 0.45], [L, 0.45], [L + 0.15, 0]];
  const aEdit = S3.arc(wa.rim(UP, cu, wv - 3, 0.8), cy.rim(UP, wu, cv - 3, 0.8), { t0: T.fast + 0.1, dur: 0.5, color: APPLE.teal, bump: 22, glow: fastGlow });
  const aScore = S3.arc(cy.rim(UP, wu, cv + 5, 0.8), wa.rim(UP, cu, wv + 5, 0.8), { t0: T.fast + 0.25, dur: 0.5, color: '#9fc2ff', bump: 9, side: [0, 0, 5], glow: fastGlow });
  const aConf = S3.arc(wa.rim(UP, wu - 6, tv, 0.8), te.rim(UP, tu - 6, wv, 0.8), { t0: T.slow + 0.35, dur: 0.6, color: APPLE.orange, bump: 16, side: [-8, 0, 0],
    glow: [[0, 1], [L, 1], [L + 0.15, 0]] });
  S3.arc(te.rim(UP, fu, tv, 0.8), ft.rim(UP, tu, fv, 0.8), { t0: T.conf + 0.24, dur: 0.45, color: APPLE.orange, bump: 12,
    glow: [[0, 1], [T.conf + 0.89, 1], [T.gain + 0.15, 0.4], [L, 0.4], [L + 0.15, 0]] });
  const aGain = S3.arc(S3.P(451, 186, 8.5), oc.rim(UP, 451, ov, 0.8), { t0: T.gain - 0.12, dur: 0.4, color: APPLE.green, bump: 14,
    glow: [[0, 1], [L, 1], [L + 0.15, 0]] });

  // one edit kept, one reverted (as L01 says), then the loop runs on — schematic, not to scale
  S3.token({ legs: [{ curve: aEdit.curve, a: T.edit, b: T.edit + 0.6 }], color: '#d6f6ff', size: 10, colors: [[T.keep, APPLE.green]], until: T.keep + 0.55 });
  S3.token({ shape: 'orb', legs: [{ curve: aScore.curve, a: T.score, b: T.score + 0.5 }], color: APPLE.teal, size: 6, until: T.score + 0.72 });
  S3.token({ legs: [{ curve: aEdit.curve, a: T.keep + 0.36, b: T.keep + 0.7 }, { curve: aEdit.curve, a: T.rev + 0.05, b: T.rev + 0.5, rev: true }],
    color: '#d6f6ff', size: 10, colors: [[T.rev, APPLE.red]], until: T.rev + 0.62, fade: 0.2 });
  S3.token({ shape: 'orb', legs: [{ curve: aScore.curve, a: T.keep + 0.72, b: T.rev - 0.04 }], color: APPLE.teal, size: 6, until: T.rev + 0.08 });
  const flowGlow = [[0, 1], [T.slow, 1], [T.slow + 0.6, 0.4]];
  S3.stream(aEdit.curve, { a: T.rev + 0.5, b: L, n: 7, period: 0.55, color: APPLE.teal, size: 1.5, glow: flowGlow });
  S3.stream(aScore.curve, { a: T.rev + 0.6, b: L, n: 7, period: 0.55, color: '#9fc2ff', size: 1.4, glow: flowGlow });
  // slow loop: the program goes to a true evaluation, which confirms the gain; confirmed gains -> Optimized Code
  S3.token({ shape: 'capsule', legs: [{ curve: aConf.curve, a: T.te - 0.15, b: T.te + 0.55 }], color: '#ffe2b0', size: 11, until: T.te + 0.75, gain: 3 });
  S3.token({ shape: 'orb', legs: [{ curve: aGain.curve, a: T.gain, b: T.gain + 0.4 }], color: APPLE.green, size: 7, until: T.gain + 0.5 });
  S3.glints(oc.top(UP, 4), { a: T.gain + 0.35, b: L + 0.15, n: 6, r: 16, color: '#eaffef' });

  // the figure's own words light up on the floor as they are spoken (Apple-blue selection, as in the 2D reading)
  const mk = (phrase, t0, dur = 0.45, within = RHALF) => S3.mark(B3.find(phrase, 0, within), { t0, t1: t0 + dur, until: L });
  mk('Fast Inner Loop (seconds)', T.two + 0.1, 0.6);
  mk('edit', T.edit - 0.05, 0.25); mk('score', T.score - 0.05, 0.25);
  mk('Slow Outer Loop (hours)', T.slow, 0.6); mk('confirm', T.te - 0.2, 0.3, [318, 190, 350, 202]);
  mk('confirmed gains', T.gain - 0.1, 0.35);

  // ------------------------------------------------------------------ screen layer
  // schematic note: under the source pill, while any part of the p.3 stage is up
  const sch = glassPanel(scr, [1400, 96, 480, 40], { r: 20, tone: 'dark', edge: 8, bezel: 14, blur: 12 });
  el('div', '', sch, { position: 'absolute', inset: '0', display: 'flex', alignItems: 'center', justifyContent: 'center', font: '600 18px/1 GSans', color: 'rgba(255,255,255,.88)', whiteSpace: 'nowrap' })
    .innerHTML = '<span style="color:#ffd60a">schematic</span>&nbsp;· based on Figure 2 · not to scale';
  on(t => vis(sch, S3.active ? env(t, A + 1.1, S3.win[0][1] - 0.5, 0.4, 0.3) : 0));
  REFS.push([A + 1.0, 'p.3 · Figure 2 · §2.3']);

  // the paragraph being read, as the paper's own vector text (p.4 §2.3 heading + ¶1), phrase by phrase
  const RS = await Board.make(scr, { base, n: 4, x: 60, y: 118, k: 2.36, clip: [56, 373, 540, 436.5] });   // ~26 px, same as seg 2's strip
  RS.show(T.tgt - 0.1, L + 0.25, 0.35, 0.35);
  on(t => { RS.update(t); const u = p(t, T.tgt - 0.1, T.tgt + 0.4, ease.outQuart), v = p(t, L - 0.1, L + 0.25, ease.inOut);
    S(RS.root, 'transform', `translate(${lerp(-40, 0, u).toFixed(1)}px,${lerp(0, -24, v).toFixed(1)}px)`); });
  const rd = (phrase, a, b) => marker(RS, phrase, a, b, { color: BLUE_HL, until: Math.max(b + 0.3, a + 0.8), ease: ease.linear, skew: false, radius: 2.5 });
  rd('Within a target, an agent runs two loops (Figure 2, right):', T.tgt, T.two + 0.5);
  rd('In the fast loop, where it spends most of its time,', T.fast, T.most + 0.55);
  rd('it edits its target region,', T.edit, T.edit + 0.75);
  rd('scores each edit with its yardstick', T.score - 0.45, T.score + 0.4);
  rd('keeps the edit if the score improves,', T.keep, T.keep + 0.8);
  rd('and reverts it otherwise.', T.rev, T.rev + 0.45);
  rd('and a slow one,', T.slow, T.slow + 0.55);
  rd('in which a true evaluation confirms a gain in score that the yardstick reports.', T.te - 0.25, T.gain + 0.15);

  // glass labels that follow the 3D pieces (<= 2 on screen; words from the figure / the paper)
  S3.tag(scr, t => ty.rim(t, 407, -1e4, 3), 'target <i>T</i> + yardstick', T.tgt + 0.3, T.two + 0.3, { w: 250, tint: APPLE.teal });
  S3.tag(scr, t => cy.rim(t, cu, -1e4, 3), 'Cheap Yardstick · g<sub>T</sub>', T.two + 0.6, T.rev - 0.05, { w: 270, tint: APPLE.teal });
  S3.tag(scr, t => wa.rim(t, wu, -1e4, 3), 'Worker Agent', T.fast, T.edit + 0.2, { w: 190, tint: '#9fc2ff' });
  S3.tag(scr, t => wa.rim(t, wu, -1e4, 3), '✓ keep', T.keep, T.keep + 0.85, { w: 130, tint: APPLE.green });
  S3.tag(scr, t => wa.rim(t, wu, -1e4, 3), '↺ revert', T.rev, T.rev + 0.8, { w: 140, tint: APPLE.red });
  S3.tag(scr, t => te.rim(t, tu, -1e4, 3), 'True Evaluation', T.te, T.conf - 0.05, { w: 210, tint: APPLE.orange });
  S3.tag(scr, t => te.rim(t, tu, -1e4, 3), '✓ confirmed', T.conf, T.gain - 0.05, { w: 180, tint: APPLE.green });
  S3.tag(scr, t => oc.rim(t, 505, -1e4, 3), 'Optimized Code', T.gain + 0.1, L - 0.05, { w: 200, tint: APPLE.green });

  // ------------------------------------------------------------------ sound
  sfx(A + 0.1, 'paper_slide', { db_offset: -4 });
  sfx(T.tgt, 'glass_tick'); sfx(T.two + 0.1, 'glass_tick', { variant: 2 }); sfx(T.two + 0.4, 'glass_tick', { variant: 3 });
  sfx(T.edit, 'ui_tick'); sfx(T.score, 'ui_tick', { variant: 2 });
  sfx(T.keep + 0.02, 'success_soft'); sfx(T.rev + 0.02, 'error_buzz_soft', { db_offset: -5 });
  sfx(T.slow - 0.2, 'whoosh_soft', { db_offset: -6 }); sfx(T.te, 'glass_tick', { variant: 4, db_offset: -2 });
  sfx(T.conf + 0.04, 'success_soft', { variant: 2 }); sfx(T.gain + 0.3, 'reveal_shimmer', { db_offset: -6 });
  sfx(L + 0.2, 'glass_tick', { db_offset: -4 }); sfx(L + 0.6, 'glass_tick', { variant: 2, db_offset: -4 });
  if (!cont) sfx(L + 1.0, 'paper_slide', { db_offset: -5 });
}
