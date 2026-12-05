// 3D 段成片自检（3D 实验室，2026-11-28）：找黑帧 / 单帧闪跳（NaN 经 bloom 扩散、画布没更新），列运动最猛的时段。
//   node paper-studio/engine/v4/world3d-check.mjs <clip.mp4> [--from a --to b] [--json]
// 原理：逐帧缩到 480×270，算相邻帧的平均差（YAVG of |f_i − f_{i−1}|）和每帧平均亮度。
//   闪跳 = 这一帧和前后两帧都差得很大（> 4 倍中位数且 > 20），而前后两帧之间差得小 —— 单独一帧坏了。
//   黑帧 = 亮度比前后两帧都低 40% 以上。
// 退出码：有闪跳 / 黑帧 → 1。STOP 试验段第 2 轮就是靠它抓到 10.80 s、17.33 s 两个黑帧（fresnel 着色器 pow 负数 = NaN）。
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const FF = path.join(ROOT, 'node_modules/@ffmpeg-installer/darwin-arm64/ffmpeg');
const argv = process.argv.slice(2), clip = argv.find(a => !a.startsWith('--') && /\.(mp4|mov|mkv)$/i.test(a));
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? Number(argv[i + 1]) : d; };
if (!clip) { console.error('usage: world3d-check.mjs <clip.mp4> [--from a --to b] [--json]'); process.exit(2); }

const run = vf => new Promise((res, rej) => {
  const p = spawn(FF, ['-v', 'error', '-i', clip, '-vf', vf, '-f', 'null', '-'], { stdio: ['ignore', 'pipe', 'pipe'] });
  let out = ''; p.stdout.on('data', d => (out += d)); p.stderr.on('data', d => (out += d));
  p.on('close', c => (c ? rej(new Error('ffmpeg ' + c)) : res(out)));
});
const parse = txt => {
  const v = []; let t = null;
  for (const line of txt.split('\n')) {
    const m = line.match(/pts_time:([\d.]+)/); if (m) t = Number(m[1]);
    const y = line.match(/YAVG=([\d.]+)/); if (y && t !== null) v.push([t, Number(y[1])]);
  }
  return v;
};
const diff = parse(await run('scale=480:270,tblend=all_mode=difference,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-'));
const lum = parse(await run('scale=480:270,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-'));
const a = opt('from', -1), b = opt('to', 1e9), inWin = t => t >= a && t <= b;
const med = [...diff.map(x => x[1])].sort((x, y) => x - y)[Math.floor(diff.length / 2)] || 1;
const pops = [], blacks = [];
// tblend output i compares frame i+1 with frame i: a single bad frame k shows as two big values (k−1→k, k→k+1)
for (let i = 1; i < diff.length; i++) {
  const [t, d1] = diff[i - 1], d2 = diff[i][1], thr = Math.max(4 * med, 20);
  const before = i >= 2 ? diff[i - 2][1] : 0, after = i + 1 < diff.length ? diff[i + 1][1] : 0;   // a fade / fast move is big on many frames
  if (d1 > thr && d2 > thr && before < 0.35 * Math.min(d1, d2) && after < 0.35 * Math.min(d1, d2) && inWin(t))
    pops.push({ t: +lum[i]?.[0]?.toFixed(3), in: +d1.toFixed(1), out: +d2.toFixed(1) });
}
for (let i = 1; i < lum.length - 1; i++) {
  const [t, y] = lum[i], y0 = lum[i - 1][1], y1 = lum[i + 1][1];
  if (y < 0.6 * Math.min(y0, y1) && inWin(t)) blacks.push({ t: +t.toFixed(3), luma: +y.toFixed(1), around: [+y0.toFixed(1), +y1.toFixed(1)] });
}
const buckets = new Map();
for (const [t, d] of diff) { const k = Math.floor(t * 2) / 2; buckets.set(k, Math.max(buckets.get(k) || 0, d)); }
const busiest = [...buckets].sort((x, y) => y[1] - x[1]).slice(0, 6).map(([k, d]) => `${k.toFixed(1)}–${(k + 0.5).toFixed(1)} s: ${d.toFixed(0)}`);
const rep = { clip: path.relative(ROOT, path.resolve(clip)), frames: lum.length, medianDiff: +med.toFixed(2), pops, blacks, busiest };
if (argv.includes('--json')) console.log(JSON.stringify(rep, null, 1));
else {
  console.log(`${rep.clip}: ${rep.frames} frames, median frame diff ${rep.medianDiff}`);
  console.log(pops.length ? `单帧闪跳 ${pops.length}: ` + pops.map(p => `${p.t}s (${p.in}/${p.out})`).join(', ') : '单帧闪跳: 无');
  console.log(blacks.length ? `黑帧 ${blacks.length}: ` + blacks.map(p => `${p.t}s (亮度 ${p.luma}, 前后 ${p.around})`).join(', ') : '黑帧: 无');
  console.log('运动最猛的半秒（帧差最大值）: ' + busiest.join(' · '));
}
process.exit(pops.length || blacks.length ? 1 : 0);
