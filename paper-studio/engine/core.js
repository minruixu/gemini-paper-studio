// paper-studio core: pure time functions, cached DOM writes, cues from narration timing.
// Every frame is a pure function of t: no timers, no Math.random, no state carried between frames.

export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, u) => a + (b - a) * u;
export const ease = {
  linear: u => u,
  out: u => 1 - (1 - u) ** 3,
  in: u => u ** 3,
  inOut: u => (u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2),
  outQuart: u => 1 - (1 - u) ** 4,
  inOutQuint: u => (u < 0.5 ? 16 * u ** 5 : 1 - (-2 * u + 2) ** 5 / 2),
  expoInOut: u => (u <= 0 ? 0 : u >= 1 ? 1 : u < 0.5 ? 2 ** (20 * u - 10) / 2 : (2 - 2 ** (-20 * u + 10)) / 2),
  sine: u => -(Math.cos(Math.PI * u) - 1) / 2,
  backOut: (u, s = 1.25) => 1 + (s + 1) * (u - 1) ** 3 + s * (u - 1) ** 2,
};
/** progress of t through [a, b] with easing, clamped 0..1 */
export const p = (t, a, b, e = ease.inOut) => (b <= a ? (t >= a ? 1 : 0) : e(clamp((t - a) / (b - a))));
/** 0 -> 1 (fade in over fi after a) ... 1 -> 0 (fade out over fo before b) */
export const env = (t, a, b, fi = 0.35, fo = 0.35) =>
  Math.min(fi > 0 ? p(t, a, a + fi, ease.out) : t >= a ? 1 : 0, fo > 0 ? 1 - p(t, b - fo, b, ease.in) : t < b ? 1 : 0);
/** damped spring 0 -> 1 starting at dt = 0 (zeta >= 0.72 per house style, small accents may go lower) */
export function spring(dt, f = 2.4, z = 0.78) {
  if (dt <= 0) return 0;
  const w = 2 * Math.PI * f, wd = w * Math.sqrt(Math.max(1e-6, 1 - z * z));
  return 1 - Math.exp(-z * w * dt) * (Math.cos(wd * dt) + (z * w / wd) * Math.sin(wd * dt));
}
/** piecewise keyframes [[t, v], ...]; v may be a number or array; each segment eased */
export function keys(t, kf, e = ease.inOut) {
  if (t <= kf[0][0]) return kf[0][1];
  for (let i = 1; i < kf.length; i++) {
    if (t <= kf[i][0]) {
      const [t0, v0] = kf[i - 1], [t1, v1] = kf[i], u = e((t - t0) / (t1 - t0 || 1));
      return Array.isArray(v0) ? v0.map((x, k) => lerp(x, v1[k], u)) : lerp(v0, v1, u);
    }
  }
  return kf[kf.length - 1][1];
}

// ---- cached writes: a frame where nothing is written is "clean" and the renderer reuses the previous image ----
export const FRAME = { dirty: true };
const cache = new WeakMap();
const slot = el => cache.get(el) || (cache.set(el, {}), cache.get(el));
const r3 = v => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v);
/** set a style property only when it changes */
export function S(el, prop, v) {
  const c = slot(el), k = 's:' + prop; v = r3(v);
  if (c[k] === v) return; c[k] = v; FRAME.dirty = true;
  if (prop.startsWith('--')) el.style.setProperty(prop, v); else el.style[prop] = v;
}
/** set an attribute only when it changes */
export function A(el, name, v) {
  const c = slot(el), k = 'a:' + name; v = r3(v);
  if (c[k] === v) return; c[k] = v; FRAME.dirty = true; el.setAttribute(name, v);
}
/** set text only when it changes */
export function T(el, v) { const c = slot(el); if (c.t === v) return; c.t = v; FRAME.dirty = true; el.textContent = v; }
/** show/hide with opacity; display:none below a threshold so hidden layers cost nothing */
export function vis(el, o) {
  o = r3(clamp(o));
  S(el, 'display', o <= 0.001 ? 'none' : '');
  if (o > 0.001) S(el, 'opacity', o);
}

export function el(tag, cls, parent, style) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (style) Object.assign(e.style, style);
  if (parent) parent.appendChild(e);
  return e;
}
export const NS = 'http://www.w3.org/2000/svg';
export function sv(tag, attrs = {}, parent) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}

// ---- updaters: registered in build order; camera first so anchors read the current frame ----
export const updaters = [];
export const on = fn => (updaters.push(fn), fn);

// ---- sound events (collected by the renderer into sfx.json for the mixer) ----
export const SFX = [];
export const sfx = (t, name, o = {}) => SFX.push({ t: +t.toFixed(3), name, ...o });

// ---- cues from narration timing ----
const PUN = /[，。！？、；：“”‘’「」《》…—·\s,.!?;:]/g;
export class Cues {
  constructor(align) {
    this.lines = align.lines;
    this.by = Object.fromEntries(align.lines.map(L => [L.id, L]));
    this.duration = align.duration;
  }
  L(id) { const L = this.by[id]; if (!L) throw new Error('no line ' + id); return L; }
  start(id) { return this.L(id).start; }
  end(id) { return this.L(id).end; }
  /** time the spoken fragment `frag` starts inside line `id` (n = which occurrence); `tail` -> time it ends */
  at(id, frag, n = 0, tail = false) {
    const L = this.L(id), f = frag.replace(PUN, '');
    const chars = L.chars || [...L.text.replace(PUN, '')].map((c, i, a) =>
      ({ c, t0: L.start + (L.end - L.start) * i / a.length, t1: L.start + (L.end - L.start) * (i + 1) / a.length }));
    const s = chars.map(c => c.c).join('');
    let i = -1;
    for (let k = 0; k <= n; k++) { i = s.indexOf(f, i + 1); if (i < 0) throw new Error(`cue "${frag}" not in ${id}: ${s}`); }
    return tail ? chars[i + f.length - 1].t1 : chars[i].t0;
  }
  end_(id, frag, n = 0) { return this.at(id, frag, n, true); }
}
