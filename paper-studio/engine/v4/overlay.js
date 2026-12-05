// engine/v4/overlay.js — v4 屏幕层组件：出处卡（论文原图 / 原文退到「证据」位置）、机制标题、关键数字卡、schematic 角标、背景虚化
// paper-studio v4 动效实验室 2026-11-28。画法规则：paper-studio/画面语法-v4.md。只新增，不改已有引擎。
//
// ───────────────────────────── 最小示例（seg 模块里） ─────────────────────────────
//   import { evidence, mechTitle, keyNum, schemBadge, veil } from '../../../engine/v4/overlay.js';
//   const FIG = [62, 80, 535, 368], PA = [68, 86, 298, 222];                    // PDF 点框：整张图、子图 (a)
//   evidence(ctx.scr, { base: ctx.base, n: 5, a, b,
//     view:  [[a, FIG], [a + 2.4, FIG], [a + 3.2, PA]],                          // 卡里显示原页的哪一块（会平滑推拉）
//     place: [[a, [360, 150, 1200]], [a + 2.4, [360, 150, 1200]], [a + 3.2, [1440, 128, 420]]],   // [x, y, 宽]，高按 view 比例
//     label: [[a, 'Figure 4 · p.5'], [a + 3.2, 'Figure 4(a) · p.5']],
//     marks: [{ rect: PA, a: a + 2.0, b: a + 3.0, color: '#30d1dc' }] });     // 原图上的框选
//   veil(ctx.scr, [[a, a + 3.2]]);                                               // 出处卡放大时，背后的布景虚化压暗
//   mechTitle(ctx.scr, { kicker: 'MECHANISM 1 / 4 · action execution', title: 'Action Fusion', a: a + 3, b: b, color: '#30d1dc' });
//   keyNum(ctx.scr, { at: [1500, 560], html: '3 → 2', sub: 'API calls', a: a + 8, b: b, color: '#30d1dc' });
//   schemBadge(ctx.scr, { text: 'schematic · 据 Figure 4(a) 重绘', at: [1440, 360], a: a + 3, b: b });
//
// 字号（屏上 px）：标题 ≥ 44、关键数字 ≥ 64、出处字 ≥ 19 且不透明度 ≥ 0.74、标签 ≥ 22。出处卡宽 ≥ 380 px（看得清原图结构，不要求读小字）。
import { S, A, T, el, sv, vis, on, clamp, lerp, ease, p, env, keys, spring } from '../core.js';
import { Board } from '../paper.js';

