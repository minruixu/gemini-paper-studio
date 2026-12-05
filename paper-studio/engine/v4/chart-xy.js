// v4 图表实验室 · 散点 / 雷达 —— 只在论文原图本来就是散点 / 雷达时用（照原图的轴、范围、对比对象重画）。
// 不许把原文的表格「改画」成散点或雷达：那是重组原文没有的对比（数据护栏 §5）。spec.figure 必须写原图编号。
//
// 散点最小示例：
//   scatter(scr, { box, a, b, title, cond, src: { ref: 'Figure 3', p: 5 }, figure: 'Figure 3',
//     x: { label: 'Cost ($) ↓', min: 0, max: 2000, ticks: ['0', '1,000', '2,000'] },
//     y: { label: 'Score ↑', min: 0, max: 60, ticks: ['0', '30', '60'] },
//     points: [{ name: 'Pi', x: '1,339', y: '44.833', who: 'base', at: t1 }, { name: 'Ours', x: '894', y: '42.003', who: 'ours', at: t2, pos: 'l' }] });
// 雷达最小示例：
//   radar(scr, { box, a, b, title, cond, src: { ref: 'Figure 4', p: 7 }, figure: 'Figure 4',
//     axes: [{ name: 'Math', max: '100' }, { name: 'Code', max: '100' }, { name: 'QA', max: '100' }],
//     series: [{ name: 'Base', who: 'base', vals: ['61.2', '40.0', '55.1'], at: t1 }, { name: 'Ours', who: 'ours', vals: ['70.4', '52.3', '58.0'], at: t2 }] });
//   护栏：轴从 0（或原图的起点 + why）；同一把尺用原图的 max；多边形只从中心长出一次。
import { S, A, vis, el, sv, on, p, ease, lerp } from '../core.js';
import { CH, FS, colorOf, rgba, num, need, guardBase, chartFrame, label, numHtml, popAt } from './chart-core.js';

function frameOf(scr, spec, what) {
  need(spec.figure && /^(Figure|Fig\.|图)/.test(spec.figure), `${what}: 只在原图就是${what === 'scatter' ? '散点' : '雷达'}图时用，figure 写原图编号（如 'Figure 3'）`);
  if (!spec.into) guardBase(spec, what);
  const F = spec.into || chartFrame(scr, spec);
  return { F, a: spec.into ? F.a : spec.a, b: spec.into ? F.b : spec.b, area: spec.area || [44, F.head, F.w - 88, F.h - F.head - 34] };
}

export function scatter(scr, spec) {
  const { F, a, b, area: [ax, ay, aw, ah] } = frameOf(scr, spec, 'scatter'), { card } = F;
  for (const [k, Ax] of [['x', spec.x], ['y', spec.y]]) {
    need(Ax.scale !== 'log' || Ax.why, `scatter: ${k} 对数轴必须写 why`);
    need(Ax.scale === 'log' || Ax.min === 0 || Ax.why, `scatter: ${k} 轴不从 0 起必须写 why（照原图）`);
  }
  const L = ax + 100, R = ax + aw - 40, T = ay + 30, Bt = ay + ah - 80;
  const m = (Ax, v, lo, hi) => { const f = Ax.scale === 'log' ? Math.log10 : (q => q); return lerp(lo, hi, (f(v) - f(Ax.min)) / (f(Ax.max) - f(Ax.min))); };
  const xp = v => m(spec.x, v, L, R), yp = v => m(spec.y, v, Bt, T);
  const svg = sv('svg', { width: F.w, height: F.h }, card);
  Object.assign(svg.style, { position: 'absolute', left: '0', top: '0', overflow: 'visible' });
  const fade = [];
  sv('line', { x1: L, y1: Bt, x2: R, y2: Bt, stroke: CH.axis, 'stroke-width': 2 }, svg);
  sv('line', { x1: L, y1: Bt, x2: L, y2: T, stroke: CH.axis, 'stroke-width': 2 }, svg);
  for (const tk of spec.y.ticks || []) { const y = yp(num(tk)); sv('line', { x1: L, y1: y, x2: R, y2: y, stroke: CH.grid, 'stroke-width': 1.5 }, svg); fade.push(label(card, tk, L - 12, y, 'rc', { font: `600 ${FS.tick}px/1 GNum`, color: CH.mute })); }
  for (const tk of spec.x.ticks || []) { const x = xp(num(tk)); sv('line', { x1: x, y1: Bt, x2: x, y2: T, stroke: CH.grid, 'stroke-width': 1.5 }, svg); fade.push(label(card, tk, x, Bt + 14, 'tc', { font: `600 ${FS.tick}px/1 GNum`, color: CH.mute })); }
  fade.push(label(card, spec.x.label, (L + R) / 2, Bt + 48, 'tc', { font: `600 ${FS.tick}px/1 GSans`, color: CH.mute }));
  const yl = label(card, spec.y.label, L - 72, (T + Bt) / 2, 'cc', { font: `600 ${FS.tick}px/1 GSans`, color: CH.mute });
  yl.dataset.base += ' rotate(-90deg)'; yl.style.transform = yl.dataset.base; fade.push(yl);
  const t0 = Math.min(...spec.points.map(q => q.at)) - 0.4;
  on(t => { vis(svg, Math.min(p(t, t0, t0 + 0.4), 1 - p(t, b - 0.45, b))); for (const f of fade) popAt(f, t, t0, b, { base: f.dataset.base }); });
  const POS = { r: [22, 0, 'lc'], l: [-22, 0, 'rc'], t: [0, -22, 'bc'], b: [0, 22, 'tc'] };
  for (const q of spec.points) {
    const x = xp(num(q.x)), y = yp(num(q.y)), c = colorOf(q.who), r = q.who === 'ours' ? 15 : 12;
    const halo = q.who === 'ours' ? sv('circle', { cx: x, cy: y, r: r * 2.2, fill: rgba(c, 0.22) }, svg) : null;
    const dot = sv('circle', { cx: x, cy: y, r, fill: c, stroke: 'rgba(255,255,255,.7)', 'stroke-width': 2 }, svg);
    const [dx, dy, an] = POS[q.pos || 'r'];
    const lb = label(card, `<div style="font:${q.who === 'ours' ? 700 : 600} ${FS.label}px/1.1 GSans;color:${q.who === 'ours' ? '#fff' : CH.mute}">${q.name}</div>`
      + (q.show !== false ? `<div style="font:600 ${FS.tick}px/1.2 GNum;color:${CH.faint};margin-top:4px">${q.x} · ${q.y}</div>` : ''), x + dx, y + dy, an);
    on(t => {
      const u = p(t, q.at, q.at + 0.45, ease.outQuart), out = 1 - p(t, b - 0.45, b);
      for (const e of [dot, halo]) if (e) { vis(e, Math.min(u > 0 ? 1 : 0, out)); A(e, 'r', ((e === halo ? r * 2.2 : r) * u).toFixed(2)); }
      popAt(lb, t, q.at + 0.2, b, { base: lb.dataset.base });
    });
  }
  return { card, xp, yp };
}

