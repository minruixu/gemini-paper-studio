// v4 图表实验室 · 柱状图：基线 vs 本文、多面板（每个指标自己的轴）、多模型分组柱、横向条形。
//
// 最小示例（基线 vs 本文，竖柱，一个面板）：
//   import { bars } from '../../engine/v4/chart.js';
//   bars(scr, { box: [80, 128, 1760, 800], a: at('R01', 'Table1'), b: st('R02') + 2,
//     title: 'EdgeBench · GPT-5.6 Sol', cond: 'Pi vs SoL-Pi [Efficiency] · 51 个公开任务', src: { ref: 'Table 1', p: 6 },
//     panels: [{ title: 'Total tokens ↓', unit: 'B', items: [
//         { id: 'pi', name: 'Pi', v: '2.1538', who: 'base', at: t1 },
//         { id: 'sol', name: 'SoL-Pi [Efficiency]', v: '1.0990', who: 'ours', at: t1 + 0.15 }],
//       delta: { from: 'pi', to: 'sol', kind: 'rel', text: '−49.0%', cap: '比 Pi', at: t2,
//                said: '1.10 B tokens, 49.0% fewer than Pi' } }] });
//
// spec（* = 必填）：
//   *box [x,y,w,h] 屏幕 px · *a *b 卡片在屏时间（≥4 s）· *title · *cond 条件 · *src {ref, p, note?}
//   orient 'v'（默认）| 'h' 横向条形（类名长、原图是横条时用）
//   shared  false（默认，每个面板各自从 0 起的轴，屏上写「各面板刻度不同」）| true（同单位同指标，共用一把尺）
//   layout  'cols'（默认左右排）| 'rows'（上下排）| [[x,y,w,h], ...] 卡内坐标
//   *panels[]: { title, *unit, pre '$', post '', max '1,500'（原图轴顶，字符串）, ticks ['0','1,500'],
//               axisFrom {v:'1,000', why:'原图如此'}（柱子不从 0 起时必须写，屏上标出）, at,
//               *items[]: { id, *name, *v '原文字符串', who 'ours'|'base'|'base2'|'base3'|'other'|#hex, *at, from（飞入，见 tableRise.from）, sub '小注' },
//               groups[]: { name, items[] }（分组柱，只竖向；同组相邻，组名在下，图例自动生成）,
//               delta: { *from id, *to id, *kind 'rel'|'pp'|'ratio'|'abs', *text '−49.0%', *said '原文那句话', cap '比 Pi', *at, src（来自别的表时写，屏上另挂角标） } }
//   marks[]: { at, panel, item, note '原文的话', dim true（其余柱变暗）}
//   valuePx 56（数值字号，≥56）· labelPx 26 · labelW（横向类名列宽上限，按最长类名自动收）· rowH（横向行高）
//   namesOnce true（layout 'cols' 横条：各面板行相同，类名只写一列）· delta.place 'end' | 'head'（默认自动）
//   keepBaseShades true（默认：整次调用没有差值时所有基线统一中灰 baseN；有差值时参照亮灰 base、其他暗灰 base2）
// 横条版式：[类名][数值列，右对齐][条][差值]；同一次调用里所有面板零线、条尾对齐；差值等飞入数字落地后才出现。
// 返回 { card, anchor(panel, id) } —— anchor 给出该柱数值标签在屏上的锚点。
import { S, vis, el, sv, on, p, ease, clamp, lerp } from '../core.js';
import { CH, FS, colorOf, rgba, num, need, guardBase, checkDelta, KIND_CAP, KIND_SUF, chartFrame, label, numHtml, popAt, grow, flyNum, srcTag } from './chart-core.js';

