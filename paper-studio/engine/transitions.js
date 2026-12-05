// Transitions and light for paper films (v3, engine owner). Screen-layer components, every frame a pure function of t.
// Only the frames of the transition itself change; held frames stay reusable by the renderer.
//   chapterCard  section number rising out of a hairline (re-exported from glassui.js; titleCard(..., {style:'hairline'}) too)
//   lightSweep   a soft light band crossing the frame or one box (screen blend) — a reveal or a card landing
//   glassWipe    a big frosted Liquid Glass slab sweeping across, covering the frame exactly at t (cut under it)
//   ambient      chapter key light: a coloured glow behind the pages, static inside a chapter, cross-faded at changes
import { S, vis, el, on, p, env, ease, clamp, lerp } from './core.js';
import { glassPanel } from './glass.js';
import { APPLE, chapterCard, titleCard, scrim } from './glassui.js';

export { chapterCard, titleCard, scrim };

/**
 * Light band crossing the frame (screen blend), centred on t. o: { dur = 0.9, angle = 18 (deg from vertical), width = 620,
 * strength = 0.2 (≤ 0.25: a soft sheen, not a white flash), color = '255,244,228', box: [x, y, w, h] limits it to a box
 * (e.g. a glass card as it lands), r = corner radius of that box, dir = 1 left -> right | -1 }. Returns the band element.
 */
export function lightSweep(scr, { t, dur = 0.9, angle = 18, width = 620, strength = 0.2, color = '255,244,228', box = null, r = 0, dir = 1 } = {}) {
  const [bx, by, bw, bh] = box || [0, 0, 1920, 1080];
  const host = el('div', 'lsweep', scr, { position: 'absolute', left: bx + 'px', top: by + 'px', width: bw + 'px', height: bh + 'px', overflow: 'hidden',
    borderRadius: r + 'px', pointerEvents: 'none' });
  const tall = bh + Math.tan((Math.abs(angle) * Math.PI) / 180) * (bw + width) + 600;
  const band = el('div', '', host, { position: 'absolute', left: '0', top: -(tall - bh) / 2 + 'px', width: width + 'px', height: tall + 'px', mixBlendMode: 'screen',
    background: `linear-gradient(90deg, rgba(${color},0) 0%, rgba(${color},${strength * 0.35}) 30%, rgba(${color},${strength}) 50%, rgba(${color},${strength * 0.35}) 70%, rgba(${color},0) 100%)` });
  const core = el('div', '', host, { position: 'absolute', left: '0', top: -(tall - bh) / 2 + 'px', width: '70px', height: tall + 'px', mixBlendMode: 'screen',
    background: `linear-gradient(90deg, rgba(${color},0), rgba(${color},${Math.min(0.5, strength * 1.1)}), rgba(${color},0))` });
  const reach = Math.tan((Math.abs(angle) * Math.PI) / 180) * tall / 2;
  on(tt => {
    const u = (tt - (t - dur / 2)) / dur;
    if (u <= 0 || u >= 1) { vis(host, 0); return; }
    vis(host, 1);
    const e = ease.inOut(u), x0 = -width - reach - 40, x1 = bw + reach + 40;
    const x = dir > 0 ? lerp(x0, x1, e) : lerp(x1, x0, e), a = Math.sin(Math.PI * u);
    S(band, 'transform', `translateX(${x.toFixed(1)}px) rotate(${angle}deg)`); S(band, 'opacity', a.toFixed(3));
    S(core, 'transform', `translateX(${(x + width / 2 - 35 - dir * 90).toFixed(1)}px) rotate(${angle}deg)`); S(core, 'opacity', (a * 0.85).toFixed(3));
  });
  return band;
}

/**
 * Liquid Glass wipe: a big frosted glass slab (real refraction at its rim) sweeps across in `dur` s and covers the whole
 * frame exactly at t — make the cut at t (cam.cut(t, pose), board.show(t, …, 0) …); its trailing edge reveals the new shot.
 * o: { dur = 0.75, angle = 9, dir = 1 (left -> right) | -1, tone = 'dark' | 'light', blur = 24 }. Returns the slab.
 */
