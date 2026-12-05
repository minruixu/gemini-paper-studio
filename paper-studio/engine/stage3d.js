// Stage3D — "paper as stage" layer for paper-studio films (v3, promoted from lab3d/stage3d.js on 2026-10-31).
// One PDF page becomes a lit floor in WebGL: the page's vector SVG is rasterised in the browser into one big mipmapped,
// anisotropically filtered texture. Figure boxes lift off the page as cards (the figure's own pixels) on glass
// pedestals, with soft shadows, glowing edges, light columns, arcs with travelling pulses, depth of field and bloom.
// The camera starts from a DOM camera pose exactly: the CSS camera of engine/camera.js is a pinhole with a 23.49°
// vertical FOV at 2600 / (z·k) PDF points from the page, so the hand-off frame matches the 2D reading view.
// Screen text stays DOM (sharper; Liquid Glass refracts the WebGL picture). Every frame is a pure function of t.
//
// v3 additions: spot() light pool (dims the rest of the page), mark() blue highlight on the floor, fence() glass loop
// walls with a marquee, token() / stream() things travelling along arcs, glints(), lift() landing + glow + flashes,
// tag() DOM glass labels that follow 3D points. Faithfulness: only boxes, arrows and words of the paper's own figure.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer, RenderPass, EffectPass, BloomEffect, DepthOfFieldEffect, Effect, BlendFunction } from 'postprocessing';
import { FRAME, S, el, vis, on, clamp, lerp, ease, p, env, keys, spring } from './core.js';
import { glassPanel } from './glass.js';

export { THREE };
export const W = 1920, H = 1080, PERSP = 2600;                       // engine stage size and #stage perspective (px)
export const FOV_CSS = (2 * Math.atan(H / 2 / PERSP) * 180) / Math.PI; // 23.49°: the DOM camera's vertical FOV
export const UNIT = 0.01;                                             // world units per PDF point
const DEG = Math.PI / 180;
const WHITE = new THREE.Color('#ffffff');

// ------------------------------------------------------------------ final grade: neutral tone curve faded in by uTone
// (uTone = 0 at the hand-off so the paper pixels equal the DOM page; Khronos PBR Neutral keeps document colours)
const GRADE = /* glsl */`
#include <tonemapping_pars_fragment>
uniform float uTone; uniform float uExposure; uniform float uSat;
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec3 c = inputColor.rgb;
  if (any(isnan(c)) || any(isinf(c))) c = vec3(0.0);
  c *= uExposure;
  c = mix(c, NeutralToneMapping(c), uTone);
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, uSat);
  outputColor = vec4(max(c, 0.0), inputColor.a);
}`;
class GradeEffect extends Effect {
  constructor() {
    super('Grade3D', GRADE, { blendFunction: BlendFunction.NORMAL, uniforms: new Map([
      ['uTone', new THREE.Uniform(0)], ['uExposure', new THREE.Uniform(1)], ['uSat', new THREE.Uniform(1)]]) });
  }
  set(k, v) { this.uniforms.get(k).value = v; }
}

/** additive light column: vertical gradient on the four side faces of a unit box (bright at the floor) */
function columnMaterial(color) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: color.clone() }, uOpacity: { value: 0 } },
    vertexShader: 'varying float vY; void main(){ vY = position.y + 0.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 uColor; uniform float uOpacity; varying float vY; void main(){ float a = uOpacity * pow(1.0 - clamp(vY, 0.0, 1.0), 2.6); gl_FragColor = vec4(uColor * a, a); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
}
const hdr = (c, gain) => new THREE.Color(c).multiplyScalar(gain);

/**
 * Paper texture sampling: the page raster is stored as plain RGBA8 (NoColorSpace), so mipmaps and trilinear /
 * anisotropic filtering happen in gamma space — the way Chromium blends the DOM page's anti-aliased glyphs — and the
 * texel is decoded to linear only after filtering. A small negative LOD bias keeps small type crisp when minified.
 * mask (floor only): a soft rectangle in uv space; outside it the page is dimmed to uDim (the stage "light pool").
 */
export const PAPER_BIAS = { value: -0.5 };   // exported for engine/v4/world3d.js (time-keyed bias, set + restored around its own renders)
export function paperShader(mat, mask = null) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uBias = PAPER_BIAS;
    if (mask) Object.assign(sh.uniforms, { uMask: mask.rect, uDim: mask.dim, uFeather: mask.feather });
    const pm = mask
      ? 'float pm = mix(uDim, 1.0, smoothstep(uMask.x - uFeather.x, uMask.x + uFeather.x, vMapUv.x) * (1.0 - smoothstep(uMask.z - uFeather.x, uMask.z + uFeather.x, vMapUv.x))'
        + ' * smoothstep(uMask.y - uFeather.y, uMask.y + uFeather.y, vMapUv.y) * (1.0 - smoothstep(uMask.w - uFeather.y, uMask.w + uFeather.y, vMapUv.y)));'
      : 'float pm = 1.0;';
    sh.fragmentShader = 'uniform float uBias;\n' + (mask ? 'uniform vec4 uMask; uniform float uDim; uniform vec2 uFeather;\n' : '') + sh.fragmentShader
      .replace('#include <map_fragment>', `${pm}\nvec4 sampledDiffuseColor = sRGBTransferEOTF( texture2D( map, vMapUv, uBias ) ); diffuseColor *= vec4(sampledDiffuseColor.rgb * pm, sampledDiffuseColor.a);`)
      .replace('#include <emissivemap_fragment>', 'vec4 emissiveColor = sRGBTransferEOTF( texture2D( emissiveMap, vEmissiveMapUv, uBias ) ); totalEmissiveRadiance *= emissiveColor.rgb * pm;');
  };
  mat.customProgramCacheKey = () => (mask ? 'paper-mask' : 'paper');
  return mat;
}

