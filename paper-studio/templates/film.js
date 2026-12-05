// paper-studio v3 FILM TEMPLATE (2026-10-31). New paper: copy to papers/<id>/film.js and fill FILM below — nothing else.
// Reference instance with real values: papers/duodiscover-2610.17184/film-v3.js (+ its seg/*.js modules).
// - Section windows come from script.json `scene`: SEC[scene] = first line of that scene − 0.3 s (the hook scene starts at 0).
// - Anything that takes a time below accepts a scene name ('abs'), a line id ('G03' = its start − 0.3 s) or seconds.
// - Section modules: ./seg/<name>.js, built in FILM.segments order; each exports `default async function section(ctx)` and an
//   optional `meta` object (flags merged into ctx.cfg). Module rules: .agents/skills/paper-video-google/references/03-方法与3D舞台.md.
import { el, on, vis, p, T } from '../../engine/core.js';
import { Board } from '../../engine/paper.js';
import { glassPanel } from '../../engine/glass.js';
import { gpill, segmented, gsubs } from '../../engine/glassui.js';
import { readingKit, BLUE_HL, LEFT, FULL } from '../../engine/reading.js';
import { ambient } from '../../engine/transitions.js';

// =========================================================================================== FILL THIS (one paper)
const FILM = {
  name: 'PaperName',                       // brand pill (the system / method name as the paper writes it)
  arxiv: '2611.01234',
  segments: ['open', 'abstract', 'motivation', 'contrib', 'm_overview', 'results'],   // seg/<name>.js in build order (= time order)
  pages: [1, 2, 3],                        // DOM vector pages B[n] (kit/svg/pN.svg; export missing pages with pdf_kit.py --svg N)
  show: [                                  // [page, from, to]: page n on screen (modules may add more windows with B[n].show)
    [1, -1, 'mot'],                        // -1 = already there at frame 0 (the hook stands on page 1)
    [2, 'mot', 'm_overview'],
  ],
  hookLine: 'H01',                         // the frame-0 line: the big type, not subtitled again
  chromeAfter: 'title',                    // brand / nav / source pill enter with this scene (+0.2 s), never at frame 0
  nav: [['Abstract', 'abs'], ['Motivation', 'mot'], ['Contributions', 'con'], ['Method', 'm_overview'], ['Results', 'res']],
  chapters: [                              // mp4 chapters; method chapters start with "Method" or "§" (qc_video groups them)
    ['hook', 'Hook · 结论'], ['title', 'Title · 论文'], ['abs', 'Abstract · 摘要'], ['mot', 'Motivation · 动机'],
    ['con', 'Contributions · 贡献'], ['m_overview', 'Method · 方法 · Figure N'], ['res', 'Results · 结果'],
  ],
  refs: [                                  // source pill [when, label]; modules push more with ctx.REFS.push([t, label])
    ['hook', 'p.1 · Abstract'], ['title', 'p.1 · Title'], ['abs', 'p.1 · Abstract'], ['mot', 'p.2 · §1 Introduction'],
    ['con', 'Abstract · §1'], ['m_overview', 'p.3 · Figure N'], ['res', '§4 · Tables'],
  ],
  ambient: [['hook', 'neutral'], ['mot', 'warm'], ['m_overview', 'method'], ['res', 'gold']],   // chapter key light
  gallery: {                               // results: one crop per figure / table: id -> [page, [x0, y0, x1, y1] pt]
    crops: { T1: [6, [60, 72, 535, 262]] },
    clusters: [[['T1']]],                  // groups (one camera stop each) -> columns -> crops stacked top to bottom
    showFrom: 'res',
  },
  music: { file: 'assets/music/gt-v2/e2_neutral-minimal_rafael-archangel_deep-dive.mp3', db: -16, fade_in: 0.1 },
  dimmer: true,                            // film.js owns the full-screen dimmer; modules push [a, b] into ctx.dimWin (never in 3D)
};
// ===========================================================================================

