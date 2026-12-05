// METHOD · §2.3 3D SEG 2 "the fleet and the orchestrator" (L03-L06) — DuoDiscover EN section module.
// Continues seg 1's p.3 stage (ctx.S3.p3, built by seg/loops3d.js) without going back to the page: the camera backs out
// along Figure 2's own zoom lines from "inside one agent" to the fleet on the left half, the fleet's own boxes lift, and the
// orchestrator coordinates through the figure's own arrows: terminate (a) B, spawn D, brief (c) E; the three starts of a new
// agent; combine (b) A + C into D, each change kept only after a true evaluation; (L06) the true evaluations are what the
// orchestrator manages, steered to agents making progress. Then everything lands and the picture is handed back to the 2D
// page for L07 (seg/vllm.js, which reads ctx.fleet). Faithfulness: only Figure 2's boxes, arrows and words and §2.3 / §1
// text; which agent is "best", which ones are "making progress" and all counts / speeds are schematic (chip stays on).
import { S, vis, el, on, p, env, ease, lerp, keys, sfx } from '../../../engine/core.js';
import { Board, marker } from '../../../engine/paper.js';
import { APPLE } from '../../../engine/glassui.js';
import { THREE, UNIT } from '../../../engine/stage3d.js';

// seg 1 (loops3d.js) keeps its stage up after L02 and hands it to this module
export const meta = { continuous3d: true };

