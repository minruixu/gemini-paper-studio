// engine/v4/mech2d.js — v4「机制布景」MechSet：把论文的机制演出来的 2D 组件（DOM + SVG，放在 #world 里，跟论文页同一个世界）
// paper-studio v4 动效实验室 2026-11-28。画法规则：paper-studio/画面语法-v4.md（配方 R1–R8、组件速查）。
//
// 为什么在 #world：机制布景和论文页在同一个世界里，镜头可以从论文原图直接飞到布景（flight / cam.move），
// 字是 DOM 矢量，推近多少倍都锐利；z 深度（translateZ）在镜头倾斜 / 平移时有真视差。
// 真 3D 组件归「3D 实验室」（engine/v4/world3d*.js）；本文件只做 2D / 2.5D，API 用同一套名词，方便互换。
// 只新增文件，不改任何已有引擎行为。每帧只由 t 决定：不用 Math.random、不存帧间状态。
//
// ───────────────────────────── 最小示例（seg 模块里） ─────────────────────────────
//   import { MechSet, C4 } from '../../../engine/v4/mech2d.js';
//   const S = MechSet.make(ctx.world, { x: 30000, y: 0, w: 1800, h: 820 });     // 布景放在世界里远离论文页的地方
//   cam.move(a, a + 1.2, S.pose([0, 0, 1800, 820]));                             // 镜头框住布景（默认 FULL 区域）
//   const ag = S.node({ at: [300, 400], size: [260, 140], kicker: 'AGENT', title: 'Research AI', color: C4.agent, show: [a, b] });
//   const db = S.node({ at: [1300, 400], size: [260, 140], title: 'Idea pool', color: C4.mech, show: [a + 0.3, b] });
//   const pa = S.path([ag, db], { color: C4.mech, t0: a + 0.8 });              // 两个节点之间的光路（从边缘到边缘）
//   S.token({ path: pa, legs: [[a + 1.4, a + 2.6]], color: C4.mech, label: 'idea' }); // 沿光路走的令牌
//   S.count({ at: [1600, 600], times: [a + 2.6], color: C4.mech });             // 计数堆：每个时刻落一枚
//
// ───────────────────────────── 约定 ─────────────────────────────
// - 坐标：布景内像素（左上 0,0）。镜头 z = 1 框住整个布景时，布景 1 px ≈ 屏上 1 px；推近时字一起放大。
// - 轨道参数：常数或关键帧 [[t, v], ...]（段内 ease.inOut）；step 型参数（换色、换字）写 [[t, 值], ...]。
// - show: [a, b] —— a 时弹簧入场（淡入 + 上浮 + 去模糊），b 前 0.35 s 退场；不给 b = 一直在。
// - 每个部件返回句柄：{ el, at(t) 中心点 [x, y], edge(t, toward) 朝某点的边缘点, top(t) 顶边中点 }，path / token / label 都可以拿句柄当锚点。
// - 颜色：C4 语义色（= APPLE 色板），一个概念一种颜色，每篇按 plan.md 语义色表决定哪个概念用哪个键。
// - 字号底线（屏上 px = 这里的 px × 镜头 z）：title ≥ 26、sub / kicker ≥ 20、标签 ≥ 22、关键数字 ≥ 56。
import { S as setS, A, T, el, sv, vis, on, clamp, lerp, ease, p, env, keys, spring } from '../core.js';
import { fit } from '../camera.js';
import { Board } from '../paper.js';

/** v4 语义色：mech 本文方法 / 机制 · base 基线 · save 通过、节省、保留 · cost 超支、失败、作废 · gate 闸门、判定 ·
 *  agent 智能体 · held 留出评估、冻结、存档 · read 正在读的原文 · ink 字 · mute 次要字 */
export const C4 = {
  mech: '#30d1dc', base: '#98a0b3', save: '#30d158', cost: '#ff453a', gate: '#ff9f0a', agent: '#bf5af2',
  held: '#5e5ce6', read: '#0a84ff', gold: '#ffd60a', pink: '#ff375f', ink: '#f5f7fb', mute: 'rgba(235,240,250,.72)',
};
export const FULL4 = { l: 70, t: 150, r: 1850, b: 930 };   // v4 默认内容区（顶栏 120 以下、字幕 950 以上）