export default async function build({ world, scr, cam, cues: C, base, canvas, stage }) {
  document.body.classList.add('gt');
  const at = (id, f, n = 0) => C.at(id, f, n), st = id => C.start(id), en = id => C.end(id);
  const END = C.duration + 1.2;
  const K = 2;

  // ------------------------------------------------------------------ section windows from the script's scenes
  const SEC = {};
  for (const L of C.lines) if (!(L.scene in SEC)) SEC[L.scene] = L.scene === C.lines[0].scene ? 0 : L.start - 0.3;
  const when = x => (typeof x === 'number' ? x : x in SEC ? SEC[x] : st(x) - 0.3);

  // ------------------------------------------------------------------ boards (pages + result crops)
  const B = {};                                            // pages side by side in the world, 1500 px apart
  for (const [i, n] of FILM.pages.entries()) B[n] = await Board.make(world, { base, n, x: i * 1500, y: 0, k: K });
  const CROPS = FILM.gallery.crops, CL = FILM.gallery.clusters, ROWS = CL.map(c => c.flat());
  const G = {}, rowBox = [];
  let cx = FILM.pages.length * 1500 + 3000;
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
  for (const [n, a, b] of FILM.show) B[n].show(a === -1 ? -1 : when(a) - 0.5, when(b) + 0.6, a === -1 ? 0 : 0.4, 0.5);
  for (const g of Object.values(G)) g.show(when(FILM.gallery.showFrom) - 0.8, END + 1, 0.5, 0.3);

  // ------------------------------------------------------------------ chrome (enters with the byline, not at frame 0)
  const tChrome = when(FILM.chromeAfter) + 0.5;
  gpill(scr, `<b style="font-weight:800">${FILM.name}</b><span style="opacity:.6;font-weight:500">arXiv ${FILM.arxiv}</span>`, [40, 30, 330, 56], tChrome, END + 1, { font: '600 20px/1 GSans' });
  segmented(scr, FILM.nav.map(([label, s]) => ({ label, a: when(s) })), [560, 28, 800, 60], tChrome + 0.1, END + 1);
  const refPill = glassPanel(scr, [1490, 30, 390, 56], { r: 28, tone: 'dark', edge: 10, bezel: 18, blur: 14 });
  const refTx = el('div', '', refPill, { position: 'absolute', inset: '0', display: 'flex', alignItems: 'center', justifyContent: 'center', font: '600 19px/1 GSans', color: 'rgba(255,255,255,.85)', whiteSpace: 'nowrap' });
  const REFS = FILM.refs.map(([w, label]) => [when(w), label]);
  let refsSorted = null;
  on(t => {
    if (!refsSorted) refsSorted = REFS.slice().sort((a, b) => a[0] - b[0]);
    vis(refPill, p(t, tChrome, tChrome + 0.5)); let s = refsSorted[0][1]; for (const [tt, v] of refsSorted) if (t >= tt) s = v; T(refTx, s);
  });

  // ------------------------------------------------------------------ shared context for the section modules
  const kit = readingKit({ scr, cam });
  const ctx = { world, scr, cam, C, base, canvas, stage, at, st, en, END, K, BLUE_HL, LEFT, FULL, B, G, CROPS, CL, ROWS, rowBox, SEC, REFS, when, FILM,
    dimWin: [],            // [a, b] windows of the full-screen dimmer (2D diagrams over the page); never during a 3D window
    S3: {},                // Stage3D instances by name (a 3D module shares its stage with the next one through this)
    ...kit };
  const mods = [];
  for (const name of FILM.segments) mods.push(await import(`./seg/${name}.js`));
  ctx.cfg = Object.assign({}, ...mods.map(m => m.meta || {}));
  for (const m of mods) await m.default(ctx);
  if (FILM.dimmer !== false) {   // the full-screen dimmer (owned here; modules only push ctx.dimWin windows), under the top bar
    const dim = el('div', 'dimmer', null, { position: 'absolute', inset: '0', background: 'rgba(6,8,14,.55)', backdropFilter: 'blur(14px)' });
    scr.insertBefore(dim, scr.firstChild);
    on(t => { let o = 0; for (const [a, b] of ctx.dimWin) o = Math.max(o, Math.min(p(t, a, a + 0.5), 1 - p(t, b - 0.55, b))); vis(dim, o); });
  }

  // ------------------------------------------------------------------ subtitles + end fade + chapters + key light
  const subs = gsubs(scr, { lines: C.lines.filter(L => L.id !== FILM.hookLine) }, { size: 42 });
  const fade = el('div', 'fade-cover', scr);
  on(t => vis(fade, p(t, END - 0.9, END)));
  const chapters = FILM.chapters.map(([w, title]) => ({ title, t: +Math.max(0, when(w)).toFixed(3) }));
  ambient(stage, FILM.ambient.map(([w, c]) => [Math.max(0, when(w)), c]));
  const warm = Object.values(ctx.S3).flatMap(s => s.warm || []);
  return { duration: END, chapters, warm, subs: subs.map(c => ({ a: +c.a.toFixed(3), b: +c.b.toFixed(3), s: c.s })), music: FILM.music };
}