const isKeys = x => Array.isArray(x) && Array.isArray(x[0]) && x[0].length === 2 && typeof x[0][0] === 'number';
const kv = (track, t, def, e = ease.inOut) => (track === undefined || track === null ? def : isKeys(track) ? keys(t, track, e) : track);
const stepv = (track, t, def) => { if (!isKeys(track)) return track ?? def; let v = def; for (const [tt, x] of track) if (t >= tt) v = x; return v; };
const r1 = v => Math.round(v * 10) / 10;
const rgba = (hex, a) => { const h = hex.replace('#', ''); const n = parseInt(h, 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };
function enterE(t, a, b, fi = 0.4, fo = 0.35) {
  if (t < a) return { o: 0, y: 14, s: 0.96, b: 6 };
  const sp = spring(t - a, 2.2, 0.78), f = p(t, a, a + fi, ease.out), out = b === undefined || b === null ? 0 : p(t, b - fo, b, ease.in);
  return { o: f * (1 - out), y: lerp(14, 0, clamp(sp)) - 10 * out, s: lerp(0.96, 1, clamp(sp)), b: (1 - f) * 6 + out * 4 };
}

/**
 * 出处卡：论文原页的一块（矢量），放在屏幕层一个带框的卡里。原图 / 原文在 v4 里是「证据」，不是主画面：
 * 开头可以大（看清这张图长什么样，≤ 3 s），讲机制时缩到角上（默认右上 1440,128 宽 420）。
 * o: { base, n 页号, a, b, view: PDF 点框或关键帧 [[t, [x0, y0, x1, y1]]], place: [x, y, w] 或关键帧, label: 字或 step 关键帧,
 *      marks: [{ rect, a, b, color, fill }] 在原页上框选（跟着原页走）, k (原页每 pt 的像素, 默认 2.2), dim: 常数或关键帧（0.6 = 退后） }
 * 返回 { el, board }
 */
export async function evidence(scr, o) {
  const card = el('div', 'v4-ev', scr, { position: 'absolute', left: '0', top: '0', borderRadius: '16px', overflow: 'hidden',
    background: '#fbfaf5', boxShadow: '0 26px 60px rgba(0,0,0,.55), 0 0 0 1.5px rgba(255,255,255,.28)', transformOrigin: '0 0' });
  const host = el('div', '', card, { position: 'absolute', left: '0', top: '0', transformOrigin: '0 0' });
  const k = o.k ?? 2.2;
  const b = await Board.make(host, { base: o.base, n: o.n, x: 0, y: 0, k, paper: false });
  b.show(-1e9, 1e9, 0, 0);
  on(t => b.update(t));
  const marks = (o.marks || []).map(m => {
    const r = sv('rect', { x: m.rect[0], y: m.rect[1], width: m.rect[2] - m.rect[0], height: m.rect[3] - m.rect[1], rx: 3,
      fill: m.fill ?? rgba(m.color || '#0a84ff', 0.10), stroke: m.color || '#0a84ff', 'stroke-width': 2.2, 'vector-effect': 'non-scaling-stroke' }, b.ovs);
    return { r, m };
  });
  const lab = el('div', 'v4-ev-lab', scr, { position: 'absolute', left: '0', top: '0', font: '650 19px/1 GSans', color: 'rgba(235,240,250,.82)', whiteSpace: 'nowrap',
    display: 'flex', gap: '10px', alignItems: 'center' });
  el('span', '', lab, { width: '8px', height: '8px', borderRadius: '4px', background: '#0a84ff', display: 'inline-block' });
  const labTx = el('span', '', lab);
  on(t => {
    const e = enterE(t, o.a, o.b);
    vis(card, e.o); vis(lab, e.o); if (e.o <= 0.001) return;
    const v = kv(o.view, t, b.page), pl = kv(o.place, t, [1440, 128, 420]);
    const vw = v[2] - v[0], vh = v[3] - v[1], W = pl[2], Hh = (W * vh) / vw, sc = W / (vw * k);
    S(card, 'width', r1(W) + 'px'); S(card, 'height', r1(Hh) + 'px');
    S(card, 'transform', `translate(${r1(pl[0])}px,${r1(pl[1] + e.y)}px)`);
    S(card, 'filter', e.b > 0.2 ? `blur(${e.b.toFixed(1)}px)` : 'none');
    S(card, 'opacity', +(e.o * kv(o.dim, t, 1)).toFixed(3));
    S(host, 'transform', `scale(${sc.toFixed(5)}) translate(${r1(-(v[0] - b.c[0]) * k)}px,${r1(-(v[1] - b.c[1]) * k)}px)`);
    for (const { r, m } of marks) A(r, 'opacity', +env(t, m.a, m.b, 0.3, 0.35).toFixed(3));
    T(labTx, String(stepv(o.label, t, '')));
    S(lab, 'transform', `translate(${r1(pl[0] + 4)}px,${r1(pl[1] + Hh + 12 + e.y)}px)`);
  });
  return { el: card, board: b };
}

/**
 * 机制 / 段落标题（左上，替代「左页右卡」里的卡片标题）：小字 kicker + 大字名字（论文原词）+ 可选中文一句。
 * o: { kicker, title, sub, a, b, color, at: [x, y]（默认 [70, 136]）, size（默认 48） }
 */
export function mechTitle(scr, o) {
  const d = el('div', 'v4-title', scr, { position: 'absolute', left: '0', top: '0', whiteSpace: 'nowrap' });
  const col = o.color || '#30d1dc';
  d.innerHTML = `<div style="display:flex;align-items:center;gap:12px;font:700 20px/1 GSans;letter-spacing:.14em;color:${col}">` +
    `<span style="width:34px;height:3px;border-radius:2px;background:${col};box-shadow:0 0 12px ${rgba(col, 0.8)}"></span>${o.kicker || ''}</div>` +
    `<div style="font:800 ${o.size ?? 48}px/1.1 GSans;color:#fff;margin-top:12px;text-shadow:0 4px 24px rgba(0,0,0,.6)">${o.title}</div>` +
    (o.sub ? `<div style="font:600 24px/1.3 GSans;color:rgba(235,240,250,.78);margin-top:8px">${o.sub}</div>` : '');
  const [x, y] = o.at || [70, 136];
  on(t => {
    const e = enterE(t, o.a, o.b);
    vis(d, e.o); if (e.o <= 0.001) return;
    S(d, 'transform', `translate(${x}px,${r1(y + e.y)}px)`);
    S(d, 'filter', e.b > 0.2 ? `blur(${e.b.toFixed(1)}px)` : 'none');
  });
  return d;
}

/**
 * 关键数字卡：一句话的结论数字（只用原文的数）。≥ 5 s 在屏（关键数据底线）。
 * o: { at: [x, y] 左上, html（大字，如 '3 → 2'）, sub（数字下的小字，原文词）, note（第二行，如 '1 call saved'）, noteColor, a, b, color, size（默认 84） }
 */
export function keyNum(scr, o) {
  const col = o.color || '#30d1dc';
  const d = el('div', 'v4-num', scr, { position: 'absolute', left: '0', top: '0', padding: '22px 30px 20px', borderRadius: '24px', whiteSpace: 'nowrap',
    background: 'linear-gradient(165deg, rgba(255,255,255,.10), rgba(255,255,255,.02) 60%), rgba(12,15,23,.86)',
    boxShadow: `0 26px 60px rgba(0,0,0,.5), 0 0 0 1.5px ${rgba(col, 0.6)}, 0 0 40px ${rgba(col, 0.25)}, inset 0 1px 0 rgba(255,255,255,.2)` });
  d.innerHTML = `<div style="font:800 ${o.size ?? 84}px/1 GNum;color:#fff;letter-spacing:-.01em">${o.html}</div>` +
    (o.sub ? `<div style="font:650 24px/1.2 GSans;color:${col};margin-top:12px;letter-spacing:.04em">${o.sub}</div>` : '') +
    (o.note ? `<div style="font:700 24px/1.2 GSans;color:${o.noteColor || '#30d158'};margin-top:8px">${o.note}</div>` : '');
  const [x, y] = o.at;
  on(t => {
    const e = enterE(t, o.a, o.b);
    vis(d, e.o); if (e.o <= 0.001) return;
    S(d, 'transform', `translate(${x}px,${r1(y + e.y)}px) scale(${e.s.toFixed(4)})`);
    S(d, 'filter', e.b > 0.2 ? `blur(${e.b.toFixed(1)}px)` : 'none');
  });
  return d;
}

/** schematic 角标（示意画面必挂）：虚线框灰标签，≥ 19 px、不透明度 0.8。o: { text, at: [x, y], a, b } */
export function schemBadge(scr, o) {
  const d = el('div', 'v4-schem', scr, { position: 'absolute', left: '0', top: '0', padding: '7px 14px', borderRadius: '10px', whiteSpace: 'nowrap',
    border: '1.5px dashed rgba(220,226,240,.6)', background: 'rgba(12,15,23,.6)', font: '600 19px/1 GSans', color: 'rgba(230,235,245,.86)' });
  d.textContent = o.text || 'schematic';
  const [x, y] = o.at;
  on(t => { const e = enterE(t, o.a, o.b); vis(d, e.o * 0.92); if (e.o > 0.001) S(d, 'transform', `translate(${x}px,${r1(y + e.y)}px)`); });
  return d;
}

/** 背景虚化：windows = [[a, b], ...] 期间整个世界层（论文页 / 布景）变柔、变暗——出处卡放大时用。插在屏幕层最底下。 */
export function veil(scr, windows, o = {}) {
  const d = el('div', 'v4-veil', null, { position: 'absolute', inset: '0', pointerEvents: 'none', background: `rgba(6,8,14,${o.dark ?? 0.5})`, backdropFilter: `blur(${o.blur ?? 12}px)` });
  scr.insertBefore(d, scr.firstChild);
  on(t => { let v = 0; for (const [a, b] of windows) v = Math.max(v, Math.min(p(t, a, a + 0.45), 1 - p(t, b - 0.5, b))); vis(d, v); });
  return d;
}