// ------------------------------------------------------------------ helpers
const isKeys = x => Array.isArray(x) && Array.isArray(x[0]) && x[0].length === 2 && typeof x[0][0] === 'number';
/** constant-or-keyframes value at t */
export const kv = (track, t, def, e = ease.inOut) => (track === undefined || track === null ? def : isKeys(track) ? keys(t, track, e) : track);
/** step track [[t, v], ...] -> last v with t' <= t */
export const stepv = (track, t, def) => { if (!isKeys(track)) return track ?? def; let v = def; for (const [tt, x] of track) if (t >= tt) v = x; return v; };
const rgba = (hex, a) => { const h = hex.replace('#', ''); const n = parseInt(h.length === 3 ? [...h].map(c => c + c).join('') : h, 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };
const r1 = v => Math.round(v * 10) / 10;
/** entrance factor (0..~1.04 spring) and exit for show [a, b] -> { o, s, y, b } */
function showE(t, show, o = {}) {
  if (!show) return { o: 1, s: 1, y: 0, b: 0 };
  const [a, b] = show;
  if (t < a - 1e-6) return { o: 0, s: 0.92, y: 12, b: 6 };
  const sp = spring(t - a, o.f ?? 2.3, o.z ?? 0.76), fi = p(t, a, a + (o.fi ?? 0.3), ease.out);
  const out = b === undefined || b === null ? 0 : p(t, b - (o.fo ?? 0.35), b, ease.in);
  return { o: fi * (1 - out), s: lerp(0.92, 1, sp) * lerp(1, 0.96, out), y: lerp(12, 0, clamp(sp)) - 8 * out, b: (1 - fi) * 6 + out * 4 };
}
let CSS_DONE = false;
function css() {
  if (CSS_DONE) return; CSS_DONE = true;
  const st = document.createElement('style');
  st.textContent = `
  .m4-set { position: absolute; transform-style: preserve-3d; pointer-events: none; }
  .m4-floor { position: absolute; inset: -160px; border-radius: 60px;
    background: radial-gradient(60% 55% at 50% 42%, rgba(120,150,210,.10), rgba(0,0,0,0) 70%),
      radial-gradient(circle at 1px 1px, rgba(255,255,255,.075) 1.2px, transparent 1.6px) 0 0 / 40px 40px; }
  .m4-node { position: absolute; left: 0; top: 0; box-sizing: border-box; border-radius: 20px; transform-origin: 50% 50%;
    display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 10px 16px; }
  .m4-node.glass { background: linear-gradient(165deg, rgba(255,255,255,.13), rgba(255,255,255,.03) 55%), rgba(16,20,31,.92);
    border: 1.8px solid var(--c);
    box-shadow: 0 10px 0 -1px #0b0e15, 0 10px 0 0.5px var(--cs), 0 34px 44px -6px rgba(0,0,0,.62), inset 0 1px 0 rgba(255,255,255,.22), inset 0 -18px 30px -18px var(--cs),
      0 0 calc(var(--g) * 50px) calc(var(--g) * 4px) var(--cg); }
  .m4-node.solid { background: linear-gradient(170deg, var(--c), var(--cd)); border: 1.6px solid rgba(255,255,255,.35); color: #0b0d12;
    box-shadow: 0 10px 0 -1px var(--cdd), 0 34px 44px -6px rgba(0,0,0,.62), inset 0 1px 0 rgba(255,255,255,.55), 0 0 calc(var(--g) * 54px) calc(var(--g) * 5px) var(--cg); }
  .m4-node.paper { background: repeating-linear-gradient(180deg, transparent 0 21px, rgba(60,70,90,.13) 21px 23px), #f3efe6; color: #1a1d24;
    border-radius: 10px; border: 1px solid rgba(0,0,0,.2);
    box-shadow: 4px 4px 0 -1px #e4dfd3, 4px 4px 0 0 rgba(0,0,0,.18), 8px 8px 0 -1px #d9d3c5, 8px 8px 0 0 rgba(0,0,0,.18), 0 26px 50px rgba(0,0,0,.55), 0 0 calc(var(--g) * 46px) calc(var(--g) * 3px) var(--cg); }
  .m4-node.ghost { background: rgba(255,255,255,.02); border: 2px dashed var(--c); box-shadow: none; }
  .m4-node.agent { border-radius: 999px; background: radial-gradient(70% 70% at 35% 30%, rgba(255,255,255,.55), var(--c) 45%, var(--cd));
    border: 2px solid rgba(255,255,255,.45); box-shadow: 0 22px 46px rgba(0,0,0,.5), 0 0 calc(18px + var(--g) * 50px) calc(var(--g) * 6px) var(--cg); color: #0b0d12; }
  .m4-k { font: 700 19px/1.1 GSans; letter-spacing: .12em; text-transform: uppercase; color: var(--c); margin-bottom: 7px; white-space: nowrap; }
  .m4-node.solid .m4-k, .m4-node.agent .m4-k, .m4-node.paper .m4-k { color: rgba(10,12,18,.62); }
  .m4-t { font: 800 29px/1.16 GSans; color: #f6f8fc; white-space: nowrap; }
  .m4-node.solid .m4-t, .m4-node.agent .m4-t, .m4-node.paper .m4-t { color: #0b0d12; }
  .m4-s { font: 600 20px/1.25 GSans; color: rgba(235,240,250,.74); margin-top: 6px; white-space: nowrap; }
  .m4-node.solid .m4-s, .m4-node.agent .m4-s, .m4-node.paper .m4-s { color: rgba(10,12,18,.66); }
  .m4-lab { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 10px 16px; }
  .m4-media { margin-bottom: 10px; border-radius: 10px; background: #fbfaf5; box-shadow: 0 6px 16px rgba(0,0,0,.35), inset 0 0 0 1px rgba(0,0,0,.08); position: relative; overflow: hidden; flex: none; }
  .m4-badge { position: absolute; left: -14px; top: -14px; width: 34px; height: 34px; border-radius: 17px; display: grid; place-items: center;
    font: 800 19px/1 GNum; color: #0b0d12; background: var(--c); box-shadow: 0 4px 12px rgba(0,0,0,.45), 0 0 14px var(--cg); }
  .m4-svg { position: absolute; left: 0; top: 0; overflow: visible; }
  .m4-tok { position: absolute; left: 0; top: 0; border-radius: 999px; }
  .m4-chip { position: absolute; left: 0; top: 0; border-radius: 8px; box-sizing: border-box; }
  .m4-text { position: absolute; left: 0; top: 0; white-space: nowrap; }
  .m4-col { position: absolute; left: 0; top: 0; box-sizing: border-box; border-radius: 10px 10px 4px 4px; transform-origin: 50% 100%; }
  `;
  document.head.appendChild(st);
}
const darker = (hex, k = 0.55) => { const h = hex.replace('#', ''); const n = parseInt(h, 16); const f = c => Math.round(c * k).toString(16).padStart(2, '0'); return '#' + f((n >> 16) & 255) + f((n >> 8) & 255) + f(n & 255); };
/** sample a path through points (each [x, y]); mode 'line' | 'arc' (quadratic bulge `bend` px) | 'smooth' (Catmull-Rom) */
function samplePath(pts, mode = 'line', bend = 0) {
  let P = pts;
  if (mode === 'arc' && pts.length === 2) {
    const [a, b] = pts, mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
    const c = [mx - (dy / L) * bend, my + (dx / L) * bend];
    P = []; for (let i = 0; i <= 48; i++) { const u = i / 48; P.push([(1 - u) ** 2 * a[0] + 2 * (1 - u) * u * c[0] + u * u * b[0], (1 - u) ** 2 * a[1] + 2 * (1 - u) * u * c[1] + u * u * b[1]]); }
  } else if (mode === 'smooth' && pts.length > 2) {
    P = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      for (let k = 0; k < 16; k++) {
        const u = k / 16, u2 = u * u, u3 = u2 * u;
        P.push([0, 1].map(j => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * u + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * u2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * u3)));
      }
    }
    P.push(pts.at(-1));
  }
  const cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const len = cum.at(-1) || 1;
  const at = u => {
    const d = clamp(u) * len; let i = 1; while (i < cum.length - 1 && cum[i] < d) i++;
    const s = (d - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1);
    return [lerp(P[i - 1][0], P[i][0], s), lerp(P[i - 1][1], P[i][1], s)];
  };
  const d = 'M' + P.map(q => `${r1(q[0])},${r1(q[1])}`).join('L');
  return { P, len, at, d };
}

// ================================================================== MechSet
export class MechSet {
  /**
   * 建一个机制布景。parent = ctx.world（跟论文页同一个世界，镜头可直接飞过来）。
   * o: { x, y 世界坐标（左上）, w, h 布景大小（px）, floor: true 点阵地面 + 柔光, show: [a, b] 整个布景的出现时间（默认一直在） }
   */
  static make(parent, o) { return new MechSet(parent, o); }
  constructor(parent, o) {
    css();
    Object.assign(this, { x: 0, y: 0, w: 1800, h: 820, floor: true, ...o });
    this.root = el('div', 'm4-set', parent, { left: this.x + 'px', top: this.y + 'px', width: this.w + 'px', height: this.h + 'px' });
    if (this.floor) this.floorEl = el('div', 'm4-floor', this.root);
    this.svg = sv('svg', { class: 'm4-svg', width: this.w, height: this.h, viewBox: `0 0 ${this.w} ${this.h}` }, this.root);
    this.layer = el('div', '', this.root, { position: 'absolute', inset: '0', transformStyle: 'preserve-3d' });
    on(t => vis(this.root, this.show ? env(t, this.show[0], this.show[1] ?? 1e9, 0.4, 0.4) : 1));
  }
  /** 布景内框 [x0, y0, x1, y1] -> 世界框 */
  world([x0, y0, x1, y1]) { return [this.x + x0, this.y + y0, this.x + x1, this.y + y1]; }
  /** 镜头位姿：把布景内框放进屏幕区域（默认 FULL4），配合 cam.move / flight 用 */
  pose(box = [0, 0, this.w, this.h], reg = FULL4, zmax = 3) { return fit(this.world(box), reg, zmax); }
  _anchor(a) { return Array.isArray(a) ? () => a : typeof a === 'function' ? a : a.at; }

