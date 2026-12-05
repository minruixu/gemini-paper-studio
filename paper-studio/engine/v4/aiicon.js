// AI 生成的物件图标（assets/icons/v4/<库名>/<name>.png，由 paper-studio/tools/icon_set.py 生成）当 MechSet 物件的「脸」。
// Vertex + Codex 能力实验室 2026-11-28 采纳（双评审 PASS）。卡片：paper-studio/upgrade-v4/vertex/AI图标卡.md。
//   import { aiIcon, AI_BADGE } from '../../engine/v4/aiicon.js';
//   S.node({ ..., media: aiIcon('core-a', 'model') })                 // 深色玻璃卡：默认垫深色底板
//   S.node({ kind: 'paper', ..., media: aiIcon('core-a', 'program', { plate: false }) })   // 浅色纸卡：不垫底板
//   schemBadge(scr, { text: 'schematic · 据 Figure 3 重绘' + AI_BADGE, ... })   // 用了 AI 图标的布景必须加
// 只给通用物件用（模型、程序、打分器、沙箱、数据集、测试、存档…）；论文自己的符号继续用 S.paperBit。
// 已有：core-a = improver model program utility sandbox candidates；core-b = agent dataset tests gpu archive tree
//   （python3 paper-studio/tools/icon_set.py list）。

export const AI_BADGE = ' · 图标 AI 生成';

/** 返回一个 DOM 元素，交给 node({ media }) / relabel 的 media。o: { h 图标高 px（默认 96，成片里 ≥ 80）, plate（默认 true） } */
export function aiIcon(lib, name, o = {}) {
  const h = o.h ?? 96, plate = o.plate ?? true;
  const w = document.createElement('div');
  w.style.cssText = 'margin:0 auto 8px;width:max-content;' + (plate
    ? 'padding:6px 10px;border-radius:14px;background:rgba(8,12,20,.62);box-shadow:inset 0 0 0 1px rgba(255,255,255,.08)'
    : 'padding:2px 4px');
  const i = document.createElement('img');
  i.src = `/assets/icons/v4/${lib}/${name}.png`;
  i.style.cssText = `height:${h}px;display:block`;
  i.alt = name;
  w.appendChild(i);
  return w;
}
