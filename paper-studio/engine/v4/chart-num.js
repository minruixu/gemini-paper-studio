// v4 图表实验室 · 大号主数字（可从原文 / 原表的位置飞出放大）、范围条、前后数字对。
//
// 最小示例（结论里的范围数字，从原文那一行飞出，下面画 0–20% 的范围条）：
//   const C12 = await tableCrop(scr, { base, n: 12, clip: [60, 150, 535, 200], box: [180, 150, 1560], a, b, src: { ref: '§5 Conclusion', p: 12 },
//     marks: [{ find: 'model performance by 5.3–12.8%', at: t1 }] });
//   bigNumber(scr, { box: [110, 360, 830, 520], a, b, at: t2, text: '5.3–12.8%', caption: '模型性能提升', kind: 'rel',
//     cond: 'EdgeBench · best-performing candidates', src: { ref: '§5 Conclusion', p: 12 }, from: C12.from('5.3–12.8%', t2 - 0.1),
//     range: { min: '0', max: '20', lo: '5.3', hi: '12.8', unit: '%', ticks: ['0', '10', '20'] },
//     checks: [{ kind: 'rel', text: '5.3%', from: '44.833', to: '47.208', said: 'Table 2 GPT-5.6 Sol' }] });
//
// bigNumber spec：box [x,y,w,h]（自带玻璃块）或 into F + area · *a *b · *at · *text（原文字符串，逐字）· px 132（≥96）· who 'ours'
//   *caption 这个数是什么 · *kind 'rel' 相对 | 'pp' 百分点 | 'ratio' 占比 | 'abs' 绝对值 / 差值 | 'count' 计数 · *cond · *src
//   from（飞入）· range { min, max, lo, hi, unit, ticks, at }（线性、从 min 起；lo / hi 必须在 text 里）
//   checks[]（加载时复算，不上屏）：{ kind, text, from, to, said }
// numPair spec：box 或 into + area · *a *b · *cond · *src · caption · left / right { text, name, who, at, from } · px 96
//   · delta { kind, text, said, at, cap }（复算 left -> right）。中间一支箭头，读作「从 … 到 …」。
import { S, A, vis, el, sv, on, p, ease, lerp } from '../core.js';
import { glassPanel } from '../glass.js';
import { CH, FS, colorOf, rgba, num, need, checkDelta, KIND_CAP, cardEnv, applyCard, label, numHtml, popAt, grow, flyNum, srcTag } from './chart-core.js';

const KIND_TXT = { ...KIND_CAP, abs: '绝对值', count: '计数' };
const estW = (s, px) => String(s).length * px * 0.6;

