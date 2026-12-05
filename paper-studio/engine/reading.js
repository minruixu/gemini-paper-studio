// Reading kit: the paper-reading helpers every film shares (moved out of film-v2.js on 2026-10-31 for the v3 modular films).
// read()  — one sentence on a board: soft Apple-blue selection + travelling loupe + depth-of-field focus
// pin()   — glass pill pinned next to a point of a board (follows the camera)
// H()     — kicker / English heading / Chinese line block for glass cards;  chipHtml() — coloured chip
// F()     — camera pose that fits a pt box of a board into a screen region;  flight() — tilted camera flight between poses
import { S, el, on, vis, ease } from './core.js';
import { fit } from './camera.js';
import { marker } from './paper.js';
import { glassPanel } from './glass.js';
import { focus, focusFollow, loupe, enter } from './glassui.js';

export const BLUE_HL = 'rgba(10, 132, 255, 0.20)';
export const LEFT = { l: 50, t: 140, r: 1150, b: 945 }, FULL = { l: 60, t: 140, r: 1860, b: 945 };

export function readingKit({ scr, cam }) {
  const F = (b, box, reg, zmax) => fit(b.world(box), reg, zmax);
  const flight = (t0, t1, pose, tilt = 6) => {
    cam.move(t0, t1, pose, ease.inOutQuint);
    const m = (t0 + t1) / 2; cam.move(t0, m, { rx: tilt }, ease.inOut); cam.move(m, t1, { rx: 0 }, ease.inOut);
  };
  /**
   * read one sentence on a board: soft blue selection + travelling droplet loupe + depth-of-field focus.
   * The selection settles into a thin underline 0.6 s after the sentence (o.settle: 'line' default | 0.3 = fade to 30% |
   * false = keep the wash; o.settleAt = time). With focus: false the focus that is up follows these lines (union when
   * they sit next to it, else a rack focus); o.follow = false keeps the old behaviour. o.zoom = loupe magnification.
   */
  const read = (b, phrase, t0, t1, o = {}) => {
    const lines = Array.isArray(phrase) ? phrase : b.find(phrase, o.n || 0);
    const settle = o.settle === false ? null : { t: o.settleAt ?? t1 + 0.6, to: o.settle ?? 'line' };
    marker(b, lines, t0, t1, { color: o.color || BLUE_HL, until: o.until, ease: ease.linear, skew: false, radius: 2.5, settle });
    if (o.loupe !== false) loupe(scr, b, lines, t0, t1, { h: o.lh ?? 60, w: o.lw ?? 250, zoom: o.zoom ?? 1.45 });
    const box = lines.reduce((a, r) => [Math.min(a[0], r[0]), Math.min(a[1], r[1]), Math.max(a[2], r[2]), Math.max(a[3], r[3])]);
    const fbox = [56, box[1] - 3, 540, box[3] + 3];
    if (o.focus !== false) focus(b, fbox, t0 - 0.25, o.fend ?? t1 + 0.5, { pad: 4 });
    else if (o.follow !== false) focusFollow(b, fbox, t0, o.fend ?? t1 + 0.5, { pad: 4 });
    return box;
  };
  /** glass pill pinned next to a point of a board (follows the camera) */
  const pin = (b, ptBox, html, a, b2, o = {}) => {
    const anc = b.anchor(ptBox);
    const w = o.w ?? 240, h = o.h ?? 50;
    const d = glassPanel(scr, [0, 0, w, h], { r: h / 2, tone: o.tone || 'dark', edge: 9, bezel: 16, blur: 12 });
    const tx = el('div', '', d, { position: 'absolute', inset: '0', display: 'flex', alignItems: 'center', justifyContent: 'center', font: o.font || '700 22px/1 GSans', color: o.tone === 'light' ? '#0b0b0f' : '#fff', whiteSpace: 'nowrap' });
    tx.innerHTML = `<span>${html}</span>`;
    d.style.boxShadow = `0 12px 30px rgba(0,0,0,.35), 0 0 0 1.5px ${o.ring || 'rgba(255,255,255,.25)'}, inset 0 1px .5px rgba(255,255,255,.6)`;
    on(t => {
      const e = enter(t, a, b2, { s0: 0.7 });
      vis(d, e.o); if (e.o <= 0) return;
      const r = anc.getBoundingClientRect();
      const x = (o.side === 'left' ? r.left - w - 14 : o.side === 'below' ? (r.left + r.right) / 2 - w / 2 : r.right + 14) + (o.dx || 0);
      const y = (o.side === 'below' ? r.bottom + 10 : (r.top + r.bottom) / 2 - h / 2) + (o.dy || 0);
      S(d, 'transform', `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${e.s.toFixed(3)})`);
      S(d, 'filter', e.b > 0.2 ? `blur(${e.b.toFixed(1)}px)` : 'none');
    });
    return d;
  };
  const chipHtml = (txt, col) => `<span class="gchip"><i style="background:${col}"></i>${txt}</span>`;
  const H = (en, zh, o = {}) => `<div class="t-s" style="color:${o.col || 'rgba(255,255,255,.72)'}">${o.kicker || ''}</div><div class="h-l" style="margin-top:8px;font-size:${o.size || 40}px">${en}</div><div class="t-m" style="margin-top:12px">${zh}</div>${o.extra || ''}`;
  return { F, flight, read, pin, chipHtml, H };
}