export default async function section(ctx) {
  const { scr, cam, base, at, st, en, B, F, FULL, SEC, REFS, BLUE_HL } = ctx;
  const S3 = ctx.S3.p3, B3 = B[3], LT = ctx.loops.T;
  const geom = await (await fetch(`${base}/kit/geom/p3.json`)).json();
  const LH = [58, 86, 306, 260], RH = [300, 86, 532, 256];          // Figure 2 left half (the fleet) / seg 1's right half

  // ------------------------------------------------------------------ cues (EN)
  const t = {
    land: LT.land,                                                     // seg 1's pieces start sinking back
    bu: at('L03', 'Search is bottom-up'), nodec: at('L03', 'without upfront'), orch: at('L03', 'orchestrator'), plan: at('L03', 'rather than plans'),
    per: at('L03', 'It periodically'), three: at('L03', 'three primitives'),
    term: at('L04', 'Terminate'), spawn: at('L04', 'spawn new agents'), prom: at('L04', 'promising'), unc: at('L04', 'uncovered'),
    brief: at('L04', 'brief active'), tell: at('L04', 'what peers'),
    starts: at('L05', 'three ways'), fresh: at('L05', 'from scratch'), tr: at('L05', 'via transfer'), comb: at('L05', 'via combine'),
    reimp: at('L05', 're-implementing'), each: at('L05', 'keeping each'), conf: at('L05', 'confirms it'), keep: at('L05', 'confirms it'),
    cheap: at('L06', 'workers are cheap'), exp: at('L06', 'true evaluations are scarce'), man: at('L06', 'orchestrator'), te6: at('L06', 'true evaluation budget'),
    them: at('L06', 'steering it'), steer: at('L06', 'toward agents'),
  };
  const X0 = en('L06') - 0.05;                                         // pieces start landing
  const Bx = X0 + 1.15;                                                // WebGL hands the picture back to the DOM page
  S3.win[0][1] = Bx;
  ctx.fleet = { Bx, T: t };

  // ------------------------------------------------------------------ 2D side of the hand-off (behind the canvas)
  // top-down view of the fleet (left half), page edges and the dense caption outside the frame
  const PX = F(B3, [8, 73, 356, 273], { l: 0, t: 0, r: 1920, b: 1080 });
  cam.cut(t.land + 2.4, PX);
  B3.show(Bx - 0.3, SEC.fid + 0.6, 0, 0.4);
  // Chromium rasterises a page that first appears fully hidden behind the opaque WebGL canvas at a low scale and keeps
  // it (the hand-off frame came out soft, 17-20 dB). A canvas at 99.6 % opacity for the last frames is not an occluder,
  // so the DOM page is rasterised at its real on-screen scale before the switch (invisible: both pictures are the page).
  on(tt => { if (S3.active && tt >= Bx - 0.3) S(S3.canvas, 'opacity', 0.996); });

  // ------------------------------------------------------------------ camera: back out along the zoom lines, then the fleet
  // framings solved so the acting pieces sit in x 200-1760, y 270-930 (under the reading strip, above the subtitles)
  const KL = { u: 396, v: 178, h: 6, dist: 410, tilt: 44, yaw: 3, fov: 28 };          // seg 1's last pose (at t.land)
  const cv = (u, v, dist, tilt, yaw, h = 8) => ({ u, v, h, dist, tilt, yaw, fov: 28 });
  const KX = S3.fromDom(cam.pose(Bx), B3);
  S3.shots([
    [t.land + 0.3, KL],
    [t.land + 1.15, cv(318, 166, 470, 40, 0, 6)],              // back out through the zoom lines ("inside one agent")
    [t.nodec + 0.05, cv(170, 167, 445, 42, -4)],               // the fleet, left half
    [t.orch - 0.15, cv(172, 166, 438, 42, -3)],
    [t.orch + 1.15, cv(216, 158, 335, 44, 0)],                 // push in: the orchestrator
    [t.per - 0.25, cv(217, 157, 340, 44.5, 2)],
    [t.three + 0.7, cv(222, 155, 370, 47, 10)],                // orbit while the summaries come in
    [t.term - 0.05, cv(215, 138, 262, 31, 2)],                 // rise + push in: Agent B (from above, past the orchestrator)
    [t.term + 1.2, cv(215, 139, 258, 31, 1)],
    [t.spawn + 0.35, cv(214, 190, 340, 45, -8)],               // descend + arc to the front row (D's frame)
    [t.brief - 0.25, cv(215, 190, 336, 45, -6)],
    [t.brief + 0.9, cv(238, 186, 330, 45, 6)],                 // pan: Agent E
    [t.starts - 0.35, cv(237, 186, 326, 45, 5)],
    [t.starts + 0.85, cv(140, 173, 395, 46, -4)],              // D with Codebase and A in view (three starts)
    [t.comb - 0.25, cv(142, 173, 390, 46, -3)],
    [t.comb + 1.0, cv(201, 173, 425, 44, -2)],                 // pull back: A, C, orchestrator, D
    [t.each - 0.35, cv(200, 173, 422, 44, -3)],
    [t.each + 0.75, cv(177, 167, 465, 44, -8)],                // slide: True Evaluation joins
    [t.man - 0.4, cv(177, 167, 462, 44.5, -6)],
    [t.te6 + 0.7, cv(180, 167, 445, 46, 6)],                   // slow orbit (L06)
    [X0, cv(181, 167, 446, 46, 7)],
    [Bx - 0.22, KX], [Bx + 0.3, KX],                           // rise back to the page
  ]);

  // ------------------------------------------------------------------ light: the pool and the key light move to the left half
  const lk = S3.look;
  lk.spot.push([t.land + 0.4, RH], [t.nodec - 0.15, LH], [X0, LH]);
  lk.lit.push([X0 + 0.1, 1], [Bx - 0.2, 0]);
  lk.dim.push([X0 + 0.1, 0.24], [Bx - 0.2, 1]);
  lk.exposure.push([X0 + 0.1, 0.93], [Bx - 0.2, 1]);
  lk.bloom.push([X0, 0.8], [Bx - 0.3, 0]);
  lk.bokeh.push([t.nodec, 1.1], [t.orch + 1.15, 1.35], [t.term + 1.2, 1.4], [t.spawn + 0.35, 1.2], [t.starts + 0.85, 1.35],
    [t.comb + 1.0, 1.1], [X0, 1.1], [Bx - 0.4, 0]);
  lk.focusRange.push([t.nodec, 1.6], [X0, 1.6], [Bx, 1.8]);
  lk.key.push([t.exp - 0.1, 1], [t.exp + 0.6, 0.82], [t.steer + 0.6, 0.82], [X0 + 0.2, 1]);
  const keyTrack = [[t.land + 0.4, [395, 175]], [t.nodec - 0.1, [190, 172]]];
  S3.parts.push({ update: tt => { const [u, v] = keys(tt, keyTrack); S3.light({ u, v, az: -135, el: 52 }); return [+u.toFixed(2), +v.toFixed(2)]; } });
  S3.warm.push(t.nodec + 0.4, t.orch + 0.6, t.per + 0.8, t.term + 0.2, t.spawn + 0.6, t.brief + 0.6, t.tr + 0.6,
    t.comb + 0.9, t.each + 0.8, t.man + 0.6, t.steer + 0.4, X0 + 0.4);

  // ------------------------------------------------------------------ the figure's own boxes (left half) lift off the page
  const fig = name => S3.boxOf(B3.box(name, 0, LH), geom);
  const cA = fig('Agent A'), cB = fig('Agent B'), cC = fig('Agent C'), cD = fig('Agent D'), cE = fig('Agent E');
  const cCB = { rect: [70.5, 92.5, 109.5, 134.5], fill: '#ffffff' };    // Codebase (icon + word, no frame in the figure)
  const cO = { rect: [199.5, 148.5, 244, 191.5], fill: '#ffffff' };     // Orchestrator (icon + word)
  const cTE = { rect: [71.5, 204.5, 111.5, 256.5], fill: '#ffffff' };   // True Evaluation (left: icon + words)
  const AG = '#9fc2ff';                                                  // worker agents (seg 1's Worker Agent tint)
  const H = { CB: 10, A: 16, B: 11, C: 16, D: 16, E: 16, O: 26, TE: 13 };
  const top = k => H[k] + 3.2;                                           // card top (+ card thickness) in pt
  // arrival times used by several pieces
  const ta = {
    copy: [0, 1, 2, 3].map(i => t.nodec + 0.08 + 0.12 * i + 0.75),       // whole-codebase copies land on A, B, C, E
    term: t.term + 0.3, spawn: t.spawn + 0.42, brief: t.brief + 0.62,
    tr: t.tr + 1.0, combO: t.comb + 0.72, combD: t.comb + 1.62, conf1: t.each + 0.7, conf2: t.each + 1.15,
  };
  const lCB = S3.lift(cCB, { t0: t.bu - 0.05, t1: X0 + 0.32, h: H.CB, tint: '#a5b4fc', flash: [{ t: t.nodec, color: '#ffffff', dur: 0.6 }, { t: t.fresh - 0.1, color: '#ffffff', dur: 0.6 }] });
  const lA = S3.lift(cA, { t0: t.bu + 0.08, t1: X0 + 0.26, h: H.A, tint: AG,
    flash: [{ t: ta.copy[0], color: APPLE.teal, dur: 0.6 }, { t: t.tr, color: APPLE.green, dur: 0.9 }, { t: t.comb - 0.05, color: APPLE.green, dur: 0.8 }, { t: t.steer + 0.35, color: APPLE.orange, dur: 1.2 }] });
  const lB = S3.lift(cB, { t0: t.bu + 0.18, t1: ta.term + 0.2, h: H.B, tint: AG, glow: [[0, 0.45]],
    flash: [{ t: ta.copy[1], color: APPLE.teal, dur: 0.6 }, { t: ta.term - 0.05, color: APPLE.red, dur: 0.8 }] });
  const lC = S3.lift(cC, { t0: t.bu + 0.28, t1: X0 + 0.2, h: H.C, tint: AG,
    flash: [{ t: ta.copy[2], color: APPLE.teal, dur: 0.6 }, { t: t.comb + 0.1, color: APPLE.green, dur: 0.8 }] });
  const lE = S3.lift(cE, { t0: t.bu + 0.38, t1: X0 + 0.14, h: H.E, tint: AG,
    flash: [{ t: ta.copy[3], color: APPLE.teal, dur: 0.6 }, { t: ta.brief, color: APPLE.indigo, dur: 1.0 }, { t: t.steer + 0.45, color: APPLE.orange, dur: 1.2 }] });
  const lO = S3.lift(cO, { t0: t.orch - 0.05, t1: X0 + 0.08, h: H.O, tint: APPLE.purple,
    glow: [[0, 0.8], [t.per - 0.2, 0.8], [t.per + 0.4, 1]],
    flash: [{ t: t.term - 0.35, color: '#f0dcff', dur: 0.6 }, { t: t.spawn - 0.35, color: '#f0dcff', dur: 0.6 }, { t: t.brief - 0.3, color: '#f0dcff', dur: 0.6 },
      { t: ta.combO - 0.1, color: '#f0dcff', dur: 0.7 }, { t: t.man, color: APPLE.orange, dur: 1.6 }] });
  const lD = S3.lift(cD, { t0: ta.spawn, t1: X0 + 0.02, h: H.D, tint: AG,
    flash: [{ t: ta.spawn, color: APPLE.green, dur: 1.0 }, { t: t.reimp, color: APPLE.teal, dur: 0.8 }, { t: ta.conf1, color: APPLE.orange, dur: 0.5 },
      { t: ta.conf2, color: APPLE.orange, dur: 0.5 }, { t: t.keep, color: APPLE.green, dur: 1.0 }, { t: t.steer + 0.4, color: APPLE.orange, dur: 1.2 }] });
  const lTE = S3.lift(cTE, { t0: t.each - 0.4, t1: X0 - 0.04, h: H.TE, tint: APPLE.orange,
    glow: [[0, 0.55], [t.exp - 0.1, 0.55], [t.exp + 0.4, 1]], flash: [{ t: t.each, color: '#ffe2b0', dur: 0.6 }, { t: t.exp, color: '#ffe2b0', dur: 0.8 }] });
  S3.done();                                                             // last module that lifts boxes from p.3
  // the orchestrator's glass ring (fence on its footprint); one comet lap as each coordination action goes out
  S3.fence([195.5, 145, 248, 195.5], { t0: t.orch + 0.05, t1: X0 + 0.12, h: 6, color: APPLE.purple, r: 22,
    glow: [[0, 0.6], [t.per - 0.2, 0.6], [t.per + 0.4, 0.85]],
    marquee: [[t.term - 0.6, t.term + 0.05, 1], [t.spawn - 0.6, t.spawn + 0.05, 1], [t.brief - 0.55, t.brief + 0.05, 1], [ta.combO - 0.35, ta.combO + 0.25, 1]] });

  // ------------------------------------------------------------------ the figure's arrows as light paths
  const cub = (a, b, c, d) => s => { const m = 1 - s; return [0, 1].map(i => m * m * m * a[i] + 3 * m * m * s * b[i] + 3 * m * s * s * c[i] + s * s * s * d[i]); };
  const lin = (a, b) => s => [lerp(a[0], b[0], s), lerp(a[1], b[1], s)];
  const part = (f, s0, s1) => s => f(lerp(s0, s1, s));
  const chain = (f, g, k = 0.5) => s => (s < k ? f(s / k) : g((s - k) / (1 - k)));
  /** a 2D path of the page (pt) lifted into 3D: height h0 -> h1 plus an arch */
  const path3 = (f, h0, h1, bump = 6, n = 40) => new THREE.CatmullRomCurve3([...Array(n + 1)].map((_, i) => {
    const s = i / n, [u, v] = f(s); return S3.P(u, v, lerp(h0, h1, s) + bump * Math.sin(Math.PI * s));
  }), false, 'centripetal');
  // Figure 2's own curves (PDF vector paths)
  const fAO = part(cub([164.6, 139.6], [164.6, 152.9], [184.8, 166.3], [205.1, 166.3]), 0, 0.92);       // A -> Orchestrator
  const fCO = part(cub([276.5, 139.5], [276.5, 154.1], [255.2, 168.6], [233.8, 168.6]), 0, 0.85);       // C -> Orchestrator
  const fOD = chain(lin([200, 177.6], [197.5, 178.8]), cub([197.5, 178.8], [193.3, 181.9], [189.2, 190.2], [189.2, 201.5]), 0.12);   // Orchestrator -> D
  const fOE = part(cub([242.1, 178.6], [247.1, 181.7], [252.0, 189.5], [252.0, 200.3]), 0.08, 1);     // Orchestrator -> E
  const pAO = path3(fAO, top('A'), top('O'), 7), pCO = path3(fCO, top('C'), top('O'), 7);
  const pOD = path3(fOD, top('O'), top('D'), 6), pOE = path3(fOE, top('O'), top('E'), 6);
  const pEO = path3(s => fOE(1 - s), top('E'), top('O'), 6);
  const pBO = path3(lin([220.5, 139.5], [221.5, 148.5]), top('B'), top('O'), 5);
  const pCBA = path3(lin([109.5, 123.55], [139.8, 123.7]), top('CB'), top('A'), 6);                     // Codebase -> A
  const pTED = path3(chain(lin([111.5, 220.55], [138.6, 220.7]), lin([138.6, 220.7], [165.1, 218.5]), 0.5), top('TE'), top('D'), 5);   // dashed arrow -> D
  // own-copy flights (the caption's "each on its own copy of the codebase"; only Codebase -> A is drawn in the figure)
  const icon = { A: [154.4, 126.1], B: [210.3, 126.1], C: [263.7, 126.1], E: [242.5, 222.4], D: [179.7, 222.5] };
  const pCopy = ['A', 'B', 'C', 'E'].map(k => k === 'A' ? pCBA : path3(lin([92, 112], icon[k]), top('CB'), top(k), k === 'E' ? 34 : 26));
  const pFresh = path3(lin([92, 112], icon.D), top('CB'), top('D'), 30);
  const pTr = path3(lin(icon.A, [186, 214]), top('A'), top('D'), 22);
  const pTEO = path3(lin([104, 206], [204, 184]), top('TE'), top('O'), 30);
  const pAOr = path3(s => fAO(1 - s), top('O'), top('A'), 7);

  /** glowing tube along a 3D curve, drawn on [t0, t0 + dur]; glow keys (multiplied by the stage light) */
  const tube = (curve, o) => {
    const SEG = 120, RAD = 8;
    const geo = new THREE.TubeGeometry(curve, SEG, (o.r ?? 0.5) * UNIT, RAD, false);
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(o.color).multiplyScalar(o.gain ?? 2.4), transparent: true, opacity: 0, depthWrite: false });
    const m = new THREE.Mesh(geo, mat); S3.scene.add(m);
    const total = geo.index.count, per = RAD * 6;
    const pt = { curve, update: tt => {
      const u = p(tt, o.t0, o.t0 + (o.dur ?? 0.5), ease.inOut), op = (o.glow ? keys(tt, o.glow) : 1) * S3.L;
      m.visible = u > 0 && op > 0.003;
      geo.setDrawRange(0, Math.round((u * total) / per) * per);
      mat.opacity = Math.min(1, op);
      return [+u.toFixed(3), +op.toFixed(3)];
    } };
    S3.parts.push(pt); return pt;
  };
  const gl = (...k) => [[0, 0], ...k];                                  // glow keys starting dark
  // Apple-blue zoom lines while the camera backs out of "inside one agent"
  for (const [a, b] of [[[301.3, 136.3], [318.1, 151.3]], [[320.7, 102.9], [299.8, 106.9]]])
    tube(path3(lin(a, b), 0.35, 0.35, 0, 8), { t0: t.land + 0.35, dur: 0.5, color: APPLE.blue, r: 0.42, gain: 2.2,
      glow: gl([t.land + 0.35, 0], [t.land + 0.6, 1], [t.nodec - 0.5, 1], [t.nodec, 0]) });
  // Codebase -> A (the figure's arrow) carries the first copy
  tube(pCBA, { t0: t.nodec - 0.15, dur: 0.45, color: '#dfe6f5', r: 0.45, gain: 2.0, glow: gl([t.nodec - 0.15, 1], [ta.copy[3] + 0.3, 1], [ta.copy[3] + 0.9, 0.3], [X0, 0.3], [X0 + 0.15, 0]) });
  // progress summaries: thin threads up to the orchestrator (A, C along the figure's curves); continuous, not a beat
  const sumGlow = (k = 1) => gl([t.per - 0.2, 0.75 * k], [t.three + 0.8, 0.75 * k], [t.term + 1.2, 0.32 * k], [X0, 0.32 * k], [X0 + 0.15, 0]);
  tube(pAO, { t0: t.per - 0.2, dur: 0.6, color: '#e8eeff', r: 0.32, gain: 1.8, glow: sumGlow() });
  tube(pCO, { t0: t.per - 0.12, dur: 0.6, color: '#e8eeff', r: 0.32, gain: 1.8, glow: sumGlow() });
  tube(pEO, { t0: t.per - 0.04, dur: 0.5, color: '#e8eeff', r: 0.32, gain: 1.8, glow: sumGlow() });
  tube(pBO, { t0: t.per + 0.04, dur: 0.4, color: '#e8eeff', r: 0.32, gain: 1.8, glow: gl([t.per, 0.6], [t.term, 0.6], [ta.term, 0]) });
  for (const [c, rev, k] of [[pAO, false, 0], [pCO, false, 1], [pEO, false, 2]])
    S3.stream(c, { a: t.per + 0.3 + 0.1 * k, b: t.term + 1.4, n: 4, period: 1.6, color: '#f2f6ff', size: 0.9, rev, glow: [[0, 1], [t.three + 0.8, 1], [t.term + 0.6, 0.4]] });
  // terminate / spawn / brief go out along the orchestrator's paths
  tube(pBO, { t0: t.term - 0.25, dur: 0.25, color: APPLE.purple, r: 0.5, glow: gl([t.term - 0.25, 1], [ta.term + 0.2, 1], [ta.term + 0.7, 0]) });
  tube(pOD, { t0: t.spawn - 0.2, dur: 0.4, color: APPLE.purple, r: 0.5, glow: gl([t.spawn - 0.2, 1], [ta.spawn + 0.5, 1], [ta.spawn + 1.2, 0.3], [t.comb + 0.7, 0.3], [t.comb + 0.85, 0]) });
  tube(pOE, { t0: t.brief - 0.1, dur: 0.4, color: APPLE.indigo, r: 0.55, glow: gl([t.brief - 0.1, 1], [ta.brief + 0.6, 1], [ta.brief + 1.3, 0.3], [X0, 0.3], [X0 + 0.15, 0]) });
  // combine (b): A's and C's confirmed changes travel the figure's curves through the orchestrator to D
  const combGlow = gl([t.comb - 0.1, 1], [t.reimp + 0.4, 1], [t.reimp + 1.2, 0.4], [X0, 0.4], [X0 + 0.15, 0]);
  tube(pAO, { t0: t.comb - 0.1, dur: 0.5, color: APPLE.green, r: 0.55, glow: combGlow });
  tube(pCO, { t0: t.comb + 0.05, dur: 0.5, color: APPLE.green, r: 0.55, glow: combGlow });
  tube(pOD, { t0: ta.combO - 0.05, dur: 0.45, color: APPLE.green, r: 0.55, glow: gl([ta.combO - 0.05, 1], [t.reimp + 0.4, 1], [t.reimp + 1.2, 0.4], [X0, 0.4], [X0 + 0.15, 0]) });
  // each change is kept only if a true evaluation confirms it: the figure's dashed arrow from True Evaluation, on to D
  tube(pTED, { t0: t.each - 0.05, dur: 0.45, color: APPLE.orange, r: 0.55, glow: gl([t.each - 0.05, 1], [t.keep + 0.4, 1], [t.keep + 1.0, 0.35], [X0, 0.35], [X0 + 0.15, 0]) });
  // (L06) the true evaluations are what the orchestrator manages: True Evaluation -> orchestrator -> agents making progress
  tube(pTEO, { t0: t.man - 0.1, dur: 0.6, color: APPLE.orange, r: 0.6, glow: gl([t.man - 0.1, 1], [X0, 1], [X0 + 0.15, 0]) });
  const steerTo = [[pAOr, 0], [pOD, 0.12], [pOE, 0.24]];
  for (const [c, d] of steerTo) tube(c, { t0: t.steer - 0.15 + d, dur: 0.45, color: APPLE.orange, r: 0.55, glow: gl([t.steer - 0.15 + d, 1], [X0, 1], [X0 + 0.15, 0]) });

  // ------------------------------------------------------------------ things that travel
  /**
   * ghost card: a thin floating copy of a figure region (the figure's own pixels, like lift() cards) that flies along
   * curves — a copy of the codebase, a copy of an agent's state. legs [{ curve, a, b }], scale keys, tint (glowing sides)
   */
  const ghost = (crop, o) => {
    const [u0, v0, u1, v1] = crop, geo = new THREE.BoxGeometry((u1 - u0) * UNIT, 0.9 * UNIT, (v1 - v0) * UNIT), uv = geo.attributes.uv;
    const x0 = u0 / S3.pw, x1 = u1 / S3.pw, yb = 1 - v1 / S3.ph, yt = 1 - v0 / S3.ph;
    for (let i = 8; i < 12; i++) uv.setXY(i, lerp(x0, x1, uv.getX(i)), lerp(yb, yt, uv.getY(i)));   // +y face = the figure crop
    const topM = new THREE.MeshBasicMaterial({ map: S3.tex, color: new THREE.Color(0.9, 0.9, 0.9), transparent: true, opacity: 0, depthWrite: false });
    topM.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', 'diffuseColor *= sRGBTransferEOTF( texture2D( map, vMapUv ) );'); };
    topM.customProgramCacheKey = () => 'fleet-ghost-card';
    const sideM = new THREE.MeshBasicMaterial({ color: new THREE.Color(o.tint).multiplyScalar(2.4), transparent: true, opacity: 0, depthWrite: false });
    const m = new THREE.Mesh(geo, [sideM, sideM, topM, sideM, sideM, sideM]); S3.scene.add(m);
    S3.parts.push({ update: tt => {
      const L0 = o.legs[0];
      if (tt < L0.a || tt >= o.until) { m.visible = false; return [0]; }
      let leg = L0; for (const lg of o.legs) if (tt >= lg.a) leg = lg;
      const u = p(tt, leg.a, leg.b, ease.inOut), sc = keys(tt, o.scale);
      m.position.copy(leg.curve.getPointAt(u)); m.position.y += (o.lift ?? 2) * UNIT;
      m.scale.set(sc, 1, sc);
      const op = env(tt, L0.a, o.until, 0.15, o.fade ?? 0.3) * S3.L * (o.op ?? 0.95);
      topM.opacity = sideM.opacity = op; m.visible = op > 0.003;
      return [+u.toFixed(4), +sc.toFixed(3), +op.toFixed(3)];
    } });
  };
  const CBI = [72.5, 102.5, 103.5, 133.5];                               // the Codebase icon
  // L03: each agent gets its own whole copy of the codebase (no a-priori split); its card flashes teal = its own target
  ['A', 'B', 'C', 'E'].forEach((k, i) => {
    const a0 = t.nodec + 0.08 + 0.12 * i, a1 = ta.copy[i];
    ghost(CBI, { tint: '#dfe6f5', legs: [{ curve: pCopy[i], a: a0, b: a1 }], scale: [[a0, 0.42], [a1 - 0.2, 0.5], [a1, 0.22]], until: a1 + 0.06, fade: 0.12, lift: 2.5 });
  });
  // L04 terminate: a purple pulse from the orchestrator to B
  S3.token({ shape: 'orb', size: 5, color: APPLE.purple, gain: 5, legs: [{ curve: pBO, a: t.term - 0.1, b: ta.term, rev: true }], until: ta.term + 0.12 });
  // L04 spawn: down the figure's Orchestrator -> D curve; D rises under it
  S3.token({ shape: 'orb', size: 6, color: APPLE.purple, gain: 5, legs: [{ curve: pOD, a: t.spawn - 0.05, b: ta.spawn }], colors: [[ta.spawn - 0.05, APPLE.green]], until: ta.spawn + 0.2 });
  // L04 brief: a message capsule down the Orchestrator -> E curve
  S3.token({ shape: 'capsule', size: 9, color: APPLE.indigo, gain: 4, legs: [{ curve: pOE, a: t.brief + 0.02, b: ta.brief }], until: ta.brief + 0.18 });
  S3.glints(lE.top(t.tell, 3), { a: t.tell, b: t.tell + 1.4, n: 5, r: 14, color: '#d9fbe3', size: 6 });   // what the rest of the fleet has found
  // L05 (i) fresh: a clean copy of the codebase; (ii) transfer: a copy of the best agent's confirmed state ("best" = A is
  // schematic). Both are ghosts that fade on D: the figure's D is (iii), a combine.
  const tf = t.fresh - 0.05;
  ghost(CBI, { tint: '#dfe6f5', legs: [{ curve: pFresh, a: tf, b: tf + 0.75 }], scale: [[tf, 0.5], [tf + 0.75, 0.6]], until: tf + 1.25, fade: 0.45, lift: 3, op: 0.8 });
  const t2 = t.tr + 0.3;
  ghost(cA.rect, { tint: APPLE.green, legs: [{ curve: pTr, a: t2, b: ta.tr }], scale: [[t2, 0.4], [ta.tr, 0.55]], until: ta.tr + 0.5, fade: 0.4, lift: 3, op: 0.85 });
  // L05 (iii) combine: two confirmed changes -> orchestrator -> D, re-implemented (teal), each confirmed (orange -> green)
  const park = [[177, 231.5], [203, 231.5]];                             // D's near edge, clear of its own words
  const pPark = park.map(q => path3(lin([189.2, 201.5], q), top('D'), top('D'), 1.5, 8));
  [[pAO, 0], [pCO, 0.12]].forEach(([c0, d], i) => S3.token({ shape: 'chip', size: 7, color: APPLE.green, gain: 3.4,
    legs: [{ curve: c0, a: t.comb + d, b: ta.combO + d }, { curve: pOD, a: ta.combO + 0.1 + d, b: ta.combD + d }, { curve: pPark[i], a: ta.combD + 0.05 + d, b: ta.combD + 0.4 + d }],
    colors: [[t.reimp, APPLE.teal], [i ? ta.conf2 : ta.conf1, APPLE.green]], until: t.keep + 1.3, fade: 0.45, lift: 3.2 }));   // kept: they settle into D
  [ta.conf1, ta.conf2].forEach((tc, i) => S3.token({ shape: 'orb', size: 5, color: APPLE.orange, gain: 5,
    legs: [{ curve: pTED, a: tc - 0.62, b: tc - 0.12 }, { curve: path3(lin([165.1, 218.5], park[i]), top('D'), top('D'), 3, 8), a: tc - 0.1, b: tc }], until: tc + 0.1 }));
  // L06: workers are cheap (their fast loops keep turning), true evaluations are expensive and steered by the orchestrator
  const ring = (k, rr = 9) => {
    const f = { A: cA, C: cC, D: cD, E: cE }[k], cu = (f.rect[0] + f.rect[2]) / 2, cv = (f.rect[1] + f.rect[3]) / 2;
    return new THREE.CatmullRomCurve3([...Array(24)].map((_, i) => S3.P(cu + rr * Math.cos((i / 24) * 2 * Math.PI) * 1.7, cv + rr * Math.sin((i / 24) * 2 * Math.PI), top(k) + 2.2)), true);
  };
  ['A', 'C', 'D', 'E'].forEach((k, i) => S3.stream(ring(k), { a: t.cheap - 0.15 + 0.06 * i, b: X0 + 0.1, n: 6, period: 0.9, color: APPLE.teal, size: 0.9,
    glow: [[0, 1], [t.exp + 0.2, 1], [t.exp + 0.8, 0.45]] }));
  S3.stream(pTEO, { a: t.man + 0.25, b: X0 + 0.1, n: 7, period: 1.3, color: APPLE.orange, size: 1.3 });
  steerTo.forEach(([c, d]) => S3.stream(c, { a: t.steer + 0.25 + d, b: X0 + 0.1, n: 5, period: 1.1, color: APPLE.orange, size: 1.2 }));

  // ------------------------------------------------------------------ the figure's own words light up on the floor
  const mk = (phrase, t0, dur = 0.45) => S3.mark(B3.find(phrase, 0, LH), { t0, t1: t0 + dur, until: X0 });
  mk('(a) Terminates', ta.term - 0.1, 0.4);
  mk('(c) Briefs', ta.brief - 0.1, 0.3);
  mk('(b) Combines A and C', t.comb + 0.1, 0.8);
  // the spot D will be spawned on: a target nobody covers yet (schematic), lit teal until D rises from it
  S3.mark([[165.1, 201.6, 214.6, 235.4]], { t0: t.spawn - 0.25, t1: t.spawn + 0.15, until: ta.spawn - 0.05, color: APPLE.teal, opacity: 0.26 });

  // ------------------------------------------------------------------ reading strip: the paper's own text (continues seg 1's)
  // one viewport, the §2.3 paragraph scrolls in it line by line; L06 swaps in p.2 §1 (the sentence the line comes from)
  // 26 px type (k = 2.36); exactly 3 lines in the window (from 2.8 pt under a line's box top: no cut glyphs above/below)
  const KS = 2.36, LINE = 13.55, VIS = 3, PADY = 9, SW = Math.round((540 - 56) * KS), VH = Math.round(((VIS - 1) * LINE + 15.4) * KS), SH = VH + 2 * PADY;
  const sA = t.land + 0.2, sB = SEC.fid + 0.25;                       // seg 1's strip has slid away by t.land + 0.25
  const strip = el('div', '', scr, { position: 'absolute', left: '60px', top: '118px', width: SW + 'px', height: SH + 'px', overflow: 'hidden',
    borderRadius: '14px', background: '#fbfaf5', boxShadow: '0 40px 100px rgba(0,0,0,.5), 0 10px 30px rgba(0,0,0,.35), 0 0 0 1px rgba(255,255,255,.08)' });
  const view = el('div', '', strip, { position: 'absolute', left: '0', top: PADY + 'px', width: SW + 'px', height: VH + 'px', overflow: 'hidden' });
  const R4 = await Board.make(view, { base, n: 4, x: 0, y: 0, k: KS, clip: [56, 436, 540, 584], paper: false });
  const R2 = await Board.make(view, { base, n: 2, x: 0, y: 0, k: KS, clip: [56, 501.5 + 2.8, 540, 501.5 + 2.8 + VH / KS], paper: false });
  R4.show(sA - 1, st('L06') - 0.02, 0, 0.3); R4.show(en('L06') - 0.12, sB + 1, 0.3, 0);
  R2.show(st('L06') - 0.3, en('L06') + 0.06, 0.3, 0.3);
  const L4 = [439.6, 453.1, 466.7, 480.2, 493.8, 507.4, 520.9, 534.5, 548.0, 561.5, 575.1];   // p.4 line tops (pt)
  const scroll = [[sA, L4[0]], [t.per - 0.55, L4[0]], [t.per - 0.1, L4[1]], [st('L04') - 0.25, L4[1]], [st('L04') + 0.35, L4[3]],
    [st('L05') - 0.2, L4[3]], [st('L05') + 0.35, L4[5]], [st('L06') + 0.6, L4[5]], [st('L06') + 1.0, L4[7]]];
  on(tt => {
    const o = env(tt, sA, sB, 0.35, 0.35);
    vis(strip, o);
    R4.update(tt); R2.update(tt);
    if (o <= 0) return;
    S(strip, 'transform', `translateY(${lerp(18, 0, p(tt, sA, sA + 0.45, ease.outQuart)).toFixed(1)}px)`);
    S(R4.root, 'transform', `translateY(${(-(keys(tt, scroll) + 2.8 - 436) * KS).toFixed(1)}px)`);
  });
  const rdOn = (b, within) => (phrase, a, z) => marker(b, b.find(phrase, 0, within), a, z,
    { color: BLUE_HL, until: Math.max(z + 0.3, a + 0.8), ease: ease.linear, skew: false, radius: 2.5 });
  const rd4 = rdOn(R4, [56, 436, 540, 584]), rd2 = rdOn(R2, [56, 498, 540, 548]);
  ctx.fleet.rd = rd4;                                                   // seg/vllm.js reads the vLLM sentence (L07) on it
  rd4('The search is bottom-up,', t.bu, t.bu + 1.2);
  rd4('in that each agent picks its own target without an a priori decomposition of the problem,', t.nodec - 0.1, at('L03', 'decomposition') + 0.4);
  rd4('so the orchestrator’s role is coordination rather than planning.', t.orch - 0.1, at('L03', 'plans') + 0.3);
  rd4('Periodically, the orchestrator reads a short summary of every agent’s progress', t.per, at('L03', 'summaries') + 0.25);
  rd4('and coordinates them through three actions.', t.three - 0.35, at('L03', 'primitives') + 0.3);
  rd4('It terminates agents that are not making progress,', t.term, at('L04', 'stall') + 0.3);
  rd4('spawns new ones on promising or uncovered targets,', t.spawn - 0.1, at('L04', 'targets') + 0.35);
  rd4('and briefs running ones with a short message about what the rest of the fleet has found.', t.brief, at('L04', 'discovered') + 0.35);
  rd4('A spawned agent (i) starts fresh,', st('L05') + 0.1, at('L05', 'from scratch') + 0.45);
  rd4('(ii) is seeded with the confirmed state of the best agent (a transfer),', t.tr, at('L05', 'confirmed state') + 0.3);
  rd4('or (iii) re-implements the confirmed changes of several agents in one place,', t.comb, at('L05', 'multiple agents') + 0.25);
  rd4('keeping each only if a true evaluation confirms it (a combine).', t.each, en('L05') - 0.1);
  rd2('Because worker agents are cheap but true evaluations are expensive,', st('L06') - 0.1, at('L06', 'scarce') + 0.25);
  rd2('a lightweight orchestrator manages only the true evaluations:', t.man, at('L06', 'budget') + 0.45);
  rd2('it steers them toward agents making progress,', t.them, en('L06') - 0.1);
  REFS.push([t.land + 0.6, 'p.3 · Figure 2 (left) · p.4 · §2.3'], [st('L06') - 0.2, 'p.2 · §1 · Figure 2']);

  // ------------------------------------------------------------------ glass labels (<= 2 on screen; the paper's words)
  const tag = (pos, html, a, b, w, tint) => S3.tag(scr, pos, html, a, b, { w, tint });
  // labels hang over a card's far edge, so they never cover the figure's own words on the card
  const far = (L, f, up = 3) => tt => L.rim(tt, (f.rect[0] + f.rect[2]) / 2, -1e4, up);
  tag(far(lA, cA), 'own copy · own target', ta.copy[0] - 0.1, t.orch - 0.15, 270, APPLE.teal);
  tag(far(lO, cO), 'Orchestrator · coordination, not planning', t.orch + 0.25, t.per - 0.2, 470, APPLE.purple);
  tag(far(lO, cO), 'reads a summary of every agent', t.per, t.three - 0.1, 360, '#e8eeff');
  tag(far(lO, cO), 'three actions: terminate · spawn · brief', t.three, t.term - 0.25, 440, APPLE.purple);
  tag(far(lB, cB), '✕ terminate', t.term, t.spawn - 0.1, 170, APPLE.red);
  tag(far(lD, cD), '+ spawn', ta.spawn, t.prom - 0.05, 130, APPLE.green);
  tag(far(lD, cD), 'promising / uncovered target', t.prom - 0.05, t.brief - 0.05, 330, APPLE.teal);
  tag(far(lE, cE), 'brief · what the fleet has found', ta.brief - 0.1, t.starts - 0.25, 370, APPLE.indigo);
  tag(far(lD, cD), '(i) starts fresh', t.fresh - 0.1, t.tr - 0.1, 200, '#e8eeff');
  tag(far(lD, cD), '(ii) transfer', t.tr, t.comb - 0.15, 170, APPLE.green);
  tag(far(lD, cD), '(iii) combine', t.comb, t.each - 0.15, 180, APPLE.green);
  tag(far(lD, cD), '✓ each kept only if a true evaluation confirms it', t.each, t.cheap - 0.1, 540, APPLE.green);
  tag(far(lE, cE), 'worker agents are cheap', t.cheap, t.man - 0.1, 290, APPLE.teal);
  tag(far(lTE, cTE), 'true evaluations are expensive', t.exp, t.man - 0.1, 350, APPLE.orange);
  tag(far(lO, cO), 'manages only the true evaluations', t.man, t.them - 0.05, 400, APPLE.orange);
  tag(far(lO, cO), '→ agents making progress', t.them, X0 - 0.05, 300, APPLE.orange);

  // ------------------------------------------------------------------ sound
  sfx(t.land + 0.45, 'whoosh_soft', { db_offset: -6 });
  sfx(t.bu + 0.14, 'glass_tick', { variant: 3, db_offset: -2 }); sfx(t.bu + 0.38, 'glass_tick', { variant: 4, db_offset: -3 });   // seg 1's landing ticks sit at L+0.2 / L+0.6
  sfx(t.nodec + 0.1, 'ui_tick'); sfx(ta.copy[1], 'ui_tick', { variant: 2, db_offset: -3 });
  sfx(t.orch, 'glass_tick', { variant: 3 });
  sfx(ta.term - 0.04, 'error_buzz_soft', { db_offset: -5 });
  sfx(ta.spawn, 'ui_pop_soft', { db_offset: -2 });
  sfx(ta.brief, 'ui_tick', { variant: 2 });
  sfx(t.fresh, 'ui_tick', { db_offset: -3 }); sfx(t.tr + 0.3, 'whoosh_soft', { db_offset: -7 });
  sfx(t.comb, 'whoosh_soft', { db_offset: -5 }); sfx(t.reimp, 'glass_tick', { variant: 2 });
  sfx(ta.conf1, 'success_soft', { db_offset: -2 }); sfx(ta.conf2, 'success_soft', { variant: 2, db_offset: -2 });
  sfx(t.exp, 'glass_tick', { variant: 4, db_offset: -2 }); sfx(t.steer, 'reveal_shimmer', { db_offset: -6 });
  sfx(X0 + 0.1, 'glass_tick', { db_offset: -4 }); sfx(X0 + 0.45, 'glass_tick', { variant: 2, db_offset: -4 });
  sfx(Bx - 0.45, 'paper_slide', { db_offset: -5 });
}