export function glassWipe(scr, { t, dur = 0.75, angle = 9, dir = 1, tone = 'dark', blur = 18 } = {}) {
  const W = 2500, H = 1700;
  const slab = glassPanel(scr, [960 - W / 2, 540 - H / 2, W, H], { r: 90, tone, edge: 60, bezel: 150, blur, sat: 1.7, bright: tone === 'light' ? 1.06 : 0.9 });
  slab.style.transformOrigin = '50% 50%';
  slab.style.background = tone === 'light' ? 'linear-gradient(180deg, rgba(255,255,255,.2), rgba(255,255,255,.1))' : 'linear-gradient(180deg, rgba(36,40,54,.30), rgba(14,16,24,.42))';
  // glass thickness at the two long edges: a bright lip + a soft sheen falling inwards
  for (const side of ['left', 'right']) {
    el('div', '', slab, { position: 'absolute', top: '0', bottom: '0', [side]: '0', width: '90px', zIndex: 4, pointerEvents: 'none',
      background: `linear-gradient(${side === 'left' ? 90 : 270}deg, rgba(255,255,255,.34), rgba(255,255,255,.10) 12%, rgba(255,255,255,0) 100%)` });
    el('div', '', slab, { position: 'absolute', top: '0', bottom: '0', [side]: '0', width: '2px', zIndex: 5, pointerEvents: 'none',
      background: 'rgba(255,255,255,.85)', boxShadow: '0 0 18px rgba(190,215,255,.55)' });
  }
  // the slab's half-width projected on x, so that at u = 0.5 it covers the frame and at u = 0 / 1 it is fully off it
  const c = Math.cos((angle * Math.PI) / 180), s = Math.sin((Math.abs(angle) * Math.PI) / 180);
  const off = 960 + (W / 2) * c + (H / 2) * s + 40;
  on(tt => {
    const u = (tt - (t - dur / 2)) / dur;
    if (u <= 0 || u >= 1) { vis(slab, 0); return; }
    vis(slab, 1);
    // fast in, a beat of full cover around t, fast out
    const e = u < 0.5 ? -1 + ease.out(u * 2) : ease.in((u - 0.5) * 2);       // -1 .. 0 (covers the frame at t) .. 1
    const x = dir * e * off;
    S(slab, 'transform', `translateX(${x.toFixed(1)}px) rotate(${angle}deg)`);
  });
  return slab;
}

const AMB = {
  neutral: ['10,132,255', '94,92,230'],     // abstract: Apple blue + indigo
  warm: ['255,149,0', '255,95,80'],         // motivation: orange + coral
  method: ['48,209,220', '191,90,242'],     // method: teal + violet
  gold: ['255,204,0', '48,209,88'],         // results: gold + green
};
/**
 * Chapter key light behind the pages: keys = [[t, 'neutral' | 'warm' | 'method' | 'gold' | ['r,g,b', 'r,g,b']], ...].
 * Each colour is one static radial-glow layer; at a key time the next one cross-fades in over o.fade (0.8 s). Static inside
 * a chapter (held frames stay reusable). Not seen inside Stage3D windows (the WebGL canvas paints its own backdrop).
 * o: { k = 1 strength, fade = 0.8 }. Call once from the film (stage = ctx.stage).
 */
export function ambient(stage, keys, o = {}) {
  const k = o.k ?? 1, fade = o.fade ?? 0.8, list = keys.slice().sort((x, y) => x[0] - y[0]);
  const layers = list.map(([, c]) => {
    const [c1, c2] = Array.isArray(c) ? c : AMB[c] || AMB.neutral;
    const d = el('div', 'ambient', null, { position: 'absolute', inset: '0', pointerEvents: 'none',
      background: `radial-gradient(1150px 860px at 16% 20%, rgba(${c1},${(0.30 * k).toFixed(3)}), transparent 64%), radial-gradient(1000px 820px at 86% 88%, rgba(${c2},${(0.20 * k).toFixed(3)}), transparent 64%)` });
    stage.insertBefore(d, stage.firstChild);
    return d;
  });
  on(t => {
    layers.forEach((d, i) => {
      const a = i === 0 ? -1e9 : list[i][0], b = i === list.length - 1 ? 1e9 : list[i + 1][0];
      const u = Math.min(i === 0 ? 1 : p(t, a - fade / 2, a + fade / 2), i === list.length - 1 ? 1 : 1 - p(t, b - fade / 2, b + fade / 2));
      vis(d, u);
    });
  });
  return layers;
}
