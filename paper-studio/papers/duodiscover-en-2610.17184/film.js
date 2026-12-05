// DuoDiscover (English) — full 12-module Liquid Glass + 3D "paper as stage" film.
// Modular: this file owns the paper boards, result gallery crops, top chrome, subtitles, and chapters;
// every section is a module in ./seg/ that receives `ctx`.
// Narration: script.json -> vo/ (or vo-est/ during preview). Cues: at(lineId, 'phrase') = time the spoken fragment starts.
import { el, on, vis, p, T } from '../../engine/core.js';
import { Board } from '../../engine/paper.js';
import { glassPanel } from '../../engine/glass.js';
import { gpill, segmented, gsubs } from '../../engine/glassui.js';
import { readingKit, BLUE_HL, LEFT, FULL } from '../../engine/reading.js';
import { ambient } from '../../engine/transitions.js';

const SEGMENTS = ['open', 'abstract', 'motivation', 'contrib', 'overview', 'problem', 'targets', 'loops3d', 'fleet', 'vllm', 'fidelity', 'results'];

export default async function build({ world, scr, cam, cues: C, base, canvas, stage }) {
  document.body.classList.add('gt');
  const at = (id, f, n = 0) => C.at(id, f, n), st = id => C.start(id), en = id => C.end(id);
  const END = C.duration + 1.2;
  const K = 2;

  // ------------------------------------------------------------------ boards (pages + result crops)
  const POS = { 1: [0, 0], 2: [1500, 0], 3: [3000, 0], 4: [4400, 0] };
  const B = {};
  for (const n of [1, 2, 3, 4]) B[n] = await Board.make(world, { base, n, x: POS[n][0], y: POS[n][1], k: K });
  // result gallery: one board per figure / table crop, rows = narration clusters
  const CROPS = {
    T1: [6, [60, 72, 535, 262]], F5: [21, [62, 70, 525, 278]], F6: [22, [62, 78, 535, 433]], F7: [23, [62, 78, 535, 493]],
    F1: [1, [60, 542, 535, 695]], F3: [7, [60, 82, 535, 253]], F8: [24, [60, 70, 535, 322]], F9: [27, [60, 70, 536, 326]],
    T2: [8, [296, 336, 535, 498]], T3: [9, [60, 79, 536, 187]], F12: [31, [60, 70, 536, 319]], F4: [9, [60, 188, 536, 340]],
    T4: [10, [68, 79, 302, 227]], T5: [10, [318, 79, 530, 227]], T6: [10, [297, 244, 533, 373]], F10: [29, [305, 70, 535, 260]], F11: [30, [325, 184, 535, 376]],
  };
  const CL = [[['T1']], [['F5'], ['F6'], ['F7']], [['F1', 'F8'], ['F3', 'F9']], [['T2']], [['T3', 'F4'], ['F12']], [['T4'], ['T5']], [['T6'], ['F10'], ['F11']]];
  const ROWS = CL.map(c => c.flat());
  const G = {}, rowBox = [];
  let cx = 6000;
  const GAP = 90, KG = 2, Y0 = 2600;
  for (const cols of CL) {
    let x = cx, ymax = Y0;
    for (const col of cols) {
      let y = Y0, wmax = 0;
      for (const id of col) {
        const [n, clip] = CROPS[id];
        G[id] = await Board.make(world, { base, n, x, y, k: KG, clip });
        y += G[id].h + GAP; wmax = Math.max(wmax, G[id].w);
      }
      x += wmax + GAP; ymax = Math.max(ymax, y - GAP);
    }
    rowBox.push([cx - 50, Y0 - 50, x - GAP + 50, ymax + 50]);
    cx = x + 4000;
  }
  for (const b of [...Object.values(B), ...Object.values(G)]) on(t => b.update(t));

  // section windows
  const SEC = {
    hook: 0, title: st('H03') - 0.25, abs: st('A01') - 0.3, mot: st('M01') - 0.3, con: st('K01') - 0.3, ovr: st('O01') - 0.3, prob: st('P01') - 0.3,
    tgt: st('G01') - 0.3, loop: st('L01') - 0.3, fid: st('F01') - 0.3, res: st('R01') - 0.3,
  };
  B[1].show(-1, SEC.mot + 0.6, 0, 0.5);                       // frame 0: page 1 is already the stage under the hook
  B[2].show(SEC.mot - 0.8, SEC.con + 0.8);
  B[3].show(SEC.ovr - 0.8, at('G03', 'agent') + 0.6);        // Section 2.3 windows are added by seg/loops3d.js
  B[4].show(at('G03', 'agent') - 0.8, SEC.loop - 0.2);
  for (const b of Object.values(G)) b.show(SEC.res - 0.8, END + 1, 0.5, 0.3);

  // ------------------------------------------------------------------ chrome (enters with the byline, not at frame 0)
  const tChrome = st('H03') + 0.2;
  gpill(scr, '<b style="font-weight:800">DuoDiscover</b><span style="opacity:.6;font-weight:500">arXiv 2610.17184</span>', [40, 30, 330, 56], tChrome, END + 1, { font: '600 20px/1 GSans' });
  segmented(scr, [
    { label: 'Abstract', a: SEC.abs }, { label: 'Motivation', a: SEC.mot }, { label: 'Contributions', a: SEC.con },
    { label: 'Method', a: SEC.ovr }, { label: 'Results', a: SEC.res },
  ], [560, 28, 800, 60], tChrome + 0.1, END + 1);
  const refPill = glassPanel(scr, [1490, 30, 390, 56], { r: 28, tone: 'dark', edge: 10, bezel: 18, blur: 14 });
  const refTx = el('div', '', refPill, { position: 'absolute', inset: '0', display: 'flex', alignItems: 'center', justifyContent: 'center', font: '600 19px/1 GSans', color: 'rgba(255,255,255,.85)', whiteSpace: 'nowrap' });
  // modules may push more [t, label] entries; sorted at render time
  const REFS = [
    [0, 'p.1 · Abstract'], [SEC.title, 'p.1 · Title'], [SEC.abs, 'p.1 · Abstract'], [SEC.mot, 'p.2 · §1 Introduction'], [SEC.con, 'Abstract · §1'],
    [SEC.ovr, 'p.3 · Figure 2'], [SEC.prob, 'p.3 · §2.1 Problem'], [SEC.tgt, 'p.3–4 · §2.2 Targets & yardsticks'],
    [at('G06', 'practice'), 'App. F.2 · Table 15'], [at('G07', 'discovery'), 'p.4 · §2.2'],
    [SEC.loop, 'p.3–4 · §2.3 · Figure 2'], [SEC.fid, 'p.4–5 · §2.4 · App. A.1 Eq. (1)'], [SEC.res, '§3–§4 · App. C–F'],
  ];
  let refsSorted = null;
  on(t => {
    if (!refsSorted) refsSorted = REFS.slice().sort((a, b) => a[0] - b[0]);
    vis(refPill, p(t, tChrome, tChrome + 0.5)); let s = refsSorted[0][1]; for (const [tt, v] of refsSorted) if (t >= tt) s = v; T(refTx, s);
  });

  // ------------------------------------------------------------------ shared context for the section modules
  const kit = readingKit({ scr, cam });
  const ctx = { world, scr, cam, C, base, canvas, stage, at, st, en, END, K, BLUE_HL, LEFT, FULL, B, G, CROPS, CL, ROWS, rowBox, SEC, REFS,
    dimWin: [],            // [a, b] windows of the full-screen dimmer (2D diagrams over the page); never during a 3D window
    S3: {},                // Stage3D instances by name, e.g. S3.p3 (shared by loops3d + fleet)
    ...kit };
  const mods = [];
  for (const name of SEGMENTS) mods.push(await import(`./seg/${name}.js`));
  ctx.cfg = Object.assign({}, ...mods.map(m => m.meta || {}));   // e.g. fleet.js meta.continuous3d tells loops3d.js to keep the stage up
  for (const m of mods) await m.default(ctx);

  // ------------------------------------------------------------------ subtitles + end fade + chapters
  const subs = gsubs(scr, { lines: C.lines.filter(L => L.id !== 'H01') }, { size: 42 });   // H01 is the frame-0 type itself
  const fade = el('div', 'fade-cover', scr);
  on(t => vis(fade, p(t, END - 0.9, END)));
  const chaptersOut = [
    ['Hook · Key Takeaway', 0],
    ['Title · Paper', SEC.title],
    ['Abstract', SEC.abs],
    ['Motivation · §1', SEC.mot],
    ['Contributions', SEC.con],
    ['Method · Figure 2', SEC.ovr],
    ['§2.1 Problem Formulation', SEC.prob],
    ['§2.2 Targets & Yardsticks', SEC.tgt],
    ['§2.3 Loops & Orchestrator', SEC.loop],
    ['§2.4 Fidelity Test', SEC.fid],
    ['Results & Ablations', SEC.res],
  ].map(([title, t]) => ({ title, t: +Math.max(0, t).toFixed(3) }));
  // chapter key light (static inside a chapter, 0.8 s cross-fade at the joins; hidden under the 3D canvases)
  ambient(stage, [[0, 'neutral'], [SEC.mot, 'warm'], [SEC.ovr, 'method'], [SEC.res, 'gold']]);
  const warm = Object.values(ctx.S3).flatMap(s => s.warm || []);
  return { duration: END, chapters: chaptersOut, warm, subs: subs.map(c => ({ a: +c.a.toFixed(3), b: +c.b.toFixed(3), s: c.s })),
    music: { file: 'assets/music/gt-v2/e2_neutral-minimal_rafael-archangel_deep-dive.mp3', db: -16, fade_in: 0.1 } };
}
