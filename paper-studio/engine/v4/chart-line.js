// v4 图表实验室 · 折线 / 阶梯线（迭代、轮次、时间曲线）。曲线只「描出来」一次，是揭示结果，不是实验回放。
//
// 最小示例（原图是对数轴、越往上越好的阶梯线；点取自原图矢量路径，见 upgrade-v4/chart/trace_curve.py）：
//   lineChart(scr, { into: F, area: [44, 118, 900, 640],            // 或者自带卡片：box / a / b / title / cond / src
//     x: { label: 'Cumulative time (min)', min: 0, max: 120, ticks: ['0', '30', '60', '90', '120'] },
//     y: { label: 'Cycles ↓ (log scale)', scale: 'log', min: 700, max: 200000, invert: true,
//          ticks: [['1k', 1000], ['10k', 10000], ['100k', 100000]], why: '原图 Figure 5(b) 是对数轴、向上为好' },
//     series: [{ name: '20 workers [SoL-Pi]', who: 'ours', pts: [[0, 147700], ...], at: t0, dur: 1.6 }],
//     note: '曲线取自原图矢量路径' });
//
// spec：x / y = { label, min, max, ticks: ['30', ...] 或 [['1k', 1000], ...], scale 'lin'|'log', invert, why }
//   护栏：对数轴、倒置轴、线性轴不从 0 起，都必须写 why（照原图），屏上在轴旁注明。点必须是原文 / 原图的值。
//   series[]: { name, who, pts [[x, y], ...], at, dur 1.6, dash, width 4, end: { text: '1,127', at }（终点数值，原文字符串） }
//   legend: true（默认，左上图例）· note: 屏上左下小字（数据来源说明）
import { S, A, vis, el, sv, on, p, ease, lerp } from '../core.js';
import { CH, FS, colorOf, rgba, num, need, guardBase, chartFrame, label, numHtml, popAt } from './chart-core.js';
const mixHex = (a, b, u) => { const f = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const A = f(a), B = f(b); return '#' + A.map((x, i) => Math.round(x + (B[i] - x) * u).toString(16).padStart(2, '0')).join(''); };

const tickOf = tk => (Array.isArray(tk) ? tk : [tk, num(tk)]);