  /**
   * 论文原图的一小块（矢量）做成物件的「脸」：原图里的图标、小示意图。只取原图里有的东西，比自己画图标更实在、更忠实。
   * o: { base (论文 kit 的 URL 根，如 ctx.base), n 页号, rect: [x0, y0, x1, y1] PDF 点, h 高（px，默认 64）, pad (默认 8), bg (默认纸白) }
   * 返回一个 DOM 元素，交给 node({ media }) 或 relabel 的 media。async：要 await。
   */
  async paperBit(o) {
    const [x0, y0, x1, y1] = o.rect, h = o.h ?? 64, k = h / (y1 - y0), pad = o.pad ?? 8;
    const box = el('div', 'm4-media', null, { width: Math.round((x1 - x0) * k + 2 * pad) + 'px', height: Math.round(h + 2 * pad) + 'px', background: o.bg || '#fbfaf5' });
    const host = el('div', '', box, { position: 'absolute', left: pad + 'px', top: pad + 'px' });
    const b = await Board.make(host, { base: o.base, n: o.n, x: 0, y: 0, k, clip: o.rect, paper: false });
    b.show(-1e9, 1e9, 0, 0); on(t => b.update(t));
    return box;
  }

  /**
   * 节点：组件 / 模块 / 智能体 / 文件 / 请求。kind: 'glass'（默认，深色玻璃卡）| 'solid'（实色，主角）| 'paper'（文档，带纸页叠层）|
   *   'agent'（圆形智能体）| 'ghost'（虚线：不存在的 / 被省掉的 / 示意的）。
   * o: { at: [cx, cy] 中心 | pos: [[t, [cx, cy]]], size: [w, h], kind, color, kicker, title, sub, html（自定义内部 HTML，代替三行字）,
   *      media: 元素（字上方的图，通常是 await S.paperBit(...) 取的论文原图小图标）, badge: '1'（左上角编号圆点，像原图的 ❶）,
   *      relabel: [[t, { kicker, title, sub, html, media, badge }]]（交叉淡化换字 / 换图）, show: [a, b], scale: 常数或关键帧, glow: 0..1 常数或关键帧（外发光）,
   *      dim: 0..1（1 正常，0.3 退到背景）, z: 深度 px（正 = 离镜头近，视差）, rot: 角度 deg, font: { t, s, k } 字号覆盖 }
   * 返回 { el, at(t), edge(t, toward), top(t), bottom(t), w, h }
   */
  node(o) {
    const [w0, h0] = o.size || [260, 130], col = o.color || C4.mech, kind = o.kind || 'glass';
    const d = el('div', 'm4-node ' + kind, this.layer, { width: w0 + 'px', height: h0 + 'px' });
    d.style.setProperty('--c', col); d.style.setProperty('--cd', darker(col, kind === 'agent' ? 0.45 : 0.7)); d.style.setProperty('--cdd', darker(col, 0.38)); d.style.setProperty('--cs', rgba(col, 0.28)); d.style.setProperty('--cg', rgba(col, 0.55)); d.style.setProperty('--g', 0);
    const fz = o.font || {};
    const mk = L => {
      const lab = el('div', 'm4-lab', d);
      if (L.html) lab.innerHTML = L.html;
      else lab.innerHTML = (L.kicker ? `<div class="m4-k"${fz.k ? ` style="font-size:${fz.k}px"` : ''}>${L.kicker}</div>` : '') +
        (L.title ? `<div class="m4-t"${fz.t ? ` style="font-size:${fz.t}px"` : ''}>${L.title}</div>` : '') +
        (L.sub ? `<div class="m4-s"${fz.s ? ` style="font-size:${fz.s}px"` : ''}>${L.sub}</div>` : '');
      if (L.media) lab.insertBefore(L.media, lab.firstChild);        // a paperBit (the paper's own pictogram) above the words
      if (L.badge !== undefined && L.badge !== null) { const bd = el('div', 'm4-badge', lab); bd.textContent = L.badge; }
      return lab;
    };
    const labs = [[-1e9, mk(o)], ...(o.relabel || []).map(([t0, L]) => [t0, mk(L)])];
    const posAt = t => (o.pos ? kv(o.pos, t, o.at) : o.at);
    const sizeAt = t => (o.resize ? kv(o.resize, t, [w0, h0]) : [w0, h0]);
    const h = {
      el: d, w: w0, h: h0, color: col,
      at: t => posAt(t),
      size: t => sizeAt(t),
      edge: (t, toward) => {
        const [cx, cy] = posAt(t), [w, hh] = sizeAt(t), s = kv(o.scale, t, 1), tw = Array.isArray(toward) ? toward : toward.at(t);
        const dx = tw[0] - cx, dy = tw[1] - cy;
        const k = Math.min(Math.abs((w * s) / 2 / (dx || 1e-9)), Math.abs((hh * s) / 2 / (dy || 1e-9)));
        return [cx + dx * k, cy + dy * k];
      },
      top: t => { const [cx, cy] = posAt(t), [, hh] = sizeAt(t); return [cx, cy - (hh * kv(o.scale, t, 1)) / 2]; },
      bottom: t => { const [cx, cy] = posAt(t), [, hh] = sizeAt(t); return [cx, cy + (hh * kv(o.scale, t, 1)) / 2]; },
    };
    on(t => {
      const e = showE(t, o.show, o.enter || {}), dm = kv(o.dim, t, 1);
      vis(d, e.o * lerp(0.28, 1, dm)); if (e.o <= 0.001) return;
      const [cx, cy] = posAt(t), [w, hh] = sizeAt(t), s = kv(o.scale, t, 1) * e.s;
      if (o.resize) { setS(d, 'width', w + 'px'); setS(d, 'height', hh + 'px'); }
      setS(d, 'transform', `translate3d(${r1(cx - w / 2)}px,${r1(cy - hh / 2 + e.y)}px,${o.z ?? 0}px) rotate(${kv(o.rot, t, 0)}deg) scale(${s.toFixed(4)})`);
      setS(d, 'filter', e.b > 0.2 || dm < 0.99 ? `blur(${e.b.toFixed(1)}px) saturate(${lerp(0.35, 1, dm).toFixed(2)})` : 'none');
      setS(d, '--g', +kv(o.glow, t, 0).toFixed(3));
      labs.forEach(([t0, lab], i) => {
        const nx = labs[i + 1];
        const u = Math.min(i === 0 ? 1 : p(t, t0, t0 + 0.35), nx ? 1 - p(t, nx[0], nx[0] + 0.3) : 1);
        vis(lab, u);
      });
    });
    return h;
  }