const estW = (s, px) => String(s).length * px * 0.6;
const estTxt = (s, px) => [...String(s || '')].reduce((w, c) => w + (/[\u3000-\u9fff\uff00-\uffef]/.test(c) ? px : px * 0.56), 0);
/** 差值标签：「比 Pi −49.0%」「保留 Pi 的 93.7%」「+2.4 个百分点」；kind 只决定后缀，不决定算法（算法在 checkDelta） */
function deltaHtml(D, VP, stack = false) {
  const long = D.cap && estTxt(D.cap, FS.cap) > 150 && !stack;   // 长说明折成两行小字，放在数字左边
  const cap = !D.cap ? '' : long
    ? `<span style="display:inline-block;vertical-align:middle;width:170px;white-space:normal;text-align:right;font:650 ${FS.tick}px/1.12 GSans;color:${CH.mute};margin-right:12px">${D.cap}</span>`
    : `<span style="font:650 ${FS.cap}px/1 GSans;color:${CH.mute};margin-right:12px">${D.cap}</span>`;
  const suf = KIND_SUF[D.kind] ? `<span style="font:650 ${FS.cap}px/1 GSans;color:${CH.mute};margin-left:10px">${KIND_SUF[D.kind]}</span>` : '';
  return stack ? `<div style="margin-bottom:8px">${cap}</div>${numHtml(D.text, VP, colorOf('ours'))}${suf}` : `${cap}${numHtml(D.text, VP, colorOf('ours'))}${suf}`;
}
const estDelta = (D, VP) => Math.min(estTxt(D.cap, FS.cap), estTxt(D.cap, FS.cap) > 150 ? 170 : 1e9) + 12 + estW(D.text, VP) * 0.92 + (KIND_SUF[D.kind] ? estTxt(KIND_SUF[D.kind], FS.cap) + 10 : 0);

function barStyle(who, orient, flat = false) {
  if (flat && /^base\d?$/.test(who)) who = 'baseN';   // 没有差值参照时，所有基线同一个中灰（不暗示谁更重要）
  const c = colorOf(who), ours = who === 'ours';
  const dir = orient === 'h' ? '90deg' : '0deg';
  return {
    background: ours ? `linear-gradient(${dir}, ${rgba(c, 0.78)}, ${c})` : `linear-gradient(${dir}, ${rgba(c, 0.62)}, ${rgba(c, 0.92)})`,
    boxShadow: ours ? `0 0 34px ${rgba(c, 0.38)}, inset 0 1px 0 rgba(255,255,255,.45)` : 'inset 0 1px 0 rgba(255,255,255,.22)',
  };
}