export function radar(scr, spec) {
  const { F, a, b, area: [ax, ay, aw, ah] } = frameOf(scr, spec, 'radar'), { card } = F;
  const N = spec.axes.length;
  need(N >= 3, 'radar: 至少 3 个轴');
  for (const Ax of spec.axes) need(Ax.min == null || num(Ax.min) === 0 || Ax.why, `radar: 轴 ${Ax.name} 不从 0 起必须写 why`);
  const cx = ax + aw * 0.42, cy = ay + ah / 2 + 10, Rr = Math.min(aw * 0.34, ah / 2 - 60);
  const ang = i => -Math.PI / 2 + i * 2 * Math.PI / N;
  const pt = (i, f) => [cx + Math.cos(ang(i)) * Rr * f, cy + Math.sin(ang(i)) * Rr * f];
  const svg = sv('svg', { width: F.w, height: F.h }, card);
  Object.assign(svg.style, { position: 'absolute', left: '0', top: '0', overflow: 'visible' });
  const fade = [];
  for (const f of [0.25, 0.5, 0.75, 1]) sv('polygon', { points: spec.axes.map((_, i) => pt(i, f).join(',')).join(' '), fill: 'none', stroke: f === 1 ? CH.axis : CH.grid, 'stroke-width': f === 1 ? 2 : 1.5 }, svg);
  spec.axes.forEach((Ax, i) => {
    const [x, y] = pt(i, 1), [lx, ly] = pt(i, 1.13);
    sv('line', { x1: cx, y1: cy, x2: x, y2: y, stroke: CH.grid, 'stroke-width': 1.5 }, svg);
    const c = Math.cos(ang(i)), an = Math.abs(c) < 0.3 ? (Math.sin(ang(i)) < 0 ? 'bc' : 'tc') : c > 0 ? 'lc' : 'rc';
    fade.push(label(card, `${Ax.name}<span style="font:600 ${FS.tick - 2}px GNum;color:${CH.faint};margin-left:8px">0–${Ax.max}</span>`, lx, ly, an, { font: `650 ${FS.tick}px/1 GSans`, color: CH.mute }));
  });
  const lg = el('div', '', card, { position: 'absolute', left: ax + aw * 0.8 + 'px', top: cy - 60 + 'px', display: 'flex', flexDirection: 'column', gap: '18px', font: `650 ${FS.label}px/1 GSans`, color: CH.mute });
  lg.innerHTML = spec.series.map(s => `<span style="display:flex;align-items:center;gap:12px;${s.who === 'ours' ? 'color:#fff' : ''}"><i style="width:18px;height:18px;border-radius:5px;background:${colorOf(s.who)}"></i>${s.name}</span>`).join('');
  lg.dataset.base = ''; fade.push(lg);
  const t0 = Math.min(...spec.series.map(s => s.at)) - 0.4;
  on(t => { vis(svg, Math.min(p(t, t0, t0 + 0.4), 1 - p(t, b - 0.45, b))); for (const f of fade) popAt(f, t, t0, b, { base: f.dataset.base }); });
  for (const s of spec.series) {
    need(s.vals.length === N, `radar: ${s.name} 的值个数和轴数不一致`);
    const fr = s.vals.map((v, i) => (num(v) - (spec.axes[i].min ? num(spec.axes[i].min) : 0)) / (num(spec.axes[i].max) - (spec.axes[i].min ? num(spec.axes[i].min) : 0)));
    const c = colorOf(s.who);
    const poly = sv('polygon', { fill: rgba(c, s.who === 'ours' ? 0.28 : 0.16), stroke: c, 'stroke-width': s.who === 'ours' ? 4 : 3, 'stroke-linejoin': 'round' }, svg);
    on(t => {
      const u = p(t, s.at, s.at + 0.8, ease.outQuart), out = 1 - p(t, b - 0.45, b);
      vis(poly, Math.min(u > 0 ? 1 : 0, out));
      if (u > 0) A(poly, 'points', fr.map((f, i) => pt(i, f * u).map(v => v.toFixed(1)).join(',')).join(' '));
    });
  }
  return { card };
}