  /**
   * 光路：数据 / 请求 / 控制流走的路。ends = [句柄A, 句柄B]（从 A 的边缘连到 B 的边缘）或点列 [[x, y], ...]。
   * o: { color, t0 画线开始, dur (默认 0.6), mode: 'line' | 'arc' | 'smooth', bend (arc 弯曲 px, 默认 0), dashed, width (默认 3),
   *      arrow (默认 true), flow: [a, b, 周期] 光脉冲沿线流动, glow: 常数或关键帧, until 退场时刻, gap (离节点边缘的空隙, 默认 10) }
   * 返回 { at(u, t) 线上一点, len }（token 用）
   */
  path(ends, o = {}) {
    const col = o.color || C4.mech;
    const isNode = q => q && !Array.isArray(q) && q.at;
    const geomAt = t => {
      let pts = ends;
      if (ends.length === 2 && (isNode(ends[0]) || isNode(ends[1]))) {
        const A = isNode(ends[0]) ? ends[0] : null, B = isNode(ends[1]) ? ends[1] : null;
        const ca = A ? A.at(t) : ends[0], cb = B ? B.at(t) : ends[1];
        const pa = A ? A.edge(t, cb) : ca, pb = B ? B.edge(t, ca) : cb;
        const g = o.gap ?? 10, dx = pb[0] - pa[0], dy = pb[1] - pa[1], L = Math.hypot(dx, dy) || 1;
        pts = [[pa[0] + (dx / L) * g, pa[1] + (dy / L) * g], [pb[0] - (dx / L) * g, pb[1] - (dy / L) * g]];
      }
      return samplePath(pts, o.mode || (o.bend ? 'arc' : 'line'), o.bend || 0);
    };
    const dyn = ends.some(q => isNode(q) && q !== null);
    let G = geomAt(o.t0 ?? 0);
    const g = sv('g', {}, this.svg);
    const glow = sv('path', { fill: 'none', stroke: col, 'stroke-width': (o.width ?? 3) * 4.5, 'stroke-linecap': 'round', opacity: 0.16 }, g);
    const core = sv('path', { fill: 'none', stroke: col, 'stroke-width': o.width ?? 3, 'stroke-linecap': 'round' }, g);
    if (o.dashed) core.setAttribute('stroke-dasharray', '12 12');
    const head = o.arrow === false ? null : sv('path', { fill: col, d: 'M0,0 L-16,-8 L-12,0 L-16,8 Z' }, g);
    const pulse = sv('circle', { r: 7, fill: '#fff', opacity: 0 }, g);
    const h = { at: (u, t) => (dyn ? geomAt(t) : G).at(u), get len() { return G.len; } };
    on(t => {
      if (dyn) G = geomAt(t);
      const u = o.t0 === undefined ? 1 : p(t, o.t0, o.t0 + (o.dur ?? 0.6), ease.inOut);
      const gk = kv(o.glow, t, 1) * (o.until !== undefined ? 1 - p(t, o.until - 0.35, o.until) : 1);
      vis(g, u > 0.001 ? gk : 0); if (u <= 0.001 || gk <= 0.003) return;
      A(core, 'd', G.d); A(glow, 'd', G.d);
      if (!o.dashed) { A(core, 'stroke-dasharray', `${r1(G.len * u)} ${r1(G.len + 10)}`); A(glow, 'stroke-dasharray', `${r1(G.len * u)} ${r1(G.len + 10)}`); }
      else { setS(g, 'opacity', +(u * gk).toFixed(3)); const fl = o.flow && t >= o.flow[0] && t <= o.flow[1] ? ((t - o.flow[0]) / (o.flow[2] ?? 1)) * 24 : 0; A(core, 'stroke-dashoffset', -r1(fl)); }
      if (head) {
        const q = G.at(u), q0 = G.at(Math.max(0, u - 8 / G.len)), ang = Math.atan2(q[1] - q0[1], q[0] - q0[0]) * 180 / Math.PI;
        setS(head, 'transform', `translate(${r1(q[0])}px,${r1(q[1])}px) rotate(${ang.toFixed(1)}deg)`);
        setS(head, 'opacity', u > 0.15 ? 1 : 0);
      }
      if (o.flow && !o.dashed && t >= o.flow[0] && t <= o.flow[1]) {
        const ph = ((t - o.flow[0]) / (o.flow[2] ?? 1)) % 1, q = G.at(ph);
        A(pulse, 'cx', r1(q[0])); A(pulse, 'cy', r1(q[1])); A(pulse, 'opacity', +(Math.sin(Math.PI * ph) * 0.9).toFixed(3));
      } else A(pulse, 'opacity', 0);
    });
    return h;
  }

  /**
   * 令牌：沿光路走的一个东西（请求、token、样例、提案）。
   * o: { path, legs: [[a, b], [a, b, u0, u1], ...]（每段在 a..b 从 u0 走到 u1，段间停住）, color, colors: [[t, '#hex']] 变色,
   *      size (直径, 默认 22), label（跟着走的小字）, shape: 'dot' | 'pill' | 'doc', until (消失时刻, 默认最后一段结束 + 0.4), trail (默认 4) }
   * 返回 { at(t) }
   */
  token(o) {
    const sz = o.size ?? 22, legs = o.legs.map(l => ({ a: l[0], b: l[1], u0: l[2] ?? 0, u1: l[3] ?? 1 }));
    const until = o.until ?? legs.at(-1).b + 0.4;
    const uAt = t => { let L = legs[0]; for (const g of legs) if (t >= g.a) L = g; return lerp(L.u0, L.u1, p(t, L.a, L.b, o.e || ease.inOut)); };
    const shapeW = o.shape === 'pill' ? sz * 2.2 : o.shape === 'doc' ? sz * 0.8 : sz, shapeH = o.shape === 'doc' ? sz * 1.05 : sz;
    const trail = [...Array(o.trail ?? 4)].map((_, i) => el('div', 'm4-tok', this.layer, { width: sz * (0.7 - i * 0.12) + 'px', height: sz * (0.7 - i * 0.12) + 'px' }));
    const d = el('div', 'm4-tok', this.layer, { width: shapeW + 'px', height: shapeH + 'px', borderRadius: o.shape === 'doc' ? '4px' : '999px' });
    const lab = o.label ? el('div', 'm4-text', this.layer, { font: '700 21px/1 GSans', color: '#fff', textShadow: '0 2px 10px rgba(0,0,0,.8)' }) : null;
    if (lab) lab.textContent = o.label;
    const h = { at: t => o.path.at(clamp(uAt(t)), t) };
    on(t => {
      const live = t >= legs[0].a && t < until;
      const f = live ? Math.min(p(t, legs[0].a, legs[0].a + 0.2), 1 - p(t, until - 0.3, until)) : 0;
      vis(d, f); trail.forEach(x => vis(x, 0)); if (lab) vis(lab, f);
      if (f <= 0.003) return;
      const c = stepv(o.colors, t, o.color || C4.mech), u = clamp(uAt(t)), [x, y] = o.path.at(u, t);
      setS(d, 'transform', `translate(${r1(x - shapeW / 2)}px,${r1(y - shapeH / 2)}px)`);
      setS(d, 'background', o.shape === 'doc' ? '#f3efe6' : `radial-gradient(circle at 38% 34%, #fff, ${c} 55%, ${darker(c, 0.6)})`);
      setS(d, 'boxShadow', `0 0 ${sz * 0.9}px ${sz * 0.25}px ${rgba(c, 0.75)}, 0 0 ${sz * 2.4}px ${rgba(c, 0.35)}`);
      if (lab) setS(lab, 'transform', `translate(${r1(x + shapeW / 2 + 10)}px,${r1(y - 30)}px)`);
      const du = uAt(t) - uAt(t - 0.04);
      if (Math.abs(du) > 1e-4) trail.forEach((x_, i) => {
        const q = o.path.at(clamp(u - Math.sign(du) * (i + 1) * (14 / o.path.len)), t), s_ = sz * (0.7 - i * 0.12);
        vis(x_, f * (0.55 - i * 0.12));
        setS(x_, 'transform', `translate(${r1(q[0] - s_ / 2)}px,${r1(q[1] - s_ / 2)}px)`);
        setS(x_, 'background', c); setS(x_, 'boxShadow', `0 0 ${s_}px ${rgba(c, 0.6)}`);
      });
    });
    return h;
  }

