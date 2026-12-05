// METHOD · §2.4 fidelity test (F01–F06; 3D seg 3) — DuoDiscover English section module (owner: builder-method).
// One schematic dataset drives 2D and 3D and is checked against Eq. (1) at build time:
//  · 2D F01–F03: the rank ladder (parallel coordinates: f rail | g_T rail, one rung per state; crossing rungs = opposite order),
//    Eq. (1) with a live pair count, the App. A.1 rule (checklist, τ gauge with the 0.5 line, permutation shuffle).
//  · 3D seg 3 F04–F05 (own Stage3D on p.3 Figure 2): the Fidelity Test box rises as the ladder; each true evaluation adds a state
//    whose rung crosses the old ones (old rungs never move); every re-test lowers τ; under the 0.5 line -> invalidated; the
//    orchestrator stops true evaluations for states climbed on it; rebuild or new target (both dashed: not chosen for the agent).
//  · 2D F06: the vLLM load sweep (§2.4 p.5, App. D.1): validated -> higher load reverses its ranking -> invalidated -> rebuilt on
//    two arrival rates -> validated again; then Figure 2's own path: a gain is confirmed by a true evaluation before it is accepted.
import { S, A, T as TX, vis, el, sv, on, p, env, ease, clamp, lerp, keys, spring, sfx } from '../../../engine/core.js';
import { Board, marker } from '../../../engine/paper.js';
import { glassPanel } from '../../../engine/glass.js';
import { gcard, gpill, formula, chapterCard, APPLE } from '../../../engine/glassui.js';
import { Stage3D, THREE } from '../../../engine/stage3d.js';
import katex from '../../../engine/node_modules/katex/dist/katex.mjs';

// ------------------------------------------------------------------ schematic data (not from the paper; self-consistent under Eq. (1))
const SIG = 0.02;                                                                         // relative noise σ̂
const S7 = [[1.00, 10], [1.08, 12], [1.15, 13.5], [1.24, 15], [1.33, 17.5], [1.45, 19], [1.58, 22]]; // (f, g_T): validated
const SN = [[1.30, 24], [1.20, 26], [1.10, 28]];           // added one per true evaluation: high g_T, middling f (reward hacking)
const CLIMB = [23, 24, 25, 26, 27, 28, 29, 29.6];           // g_T-only candidates the search climbs (24 / 26 / 28 get a true evaluation)
const V0 = [[1.00, 10], [1.10, 13], [1.22, 16], [1.35, 19]];  // vLLM load sweep (F06): validated
const VN = [[1.28, 21], [1.16, 23], [1.04, 25]];            // at higher load the true scores come in reversed
const VR = [10, 14.8, 16.4, 19.6, 18, 13.2, 11.6];          // rebuilt on two arrival rates: all seven states re-scored
/** Eq. (1): Kendall τ over the pairs whose true scores differ by more than 2σ̂ × their mean (this data has no g ties) */
function tally(sts) {
  let nc = 0, nd = 0, nz = 0; const pairs = [];
  for (let i = 0; i < sts.length; i++) for (let j = i + 1; j < sts.length; j++) {
    const [fi, gi] = sts[i], [fj, gj] = sts[j];
    const kind = Math.abs(fi - fj) <= SIG * (fi + fj) ? 'noise' : Math.sign(fi - fj) === Math.sign(gi - gj) ? 'conc' : 'disc';
    if (kind === 'conc') nc++; else if (kind === 'disc') nd++; else nz++;
    pairs.push([i, j, kind]);
  }
  return { nc, nd, nz, tau: (nc - nd) / Math.max(1, nc + nd), pairs };
}
const TAL = [0, 1, 2, 3].map(k => tally(S7.concat(SN.slice(0, k))));
[[21, 0, 0], [25, 2, 1], [28, 6, 2], [29, 13, 3]].forEach(([c, d, z], k) => {
  if (TAL[k].nc !== c || TAL[k].nd !== d || TAL[k].nz !== z) throw new Error(`fidelity data, step ${k}: ${TAL[k].nc}/${TAL[k].nd}/${TAL[k].nz}`);
});
const TV = [tally(V0), tally(V0.concat(VN)), tally(V0.concat(VN).map((s, i) => [s[0], VR[i]]))];
if (!(TAL[2].tau >= 0.5 && TAL[3].tau < 0.5 && TV[0].tau >= 0.5 && TV[1].tau < 0.5 && TV[2].tau >= 0.5)) throw new Error('fidelity data: τ vs 0.5');

