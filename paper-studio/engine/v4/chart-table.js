// v4 图表实验室 · 原表 / 原文截图：一行一列点亮，数字从原位置升起成图表；之后原表缩成角落的出处缩略图。
//
// 最小示例（Table 1 的两行一列点亮，Total 两个数飞进柱状图）：
//   const T1 = await tableCrop(scr, { base: '/ps/papers/<id>', n: 6, clip: [60, 489, 535, 626],
//     box: [110, 170, 1700], a: t0, b: t9, src: { ref: 'Table 1', p: 6 },
//     rows: [{ find: 'SoL-Pi [Efficiency]', at: t1, who: 'ours' }, { find: 'Pi [35]', at: t2, who: 'base' }],
//     cols: [{ find: 'Total↓', at: t1 + 0.6 }],
//     thumb: { at: t3, box: [1310, 160, 280] } });        // t3 起缩成出处缩略图（屏幕 x, y, 宽；放图卡标题行右侧）
//   bars(scr, { ..., panels: [{ ..., items: [
//       { id: 'pi', name: 'Pi', v: '2.1538', who: 'base', at: t3 + 0.2, from: T1.from('2.1538', t3 + 0.1) }, ...] }] });
//
// spec：base（论文目录 URL，'/ps/papers/<id>'）· n 页码 · clip [x0,y0,x1,y1] PDF 点 · box [x, y, w] 屏幕 px（高按比例）
//   *a *b · *src · rows[] { find 原文短语, n 第几次出现, within 限定框(pt), at, who } · cols[] { find 表头短语, at, top(pt, 列带起点) }
//   cols[].chip '列名'（原表全尺寸时在列上方浮出大号列名胶囊）· marks[] { find, at, who }（文字下的高亮，原文是段落时用）
//   thumb { at, box [x, y, w], dur 0.8 } · veil 0.74（没点亮处的白纱）· keepTag（缩小后仍保留表下的出处角标；默认淡出，交给图卡角标）
// 返回 { board, pose(t), rect(find, n, within) -> t => [x,y,w,h]（该文字在屏上的框）,
//        from(find, at, o) -> 给 bars / bigNumber 的 item.from（自动在该格画一个圈）}
// 护栏：同一张原表只点亮原文比较的行；行列点亮只是「引导阅读」。
import { S, A, vis, el, sv, on, p, ease, lerp } from '../core.js';
import { Board } from '../paper.js';
import { CH, FS, colorOf, rgba, need, srcTag, label } from './chart-core.js';

let maskN = 0;