  /**
   * 计数堆：数得清的次数（调用、轮次、样本 ≤ 12）——每个时刻落下一枚，从下往上叠。
   * o: { at: [cx, 底边 y], times: [t, ...], color, w (默认 110), h (默认 24), gap (默认 6), label（堆下面的字）,
   *      ghost: { t, color, label } 在下一格画一个虚线框（「省掉的那一次」）, until }
   * 返回 { top(t) 当前堆顶 }
   */
  count(o) {
    const w = o.w ?? 150, hh = o.h ?? 30, gap = o.gap ?? 7, col = o.color || C4.mech, [cx, by] = o.at;
    const chips = o.times.map(() => el('div', 'm4-chip', this.layer, { width: w + 'px', height: hh + 'px',
      background: `linear-gradient(180deg, ${col}, ${darker(col, 0.62)})`, border: '1px solid rgba(255,255,255,.4)', boxShadow: `0 8px 18px rgba(0,0,0,.45), 0 0 18px ${rgba(col, 0.45)}` }));
    const gh = o.ghost ? el('div', 'm4-chip', this.layer, { width: w + 'px', height: hh + 'px', border: `2px dashed ${o.ghost.color || C4.save}`, background: rgba(o.ghost.color || C4.save, 0.08) }) : null;
    const ghl = o.ghost?.label ? el('div', 'm4-text', this.layer, { font: '700 22px/1 GSans', color: o.ghost.color || C4.save }) : null;
    if (ghl) ghl.textContent = o.ghost.label;
    const lab = o.label ? el('div', 'm4-text', this.layer, { font: '650 21px/1 GSans', color: C4.mute }) : null;
    if (lab) lab.textContent = o.label;
    const end = o.until ?? 1e9;
    on(t => {
      chips.forEach((c, i) => {
        const t0 = o.times[i], k = t >= t0 && t < end ? clamp(spring(t - t0, 2.6, 0.72), 0, 1.05) : 0;
        vis(c, Math.min(1, k * 3) * (1 - p(t, end - 0.35, end))); if (k <= 0) return;
        setS(c, 'transform', `translate(${r1(cx - w / 2)}px,${r1(by - (i + 1) * (hh + gap) - (1 - Math.min(k, 1)) * 70)}px)`);
      });
      if (gh) {
        const n = o.times.length, a = p(t, o.ghost.t, o.ghost.t + 0.4) * (1 - p(t, end - 0.35, end));
        vis(gh, a); if (ghl) vis(ghl, a);
        setS(gh, 'transform', `translate(${r1(cx - w / 2)}px,${r1(by - (n + 1) * (hh + gap))}px)`);
        if (ghl) setS(ghl, 'transform', `translate(${r1(cx + w / 2 + 14)}px,${r1(by - (n + 1) * (hh + gap) + 1)}px)`);
      }
      if (lab) { vis(lab, p(t, o.times[0] - 0.3, o.times[0]) * (1 - p(t, end - 0.35, end))); setS(lab, 'transform', `translate(${r1(cx - lab.offsetWidth / 2 || cx - 60)}px,${r1(by + 12)}px)`); }
    });
    return { top: t => [cx, by - o.times.filter(x => t >= x).length * (hh + gap)] };
  }

  /**
   * 柱：一个量的大小（上下文长度、成本、显存、时间）。底边固定，高度 = value × unit，可长高、可被压扁；层线表示「一层层堆起来的」。
   * o: { at: [cx, 底边 y], value: 常数或关键帧, unit (每 1.0 多高 px, 默认 120), w (默认 84), color, show, glow, label（柱顶上方的字，常数或 step 关键帧）,
   *      foot（柱底下的字）, layer (层线间距 px, 默认 14), press: [a, b] 压缩动作（顶上落下一块压板） }
   * 返回 { top(t), at(t) }
   */
  column(o) {
    const [cx, by] = o.at, w = o.w ?? 84, unit = o.unit ?? 120, col = o.color || C4.mech, layer = o.layer ?? 14;
    const c = el('div', 'm4-col', this.layer, { width: w + 'px', height: '100px',
      background: `repeating-linear-gradient(0deg, rgba(255,255,255,0) 0 ${layer - 2}px, rgba(255,255,255,.28) ${layer - 2}px ${layer}px), linear-gradient(180deg, ${col}, ${darker(col, 0.5)})`,
      border: '1px solid rgba(255,255,255,.35)' });
    const lab = o.label ? el('div', 'm4-text', this.layer, { font: '800 30px/1 GNum', color: '#fff' }) : null;
    const foot = o.foot ? el('div', 'm4-text', this.layer, { font: '650 20px/1 GSans', color: C4.mute }) : null;
    if (foot) foot.textContent = o.foot;
    const plate = o.press ? el('div', 'm4-chip', this.layer, { width: w + 36 + 'px', height: '16px', borderRadius: '5px',
      background: `linear-gradient(180deg, #e9edf5, #8a93a6)`, boxShadow: '0 10px 18px rgba(0,0,0,.5)' }) : null;
    const hAt = t => Math.max(0, kv(o.value, t, 1) * unit * clamp(showE(t, o.show).o * 1.0) * (o.show ? clamp(spring(t - o.show[0], 2.2, 0.8)) : 1));
    on(t => {
      const e = showE(t, o.show), hh = hAt(t), gl = kv(o.glow, t, 0);
      vis(c, e.o); if (lab) vis(lab, e.o); if (foot) vis(foot, e.o);
      if (e.o <= 0.001) { if (plate) vis(plate, 0); return; }
      setS(c, 'height', r1(Math.max(2, hh)) + 'px');
      setS(c, 'transform', `translate(${r1(cx - w / 2)}px,${r1(by - Math.max(2, hh))}px)`);
      setS(c, 'boxShadow', `0 16px 30px rgba(0,0,0,.45), 0 0 ${r1(10 + 40 * gl)}px ${rgba(col, 0.25 + 0.4 * gl)}`);
      const plateUp = o.press ? 26 * env(t, o.press[0] - 0.3, o.press[1] + 0.5, 0.25, 0.4) : 0;
      if (lab) { T(lab, String(stepv(o.label, t, ''))); setS(lab, 'transform', `translate(${r1(cx - lab.offsetWidth / 2)}px,${r1(by - hh - 42 - plateUp)}px)`); }
      if (foot) setS(foot, 'transform', `translate(${r1(cx - foot.offsetWidth / 2)}px,${r1(by + 14)}px)`);
      if (plate) {
        const [a, b] = o.press, k = env(t, a - 0.3, b + 0.5, 0.25, 0.4);
        vis(plate, k * e.o);
        const yTop = by - hh - 22 - (1 - p(t, a - 0.3, a, ease.out)) * 60;
        setS(plate, 'transform', `translate(${r1(cx - (w + 36) / 2)}px,${r1(yTop)}px)`);
      }
    });
    return { top: t => [cx, by - hAt(t)], at: t => [cx, by - hAt(t) / 2] };
  }