export function bars(scr, spec) {
  if (!spec.into) guardBase(spec, 'bars');
  if (spec.into) spec.a = spec.into.a, spec.b = spec.into.b;
  const orient = spec.orient || 'v', VP = spec.valuePx ?? FS.key, LP = spec.labelPx ?? FS.label;
  need(VP >= 56, 'bars: 数值字号 valuePx 不能小于 56');
  need(spec.panels && spec.panels.length, 'bars: 缺 panels');
  const F = spec.into || chartFrame(scr, spec);
  const { card } = F;
  const [cx0, cy0, cw, ch] = spec.area || [44, F.head, F.w - 88, F.h - F.head - 34];
  const n = spec.panels.length;
  // 横条的公共尺寸：类名列宽按最长类名自动收（上限 labelW），数值列、差值预留取所有面板的最大值 → 各面板零线、条尾对齐
  const LP0 = spec.labelPx ?? FS.label, orient0 = spec.orient || 'v';
  const itemsAll = spec.panels.flatMap(P => P.items || P.groups.flatMap(g => g.items));
  const LWmax = spec.labelW ?? 360;
  const LWc = Math.min(LWmax, Math.max(...itemsAll.map(i => estTxt(i.name, LP0))) + 40);
  const namesOnce = !!spec.namesOnce && orient0 === 'h' && spec.layout !== 'rows';
  const GAP = 60;
  const boxes = Array.isArray(spec.layout) ? spec.layout
    : spec.layout === 'rows' ? spec.panels.map((_, i) => [cx0, cy0 + i * (ch + 40) / n, cw, (ch + 40) / n - 40])
    : namesOnce ? spec.panels.map((_, i) => { const w1 = (cw - LWc - GAP * (n - 1)) / n; return [cx0 + (i ? LWc + i * (w1 + GAP) : 0), cy0, w1 + (i ? 0 : LWc), ch]; })
    : spec.panels.map((_, i) => [cx0 + i * (cw + GAP) / n, cy0, (cw + GAP) / n - GAP, ch]);

  // ---------- 护栏：数值、单位、轴、差值
  const allVals = [];
  spec.panels.forEach((P, pi) => {
    need(P.unit != null && String(P.unit).trim() !== '', `bars 面板 ${pi}: 缺单位 unit`);
    P.items = P.items || P.groups.flatMap(g => g.items.map(it => ({ ...it, group: g.name })));
    for (const it of P.items) { it.id = it.id || it.name; it.val = num(it.v); need(it.at != null, `bars: ${it.name} 缺出现时间 at`); }
    P.lo = P.axisFrom ? num(P.axisFrom.v) : 0;
    need(!P.axisFrom || P.axisFrom.why, `bars 面板 ${pi}: 轴不从 0 起必须写 axisFrom.why（原图如此）`);
    need(P.items.every(it => it.val >= P.lo), `bars 面板 ${pi}: 有值小于轴起点`);
    allVals.push(...P.items.map(it => it.val));
    if (P.delta) {
      const D = P.delta, f = P.items.find(i => i.id === D.from), t = P.items.find(i => i.id === D.to);
      need(f && t, `bars 面板 ${pi}: delta 的 from/to 找不到柱子`);
      need(D.said && D.said.length > 8, `bars 面板 ${pi}: delta 必须写 said（原文说这个差值的那句话）——原文没说的对比不上屏`);
      need(!(D.kind === 'pp' && !/%/.test(P.unit)), `bars 面板 ${pi}: kind 'pp'（百分点）只用于单位是 % 的指标`);
      need(!(D.kind === 'rel' && /%/.test(P.unit) && !D.relOfPercent), `bars 面板 ${pi}: 指标本身是 %，相对变化容易和百分点混；确实是相对变化就写 relOfPercent: true`);
      checkDelta(D.kind, D.text, f.val, t.val, `bars 面板 ${pi} delta`);
    }
  });
  const shareMax = spec.shared ? Math.max(...allVals) : null;
  const flat = !spec.panels.some(P => P.delta) && spec.keepBaseShades !== true;
  const VWc = Math.max(...spec.panels.map(P => Math.max(...P.items.map(i => estW((P.pre || '') + i.v + (P.post || ''), VP))))) * 0.92 + 6;
  const dWc = Math.max(0, ...spec.panels.filter(P => P.delta).map(P => estDelta(P.delta, VP) + 28));
  // 差值标签：数值从原表飞入时，等数字落地再出现
  const landOf = it => (it && it.from ? it.from.at + (it.from.dur ?? 0.85) : -1e9);
  for (const P of spec.panels) if (P.delta) {
    const f = P.items.find(i => i.id === P.delta.from), t2 = P.items.find(i => i.id === P.delta.to);
    P.delta.at = Math.max(P.delta.at, landOf(f) + 0.1, landOf(t2) + 0.1, t2.at + 0.5);
  }
  if (!spec.shared && n > 1 && !spec.noScaleNote) {
    const sameUnit = spec.panels.every(P => P.unit === spec.panels[0].unit);
    if (sameUnit) label(card, '各面板刻度不同', F.w - 44, F.h - 22, 'rb', { font: `550 ${FS.tick}px/1 GSans`, color: CH.faint });
  }

  const anchors = {};
  spec.panels.forEach((P, pi) => {
    const [px, py, pw, ph] = boxes[pi];
    const top = P.max ? num(P.max) : (shareMax ?? Math.max(...P.items.map(i => i.val)));
    const pAt = P.at ?? Math.min(...P.items.map(i => i.at)) - 0.3;
    const fade = [];   // [node, at] 面板框架元素
    const ttlX = namesOnce ? px + (pi ? 0 : LWc) : px;   // 共用类名列时，各面板标题对齐到自己的数值列
    const ttl = label(card, `${P.title}<span style="font:550 ${FS.cap}px GSans;color:${CH.mute};margin-left:12px">${P.unit}</span>`, ttlX, py, 'lt',
      { font: `700 ${FS.panel}px/1.15 GSans`, color: CH.ink });
    fade.push(ttl);
    const pre = P.pre || '', post = P.post || '';
    const D = P.delta;
    const tgt = D && P.items.find(i => i.id === D.to), ref = D && P.items.find(i => i.id === D.from);

    if (orient === 'v') {
      // ---------------------------------------------------------- 竖柱
      const legend = P.groups ? 46 : 0;
      const pTop = py + 52 + legend + (D ? 128 : 84), pBot = py + ph - (P.groups ? 92 : 62);
      const H = pBot - pTop;
      const groups = P.groups || [{ name: null, items: P.items }];
      const nb = P.items.length, ng = groups.length, gGap = P.groups ? 0.6 : 0;
      const slot = pw / (nb + gGap * (ng - 1) + (P.groups ? 0 : 0));
      const bw = Math.min(slot * (P.groups ? 0.78 : 0.56), 200);
      const yOf = v => pBot - (v - P.lo) / (top - P.lo) * H;
      // 零线和 0（或原图的起点）
      const base = el('div', '', card, { position: 'absolute', left: px + 'px', top: pBot + 'px', width: pw + 'px', height: '2px', background: CH.axis });
      fade.push(base, label(card, P.lo === 0 ? '0' : `${P.axisFrom.v}（轴起点同原图）`, px - 10, pBot, 'rc', { font: `600 ${FS.tick}px/1 GNum`, color: CH.faint }));
      for (const tk of P.ticks || []) {
        if (num(tk) === P.lo) continue;
        const ty = yOf(num(tk));
        fade.push(el('div', '', card, { position: 'absolute', left: px + 'px', top: ty + 'px', width: pw + 'px', height: '1px', background: CH.grid }),
          label(card, tk, px - 10, ty, 'rc', { font: `600 ${FS.tick}px/1 GNum`, color: CH.faint }));
      }
      let k = 0;
      groups.forEach((g, gi) => {
        const g0 = k;
        for (const it of g.items) {
          const id = it.id || it.name, item = P.items.find(i => i.id === id);
          const cx = px + slot * (k + gi * gGap + 0.5), x0 = cx - bw / 2, yv = yOf(item.val);
          const bar = el('div', 'v4bar', card, { position: 'absolute', left: x0 + 'px', width: bw + 'px', borderRadius: '12px 12px 3px 3px', ...barStyle(item.who, 'v', flat) });
          const valColor = item.who === 'ours' ? colorOf('ours') : CH.ink;
          const vText = pre + item.v + post;
          const [vx, vy, vAnchor] = [cx, yv - 14, 'bc'];   // 数值一律在柱顶上方
          const vl = label(card, numHtml(vText, VP, valColor), vx, vy, vAnchor);
          const nm = label(card, item.name, cx, pBot + 14, 'tc', { font: `${item.who === 'ours' ? 700 : 600} ${FS.cap}px/1.2 GSans`,
            color: item.who === 'ours' ? '#fff' : CH.mute, whiteSpace: 'normal', width: Math.min(slot - 10, 260) + 'px', textAlign: 'center' });
          if (P.groups) nm.remove();
          anchors[pi + ':' + id] = { x: F.x + vx, y: F.y + vy, anchor: vAnchor };
          const fly = item.from ? flyNum(scr, vText, item.from, anchors[pi + ':' + id], VP, valColor) : null;
          on(t => {
            const g = grow(t, fly ? Math.max(item.at, fly.land - 0.15) : item.at, 0.8), out = 1 - p(t, spec.b - 0.45, spec.b, ease.in);
            const o = Math.min(g > 0 ? 1 : 0, out);
            vis(bar, o);
            if (o > 0) { const hh = (pBot - yv) * g; S(bar, 'top', (pBot - hh).toFixed(2) + 'px'); S(bar, 'height', hh.toFixed(2) + 'px'); }
            popAt(vl, t, fly ? fly.land : item.at + 0.5, spec.b, { base: vl.dataset.base, dur: fly ? 0.01 : 0.45 });
            if (!P.groups) popAt(nm, t, Math.min(item.at, pAt + 0.1), spec.b, { base: nm.dataset.base });
          });
          item._geo = { cx, x0, bw, yv, pBot }; item._bar = bar;
          k++;
        }
        if (P.groups && g.name) {
          const gx0 = px + slot * (g0 + gi * gGap), gx1 = px + slot * (k + gi * gGap);
          fade.push(label(card, g.name, (gx0 + gx1) / 2, pBot + 16, 'tc', { font: `650 ${FS.cap}px/1.2 GSans`, color: CH.ink, whiteSpace: 'normal', width: (gx1 - gx0 - 8) + 'px', textAlign: 'center' }));
        }
      });
      if (P.groups) {   // 图例：系列名 + 颜色，按第一组的顺序
        const lg = el('div', '', card, { position: 'absolute', left: px + 'px', top: py + 46 + 'px', display: 'flex', gap: '26px', font: `600 ${FS.tick}px/1 GSans`, color: CH.mute });
        lg.innerHTML = groups[0].items.map(i => `<span style="display:flex;align-items:center;gap:9px"><i style="width:16px;height:16px;border-radius:4px;background:${colorOf(i.who)}"></i>${i.series || i.name}</span>`).join('');
        fade.push(lg);
      }
      if (D) {   // 差值：目标柱上方的虚线「幽灵段」= 差出来的那一截，标签在它上面
        const { cx, x0, bw: w0, yv } = tgt._geo, yr = yOf(ref.val), yHi = Math.min(yv, yr), yLo = Math.max(yv, yr);
        const ghost = el('div', 'v4ghost', card, { position: 'absolute', left: x0 + 'px', width: w0 + 'px', borderRadius: '12px 12px 0 0', boxSizing: 'border-box',
          border: `2px dashed ${rgba(colorOf(ref.who), 0.85)}`, borderBottom: 'none',
          background: `repeating-linear-gradient(135deg, ${rgba(colorOf(ref.who), 0.12)} 0 7px, transparent 7px 15px)` });
        const ln = el('div', '', card, { position: 'absolute', left: Math.min(ref._geo.x0, x0) + 'px', width: Math.abs(ref._geo.x0 - x0) + w0 + 'px', top: yr + 'px', height: '0', borderTop: `2px dashed ${rgba(colorOf(ref.who), 0.6)}` });
        const dl = label(card, deltaHtml(D, VP, true), cx, Math.min(yHi, yv - VP - 22) - 14, 'bc', { textAlign: 'center' });
        if (D.src) srcTag(card, D.src, { left: cx - 90 + 'px', top: (yHi - 150) + 'px' }).classList.add('v4dsrc');
        const dsrc = D.src ? card.querySelector('.v4dsrc:last-of-type') : null;
        on(t => {
          const g = grow(t, D.at, 0.6), out = 1 - p(t, spec.b - 0.45, spec.b, ease.in);
          vis(ghost, Math.min(g > 0 ? 1 : 0, out)); vis(ln, Math.min(p(t, D.at, D.at + 0.3), out) * 0.9);
          if (g > 0) { const hh = (yLo - yHi) * g; S(ghost, 'top', (yLo - hh).toFixed(2) + 'px'); S(ghost, 'height', hh.toFixed(2) + 'px'); }
          popAt(dl, t, D.at + 0.35, spec.b, { base: dl.dataset.base });
          if (dsrc) popAt(dsrc, t, D.at + 0.5, spec.b);
        });
      }
    } else {
      // ---------------------------------------------------------- 横条：[类名][数值列，右对齐][条][差值]
      // 数值放在条前的固定列里（像表格），条尾只留给差值，二者永不相撞
      const LW = namesOnce && pi > 0 ? 0 : (P.labelW ?? LWc);
      const head = 58, nR = P.items.length;
      const RH = Math.min(P.rowH ?? spec.rowH ?? 96, (ph - head) / nR);
      need(RH >= VP + 8, `bars 横向: 行高 ${RH.toFixed(0)} px 放不下 ${VP}px 的数字，减少行数或加高面板`);
      const VW = VWc;
      const x0 = px + LW + VW + 26, span = pw - (x0 - px);
      const fitsEnd = dWc > 0 && span - dWc >= 0.45 * span;
      const place = D ? (D.place || (fitsEnd ? 'end' : 'head')) : null;   // 条尾放不下就放到面板标题行右侧，并画引线
      const L = span - (fitsEnd ? dWc : 12);
      const xOf = v => x0 + (v - P.lo) / (top - P.lo) * L;
      const ax = el('div', '', card, { position: 'absolute', left: x0 + 'px', top: py + head - 6 + 'px', width: '2px', height: nR * RH + 12 + 'px', background: CH.axis });
      fade.push(ax, label(card, P.lo === 0 ? '0' : `${P.axisFrom.v}（轴起点同原图）`, x0, py + head + nR * RH + 10, 'tc', { font: `600 ${FS.tick}px/1 GNum`, color: CH.faint }));
      for (const tk of P.ticks || []) {
        if (num(tk) === P.lo) continue;
        const tx = xOf(num(tk));
        fade.push(el('div', '', card, { position: 'absolute', left: tx + 'px', top: py + head - 6 + 'px', width: '1px', height: nR * RH + 12 + 'px', background: CH.grid }),
          label(card, tk, tx, py + head + nR * RH + 10, 'tc', { font: `600 ${FS.tick}px/1 GNum`, color: CH.faint }));
      }
      P.items.forEach((item, r) => {
        const cy = py + head + RH * (r + 0.5), bh = Math.min(RH * 0.6, 54), xv = xOf(item.val);
        const bar = el('div', 'v4bar', card, { position: 'absolute', left: x0 + 'px', top: cy - bh / 2 + 'px', height: bh + 'px', borderRadius: '3px 12px 12px 3px', ...barStyle(item.who, 'h', flat) });
        const valColor = item.who === 'ours' ? colorOf('ours') : 'rgba(244,246,250,.9)';
        const vText = pre + item.v + post;
        const vl = label(card, numHtml(vText, VP, valColor), x0 - 22, cy, 'rc');
        const nm = namesOnce && pi > 0 ? null : label(card, item.name + (item.sub ? `<div style="font:550 ${FS.tick}px/1.2 GSans;color:${CH.mute};margin-top:4px">${item.sub}</div>` : ''), px + LW - 18, cy, 'rc',
          { font: `${item.who === 'ours' ? 700 : 600} ${LP}px/1.15 GSans`, color: item.who === 'ours' ? '#fff' : CH.mute, textAlign: 'right', whiteSpace: 'normal', width: (LW - 24) + 'px' });
        anchors[pi + ':' + item.id] = { x: F.x + x0 - 22, y: F.y + cy, anchor: 'rc' };
        const fly = item.from ? flyNum(scr, vText, item.from, anchors[pi + ':' + item.id], VP, valColor.startsWith('#') ? valColor : '#f4f6fa') : null;
        on(t => {
          const g = grow(t, fly ? Math.max(item.at, fly.land - 0.15) : item.at, 0.8), out = 1 - p(t, spec.b - 0.45, spec.b, ease.in);
          vis(bar, Math.min(g > 0 ? 1 : 0, out));
          if (g > 0) S(bar, 'width', Math.max(2, (xv - x0) * g).toFixed(2) + 'px');
          popAt(vl, t, fly ? fly.land : item.at + 0.35, spec.b, { base: vl.dataset.base, dur: fly ? 0.01 : 0.45 });
          if (nm) popAt(nm, t, Math.min(item.at, pAt + 0.1), spec.b, { base: nm.dataset.base });
        });
        item._geo = { cy, bh, xv, rh: RH, x1: x0 + L + (place === 'end' ? dWc : 0) }; item._bar = bar;
      });
      if (D) {   // 差值：目标条尾到参照值的虚线「幽灵段」= 差出来的那一截；标签在条尾（或标题行右侧）
        const { cy, bh, xv } = tgt._geo, xr = xOf(ref.val), xL = Math.min(xv, xr), xR = Math.max(xv, xr);
        const ghost = el('div', 'v4ghost', card, { position: 'absolute', left: xL + 'px', top: cy - bh / 2 + 'px', height: bh + 'px', borderRadius: '0 12px 12px 0', boxSizing: 'border-box',
          border: `2px dashed ${rgba(colorOf(ref.who), 0.85)}`, borderLeft: 'none',
          background: `repeating-linear-gradient(135deg, ${rgba(colorOf(ref.who), 0.2)} 0 7px, transparent 7px 15px)` });
        const ln = el('div', '', card, { position: 'absolute', left: xr + 'px', top: Math.min(ref._geo.cy, cy) - bh / 2 + 'px', width: '0', height: Math.abs(ref._geo.cy - cy) + bh + 'px', borderLeft: `2px dashed ${rgba(colorOf(ref.who), 0.6)}` });
        const dl = place === 'end' ? label(card, deltaHtml(D, VP), xR + 22, cy, 'lc') : label(card, deltaHtml(D, VP), px + pw, py + 26, 'rc');
        // 标签在标题行时：一条虚线引线从标签落到幽灵段，指明说的是哪一截
        let lead = null;
        if (place !== 'end') {
          const lx = Math.min(px + pw - 40, (xL + xR) / 2), ly0 = py + 26 + VP * 0.5, ly1 = cy - bh / 2 - 2;
          lead = el('div', '', card, { position: 'absolute', left: lx + 'px', top: ly0 + 'px', width: '0', height: Math.max(0, ly1 - ly0) + 'px', borderLeft: `2px dashed ${rgba(colorOf('ours'), 0.7)}` });
        }
        const dsrc = D.src ? srcTag(card, D.src, place === 'end' ? { left: xR + 22 + 'px', top: (cy + VP * 0.55) + 'px' } : { right: (F.w - px - pw) + 'px', top: (py + 62) + 'px' }) : null;
        on(t => {
          const g = grow(t, D.at, 0.6), out = 1 - p(t, spec.b - 0.45, spec.b, ease.in);
          vis(ghost, Math.min(g > 0 ? 1 : 0, out)); vis(ln, Math.min(p(t, D.at, D.at + 0.3), out) * 0.9);
          if (g > 0) S(ghost, 'width', ((xR - xL) * g).toFixed(2) + 'px');
          popAt(dl, t, D.at + 0.35, spec.b, { base: dl.dataset.base });
          if (lead) vis(lead, Math.min(p(t, D.at + 0.3, D.at + 0.6), out));
          if (dsrc) popAt(dsrc, t, D.at + 0.5, spec.b);
        });
      }
    }
    on(t => { for (const f of fade) popAt(f, t, pAt, spec.b, { base: f.dataset.base || '' }); });
  });

  // ---------- 共用类名列：偶数行铺一条贯通全宽的微亮底纹，帮眼睛横着找行
  if (namesOnce) {
    const P0 = spec.panels[0], zebra = [];
    P0.items.forEach((it, r) => { if (r % 2 === 1) zebra.push(el('div', '', card, { position: 'absolute', left: cx0 - 10 + 'px', width: cw + 20 + 'px', top: it._geo.cy - it._geo.rh / 2 + 'px', height: it._geo.rh + 'px', borderRadius: '10px', background: 'rgba(255,255,255,.035)' })); });
    for (const z of zebra) card.insertBefore(z, card.firstChild.nextSibling);
    const t0 = Math.min(...P0.items.map(i => i.at)) - 0.3;
    on(t => { for (const z of zebra) vis(z, Math.min(p(t, t0, t0 + 0.4), 1 - p(t, spec.b - 0.45, spec.b))); });
  }
  // ---------- 点名：圈出一根柱子（dim: 其余柱子变暗，只做一次不回来）；note 只写原文的话
  //   共用类名列时，同一行在各面板的圈合成一条贯通全宽的圈（只画第一次）
  const ringed = new Set();
  for (const M of spec.marks || []) {
    if (namesOnce) { if (ringed.has(M.item)) continue; ringed.add(M.item); }
    const pi = M.panel ?? 0, P = spec.panels[pi], it = P.items.find(i => i.id === M.item);
    need(it, `bars mark: 找不到 ${M.item}`);
    const [bx, , bw_] = boxes[pi], g = it._geo;
    const ringStyle = { position: 'absolute', border: `3px solid ${rgba('#ffffff', 0.85)}`, boxSizing: 'border-box', boxShadow: '0 0 26px rgba(255,255,255,.18)' };
    const ring = orient === 'v'
      ? el('div', '', card, { ...ringStyle, left: g.x0 - 14 + 'px', top: g.yv - VP - 34 + 'px', width: g.bw + 28 + 'px', height: g.pBot - g.yv + VP + 46 + 'px', borderRadius: '20px' })
      : namesOnce ? el('div', '', card, { ...ringStyle, left: cx0 - 10 + 'px', top: g.cy - g.bh / 2 - 12 + 'px', width: cw + 20 + 'px', height: g.bh + 24 + 'px', borderRadius: '16px' })
      : el('div', '', card, { ...ringStyle, left: bx - 8 + 'px', top: g.cy - g.bh / 2 - 12 + 'px', width: Math.min(bw_ + 16, g.x1 - bx + 30) + 'px', height: g.bh + 24 + 'px', borderRadius: '16px' });
    const nst = { font: `650 ${FS.cap}px/1.3 GSans`, color: '#fff', background: 'rgba(255,255,255,.10)', border: '1px solid rgba(255,255,255,.2)', padding: '9px 16px', borderRadius: '12px' };
    const note = !M.note ? null : orient === 'v' ? label(card, M.note, g.cx, g.yv - VP - 46, 'bc', nst) : label(card, M.note, bx + bw_, g.cy + g.bh / 2 + 20, 'rt', nst);
    const others = P.items.filter(o => o !== it);
    on(t => {
      const u = p(t, M.at, M.at + 0.4, ease.out), out = 1 - p(t, spec.b - 0.45, spec.b, ease.in);
      vis(ring, Math.min(u, out)); if (u > 0) S(ring, 'transform', `scale(${lerp(1.05, 1, u).toFixed(4)})`);
      if (note) popAt(note, t, M.at + 0.2, spec.b, { base: note.dataset.base });
      if (M.dim) { const d = p(t, M.at, M.at + 0.5); for (const o of others) S(o._bar, 'filter', d > 0 ? `saturate(${lerp(1, 0.35, d).toFixed(3)}) brightness(${lerp(1, 0.5, d).toFixed(3)})` : 'none'); }
    });
  }
  return { card, anchor: (pi, id) => anchors[pi + ':' + id], frame: F };
}

/** 基线 vs 本文：bars 的单面板简写。spec 同 bars，但直接写 unit / items / delta（不写 panels） */
export function barCompare(scr, spec) {
  const { unit, items, delta, pre, post, max, ticks, axisFrom, panelTitle, ...rest } = spec;
  return bars(scr, { ...rest, panels: [{ title: panelTitle || '', unit, items, delta, pre, post, max, ticks, axisFrom }] });
}
/** 多模型分组柱：bars 的竖向分组简写。groups = [{ name: 'GPT-5.6 Sol', items: [{ name, series, v, who, at }] }]，shared 默认 true */
export function groupBars(scr, spec) {
  const { unit, groups, pre, post, max, ticks, panelTitle, ...rest } = spec;
  return bars(scr, { shared: true, ...rest, orient: 'v', panels: [{ title: panelTitle || '', unit, groups, pre, post, max, ticks }] });
}