export default async function section(ctx) {
  const { scr, cam, base, at, st, en, B, F, FULL, SEC, REFS, dimWin, BLUE_HL, pin } = ctx;
  const B3 = B[3];
  const T = {
    f1: st('F01'), fid: at('F01', 'fidelity'), ken: at('F01', 'Kendall'), test: at('F01', 'verify'), ys: at('F01', 'yardstick'), order: at('F01', 'orders'),
    same: at('F01', 'consistently'), agree: at('F01', 'with f'),
    only: at('F02', 'Only pairs'), diff: at('F02', 'separated'), over: at('F02', 'more than'), noise: at('F02', 'two sigma'), mean: at('F02', 'mean true'),
    pairs: at('F02', 'counted'), among: at('F02', 'with n sub c'), conc: at('F02', 'concordant'), disc: at('F02', 'discordant'), tau: at('F02', 'tau equals'),
    div: at('F02', 'divided by'), plus: at('F02', 'plus n sub d'), f2e: en('F02'),
    f3: st('F03'), r1: at('F03', 'noise'), r2: at('F03', 'at least six'), r3: at('F03', 'tau at least'), r4: at('F03', 'permutation'), val: at('F03', 'is validated'),
    valW: at('F03', 'validated'), ev: at('F03', 'sufficient evidence'), lo: at('F03', 'tau below'), inv: at('F03', 'invalidated'), f3e: en('F03'),
    search: at('F04', 'hill-climbing'), opt: at('F04', 'optimizes'), may: at('F04', 'search can'), drill: at('F04', 'exploit'), gap: at('F04', 'gaps'), rh: at('F04', 'reward hacking'),
    so: at('F04', 'therefore'), every: at('F04', 'every yardstick'), te4: at('F04', 'every yardstick'), after: at('F04', 'after each'), retest: at('F04', 're-tested'), each: at('F04', 'true evaluation'), f4e: en('F04'),
    nw: at('F05', 'A fresh'), untested: at('F05', 'untested'), climb: at('F05', 'climbing'), once: at('F05', 'once invalidated'), invW: at('F05', 'invalidated'),
    orch: at('F05', 'orchestrator'), nomore: at('F05', 'stops spending'), spend: at('F05', 'true evaluations'), agent: at('F05', 'the agent'), rebuild: at('F05', 'rebuilds'),
    move: at('F05', 'switches targets'), f5e: en('F05'),
    vllm: at('F06', 'vLLM'), sweep: at('F06', 'load-sweep'), pass1: at('F06', 'passed validation'), load: at('F06', 'later inverted'), rev: at('F06', 'higher load'),
    void: at('F06', 'invalidated'), reb: at('F06', 'passed again'), pass2: at('F06', 'rebuilt'), gain: at('F06', 'every gain'), te6: at('F06', 'confirmed'),
    conf: at('F06', 'true evaluation'), f6e: en('F06'),
  };
  const T0 = SEC.fid + 1.8;                   // as the chapter card folds away: the 2D ladder starts
  const H0 = T.f3e + 0.09;                    // 2D -> 3D hand-off begins (ladder shrinks into Figure 2's Fidelity Test icon)
  const A3 = H0 + 0.62;                       // the WebGL stage takes over (frame-identical to the DOM page)
  const X3 = T.f5e + 0.05;                    // pieces start landing back into Figure 2
  const B3e = X3 + 1.25;                      // back to the DOM page (F06)
  const kx = tex => katex.renderToString(tex, { output: 'html', strict: false });

  // ------------------------------------------------------------------ camera + page (2D): Figure 2 right half is where 3D starts/ends
  const RH = [300, 86, 540, 262];
  const PF = { ...F(B3, RH, FULL), rx: 0, ry: 0, rz: 0 };
  cam.cut(T.f1 + 0.6, PF);                    // no board is visible in F01–F03: this cut is unseen
  B3.show(H0, A3 + 0.4, 0.45, 0).show(B3e - 0.3, SEC.res + 0.6, 0, 0.3);
  const toScr = (u, v, q = PF) => { const [wx, wy] = B3.world([u, v, u, v]); return [960 + (wx - q.x) * q.z, 540 + (wy - q.y) * q.z]; };
  dimWin.push([SEC.fid - 0.3, A3 - 0.12]);   // 2D F01–F03 (no dimmer inside the 3D window)
  chapterCard(scr, { num: '§2.4', en: 'Fidelity test', zh: 'Rank correlation · p.4 · App. A.1', a: SEC.fid - 0.05, dur: 1.95, color: APPLE.indigo });

  // ------------------------------------------------------------------ helpers: the paper's own text as strips (screen layer)
  // same look as the 3D segs' reading strip (seg/fleet.js): a paper card at (60, 118), 26 px type (k = 2.36), clips cut between lines
  const KS = 2.36, PADY = 9;
  async function strip(parts, a, b) {
    const SW = Math.round((540 - 56) * KS);
    const card = el('div', '', scr, { position: 'absolute', left: '60px', top: '118px', width: SW + 'px', overflow: 'hidden', borderRadius: '14px', background: '#fbfaf5',
      boxShadow: '0 40px 100px rgba(0,0,0,.5), 0 10px 30px rgba(0,0,0,.35), 0 0 0 1px rgba(255,255,255,.08)' });
    const out = []; let yy = PADY;
    for (const [n, clip] of parts) {
      if (out.length) { el('div', '', card, { position: 'absolute', left: '22px', right: '22px', top: yy + 4 + 'px', height: '1px', background: 'rgba(0,0,0,.14)' }); yy += 9; }
      const bd = await Board.make(card, { base, n, x: 0, y: yy, k: KS, clip, paper: false }); bd.show(a - 1, b + 1, 0, 0); out.push(bd); yy += bd.h;
    }
    card.style.height = yy + PADY + 'px';
    on(t => { const o = env(t, a, b, 0.35, 0.3); vis(card, o); for (const bd of out) bd.update(t); if (o <= 0) return;
      S(card, 'transform', `translate(${lerp(-40, 0, p(t, a, a + 0.5, ease.outQuart)).toFixed(1)}px,${lerp(0, -16, p(t, b - 0.3, b, ease.inOut)).toFixed(1)}px)`); });
    return out;
  }
  const nrm = s => s.toLowerCase().replace(/[’‘]/g, "'").replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}%]+$/gu, '');
  const wordAt = (bd, phrase, from = 0) => {
    const W = bd.words, want = phrase.split(/\s+/).map(nrm).filter(Boolean), [, c0, , c1] = bd.c;
    for (let i = from; i < W.length; i++) {
      const cy = (W[i][1] + W[i][3]) / 2; if (cy < c0 || cy > c1 + 4) continue;
      if (want.every((w, q) => W[i + q] && nrm(W[i + q][4]) === w)) return [i, i + want.length - 1];
    }
    throw new Error(`fidelity: "${phrase}" not in the p${bd.n} strip`);
  };
  /** line boxes from the first word of phrase a to the last word of phrase z */
  const span = (bd, a, z) => {
    const [i0] = wordAt(bd, a), [, i1] = wordAt(bd, z, i0), lines = new Map();
    for (let m = i0; m <= i1; m++) { const w = bd.words[m], key = w[5] + ':' + w[6], r = lines.get(key);
      lines.set(key, r ? [Math.min(r[0], w[0]), Math.min(r[1], w[1]), Math.max(r[2], w[2]), Math.max(r[3], w[3])] : w.slice(0, 4)); }
    return [...lines.values()].sort((q, r) => q[1] - r[1] || q[0] - r[0]);
  };
  const rd = (bd, a, z, t0, t1) => marker(bd, span(bd, a, z), t0, t1, { color: BLUE_HL, until: t1 + 0.9, ease: ease.linear, skew: false, radius: 2.5 });

  // ------------------------------------------------------------------ helper: 2D rank ladder (SVG on the screen layer)
  let NL = 0;
  function ladder2d({ X, H, fr, gr, n, labs, gauge = false }) {
    const id = 'fdl' + NL++;
    const svg = sv('svg', { width: 1920, height: 1080, class: 'scrsvg' }, scr);
    svg.innerHTML = `<defs><filter id="${id}g" filterUnits="userSpaceOnUse" x="-4000" y="-4000" width="9000" height="9000"><feGaussianBlur stdDeviation="4.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      <linearGradient id="${id}r" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".05"/><stop offset=".5" stop-color="#fff" stop-opacity=".2"/><stop offset="1" stop-color="#fff" stop-opacity=".05"/></linearGradient>
      ${[['o', APPLE.orange, '#ffe3bd'], ['t', APPLE.teal, '#c9f8fb'], ['x', '#8e8e93', '#e5e5ea']].map(([k, c1, c0]) => `<radialGradient id="${id}b${k}" cx=".36" cy=".32" r=".75"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="${c0}"/><stop offset="1" stop-color="${c1}"/></radialGradient>`).join('')}</defs>`;
    const root = sv('g', {}, svg);
    const yOf = (v, [a, b]) => lerp(H - 24, -H + 24, (v - a) / (b - a));
    const fy = f => yOf(f, fr), gy = g => yOf(g, gr);
    const mk = (tag, a, par = root) => sv(tag, a, par);
    const back = mk('g', {}), glowG = mk('g', { filter: `url(#${id}g)` }), front = mk('g', {});
    const rails = [[-X, APPLE.orange], [X, APPLE.teal]].map(([x, c]) => ({ x,
      body: mk('rect', { x: x - 17, width: 34, rx: 17, fill: `url(#${id}r)`, stroke: 'rgba(255,255,255,.34)', 'stroke-width': 1.5 }, back),
      spine: mk('line', { x1: x, x2: x, stroke: c, 'stroke-width': 3.2, 'stroke-linecap': 'round' }, glowG),
      ticks: [...Array(6)].map((_, i) => { const y = lerp(H - 24, -H + 24, (i + 0.5) / 6); return mk('line', { x1: x - 10, x2: x + 10, y1: y, y2: y, stroke: c, 'stroke-width': 2 }, back); }) }));
    const label = (x, html, c) => { const t = mk('text', { x, y: -H - 40, 'text-anchor': 'middle', fill: c, style: 'font:650 26px GSans' }, front); t.innerHTML = html; return t; };
    const labL = label(-X, labs[0], APPLE.orange), labR = label(X, labs[1], APPLE.teal);
    const sleeves = [...Array(n)].map(() => mk('rect', { x: -X - 26, width: 52, rx: 11, fill: 'rgba(255,255,255,.12)', stroke: 'rgba(255,255,255,.5)', 'stroke-width': 1.3 }, back));
    const quadG = mk('g', {}, back);
    const rungs = [...Array(n)].map(() => mk('line', { 'stroke-width': 5, 'stroke-linecap': 'round' }, glowG));
    const ghostG = mk('g', {}, back);
    const beadsL = [...Array(n)].map(() => mk('circle', { r: 12.5, fill: `url(#${id}bo)`, stroke: 'rgba(255,255,255,.9)', 'stroke-width': 1.4 }, front));
    const beadsR = [...Array(n)].map(() => mk('circle', { r: 12.5, fill: `url(#${id}bt)`, stroke: 'rgba(255,255,255,.9)', 'stroke-width': 1.4 }, front));
    const crosses = [...Array((n * (n - 1)) / 2)].map(() => mk('circle', { r: 8.5, stroke: '#fff', 'stroke-width': 1.6 }, front));
    const halos = crosses.map(() => mk('circle', { r: 8, fill: 'none', 'stroke-width': 3 }, front));
    const light = mk('circle', { cx: X, cy: -H + 2, r: 10.5, stroke: 'rgba(255,255,255,.9)', 'stroke-width': 1.5 }, front);
    // τ gauge: glass tube, liquid, the paper's τ_min = 0.5 line, validated / invalidated zones
    let G = null;
    if (gauge) {
      const gx = X + 120, gh = H - 40, w = 40;
      const gg = mk('g', {}, root);
      G = { gg, gx, gh,
        zoneG: mk('rect', { x: gx - w / 2 - 8, y: -gh, width: w + 16, height: gh, rx: 14, fill: APPLE.green }, gg),
        zoneR: mk('rect', { x: gx - w / 2 - 8, y: 0, width: w + 16, height: gh, rx: 14, fill: APPLE.red }, gg),
        tube: mk('rect', { x: gx - w / 2, y: -gh, width: w, height: 2 * gh, rx: w / 2, fill: `url(#${id}r)`, stroke: 'rgba(255,255,255,.45)', 'stroke-width': 1.5 }, gg),
        liq: mk('rect', { x: gx - w / 2 + 6, width: w - 12, rx: (w - 12) / 2, fill: APPLE.indigo }, gg),
        surf: mk('line', { x1: gx - w / 2 + 7, x2: gx + w / 2 - 7, 'stroke-width': 4, 'stroke-linecap': 'round' }, gg),
        line: mk('line', { x1: gx - w / 2 - 12, x2: gx + w / 2 + 12, y1: 0, y2: 0, stroke: '#fff', 'stroke-width': 3, filter: `url(#${id}g)` }, gg),
        lab: mk('text', { x: gx + w / 2 + 20, y: 8, fill: '#fff', style: 'font:600 24px GSans' }, gg),
        top: mk('text', { x: gx, y: -gh - 18, 'text-anchor': 'middle', fill: '#fff', style: 'font:italic 600 32px GSerif' }, gg) };
      G.lab.innerHTML = '<tspan style="font:italic 600 26px GSerif">τ</tspan><tspan dy="6" style="font:600 17px GSans">min</tspan><tspan dy="-6"> = 0.5</tspan>';
      G.top.textContent = 'τ';
    }
    /** one frame. s: { pose [x, y, k], o, rail, lab, rungs [{ f, g, bl, br, d, t1, col, w, op }], sleeve, light [css, o],
     *  cross (crossing markers among finished rungs), gauge { o, tau, zg, zr, line, rim } } */
    function frame(t, s) {
      vis(svg, s.o); if (s.o <= 0.001) return;
      A(root, 'transform', `translate(${s.pose[0].toFixed(1)},${s.pose[1].toFixed(1)}) scale(${s.pose[2].toFixed(4)})`);
      const top = H - 2 * H * s.rail;
      rails.forEach(r => {
        A(r.body, 'y', (top - 17).toFixed(1)); A(r.body, 'height', Math.max(0, H - top + 34).toFixed(1)); vis(r.body, s.rail > 0 ? 1 : 0);
        A(r.spine, 'y1', H - 4); A(r.spine, 'y2', Math.min(H - 4, top + 4).toFixed(1)); vis(r.spine, s.rail > 0.02 ? 1 : 0);
        r.ticks.forEach(tk => vis(tk, +tk.getAttribute('y1') >= top ? 0.42 : 0));
      });
      vis(labL, s.lab); vis(labR, s.lab);
      const R = s.rungs;
      for (let i = 0; i < n; i++) {
        const q = R[i];
        if (!q) { vis(rungs[i], 0); vis(beadsL[i], 0); vis(beadsR[i], 0); vis(sleeves[i], 0); continue; }
        const y0 = fy(q.f), y1 = gy(q.g);
        A(beadsL[i], 'cx', -X); A(beadsL[i], 'cy', y0.toFixed(1)); A(beadsL[i], 'r', (12.5 * q.bl).toFixed(2)); vis(beadsL[i], q.bl > 0.01 ? (q.op ?? 1) : 0);
        A(beadsR[i], 'cx', X); A(beadsR[i], 'cy', y1.toFixed(1)); A(beadsR[i], 'r', (12.5 * q.br).toFixed(2)); vis(beadsR[i], q.br > 0.01 ? (q.op ?? 1) : 0);
        A(beadsR[i], 'fill', `url(#${id}b${q.grey ? 'x' : 't'})`);
        A(rungs[i], 'x1', -X); A(rungs[i], 'y1', y0.toFixed(1)); A(rungs[i], 'x2', lerp(-X, X, q.d).toFixed(1)); A(rungs[i], 'y2', lerp(y0, y1, q.d).toFixed(1));
        A(rungs[i], 'stroke', q.col || '#fff'); A(rungs[i], 'stroke-width', (q.w ?? 5).toFixed(2)); vis(rungs[i], q.d > 0.01 ? (q.op ?? 1) * 0.95 : 0);
        const sh = 2 * SIG * q.f * (2 * H - 48) / (fr[1] - fr[0]);
        A(sleeves[i], 'y', (y0 - sh / 2).toFixed(1)); A(sleeves[i], 'height', sh.toFixed(1)); vis(sleeves[i], (s.sleeve ?? 0) * (q.bl > 0.5 ? 1 : 0));
      }
      let k = 0;
      if (s.cross) for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
        const a = R[i], b = R[j];
        if (!a || !b || a.d < 0.999 || b.d < 0.999) continue;
        const ai = fy(a.f), bi = fy(b.f), da = gy(a.g) - ai, db = gy(b.g) - bi, den = da - db;
        if (Math.abs(den) < 1e-6) continue;
        const u = (bi - ai) / den;
        if (u <= 0.002 || u >= 0.998) continue;
        const noise = Math.abs(a.f - b.f) <= SIG * (a.f + b.f), age = t - Math.max(a.t1 ?? -1e9, b.t1 ?? -1e9);
        const c = crosses[k], h = halos[k]; k++;
        const x = lerp(-X, X, u), y = ai + da * u, sp = clamp(spring(age, 2.6, 0.62), 0, 1.4);
        A(c, 'cx', x.toFixed(1)); A(c, 'cy', y.toFixed(1)); A(c, 'r', (8.5 * sp).toFixed(2)); A(c, 'fill', noise ? '#8e8e93' : APPLE.red); vis(c, (s.crossOp ?? 1));
        const hu = clamp(age / 0.6);
        A(h, 'cx', x.toFixed(1)); A(h, 'cy', y.toFixed(1)); A(h, 'r', (8 + 26 * hu).toFixed(1)); A(h, 'stroke', noise ? '#c7c7cc' : APPLE.red); vis(h, (1 - hu) * (s.crossOp ?? 1));
      }
      for (; k < crosses.length; k++) { vis(crosses[k], 0); vis(halos[k], 0); }
      if (s.light) { A(light, 'fill', s.light[0]); A(light, 'cy', (top + 2).toFixed(1)); vis(light, s.light[1] * (s.rail > 0.98 ? 1 : 0)); } else vis(light, 0);
      if (G) {
        const g = s.gauge || { o: 0 };
        vis(G.gg, g.o); if (g.o > 0.001) {
          const hh = 2 * (G.gh - 6) * clamp(g.tau), y = G.gh - 6 - hh;
          A(G.liq, 'y', y.toFixed(1)); A(G.liq, 'height', Math.max(0, hh).toFixed(1)); vis(G.liq, hh > 1 ? 0.9 : 0);
          A(G.surf, 'y1', y.toFixed(1)); A(G.surf, 'y2', y.toFixed(1)); A(G.surf, 'stroke', g.rim || APPLE.green); vis(G.surf, hh > 1 ? 1 : 0);
          vis(G.zoneG, (g.zg ?? 0) * 0.2); vis(G.zoneR, (g.zr ?? 0) * 0.24); vis(G.line, g.line ?? 1); vis(G.lab, g.line ?? 1);
        }
      }
    }
    return { svg, root, fy, gy, X, H, frame, mk, back, front, quadG, ghostG, G, id };
  }

  // ================================================================== 2D · F01–F03: the rank ladder, Eq. (1), the A.1 rule
  REFS.push([SEC.fid, 'p.4 · §2.4'], [T.only - 0.1, 'p.17 · App. A.1 · Eq. (1)'], [T.f3 - 0.1, 'p.18 · App. A.1']);
  const L1 = ladder2d({ X: 190, H: 270, fr: [0.95, 1.65], gr: [8, 30], n: 7, gauge: true,
    labs: ['<tspan style="font:italic 600 32px GSerif">f</tspan><tspan> · true score</tspan>',
      '<tspan style="font:italic 600 32px GSerif">g</tspan><tspan dy="7" style="font:italic 600 21px GSerif">T</tspan><tspan dy="-7"> · yardstick</tspan>'] });
  const iconC = toScr(416.3, 215.2);          // Figure 2's own Fidelity Test icon (a little scatter plot) in the hand-off view
  const P_HERO = [960, 610, 1], P_SIDE = [560, 600, 0.93], P_BOX = [iconC[0], iconC[1], 0.15];
  const pose1 = t => keys(t, [[T.only - 0.1, P_HERO], [T.only + 0.75, P_SIDE], [H0, P_SIDE], [H0 + 0.58, P_BOX]]);
  // the 21 pairs of s1–s7 (all resolved, all concordant): counted one by one under "concordant"
  const PAIRS = TAL[0].pairs, tPair = PAIRS.map((_, k) => T.conc + 0.1 + k * 0.066);
  for (const [i, j] of PAIRS) L1.mk('polygon', { fill: APPLE.green }, L1.quadG);
  const quads = [...L1.quadG.children];
  // permutation test: three shuffles of the g_T scores (schematic), each tangles the rungs
  const PERM = [[3, 0, 5, 1, 6, 2, 4], [6, 4, 1, 5, 0, 3, 2], [2, 5, 0, 6, 3, 1, 4]], tPerm = PERM.map((_, k) => T.r4 + 0.05 + k * 0.42);
  const ghosts = PERM.map(pm => pm.map(() => L1.mk('line', { stroke: 'rgba(255,255,255,.62)', 'stroke-width': 2.6, 'stroke-dasharray': '7 7', 'stroke-linecap': 'round' }, L1.ghostG)));
  const ghostLab = L1.mk('text', { x: 0, y: L1.H + 52, 'text-anchor': 'middle', fill: 'rgba(255,255,255,.85)', style: 'font:600 22px GSans' }, L1.front);
  ghostLab.innerHTML = 'permutation test: <tspan style="font:italic 600 24px GSerif">g</tspan><tspan dy="6" style="font:italic 600 16px GSerif">T</tspan><tspan dy="-6"> shuffled across states (schematic)</tspan>';
  // the bracket of Eq. (1): |f(x_i) − f(x_j)| against 2σ̂ f̄_ij (on s4–s5)
  const brG = L1.mk('g', {}, L1.front);
  const by0 = L1.fy(1.24), by1 = L1.fy(1.33), bx = -L1.X - 48;
  L1.mk('path', { d: `M${bx + 10},${by0} H${bx} V${by1} H${bx + 10}`, stroke: APPLE.yellow, 'stroke-width': 2.6, fill: 'none' }, brG);
  // labels as KaTeX on the screen layer (the ladder holds still at P_SIDE while they are up; SVG text cannot draw σ̂)
  const brX = P_SIDE[0] + (bx - 14) * P_SIDE[2], brY = P_SIDE[1] + ((by0 + by1) / 2) * P_SIDE[2];
  const brD = el('div', '', scr, { position: 'absolute', right: (1920 - brX).toFixed(0) + 'px', top: (brY - 58).toFixed(0) + 'px', textAlign: 'right', color: '#fff', font: '26px/1.3 GSans', whiteSpace: 'nowrap' });
  brD.innerHTML = `<div>${kx('|f(x_i)-f(x_j)|')}</div><div class="b2" style="color:${APPLE.yellow}">${kx('>\\,2\\hat\\sigma\\,\\bar f_{ij}')}</div><div class="b3" style="font:700 24px/1.2 GSans;color:${APPLE.green};margin-top:6px">✓ resolved pair</div>`;
  const br2 = brD.querySelector('.b2'), br3 = brD.querySelector('.b3');
  on(t => { vis(brD, env(t, T.diff, T.among + 0.2, 0.3, 0.4)); vis(br2, p(t, T.over, T.over + 0.35)); vis(br3, p(t, T.pairs - 0.05, T.pairs + 0.3)); });
  // index numbers for "≥ 6 resolved states"
  const idx = S7.map(([f], i) => { const d = L1.mk('text', { x: -L1.X - 40, y: L1.fy(f) + 8, 'text-anchor': 'end', fill: '#fff', style: 'font:700 24px GNum' }, L1.front); d.textContent = String(i + 1); return d; });
  // the Kendall τ mark between the rails (F01)
  const kt = L1.mk('g', {}, L1.front);
  const kt1 = L1.mk('text', { x: L1.X + 270, y: 10, 'text-anchor': 'middle', fill: '#fff', style: 'font:italic 600 120px GSerif' }, kt); kt1.textContent = 'τ';
  const kt2 = L1.mk('text', { x: L1.X + 270, y: 62, 'text-anchor': 'middle', fill: 'rgba(255,255,255,.88)', style: 'font:600 26px GSans' }, kt); kt2.textContent = 'Kendall rank correlation';
  const sch1 = L1.mk('text', { x: 0, y: L1.H + 52, 'text-anchor': 'middle', fill: 'rgba(255,255,255,.75)', style: 'font:600 19px GSans' }, L1.front);
  sch1.innerHTML = '<tspan fill="#ffd60a">schematic</tspan> · illustrative data, not paper results';

  on(t => {
    if (t < T0 - 0.2 || t > A3 + 0.1) { vis(L1.svg, 0); return; }
    const ps = pose1(t), o = env(t, T0, H0 + 0.58, 0.3, 0.22);
    const rungs = S7.map(([f, g], i) => {
      const tb = T.ys + 0.08 + i * 0.1, tl = T.same + i * 0.06, td = T.same + 0.2 + i * 0.07;
      const green = env(t, T.agree, T.agree + 1.1, 0.2, 0.6) + env(t, T.valW, T.valW + 1.4, 0.2, 0.7);
      return { f, g, br: clamp(spring(t - tb, 2.4, 0.6), 0, 1.3), bl: clamp(spring(t - tl, 2.4, 0.6), 0, 1.3), d: p(t, td, td + 0.4, ease.out), t1: td + 0.4,
        col: green > 0.02 ? `rgb(${Math.round(lerp(255, 48, green))},${Math.round(lerp(255, 209, green))},${Math.round(lerp(255, 88, green))})` : '#fff' };
    });
    const lightG = p(t, T.valW, T.valW + 0.3);
    L1.frame(t, { pose: ps, o, rail: p(t, T0, T0 + 0.7, ease.outQuart), lab: p(t, T0 + 0.3, T0 + 0.7), rungs, sleeve: p(t, T.noise, T.noise + 0.5) * (1 + 0.6 * env(t, T.r1, T.r1 + 1.2, 0.2, 0.6)) * 0.85,
      light: [lightG > 0.5 ? APPLE.green : '#8e8e93', p(t, T0 + 0.6, T0 + 1.0)],
      gauge: { o: env(t, T.r3 - 0.3, H0 + 0.25, 0.35, 0.3), tau: p(t, T.r3 + 0.1, T.r3 + 0.9, ease.out) * TAL[0].tau, zg: env(t, T.valW, T.lo, 0.3, 0.4), zr: env(t, T.lo, H0 + 0.3, 0.3, 0.3), line: p(t, T.r3, T.r3 + 0.4), rim: APPLE.green } });
    // pair flashes
    PAIRS.forEach(([i, j], k) => {
      const q = quads[k], u = env(t, tPair[k], tPair[k] + 0.42, 0.05, 0.3);
      vis(q, u * 0.15); if (u <= 0) return;
      const a = S7[i], b = S7[j];
      A(q, 'points', `${-L1.X},${L1.fy(a[0]).toFixed(1)} ${L1.X},${L1.gy(a[1]).toFixed(1)} ${L1.X},${L1.gy(b[1]).toFixed(1)} ${-L1.X},${L1.fy(b[0]).toFixed(1)}`);
    });
    ghosts.forEach((ls, k) => { const u = env(t, tPerm[k], tPerm[k] + 0.62, 0.08, 0.25); ls.forEach((ln, i) => {
      vis(ln, u); if (u <= 0) return; A(ln, 'x1', -L1.X); A(ln, 'y1', L1.fy(S7[i][0]).toFixed(1)); A(ln, 'x2', L1.X); A(ln, 'y2', L1.gy(S7[PERM[k][i]][1]).toFixed(1)); }); });
    vis(ghostLab, env(t, tPerm[0], tPerm[2] + 0.7, 0.2, 0.3));
    vis(sch1, env(t, T0 + 0.8, H0, 0.4, 0.3) * (1 - env(t, tPerm[0], tPerm[2] + 0.7, 0.2, 0.3)));
    vis(brG, env(t, T.diff, T.among + 0.2, 0.3, 0.4));
    idx.forEach((d, i) => vis(d, env(t, T.r2 + 0.1 + i * 0.12, T.r3 + 0.6, 0.12, 0.4)));
    vis(kt, env(t, T.ken - 0.1, T.only + 0.2, 0.35, 0.3));
  });

  // F01 · the paper's first sentence of §2.4 (p.4)
  const [sF1] = await strip([[4, [56, 610.5, 540, 659.4]]], T0 + 0.1, T.only - 0.02);
  rd(sF1, 'using Kendall’s', 'correlation', T.ken - 0.15, T.test - 0.05);
  rd(sF1, 'The fidelity test', 'order as 𝑓,', T.test, T.agree + 0.15);

  // F02 · Eq. (1) and the live count
  formula(scr, [1010, 150, 850, 150], String.raw`\htmlClass{t1}{P_{\hat\sigma}(S)=\{(i,j):}\,\htmlClass{t2}{|f(x_i)-f(x_j)|}\htmlClass{t3}{\,>2\hat\sigma\,\bar f_{ij}}\htmlClass{t4}{\}}`,
    T.only + 0.12, T.f3 + 0.15, { size: 38, steps: [[T.only + 0.2, 't1'], [T.diff, 't2'], [T.over, 't3'], [T.over + 0.15, 't4']],
      glow: [[T.diff, T.among, 't2', APPLE.orange], [T.noise, T.among, 't3', APPLE.yellow]] });
  gpill(scr, 'Eq. (1) · Appendix A.1', [1040, 132, 250, 36], T.only + 0.2, T.f3 + 0.15, { font: '600 18px/1 GSans', color: 'rgba(255,255,255,.8)' });
  const tauC = formula(scr, [1010, 330, 850, 420], String.raw`\htmlClass{t1}{\tau}\,\htmlClass{t5}{=}\,\dfrac{\htmlClass{t2}{n_c}\htmlClass{t6}{\,-\,}\htmlClass{t3}{n_d}}{\htmlClass{t4}{n_c+n_d}}`,
    T.among - 0.15, T.f3 + 0.15, { size: 52, top: '29%', steps: [[T.conc, 't2'], [T.disc, 't3'], [T.tau, 't1'], [T.tau, 't5'], [T.tau + 0.3, 't6'], [T.div, 't4']],
      glow: [[T.conc, T.f3 + 0.15, 't2', APPLE.green], [T.disc, T.f3 + 0.15, 't3', APPLE.red]] });
  const cnt = el('div', '', tauC.card, { position: 'absolute', left: '40px', right: '40px', top: '236px', height: '150px', display: 'grid', gridTemplateColumns: '1fr 1fr 1.2fr', gap: '18px', zIndex: 5 });
  const cell = (html, col) => { const d = el('div', '', cnt, { borderRadius: '22px', background: 'rgba(255,255,255,.06)', boxShadow: `inset 0 0 0 1.5px ${col}55` });
    el('div', '', d, { height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '10px' }).innerHTML = html; return d; };
  const glyphPar = `<svg width="54" height="30"><line x1="6" y1="8" x2="48" y2="8" stroke="#fff" stroke-width="3"/><line x1="6" y1="22" x2="48" y2="22" stroke="#fff" stroke-width="3"/></svg>`;
  const glyphX = `<svg width="54" height="30"><line x1="6" y1="6" x2="48" y2="24" stroke="#fff" stroke-width="3"/><line x1="6" y1="24" x2="48" y2="6" stroke="#fff" stroke-width="3"/><circle cx="27" cy="15" r="5" fill="${APPLE.red}"/></svg>`;
  const cNc = cell(`<div style="display:flex;align-items:center;gap:10px;font:600 22px GSans;color:${APPLE.green}">${glyphPar}same order</div><div class="ncv" style="font:800 60px/1 GNum;color:#fff">0</div>`, APPLE.green);
  const cNd = cell(`<div style="display:flex;align-items:center;gap:10px;font:600 22px GSans;color:${APPLE.red}">${glyphX}opposite</div><div class="ndv" style="font:800 60px/1 GNum;color:#fff">0</div>`, APPLE.red);
  const cTau = cell(`<div style="font:600 22px GSans;color:rgba(255,255,255,.8)">this ladder · schematic</div><div class="tv" style="font:800 64px/1 GNum;color:#fff">τ = 1.00</div>`, APPLE.indigo);
  const ncv = cNc.querySelector('.ncv'), ndv = cNd.querySelector('.ndv');
  on(t => {
    if (t < T.among - 0.2 || t > T.f3 + 0.2) return;
    const n = tPair.filter(x => t >= x).length;
    TX(ncv, String(n)); vis(cNc, p(t, T.conc - 0.1, T.conc + 0.2)); vis(cNd, p(t, T.disc - 0.05, T.disc + 0.25)); vis(cTau, p(t, T.plus, T.plus + 0.35));
    S(cNd, 'boxShadow', `inset 0 0 0 1.5px ${APPLE.red}${env(t, T.disc, T.disc + 1.0, 0.1, 0.5) > 0.3 ? 'cc' : '55'}`);
    S(ncv, 'transform', `scale(${(1 + 0.12 * env(t, tPair[n - 1] ?? -9, (tPair[n - 1] ?? -9) + 0.12, 0.02, 0.1)).toFixed(3)})`);
  });

  // F03 · validated when (App. A.1) — the ladder acts out each condition
  const RULES = [`noise ${kx('\\hat\\sigma')} measured`, '≥ 6 resolved states', `${kx('\\tau \\ge 0.5')}`, 'permutation test p &lt; 0.05'];
  const rc = gcard(scr, [1010, 150, 850, 470], T.f3 - 0.1, H0 + 0.05, { pad: '30px 38px', html:
    `<div class="t-s" style="font-size:20px;color:rgba(255,255,255,.75)">VALIDATED WHEN · Appendix A.1</div>${RULES.map((r, i) => `<div class="frow" style="display:flex;align-items:center;gap:18px;margin-top:${i ? 16 : 22}px;font:650 30px/1.2 GSans;color:#fff"><span class="ck" style="font:800 30px/1 GSans;width:30px">✓</span><span>${r}</span><span class="fx" style="margin-left:auto;font:700 26px GNum;color:${APPLE.green}"></span></div>`).join('')}
     <div class="finv" style="margin-top:28px;padding-top:22px;border-top:1.5px solid rgba(255,255,255,.18)"><div class="t-s" style="font-size:20px;color:${APPLE.red}">INVALIDATED WHEN</div>
     <div style="display:flex;align-items:center;gap:16px;margin-top:12px;font:650 28px/1.2 GSans;color:#fff">enough evidence, but ${kx('\\tau < 0.5')}<span class="fiv" style="margin-left:auto;color:${APPLE.red};font:800 28px GSans">→ ✕ invalidated</span></div></div>` });
  const rows = [...rc.body.querySelectorAll('.frow')], rcue = [T.r1, T.r2, T.r3, T.r4], finv = rc.body.querySelector('.finv'), fiv = rc.body.querySelector('.fiv');
  rows[1].querySelector('.fx').textContent = '7 ≥ 6';
  on(t => {
    if (t < T.f3 - 0.2 || t > H0 + 0.4) return;
    rows.forEach((d, i) => { const u = p(t, rcue[i], rcue[i] + 0.3); S(d, 'opacity', (0.28 + 0.72 * u).toFixed(3)); S(d.querySelector('.ck'), 'color', u > 0.5 ? APPLE.green : 'rgba(255,255,255,.3)'); });
    vis(rows[1].querySelector('.fx'), p(t, T.r2 + 0.9, T.r2 + 1.2));
    vis(finv, p(t, T.ev - 0.1, T.ev + 0.3)); S(fiv, 'opacity', (0.25 + 0.75 * p(t, T.inv, T.inv + 0.25)).toFixed(3));
    S(fiv, 'textShadow', env(t, T.inv, T.inv + 1.4, 0.1, 0.5) > 0.2 ? `0 0 18px ${APPLE.red}` : 'none');
  });
  const vb = gpill(scr, `<span style="color:${APPLE.green}">✓ validated</span>`, [P_SIDE[0] + L1.X * P_SIDE[2] - 110, 186, 220, 58], T.valW, H0 + 0.05, { font: '800 28px/1 GSans' });
  vb.style.boxShadow = `0 0 0 2px ${APPLE.green}, 0 0 34px ${APPLE.green}88, 0 14px 34px rgba(0,0,0,.4)`;

  // ================================================================== 3D seg 3 · F04–F05: the Fidelity Test box becomes the ladder
  const S3 = await Stage3D.make({ stage: ctx.stage, win: [[A3, B3e]] });
  ctx.S3.fid = S3;
  await S3.page({ base, n: 3 });
  const geom = await (await fetch(`${base}/kit/geom/p3.json`)).json();
  S3.light({ u: 404, v: 205, az: -125, el: 50 });
  const POOL = [312, 128, 540, 262];
  S3.spot(RH, 18);
  const K0 = S3.fromDom(cam.pose(A3), B3), K9 = S3.fromDom(cam.pose(B3e), B3);
  const SH = {   // page-point orbit poses, framed with a projection check (ladder ≈ x 850–1100, clear of the text strip and subtitles)
    wide: { u: 412, v: 214, h: 40, dist: 322, tilt: 64, yaw: -6, fov: 28 },
    near: { u: 414, v: 213, h: 42, dist: 292, tilt: 65, yaw: -4, fov: 28 },
    cross: { u: 418, v: 210, h: 49, dist: 236, tilt: 70, yaw: -2, fov: 28 },
    orbit: { u: 438, v: 220, h: 48, dist: 350, tilt: 62, yaw: 12, fov: 28 },
    ruler: { u: 497, v: 236, h: 16, dist: 165, tilt: 66, yaw: 10, fov: 28 },
    back: { u: 414, v: 213, h: 48, dist: 272, tilt: 66, yaw: 2, fov: 28 },
    high: { u: 398, v: 186, h: 32, dist: 380, tilt: 54, yaw: -4, fov: 28 },
  };
  // the three true evaluations: a state leaves the agent ("confirm", 0.5 s), True Evaluation runs, its true score flies to the f rail
  const tEval = [T.drill - 0.17, T.te4 - 0.5, T.once - 0.95], tLand = tEval.map(x => x + 1.1);
  const tRet = [tLand[0] + 0.4, T.retest + 0.05, tLand[2] + 0.4];  // the re-test after each of them (it reuses that true evaluation)
  const tInv = tRet[2] + 0.3;                                      // τ falls under 0.5: invalidated
  S3.shots([
    [A3, K0], [A3 + 0.15, K0], [A3 + 1.6, SH.wide], [tEval[0] + 0.2, SH.wide], [tLand[0] + 0.1, SH.near],
    [T.rh + 0.7, SH.cross], [T.so + 0.05, SH.cross], [T.so + 1.2, SH.orbit], [T.f4e + 0.2, SH.orbit],
    [T.nw + 0.9, SH.ruler], [T.once - 0.45, SH.ruler], [T.once + 0.45, SH.back], [T.agent - 0.2, SH.back],
    [T.agent + 0.95, SH.high], [X3 + 0.05, SH.high], [B3e - 0.05, K9], [B3e + 0.3, K9],
  ]);
  S3.look = { ...S3.look,
    lit: [[A3 + 0.12, 0], [A3 + 1.15, 1], [X3 + 0.1, 1], [B3e - 0.08, 0]],
    dim: [[A3 + 0.12, 1], [A3 + 1.15, 0.26], [X3 + 0.1, 0.26], [B3e - 0.08, 1]],
    bokeh: [[A3 + 0.3, 0], [A3 + 1.6, 1.2], [X3, 1.2], [X3 + 0.9, 0]],
    bloom: [[A3 + 0.4, 0], [A3 + 1.6, 0.8], [X3, 0.8], [X3 + 0.9, 0]],
    focusRange: [[A3, 1.8], [A3 + 2.0, 1.4], [X3, 1.4], [B3e, 1.8]],
    exposure: [[A3 + 0.12, 1], [A3 + 1.15, 0.93], [X3 + 0.1, 0.93], [B3e - 0.08, 1]],
    key: [[A3, 1]],
    spot: [[A3, RH], [A3 + 1.4, POOL], [X3 + 0.1, POOL], [B3e - 0.1, RH]],
  };
  // figure boxes (the figure's own words -> its vector box + icon), right half only
  const fig = name => S3.boxOf(B3.box(name, 0, RH), geom);
  const WA = fig('Worker Agent'), TE = fig('True Evaluation'), FT = fig('Fidelity Test');
  S3.lift(FT, { t0: A3 + 0.35, t1: X3 + 0.34, h: 8, tint: APPLE.indigo, glow: [[0, 0.8]], flash: [{ t: tInv, color: APPLE.red, dur: 0.9 }] });
  const te = S3.lift(TE, { t0: A3 + 0.5, t1: X3 + 0.22, h: 14, tint: APPLE.orange, glow: [[0, 0.4]],
    flash: tEval.map(x => ({ t: x + 0.5, color: '#ffd28a', dur: 0.75 })) });
  const wa = S3.lift(WA, { t0: A3 + 0.6, t1: X3 + 0.16, h: 12, tint: '#9fc2ff', glow: [[0, 0.5], [T.agent - 0.1, 0.5], [T.agent + 0.3, 1]] });
  S3.done();                                  // every lift() has sampled the page raster

  // ---- materials and small builders (pt -> world via S3.P; UNIT = 0.01 world / pt). Glow parts are OPAQUE so they show through
  //      the transmissive glass (transparent meshes are not in three.js's transmission pass); they fade by scale, not opacity.
  const U = 0.01, ENV = S3.envTex, WHITE = new THREE.Color('#ffffff');
  const hdr = (c, k) => new THREE.Color(c).multiplyScalar(k);
  const glassM = (tint, o = {}) => new THREE.MeshPhysicalMaterial({ color: '#ffffff', transmission: 1, thickness: o.th ?? 0.02, roughness: o.r ?? 0.1, ior: 1.45,
    attenuationColor: new THREE.Color(tint).lerp(WHITE, o.pale ?? 0.35), attenuationDistance: o.ad ?? 0.7, clearcoat: 1, clearcoatRoughness: 0.05,
    specularIntensity: 1, envMap: ENV, envMapIntensity: o.env ?? 1.25, emissive: new THREE.Color(tint), emissiveIntensity: o.em ?? 0 });
  const litM = (c, k = 3) => new THREE.MeshBasicMaterial({ color: hdr(c, k) });                       // opaque glow
  const glowM = (c, k = 3) => new THREE.MeshBasicMaterial({ color: hdr(c, k), transparent: true, opacity: 0, depthWrite: false });
  const part = upd => { const q = { update: upd }; S3.parts.push(q); return q; };
  const halo = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d');
    const rg = g.createRadialGradient(64, 64, 0, 64, 64, 62); rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.25, 'rgba(255,255,255,.5)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg; g.fillRect(0, 0, 128, 128); const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; return tx; })();
  const sprite = c => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color: hdr(c, 2.2), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); S3.scene.add(s); return s; };
  const rodGeo = new THREE.CylinderGeometry(1, 1, 1, 12, 1); rodGeo.rotateX(Math.PI / 2); rodGeo.translate(0, 0, 0.5);   // along +z, 0..1
  const placeRod = (m, a, b, u, r) => { m.position.copy(a); m.lookAt(b); m.scale.set(r * U, r * U, Math.max(1e-4, a.distanceTo(b) * u)); };
  const ballGeo = new THREE.SphereGeometry(1, 20, 14);

  // ---- the comparison chamber on the lifted Fidelity Test box: frosted indigo back glass, f rail | g_T rail, one rung per state
  const LAD = { uL: 400.5, uR: 429, v: 210, base: 10.4, h0: 15, h1: 77 };
  const fH = f => lerp(LAD.h0, LAD.h1, (f - 0.95) / 0.7), gH = g => lerp(LAD.h0, LAD.h1, (g - 8) / 22);
  const fP = f => S3.P(LAD.uL, LAD.v, fH(f)), gP = g => S3.P(LAD.uR, LAD.v, gH(g));
  const tRail = A3 + 0.8, tSink = X3;
  const railK = t => p(t, tRail, tRail + 0.55, ease.outQuart) * (1 - p(t, tSink, tSink + 0.4, ease.inOut));
  const RL = LAD.h1 + 4 - LAD.base;
  // back glass: blurs the busy page behind the ladder (Liquid Glass), indigo edge light = the fidelity test
  const PW_ = LAD.uR - LAD.uL + 18, pnl = new THREE.Mesh(new THREE.BoxGeometry(PW_ * U, 1, 1.0 * U).translate(0, 0.5, 0), glassM(APPLE.indigo, { r: 0.42, pale: 0.55, ad: 0.5, env: 0.9, em: 0.04 }));
  pnl.position.copy(S3.P((LAD.uL + LAD.uR) / 2, LAD.v - 4.5, LAD.base)); S3.scene.add(pnl);
  const frameM = litM('#8e8cff', 2.6), frame = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(rodGeo, frameM); S3.scene.add(m); return m; });
  part(t => {
    const k = railK(t), hh = (RL + 4) * k, x0 = (LAD.uL + LAD.uR) / 2 - PW_ / 2, x1 = x0 + PW_, vv = LAD.v - 3.9;
    pnl.visible = k > 0.004; pnl.scale.y = Math.max(1e-4, hh * U);
    const c = [S3.P(x0, vv, LAD.base), S3.P(x1, vv, LAD.base), S3.P(x1, vv, LAD.base + hh), S3.P(x0, vv, LAD.base + hh)];
    frame.forEach((m, i) => { m.visible = k > 0.01; placeRod(m, c[i], c[(i + 1) % 4], 1, 0.32); });
    return [+k.toFixed(4)];
  });
  const railGeo = new THREE.CylinderGeometry(1.7 * U, 1.7 * U, 1, 28, 1).translate(0, 0.5, 0);
  const coreGeo = new THREE.CylinderGeometry(0.42 * U, 0.42 * U, 1, 10, 1).translate(0, 0.5, 0);
  const mkRail = (u, tint, redAt) => {
    const g = new THREE.Group(); g.position.copy(S3.P(u, LAD.v, LAD.base)); S3.scene.add(g);
    const bodyM = glassM(tint, { pale: 0.3, em: 0.06 }), body = new THREE.Mesh(railGeo, bodyM), coreM = litM(tint, 2.3), core = new THREE.Mesh(coreGeo, coreM);
    body.castShadow = true; g.add(body, core);
    part(t => {
      const k = railK(t), r = redAt ? p(t, redAt, redAt + 0.5) : 0;
      body.visible = core.visible = k > 0.004; body.scale.y = core.scale.y = Math.max(1e-4, RL * k * U);
      coreM.color.copy(hdr(tint, 2.3)).lerp(hdr(APPLE.red, 2.6), r);
      bodyM.emissive.copy(new THREE.Color(tint)).lerp(new THREE.Color(APPLE.red), r); bodyM.emissiveIntensity = 0.06 + 0.12 * r;
      return [+k.toFixed(4), +r.toFixed(3)];
    });
  };
  mkRail(LAD.uL, APPLE.orange, 0);
  mkRail(LAD.uR, APPLE.teal, tInv);
  // states: s1–s7 already validated (they come up with the rails), s8–s10 one per true evaluation; old rungs never move
  const STATES = S7.map(([f, g], i) => ({ f, g, t0: tRail + 0.35 + i * 0.05, dur: 0.3 })).concat(SN.map(([f, g], k) => ({ f, g, t0: tLand[k], dur: 0.38, k })));
  const rungMs = STATES.map(s => {
    const rung = new THREE.Mesh(rodGeo, litM('#eef3ff', 1.9)), bl = new THREE.Mesh(ballGeo, litM('#ffd2a0', 2.4)), br = new THREE.Mesh(ballGeo, litM('#bff4fa', 2.4));
    S3.scene.add(rung, bl, br); return { s, rung, bl, br };
  });
  const hackRed = hdr('#ff8a7a', 2.3), rungW = hdr('#eef3ff', 1.9);
  part(t => {
    const k = railK(t), out = [];
    for (const { s, rung, bl, br } of rungMs) {
      const d = p(t, s.t0, s.t0 + s.dur, ease.out), sc = clamp(spring(t - s.t0, 2.6, 0.62), 0, 1.3) * clamp(k * 1.2);
      bl.visible = br.visible = t >= s.t0 && k > 0.3 && sc > 0.01;
      bl.position.copy(fP(s.f)); br.position.copy(gP(s.g)); bl.scale.setScalar(1.8 * U * sc); br.scale.setScalar(1.8 * U * sc);
      rung.visible = d > 0.005 && k > 0.3; placeRod(rung, fP(s.f), gP(s.g), d * Math.min(1, k), 0.5);
      const hot = s.k === 0 ? env(t, T.rh - 0.05, T.so + 0.4, 0.25, 0.5) : 0;
      rung.material.color.copy(rungW).lerp(hackRed, hot);
      out.push(+d.toFixed(3), +sc.toFixed(3), +hot.toFixed(3));
    }
    return out;
  });
  // crossing marks between finished rungs: red = opposite order (counts in n_d), grey = within noise (not counted)
  const XS = [];
  for (let i = 0; i < STATES.length; i++) for (let j = i + 1; j < STATES.length; j++) {
    const a = STATES[i], b = STATES[j];
    const ai = fH(a.f), bi = fH(b.f), da = gH(a.g) - ai, db = gH(b.g) - bi, den = da - db;
    if (Math.abs(den) < 1e-6) continue;
    const u = (bi - ai) / den; if (u <= 0.002 || u >= 0.998) continue;
    const noise = Math.abs(a.f - b.f) <= SIG * (a.f + b.f);
    const pos = S3.P(lerp(LAD.uL, LAD.uR, u), LAD.v + 0.6, ai + da * u), t1 = Math.max(a.t0 + a.dur, b.t0 + b.dur) - 0.04;
    const m = new THREE.Mesh(ballGeo, litM(noise ? '#aeb4bc' : APPLE.red, noise ? 1.5 : 3.2)), h = sprite(noise ? '#c7c7cc' : APPLE.red);
    m.position.copy(pos); h.position.copy(pos); S3.scene.add(m); XS.push({ m, h, t1, noise });
  }
  part(t => {
    const L = S3.L, k = railK(t), out = [];
    for (const x of XS) {
      const age = t - x.t1, sc = clamp(spring(age, 2.8, 0.55), 0, 1.4);
      x.m.visible = age > 0 && k > 0.98; x.m.scale.setScalar((x.noise ? 1.05 : 1.45) * U * sc);
      const fl = age > 0 ? Math.exp(-age * 3.2) : 0; x.h.visible = fl > 0.01 && k > 0.98;
      x.h.scale.setScalar((x.noise ? 7 : 12) * U * (0.6 + 0.8 * clamp(age / 0.4))); x.h.material.opacity = fl * L;
      out.push(+sc.toFixed(3), +fl.toFixed(3));
    }
    return out;
  });
  // status light on the g_T rail: validated green -> invalidated red
  const lampM = litM(APPLE.green, 3.0), lamp = new THREE.Mesh(ballGeo, lampM), lampH = sprite(APPLE.green);
  S3.scene.add(lamp);
  part(t => {
    const k = railK(t), r = p(t, tInv, tInv + 0.35), L = S3.L, fl = env(t, tInv, tInv + 1.0, 0.1, 0.6);
    const pos = S3.P(LAD.uR, LAD.v, LAD.base + RL * k + 2.5);
    lamp.position.copy(pos); lampH.position.copy(pos); lamp.visible = lampH.visible = k > 0.5;
    lamp.scale.setScalar(2.2 * U * k); lampM.color.copy(hdr(APPLE.green, 3.0)).lerp(hdr(APPLE.red, 3.4), r);
    lampH.material.color.copy(hdr(APPLE.green, 1.4)).lerp(hdr(APPLE.red, 2.0), r); lampH.scale.setScalar((7 + 6 * fl) * U); lampH.material.opacity = 0.5 * L * k;
    return [+k.toFixed(3), +r.toFixed(3), +fl.toFixed(3)];
  });
  // g_T-only candidates climbing the yardstick rail (no rung: no true score yet); greyed once no true evaluation will confirm them
  const climbT = [A3 + 1.2, A3 + 1.4, T.rh + 0.55, T.rh + 0.85, T.climb - 0.2, T.climb + 0.05, T.orch - 0.2, T.orch + 0.2];
  const tGrey = T.nomore + 0.3;
  const climbs = CLIMB.map((g, i) => { const m = new THREE.Mesh(ballGeo, litM(APPLE.teal, 2.8)); S3.scene.add(m); return { g, t0: climbT[i], m, ev: [24, 26, 28].indexOf(g) }; });
  part(t => {
    const k = railK(t), out = [];
    for (const c of climbs) {
      const gone = c.ev >= 0 && t >= tLand[c.ev];
      const u = p(t, c.t0, c.t0 + 0.45, ease.out), grey = c.ev < 0 ? p(t, tGrey, tGrey + 0.5) : 0;
      const pick = c.ev >= 0 && t >= tEval[c.ev] ? 0.75 + 0.45 * Math.abs(Math.sin((t - tEval[c.ev]) * 7)) : 1;   // picked for a true evaluation
      c.m.visible = u > 0 && !gone && k > 0.98;
      c.m.position.copy(S3.P(LAD.uR, LAD.v + 0.4, lerp(gH(c.g) - 7, gH(c.g), u)));
      c.m.scale.setScalar(1.5 * U * (0.4 + 0.6 * u) * pick);
      c.m.material.color.copy(hdr(APPLE.teal, 2.8)).lerp(hdr('#8e8e93', 1.0), grey);
      out.push(+u.toFixed(3), +grey.toFixed(3), +pick.toFixed(3), +c.m.visible);
    }
    return out;
  });
  // τ tube beside the ladder: liquid = τ of this ladder after each re-test; the paper's τ_min = 0.5 line
  const TU = { u: 447.5, v: 224, h: 56 };
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(2.9 * U, 2.9 * U, 1, 32, 1, true).translate(0, 0.5, 0), glassM('#c8c7ff', { pale: 0.5, em: 0.04 }));
  const liqM = litM(APPLE.indigo, 1.4), liq = new THREE.Mesh(new THREE.CylinderGeometry(2.2 * U, 2.2 * U, 1, 28, 1).translate(0, 0.5, 0), liqM);
  const surfM = litM(APPLE.green, 3.0), surf = new THREE.Mesh(new THREE.TorusGeometry(2.3 * U, 0.34 * U, 8, 32).rotateX(Math.PI / 2), surfM);
  const lineM = litM('#ffffff', 2.8), line5 = new THREE.Mesh(new THREE.TorusGeometry(3.5 * U, 0.28 * U, 8, 36).rotateX(Math.PI / 2), lineM);
  const tubeG = new THREE.Group(); tubeG.position.copy(S3.P(TU.u, TU.v, 0)); tubeG.add(tube, liq, surf, line5); S3.scene.add(tubeG);
  tube.castShadow = true;
  const tauAt = t => keys(t, [[tRet[0], TAL[0].tau], [tRet[0] + 0.5, TAL[1].tau], [tRet[1], TAL[1].tau], [tRet[1] + 0.5, TAL[2].tau], [tRet[2], TAL[2].tau], [tRet[2] + 0.55, TAL[3].tau]]);
  const tubeK = t => p(t, A3 + 0.9, A3 + 1.45, ease.outQuart) * (1 - p(t, X3 + 0.05, X3 + 0.45, ease.inOut));
  part(t => {
    const k = tubeK(t), tauD = tauAt(t), tau = tauD * p(t, A3 + 1.2, A3 + 1.7, ease.out), red = tauD < 0.5 ? 1 : 0;
    tube.visible = k > 0.004; tube.scale.y = Math.max(1e-4, TU.h * k * U);
    liq.visible = surf.visible = k > 0.05 && tau > 0.01; liq.scale.y = Math.max(1e-4, (TU.h - 3) * tau * k * U); surf.position.y = (TU.h - 3) * tau * k * U;
    liqM.color.copy(hdr(APPLE.indigo, 1.4)).lerp(hdr(APPLE.red, 1.2), red * 0.75); surfM.color.copy(hdr(APPLE.green, 3.0)).lerp(hdr(APPLE.red, 3.3), red);
    line5.visible = k > 0.6; line5.position.y = (TU.h - 3) * 0.5 * U; lineM.color.copy(hdr('#ffffff', 2.4 + 1.6 * env(t, tRet[2] + 0.2, tRet[2] + 1.2, 0.1, 0.5)));
    return [+k.toFixed(3), +tau.toFixed(4)];
  });
  // re-test: a fidelity-test scan ring sweeps the chamber top -> bottom (and, after the second true evaluation, every other yardstick)
  const scanGeo = new THREE.TorusGeometry(1, 0.03, 8, 64).rotateX(Math.PI / 2), discGeo = new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2);
  const mkScan = (u, v, r, hTop, hBot, t0, dur) => {
    const ringM = glowM('#8e8cff', 3.4), ring = new THREE.Mesh(scanGeo, ringM);
    const discM = new THREE.MeshBasicMaterial({ color: hdr('#7d7aff', 0.8), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), disc = new THREE.Mesh(discGeo, discM);
    ring.scale.setScalar(r * U); disc.scale.setScalar(r * U); S3.scene.add(ring, disc);
    part(t => {
      const u_ = p(t, t0, t0 + dur, ease.inOut), e = env(t, t0, t0 + dur, 0.08, 0.15);
      ring.visible = disc.visible = e > 0.003;
      const pos = S3.P(u, v, lerp(hTop, hBot, u_)); ring.position.copy(pos); disc.position.copy(pos);
      ringM.opacity = e * S3.L; discM.opacity = 0.14 * e * S3.L;
      return [+u_.toFixed(3), +e.toFixed(3)];
    });
  };
  tRet.forEach((t0, i) => { mkScan((LAD.uL + LAD.uR) / 2, LAD.v, 20, LAD.h1 + 9, LAD.base, t0, i === 1 ? 0.6 : 0.5); mkScan(TU.u, TU.v, 5.5, TU.h + 5, 0, t0 + 0.08, 0.45); });
  // every other yardstick (schematic: other targets' yardsticks — two validated, one untested), re-tested in the same sweep
  const RU = [{ u: 472, v: 237, h: 24, c: APPLE.green }, { u: 490, v: 233, h: 31, c: APPLE.green }, { u: 508, v: 238, h: 21, c: '#aeb4bc' }];
  const tRu = T.so + 0.35;
  const smallGeo = new THREE.CylinderGeometry(1.25 * U, 1.25 * U, 1, 20, 1).translate(0, 0.5, 0);
  RU.forEach((r, i) => {
    const body = new THREE.Mesh(smallGeo, glassM(APPLE.teal, { pale: 0.3, em: 0.06 })), core = new THREE.Mesh(coreGeo, litM(APPLE.teal, 2.1));
    const lM = litM(r.c, 2.8), l = new THREE.Mesh(ballGeo, lM), lh = sprite(r.c);
    const g = new THREE.Group(); g.position.copy(S3.P(r.u, r.v, 0)); g.add(body, core, l); S3.scene.add(g); body.castShadow = true;
    const ts = T.each + 0.05 + i * 0.16;
    mkScan(r.u, r.v, 6, r.h + 6, 0, ts, 0.42);
    part(t => {
      const k = p(t, tRu + i * 0.12, tRu + i * 0.12 + 0.5, ease.outQuart) * (1 - p(t, X3, X3 + 0.4, ease.inOut)), L = S3.L;
      body.visible = core.visible = l.visible = lh.visible = k > 0.004;
      body.scale.y = core.scale.y = Math.max(1e-4, r.h * k * U);
      l.position.y = (r.h * k + 2.2) * U; l.scale.setScalar(1.9 * U * k); lh.position.copy(g.position).add(l.position);
      const fl = env(t, ts + 0.15, ts + 0.75, 0.08, 0.35);
      lh.material.opacity = (0.3 + 0.7 * fl) * L * k; lh.scale.setScalar((5 + 8 * fl) * U);
      return [+k.toFixed(3), +fl.toFixed(3)];
    });
  });
  // the untested yardstick: candidates still climb it; 3 of the ≥ 6 resolved states it needs before it can be judged (schematic)
  const UT = RU[2];
  const cellsM = [...Array(6)].map((_, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(2.8 * U, 1.0 * U, 2.8 * U), litM(i < 3 ? APPLE.teal : '#5a5f66', i < 3 ? 2.0 : 0.6));
    m.position.copy(S3.P(UT.u - 9.25 + i * 3.7, UT.v + 5.5, 0.6)); S3.scene.add(m); return m; });
  const utB = [0, 1, 2, 3].map(i => { const m = new THREE.Mesh(ballGeo, litM(APPLE.teal, 2.8)); S3.scene.add(m); return { m, t0: T.untested + 0.1 + i * 0.42 }; });
  part(t => {
    const e = env(t, T.untested - 0.1, T.once + 0.35, 0.3, 0.3), out = [+e.toFixed(3)];
    cellsM.forEach((m, i) => { const on3 = i < 3 ? p(t, T.untested + 0.2 + i * 0.15, T.untested + 0.45 + i * 0.15) : 1; m.visible = e > 0.01 && on3 > 0.01; m.scale.setScalar(Math.max(1e-3, e * on3)); out.push(+on3.toFixed(3)); });
    for (const b of utB) { const u = p(t, b.t0, b.t0 + 0.5, ease.out), top = UT.h + 4 + (b.t0 - utB[0].t0) * 6;
      b.m.visible = u > 0 && e > 0.01; b.m.position.copy(S3.P(UT.u, UT.v + 0.5, lerp(3, top, u))); b.m.scale.setScalar(1.4 * U * e); out.push(+u.toFixed(3)); }
    return out;
  });
  // the true evaluations: a state goes Worker Agent -> True Evaluation (Figure 2 "confirm"), its true score -> the f rail ("true score")
  const UP = A3 + 2.5;
  const [wu, wv] = [(WA.rect[0] + WA.rect[2]) / 2, (WA.rect[1] + WA.rect[3]) / 2], [tu, tv] = [(TE.rect[0] + TE.rect[2]) / 2, (TE.rect[1] + TE.rect[3]) / 2];
  const aConf = S3.arc(wa.rim(UP, tu - 4, TE.rect[1], 0.8), te.rim(UP, wu - 4, WA.rect[3], 0.8), { t0: A3 + 1.5, dur: 0.5, color: APPLE.orange, bump: 14, side: [-6, 0, 0],
    glow: [[0, 0.75], [T.nomore + 0.1, 0.75], [T.nomore + 0.5, 0.15], [X3, 0.15], [X3 + 0.15, 0]] });
  tEval.forEach((t0, k) => {
    S3.token({ shape: 'capsule', legs: [{ curve: aConf.curve, a: t0, b: t0 + 0.5 }], color: '#ffe2b0', size: 8, until: t0 + 0.62, gain: 3 });
    const arc = S3.arc(te.rim(UP, LAD.uL, tv, 0.8), fP(SN[k][0]), { t0: tLand[k] - 0.62, dur: 0.3, color: APPLE.orange, bump: 16 + 6 * k, glow: [[0, 1], [tLand[k] + 0.2, 1], [tLand[k] + 0.7, 0]] });
    S3.token({ shape: 'orb', legs: [{ curve: arc.curve, a: tLand[k] - 0.45, b: tLand[k] }], color: APPLE.orange, size: 5, until: tLand[k] + 0.08, gain: 5 });
  });
  // the orchestrator (purple ring; App. A: it runs the test) stops spending true evaluations on states climbed under this yardstick
  const orbM = glassM(APPLE.purple, { pale: 0.25, env: 1.4, em: 0.1 }), orb = new THREE.Mesh(new THREE.TorusGeometry(8 * U, 1.7 * U, 16, 56), orbM);
  const orbC = new THREE.Mesh(new THREE.TorusGeometry(8 * U, 0.42 * U, 8, 56), litM(APPLE.purple, 2.8));
  const orbG = new THREE.Group(); orbG.add(orb, orbC); S3.scene.add(orbG); orb.castShadow = true;
  const gate = new THREE.Mesh(new THREE.BoxGeometry(26 * U, 20 * U, 1.3 * U), glassM(APPLE.purple, { pale: 0.2, r: 0.18, em: 0.08 }));
  const gateE = [0, 1, 2, 3].map(() => new THREE.Mesh(rodGeo, litM(APPLE.purple, 3.0)));
  const gateG = new THREE.Group(); gateG.add(gate, ...gateE); S3.scene.add(gateG); gate.castShadow = true;
  { const c = [[-13, -10], [13, -10], [13, 10], [-13, 10]].map(([x, y]) => new THREE.Vector3(x * U, y * U, 0.7 * U)); gateE.forEach((m, i) => placeRod(m, c[i], c[(i + 1) % 4], 1, 0.38)); }
  const gateAt = [345.5, 194.5, 27];   // across the "confirm" arc, where states climbed on this yardstick would go to True Evaluation
  part(t => {
    const e = env(t, T.orch - 0.15, X3 + 0.35, 0.4, 0.35), u = p(t, T.orch - 0.15, T.orch + 0.55, ease.out);
    orbG.visible = e > 0.003;
    orbG.position.copy(S3.P(lerp(318, gateAt[0] + 2, u), lerp(150, gateAt[1] - 4, u), lerp(120, 62, u)));
    orbG.rotation.set(Math.PI / 2 - 0.85, 0, t * 0.7); orbG.scale.setScalar(Math.max(1e-3, e));
    const gd = p(t, T.nomore, T.nomore + 0.42, ease.out), gk = env(t, T.nomore - 0.01, X3 + 0.3, 0.01, 0.3);
    gateG.visible = gk > 0.003 && gd > 0;
    gateG.position.copy(S3.P(gateAt[0], gateAt[1], lerp(58, gateAt[2], gd) + 2 * Math.max(0, spring(t - T.nomore - 0.42, 2.4, 0.5) - 1)));
    gateG.scale.setScalar(Math.max(1e-3, gk));
    return [+e.toFixed(3), +u.toFixed(3), +gd.toFixed(3), +gk.toFixed(3), orbG.visible ? +((t * 0.7) % (2 * Math.PI)).toFixed(3) : 0];
  });
  // after the invalidation the agent either rebuilds the yardstick or moves to a new target — two dashed paths, neither chosen
  const dashM = c => new THREE.ShaderMaterial({ uniforms: { uC: { value: hdr(c, 2.6) }, uK: { value: 0 }, uO: { value: 0 }, uN: { value: 16 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 uC; uniform float uK, uO, uN; varying vec2 vUv; void main(){ if (vUv.x > uK || fract(vUv.x * uN) > 0.56) discard; gl_FragColor = vec4(uC, uO); }',
    transparent: true, depthWrite: false });
  const dashed = (curve, c, t0, n = 16, r = 0.5) => {
    const m = dashM(c); m.uniforms.uN.value = n;
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 96, r * U, 6, false), m); S3.scene.add(mesh);
    part(t => { const k = p(t, t0, t0 + 0.5, ease.inOut), e = 1 - p(t, X3, X3 + 0.25); mesh.visible = k > 0 && e > 0; m.uniforms.uK.value = k; m.uniforms.uO.value = e * S3.L; return [+k.toFixed(3), +e.toFixed(3)]; });
  };
  const GH = { u: 437.5, v: LAD.v };   // ghost rail: a rebuilt g_T beside the invalidated one
  const tRb = T.rebuild - 0.05, tNt = T.move - 0.02;
  dashed(new THREE.QuadraticBezierCurve3(wa.rim(UP, GH.u, GH.v, 0.8), S3.P((wu + GH.u) / 2, 170, 72), S3.P(GH.u, GH.v, LAD.h1 + 4)), APPLE.teal, tRb);
  dashed(new THREE.LineCurve3(S3.P(GH.u, GH.v, LAD.base), S3.P(GH.u, GH.v, LAD.h1)), APPLE.teal, tRb + 0.35, 14, 0.9);
  const NT = [391, 126];   // Figure 2's "target" (a new region of code)
  dashed(new THREE.QuadraticBezierCurve3(wa.rim(UP, NT[0], NT[1], 0.8), S3.P((wu + NT[0]) / 2 - 6, (wv + NT[1]) / 2 - 8, 46), S3.P(NT[0], NT[1], 3)), '#9fc2ff', tNt);
  // Figure 2's own words light up on the floor when they are acted out (boxes from kit/words/p3.json)
  S3.mark([[384.39, 136.44, 400.76, 143.03]], { t0: tNt + 0.35, t1: tNt + 0.6, until: X3, opacity: 0.32 });                                     // target
  S3.mark([[422.78, 192.66, 447.43, 198.34], [421.22, 200.16, 448.98, 205.85]], { t0: tInv, t1: tInv + 0.4, until: T.nomore + 1.2, opacity: 0.3 });   // validated/ invalidated
  S3.mark([[374.19, 213.98, 384.69, 220.11], [372.32, 222.09, 386.56, 228.22]], { t0: tLand[0] - 0.62, t1: tLand[0] - 0.3, until: tLand[0] + 1.0, opacity: 0.3 }); // true score
  S3.mark([[323.8, 193.21, 343.59, 198.89]], { t0: tEval[0] - 0.05, t1: tEval[0] + 0.2, until: tEval[0] + 1.0, opacity: 0.3 });                // confirm
  const FOC = [[T.nw + 0.3, [414, 212, 42]], [T.nw + 0.9, [UT.u, UT.v, 14]], [T.once - 0.4, [UT.u, UT.v, 14]], [T.once + 0.4, [414, 212, 42]],
    [T.agent + 0.2, [414, 212, 42]], [T.agent + 0.9, [400, 192, 30]]];
  S3.focusAt = t => { const [u, v, h] = keys(t, FOC); return S3.P(u, v, h); };
  on(t => { if (S3.active) S(S3.canvas, 'opacity', t >= B3e - 0.35 ? 0.996 : 1); });   // the page behind is rasterised at its real scale before the switch
  S3.warm = [A3 + 1.8, tLand[0] + 0.3, T.rh + 0.5, T.retest + 0.3, T.untested + 0.6, tInv + 0.2, T.nomore + 0.5, T.move + 0.5];

  // ---- screen layer during the 3D: the paper's text, labels that follow the pieces, the schematic note
  REFS.push([A3 + 0.9, 'p.3 · Figure 2 · p.4–5 · §2.4'], [T.once - 0.1, 'p.18 · App. A.1 · p.5 · §2.4']);
  const sch = glassPanel(scr, [1380, 96, 500, 40], { r: 20, tone: 'dark', edge: 8, bezel: 14, blur: 12 });
  el('div', 'schem', sch, { position: 'absolute', inset: '0', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'rgba(255,255,255,.88)' })
    .innerHTML = '<b>schematic</b>&nbsp;· redrawn from Figure 2 + Eq. (1) · illustrative scores';
  on(t => vis(sch, env(t, A3 + 1.1, X3 + 0.6, 0.4, 0.3)));
  const [s4a] = await strip([[4, [56, 706.6, 540, 733.7]]], A3 + 0.9, T.so + 0.05);
  rd(s4a, 'Since the search', 'and 𝑓,', A3 + 1.0, T.gap + 0.25);
  rd(s4a, 'a form of reward hacking', 'reward hacking', T.rh - 0.25, T.rh + 0.55);
  const [s4b, s5b] = await strip([[4, [56, 747.3, 540, 761.0]], [5, [56, 86.3, 540, 113.7]]], T.so - 0.02, T.once - 0.12);
  rd(s4b, 'For this reason,', 'every true', T.so + 0.05, T.retest + 0.4);
  rd(s5b, 'evaluation.', 'evaluation.', T.retest + 0.4, T.each + 0.6);
  rd(s5b, 'A new yardstick', 'climbing it.', T.nw, T.climb + 0.35);
  const [s18] = await strip([[18, [56, 499.6, 540, 540.4]]], T.once - 0.1, X3 + 0.3);
  rd(s18, 'After an invalidation,', 'that yardstick,', T.once + 0.05, T.spend + 0.5);
  rd(s18, 'and the agent either', 'new target.', T.agent - 0.05, T.move + 0.55);
  // labels (≤ 2 on screen; the paper's words)
  const railTop = u => t => S3.P(u, LAD.v, LAD.base + RL * railK(t) + 6);
  S3.tag(scr, () => S3.P(LAD.uL - 17, LAD.v, LAD.h1 - 6), '<i style="font-family:GSerif">f</i>&nbsp;· true score', A3 + 1.25, tLand[0] + 0.1, { w: 190, tint: APPLE.orange });
  S3.tag(scr, () => S3.P(LAD.uR + 17, LAD.v, LAD.h1 - 6), '<i style="font-family:GSerif">g<sub>T</sub></i>&nbsp;· yardstick', A3 + 1.35, tLand[0] + 0.1, { w: 200, tint: APPLE.teal });
  const tauLab = t => S3.P(TU.u + 9, TU.v, (TU.h - 3) * 0.5 + 6);
  S3.tag(scr, tauLab, '<i style="font-family:GSerif">τ</i><sub>min</sub>&nbsp;= 0.5', tLand[0] + 0.3, T.untested - 0.3, { w: 150, tint: '#ffffff' });
  S3.tag(scr, tauLab, '<i style="font-family:GSerif">τ</i><sub>min</sub>&nbsp;= 0.5', T.once + 0.3, T.nomore + 0.1, { w: 150, tint: '#ffffff' });
  const xMid = S3.P(419, LAD.v, 58);
  S3.tag(scr, () => xMid, 'reward hacking', T.rh - 0.1, T.so + 0.3, { w: 210, tint: APPLE.red, dy: 26 });
  S3.tag(scr, () => S3.P(UT.u, UT.v, UT.h + 14), 'untested · can still be climbed', T.untested + 0.1, T.once - 0.35, { w: 330, tint: '#c7c7cc' });
  S3.tag(scr, () => S3.P(LAD.uR + 15, LAD.v, LAD.h1 - 2), '✕ invalidated', tInv + 0.05, T.nomore + 0.75, { w: 190, tint: APPLE.red });
  S3.tag(scr, () => S3.P(gateAt[0], gateAt[1], gateAt[2] + 12), 'no more true evaluations', T.nomore + 0.4, T.agent - 0.1, { w: 300, tint: APPLE.purple });
  S3.tag(scr, () => S3.P(GH.u + 4, GH.v, LAD.h1 + 8), 'rebuild <i style="font-family:GSerif">g<sub>T</sub></i>', tRb + 0.35, X3 - 0.05, { w: 170, tint: APPLE.teal });
  S3.tag(scr, () => S3.P(NT[0], NT[1], 8), 'new target', tNt + 0.3, X3 - 0.05, { w: 160, tint: '#9fc2ff' });

  // ================================================================== 2D · F06: the vLLM load-sweep yardstick, then Figure 2's own path
  REFS.push([B3e - 0.2, 'p.5 · §2.4 · App. D.1'], [T.gain - 0.05, 'p.2 · §1 · p.3 · Figure 2']);
  const t6a = B3e + 0.08, t6b = T.gain + 0.5;          // the case card (starts after the 3D -> DOM seam); then the page itself
  dimWin.push([t6a + 0.05, t6b + 0.05]);
  cam.move(t6a, T.gain - 0.1, { ...PF, z: PF.z * 1.035 }, ease.sine);                 // slow push behind the card
  const PE = { ...F(B3, [312, 124, 528, 252], FULL), rx: 0, ry: 0, rz: 0 };          // then the slow loop -> Optimized Code
  cam.move(T.gain - 0.05, T.gain + 0.75, PE, ease.inOut);
  const c6 = gcard(scr, [400, 214, 1120, 620], t6a + 0.1, t6b, { pad: '0', r: 40 });
  el('div', '', c6.body, { position: 'absolute', left: '40px', top: '26px', font: '600 22px/1 GSans', color: 'rgba(255,255,255,.78)', letterSpacing: '.02em' })
    .innerHTML = 'vLLM CASE · LOAD-SWEEP YARDSTICK · <span style="color:#ffd60a">schematic</span>';
  const L6 = ladder2d({ X: 160, H: 200, fr: [0.95, 1.45], gr: [8, 27], n: 7, gauge: true,
    labs: ['<tspan style="font:italic 600 30px GSerif">f</tspan><tspan> · true evaluation</tspan>', '<tspan style="font:italic 600 30px GSerif">g</tspan><tspan dy="7" style="font:italic 600 20px GSerif">T</tspan><tspan dy="-7" class="g6"> · short load sweep</tspan>'] });
  const g6 = L6.root.querySelector('.g6');
  const P6 = [760, 540, 1];
  const VA = V0.concat(VN);
  const tNewV = [T.load + 0.05, T.load + 0.3, T.load + 0.55], tRbV = T.reb + 0.02;
  const loadTag = L6.mk('text', { x: -L6.X, y: -L6.H - 78, 'text-anchor': 'middle', fill: APPLE.orange, style: 'font:700 22px GSans' }, L6.front);
  loadTag.textContent = 'higher load ↑';
  // steps: the paper's sequence, lit as it is said
  const STEPS = [['✓ validated', APPLE.green, T.pass1], ['higher load reversed its ranking · ✕ invalidated', APPLE.red, T.void], ['↻ rebuilt · two arrival rates', APPLE.yellow, T.reb], ['✓ validated again', APPLE.green, T.pass2]];
  const stepBox = el('div', '', c6.body, { position: 'absolute', left: '826px', top: '140px', width: '270px', display: 'flex', flexDirection: 'column', gap: '22px' });
  const stepEls = STEPS.map(([s, c]) => { const d = el('div', '', stepBox, { font: '700 26px/1.25 GSans', color: '#fff', paddingLeft: '16px', borderLeft: `4px solid ${c}` }); d.textContent = s; return d; });
  on(t => {
    if (t < t6a - 0.1 || t > t6b + 0.2) { vis(L6.svg, 0); return; }
    const o = env(t, t6a + 0.2, t6b, 0.35, 0.3);
    const reb = p(t, tRbV, tRbV + 0.55, ease.inOut);
    const rungs = VA.map(([f, g], i) => {
      const t0 = i < 4 ? T.sweep + 0.35 + i * 0.12 : tNewV[i - 4], gg = lerp(g, VR[i], reb);
      return { f, g: gg, bl: clamp(spring(t - t0, 2.4, 0.6), 0, 1.3), br: clamp(spring(t - t0, 2.4, 0.6), 0, 1.3), d: p(t, t0 + 0.1, t0 + 0.45, ease.out), t1: t0 + 0.45,
        col: i >= 4 && reb < 0.5 ? '#ffd0c8' : '#fff' };
    });
    const tauNow = keys(t, [[T.sweep + 0.8, 0], [T.pass1, TV[0].tau], [T.rev, TV[0].tau], [T.rev + 0.45, TV[1].tau], [T.pass2 - 0.2, TV[1].tau], [T.pass2 + 0.3, TV[2].tau]]);
    const st6 = t >= T.pass2 ? 2 : t >= T.void ? 1 : t >= T.pass1 ? 0 : -1;
    L6.frame(t, { pose: [P6[0], P6[1], P6[2] * lerp(0.94, 1, p(t, t6a + 0.1, t6a + 0.7, ease.out))], o, rail: p(t, t6a + 0.3, t6a + 0.9, ease.outQuart), lab: p(t, t6a + 0.5, t6a + 0.9), rungs,
      cross: reb < 0.35 || reb > 0.999, crossOp: reb < 0.35 ? 1 - p(t, tRbV, tRbV + 0.3) : p(t, tRbV + 0.55, tRbV + 0.85),
      light: [st6 === 1 ? APPLE.red : st6 >= 0 ? APPLE.green : '#8e8e93', 1],
      gauge: { o: p(t, T.sweep + 0.6, T.sweep + 1.0), tau: tauNow, zg: st6 === 0 || st6 === 2 ? 1 : 0, zr: st6 === 1 ? 1 : 0, line: 1, rim: tauNow < 0.5 ? APPLE.red : APPLE.green } });
    vis(loadTag, env(t, T.load - 0.05, tRbV, 0.25, 0.3));
    TX(g6, reb > 0.5 ? ' · two arrival rates' : ' · short load sweep');
    stepEls.forEach((d, i) => { const u = p(t, STEPS[i][2] - 0.05, STEPS[i][2] + 0.3, ease.outQuart); S(d, 'opacity', (0.22 + 0.78 * u).toFixed(3)); S(d, 'transform', `translateX(${lerp(-14, 0, u).toFixed(1)}px)`); });
  });
  const [s5c] = await strip([[5, [56, 127.0, 540, 154.4]]], t6a + 0.05, t6b);
  rd(s5c, 'In the vLLM case,', 'load sweep', T.vllm, T.sweep + 0.9);
  rd(s5c, 'was validated,', 'was validated,', T.pass1 - 0.1, T.pass1 + 0.4);
  rd(s5c, 'later invalidated', 'its ranking,', T.load - 0.05, T.void + 0.3);
  rd(s5c, 'and validated again', 'once rebuilt.', T.reb - 0.05, T.pass2 + 0.4);
  // the final clause on Figure 2 itself: a gain goes Worker Agent -> confirm -> True Evaluation -> confirmed gains -> Optimized Code
  const PTH = [[345, 184.5], [345, 203], [347, 212], [451, 186], [496, 168]];
  const tok = gpill(scr, `<span style="color:#7dffa0">gain</span>`, [0, 0, 112, 46], T.gain + 0.5, T.f6e + 0.15, { font: '800 24px/1 GSans' });
  tok.style.background = 'rgba(12,14,20,.86)'; tok.style.boxShadow = `0 0 0 2.5px ${APPLE.green}, 0 0 30px ${APPLE.green}aa, 0 10px 24px rgba(0,0,0,.35)`;
  const pathAt = t => {
    const kf = [[T.gain + 0.55, 0], [T.te6 - 0.15, 2], [T.conf, 2], [T.conf + 0.34, 4]];
    const s = keys(t, kf, ease.inOut), i = Math.min(3, Math.floor(s)), f = s - i;
    return [lerp(PTH[i][0], PTH[i + 1][0], f), lerp(PTH[i][1], PTH[i + 1][1], f)];
  };
  on(t => { if (t < T.gain + 0.4 || t > T.f6e + 0.3) return; const [u, v] = pathAt(t), [x, y] = toScr(u, v, cam.pose(t));
    S(tok, 'left', (x - 56).toFixed(1) + 'px'); S(tok, 'top', (y - 23).toFixed(1) + 'px'); });
  const mk3 = (box, t0, dur) => marker(B3, [box], t0, t0 + dur, { color: BLUE_HL, until: T.f6e + 0.6, ease: ease.linear, skew: false, radius: 2.5 });
  mk3([323.8, 193.21, 343.59, 198.89], T.gain + 0.55, 0.3);                                                       // confirm
  [[339.99, 221.5, 353.89, 228.31], [330.69, 230.51, 363.18, 237.32]].forEach((b, i) => mk3(b, T.te6 - 0.15 + i * 0.15, 0.2)); // True Evaluation
  [[451.92, 177.44, 481.73, 184.03], [459.17, 186.15, 474.48, 192.74]].forEach((b, i) => mk3(b, T.conf + 0.05 + i * 0.1, 0.12)); // confirmed gains
  [[484.53, 187.76, 518.28, 194.46], [493.08, 196.77, 509.76, 203.47]].forEach((b, i) => mk3(b, T.conf + 0.22 + i * 0.1, 0.12)); // Optimized Code
  const pc = pin(B3, TE.box, `<span style="color:#7dffa0">✓ confirmed</span>`, T.conf - 0.05, T.f6e + 0.4, { w: 180, h: 48, side: 'left', ring: APPLE.green, font: '750 23px/1 GSans' });
  pc.style.background = 'rgba(12,14,20,.86)';

  // ------------------------------------------------------------------ sound
  sfx(SEC.fid + 0.05, 'whoosh_soft', { db_offset: -6 });
  sfx(T0 + 0.1, 'glass_tick'); sfx(T.ys + 0.1, 'ui_tick', { db_offset: -4 }); sfx(T.same + 0.2, 'ui_tick', { variant: 2, db_offset: -4 });
  sfx(T.only, 'whoosh_soft', { db_offset: -8 }); sfx(T.noise, 'glass_tick', { variant: 2, db_offset: -3 }); sfx(T.conc + 0.1, 'reveal_shimmer', { db_offset: -8 });
  sfx(T.plus + 0.05, 'ui_pop_soft', { db_offset: -3 });
  [T.r1, T.r2, T.r3, T.r4].forEach((x, i) => sfx(x, 'glass_tick', { variant: (i % 4) + 1, db_offset: -3 }));
  sfx(T.valW, 'success_soft', { db_offset: -2 }); sfx(T.inv, 'error_buzz_soft', { db_offset: -7 });
  sfx(H0 + 0.1, 'paper_slide', { db_offset: -4 }); sfx(A3 + 0.4, 'glass_tick', { db_offset: -3 }); sfx(A3 + 0.8, 'glass_tick', { variant: 2, db_offset: -3 });
  tEval.forEach((x, k) => { sfx(x, 'ui_tick', { db_offset: -4 }); sfx(tLand[k], 'glass_tick', { variant: 3, db_offset: -3 }); });
  sfx(tLand[0] + 0.4, 'error_buzz_soft', { db_offset: -8 }); tRet.forEach(x => sfx(x, 'whoosh_soft', { db_offset: -10 }));
  sfx(T.untested + 0.2, 'ui_tick', { variant: 2, db_offset: -5 }); sfx(tInv, 'error_buzz_soft', { db_offset: -4 });
  sfx(T.nomore, 'glass_tick', { variant: 4, db_offset: -2 }); sfx(tRb, 'ui_tick', { db_offset: -5 }); sfx(tNt, 'ui_tick', { variant: 2, db_offset: -5 });
  sfx(X3 + 0.15, 'glass_tick', { db_offset: -4 }); sfx(X3 + 0.5, 'glass_tick', { variant: 2, db_offset: -4 }); sfx(B3e - 0.4, 'paper_slide', { db_offset: -5 });
  sfx(T.pass1, 'success_soft', { db_offset: -4 }); sfx(T.rev, 'error_buzz_soft', { db_offset: -7 }); sfx(T.reb, 'glass_tick', { db_offset: -3 });
  sfx(T.pass2, 'success_soft', { variant: 2, db_offset: -3 }); sfx(T.conf, 'success_soft', { db_offset: -4 }); sfx(T.conf + 0.4, 'reveal_shimmer', { db_offset: -7 });
}
