// OPENING (H01–H03) — DuoDiscover English edition.
// 0–2.4 s hook: the authors' own field-level claim as frame-0 type (Abstract p.1), page 1 lying below as a stage floor
// 2.4–5 s proof: the abstract's four result sentences lift off page 1 into a "computing stack" (software -> chip)
// 5–8 s  byline: stack folds back into the page, camera lands on the title, institutions pop on their spoken names
import { S, vis, el, on, p, ease, clamp, lerp, spring, sfx } from '../../../engine/core.js';
import { marker } from '../../../engine/paper.js';
import { gcard, gpill, enter, APPLE } from '../../../engine/glassui.js';

export default async function section(ctx) {
  const { world, scr, cam, at, st, en, SEC, B, F, LEFT } = ctx;
  const B1 = B[1];
  const HL = 'rgba(10, 132, 255, 0.24)';
  const tOut = en('H01') + 0.04;                // hook type leaves
  const tFold = en('H02') + 0.02;               // stack folds back into the page
  const tTitle = st('H03');

  // ------------------------------------------------------------------ camera: page as a stage floor -> proof -> title
  cam.start = { ...cam.start, x: 595, y: -260, z: 0.47, rx: 58, ry: 0 };
  cam.move(0, tOut, { y: -170, z: 0.5 }, ease.linear);                                     // slow push under the type
  cam.move(tOut - 0.1, tOut + 0.9, { x: 700, y: 640, z: 0.86, rx: 40, ry: -5 }, ease.inOutQuint);
  cam.move(st('H02') + 0.1, at('H02', 'surpasses'), { x: 760, y: 760, z: 0.98, rx: 34, ry: -7 }, ease.inOut);
  cam.move(tFold - 0.25, tFold + 0.45, { x: 640, y: 700, z: 0.62, rx: 30, ry: -6 }, ease.inOut);   // pull back: the whole stage
  cam.move(tFold + 0.45, tFold + 1.35, { ...F(B1, [50, 40, 545, 240], LEFT), rx: 0, ry: 0 }, ease.inOutQuint);
  // paper: soft and dark under the hook type, sharp for the proof, dimmed while the stack stands
  // (focus() uses backdrop-filter, which does not render on the tilted preserve-3d page)
  on(t => {
    const u = p(t, tOut - 0.3, tOut + 0.5), b = lerp(5, 0, u);
    const dim = 1 - 0.28 * (p(t, tOut + 0.3, tOut + 0.9) - p(t, tFold, tFold + 0.5));
    const br = lerp(0.62, 1, u) * dim;
    S(B1.root, 'filter', b > 0.05 || br < 0.999 ? `blur(${b.toFixed(2)}px) brightness(${br.toFixed(3)})` : 'none');
  });

  // ------------------------------------------------------------------ HOOK: frame-0 type (no fade-in), sheen on the spoken phrase
  const hook = el('div', 'hook', scr, { position: 'absolute', left: '0', top: '0', width: '1920px', height: '1080px' });
  const scrim = el('div', '', hook, { position: 'absolute', left: '160px', top: '130px', width: '1600px', height: '600px',
    background: 'radial-gradient(closest-side, rgba(5,7,14,.78), rgba(5,7,14,.42) 62%, rgba(5,7,14,0))' });
  const kick = el('div', '', hook, { position: 'absolute', left: '0', width: '1920px', top: '264px', textAlign: 'center', font: '600 20px/1 GMono',
    letterSpacing: '0.34em', color: 'rgba(255,255,255,.62)', whiteSpace: 'nowrap' });
  kick.textContent = 'DUODISCOVER · arXiv 2610.17184 · GOOGLE · UC BERKELEY · STANFORD';
  const big = el('div', '', hook, { position: 'absolute', left: '0', width: '1920px', top: '316px', textAlign: 'center', font: '760 88px/1.14 GSans',
    letterSpacing: '-0.02em', color: '#fff', transformOrigin: '960px 0px' });
  big.innerHTML = '<span>Autonomous optimization,</span><br><span class="g">from software to silicon</span>';
  const g = big.querySelector('.g');
  Object.assign(g.style, { backgroundImage: 'linear-gradient(90deg,#ffffff 0%,#ffffff 30%,#9fd8ff 40%,#64d2ff 47%,#0a84ff 56%,#bf5af2 70%,#ff9f0a 86%,#ffffff 96%)',
    backgroundSize: '260% 100%', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' });
  const src = el('div', '', hook, { position: 'absolute', left: '0', width: '1920px', top: '546px', textAlign: 'center', font: '500 25px/1.3 GSans',
    color: 'rgba(255,255,255,.7)', whiteSpace: 'nowrap' });
  src.innerHTML = '“DuoDiscover enables autonomous optimization from software to chip architecture.”&nbsp;&nbsp;<span style="opacity:.6">— Abstract · p.1</span>';
  const sh0 = at('H01', 'from'), sh1 = en('H01');
  on(t => {
    const o = p(t, tOut, tOut + 0.5, ease.inOutQuint);                                     // type -> header capsule
    vis(big, 1 - p(t, tOut + 0.32, tOut + 0.5));
    S(big, 'transform', `translate(${lerp(0, -580, o).toFixed(1)}px,${lerp(0, -300, o).toFixed(1)}px) scale(${(lerp(1.03, 1, p(t, 0, 1.6, ease.out)) * lerp(1, 0.24, o)).toFixed(4)})`);
    S(g, 'backgroundPosition', `${lerp(100, 0, p(t, sh0 - 0.05, sh1, ease.inOut)).toFixed(1)}% 0`);
    S(g, 'filter', `drop-shadow(0 0 ${(18 * Math.sin(Math.PI * p(t, sh0, sh1 + 0.3))).toFixed(1)}px rgba(100,170,255,.55))`);
    vis(kick, 1 - p(t, tOut, tOut + 0.3)); vis(src, 1 - p(t, tOut, tOut + 0.3)); vis(scrim, 1 - p(t, tOut, tOut + 0.4));
  });
  gpill(scr, '<span>Autonomous optimization, </span><span style="background:linear-gradient(90deg,#64d2ff,#0a84ff,#bf5af2,#ff9f0a);-webkit-background-clip:text;background-clip:text;color:transparent">from software to silicon</span><span style="opacity:.55;font:600 13px GMono;letter-spacing:.16em;margin-left:10px">ABSTRACT · p.1</span>',
    [40, 30, 760, 58], tOut + 0.3, tFold + 0.25, { font: '750 22px/1 GSans' });
  sfx(0.0, 'boom_sub', { variant: 2, kind: 'appear', db_offset: -6 });
  sfx(0.02, 'reveal_shimmer', { variant: 1, db_offset: -4 });
  sfx(sh0, 'glass_tick', { variant: 4, db_offset: -6 });

  // ------------------------------------------------------------------ PROOF: abstract result sentences -> exploded computing stack on the page
  const SRC = [
    ['On SWE-fficiency, it doubles the average speedup of human experts.', 0, 'SOFTWARE · REPOSITORIES', '2× <small>human experts</small>', 'SWE-fficiency · 15.02× vs 6.90×', APPLE.teal],
    ['On SOL-Exec, it ranks first on 121 of 235 kernels and in the top three on 212.', 2, 'GPU KERNELS', '1st <small>on 121 / 235</small>', 'SOL-Exec leaderboard · top-3 on 212', APPLE.green],
    ['On the heavily optimized vLLM and SQLite engines, DuoDiscover achieves 1.92× and 1.38× gains over the base code.', 1, 'SYSTEMS', '1.92× · 1.38×', 'vLLM · SQLite · over the base code', APPLE.blue],
    ['surpasses both AlphaEvolve-based ArchAgent v2 and the best human design,', 3, 'CHIP · CPU MICROARCHITECTURE', '&gt; best human <small>design</small>', 'DPC4 · 1.65× ArchAgent v2’s gain', APPLE.orange],
  ];
  const stage3 = el('div', 'stage3', world, { position: 'absolute', left: B1.x + 'px', top: B1.y + 'px', width: B1.w + 'px', height: B1.h + 'px', transformStyle: 'preserve-3d', pointerEvents: 'none' });
  const SLOT = i => ({ x: 640, y: 560 + i * 172, z: 300 - i * 76 });
  const TW = 640, TH = 136;
  const t0s = SRC.map((_, i) => tOut - 0.05 + i * 0.13);
  SRC.forEach(([ph, slot, k, num, note, col], i) => {
    const mk = marker(B1, ph, t0s[i] - 0.3, t0s[i] + 0.05, { color: HL, until: tFold + 0.2, ease: ease.linear, skew: false, radius: 2.5 });
    const [x0, y0, x1] = B1.local(mk.box);
    const shadow = el('div', '', stage3, { position: 'absolute', left: '0px', top: '0px', width: TW + 'px', height: TH + 'px', borderRadius: '22px',
      background: 'rgba(0,0,0,.42)', filter: 'blur(16px)', transformOrigin: '0 0' });
    const d = el('div', '', stage3, { position: 'absolute', left: '0px', top: '0px', width: TW + 'px', height: TH + 'px', borderRadius: '22px', boxSizing: 'border-box',
      padding: '18px 26px', transformOrigin: '0 0', color: '#fff',
      background: 'linear-gradient(160deg, rgba(40,46,62,.88), rgba(14,16,24,.92))',
      boxShadow: `inset 0 1.2px 0 rgba(255,255,255,.55), inset 0 0 0 1px rgba(255,255,255,.12), 0 0 0 1.5px ${col}66, 0 18px 40px rgba(0,0,0,.35)` });
    d.innerHTML = `<div style="font:700 18px/1 GMono;letter-spacing:.2em;color:${col}">${k}</div>`
      + `<div style="display:flex;align-items:baseline;justify-content:space-between;margin-top:12px;white-space:nowrap">`
      + `<span style="font:800 54px/1 GNum;letter-spacing:-.01em">${num.replace(/<small>/g, '<small style="font:650 22px GSans;opacity:.85;margin-left:6px">')}</span>`
      + `<span style="font:600 20px/1.2 GSans;color:rgba(255,255,255,.72);margin-left:14px">${note}</span></div>`;
    const s = SLOT(slot), a = t0s[i];
    on(t => {
      const show = Math.min(p(t, a - 0.02, a + 0.12), 1 - p(t, tFold + 0.05, tFold + 0.45));
      vis(d, show); vis(shadow, show * 0.9);
      if (show <= 0) return;
      const u = clamp(spring(t - a, 1.5, 0.8));
      const fold = p(t, tFold, tFold + 0.45, ease.inOut);
      const sc = lerp(Math.min(1, (x1 - x0) / TW), 1, u);
      const x = lerp(x0, s.x, u), y = lerp(y0 - 20, s.y, u), z = lerp(0, s.z, u) * (1 - fold);
      S(d, 'transform', `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,${z.toFixed(1)}px) scale(${sc.toFixed(4)})`);
      S(shadow, 'transform', `translate3d(${(x + 10).toFixed(1)}px,${(y + 14).toFixed(1)}px,0.5px) scale(${sc.toFixed(4)})`);
      S(shadow, 'opacity', (show * lerp(0.2, 0.75, u)).toFixed(3));
    });
    sfx(a, 'glass_tick', { db_offset: -4 });
  });
  sfx(tFold, 'whoosh_soft');

  // chip claim: real Liquid Glass card in screen space, bars grow along x on "surpasses"
  const tb = at('H02', 'surpasses');
  const bars = gcard(scr, [70, 640, 740, 300], at('H02', 'microarchitecture') - 0.1, tFold + 0.1, { pad: '26px 32px', html:
    `<div class="t-s" style="color:${APPLE.orange};font-size:20px;opacity:.95">DPC4 · CPU DATA PREFETCHER · OVERALL GAIN (Table 2)</div>`
    + [['DuoDiscover', 6.31, APPLE.blue], ['ArchAgent v2', 3.82, '#8e8e93'], ['best human (BertiGO)', 3.52, '#c7a27a']].map(([n, v, c]) =>
      `<div class="pbar" style="display:grid;grid-template-columns:240px 1fr 110px;align-items:center;gap:14px;margin-top:20px;font:650 24px/1 GSans">`
      + `<span>${n}</span><i data-v="${v}" style="height:16px;border-radius:8px;background:${c};box-shadow:0 0 18px ${c}88;transform-origin:0 50%"></i>`
      + `<b style="font:800 32px/1 GNum;text-align:right">+${v.toFixed(2)}%</b></div>`).join('')
    + `<div class="t-s" style="margin-top:18px;font-size:19px;opacity:.85">16.7 days · ~8,000 candidates  vs  ArchAgent v2: 40+ days · 12,000+</div>` });
  const bi = [...bars.body.querySelectorAll('.pbar i')];
  on(t => bi.forEach((d, k) => { const v = +d.dataset.v; S(d, 'transform', `scaleX(${(v / 6.31 * p(t, tb - 0.1 + k * 0.08, tb + 0.6 + k * 0.08, ease.outQuart)).toFixed(4)})`); }));
  sfx(tb + 0.55, 'lock_in', { variant: 2, db_offset: -3 });

  // ------------------------------------------------------------------ BYLINE: faster hand-off (card + chips on the spoken names)
  marker(B1, 'DuoDiscover: Scaling Autonomous Discovery Beyond the Evaluation Bottleneck', tFold + 1.0, tFold + 1.7, { color: HL, until: SEC.abs + 0.3, skew: false, radius: 3 });
  const chip = (txt, col) => `<span class="gchip"><i style="background:${col}"></i>${txt}</span>`;
  const tc = gcard(scr, [1200, 160, 660, 470], tTitle + 0.1, SEC.abs + 0.2, { html: `<div class="t-s">PAPER · 2026-10-12 · arXiv 2610.17184</div><div class="h-xl" style="margin-top:10px;font-size:70px">DuoDiscover</div><div class="t-m" style="margin-top:12px;color:#fff;font-weight:600">Scaling Autonomous Discovery Beyond the Evaluation Bottleneck</div><div class="chips" style="margin-top:26px;display:flex;flex-wrap:wrap;gap:10px">${chip('Google', APPLE.blue)}${chip('UC Berkeley', APPLE.yellow)}${chip('Stanford University', APPLE.red)}</div>` });
  const cs = [...tc.body.querySelectorAll('.chips .gchip')], ct = [at('H03', 'Google'), at('H03', 'Berkeley'), at('H03', 'Stanford')];
  on(t => cs.forEach((d, k) => { const e = enter(t, ct[k] - 0.05, SEC.abs + 0.2, { s0: 0.6 }); S(d, 'opacity', e.o.toFixed(3)); S(d, 'transform', `scale(${e.s.toFixed(3)})`); }));
  ct.forEach(t => sfx(t, 'glass_tick', { db_offset: -5 }));
  sfx(tTitle + 0.1, 'ui_pop_soft');
}