export async function tableCrop(scr, spec) {
  need(spec.src && spec.src.ref && spec.src.p != null, 'tableCrop: 缺出处 src');
  const [bx, by, bw] = spec.box, clip = spec.clip, k = bw / (clip[2] - clip[0]);
  const holder = el('div', 'v4table', scr, { position: 'absolute', left: bx + 'px', top: by + 'px', transformOrigin: '0 0' });
  const board = await Board.make(holder, { base: spec.base, n: spec.n, x: 0, y: 0, k, clip });
  const bh = board.h;
  board.root.style.borderRadius = '10px';
  board.root.style.overflow = 'hidden';
  const tag = srcTag(holder, spec.src, { left: '0px', top: (bh + 14) + 'px' });
  tag.style.transformOrigin = '0 0';
  const TH = spec.thumb;
  const pose = t => {
    if (!TH) return { x: bx, y: by, s: 1 };
    const u = p(t, TH.at, TH.at + (TH.dur ?? 0.8), ease.inOut);
    return { x: lerp(bx, TH.box[0], u), y: lerp(by, TH.box[1], u), s: lerp(1, TH.box[2] / bw, u) };
  };
  // ---------- 点亮：白纱盖住没点亮的地方（SVG mask），行带 / 列带上色
  const ovs = board.ovs, [cx0, cy0, cx1, cy1] = clip;
  const defs = sv('defs', {}, ovs), mid = 'v4mask' + maskN++;
  const mask = sv('mask', { id: mid, maskUnits: 'userSpaceOnUse', x: cx0, y: cy0, width: cx1 - cx0, height: cy1 - cy0 }, defs);
  sv('rect', { x: cx0, y: cy0, width: cx1 - cx0, height: cy1 - cy0, fill: '#fff' }, mask);
  const veil = sv('rect', { x: cx0, y: cy0, width: cx1 - cx0, height: cy1 - cy0, fill: '#fbfaf5', mask: `url(#${mid})`, opacity: 0 }, ovs);
  const VEIL = spec.veil ?? 0.74;
  const chips = [];   // 点亮的列上方浮出的大号列名胶囊（屏幕层，原表全尺寸时才显示）
  const lit = [];   // { hole, band, at }
  const pad = 2.2;
  for (const R of spec.rows || []) {
    const b = board.box(R.find, R.n || 0, R.within || clip);
    const yy0 = b[1] - pad, yy1 = b[3] + pad;
    const hole = sv('rect', { x: cx0, y: yy0, width: cx1 - cx0, height: yy1 - yy0, fill: '#000', 'fill-opacity': 0 }, mask);
    const band = sv('rect', { x: cx0, y: yy0, width: 0, height: yy1 - yy0, fill: rgba(colorOf(R.who || 'ours'), R.who === 'ours' || !R.who ? 0.34 : 0.30), rx: 1.5 }, ovs);
    ovs.insertBefore(band, veil.nextSibling);
    lit.push({ hole, band, at: R.at, kind: 'row', x0: cx0, w: cx1 - cx0 });
  }
  for (const C of spec.cols || []) {
    const b = board.box(C.find, C.n || 0, C.within || clip);
    const xx0 = b[0] - pad * 1.6, xx1 = b[2] + pad * 1.6, top = C.top ?? b[1] - pad;
    const hole = sv('rect', { x: xx0, y: top, width: xx1 - xx0, height: cy1 - top, fill: '#000', 'fill-opacity': 0 }, mask);
    const band = sv('rect', { x: xx0, y: top, width: xx1 - xx0, height: 0, fill: rgba(CH.read, 0.16), rx: 1.5 }, ovs);
    lit.push({ hole, band, at: C.at, kind: 'col', y0: top, h: cy1 - top });
    if (C.chip) {
      const lb = board.local([xx0, top, xx1, top]);
      const chip = label(scr, C.chip, bx + (lb[0] + lb[2]) / 2, by + lb[1] - 14, 'bc', { font: `700 ${FS.cap}px/1 GSans`, color: '#fff', padding: '10px 16px', borderRadius: '999px',
        background: rgba(CH.read, 0.9), boxShadow: '0 8px 24px rgba(0,0,0,.35)', zIndex: 30 });
      chips.push({ el: chip, at: C.at });
    }
  }
  for (const M of spec.marks || []) {
    for (const b of board.find(M.find, M.n || 0, M.within || clip)) {
      const hole = sv('rect', { x: b[0] - 1, y: b[1] - 1.5, width: b[2] - b[0] + 2, height: b[3] - b[1] + 3, fill: '#000', 'fill-opacity': 0 }, mask);
      const band = sv('rect', { x: b[0] - 1, y: b[1] - 1.5, width: 0, height: b[3] - b[1] + 3, fill: rgba(colorOf(M.who || 'read'), 0.3), rx: 1.2 }, ovs);
      lit.push({ hole, band, at: M.at, kind: 'row', x0: b[0] - 1, w: b[2] - b[0] + 2 });
    }
  }
  const rings = [];
  const first = lit.length ? Math.min(...lit.map(l => l.at)) : null;
  on(t => {
    const P = pose(t), o = Math.min(p(t, spec.a, spec.a + 0.5, ease.out), 1 - p(t, spec.b - 0.45, spec.b, ease.in));
    vis(holder, o);
    if (o <= 0) { for (const c of chips) vis(c.el, 0); return; }
    const rise = (1 - p(t, spec.a, spec.a + 0.6, ease.out)) * 24;
    S(holder, 'transform', `translate(${(P.x - bx).toFixed(2)}px,${(P.y - by + rise).toFixed(2)}px) scale(${P.s.toFixed(5)})`);
    S(tag, 'transform', `scale(${(1 / Math.max(P.s, 0.3)).toFixed(4)})`);   // 缩略图上的出处角标保持可读
    if (first != null) A(veil, 'opacity', (VEIL * p(t, first, first + 0.45)).toFixed(3));
    const sh = TH ? p(t, TH.at, TH.at + 0.35) : 0;
    S(tag, 'opacity', (1 - (spec.keepTag ? 0 : sh)).toFixed(3));        // 缩成缩略图后，出处交给图卡右上角（一屏一个角标）
    for (const c of chips) { const u = Math.min(p(t, c.at + 0.2, c.at + 0.6, ease.out), 1 - sh, o); vis(c.el, u); if (u > 0) S(c.el, 'transform', `${c.el.dataset.base} translateY(${((1 - u) * 10).toFixed(1)}px)`); }
    for (const l of lit) {
      const u = p(t, l.at, l.at + 0.55, ease.out);
      A(l.hole, 'fill-opacity', u.toFixed(3));
      if (l.kind === 'row') A(l.band, 'width', (l.w * u).toFixed(2)); else A(l.band, 'height', (l.h * u).toFixed(2));
    }
    for (const r of rings) { const u = p(t, r.at, r.at + 0.3, ease.out); A(r.el, 'opacity', u.toFixed(3)); }
  });
  const rect = (find, n = 0, within = null) => {
    const b = board.box(find, n, within || clip), loc = board.local(b);
    return t => { const P = pose(t); return [P.x + loc[0] * P.s, P.y + loc[1] * P.s, (loc[2] - loc[0]) * P.s, (loc[3] - loc[1]) * P.s]; };
  };
  const from = (find, at, o = {}) => {
    const b = board.box(find, o.n || 0, o.within || clip);
    const ring = sv('rect', { x: b[0] - 1.6, y: b[1] - 1.6, width: b[2] - b[0] + 3.2, height: b[3] - b[1] + 3.2, rx: 1.8, fill: 'none', stroke: colorOf(o.who || 'read'), 'stroke-width': 0.9, opacity: 0 }, ovs);
    rings.push({ el: ring, at });
    return { at, dur: o.dur ?? 0.85, rect: rect(find, o.n || 0, o.within), ink: '#16181d' };
  };
  return { board, pose, rect, from, holder, h: bh };
}
