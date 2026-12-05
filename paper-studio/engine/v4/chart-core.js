// v4 图表实验室 · 公共部分：配色、数字解析、数据护栏、图框（玻璃卡 + 标题 + 条件 + 出处角标）、入场 / 出现。
// 所有组件只在屏幕层 scr 上画（不跟世界相机走），每一帧只由 t 决定。用法见 engine/v4/图表速查.md。
//
// 护栏（加载时检查，不过就抛错 = 加载检查失败，和找不到口播锚点一样）：
//   · 每个图必须有 src {ref:'Table 1', p:6}，屏上右上角显示「Table 1 · p.6」。
//   · 每个图必须有 cond（模型、设置、基准），每个面板必须有 unit；它们和数字一起上屏。
//   · 数值一律写成原文字符串（'1,339'、'44.833'、'$60.11'），屏上逐字显示；只为算柱长才解析。
//   · 柱子从 0 起；原图不是从 0 起时必须写 axisFrom: {v, why:'原图如此'}，屏上标「轴从 X 起（同原图）」。
//   · 差值 delta 必须写 kind：'rel' 相对百分比 / 'pp' 百分点 / 'ratio' 占比 / 'abs' 绝对差，
//     必须写 said（原文那句话）；能从图里两根柱子算出来的，加载时逐一复算，和原文数字对不上就抛错。
//   · 数字直接出现（淡入 + 上移 + 去模糊），永远不滚动计数；柱子、曲线只「生长」一次，不回弹不晃。
import { S, vis, el, on, p, ease, clamp, lerp } from '../core.js';
import { glassPanel } from '../glass.js';
import { APPLE } from '../glassui.js';