function tile(scr, spec) {
  if (spec.into) {
    const F = spec.into, [x, y, w, h] = spec.area;
    const host = el('div', '', F.card, { position: 'absolute', left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
    return { host, sx: F.x + x, sy: F.y + y, w, h, a: F.a, b: F.b, src: F.src };
  }
  const [x, y, w, h] = spec.box;
  const host = glassPanel(scr, [x, y, w, h], { r: 34, tone: 'dark', edge: 16, bezel: 30, blur: 16, sat: 1.6 });
  on(t => applyCard(host, cardEnv(t, spec.a, spec.b)));
  return { host, sx: x, sy: y, w, h, a: spec.a, b: spec.b, own: true };
}

export function bigNumber(scr, spec) {
  need(spec.src && spec.src.ref && spec.src.p != null, 'bigNumber: 缺出处 src');
  need(spec.cond, 'bigNumber: 缺条件 cond');
  need(spec.caption, 'bigNumber: 缺 caption（这个数是什么）');
  need(spec.kind in KIND_TXT, 'bigNumber: kind 必须是 rel / pp / ratio / abs / count（百分点和相对百分比不混）');
  const PX = spec.px ?? 132;
  need(PX >= 96, 'bigNumber: 主数字字号不小于 96');
  for (const c of spec.checks || []) { need(c.said, 'bigNumber.checks: 每条复算要写 said（出处）'); checkDelta(c.kind, c.text, num(c.from), num(c.to), `bigNumber ${spec.text}`); }
  const T = tile(scr, spec), { host, w, h } = T, a = T.a, b = T.b;
  need(b - a >= 4, `bigNumber: 停留不足 4 秒`);
  const pad = 44, color = colorOf(spec.who || 'ours');
  const cap = label(host, `${spec.caption}<span style="font:650 ${FS.cap}px/1 GSans;color:#d0d5dd;margin-left:14px;padding:7px 14px;border-radius:999px;background:rgba(255,255,255,.10)">${KIND_TXT[spec.kind]}</span>`,
    pad, 40, 'lt', { font: `700 ${FS.panel + 2}px/1.2 GSans`, color: CH.ink });
  const ny = 104;
  const nl = label(host, numHtml(spec.text, PX, color, 760), pad, ny, 'lt', { textShadow: `0 0 40px ${rgba(color.startsWith('#') ? color : '#ffffff', 0.35)}` });
  const fly = spec.from ? flyNum(scr, spec.text, spec.from, { x: T.sx + pad, y: T.sy + ny, anchor: 'lt' }, PX, color) : null;
  const cond = label(host, spec.cond, pad, h - 84, 'lt', { font: `550 ${FS.cap}px/1.3 GSans`, color: CH.mute, whiteSpace: 'normal', width: (w - 2 * pad) + 'px' });   // 顶对齐：并排的两张卡第一行对齐
  const sameSrc = spec.srcShown || (spec.into && spec.into.src && spec.into.src.ref === spec.src.ref);   // 同一屏已有同一出处的角标就不重复贴
  const tag = sameSrc ? null : srcTag(host, spec.src, { right: 28, top: 30 });
  const parts = [];
  if (spec.range) {
    const R = spec.range, lo = num(R.lo), hi = num(R.hi), mn = num(R.min), mx = num(R.max);
    need(spec.text.includes(R.lo) && spec.text.includes(R.hi), 'bigNumber.range: lo / hi 必须是 text 里的数');
    need(mn === 0 || R.why, 'bigNumber.range: 轴不从 0 起必须写 why');
    const ry = Math.min(h - 150, ny + PX + 70), x0 = pad + 10, x1 = w - pad - 30, xOf = v => lerp(x0, x1, (v - mn) / (mx - mn));
    const axis = el('div', '', host, { position: 'absolute', left: x0 + 'px', top: ry + 'px', width: (x1 - x0) + 'px', height: '10px', borderRadius: '5px', background: 'rgba(255,255,255,.10)' });
    const band = el('div', '', host, { position: 'absolute', left: xOf(lo) + 'px', top: ry - 4 + 'px', height: '18px', borderRadius: '9px', background: `linear-gradient(90deg, ${rgba(color, 0.75)}, ${color})`, boxShadow: `0 0 24px ${rgba(color, 0.45)}` });
    parts.push(axis);
    for (const tk of R.ticks || [R.min, R.max]) parts.push(label(host, tk + (R.unit || ''), xOf(num(tk)), ry + 26, 'tc', { font: `600 ${FS.tick}px/1 GNum`, color: CH.faint }));
    const ends = [[R.lo, lo], [R.hi, hi]].map(([s, v]) => label(host, s + (R.unit || ''), xOf(v), ry - 14, 'bc', { font: `700 ${FS.cap}px/1 GNum`, color: '#fff' }));
    const at = R.at ?? spec.at + 0.6;
    on(t => {
      const g = grow(t, at, 0.7), out = 1 - p(t, b - 0.45, b);
      vis(band, Math.min(g > 0 ? 1 : 0, out));
      if (g > 0) { S(band, 'width', ((xOf(hi) - xOf(lo)) * g).toFixed(2) + 'px'); }
      for (const e of ends) popAt(e, t, at + 0.45, b, { base: e.dataset.base });
    });
  }
  on(t => {
    // 卡片先进场、数字后到时：标题先以 35% 预显，说到时再点亮（并排的第二张卡不会是一块空玻璃）
    const capAt = spec.capAt ?? spec.at - 0.3, early = T.own && capAt - a > 0.6;
    const cv = popAt(cap, t, early ? a + 0.1 : capAt, b, { base: cap.dataset.base });
    if (early && cv > 0) S(cap, 'opacity', (cv * (0.35 + 0.65 * p(t, capAt, capAt + 0.4))).toFixed(3));
    popAt(nl, t, fly ? fly.land : spec.at, b, { base: nl.dataset.base, dur: fly ? 0.01 : 0.45 });
    popAt(cond, t, spec.capAt ?? spec.at - 0.3, b, { base: cond.dataset.base });
    if (!T.own && tag) popAt(tag, t, spec.at - 0.3, b);
    for (const q of parts) popAt(q, t, (spec.range.at ?? spec.at + 0.6) - 0.2, b, { base: q.dataset.base || '' });
  });
  return { host, land: fly ? fly.land : spec.at };
}

export function numPair(scr, spec) {
  need(spec.src && spec.src.ref && spec.src.p != null, 'numPair: 缺出处 src');
  need(spec.cond, 'numPair: 缺条件 cond');
  const L = spec.left, R = spec.right, PX = spec.px ?? 96;
  need(PX >= 56, 'numPair: 字号不小于 56');
  if (spec.delta) { need(spec.delta.said, 'numPair.delta: 缺 said'); checkDelta(spec.delta.kind, spec.delta.text, num(L.text), num(R.text), 'numPair'); }
  const T = tile(scr, spec), { host, w, h } = T, b = T.b;
  const pad = 44;
  const top = T.own ? 34 : 6;
  const cap = label(host, (spec.caption ? `<b style="font-weight:700;color:${CH.ink};margin-right:14px">${spec.caption}</b>` : '') + spec.cond, pad, top, 'lt', { font: `550 ${FS.cap}px/1.2 GSans`, color: CH.mute });
  const cy = top + 40 + PX * 0.55;
  const lx = pad, ax0 = spec.arrow ? spec.arrow[0] : w * 0.40, ax1 = spec.arrow ? spec.arrow[1] : w * 0.53, rx = spec.rightX ?? w * 0.58;
  const mk = (S0, x) => {
    const c = colorOf(S0.who || 'base');
    const n = label(host, numHtml(S0.text, PX, S0.who === 'ours' ? c : CH.ink, 760), x, cy, 'lc');
    const side = spec.nameSide === 'right';   // 名字放在数字右边（矮条带里用）还是下面
    const nm = label(host, S0.name, side ? x + estW(S0.text, PX) + 22 : x, side ? cy : cy + PX * 0.5 + 8, side ? 'lc' : 'lt', { font: `${S0.who === 'ours' ? 700 : 600} ${FS.cap}px/1.2 GSans`, color: S0.who === 'ours' ? '#fff' : CH.mute });
    const fly = S0.from ? flyNum(scr, S0.text, S0.from, { x: T.sx + x, y: T.sy + cy, anchor: 'lc' }, PX, S0.who === 'ours' ? c : CH.ink) : null;
    return { n, nm, fly, at: S0.at };
  };
  const SA = mk(L, lx), SB = mk(R, rx);
  const arrow = sv('svg', { width: ax1 - ax0 + 20, height: 40, viewBox: `0 0 ${ax1 - ax0 + 20} 40` }, host);
  Object.assign(arrow.style, { position: 'absolute', left: ax0 + 'px', top: cy - 20 + 'px', overflow: 'visible' });
  const ln = sv('path', { d: `M4 20 H${ax1 - ax0 - 4}`, stroke: 'rgba(255,255,255,.75)', 'stroke-width': 4, 'stroke-linecap': 'round', fill: 'none', pathLength: 100, 'stroke-dasharray': 100 }, arrow);
  const hd = sv('path', { d: `M${ax1 - ax0 - 18} 8 L${ax1 - ax0 + 2} 20 L${ax1 - ax0 - 18} 32`, stroke: 'rgba(255,255,255,.75)', 'stroke-width': 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', fill: 'none' }, arrow);
  const tag = spec.into && spec.into.src && spec.into.src.ref === spec.src.ref ? null : srcTag(host, spec.src, { right: 28, top: 28 });
  const dl = spec.delta ? label(host, `${numHtml(spec.delta.text, FS.key, colorOf('ours'))}<div style="font:600 ${FS.tick}px/1.2 GSans;color:${CH.mute};margin-top:6px">${spec.delta.cap || ''} · ${KIND_CAP[spec.delta.kind]}</div>`, w - pad, cy, 'rc', { textAlign: 'right' }) : null;
  on(t => {
    popAt(cap, t, Math.min(SA.at, SB.at) - 0.3, b, { base: cap.dataset.base });
    if (!T.own && tag) popAt(tag, t, Math.min(SA.at, SB.at) - 0.3, b);
    for (const S0 of [SA, SB]) { popAt(S0.n, t, S0.fly ? S0.fly.land : S0.at, b, { base: S0.n.dataset.base, dur: S0.fly ? 0.01 : 0.45 }); popAt(S0.nm, t, S0.at, b, { base: S0.nm.dataset.base }); }
    const u = p(t, SB.at - 0.45, SB.at - 0.05, ease.out), out = 1 - p(t, b - 0.45, b);
    vis(arrow, Math.min(u > 0 ? 1 : 0, out)); A(ln, 'stroke-dashoffset', (100 * (1 - u)).toFixed(1)); vis(hd, u >= 0.95 ? 1 : 0);
    if (dl) popAt(dl, t, spec.delta.at, b, { base: dl.dataset.base });
  });
  return { host };
}