  /**
   * 天平：比较两个量（成本闸门、收益 vs 代价）。中柱 + 横梁 + 两个秤盘，盘里的砝码是带字的块；tilt -1 = 左边重，+1 = 右边重。
   * o: { at: [cx, 底边 y], color (闸门色), show, tilt: 关键帧, span (半臂长, 默认 190), height (柱高, 默认 230),
   *      left: { title, sub, color, t 放上去的时刻, w, h }, right: {...}, verdict: [[t, 'left' | 'right' | null]] 赢的一边发光, title（柱子底座上的字） }
   * 返回 { pan(side, t), top(t) }
   */
  balance(o) {
    const [cx, by] = o.at, span = o.span ?? 190, H = o.height ?? 230, col = o.color || C4.gate;
    const g = el('div', '', this.layer, { position: 'absolute', left: '0', top: '0', width: '0', height: '0' });
    const base = el('div', 'm4-chip', g, { width: '150px', height: '22px', borderRadius: '11px', background: 'linear-gradient(180deg,#3a3f4c,#1d2029)', border: '1px solid rgba(255,255,255,.25)' });
    const post = el('div', 'm4-chip', g, { width: '14px', height: H + 'px', borderRadius: '7px', background: 'linear-gradient(90deg,#596072,#2a2e38)' });
    const beam = el('div', 'm4-chip', g, { width: span * 2 + 30 + 'px', height: '14px', borderRadius: '7px', background: `linear-gradient(180deg, ${col}, ${darker(col, 0.55)})`, boxShadow: `0 0 18px ${rgba(col, 0.55)}`, transformOrigin: '50% 50%' });
    const hub = el('div', 'm4-chip', g, { width: '30px', height: '30px', borderRadius: '15px', background: `radial-gradient(circle at 35% 30%, #fff, ${col} 60%)`, boxShadow: `0 0 20px ${rgba(col, 0.8)}` });
    const ttl = o.title ? el('div', 'm4-text', g, { font: '700 21px/1 GSans', color: col, letterSpacing: '.06em' }) : null;
    if (ttl) ttl.textContent = o.title;
    const pans = ['left', 'right'].map(side => {
      const S_ = o[side] || {}, wc = S_.color || (side === 'left' ? C4.save : C4.cost), ww = S_.w ?? 200, wh = S_.h ?? 96;
      const strings = sv('path', { fill: 'none', stroke: 'rgba(220,226,240,.55)', 'stroke-width': 2 }, this.svg);
      const dish = el('div', 'm4-chip', g, { width: ww + 40 + 'px', height: '16px', borderRadius: '0 0 40px 40px', background: 'linear-gradient(180deg,#9aa2b4,#4a5060)', boxShadow: '0 10px 18px rgba(0,0,0,.45)' });
      const wt = el('div', 'm4-node glass', g, { width: ww + 'px', height: wh + 'px', borderRadius: '14px' });
      wt.style.setProperty('--c', wc); wt.style.setProperty('--cg', rgba(wc, 0.6)); wt.style.setProperty('--g', 0);
      wt.innerHTML = `<div class="m4-lab"><div class="m4-t" style="font-size:${S_.fs ?? 25}px">${S_.title || ''}</div>${S_.sub ? `<div class="m4-s">${S_.sub}</div>` : ''}</div>`;
      return { side, sgn: side === 'left' ? -1 : 1, S: S_, ww, wh, dish, wt, strings };
    });
    const tiltAt = t => kv(o.tilt, t, 0);
    // beam angle a = tilt * 10° (CSS rotate, clockwise +, screen y down): end y = by - H + sgn * span * sin(a); tilt -1 -> left end down
    const panPt = (sgn, t) => { const a = tiltAt(t) * 10 * Math.PI / 180; return [cx + sgn * span * Math.cos(a), by - H + sgn * span * Math.sin(a)]; };
    on(t => {
      const e = showE(t, o.show);
      vis(g, e.o); pans.forEach(q => vis(q.strings, e.o)); if (e.o <= 0.001) return;
      const lift = e.y;
      setS(base, 'transform', `translate(${r1(cx - 75)}px,${r1(by - 22 + lift)}px)`);
      setS(post, 'transform', `translate(${r1(cx - 7)}px,${r1(by - H + lift)}px)`);
      const a = tiltAt(t) * 10;
      setS(beam, 'transform', `translate(${r1(cx - span - 15)}px,${r1(by - H - 7 + lift)}px) rotate(${a.toFixed(2)}deg)`);
      setS(hub, 'transform', `translate(${r1(cx - 15)}px,${r1(by - H - 15 + lift)}px)`);
      if (ttl) setS(ttl, 'transform', `translate(${r1(cx - ttl.offsetWidth / 2)}px,${r1(by + 10 + lift)}px)`);
      const win = stepv(o.verdict, t, null);
      for (const q of pans) {
        const [ex, ey0] = panPt(q.sgn, t), ey = ey0 + lift, dishY = ey + 120;
        A(q.strings, 'd', `M${r1(ex)},${r1(ey)}L${r1(ex - q.ww / 2 - 14)},${r1(dishY)}M${r1(ex)},${r1(ey)}L${r1(ex + q.ww / 2 + 14)},${r1(dishY)}`);
        setS(q.dish, 'transform', `translate(${r1(ex - q.ww / 2 - 20)}px,${r1(dishY)}px)`);
        const tw = q.S.t ?? -1e9, wk = t >= tw ? clamp(spring(t - tw, 2.4, 0.74), 0, 1.05) : 0;
        vis(q.wt, Math.min(1, wk * 3));
        setS(q.wt, 'transform', `translate(${r1(ex - q.ww / 2)}px,${r1(dishY - q.wh - 2 - (1 - Math.min(wk, 1)) * 80)}px)`);
        setS(q.wt, '--g', win === q.side ? 1 : 0);
      }
    });
    return { pan: (side, t) => panPt(side === 'left' ? -1 : 1, t), top: () => [cx, by - H - 30] };
  }