// ------------------------------------------------------------------ 颜色：同一概念同一种颜色
export const CH = {
  ours: APPLE.teal,          // 本文方法（每篇在 film 开头用 chartTheme({ ours: APPLE.xxx, part: … }) 换成 plan.md 的主色）
  part: '#5aa6ad',           // 本文方法的组成部分（单个机制、消融行）：主色的灰调，仍读作「本文」
  base: '#b8bfcc',           // 主要基线（论文直接对比的那个，差值的参照）：亮灰
  base2: '#5c6271',          // 其他基线 / 原生 harness：暗灰，和 base 拉开
  base3: '#454a57',
  baseN: '#8a92a3',          // 一张图里没有差值参照时，所有基线统一用这个中灰（bars 自动切换）
  other: APPLE.indigo,       // 论文另一个明确的概念（比如 held-out），按 plan.md 语义色表用
  read: APPLE.blue,          // 正在读的表头 / 列
  ink: '#f4f6fa', mute: 'rgba(232,236,245,.66)', faint: 'rgba(232,236,245,.42)',
  grid: 'rgba(255,255,255,.09)', axis: 'rgba(255,255,255,.38)',
};
/** 每篇开头调一次：chartTheme({ ours: APPLE.green }) —— 颜色从 glassui 的 APPLE 取，不随手写 */
export function chartTheme(o) { Object.assign(CH, o); }
export const colorOf = who => CH[who] || who || CH.base;
export function rgba(hex, a) {
  const h = String(hex).replace('#', '');
  return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${a})`;
}
export function mix(hexA, hexB, u) {
  const f = h => { h = h.replace('#', ''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
  const a = f(hexA), b = f(hexB);
  return `rgb(${a.map((x, i) => Math.round(lerp(x, b[i], u))).join(',')})`;
}

// ------------------------------------------------------------------ 字号（屏上像素，04-视觉底线 §3）
export const FS = { key: 56, big: 120, title: 40, panel: 30, label: 26, cap: 24, tick: 22, src: 20 };

// ------------------------------------------------------------------ 数字
const NUMRE = /^[+\-−–]?\s?\$?\s?[\d,]*\.?\d+\s?(%|B|M|K|k|x|×)?$/;
/** '1,339' / '$60.11' / '−49.0%' / '44.833' -> number（只用来算长度；屏上永远显示原字符串） */
export function num(s) {
  if (typeof s === 'number') throw new Error(`[chart] 数值请写成原文字符串（逐字抄表），收到数字 ${s}`);
  const t = String(s).trim();
  if (!NUMRE.test(t)) throw new Error(`[chart] 看不懂的数值 "${s}"（只收原文写法：1,339 / $60.11 / 44.833 / −49.0%）`);
  const neg = /^[\-−–]/.test(t);
  const v = parseFloat(t.replace(/[^\d.]/g, ''));
  return neg ? -v : v;
}
export const decimals = s => { const m = String(s).match(/\.(\d+)/); return m ? m[1].length : 0; };

// ------------------------------------------------------------------ 护栏
export const need = (ok, msg) => { if (!ok) throw new Error('[chart 护栏] ' + msg); };
export function guardBase(spec, what) {
  need(spec.src && spec.src.ref && spec.src.p != null, `${what}: 缺出处 src {ref:'Table N' | 'Figure N', p:页码}`);
  need(typeof spec.cond === 'string' && spec.cond.trim(), `${what}: 缺条件 cond（模型、设置、基准，跟着数字上屏）`);
  need(spec.a != null && spec.b != null && spec.b - spec.a >= 4, `${what}: 停留不足 4 秒（a=${spec.a}, b=${spec.b}）`);
}
/**
 * 差值复算：kind 'rel' (to−from)/from、'ratio' to/from、'pp' to−from（两个都是 % 才行）、'abs' to−from。
 * text 是原文写法（'−49.0%' / '93.7%' / '+2.4' …）；允许误差 = 末位半个单位 + 0.1 个末位（原文可能用未四舍五入的值算）。
 */
export function checkDelta(kind, text, from, to, ctx = '') {
  const want = num(text), dec = decimals(text), tol = 0.6 * 10 ** -dec + 1e-9;
  let got;
  if (kind === 'rel') got = (to - from) / from * 100;
  else if (kind === 'ratio') got = to / from * 100;
  else if (kind === 'pp' || kind === 'abs') got = to - from;
  else throw new Error(`[chart 护栏] ${ctx}: delta.kind 只能是 rel / pp / ratio / abs，收到 ${kind}`);
  const signed = /^[+\-−–]/.test(String(text).trim());
  const bad = signed ? Math.abs(got - want) > tol : Math.abs(Math.abs(got) - Math.abs(want)) > tol;
  need(!bad, `${ctx}: 原文写 ${text}（${kind}），按图里的值复算是 ${got.toFixed(dec + 2)}。百分点和相对百分比混了，或抄错了值`);
  return got;
}
export const KIND_CAP = { rel: '相对变化', pp: '百分点', ratio: '占比', abs: '差值' };
/** 屏上差值的后缀：只有百分点要明说「个百分点」；相对变化写成「比 X −49.0%」、占比写成「保留 X 的 93.7%」（cap 里说清） */
export const KIND_SUF = { rel: '', pp: '个百分点', ratio: '', abs: '' };

// ------------------------------------------------------------------ 动作：一次性的入场、生长、出现
/** 卡片入场 / 退场：淡入 + 上移 + 去模糊（不缩放，保证飞入的数字落点准确） */
export function cardEnv(t, a, b, fi = 0.5, fo = 0.45) {
  const i = p(t, a, a + fi, ease.out), o = b == null ? 0 : p(t, b - fo, b, ease.in);
  return { o: Math.min(i, 1 - o), y: (1 - i) * 26 - o * 10, blur: (1 - i) * 8 + o * 6 };
}
export function applyCard(node, e) {
  vis(node, e.o);
  if (e.o <= 0) return;
  S(node, 'transform', `translateY(${e.y.toFixed(2)}px)`);
  S(node, 'filter', e.blur > 0.25 ? `blur(${e.blur.toFixed(1)}px)` : 'none');
}
/** 数字 / 文字出现：一次淡入 + 上移 14 px + 去模糊，0.45 s；不计数 */
export function popAt(node, t, at, b, o = {}) {
  const u = p(t, at, at + (o.dur ?? 0.45), ease.out), out = b == null ? 0 : p(t, b - 0.35, b, ease.in);
  const v = Math.min(u, 1 - out);
  vis(node, v);
  if (v <= 0) return v;
  S(node, 'transform', `${o.base || ''} translateY(${((1 - u) * (o.dy ?? 14)).toFixed(2)}px)`);
  S(node, 'filter', u < 0.98 ? `blur(${((1 - u) * 6).toFixed(1)}px)` : 'none');
  return v;
}
/** 生长进度：0 -> 1，ease.outQuart，不过冲 */
export const grow = (t, at, dur = 0.8) => p(t, at, at + dur, ease.outQuart);

// ------------------------------------------------------------------ 图框
/**
 * chartFrame(scr, { box:[x,y,w,h], a, b, title, cond, src:{ref,p,note?} }) -> F = { card, x, y, w, h, head, a, b }
 * 玻璃卡 + 左上标题（40 px）+ 条件行（24 px）+ 右上出处角标（20 px，不透明 0.85）。卡片在 a 入场、b 退场。
 * 内容区：卡内坐标，y 从 head（默认 118）开始。一张卡里放几个部件时，把 F 作为 into 传给 bars / lineChart，
 * 再给每个部件一个 area [x, y, w, h]（卡内坐标）。
 */
export function chartFrame(scr, s) {
  guardBase(s, 'chartFrame');
  const [x, y, w, h] = s.box;
  const card = glassPanel(scr, [x, y, w, h], { r: s.r ?? 34, tone: 'dark', edge: 16, bezel: 30, blur: 16, sat: 1.6 });
  card.classList.add('v4chart');
  const head = el('div', '', card, { position: 'absolute', left: '44px', top: '30px', right: '330px' });
  if (s.title) el('div', '', head, { font: `750 ${FS.title}px/1.1 GSans`, color: CH.ink, letterSpacing: '-0.01em' }).innerHTML = s.title;
  if (s.cond) el('div', '', head, { font: `550 ${FS.cap}px/1.3 GSans`, color: CH.mute, marginTop: '10px' }).innerHTML = s.cond;
  srcTag(card, s.src, { right: 30, top: 30 });
  on(t => applyCard(card, cardEnv(t, s.a, s.b)));
  return { card, w, h, x, y, head: s.head ?? 140, a: s.a, b: s.b, src: s.src };
}
/** 出处角标：「Table 1 · p.6」（可加 note，如「数值同 Figure 1(b)」）；挂在任意容器的右上 / 自定位置 */
export function srcTag(parent, src, pos = { right: 30, top: 30 }) {
  const d = el('div', 'v4src', parent, { position: 'absolute', display: 'flex', alignItems: 'center', gap: '10px', padding: '9px 16px',
    borderRadius: '999px', background: 'rgba(255,255,255,.07)', border: '1px solid rgba(255,255,255,.14)',
    font: `650 ${FS.src}px/1 GSans`, color: 'rgba(255,255,255,.86)', whiteSpace: 'nowrap' });
  for (const k in pos) d.style[k] = typeof pos[k] === 'number' ? pos[k] + 'px' : pos[k];
  d.innerHTML = `<svg width="15" height="18" viewBox="0 0 15 18" style="flex:none"><path d="M1.5 1.5h8l4 4v11h-12z" fill="none" stroke="rgba(255,255,255,.7)" stroke-width="1.4"/><path d="M4 9h7M4 12h7" stroke="rgba(255,255,255,.5)" stroke-width="1.2"/></svg>`
    + `<span>${src.ref} · p.${src.p}</span>` + (src.note ? `<span style="opacity:.62;font-weight:550">${src.note}</span>` : '');
  return d;
}
/** 一个绝对定位的文字块（屏幕或卡内坐标）；anchor: 'lt' 左上、'lc' 左中、'bc' 底中、'tc' 顶中、'rc' 右中、'cc' 正中 */
export const ANCH = { lt: [0, 0], rt: [-100, 0], lc: [0, -50], bc: [-50, -100], tc: [-50, 0], rc: [-100, -50], cc: [-50, -50], lb: [0, -100], rb: [-100, -100] };
export function label(parent, html, x, y, anchor = 'lt', style = {}) {
  const [ax, ay] = ANCH[anchor];
  const d = el('div', 'v4lab', parent, { position: 'absolute', left: x + 'px', top: y + 'px', whiteSpace: 'nowrap', ...style });
  d.innerHTML = html;
  d.dataset.base = `translate(${ax}%,${ay}%)`;
  d.style.transform = d.dataset.base;
  return d;
}
/** 数字的 html：原字符串逐字，GNum 等宽数字；单位符号 / 百分号缩小一点 */
export function numHtml(s, px = FS.key, color = CH.ink, w = 750) {
  const t = String(s).replace(/^([+\-−–]?)\s?\$/, '$1<span style="font-size:.72em;margin-right:.04em">$</span>')
    .replace(/%$/, '<span style="font-size:.7em;margin-left:.03em">%</span>');
  return `<span style="font:${w} ${px}px/1 GNum;font-variant-numeric:tabular-nums;letter-spacing:-0.02em;color:${color}">${t}</span>`;
}

// ------------------------------------------------------------------ 飞行的数字（从原表 / 原文的位置飞到图里）
/**
 * 一个从来源矩形飞到目标锚点的数字副本（屏幕层，压在卡片上面）。
 * from = { at, dur = 0.85, rect: t => [x, y, w, h]（来源文字在屏上的框）, ink = '#111' }
 * 目标：屏幕坐标 (x, y) + anchor（同 label），最终字号 px。落地后副本隐藏，交给图里的正式标签（land 时刻 = at + dur）。
 */
export function flyNum(scr, text, from, to, px, color, until) {
  const dur = from.dur ?? 0.85, land = from.at + dur;
  const wrap = el('div', 'v4fly', scr, { position: 'absolute', left: to.x + 'px', top: to.y + 'px', width: '0', height: '0', zIndex: 40 });
  const [ax, ay] = ANCH[to.anchor || 'lt'];
  const inner = el('div', '', wrap, { position: 'absolute', left: '0', top: '0', whiteSpace: 'nowrap', transform: `translate(${ax}%,${ay}%)` });
  inner.innerHTML = numHtml(text, px, color);
  const span = inner.firstChild;
  let r0 = null;
  on(t => {
    if (t < from.at - 0.05 || t > land + 0.02) { vis(wrap, 0); return; }
    if (!r0 || t <= from.at) r0 = from.rect(from.at);
    const [rx, ry, rw, rh] = r0;
    // 来源框的同一锚点
    const sx = rx + rw * (-ax / 100), sy = ry + rh * (-ay / 100);
    const s0 = Math.max(0.08, rh / (px * 0.78));
    const u = p(t, from.at, land, ease.inOut), uc = p(t, from.at + dur * 0.15, land, ease.out);
    const k = Math.exp(lerp(Math.log(s0), 0, u));
    const arc = Math.sin(Math.PI * u) * -40;   // 轻微上抛的弧线，读起来是「升起」
    vis(wrap, Math.min(1, p(t, from.at - 0.05, from.at + 0.08)));
    S(wrap, 'transform', `translate(${(lerp(sx, to.x, u) - to.x).toFixed(2)}px,${(lerp(sy, to.y, u) - to.y + arc).toFixed(2)}px) scale(${k.toFixed(4)})`);
    S(span, 'color', mix(from.ink || '#16181d', color.startsWith('#') ? color : '#ffffff', uc));
    S(wrap, 'filter', `drop-shadow(0 ${(8 * u).toFixed(1)}px ${(22 * u).toFixed(1)}px rgba(0,0,0,${(0.45 * u).toFixed(2)}))`);
  });
  return { land, wrap };
}
