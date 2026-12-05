// paper-studio v4 · 结果段图表组件（图表实验室，2026-11-28）。入口：builder 只 import 这个文件。
//   import { chartTheme, chartFrame, bars, barCompare, groupBars, lineChart, bigNumber, numPair, tableCrop, scatter, radar } from '../../engine/v4/chart.js';
// 一页速查：engine/v4/图表速查.md（每个组件的用法、最小示例、护栏、版式尺寸）。试验片：upgrade-v4/chart/film.js + seg/results.js。
//
// 组件（都画在屏幕层 scr，不跟世界相机走；每一帧只由 t 决定）：
//   chartFrame  玻璃图卡：标题 40 px + 条件行 + 右上出处角标；一张卡里放几个部件时把它作为 into 传下去
//   bars        柱状 / 横条：基线 vs 本文、多指标小多图（各自从 0 起）、差值「幽灵段」、点名圈、飞入数字
//   barCompare  bars 的单面板简写；groupBars 多模型分组柱（同一把尺）
//   lineChart   折线 / 阶梯线：只描一次；对数 / 倒置轴照原图并注明；点取自原文或原图矢量路径（upgrade-v4/chart/trace_curve.py）
//   bigNumber   大号主数字（≥96 px），可从原文 / 原表的位置飞出放大，可带 0 起的范围条；numPair「从 A 到 B」
//   tableCrop   原表 / 原文截图（矢量）：一行一列点亮、白纱压暗其余，数字从格子里升起（.from），之后缩成角落出处
//   scatter / radar  只在原图就是散点 / 雷达时用
// 护栏写在组件里（加载时检查，失败即加载失败）：出处、条件、单位必填；数值写原文字符串；柱从 0 起；差值写 kind + said 并复算；
// 不滚动计数；生长只一次。细则见 chart-core.js 开头。
export { CH, FS, chartTheme, chartFrame, srcTag, num, checkDelta } from './chart-core.js';
export { bars, barCompare, groupBars } from './chart-bars.js';
export { lineChart } from './chart-line.js';
export { bigNumber, numPair } from './chart-num.js';
export { tableCrop } from './chart-table.js';
export { scatter, radar } from './chart-xy.js';
