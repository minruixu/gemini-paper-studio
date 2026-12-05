// World camera: one CSS transform on #world. Pose = { x, y, z, rx, ry, rz } — the world point (x, y) sits at the
// screen centre, zoom z, tilt rx / ry in degrees. Zoom is interpolated in log space so push-ins feel even.
import { S, ease, clamp } from './core.js';

export const W = 1920, H = 1080;

export class Camera {
  constructor(world, start) {
    this.world = world;
    this.segs = [];               // { t0, t1, to, e }
    this.start = { x: 0, y: 0, z: 1, rx: 0, ry: 0, rz: 0, ...start };
  }
  /** move to pose `to` during [t0, t1] (missing fields keep their value) */
  move(t0, t1, to, e = ease.inOut) { this.segs.push({ t0, t1, to, e }); this.segs.sort((a, b) => a.t0 - b.t0); return this; }
  /** jump (cut) at t */
  cut(t, to) { return this.move(t, t, to); }
  pose(t) {
    let cur = { ...this.start };
    for (const s of this.segs) {
      if (t < s.t0) break;
      const u = s.t1 <= s.t0 ? 1 : s.e(clamp((t - s.t0) / (s.t1 - s.t0)));
      const nxt = { ...cur };
      for (const k in s.to) {
        if (k === 'z') nxt.z = Math.exp(Math.log(cur.z) + (Math.log(s.to.z) - Math.log(cur.z)) * u);
        else nxt[k] = cur[k] + (s.to[k] - cur[k]) * u;
      }
      // keep the screen point under the zoom stable while z changes (straight path in screen space)
      if (s.to.z !== undefined && s.to.x !== undefined && cur.z !== s.to.z) {
        const z0 = cur.z, z1 = s.to.z, zt = nxt.z;
        const k = (1 / zt - 1 / z0) / (1 / z1 - 1 / z0 || 1);
        nxt.x = cur.x + (s.to.x - cur.x) * k;
        nxt.y = cur.y + (s.to.y - cur.y) * k;
      }
      cur = nxt;
    }
    return cur;
  }
  apply(t) {
    const c = this.pose(t);
    this.now = c;
    S(this.world, 'transform',
      `translate(${W / 2}px,${H / 2}px) rotateX(${c.rx.toFixed(3)}deg) rotateY(${c.ry.toFixed(3)}deg) rotateZ(${c.rz.toFixed(3)}deg) scale(${c.z.toFixed(5)}) translate(${(-c.x).toFixed(2)}px,${(-c.y).toFixed(2)}px)`);
  }
}

/** pose that fits world box [x0, y0, x1, y1] into the screen region {l, t, r, b} */
export function fit(box, reg = { l: 90, t: 120, r: 1830, b: 930 }, zmax = 99) {
  const [x0, y0, x1, y1] = box;
  const z = Math.min(zmax, (reg.r - reg.l) / (x1 - x0), (reg.b - reg.t) / (y1 - y0));
  const sx = (reg.l + reg.r) / 2, sy = (reg.t + reg.b) / 2;
  return { x: (x0 + x1) / 2 - (sx - W / 2) / z, y: (y0 + y1) / 2 - (sy - H / 2) / z, z };
}
