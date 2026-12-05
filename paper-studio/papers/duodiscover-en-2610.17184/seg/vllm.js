// METHOD · §2.3 vLLM run (L07, 2D) — DuoDiscover EN section module.
// Starts when seg/fleet.js has handed the 3D stage back to the page (ctx.fleet.Bx). One full-width swim-lane timeline acted
// out on the narration: a playhead runs "over the course of the vLLM run"; the orchestrator terminates one agent, briefs the
// other three to leave throughput and explore, later spawns a fourth on a new target with a transferred solution.
// Faithfulness: only what §2.3 says (p.4); the order is the paper's, spacing along the run is schematic (no times, no
// numbers beyond the sentence's own "one / three / fourth"); which lane hands over the solution is schematic.
import { S, T, vis, el, on, p, env, ease, clamp, lerp, keys, spring, sfx } from '../../../engine/core.js';
import { gcard, APPLE } from '../../../engine/glassui.js';

export default async function section(ctx) {
  const { scr, at, st, SEC, REFS, dimWin } = ctx;
  const FL = ctx.fleet;
  const a = FL.Bx + 0.02, b = SEC.fid + 0.25;
  dimWin.push([FL.Bx, SEC.fid + 0.1]);                               // 2D only: after the 3D window has closed
  REFS.push([st('L07') - 0.2, 'p.4 · §2.3 · vLLM run']);             // the strip switches back to p.4 here
  const t = {
    term: at('L07', 'terminated'), three: at('L07', 'three others'), leave: at('L07', 'away from throughput'), expl: at('L07', 'to explore'),
    later: at('L07', 'and later'), spawn: at('L07', 'spawned a fourth'), newt: at('L07', 'fresh target'), tr: at('L07', 'using transfer'), sol: at('L07', 'existing gains'),
  };
  // the sentence itself, on the reading strip (seg/fleet.js owns it)
  FL.rd('For example, over the course of the vLLM run,', a - 0.9, at('L07', 'vLLM run') + 0.35);
  FL.rd('the orchestrator terminated one agent,', t.term - 0.1, at('L07', 'one agent') + 0.25);
  FL.rd('briefed the other three to leave throughput and explore,', t.three - 0.1, t.expl + 0.3);
  FL.rd('and later spawned a fourth on a new target with a transferred solution.', t.later, t.sol + 0.4);

  // ------------------------------------------------------------------ card + layout (card-local px)
  const CW = 1800, CH = 690;
  const c = gcard(scr, [60, 252, CW, CH], a, b, { pad: '0', r: 34 });
  const B0 = c.body;
  const X0 = 300, XE = 1740;                                          // timeline x range
  const YO = 118, LY = [206, 296, 386, 476, 566], BH = 42, YA = 636;  // orchestrator row, lanes, bar height, axis
  const x1 = 640, x2 = 930, x3 = 1370;                                // terminate, brief, spawn (order as in §2.3; spacing schematic)
  const ph = [[a, 470], [t.term, x1], [t.three, x2], [t.expl + 0.25, x2 + 110], [t.later, x2 + 150], [t.spawn, x3], [t.sol + 0.4, x3 + 210], [b, x3 + 250]];
  const X = tt => keys(tt, ph, ease.linear);
  const box = (parent, x, y, w, h, st_ = {}) => el('div', '', parent, { position: 'absolute', left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px', ...st_ });
  const pill = (parent, html, x, y, w, h, st_ = {}, inner = {}) => {   // vis() resets display, so centring lives one level down
    const d = box(parent, x, y, w, h, st_);
    el('div', '', d, { position: 'absolute', inset: '0', display: 'flex', alignItems: 'center', justifyContent: 'center', whiteSpace: 'nowrap', ...inner }).innerHTML = html;
    return d;
  };
  const txt = (parent, html, x, y, st_ = {}) => { const d = el('div', '', parent, { position: 'absolute', left: x + 'px', top: y + 'px', whiteSpace: 'nowrap', font: '650 24px/1 GSans', color: '#fff', ...st_ }); d.innerHTML = html; return d; };

  // header
  txt(B0, 'vLLM run', 44, 30, { font: '750 36px/1 GSans' });
  txt(B0, 'the orchestrator’s actions · §2.3', 232, 40, { font: '600 22px/1 GSans', color: 'rgba(255,255,255,.62)' });
  txt(B0, '<span style="color:#ffd60a">schematic</span> · order as in the paper · spacing not to scale', CW - 44, 42,
    { font: '600 19px/1 GSans', color: 'rgba(255,255,255,.78)', transform: 'translateX(-100%)' });
  // orchestrator row
  const dot = col => `<i style="display:inline-block;width:14px;height:14px;border-radius:7px;background:${col};box-shadow:0 0 12px ${col};margin-right:12px;vertical-align:1px"></i>`;
  txt(B0, dot(APPLE.purple) + 'Orchestrator', 44, YO - 12, { color: '#e3c6ff', font: '700 24px/1 GSans' });
  box(B0, X0, YO - 1, XE - X0, 2, { background: `repeating-linear-gradient(90deg, ${APPLE.purple}88 0 10px, transparent 10px 18px)` });
  // axis
  box(B0, X0, YA, XE - X0, 2, { background: 'rgba(255,255,255,.45)' });
  box(B0, XE - 2, YA - 7, 16, 16, { borderTop: '2px solid rgba(255,255,255,.6)', borderRight: '2px solid rgba(255,255,255,.6)', transform: 'rotate(45deg)', transformOrigin: '50% 50%' });
  txt(B0, 'over the course of the vLLM run', XE - 6, YA + 16, { font: '600 22px/1 GSans', color: 'rgba(255,255,255,.72)', transform: 'translateX(-100%)' });

  // lanes: labels + bars (a bar grows with the playhead; text inside is clipped by the bar)
  const lab = LY.map((y, i) => txt(B0, i < 4 ? dot('#c7ccd6') + 'agent' : dot(APPLE.green) + 'new agent', 44, y - 12, { font: '650 24px/1 GSans', color: i < 4 ? '#fff' : '#bff5cc' }));
  const bar = (y, col, label, tcol = '#06121a') => {
    const d = box(B0, X0, y - BH / 2, 0, BH, { borderRadius: BH / 2 + 'px', overflow: 'hidden',
      background: `linear-gradient(180deg, rgba(255,255,255,.34), rgba(255,255,255,0) 52%), ${col}`, boxShadow: `0 0 18px ${col}55, inset 0 1px 0 rgba(255,255,255,.55), inset 0 -1px 0 rgba(0,0,0,.18)` });
    const s = el('div', '', d, { position: 'absolute', left: '18px', top: '0', height: BH + 'px', display: 'flex', alignItems: 'center', whiteSpace: 'nowrap', font: '700 22px/1 GSans', color: tcol });
    s.innerHTML = label; return { d, s };
  };
  const thr = LY.slice(0, 4).map(y => bar(y, APPLE.teal, 'throughput'));
  const exp = LY.slice(0, 3).map(y => bar(y, APPLE.indigo, 'explore', '#fff'));
  const nt = bar(LY[4], APPLE.teal, 'new target');
  // playhead (over the bars, under the messages that travel)
  const head = box(B0, 0, YO - 18, 3, YA - YO + 26, { background: 'linear-gradient(rgba(255,255,255,.95), rgba(255,255,255,.35))', boxShadow: '0 0 14px rgba(255,255,255,.7)', borderRadius: '2px' });
  const headDot = box(B0, -8, YA - 8, 18, 18, { borderRadius: '9px', background: '#fff', boxShadow: '0 0 16px rgba(255,255,255,.9)' });
  // terminated: cap + label on the 4th lane
  const cap = pill(B0, '✕', x1 - 22, LY[3] - 22, 44, 44, { borderRadius: '22px', background: APPLE.red, boxShadow: `0 0 26px ${APPLE.red}` }, { font: '800 24px/1 GSans', color: '#fff' });
  const capL = txt(B0, 'terminated', x1 + 34, LY[3] - 12, { color: '#ffb3ad', font: '700 24px/1 GSans' });
  // orchestrator actions: diamond on the orchestrator row + label + a drop line to the lanes it acts on
  const act = (x, col, label, lanes) => {
    const dm = box(B0, x - 11, YO - 11, 22, 22, { background: col, transform: 'rotate(45deg)', borderRadius: '4px', boxShadow: `0 0 20px ${col}` });
    const lb = txt(B0, label, x + 22, YO - 44, { color: col, font: '700 22px/1 GSans' });
    const ln = box(B0, x - 1.5, YO + 12, 3, 0, { background: `linear-gradient(${col}, ${col}55)`, borderRadius: '2px' });
    return { dm, lb, ln, bottom: Math.max(...lanes.map(i => LY[i])) - BH / 2 - 4 };
  };
  const A1 = act(x1, '#ff8a80', '✕ terminate', [3]), A2 = act(x2, '#a7a6ff', 'brief', [0, 1, 2]), A3 = act(x3, '#7ee29a', '+ spawn', [4]);
  // brief messages (one capsule per lane), the transferred solution
  const caps = [0, 1, 2].map(() => pill(B0, 'brief', 0, 0, 96, 36, { borderRadius: '18px', background: `linear-gradient(180deg, rgba(255,255,255,.3), rgba(255,255,255,0) 55%), ${APPLE.indigo}`, boxShadow: `0 0 22px ${APPLE.indigo}` }, { font: '700 22px/1 GSans', color: '#fff' }));
  const sol = pill(B0, 'transferred solution', 0, 0, 272, 44, { borderRadius: '22px', background: 'rgba(48,209,88,.24)', boxShadow: `inset 0 0 0 2px ${APPLE.green}, 0 0 24px ${APPLE.green}66` }, { font: '700 22px/1 GSans', color: '#d4ffe0' });

  const tB = [0, 1, 2].map(i => t.three + 0.05 + 0.12 * i);              // brief capsules leave the orchestrator row
  on(tt => {
    if (tt < a - 0.01 || tt > b + 0.01) return;
    const x = X(tt);
    S(head, 'transform', `translateX(${(x - 1.5).toFixed(1)}px)`); S(headDot, 'transform', `translateX(${x.toFixed(1)}px)`);
    // lanes 1-3: throughput until the brief lands, then explore
    thr.forEach((L, i) => {
      const stop = i < 3 ? x2 : x1, land = i < 3 ? tB[i] + 0.42 : t.term + 0.3;
      const w = Math.max(0, Math.min(x, stop) - X0);
      S(L.d, 'width', w.toFixed(1) + 'px');
      vis(L.d, p(tt, a, a + 0.3) * (i < 3 ? lerp(1, 0.5, p(tt, t.leave, t.leave + 0.4)) : lerp(1, 0.32, p(tt, land, land + 0.4))));
      S(L.d, 'filter', i === 3 && tt > land ? `grayscale(${p(tt, land, land + 0.4).toFixed(2)})` : 'none');
    });
    exp.forEach((L, i) => {
      const land = tB[i] + 0.42;
      S(L.d, 'left', x2 + 'px'); S(L.d, 'width', Math.max(0, x - x2).toFixed(1) + 'px');
      vis(L.d, tt >= land ? 1 : 0); S(L.s, 'opacity', p(tt, t.expl - 0.1, t.expl + 0.3).toFixed(3));
    });
    vis(lab[3], lerp(1, 0.4, p(tt, t.term + 0.3, t.term + 0.7)));
    vis(cap, p(tt, t.term + 0.28, t.term + 0.45)); S(cap, 'transform', `scale(${lerp(0.4, 1, Math.min(1, spring(tt - t.term - 0.28, 2.6, 0.6))).toFixed(3)})`);
    vis(capL, p(tt, t.term + 0.4, t.term + 0.75));
    // the fourth agent: spawned on a new target, seeded with a transferred solution
    const sp = t.spawn + 0.35;
    vis(lab[4], p(tt, sp - 0.05, sp + 0.35)); S(lab[4], 'transform', `translateX(${lerp(-24, 0, p(tt, sp - 0.05, sp + 0.5, ease.outQuart)).toFixed(1)}px)`);
    S(nt.d, 'left', x3 + 'px'); S(nt.d, 'width', Math.max(0, x - x3).toFixed(1) + 'px'); vis(nt.d, tt >= sp ? 1 : 0);
    S(nt.d, 'boxShadow', tt > t.tr + 0.75 ? `0 0 ${(18 + 22 * env(tt, t.tr + 0.75, t.tr + 1.8, 0.1, 0.6)).toFixed(0)}px ${APPLE.green}, inset 0 0 0 3px ${APPLE.green}` : `0 0 18px ${APPLE.teal}55`);
    // actions on the orchestrator row
    [[A1, t.term], [A2, t.three], [A3, t.spawn]].forEach(([A_, ta]) => {
      vis(A_.dm, p(tt, ta - 0.05, ta + 0.15)); vis(A_.lb, p(tt, ta, ta + 0.3));
      S(A_.dm, 'transform', `rotate(45deg) scale(${lerp(0.3, 1, Math.min(1, spring(tt - ta + 0.05, 2.8, 0.6))).toFixed(3)})`);
      const hh = (A_.bottom - YO - 12) * p(tt, ta, ta + 0.35, ease.out);
      S(A_.ln, 'height', hh.toFixed(1) + 'px'); vis(A_.ln, lerp(1, 0.35, p(tt, ta + 1.2, ta + 1.8)) * (hh > 1 ? 1 : 0));
    });
    caps.forEach((d, i) => {
      const u = p(tt, tB[i], tB[i] + 0.42, ease.inOut), y = lerp(YO, LY[i], u);
      vis(d, tt < tB[i] ? 0 : 1 - p(tt, tB[i] + 0.5, tB[i] + 0.8));
      S(d, 'transform', `translate(${(x2 - 48).toFixed(1)}px,${(y - 18).toFixed(1)}px)`);
    });
    // transferred solution: lifts off an exploring lane (schematic choice) and docks at the new agent's start
    const u = p(tt, t.tr, t.tr + 0.8, ease.inOut), sx = lerp(1080, x3 - 290, u), sy = lerp(LY[1] - 22, LY[4] - 22, u) - 70 * Math.sin(Math.PI * u);
    vis(sol, p(tt, t.tr - 0.25, t.tr + 0.05)); S(sol, 'transform', `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px)`);
  });
  sfx(t.term + 0.28, 'error_buzz_soft', { db_offset: -5 });
  sfx(t.three + 0.05, 'ui_tick', { variant: 2 }); sfx(tB[2] + 0.42, 'ui_tick', { db_offset: -4 });
  sfx(t.spawn + 0.35, 'ui_pop_soft', { db_offset: -2 }); sfx(t.tr, 'whoosh_soft', { db_offset: -5 });
  sfx(t.tr + 0.8, 'success_soft', { db_offset: -4 });
}