/** monotone cubic (Fritsch–Carlson) through [t, y] keys: smooth through way-points, no overshoot, flat at holds */
function smoothTrack(pts) {
  const n = pts.length, t = pts.map(q => q[0]), y = pts.map(q => q[1]);
  const d = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push((y[i + 1] - y[i]) / Math.max(1e-6, t[i + 1] - t[i]));
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]);
  return x => {
    if (x <= t[0]) return y[0];
    if (x >= t[n - 1]) return y[n - 1];
    let i = 0; while (x > t[i + 1]) i++;
    const h = t[i + 1] - t[i], s = (x - t[i]) / h, s2 = s * s, s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * y[i] + (s3 - 2 * s2 + s) * h * m[i] + (-2 * s3 + 3 * s2) * y[i + 1] + (s3 - s2) * h * m[i + 1];
  };
}
/** rounded rectangle Shape centred on 0 (half sizes hx, hy, corner radius r) */
function rrShape(hx, hy, r) {
  const s = new THREE.Shape();
  s.moveTo(-hx + r, -hy); s.lineTo(hx - r, -hy); s.absarc(hx - r, -hy + r, r, -Math.PI / 2, 0, false);
  s.lineTo(hx, hy - r); s.absarc(hx - r, hy - r, r, 0, Math.PI / 2, false);
  s.lineTo(-hx + r, hy); s.absarc(-hx + r, hy - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(-hx, -hy + r); s.absarc(-hx + r, -hy + r, r, Math.PI, 1.5 * Math.PI, false);
  return s;
}
/** 4-point star sprite texture for glints */
let STAR = null;
function starTexture() {
  if (STAR) return STAR;
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const g = cv.getContext('2d'), c = 64;
  const rg = g.createRadialGradient(c, c, 0, c, c, 30); rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
  for (const [w, l] of [[3.2, 62], [1.6, 40]]) {
    for (const rot of [0, Math.PI / 2]) {
      g.save(); g.translate(c, c); g.rotate(rot + (l === 40 ? Math.PI / 4 : 0));
      const lg = g.createLinearGradient(-l, 0, l, 0); lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.5, 'rgba(255,255,255,1)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = lg; g.fillRect(-l, -w / 2, 2 * l, w); g.restore();
    }
  }
  STAR = new THREE.CanvasTexture(cv); STAR.colorSpace = THREE.SRGBColorSpace;
  return STAR;
}

export class Stage3D {
  /** o: { canvas, win: [[a, b], ...] programme-time windows in which the WebGL stage is on screen, bias } */
  static async make(o) { const s = new Stage3D(o); await s.init(); return s; }
  constructor(o) {
    Object.assign(this, { win: [[-1e9, 1e9]], ...o });
    if (!this.canvas) {                               // several stages per film: each gets its own canvas inside #stage
      this.canvas = document.createElement('canvas'); this.canvas.width = W; this.canvas.height = H;
      Object.assign(this.canvas.style, { position: 'absolute', left: '0', top: '0', width: W + 'px', height: H + 'px', display: 'none' });
      (this.stage || document.getElementById('stage')).appendChild(this.canvas);
    }
    this.parts = []; this.stats = { renders: 0 }; this._shots = [];
    this.look = { lit: [[0, 0]], bokeh: [[0, 0]], bloom: [[0, 0]], focusRange: [[0, 1.2]], exposure: [[0, 1]], dim: [[0, 1]] };
    this.mask = { rect: { value: new THREE.Vector4(-1, -1, 2, 2) }, dim: { value: 1 }, feather: { value: new THREE.Vector2(0.02, 0.014) } };
  }

  async init() {
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance', stencil: false }));
    r.setPixelRatio(1); r.setSize(W, H, false);
    r.toneMapping = THREE.NoToneMapping;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.VSMShadowMap;
    this.maxTex = r.capabilities.maxTextureSize; this.maxAniso = r.capabilities.getMaxAnisotropy();
    const sc = (this.scene = new THREE.Scene());
    sc.background = this.backdrop();
    this.camera = new THREE.PerspectiveCamera(FOV_CSS, W / H, 0.02, 80);
    const pm = new THREE.PMREMGenerator(r);
    this.envTex = pm.fromScene(new RoomEnvironment(), 0.04).texture;   // procedural studio, deterministic; set per material
    pm.dispose();
    // key (warm, soft VSM shadows) + cool rim + sky/ground fill; all start at 0 so the hand-off frame is unlit
    this.key = new THREE.SpotLight('#fff0dc', 0, 0, 0.55, 0.9, 0);
    this.key.castShadow = true;
    const sh = this.key.shadow;
    sh.mapSize.set(2048, 2048); sh.radius = 22; sh.blurSamples = 32; sh.bias = -0.0003;
    sh.camera.near = 3; sh.camera.far = 8;   // tight depth range: VSM keeps its moments in half floats
    this.rim = new THREE.DirectionalLight('#a9c8ff', 0);
    this.hemi = new THREE.HemisphereLight('#d6deff', '#2b2119', 0);
    sc.add(this.key, this.key.target, this.rim, this.rim.target, this.hemi);
    // post: DOF and bloom in their own passes so they can be switched off completely at the hand-off
    const comp = (this.composer = new EffectComposer(r, { multisampling: 8, frameBufferType: THREE.HalfFloatType }));
    comp.addPass(new RenderPass(sc, this.camera));
    this.dof = new DepthOfFieldEffect(this.camera, { focusDistance: 5, focusRange: 1, bokehScale: 0, resolutionScale: 1 });
    this.dofPass = new EffectPass(this.camera, this.dof); comp.addPass(this.dofPass);
    this.bloom = new BloomEffect({ mipmapBlur: true, luminanceThreshold: 1.0, luminanceSmoothing: 0.3, intensity: 0, radius: 0.74 });
    this.bloomPass = new EffectPass(this.camera, this.bloom); comp.addPass(this.bloomPass);
    this.grade = new GradeEffect(); comp.addPass(new EffectPass(this.camera, this.grade));
    on(t => this.update(t));
  }

  /** the engine's body.gt #stage background (CSS radial glows) painted into a screen-aligned texture */
  backdrop() {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    const lin = g.createLinearGradient(0, 0, 0, H); lin.addColorStop(0, '#0b0d14'); lin.addColorStop(1, '#06070b');
    g.fillStyle = lin; g.fillRect(0, 0, W, H);
    const glows = [[760, 640, 0.16, 0.92, '255,159,10', 0.12], [1000, 820, 0.72, 0.96, '48,209,220', 0.18],
      [900, 760, 0.88, 0.22, '191,90,242', 0.24], [1000, 760, 0.12, 0.18, '10,132,255', 0.30]];
    for (const [rx, ry, px, py, rgb, a] of glows) {
      g.save(); g.translate(px * W, py * H); g.scale(1, ry / rx);
      const rg = g.createRadialGradient(0, 0, 0, 0, 0, rx);
      rg.addColorStop(0, `rgba(${rgb},${a})`); rg.addColorStop(0.62, `rgba(${rgb},0)`);
      g.fillStyle = rg; g.fillRect(-2 * W, -4 * H, 4 * W, 8 * H); g.restore();
    }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  // ---------------------------------------------------------------- the page floor
  /** page n of the paper as the floor. ppt = texture pixels per PDF point (8192 px wide ≈ 13.8) */
  async page({ base, n, ppt = 13.76, paper = '#fbfaf5' }) {
    const t0 = performance.now();
    const txt = await (await fetch(`${base}/kit/svg/p${n}.svg`)).text();
    const vb = txt.match(/viewBox="([^"]+)"/)[1].trim().split(/[\s,]+/).map(Number);
    const pw = (this.pw = vb[2]), ph = (this.ph = vb[3]);
    const tw = Math.min(this.maxTex, Math.round(pw * ppt)), th = Math.min(this.maxTex, Math.round((ph * tw) / pw));
    const url = URL.createObjectURL(new Blob([txt], { type: 'image/svg+xml' }));
    const img = new Image(); img.src = url; await img.decode();
    const cv = (this.cv = document.createElement('canvas')); cv.width = tw; cv.height = th;
    const g = cv.getContext('2d');
    g.fillStyle = paper; g.fillRect(0, 0, tw, th);
    g.drawImage(img, 0, 0, tw, th);                 // Chromium re-rasterises the vector SVG at this size
    URL.revokeObjectURL(url);
    const t1 = performance.now();
    const tex = (this.tex = new THREE.CanvasTexture(cv));
    tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = this.maxAniso;   // decoded in paperShader after filtering
    if (this.bias !== undefined) PAPER_BIAS.value = this.bias;
    tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = true;
    this.renderer.initTexture(tex);
    this.renderer.getContext().finish();
    const t2 = performance.now();
    this.tw = tw; this.th = th;
    this.stats.page = { n, tw, th, ppt: +(tw / pw).toFixed(2), rasterMs: Math.round(t1 - t0), uploadMs: Math.round(t2 - t1),
      gpuMB: Math.round((tw * th * 4 * 4) / 3 / 1048576), maxTex: this.maxTex, maxAniso: this.maxAniso };
    // the lit paper: albedo = page; emissive = page so that (lights 0, emissive 1) is exactly the flat DOM page
    this.paperMat = paperShader(new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 1,
      roughness: 0.62, metalness: 0, envMap: this.envTex, envMapIntensity: 0 }), this.mask);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(pw * UNIT, ph * UNIT), this.paperMat);
    top.rotation.x = -Math.PI / 2; top.receiveShadow = true;
    const edge = new THREE.Mesh(new THREE.BoxGeometry(pw * UNIT, 1.4 * UNIT, ph * UNIT),
      new THREE.MeshStandardMaterial({ color: '#e7e3d9', roughness: 0.85, envMap: this.envTex, envMapIntensity: 0.4 }));
    edge.position.y = -0.7 * UNIT - 0.001;
    this.scene.add(top, edge);
    this.pageMesh = top;
    return this;
  }
  /** PDF point (u, v) on the page, height h pt above it -> world position */
  P(u, v, h = 0) { return new THREE.Vector3((u - this.pw / 2) * UNIT, h * UNIT, (v - this.ph / 2) * UNIT); }
  /** world -> screen px [x, y, ndcZ] (for DOM labels that follow 3D things) */
  toScreen(v) { const q = v.clone().project(this.camera); return [(q.x * 0.5 + 0.5) * W, (-q.y * 0.5 + 0.5) * H, q.z]; }
  /** most frequent colour on a ring m pt outside a pt box (the fill the box sits on) */
  surround([u0, v0, u1, v1], m = 2.2) {
    const g = this.cv.getContext('2d'), k = this.tw / this.pw, counts = new Map(), pts = [];
    for (let i = 0; i <= 8; i++) { const u = lerp(u0, u1, i / 8); pts.push([u, v0 - m], [u, v1 + m]); }
    for (let i = 0; i <= 4; i++) { const v = lerp(v0, v1, i / 4); pts.push([u0 - m, v], [u1 + m, v]); }
    for (const [u, v] of pts) {
      const d = g.getImageData(Math.round(u * k), Math.round(v * k), 1, 1).data;
      const key = [d[0], d[1], d[2]].map(x => Math.min(255, Math.round(x / 4) * 4)).join(',');
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    const [r, gg, b] = [...counts.entries()].sort((a, b2) => b2[1] - a[1])[0][0].split(',').map(Number);
    return new THREE.Color().setRGB(r / 255, gg / 255, b / 255, THREE.SRGBColorSpace);
  }
  /** figure box that encloses a phrase box (pt), from tools/page_geom.py output (kit/geom/pN.json); icon on its top edge merged in */
  boxOf(phraseBox, geom, { icon = true } = {}) {
    const [a0, b0, a1, b1] = phraseBox, area = r => (r[2] - r[0]) * (r[3] - r[1]);
    const box = geom.rects.filter(r => r[4] && r[0] <= a0 + 0.5 && r[1] <= b0 + 0.5 && r[2] >= a1 - 0.5 && r[3] >= b1 - 0.5)
      .sort((x, y) => area(x) - area(y))[0];
    if (!box) throw new Error('no box around ' + phraseBox.join(','));
    let u = box.slice(0, 4);
    if (icon) for (const im of geom.images) {
      const ov = Math.min(im[2], box[2]) - Math.max(im[0], box[0]);
      if (ov > 0.5 * (im[2] - im[0]) && im[1] < box[1] && im[3] > box[1] - 1) u = [Math.min(u[0], im[0]), Math.min(u[1], im[1]), Math.max(u[2], im[2]), Math.max(u[3], im[3])];
    }
    return { rect: u, box: box.slice(0, 4), fill: box[4], stroke: box[5] };
  }
  /** release the CPU copy of the page raster once every surround() sample is taken */
  done() { if (this.cv) { this.cv.width = 1; this.cv.height = 1; this.cv = null; } }
  /** free GPU memory after the last window (an 8K page is ~480 MB) */
  dispose() {
    this.scene.traverse(o => { o.geometry?.dispose?.(); const m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach(x => x.dispose?.()); });
    this.tex?.dispose(); this.composer.dispose(); this.renderer.dispose();
  }

  // ---------------------------------------------------------------- camera and light
  /** DOM camera pose (engine/camera.js, rx tilt only) on board b -> orbit pose of the 3D camera that sees the same picture */
  fromDom(pose, b) {
    return { u: b.c[0] + (pose.x - b.x) / b.k, v: b.c[1] + (pose.y - b.y) / b.k, h: 0, dist: PERSP / (pose.z * b.k),
      tilt: pose.rx || 0, yaw: 0, fov: FOV_CSS };
  }
  /** camera way-points [[t, {u, v, h, dist (pt), tilt (deg, 0 = top-down), yaw (deg), fov}], ...] — smooth through them */
  shots(list) { for (const [t, q] of list) this.shot(t, q); return this; }
  /** add one camera way-point (modules of one stage may each add their own; sorted at first use) */
  shot(t, q) { this._shots.push([t, { h: 0, yaw: 0, fov: FOV_CSS, ...q }]); this.poseAt = null; return this; }
  _buildPose() {
    const list = this._shots.slice().sort((a, b) => a[0] - b[0]);
    const f = k => smoothTrack(list.map(([t, q]) => [t, k === 'dist' ? Math.log(q.dist) : q[k] ?? 0]));
    const tr = Object.fromEntries(['u', 'v', 'h', 'dist', 'tilt', 'yaw', 'fov'].map(k => [k, f(k)]));
    this.poseAt = t => ({ u: tr.u(t), v: tr.v(t), h: tr.h(t), dist: Math.exp(tr.dist(t)), tilt: tr.tilt(t), yaw: tr.yaw(t), fov: tr.fov(t) });
  }
  setCamera(q) {
    const c = this.camera, piv = this.P(q.u, q.v, q.h), ti = q.tilt * DEG, ya = q.yaw * DEG, d = q.dist * UNIT;
    c.position.set(piv.x + d * Math.sin(ti) * Math.sin(ya), piv.y + d * Math.cos(ti), piv.z + d * Math.sin(ti) * Math.cos(ya));
    c.up.set(-Math.cos(ti) * Math.sin(ya), Math.sin(ti), -Math.cos(ti) * Math.cos(ya));
    c.lookAt(piv);
    if (c.fov !== q.fov) { c.fov = q.fov; c.updateProjectionMatrix(); }
    c.updateMatrixWorld();
    this.pivot = piv;
  }
  /** key light from a direction (azimuth, elevation in deg) aimed at page point (u, v) */
  light({ u, v, az = -140, el = 50, dist = 5 }) {
    const tg = this.P(u, v), a = az * DEG, e = el * DEG;
    this.key.target.position.copy(tg);
    this.key.position.set(tg.x + dist * Math.cos(e) * Math.cos(a), tg.y + dist * Math.sin(e), tg.z + dist * Math.cos(e) * Math.sin(a));
    this.rim.target.position.copy(tg);
    this.rim.position.set(tg.x + 3, tg.y + 1.2, tg.z + 3.5);
    return this;
  }
  /** stage light pool: outside pt rect the page is dimmed to look.dim (1 = off, 0.35 = dark); feather in pt */
  spot([u0, v0, u1, v1], feather = 14) {
    this._feather = feather;
    this.mask.rect.value.set(u0 / this.pw, 1 - v1 / this.ph, u1 / this.pw, 1 - v0 / this.ph);
    this.mask.feather.value.set(feather / this.pw, feather / this.ph);
    return this;
  }

  // ---------------------------------------------------------------- parts
  /**
   * Lift a figure box off the page: the card carries the figure's own pixels (same texture, cropped by UV), a glass
   * pedestal grows under it, a light column and a glowing socket mark where it came from, its shadow falls on the page.
   * fig = boxOf(...) result or { rect, fill }; o: { t0, t1 (land), h (pt), tint, f, z (spring), glow: keys 0..1,
   * flash: [{ t, color, dur }] }
   */
  lift(fig, o) {
    const [u0, v0, u1, v1] = fig.rect, w = (u1 - u0) * UNIT, d = (v1 - v0) * UNIT, T = 2.4 * UNIT;
    const tint = new THREE.Color(o.tint), side = new THREE.Color().setStyle(fig.fill || '#ffffff', THREE.SRGBColorSpace);
    const ground = this.surround(fig.rect);
    const g = new THREE.Group(); g.position.copy(this.P((u0 + u1) / 2, (v0 + v1) / 2)); this.scene.add(g);
    const geo = new THREE.BoxGeometry(w, T, d), uv = geo.attributes.uv;
    const x0 = u0 / this.pw, x1 = u1 / this.pw, yb = 1 - v1 / this.ph, yt = 1 - v0 / this.ph;
    for (let i = 8; i < 12; i++) uv.setXY(i, lerp(x0, x1, uv.getX(i)), lerp(yb, yt, uv.getY(i)));   // +y face
    const topMat = paperShader(new THREE.MeshStandardMaterial({ map: this.tex, emissiveMap: this.tex, emissive: 0xffffff, emissiveIntensity: 1, roughness: 0.5, envMap: this.envTex, envMapIntensity: 0 }));
    const sideMat = new THREE.MeshStandardMaterial({ color: side, roughness: 0.55, envMap: this.envTex, envMapIntensity: 0.5, emissive: tint.clone(), emissiveIntensity: 0 });
    const card = new THREE.Mesh(geo, [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]);
    card.castShadow = true;
    const pw_ = w * 0.9, pd = d * 0.9;
    const glass = new THREE.MeshPhysicalMaterial({ color: '#ffffff', transmission: 1, thickness: 0.035, roughness: 0.12, ior: 1.45,
      attenuationColor: tint.clone().lerp(WHITE, 0.45), attenuationDistance: 1.1, clearcoat: 1, clearcoatRoughness: 0.05,
      specularIntensity: 1, envMap: this.envTex, envMapIntensity: 1.25 });
    const ped = new THREE.Mesh(new RoundedBoxGeometry(pw_, 1, pd, 3, 1.6 * UNIT), glass);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(pw_ * 1.004, 1, pd * 1.004)),
      new THREE.LineBasicMaterial({ color: hdr(tint, 3.2), transparent: true, opacity: 0, depthWrite: false }));
    const colMat = columnMaterial(hdr(tint, 1.6)), none = new THREE.MeshBasicMaterial({ visible: false });
    const col = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), [colMat, colMat, none, none, colMat, colMat]);   // sides only
    const sockMat = new THREE.MeshStandardMaterial({ color: ground.clone().multiplyScalar(0.92), emissive: ground.clone().multiplyScalar(0.92), emissiveIntensity: 1, roughness: 0.62, envMap: this.envTex, envMapIntensity: 0 });
    const sock = new THREE.Mesh(new THREE.PlaneGeometry(w, d), sockMat);
    sock.rotation.x = -Math.PI / 2; sock.position.y = 0.06 * UNIT; sock.receiveShadow = true;
    const ring = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => new THREE.Vector3((a * w) / 2, 0.12 * UNIT, (b * d) / 2))),
      new THREE.LineBasicMaterial({ color: hdr(tint, 4), transparent: true, opacity: 0, depthWrite: false }));
    g.add(card, ped, edges, col, sock, ring);
    const H_ = o.h * UNIT, f = o.f ?? 1.5, z = o.z ?? 0.8, LAND = 0.45;
    const height = t => {
      const up = H_ * Math.max(0, spring(t - o.t0, f, z));
      return o.t1 === undefined ? up : up * (1 - p(t, o.t1, o.t1 + LAND, ease.inOut));
    };
    const landed = t => o.t1 !== undefined && t >= o.t1 + LAND;
    const cNow = new THREE.Color();
    const part = {
      g, card, fig, height,
      top: (t, up = 0) => g.position.clone().add(new THREE.Vector3(0, height(t) + T + up * UNIT, 0)),
      /** point on the card's top rim facing page point (u, v) — arcs leave from the rim, not across the label */
      rim: (t, u, v, up = 0) => {
        const c = g.position, dx = (u - (u0 + u1) / 2) * UNIT, dz = (v - (v0 + v1) / 2) * UNIT;
        const k = Math.min(Math.abs((w / 2) / (dx || 1e-9)), Math.abs((d / 2) / (dz || 1e-9)));
        return new THREE.Vector3(c.x + dx * k, c.y + height(t) + T + up * UNIT, c.z + dz * k);
      },
      update: t => {
        const on_ = t >= o.t0 && !landed(t), h = height(t), k = clamp(h / H_);
        card.visible = on_; sock.visible = on_; ring.visible = on_;
        card.position.y = h + T / 2;
        ped.visible = edges.visible = col.visible = on_ && h > 0.4 * UNIT;
        ped.scale.y = edges.scale.y = Math.max(h, 1e-4); ped.position.y = edges.position.y = h / 2;
        col.scale.set(w * 1.02, h + T, d * 1.02); col.position.y = (h + T) / 2;
        const L = this.L, gk = o.glow ? keys(t, o.glow) : 1;
        let fe = 0; cNow.copy(tint);
        for (const fl of o.flash || []) {
          const e = env(t, fl.t, fl.t + (fl.dur ?? 0.6), 0.06, Math.min(0.4, (fl.dur ?? 0.6) * 0.6));
          if (e > fe) { fe = e; cNow.copy(tint).lerp(new THREE.Color(fl.color), e); }
        }
        // landing: the outline flashes Apple blue as the card sits back into its own box
        const lf = o.t1 !== undefined ? env(t, o.t1 + LAND * 0.7, o.t1 + LAND + 0.3, 0.06, 0.25) : 0;
        if (lf > fe) cNow.copy(tint).lerp(new THREE.Color('#0a84ff'), lf);
        edges.material.color.copy(cNow).multiplyScalar(3.2); ring.material.color.copy(cNow).multiplyScalar(4);
        colMat.uniforms.uColor.value.copy(cNow).multiplyScalar(1.6); sideMat.emissive.copy(cNow);
        topMat.emissiveIntensity = this.paperMat.emissiveIntensity * lerp(0.82, 1, gk) + 0.12 * fe;
        sockMat.emissiveIntensity = this.paperMat.emissiveIntensity;
        sockMat.envMapIntensity = this.paperMat.envMapIntensity;
        sideMat.emissiveIntensity = (0.25 * gk + 0.6 * fe) * k * L;
        edges.material.opacity = Math.min(1, (0.9 * gk + fe) * k * L);
        ring.material.opacity = Math.min(1, (1.4 * k * gk + fe + lf) * L);
        colMat.uniforms.uOpacity.value = (0.3 * gk + 0.5 * fe) * k * L;
        return [+on_, +(h / UNIT).toFixed(2), +gk.toFixed(3), +fe.toFixed(3), +lf.toFixed(3)];
      },
    };
    this.parts.push(part);
    return part;
  }

  /** glowing arc between two world points (quadratic, bump pt up), drawn on [t0, t0 + dur]; pulse = [a, b, period, reverse]; glow keys */
  arc(a, b, o) {
    const mid = a.clone().lerp(b, 0.5); mid.y += (o.bump ?? 24) * UNIT;
    if (o.side) mid.add(new THREE.Vector3(...o.side).multiplyScalar(UNIT));
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b), SEG = 96, RAD = 8;
    const geo = new THREE.TubeGeometry(curve, SEG, (o.r ?? 0.55) * UNIT, RAD, false);
    const mat = new THREE.MeshBasicMaterial({ color: hdr(o.color, o.gain ?? 2.6), transparent: true, opacity: 1, depthWrite: false });
    const tube = new THREE.Mesh(geo, mat);
    const dots = (o.pulse ? [0, 1] : []).map(() => new THREE.Mesh(new THREE.SphereGeometry(1.5 * UNIT, 16, 12), new THREE.MeshBasicMaterial({ color: hdr(o.color, 7), transparent: true })));
    this.scene.add(tube, ...dots);
    const total = geo.index.count, per = RAD * 6;
    const part = {
      curve,
      update: t => {
        const u = p(t, o.t0, o.t0 + (o.dur ?? 0.5), ease.inOut), gk = o.glow ? keys(t, o.glow) : 1;
        tube.visible = u > 0 && gk > 0.003;
        geo.setDrawRange(0, Math.round((u * total) / per) * per);
        mat.opacity = this.L * gk;
        const st = [+u.toFixed(3), +gk.toFixed(3)];
        dots.forEach((m, i) => {
          if (!o.pulse) return;
          const [pa, pb, per_, rev] = o.pulse, ph = (t - pa) / per_ - i / 2;
          const show = t >= pa && t <= pb && ph >= 0 && gk > 0.003;
          m.visible = show;
          if (!show) return;
          const fr = ph - Math.floor(ph);
          m.position.copy(curve.getPointAt(rev ? 1 - fr : fr));
          m.material.opacity = Math.sin(Math.PI * fr) * Math.min(1, (pb - t) / 0.3) * gk;
          st.push(+fr.toFixed(3));
        });
        return st;
      },
    };
    this.parts.push(part);
    return part;
  }

  /**
   * Glass loop wall rising from a figure frame (pt rect, rounded corners): transmissive wall + glowing top edge;
   * marquee = [[a, b, laps], ...] runs a short comet of beads around the top. o: { t0, t1 (land), h, color, r, thick, glow }
   */
  fence(rect, o) {
    const [u0, v0, u1, v1] = rect, tint = new THREE.Color(o.color);
    const hw = ((u1 - u0) / 2) * UNIT, hd = ((v1 - v0) / 2) * UNIT, th = (o.thick ?? 1.2) * UNIT;
    const r = Math.min((o.r ?? 6) * UNIT, hw * 0.9, hd * 0.9), H_ = (o.h ?? 7) * UNIT;
    const outer = rrShape(hw + th / 2, hd + th / 2, r + th / 2);
    outer.holes.push(new THREE.Path(rrShape(hw - th / 2, hd - th / 2, Math.max(r - th / 2, 1e-4)).getPoints(24).reverse()));
    const wallGeo = new THREE.ExtrudeGeometry(outer, { depth: 1, bevelEnabled: false, curveSegments: 12 });
    wallGeo.rotateX(-Math.PI / 2);                          // extrude axis -> +y (unit height, scaled per frame)
    const wallMat = new THREE.MeshPhysicalMaterial({ color: '#ffffff', transmission: 1, thickness: 0.02, roughness: 0.16, ior: 1.4,
      attenuationColor: tint.clone().lerp(WHITE, 0.35), attenuationDistance: 0.6, envMap: this.envTex, envMapIntensity: 1.1,
      emissive: tint.clone(), emissiveIntensity: 0 });
    const wall = new THREE.Mesh(wallGeo, wallMat);
    const pts = rrShape(hw, hd, r).getSpacedPoints(240).map(q => new THREE.Vector3(q.x, 0, -q.y));
    const path = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
    const edgeMat = new THREE.MeshBasicMaterial({ color: hdr(tint, 3), transparent: true, opacity: 0, depthWrite: false });
    const edge = new THREE.Mesh(new THREE.TubeGeometry(path, 480, (o.edge ?? 0.38) * UNIT, 6, true), edgeMat);
    const beads = [...Array(7)].map((_, i) => new THREE.Mesh(new THREE.SphereGeometry((1.25 - i * 0.12) * UNIT, 12, 8),
      new THREE.MeshBasicMaterial({ color: hdr(tint, 8), transparent: true, opacity: 0, depthWrite: false })));
    const g = new THREE.Group(); g.position.copy(this.P((u0 + u1) / 2, (v0 + v1) / 2)); g.add(wall, edge, ...beads); this.scene.add(g);
    const part = {
      path, g,
      at: (u, up = 0) => g.position.clone().add(path.getPointAt(((u % 1) + 1) % 1)).add(new THREE.Vector3(0, up * UNIT, 0)),
      update: t => {
        const up = p(t, o.t0, o.t0 + 0.6, ease.outQuart), down = o.t1 !== undefined ? p(t, o.t1, o.t1 + 0.45, ease.inOut) : 0;
        const k = up * (1 - down), h = H_ * k, gk = (o.glow ? keys(t, o.glow) : 1) * this.L;
        wall.visible = edge.visible = h > 0.05 * UNIT;
        wall.scale.y = Math.max(h, 1e-4); edge.position.y = h;
        edgeMat.opacity = Math.min(1, gk * k); wallMat.emissiveIntensity = 0.12 * gk * k;
        let mq = null;
        for (const [a, b, laps] of o.marquee || []) if (t >= a && t <= b) mq = [((t - a) / (b - a)) * laps, env(t, a, b, 0.12, 0.25)];
        beads.forEach((m, i) => {
          m.visible = !!mq && k > 0.5;
          if (!m.visible) return;
          m.position.copy(path.getPointAt((((mq[0] - i * 0.006) % 1) + 1) % 1)); m.position.y = h + 0.15 * UNIT;
          m.material.opacity = mq[1] * (1 - i / 8) * Math.max(gk, 0.5);
        });
        return [+k.toFixed(3), +gk.toFixed(3), mq ? +mq[0].toFixed(4) : -1];
      },
    };
    this.parts.push(part);
    return part;
  }

  /**
   * A thing that travels along curves: legs [{ curve, a, b, rev, e }], it holds at the end of a leg until the next one
   * starts; colors [[t, '#hex'], ...] switch its colour; visible from the first leg until `until`.
   * o: { color, colors, size (pt), shape: 'chip' | 'orb' | 'capsule', until, fade, lift (pt above the curve), gain }
   */
  token(o) {
    const s = (o.size ?? 7) * UNIT;
    const geo = o.shape === 'orb' ? new THREE.SphereGeometry(s / 2, 24, 16)
      : o.shape === 'capsule' ? new RoundedBoxGeometry(s, s * 0.62, s * 0.86, 3, s * 0.28)
        : new RoundedBoxGeometry(s, s * 0.3, s * 0.72, 2, s * 0.1);
    const mat = new THREE.MeshBasicMaterial({ color: hdr(o.color, o.gain ?? 4), transparent: true, opacity: 0, depthWrite: false });
    const m = new THREE.Mesh(geo, mat); this.scene.add(m);
    const tmp = new THREE.Vector3();
    const part = {
      mesh: m,
      pos: t => m.position.clone(),
      update: t => {
        const L0 = o.legs[0];
        if (t < L0.a || t >= o.until) { m.visible = false; return [0]; }
        let leg = L0; for (const lg of o.legs) if (t >= lg.a) leg = lg;
        const u = p(t, leg.a, leg.b, leg.e || ease.inOut), q = leg.rev ? 1 - u : u;
        m.position.copy(leg.curve.getPointAt(q)); m.position.y += (o.lift ?? 1) * UNIT;
        tmp.copy(leg.curve.getTangentAt(clamp(q, 0.002, 0.998))); if (leg.rev) tmp.negate();
        m.lookAt(m.position.clone().add(tmp));
        let c = o.color; for (const [tc, col] of o.colors || []) if (t >= tc) c = col;
        mat.color.copy(hdr(c, o.gain ?? 4));
        const op = env(t, L0.a, o.until, 0.08, o.fade ?? 0.25) * this.L;
        mat.opacity = op; m.visible = op > 0.003;
        return [+q.toFixed(4), c, +op.toFixed(3)];
      },
    };
    this.parts.push(part);
    return part;
  }

  /** a stream of n glowing beads flowing along a curve during [a, b] (period s per trip); glow keys */
  stream(curve, o) {
    const n = o.n ?? 10, s = (o.size ?? 1.2) * UNIT;
    const beads = [...Array(n)].map(() => new THREE.Mesh(new THREE.SphereGeometry(s, 12, 8),
      new THREE.MeshBasicMaterial({ color: hdr(o.color, o.gain ?? 6), transparent: true, opacity: 0, depthWrite: false })));
    this.scene.add(...beads);
    const part = {
      update: t => {
        const e = env(t, o.a, o.b, o.fi ?? 0.3, o.fo ?? 0.4) * (o.glow ? keys(t, o.glow) : 1) * this.L;
        const st = [+e.toFixed(3)];
        beads.forEach((m, i) => {
          m.visible = e > 0.003;
          if (!m.visible) return;
          const ph = (t - o.a) / o.period + i / n, fr = ph - Math.floor(ph);
          m.position.copy(curve.getPointAt(o.rev ? 1 - fr : fr)); m.position.y += (o.lift ?? 0.8) * UNIT;
          m.material.opacity = e * Math.sin(Math.PI * fr);
        });
        if (e > 0.003) st.push(+(((t - o.a) / o.period) % 1).toFixed(4));
        return st;
      },
    };
    this.parts.push(part);
    return part;
  }

  /** twinkling star glints around a world point during [a, b] (n stars on a ring of radius r pt) */
  glints(center, o) {
    const n = o.n ?? 6, rr = (o.r ?? 12) * UNIT;
    const sp = [...Array(n)].map((_, i) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTexture(), color: hdr(o.color || '#ffffff', 3), transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false }));
      const ang = i * 2.399963, rad = rr * (0.45 + 0.55 * ((i * 0.618) % 1));
      s.position.copy(center).add(new THREE.Vector3(Math.cos(ang) * rad, (2 + 6 * ((i * 0.37) % 1)) * UNIT, Math.sin(ang) * rad));
      this.scene.add(s); return s;
    });
    const part = {
      update: t => {
        const e = env(t, o.a, o.b, 0.15, 0.3) * this.L, st = [+e.toFixed(3)];
        sp.forEach((s, i) => {
          const tw = Math.max(0, Math.sin(Math.PI * ((t - o.a) / 0.7 + i * 0.37))) ** 2;
          s.visible = e * tw > 0.003;
          if (!s.visible) return;
          const k = (o.size ?? 7) * UNIT * (0.5 + 0.5 * tw);
          s.scale.set(k, k, 1); s.material.opacity = e * tw;
        });
        if (e > 0.003) st.push(+t.toFixed(3));
        return st;
      },
    };
    this.parts.push(part);
    return part;
  }

  /** Apple-blue reading highlight on the floor over text lines (pt boxes), drawn left -> right on [t0, t1], kept until `until` */
  mark(lines, o) {
    const color = new THREE.Color(o.color || '#0a84ff'), total = lines.reduce((s, r) => s + (r[2] - r[0]), 0);
    const strokes = lines.map(([u0, v0, u1, v1]) => {
      const geo = new THREE.PlaneGeometry(1, (v1 - v0 + 1.2) * UNIT); geo.translate(0.5, 0, 0);
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
      m.rotation.x = -Math.PI / 2; m.position.copy(this.P(u0 - 1, (v0 + v1) / 2, 0.08));
      this.scene.add(m); return { m, len: u1 - u0 + 2 };
    });
    const part = {
      update: t => {
        let u = p(t, o.t0, o.t1, ease.linear) * total;
        const fade = (o.until ? 1 - p(t, o.until, o.until + 0.4) : 1) * this.L, st = [+fade.toFixed(3)];
        for (const s of strokes) {
          const f = clamp(u / s.len); u -= s.len;
          s.m.visible = f > 0 && fade > 0.003;
          s.m.scale.x = Math.max(1e-4, s.len * UNIT * f);
          s.m.material.opacity = (o.opacity ?? 0.3) * fade;
          st.push(+f.toFixed(3));
        }
        return st;
      },
    };
    this.parts.push(part);
    return part;
  }

  /**
   * DOM Liquid Glass label that follows a 3D point (pos: t -> Vector3), on [a, b]; never over the top bar or subtitles.
   * o: { w, h, tint, font, dy (px above the point) }
   */
  tag(scr, pos, html, a, b, o = {}) {
    const w = o.w ?? 220, h = o.h ?? 46;
    const d = glassPanel(scr, [0, 0, w, h], { r: h / 2, tone: 'dark', edge: 10, bezel: 18, blur: 12 });
    const tx = el('div', '', d, { position: 'absolute', inset: '0', display: 'flex', alignItems: 'center', justifyContent: 'center',
      font: o.font || '650 22px/1 GSans', color: '#fff', whiteSpace: 'nowrap' });
    tx.innerHTML = `<span>${html}</span>`;
    const tint = o.tint || 'rgba(255,255,255,.4)';
    d.style.boxShadow = `0 12px 30px rgba(0,0,0,.35), 0 0 0 1.5px ${tint}, 0 0 26px ${tint}66, inset 0 1px .5px rgba(255,255,255,.6)`;
    d.style.transformOrigin = '50% 100%';
    on(t => {
      if (!this.active || t < a - 0.01 || t > b + 0.01) { vis(d, 0); return; }
      const [x, y] = this.toScreen(pos(t));
      const yy = y - (o.dy ?? 10);
      const safe = clamp(Math.min((yy - h - 100) / 40, (930 - yy) / 40));
      const u = env(t, a, b, 0.3, 0.3) * safe;
      vis(d, u);
      if (u <= 0) return;
      S(d, 'transform', `translate(${(x - w / 2).toFixed(1)}px,${(yy - h).toFixed(1)}px) scale(${lerp(0.82, 1, clamp(spring(t - a, 2.2, 0.75))).toFixed(3)})`);
    });
    return d;
  }

  // ---------------------------------------------------------------- per frame
  update(t) {
    let o = 0;
    for (const [a, b] of this.win) if (t >= a && t < b) o = t > b - 0.3 ? 0.996 : 1;   // see note in CHANGES-engine.md
    vis(this.canvas, o);
    this.active = !!o;
    if (!o) { this._sig = null; return; }
    if (!this._sorted) { for (const k in this.look) if (Array.isArray(this.look[k])) this.look[k].sort((a, b) => a[0] - b[0]); this._sorted = true; }
    if (!this.poseAt) this._buildPose();
    const L = (this.L = keys(t, this.look.lit));          // 0 = flat DOM-identical page, 1 = fully lit stage
    if (this.look.spot) this.spot(keys(t, this.look.spot, ease.linear), this._feather ?? 14);   // moving light pool [[t, [u0,v0,u1,v1]], ...]
    const q = this.poseAt(t);
    this.setCamera(q);
    this.paperMat.emissiveIntensity = lerp(1, 0.26, L);
    this.paperMat.envMapIntensity = 0.12 * L;
    this.key.intensity = 2.15 * L * keys(t, this.look.key || [[0, 1]]); this.rim.intensity = 0.35 * L; this.hemi.intensity = 0.32 * L;
    const dim = (this.mask.dim.value = keys(t, this.look.dim));
    const st = this.parts.map(pt => pt.update(t));
    const bokeh = keys(t, this.look.bokeh), bloom = keys(t, this.look.bloom);
    this.dofPass.enabled = bokeh > 0.01;
    this.dof.bokehScale = bokeh;
    const fp = this.focusAt ? this.focusAt(t) : this.pivot;
    this.dof.cocMaterial.focusDistance = this.camera.position.distanceTo(fp);
    this.dof.cocMaterial.focusRange = keys(t, this.look.focusRange);
    this.bloomPass.enabled = bloom > 0.001;
    this.bloom.intensity = bloom;
    this.grade.set('uTone', L);
    this.grade.set('uExposure', keys(t, this.look.exposure));
    // render only when something visible changed: held 3D shots cost nothing and keep the file small
    const sig = JSON.stringify([q, L, dim, bokeh, bloom, this.look.spot ? keys(t, this.look.spot, ease.linear) : 0, st].flat(3).map(x => (typeof x === 'number' ? +x.toFixed(4) : x)));
    if (sig === this._sig) return;
    this._sig = sig; FRAME.dirty = true;
    this.composer.render(0);
    this.stats.renders++;
  }
}