export function lineChart(scr, spec) {
  if (!spec.into) guardBase(spec, 'lineChart');
  const F = spec.into || chartFrame(scr, spec), { card } = F;
  const A0 = spec.into ? F.a : spec.a, B0 = spec.into ? F.b : spec.b;
  const [ax, ay, aw, ah] = spec.area || [44, F.head, F.w - 88, F.h - F.head - 34];
  const X = spec.x, Y = spec.y;
  for (const [k, Ax] of [['x', X], ['y', Y]]) {
    need(Ax && Ax.max != null && Ax.min != null, `lineChart: 缺 ${k}.min / ${k}.max`);
    need(Ax.scale !== 'log' || Ax.why, `lineChart: ${k} 轴是对数轴，必须写 why（照原图）`);
    need(!Ax.invert || Ax.why, `lineChart: ${k} 轴倒置，必须写 why（照原图）`);
    need(Ax.scale === 'log' || Ax.min === 0 || Ax.why, `lineChart: ${k} 轴不从 0 起，必须写 why（照原图）`);
  }
  // 绘图区（留出左侧 y 刻度、底部 x 刻度和轴名、顶部图例）
  const nLeg = spec.legend === false ? 0 : (spec.legendRows ?? spec.series.length);
  const whyH = Y.why ? 36 : 0;   // 轴的说明（对数 / 倒置 / 非 0 起）放在图例下面一行
  const L = ax + 96, R = ax + aw - 20, T = ay + 20 + nLeg * 34 + whyH + (nLeg || whyH ? 24 : 0), Bt = ay + ah - 84;
  const map = (Ax, v, a, b) => {
    const f = Ax.scale === 'log' ? Math.log10 : (q => q);
    let u = (f(v) - f(Ax.min)) / (f(Ax.max) - f(Ax.min));
    if (Ax.invert) u = 1 - u;
    return lerp(a, b, u);
  };
  const xp = v => map(X, v, L, R), yp = v => map(Y, v, Bt, T);
  const fade = [];
  const svg = sv('svg', { width: F.w, height: F.h, viewBox: `0 0 ${F.w} ${F.h}` }, card);
  Object.assign(svg.style, { position: 'absolute', left: '0', top: '0', overflow: 'visible' });
  const gAxis = sv('g', {}, svg);
  sv('line', { x1: L, y1: Bt, x2: R, y2: Bt, stroke: CH.axis, 'stroke-width': 2 }, gAxis);
  sv('line', { x1: L, y1: Bt, x2: L, y2: T - 10, stroke: CH.axis, 'stroke-width': 2 }, gAxis);
  for (const tk of Y.ticks || []) {
    const [txt, v] = tickOf(tk), y = yp(v);
    sv('line', { x1: L, y1: y, x2: R, y2: y, stroke: CH.grid, 'stroke-width': 1.5 }, gAxis);
    fade.push(label(card, txt, L - 12, y, 'rc', { font: `600 ${FS.tick}px/1 GNum`, color: CH.mute }));
  }
  for (const tk of X.ticks || []) {
    const [txt, v] = tickOf(tk), x = xp(v);
    sv('line', { x1: x, y1: Bt, x2: x, y2: Bt + 8, stroke: CH.axis, 'stroke-width': 2 }, gAxis);
    fade.push(label(card, txt, x, Bt + 14, 'tc', { font: `600 ${FS.tick}px/1 GNum`, color: CH.mute }));
  }
  fade.push(label(card, X.label + (X.why ? `<span style="opacity:.7;margin-left:10px">${X.why}</span>` : ''), R, Bt + 50, 'rt', { font: `600 ${FS.tick}px/1 GSans`, color: CH.mute }));
  const yl = label(card, Y.label, L - 70, (T + Bt) / 2, 'cc', { font: `600 ${FS.tick}px/1 GSans`, color: CH.mute });
  yl.dataset.base += ' rotate(-90deg)'; yl.style.transform = yl.dataset.base; fade.push(yl);
  if (Y.why) fade.push(label(card, '↕ ' + Y.why, L, ay + 4 + nLeg * 34 + 8, 'lt', { font: `600 ${FS.tick}px/1.2 GSans`, color: 'rgba(255,255,255,.8)' }));
  if (spec.note) fade.push(label(card, spec.note, L - 70, Bt + 50, 'lt', { font: `550 ${FS.tick}px/1 GSans`, color: 'rgba(255,255,255,.78)' }));
  if (spec.legend !== false) {
    const lg = el('div', '', card, { position: 'absolute', left: L + 'px', top: ay + 4 + 'px', display: 'flex', flexDirection: nLeg < spec.series.length ? 'row' : 'column', flexWrap: 'wrap', gap: '10px 30px', font: `600 ${FS.tick}px/1.2 GSans`, color: CH.mute });
    lg.innerHTML = spec.series.map(s => `<span style="display:flex;align-items:center;gap:10px;${s.who === 'ours' ? 'color:#fff;font-weight:700' : ''}"><i style="width:30px;height:0;border-top:${s.width ?? 4}px ${s.dash ? 'dashed' : 'solid'} ${s.who === 'ours' ? colorOf(s.who) : mixHex(colorOf(s.who), '#ffffff', 0.32)}"></i>${s.name}${s.sub ? `<span style="opacity:.62;font-weight:550;margin-left:8px">${s.sub}</span>` : ''}</span>`).join('');
    fade.push(lg);
  }
  const t0 = spec.at ?? Math.min(...spec.series.map(s => s.at)) - 0.4;
  on(t => { vis(svg, Math.min(p(t, t0, t0 + 0.4), 1 - p(t, B0 - 0.45, B0))); for (const f of fade) popAt(f, t, t0, B0, { base: f.dataset.base || '' }); });

  // 曲线：pathLength 归一，dashoffset 描线一次
  // 画的顺序和图例相反：图例第一条（通常是本文）最后画、压在最上面
  for (const s of spec.series.slice().reverse()) {
    need(s.pts && s.pts.length >= 2, `lineChart: ${s.name} 点数不足`);
    need(s.pts.every(([x, y]) => typeof x === 'number' && typeof y === 'number'), `lineChart: ${s.name} 点必须是数字（原文 / 原图的值）`);
    const d = s.pts.map(([x, y], i) => `${i ? 'L' : 'M'}${xp(x).toFixed(2)},${yp(y).toFixed(2)}`).join('');
    const c0 = colorOf(s.who), c = s.who === 'ours' || !c0.startsWith('#') ? c0 : mixHex(c0, '#ffffff', 0.32), w = s.width ?? (s.who === 'ours' ? 5 : 4);   // 细线比柱子需要更高的对比度：基线提亮 32%
    const glow = s.who === 'ours' ? sv('path', { d, fill: 'none', stroke: rgba(c, 0.22), 'stroke-width': w * 1.9, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', pathLength: 1000, 'stroke-dasharray': 1000, filter: '' }, svg) : null;
    const path = sv('path', { d, fill: 'none', stroke: c, 'stroke-width': w, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', pathLength: 1000, 'stroke-dasharray': s.dash ? '10 8' : 1000 }, svg);
    if (s.dash) path.setAttribute('stroke-dasharray', '1000');   // 虚线系列：先描完再换虚线
    const [ex, ey] = s.pts[s.pts.length - 1];
    const dot = sv('circle', { cx: xp(ex), cy: yp(ey), r: w * 1.6, fill: c, stroke: 'rgba(0,0,0,.4)', 'stroke-width': 1.5 }, svg);
    const endL = s.end ? label(card, numHtml(s.end.text, FS.key, s.who === 'ours' ? c : CH.ink), xp(ex) + 18, yp(ey) + (s.end.dy || 0), 'lc') : null;
    const dur = s.dur ?? 1.6;
    on(t => {
      const u = p(t, s.at, s.at + dur, ease.inOut), out = 1 - p(t, B0 - 0.45, B0);
      for (const q of [path, glow]) if (q) { vis(q, Math.min(u > 0 ? 1 : 0, out)); A(q, 'stroke-dashoffset', (1000 * (1 - u)).toFixed(1)); }
      if (s.dash) A(path, 'stroke-dasharray', u >= 1 ? '10 8' : '1000');
      vis(dot, Math.min(p(t, s.at + dur - 0.1, s.at + dur + 0.2), out));
      if (endL) popAt(endL, t, s.end.at ?? s.at + dur, B0, { base: endL.dataset.base });
    });
  }
  return { card, xp, yp, frame: F };
}