  /**
   * 闸门：筛选 / 验收（过了才往下走）。两根柱 + 横杆；open 0 = 关、1 = 开（横杆抬起）；verdict 让柱灯变绿 / 红；title 写在横杆上。
   * o: { at: [cx, 底边 y], w (门宽, 默认 220), height (默认 200), color, show, open: 关键帧, verdict: [[t, 'pass' | 'fail' | null]], title, sub（门下的小字） }
   * 返回 { top(t), at(t) 门洞中心 }
   */
  gate(o) {
    const [cx, by] = o.at, w = o.w ?? 220, H = o.height ?? 200, col = o.color || C4.gate;
    const g = el('div', '', this.layer, { position: 'absolute', left: '0', top: '0' });
    const mkPost = () => el('div', 'm4-chip', g, { width: '20px', height: H + 'px', borderRadius: '6px', background: 'linear-gradient(90deg,#5d6476,#2a2e38)', border: '1px solid rgba(255,255,255,.2)' });
    const posts = [mkPost(), mkPost()];
    const lamps = [0, 1].map(() => el('div', 'm4-chip', g, { width: '26px', height: '26px', borderRadius: '13px' }));
    const arm = el('div', 'm4-chip', g, { width: w + 'px', height: '26px', borderRadius: '8px', transformOrigin: '13px 13px',
      display: 'flex', alignItems: 'center', justifyContent: 'center', font: '800 18px/1 GSans', color: '#0b0d12', letterSpacing: '.04em' });
    arm.textContent = o.title || '';
    const sub = o.sub ? el('div', 'm4-text', g, { font: '600 20px/1.2 GSans', color: C4.mute, textAlign: 'center' }) : null;
    if (sub) sub.textContent = o.sub;
    on(t => {
      const e = showE(t, o.show); vis(g, e.o); if (e.o <= 0.001) return;
      const v = stepv(o.verdict, t, null), c = v === 'pass' ? C4.save : v === 'fail' ? C4.cost : col;
      posts.forEach((q, i) => setS(q, 'transform', `translate(${r1(cx + (i ? w / 2 : -w / 2) - 10)}px,${r1(by - H + e.y)}px)`));
      lamps.forEach((q, i) => { setS(q, 'transform', `translate(${r1(cx + (i ? w / 2 : -w / 2) - 13)}px,${r1(by - H - 30 + e.y)}px)`);
        setS(q, 'background', `radial-gradient(circle at 35% 30%, #fff, ${c} 60%)`); setS(q, 'boxShadow', `0 0 22px 4px ${rgba(c, 0.75)}`); });
      setS(arm, 'background', `linear-gradient(180deg, ${c}, ${darker(c, 0.62)})`); setS(arm, 'boxShadow', `0 0 20px ${rgba(c, 0.6)}`);
      setS(arm, 'transform', `translate(${r1(cx - w / 2 - 3)}px,${r1(by - H * 0.55 + e.y)}px) rotate(${(-kv(o.open, t, 0) * 78).toFixed(2)}deg)`);
      if (sub) setS(sub, 'transform', `translate(${r1(cx - sub.offsetWidth / 2)}px,${r1(by + 12 + e.y)}px)`);
    });
    return { top: () => [cx, by - H - 40], at: () => [cx, by - H * 0.4] };
  }

