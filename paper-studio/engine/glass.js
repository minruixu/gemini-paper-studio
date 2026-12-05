// Liquid Glass material (Apple-style): real refraction of what is behind (SVG displacement in backdrop-filter),
// frosted blur + saturation, specular rim light, inner glow, soft shadow; plus a magnifying lens droplet.
// Displacement maps are generated once per size on a canvas (deterministic), so frames stay cheap.
import { el } from './core.js';

let defs = null, nMap = 0;
const cache = new Map();
function host() {
  if (defs) return defs;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', '0'); svg.setAttribute('height', '0');
  svg.style.position = 'absolute';
  defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
  svg.appendChild(defs); document.body.appendChild(svg);
  return defs;
}

/** signed distance to a rounded rectangle centred at 0 (negative inside) */
function sdRound(px, py, hw, hh, r) {
  const qx = Math.abs(px) - hw + r, qy = Math.abs(py) - hh + r;
  return Math.min(Math.max(qx, qy), 0) + Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - r;
}

/**
 * displacement map for a rounded rect w x h, in real pixels:
 *  - rim: inside the bezel the backdrop is sampled further out along the edge normal (a convex glass lip),
 *    strength `edge` px at the very rim, easing to 0 at the bezel's inner side;
 *  - lens: optional magnification `mag` (< 1 magnifies) — sample (centre + offset * mag).
 * Returns the PNG data URL and the filter scale (2 x max displacement).
 */
function makeMap(w, h, r, bezel, edge, mag = 1) {
  const W = Math.max(2, Math.round(w)), H = Math.max(2, Math.round(h));
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), img = g.createImageData(W, H), d = img.data;
  const hw = w / 2, hh = h / 2;
  const vals = new Float32Array(W * H * 2);
  let maxD = 0.5;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const px = x + 0.5 - hw, py = y + 0.5 - hh;
    const sd = sdRound(px, py, hw, hh, r);
    let dx = 0, dy = 0;
    if (sd < 0) {
      const t = Math.min(1, -sd / bezel);
      if (t < 1) {
        const e = 0.5, nx = sdRound(px + e, py, hw, hh, r) - sdRound(px - e, py, hw, hh, r), ny = sdRound(px, py + e, hw, hh, r) - sdRound(px, py - e, hw, hh, r);
        const L = Math.hypot(nx, ny) || 1, k = edge * (1 - t) ** 2;
        dx += (nx / L) * k; dy += (ny / L) * k;
      }
      if (mag !== 1) { dx += px * (mag - 1); dy += py * (mag - 1); }
    }
    vals[(y * W + x) * 2] = dx; vals[(y * W + x) * 2 + 1] = dy;
    maxD = Math.max(maxD, Math.abs(dx), Math.abs(dy));
  }
  for (let i = 0; i < W * H; i++) {
    d[i * 4] = Math.round(127.5 + (vals[i * 2] / maxD) * 127.5);
    d[i * 4 + 1] = Math.round(127.5 + (vals[i * 2 + 1] / maxD) * 127.5);
    d[i * 4 + 2] = 128; d[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return { url: c.toDataURL('image/png'), scale: 2 * maxD };
}

/** SVG filter id for a glass of this size. o: { bezel, edge (rim refraction px), mag } */
export function glassFilter(w, h, r, o = {}) {
  const bezel = o.bezel ?? Math.min(Math.max(10, r * 0.75), Math.min(w, h) / 2.2);
  const edge = o.edge ?? bezel * 0.55, mag = o.mag ?? 1;
  const key = [w, h, r, bezel, edge, mag].map(v => Math.round(v * 100)).join(',');
  if (cache.has(key)) return cache.get(key);
  const { url, scale } = makeMap(w, h, r, bezel, edge, mag);
  const id = 'lg' + nMap++;
  const f = document.createElementNS('http://www.w3.org/2000/svg', 'filter');
  f.setAttribute('id', id); f.setAttribute('x', '0'); f.setAttribute('y', '0'); f.setAttribute('width', w); f.setAttribute('height', h);
  f.setAttribute('filterUnits', 'userSpaceOnUse'); f.setAttribute('color-interpolation-filters', 'sRGB');
  f.innerHTML = `<feImage href="${url}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="m"/>
    <feDisplacementMap in="SourceGraphic" in2="m" scale="${scale.toFixed(2)}" xChannelSelector="R" yChannelSelector="G"/>`;
  host().appendChild(f);
  cache.set(key, id);
  return id;
}

/**
 * Turn an absolutely positioned element of size w x h into Liquid Glass.
 * o: { r (radius), tone: 'dark' | 'light' | 'clear', blur, sat, bright, bezel, edge (rim refraction px), mag (lens) }
 */
export function glass(node, w, h, o = {}) {
  const r = o.r ?? Math.min(28, h / 2);
  const id = glassFilter(w, h, r, o);
  const blur = o.blur ?? 10, sat = o.sat ?? 1.7;
  node.classList.add('lqg', 'lqg-' + (o.tone || 'dark'));
  Object.assign(node.style, { width: w + 'px', height: h + 'px', borderRadius: r + 'px',
    backdropFilter: `url(#${id}) blur(${blur}px) saturate(${sat}) brightness(${o.bright ?? (o.tone === 'light' ? 1.08 : 0.92)})` });
  if (o.tint) node.style.setProperty('--tint', o.tint);
  return node;
}

/** create a glass panel element at [x, y] with size w x h inside parent */
export function glassPanel(parent, [x, y, w, h], o = {}) {
  const d = el('div', 'glass ' + (o.cls || ''), parent, { left: x + 'px', top: y + 'px' });
  glass(d, w, h, o);
  return d;
}