  /**
   * 实体环：循环 / 迭代 / 反复打磨。一圈光环 + 绕圈的光珠；可以把节点摆在环上（ring.point(u)）。
   * o: { at: [cx, cy], r (默认 170), color, show, run: [[a, b, 圈数], ...], beads (默认 7), title（环心大字）, sub, ry (纵向压扁比, 默认 0.42 = 地面透视) }
   * 返回 { point(u) 环上一点, at() 环心 }
   */
  loop(o) {
    const [cx, cy] = o.at, r = o.r ?? 170, ry = o.ry ?? 0.42, col = o.color || C4.mech;
    const g = sv('g', {}, this.svg);
    sv('ellipse', { cx, cy, rx: r, ry: r * ry, fill: rgba(col, 0.05), stroke: col, 'stroke-width': 16, opacity: 0.16 }, g);
    sv('ellipse', { cx, cy, rx: r, ry: r * ry, fill: 'none', stroke: col, 'stroke-width': 3 }, g);
    const beads = [...Array(o.beads ?? 7)].map((_, i) => sv('circle', { r: 9 - i, fill: '#fff' }, g));
    const ttl = o.title ? el('div', 'm4-text', this.layer, { font: '800 30px/1.1 GSans', color: '#fff', textAlign: 'center' }) : null;
    if (ttl) ttl.innerHTML = o.title + (o.sub ? `<div style="font:600 20px/1.3 GSans;color:${C4.mute};margin-top:6px">${o.sub}</div>` : '');
    const point = u => { const a = u * Math.PI * 2 - Math.PI / 2; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r * ry]; };
    on(t => {
      const e = showE(t, o.show); vis(g, e.o); if (ttl) vis(ttl, e.o); if (e.o <= 0.001) return;
      if (ttl) setS(ttl, 'transform', `translate(${r1(cx - ttl.offsetWidth / 2)}px,${r1(cy - ttl.offsetHeight / 2)}px)`);
      let ph = null; for (const [a, b, laps] of o.run || []) if (t >= a && t <= b) ph = [((t - a) / (b - a)) * laps, env(t, a, b, 0.15, 0.3)];
      beads.forEach((b, i) => {
        if (!ph) { A(b, 'opacity', 0); return; }
        const [x, y] = point(ph[0] - i * 0.014);
        A(b, 'cx', r1(x)); A(b, 'cy', r1(y)); A(b, 'opacity', +(ph[1] * (1 - i / 8)).toFixed(3));
        A(b, 'fill', i === 0 ? '#fff' : col);
      });
    });
    return { point, at: () => [cx, cy] };
  }

  /**
   * 档案柜：存档、缓存、原文留底。o: { at: [cx, cy], size: [w, h], color, title, sub, show, open: 关键帧 0..1（抽屉拉开） }
   * 东西「存进去」= 把它的 pos 关键帧移到 inside(t)，同时 scale 到 0.3 以下。返回 { inside(t), at(t), edge(t, toward), top(t) }
   */
  cabinet(o) {
    const [cx, cy] = o.at, [w, h] = o.size || [230, 200], col = o.color || C4.held;
    const body = this.node({ at: [cx, cy], size: [w, h], kind: 'glass', color: col, show: o.show, glow: o.glow ?? 0.25, html: '' });
    const dr = el('div', 'm4-node glass', this.layer, { width: w * 0.82 + 'px', height: h * 0.42 + 'px', borderRadius: '10px' });
    dr.style.setProperty('--c', col); dr.style.setProperty('--cg', rgba(col, 0.5)); dr.style.setProperty('--g', 0.2);
    dr.innerHTML = `<div class="m4-lab"><div class="m4-t" style="font-size:24px">${o.title || ''}</div>${o.sub ? `<div class="m4-s" style="font-size:20px">${o.sub}</div>` : ''}</div>`;
    const handle = el('div', 'm4-chip', this.layer, { width: '60px', height: '10px', borderRadius: '5px', background: col, boxShadow: `0 0 12px ${rgba(col, 0.8)}` });
    const openAt = t => kv(o.open, t, 0);
    on(t => {
      const e = showE(t, o.show); vis(dr, e.o); vis(handle, e.o); if (e.o <= 0.001) return;
      const op = openAt(t), dy = op * h * 0.3;
      setS(dr, 'transform', `translate3d(${r1(cx - w * 0.41)}px,${r1(cy + h * 0.02 + dy + e.y)}px,${r1(6 + op * 30)}px) scale(${(1 + op * 0.05).toFixed(3)})`);
      setS(handle, 'transform', `translate3d(${r1(cx - 30)}px,${r1(cy + h * 0.02 + dy + 8 + e.y)}px,${r1(8 + op * 30)}px)`);
    });
    return { ...body, inside: t => [cx, cy + h * 0.2 + openAt(t) * h * 0.3], open: openAt };
  }

  /** 布景里的一行字（区域名、行名、注释）。o: { at: [x, y], html, a, b, font, color, align: 'left' | 'center' | 'right', size } */
  text(o) {
    const d = el('div', 'm4-text', this.layer, { font: o.font || `700 ${o.size ?? 24}px/1.2 GSans`, color: o.color || C4.ink, letterSpacing: o.ls || '0' });
    d.innerHTML = o.html;
    on(t => {
      const e = showE(t, o.a === undefined ? null : [o.a, o.b]); vis(d, e.o * kv(o.dim, t, 1)); if (e.o <= 0.001) return;
      const [x, y] = Array.isArray(o.at) ? (isKeys(o.at) ? kv(o.at, t, [0, 0]) : o.at) : o.at(t);
      const dx = o.align === 'center' ? -d.offsetWidth / 2 : o.align === 'right' ? -d.offsetWidth : 0;
      setS(d, 'transform', `translate(${r1(x + dx)}px,${r1(y + e.y)}px)`);
    });
    return d;
  }

  /**
   * 行：并排对比的一条泳道（基线 vs 本文、改前 vs 改后）。左端行名，底下一条细线。
   * o: { y (行中线), x0, x1, label, sub, color, a, b, dim }
   */
  lane(o) {
    const col = o.color || C4.base;
    const line = el('div', 'm4-chip', this.layer, { height: '2px', width: o.x1 - o.x0 + 'px', background: `linear-gradient(90deg, ${rgba(col, 0.55)}, ${rgba(col, 0.05)})` });
    const lab = el('div', 'm4-text', this.layer, { font: '800 26px/1.1 GSans', color: col, textAlign: 'right' });
    lab.innerHTML = o.label + (o.sub ? `<div style="font:600 19px/1.3 GSans;color:${C4.mute};margin-top:4px">${o.sub}</div>` : '');
    on(t => {
      const e = showE(t, o.a === undefined ? null : [o.a, o.b]), dm = kv(o.dim, t, 1);
      vis(line, e.o * dm); vis(lab, e.o * lerp(0.35, 1, dm)); if (e.o <= 0.001) return;
      setS(line, 'transform', `translate(${o.x0}px,${r1(o.y + (o.lineDy ?? 90))}px)`);
      setS(lab, 'transform', `translate(${r1(o.x0 - 24 - lab.offsetWidth)}px,${r1(o.y - lab.offsetHeight / 2 + e.y)}px)`);
    });
    return { line, lab };
  }

  /** 光池：地面上一块柔光（给一个机制台打光，让主体从暗场里浮出来）。o: { at: [cx, cy], w (默认 1500), h (默认 760), color (默认暖白), a, b, k (亮度, 默认 1) } */
  spot(o) {
    const w = o.w ?? 1500, h = o.h ?? 760, c = o.color || '#ffe9cf';
    const d = el('div', 'm4-chip', this.layer, { width: w + 'px', height: h + 'px', borderRadius: '50%', transform: `translate(${o.at[0] - w / 2}px,${o.at[1] - h / 2}px)`,
      background: `radial-gradient(closest-side, ${rgba(c, 0.13 * (o.k ?? 1))}, ${rgba(c, 0.05 * (o.k ?? 1))} 55%, rgba(0,0,0,0))` });
    this.layer.insertBefore(d, this.layer.firstChild);
    on(t => vis(d, o.a === undefined ? 1 : env(t, o.a, o.b ?? 1e9, 0.6, 0.6)));
    return d;
  }

  /** 闪点：成功、合并、确认的一瞬。o: { at: [x, y] 或 t => [x, y], t, color, n (默认 8), r (默认 70), dur (默认 0.9) } */
  burst(o) {
    const n = o.n ?? 8, dur = o.dur ?? 0.9, col = o.color || '#fff';
    const sp = [...Array(n)].map((_, i) => ({ d: el('div', 'm4-tok', this.layer, { width: '10px', height: '10px', background: '#fff', boxShadow: `0 0 14px 4px ${rgba(col, 0.9)}` }), ang: i * 2.399963 + 0.3, rr: (o.r ?? 70) * (0.55 + 0.45 * ((i * 0.618) % 1)) }));
    const ring = el('div', 'm4-tok', this.layer, { width: '40px', height: '40px', border: `3px solid ${col}`, boxShadow: `0 0 20px ${rgba(col, 0.8)}` });
    on(t => {
      const u = p(t, o.t, o.t + dur, ease.out), live = t >= o.t && t <= o.t + dur;
      const [x, y] = typeof o.at === 'function' ? o.at(t) : o.at;
      sp.forEach(({ d, ang, rr }) => { vis(d, live ? 1 - u : 0); if (live) setS(d, 'transform', `translate(${r1(x - 5 + Math.cos(ang) * rr * u)}px,${r1(y - 5 + Math.sin(ang) * rr * u)}px) scale(${(1.2 - u).toFixed(3)})`); });
      vis(ring, live ? (1 - u) * 0.9 : 0); if (live) setS(ring, 'transform', `translate(${r1(x - 20)}px,${r1(y - 20)}px) scale(${(0.5 + u * 3).toFixed(3)})`);
    });
  }
}
