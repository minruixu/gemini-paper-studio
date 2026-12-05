// paper-studio v4 · World3D — 「论文即舞台」v4：同一张论文页倒下成舞台，原图方框升起后变成有质感的实体（卡片 / 芯片 /
// 平台），箭头变成玻璃管道，数据变成沿管道流动的粒子，选择变成光束 + 闸门，循环变成环形轨道；相机走大运镜（俯冲、
// 环绕、追随穿越、拉远揭示）；最后落回纸面，和 2D 画面逐像素对上。速查：paper-studio/engine/v4/3D速查.md。
//
// World3D extends engine/stage3d.js 的 Stage3D：v3 的 page / light / spot / boxOf / fromDom / shot(s) / lift / arc / fence /
// token / stream / glints / mark / tag 全部照旧可用；v3 影片不受影响（它们不 import 这个文件）。
//
// v4 新增（都在本文件，按需调用）：
//   handoff()  进出交接一次设好：K0/K8 机位、lit / dim / bokeh / bloom / exposure / bias / vig 关键帧、DOM 背景和纸页阴影匹配
//              （修 v3 遗留：背景不随 ambient、LOD bias 全程一个值；交接帧自动 bias 0、中段 −0.5）
//   solid()    方框升起成实体：kind 'card' 卡片 | 'chip' 芯片 | 'slab' 玻璃平台；on: 父实体（嵌套弹出，修 v3 遗留）；
//              outline 原图描边升成光框；travel 沿路径飞行；sink 落选变暗下沉；edge() 取任意边上的点（修 rim 的 v 被压回中心）
//   pipe()     箭头变玻璃管道（菲涅尔玻璃 + 发光芯 + 箭头），逐段画出
//   flow()     粒子沿曲线流动（数据 / token），可带拖尾；burst() 一团粒子炸开或汇聚
//   beam()     体积光锥（选中、点名），带光斑和尘埃；dust() 光池里的浮尘
//   gate()     闸门：立起的门框 + 光膜，pass 变绿、block 变红
//   path() / ring() / bez()   从原图坐标（PDF 点）生成高架曲线 / 环形轨道 / 原图贝塞尔采样
//   orbit() / dive() / chase() / reveal() / glide()   大运镜，生成 shot 关键点
//   focusKeys()  景深对焦跟着对象走；markOn()  卡片顶面上的原图词高亮（修 v3 mark 只能画在地板）
// 规矩不变：每帧只由 t 决定（无 Math.random / 计时器 / 帧间状态）；只演原图里有的模块和箭头；3D 段挂 schematic。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectPass, Effect, BlendFunction } from 'postprocessing';
import { Stage3D, UNIT, W, H, FOV_CSS, PAPER_BIAS, paperShader } from '../stage3d.js';
import { on, clamp, lerp, ease, p, env, keys, spring, FRAME } from '../core.js';

export { THREE, UNIT, W, H, FOV_CSS };
const DEG = Math.PI / 180;
const hdr = (c, g) => new THREE.Color(c).multiplyScalar(g);
const WHITE = new THREE.Color('#ffffff');
/** deterministic hash 0..1 of an integer (and a salt) — the only "random" allowed in a frame */
export const hash = (i, s = 0) => { const x = Math.sin(i * 127.1 + s * 311.7 + 74.7) * 43758.5453; return x - Math.floor(x); };

// ------------------------------------------------------------------ extra grade (3D only; identity and switched off at the hand-off)
const GRADE2 = /* glsl */`
uniform float uVig; uniform float uSplit; uniform float uLift;
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec3 c = inputColor.rgb;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c += uSplit * (vec3(-0.010, 0.002, 0.020) * (1.0 - smoothstep(0.0, 0.30, l)) + vec3(0.020, 0.008, -0.012) * smoothstep(0.45, 1.0, l));
  c += uLift * vec3(0.006, 0.008, 0.014);
  vec2 d = (uv - 0.5) * vec2(1.0, 0.5625);
  c *= mix(1.0, smoothstep(0.86, 0.18, length(d) * 1.25), uVig);
  outputColor = vec4(max(c, 0.0), inputColor.a);
}`;
class Grade2 extends Effect {
  constructor() {
    super('Grade3Dv4', GRADE2, { blendFunction: BlendFunction.NORMAL, uniforms: new Map([
      ['uVig', new THREE.Uniform(0)], ['uSplit', new THREE.Uniform(0)], ['uLift', new THREE.Uniform(0)]]) });
  }
  set(k, v) { this.uniforms.get(k).value = v; }
}

// ------------------------------------------------------------------ shared sprites / shaders
let DISC = null;
/** soft radial disc texture (floor glow pools, beam spots) */
function discTexture() {
  if (DISC) return DISC;
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const g = cv.getContext('2d'), rg = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.35, 'rgba(255,255,255,.45)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 256, 256);
  DISC = new THREE.CanvasTexture(cv); DISC.colorSpace = THREE.SRGBColorSpace;
  return DISC;
}
/** additive glowing points (soft core + halo); size in world units, perspective-correct */
function pointsMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uScale: { value: 1 } },
    vertexShader: `attribute float aSize; attribute float aAlpha; attribute vec3 aColor; uniform float uScale;
      varying float vA; varying vec3 vC;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(aSize * uScale / max(0.001, -mv.z), 0.0, 220.0); vA = aAlpha * smoothstep(0.0, 1.2, gl_PointSize); vC = aColor; }`,
    fragmentShader: `varying float vA; varying vec3 vC;
      void main(){ vec2 q = gl_PointCoord - 0.5; float r = length(q) * 2.0; if (r > 1.0) discard;
        float a = (exp(-r * r * 7.0) + 0.22 * (1.0 - r)) * vA; gl_FragColor = vec4(vC * a, a); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
}
/** a pool of n glowing points; set(i, pos, size(world), alpha, color) every frame, then commit() */
function pointPool(scene, n) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3), size = new Float32Array(n), al = new Float32Array(n), col = new Float32Array(n * 3);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(al, 1)); geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  const mat = pointsMaterial(), pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false; pts.renderOrder = 20; scene.add(pts);
  let used = 0;
  return {
    pts, mat,
    begin() { used = 0; },
    set(v, s, a, c) { if (used >= n || a <= 0.002) return; const i = used++; pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z; size[i] = s; al[i] = a; col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; },
    commit(camera) {
      for (let i = used; i < n; i++) al[i] = 0;
      geo.setDrawRange(0, used); pts.visible = used > 0;
      for (const k of ['position', 'aSize', 'aAlpha', 'aColor']) geo.attributes[k].needsUpdate = true;
      mat.uniforms.uScale.value = H / (2 * Math.tan((camera.fov * DEG) / 2));
      return used;
    },
  };
}
/** fresnel "neon glass": bright rim, clear centre (tubes, gate frames, beams) — cheap, lets particles inside show through */
function glassRimMaterial(color, o = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: 0 }, uCore: { value: o.core ?? 0.12 }, uPow: { value: o.pow ?? 2.2 } },
    vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uOpacity; uniform float uCore; uniform float uPow; varying vec3 vN; varying vec3 vV;
      void main(){ float f = pow(max(0.0, 1.0 - abs(dot(normalize(vN), normalize(vV)))), uPow); float a = (uCore + f) * uOpacity;   // max(): pow of a tiny negative = NaN -> black frames via bloom
        gl_FragColor = vec4(uColor * a, a); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
}
/** volumetric cone (apex at local origin, opening down to radius 1 at y = −1); additive, soft edges, fades to the floor */
function coneMaterial(color, len) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: 0 }, uLen: { value: len } },
    vertexShader: `uniform float uLen; varying vec3 vN; varying vec3 vV; varying float vY; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vY = -position.y / uLen; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uOpacity; varying vec3 vN; varying vec3 vV; varying float vY;
      void main(){ float f = pow(min(1.0, abs(dot(normalize(vN), normalize(vV)))), 1.5); float a = f * smoothstep(0.0, 0.25, vY) * (0.35 + 0.65 * vY) * (1.0 - 0.75 * smoothstep(0.82, 1.0, vY)) * uOpacity;
        gl_FragColor = vec4(uColor * a, a); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
}
/** rounded-rectangle outline points (centre 0, half sizes hx, hz, radius r) in the xz plane */
function rrPoints(hx, hz, r, n = 96) {
  const s = new THREE.Shape(); r = Math.min(r, hx * 0.95, hz * 0.95);
  s.moveTo(-hx + r, -hz); s.lineTo(hx - r, -hz); s.absarc(hx - r, -hz + r, r, -Math.PI / 2, 0, false);
  s.lineTo(hx, hz - r); s.absarc(hx - r, hz - r, r, 0, Math.PI / 2, false);
  s.lineTo(-hx + r, hz); s.absarc(-hx + r, hz - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(-hx, -hz + r); s.absarc(-hx + r, -hz + r, r, Math.PI, 1.5 * Math.PI, false);
  return s.getSpacedPoints(n).map(q => new THREE.Vector3(q.x, 0, q.y));
}

// ------------------------------------------------------------------ CSS background parsing (the DOM backdrop the 3D picture must match)
const RGBA = /rgba?\(([^)]+)\)/;
function cssColor(s) {
  const m = s.match(RGBA); if (!m) return null;
  const v = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
  return { r: v[0], g: v[1], b: v[2], a: v.length > 3 ? v[3] : 1 };
}
/** split a CSS background-image list into top-level gradient strings */
function splitLayers(s) {
  const out = []; let d = 0, st = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '(') d++; else if (s[i] === ')') d--;
    else if (s[i] === ',' && d === 0) { out.push(s.slice(st, i).trim()); st = i + 1; }
  }
  out.push(s.slice(st).trim());
  return out.filter(x => /gradient\(/.test(x));
}
/** paint one CSS gradient layer (radial ellipse 'Rpx Rpx at X% Y%' or vertical linear) into a 2D context of size w x h */
function paintLayer(g, layer, w, h) {
  const inner = layer.slice(layer.indexOf('(') + 1, layer.lastIndexOf(')'));
  const parts = inner.split(/,(?![^(]*\))/).map(x => x.trim());
  if (layer.startsWith('radial-gradient')) {
    const m = parts[0].match(/([\d.]+)px\s+([\d.]+)px\s+at\s+([\d.]+)%\s+([\d.]+)%/); if (!m) return false;
    const [rx, ry, px, py] = m.slice(1).map(Number);
    const stops = parts.slice(1).map(s => ({ c: cssColor(s) || { r: 0, g: 0, b: 0, a: 0 }, at: (s.match(/([\d.]+)%\s*$/) || [])[1] }));
    if (stops.length < 2) return false;
    stops.forEach((s, i) => { s.at = s.at !== undefined ? Number(s.at) / 100 : i / (stops.length - 1); });
    for (let i = 0; i < stops.length; i++) if (stops[i].c.a === 0) {       // CSS interpolates premultiplied: transparent takes its neighbour's rgb
      const nb = stops[i - 1] || stops[i + 1]; stops[i].c = { ...nb.c, a: 0 };
    }
    g.save(); g.translate((px / 100) * w, (py / 100) * h); g.scale(1, ry / rx);
    const rg = g.createRadialGradient(0, 0, 0, 0, 0, rx);
    for (const s of stops) rg.addColorStop(clamp(s.at), `rgba(${s.c.r},${s.c.g},${s.c.b},${s.c.a})`);
    g.fillStyle = rg; g.fillRect(-4 * w, -8 * h, 8 * w, 16 * h); g.restore();
    return true;
  }
  if (layer.startsWith('linear-gradient')) {
    const cols = parts.filter(s => RGBA.test(s)).map(cssColor);
    if (cols.length < 2) return false;
    const lg = g.createLinearGradient(0, 0, 0, h);
    cols.forEach((c, i) => lg.addColorStop(i / (cols.length - 1), `rgba(${c.r},${c.g},${c.b},${c.a})`));
    g.fillStyle = lg; g.fillRect(0, 0, w, h);
    return true;
  }
  return false;
}

export class World3D extends Stage3D {
  /** o: Stage3D options ({ canvas | stage, win }) + { matchDom: true } (paint the DOM backdrop incl. ambient into the 3D background) */
  static async make(o) { const s = new World3D(o); await s.init(); return s; }
  constructor(o) {
    super({ matchDom: true, ...o });
    this.look = { ...this.look, bias: [[0, PAPER_BIAS.value]], vig: [[0, 0]], split: [[0, 0]] };
    this._specPool = { value: 1 };
  }

  async init() {
    await super.init();
    this.grade2 = new Grade2();
    this.grade2Pass = new EffectPass(this.camera, this.grade2); this.grade2Pass.enabled = false;
    // inserted BEFORE the v3 grade (the last pass renders to the screen; a disabled last pass would leave a stale canvas).
    // Disabled at the hand-off -> exactly the v3 pipeline there.
    this.composer.addPass(this.grade2Pass, this.composer.passes.length - 1);
    this.pool = pointPool(this.scene, 4096);            // every flow / burst / dust shares one draw call
    this._emit = [];                                    // per-frame point emitters (fn(t, pool))
    // the v4 "look" part: runs first in each frame (before every other part), its values join the render signature
    this.parts.unshift({ update: t => this._look4(t) });
    this.stageEl = this.stage || document.getElementById('stage');
  }

  _look4(t) {
    const bias = keys(t, this.look.bias), vig = keys(t, this.look.vig), split = keys(t, this.look.split);
    this._bias = bias; PAPER_BIAS.value = bias;          // restored by update() after the render (other stages keep theirs)
    this.grade2.set('uVig', vig); this.grade2.set('uSplit', split); this.grade2.set('uLift', split);
    this.grade2Pass.enabled = vig > 0.002 || split > 0.002;
    if (this.shadowPlane) {                              // DOM sheet shadow under the page: exact at the hand-off, softer when lit
      const o = lerp(1, this.shadowLit ?? 0.55, this.L ?? 0); this.shadowPlane.material.opacity = o; this.shadowPlane.visible = o > 0.002;
    }
    // points: every emitter writes into the shared pool
    this.pool.begin();
    for (const f of this._emit) f(t, this.pool);
    const n = this.pool.commit(this.camera);
    return [+bias.toFixed(3), +vig.toFixed(3), +split.toFixed(3), n, n ? +t.toFixed(3) : 0, this._bgKey || ''];
  }

  update(t) {
    if (!this._late) { this._late = true; on(tt => this._lateUpdate(tt)); }   // registered after film.js's ambient(): sees this frame's DOM
    const b0 = PAPER_BIAS.value;                       // this stage's bias is set in _look4 (part 0, just before the render)
    try { super.update(t); } finally { PAPER_BIAS.value = b0; }
  }

  /** after every other updater of the frame: repaint the backdrop if the DOM ambient changed, then re-render once */
  _lateUpdate(t) {
    if (!this.active || !this.matchDom) return;
    const key = this._domKey();
    if (key === this._bgKey) return;
    this._paintBackdrop(); this._bgKey = key;
    const b0 = PAPER_BIAS.value; PAPER_BIAS.value = this._bias ?? b0;
    try { this.composer.render(0); } finally { PAPER_BIAS.value = b0; }
    this._sig = null; FRAME.dirty = true; this.stats.renders++;
  }
  _ambLayers() { return [...this.stageEl.children].filter(d => d.classList.contains('ambient')); }
  _domKey() { return this._ambLayers().map(d => (d.style.display === 'none' ? 0 : +(d.style.opacity || 1)).toFixed(3)).join(','); }
  /** paint #stage's CSS background + the visible ambient layers (each at its current opacity) into scene.background */
  _paintBackdrop() {
    if (!this._bgCv) { this._bgCv = document.createElement('canvas'); this._bgCv.width = W; this._bgCv.height = H; }
    const g = this._bgCv.getContext('2d'); g.clearRect(0, 0, W, H);
    const base = splitLayers(getComputedStyle(this.stageEl).backgroundImage || '');
    let ok = base.length > 0;
    for (const L of base.slice().reverse()) ok = paintLayer(g, L, W, H) && ok;       // CSS: first layer on top
    const lay = this._ambLayers();                     // DOM order: later sibling on top
    const tmp = this._tmpCv || (this._tmpCv = Object.assign(document.createElement('canvas'), { width: W, height: H }));
    for (const d of lay) {
      const o = d.style.display === 'none' ? 0 : +(d.style.opacity || 1); if (o <= 0.001) continue;
      const tg = tmp.getContext('2d'); tg.clearRect(0, 0, W, H);
      for (const L of splitLayers(d.style.backgroundImage || d.style.background || '').reverse()) ok = paintLayer(tg, L, W, H) && ok;
      g.save(); g.globalAlpha = o; g.drawImage(tmp, 0, 0); g.restore();
    }
    if (!ok) { console.warn('[world3d] backdrop parse failed; keeping the v3 backdrop'); this.matchDom = false; return; }
    if (!this._bgTex) { this._bgTex = new THREE.CanvasTexture(this._bgCv); this._bgTex.colorSpace = THREE.SRGBColorSpace; this.scene.background = this._bgTex; }
    this._bgTex.needsUpdate = true;
  }

  // ---------------------------------------------------------------- page: v3 floor + spot-pool also dims specular / env reflections
  async page(o) {
    await super.page(o);
    const ob = this.paperMat.onBeforeCompile, sp = this._specPool;
    this.paperMat.onBeforeCompile = sh => {
      ob(sh); sh.uniforms.uSpecPool = sp;
      sh.fragmentShader = 'uniform float uSpecPool;\n' + sh.fragmentShader.replace('#include <lights_fragment_end>',
        '#include <lights_fragment_end>\nreflectedLight.directSpecular *= mix(1.0, pm, uSpecPool); reflectedLight.indirectSpecular *= mix(1.0, pm, uSpecPool);');
    };
    this.paperMat.customProgramCacheKey = () => 'paper-mask-v4';
    this.paperMat.needsUpdate = true;
    return this;
  }
  /** light-pool factor (1 inside, look.dim outside) at page point (u, v) — what the floor shader does, on the CPU */
  poolAt(u, v) {
    const r = this.mask.rect.value, f = this.mask.feather.value, x = u / this.pw, y = 1 - v / this.ph;
    const ss = (a, b, z) => { const k = clamp((z - a) / (b - a)); return k * k * (3 - 2 * k); };
    const k = ss(r.x - f.x, r.x + f.x, x) * (1 - ss(r.z - f.x, r.z + f.x, x)) * ss(r.y - f.y, r.y + f.y, y) * (1 - ss(r.w - f.y, r.w + f.y, y));
    return lerp(this.mask.dim.value, 1, k);
  }

  // ---------------------------------------------------------------- hand-off: enter from / land back into the 2D page
  /**
   * One call for the whole entry / exit: K0 / K8 camera poses from the DOM camera, look keys, DOM backdrop + sheet shadow.
   * o: { board, cam, a (3D on), b (3D off = DOM back), land (pieces settle), enter = 1.1, exit = 1.15, bokeh = 1.3, bloom = 0.8,
   *      dim = 0.26, exposure = 0.94, bias = -0.5, biasEdge = 0, vig = 0.45, split = 1, cont = false (no exit: next module goes on) }
   * Returns { K0, K8 }. Add the middle shots yourself (shot / orbit / dive / chase / reveal) strictly inside (a + 0.15, land).
   */
  handoff(o) {
    const { board, cam, a, b } = o, land = o.land ?? b - 1.3, en = o.enter ?? 1.1, ex = o.exit ?? 1.15;
    const K0 = this.fromDom(cam.pose(a), board), K8 = o.cont ? null : this.fromDom(cam.pose(b), board);
    this.shots([[a, K0], [a + 0.15, K0]]);
    if (!o.cont) this.shots([[b - 0.25, K8], [b, K8], [b + 0.2, K8]]);   // settled on K8 for the last 0.25 s (the DOM page is back under it)
    const tail = (arr, ...k) => (o.cont ? arr : arr.concat(k));
    const bk = o.bokeh ?? 1.3, bl = o.bloom ?? 0.8, dm = o.dim ?? 0.26, xp = o.exposure ?? 0.94, bi = o.bias ?? -0.5, be = o.biasEdge ?? 0;
    Object.assign(this.look, {
      lit: tail([[a + 0.12, 0], [a + en, 1]], [land, 1], [land + ex, 0]),
      dim: tail([[a + 0.12, 1], [a + en, dm]], [land, dm], [land + ex, 1]),
      bokeh: tail([[a + 0.3, 0], [a + en + 0.5, bk]], [land, bk], [land + ex - 0.15, 0]),
      bloom: tail([[a + 0.4, 0], [a + en + 0.5, bl]], [land, bl], [land + ex - 0.15, 0]),
      exposure: tail([[a + 0.12, 1], [a + en, xp]], [land, xp], [land + ex, 1]),
      bias: tail([[a + 0.12, be], [a + en, bi]], [land, bi], [land + ex, be]),
      vig: tail([[a + 0.3, 0], [a + en + 0.4, o.vig ?? 0.45]], [land, o.vig ?? 0.45], [land + ex - 0.1, 0]),
      split: tail([[a + 0.3, 0], [a + en + 0.4, o.split ?? 1]], [land, o.split ?? 1], [land + ex - 0.1, 0]),
      focusRange: [[a, 1.8], [a + 2.6, 1.4], [land, 1.6], [b, 1.8]],
    });
    this._sorted = false;
    if (this.matchDom) this.sheetShadow(board);
    return { K0, K8 };
  }
  /** the DOM page's CSS box-shadow (.board.sheet) as a plane under the 3D page (exact at the hand-off; o.lit = opacity when lit) */
  sheetShadow(board, o = {}) {
    if (this.shadowPlane) return this.shadowPlane;
    const cs = getComputedStyle(board.root), k = board.k || 2;
    const list = (cs.boxShadow || '').split(/,(?![^(]*\))/).map(s => s.trim()).filter(s => s && !/inset/.test(s)).map(s => {
      const c = cssColor(s), n = s.replace(RGBA, '').trim().split(/\s+/).map(x => parseFloat(x));
      return { c, x: n[0] / k, y: n[1] / k, blur: (n[2] || 0) / k, spread: (n[3] || 0) / k };
    }).filter(s => s.c && s.c.r + s.c.g + s.c.b === 0 && s.blur > 0);
    const rad = (parseFloat(cs.borderTopLeftRadius) || 0) / k;
    const M = 150, R = 2, pw = this.pw, ph = this.ph, cw = (pw + 2 * M) * R, ch = (ph + 2 * M) * R, OFF = cw + 4000;
    const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
    const g = cv.getContext('2d');
    for (const s of list) {                               // CSS lists the top shadow first; paint bottom-first
      g.save(); g.shadowColor = `rgba(0,0,0,${s.c.a})`; g.shadowBlur = s.blur * R; g.shadowOffsetX = OFF + s.x * R; g.shadowOffsetY = s.y * R;
      g.fillStyle = '#000'; g.beginPath(); g.roundRect((M - s.spread) * R - OFF, (M - s.spread) * R, (pw + 2 * s.spread) * R, (ph + 2 * s.spread) * R, rad * R); g.fill(); g.restore();
    }
    // CSS composites the shadow in sRGB, WebGL blends in linear light: alpha' = 1 − (1 − alpha)^2.2
    const im = g.getImageData(0, 0, cw, ch), d = im.data;
    for (let i = 0; i < d.length; i += 4) { d[i + 3] = Math.round(255 * (1 - Math.pow(1 - d[i + 3] / 255, 2.2))); d[i] = d[i + 1] = d[i + 2] = 0; }
    g.putImageData(im, 0, 0);
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.NoColorSpace;
    const mat = new THREE.MeshBasicMaterial({ color: '#000000', map: tx, transparent: true, depthWrite: false, opacity: 1 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry((pw + 2 * M) * UNIT, (ph + 2 * M) * UNIT), mat);
    m.rotation.x = -Math.PI / 2; m.position.y = -1.6 * UNIT - 0.001; m.renderOrder = -1;
    this.scene.add(m); this.shadowPlane = m; this.shadowLit = o.lit ?? 0.55;
    return m;
  }

  // ---------------------------------------------------------------- camera moves (each adds dense way-points; call in time order)
  _fill(t0, t1, f, step = 1 / 12) {
    const n = Math.max(2, Math.ceil((t1 - t0) / step));
    for (let i = 0; i <= n; i++) { const u = i / n; this.shot(t0 + (t1 - t0) * u, f(u)); }
    return this;
  }
  static _mix(a, b, u, eu = {}) {
    const o = {};
    for (const k of ['u', 'v', 'h', 'tilt', 'yaw', 'fov']) o[k] = lerp(a[k] ?? (k === 'fov' ? FOV_CSS : 0), b[k] ?? (k === 'fov' ? FOV_CSS : 0), (eu[k] || (x => x))(u));
    o.dist = Math.exp(lerp(Math.log(a.dist), Math.log(b.dist), (eu.dist || (x => x))(u)));
    return o;
  }
  /** straight eased move between two poses (a long, smooth glide; use when nothing fancier is needed) */
  glide(t0, t1, from, to, e = ease.inOut) { return this._fill(t0, t1, u => World3D._mix(from, to, e(u))); }
  /**
   * 环绕 orbit: circle the pivot (u, v, h) from yaw y0 to y1 (deg) — q may give dist / tilt / fov as numbers or [from, to].
   * Example: S.orbit(t0, t1, { u: 340, v: 220, h: 6, dist: [300, 260], tilt: 52, yaw: [-20, 25] })
   */
  orbit(t0, t1, q, e = ease.inOut) {
    const pick = (x, u) => (Array.isArray(x) ? lerp(x[0], x[1], u) : x);
    return this._fill(t0, t1, uu => {
      const u = e(uu);
      return { u: pick(q.u, u), v: pick(q.v, u), h: pick(q.h ?? 0, u), tilt: pick(q.tilt, u), yaw: pick(q.yaw, u), fov: pick(q.fov ?? 28, u),
        dist: Array.isArray(q.dist) ? Math.exp(lerp(Math.log(q.dist[0]), Math.log(q.dist[1]), u)) : q.dist };
    });
  }
  /** 俯冲 dive: from a high wide pose down to a low close one — height drops late and fast, tilt opens early (a swoop) */
  dive(t0, t1, from, to) {
    return this._fill(t0, t1, u => World3D._mix(from, to, u, { dist: ease.inOutQuint, tilt: ease.out, yaw: ease.inOut, u: ease.inOut, v: ease.inOut, h: ease.inOut, fov: ease.inOut }));
  }
  /** 拉远揭示 reveal: from close to wide — pulls back fast then settles, fov widens a little, the pivot drifts to the new centre */
  reveal(t0, t1, from, to) {
    return this._fill(t0, t1, u => World3D._mix(from, to, u, { dist: ease.outQuart, tilt: ease.inOut, yaw: ease.inOut, u: ease.inOut, v: ease.inOut, h: ease.inOut, fov: ease.out }));
  }
  /**
   * 追随 / 穿越 chase: the camera rides behind a point travelling along `curve` (world) during [t0, t1] (progress = e(u) like
   * the thing it follows). o: { dist (pt), tilt (deg, 60–75 = low), yawOff (deg), yawClamp ([lo, hi] deg: soft limit so the page
   * text never turns upside down — use [-15, 20]), lead (0..0.2: look ahead), anchor (Vector3) + anchorK (0..1: the pivot sits that far
   * from the rider toward the anchor, so the destination and its words stay in frame), fov, e }
   */
  chase(t0, t1, curve, o = {}) {
    const e = o.e || ease.inOut;
    let prev = o.yaw0;
    return this._fill(t0, t1, uu => { const q = this.chasePose(curve, clamp(e(uu)), o, prev); prev = q.yaw; return q; }, 1 / 15);
  }
  /** the chase camera's pose at progress q (0..1) of the curve — use it as the `to` of the move before a chase (no jump) */
  chasePose(curve, q, o = {}, yawRef = o.yaw0) {
    const pt = curve.getPointAt(clamp(q + (o.lead ?? 0.08))).clone(), tg = curve.getTangentAt(clamp(q, 0.001, 0.999));
    if (o.anchor) pt.lerp(o.anchor, o.anchorK ?? 0.5);   // pivot between the rider and a fixed point (keeps the target / labels in frame)
    let yaw = Math.atan2(-tg.x, -tg.z) / DEG + (o.yawOff ?? 0);
    if (yawRef !== undefined && yawRef !== null) { while (yaw - yawRef > 180) yaw -= 360; while (yaw - yawRef < -180) yaw += 360; }   // unwrap
    if (o.yawClamp) {                                  // keep the page readable: soft-limit the yaw (text never upside down)
      const [lo, hi] = o.yawClamp, mid = (lo + hi) / 2, half = (hi - lo) / 2;
      while (yaw - mid > 180) yaw -= 360; while (yaw - mid < -180) yaw += 360;
      yaw = mid + half * Math.tanh((yaw - mid) / half);
    }
    return { u: pt.x / UNIT + this.pw / 2, v: pt.z / UNIT + this.ph / 2, h: pt.y / UNIT, dist: o.dist ?? 140, tilt: o.tilt ?? 64, yaw, fov: o.fov ?? 34 };
  }
  /** focus follows targets: [[t, Vector3 | (t) => Vector3], ...] (linear blend between neighbours); omitted -> the camera pivot */
  focusKeys(list) {
    const L = list.slice().sort((a, b) => a[0] - b[0]), at = (x, t) => (typeof x === 'function' ? x(t) : x);
    this.focusAt = t => {
      if (t <= L[0][0]) return at(L[0][1], t);
      for (let i = 1; i < L.length; i++) if (t <= L[i][0]) return at(L[i - 1][1], t).clone().lerp(at(L[i][1], t), ease.inOut((t - L[i - 1][0]) / (L[i][0] - L[i - 1][0])));
      return at(L[L.length - 1][1], t);
    };
    return this;
  }

  // ---------------------------------------------------------------- geometry helpers (PDF points in, world curves out)
  /** sample cubic Béziers given as [[p0, p1, p2, p3], ...] (PDF points, e.g. from pymupdf get_drawings) into n points [[u, v], ...] */
  static bez(segs, n = 48) {
    const out = [];
    segs.forEach((s, j) => {
      for (let i = j ? 1 : 0; i <= n; i++) {
        const t = i / n, a = (1 - t) ** 3, b = 3 * (1 - t) ** 2 * t, c = 3 * (1 - t) * t * t, d = t ** 3;
        out.push([a * s[0][0] + b * s[1][0] + c * s[2][0] + d * s[3][0], a * s[0][1] + b * s[1][1] + c * s[2][1] + d * s[3][1]]);
      }
    });
    return out;
  }
  bez(segs, n = 48) { return World3D.bez(segs, n); }
  /**
   * elevated curve through page points pts [[u, v], ...]: height h at the middle, h0 / h1 at the ends (arched like a bridge).
   * o.h may also be a function s -> height (pt). Returns a THREE.CatmullRomCurve3 (world).
   */
  path(pts, o = {}) {
    const n = pts.length, h = o.h ?? 12, h0 = o.h0 ?? 0, h1 = o.h1 ?? 0;
    const hf = typeof h === 'function' ? h : s => lerp(h0, h1, s) + (h - (h0 + h1) / 2) * Math.sin(Math.PI * s);
    return new THREE.CatmullRomCurve3(pts.map(([u, v], i) => this.P(u, v, hf(i / (n - 1)))), !!o.closed, 'centripetal');
  }
  /** closed circle (centre [u, v] pt, radius r pt, height h pt) — a ring track for loops */
  ring(c, r, h = 10, n = 96) {
    return new THREE.CatmullRomCurve3([...Array(n)].map((_, i) => this.P(c[0] + r * Math.cos((2 * Math.PI * i) / n), c[1] + r * Math.sin((2 * Math.PI * i) / n), h)), true, 'centripetal');
  }

  // ---------------------------------------------------------------- solids: figure boxes that become objects
  /**
   * Lift a figure box off the page and turn it into a solid object; it lands back into the same pixels.
   * fig = S.boxOf(...) result or { rect: [u0, v0, u1, v1] pt, fill }.
   * o: { kind: 'card' | 'chip' | 'slab', t0 (rise), t1 (land; omit = stays up), h (hover pt), thick (pt), bezel (pt),
   *      tint, on (parent solid: rises from its top — nested pop), outline (colour: the figure's own stroke as a light frame,
   *      shown from outlineAt), glow [[t, 0..1]], flash [{ t, color, dur }], bob (pt), pool (floor glow 0..1), foot (footprint level after
   *      the rise, 0.15),
   *      sink [[t, 0..1]] (1 = up, 0.3 = sunk + dimmed: candidates not chosen), travel { legs: [{ curve, a, b, e }], merge },
   *      recolor [[t, colour]] (from t the body, rim and glow take that colour for good — a role change, e.g. utility -> meta-utility ũ) }
   * Returns { g, body, height(t), top(t, up), edge(t, side 'n'|'s'|'e'|'w', s 0..1, up), center(t), rect, update }.
   */
  solid(fig, o) {
    const [u0, v0, u1, v1] = fig.rect, w = (u1 - u0) * UNIT, d = (v1 - v0) * UNIT, cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
    const kind = o.kind || 'card', tint = new THREE.Color(o.tint || '#9fc2ff');
    const fill = new THREE.Color().setStyle(fig.fill || '#ffffff', THREE.SRGBColorSpace);
    const ground = this.surround(fig.rect);
    const T1 = (o.thick ?? { card: 3.2, chip: 6, slab: 5 }[kind]) * UNIT, BZ = (o.bezel ?? { card: 0.6, chip: 2.2, slab: 1.4 }[kind]) * UNIT;
    // base group: socket (the hole the box leaves), footprint ring, floor glow — stays at the box (or on the parent's top)
    const base = new THREE.Group(); base.position.copy(this.P(cu, cv)); this.scene.add(base);
    const groundCol = ground;
    const sockMat = new THREE.MeshStandardMaterial({ color: groundCol.clone().multiplyScalar(0.94), emissive: groundCol.clone().multiplyScalar(0.94), emissiveIntensity: 1, roughness: 0.62, envMap: this.envTex, envMapIntensity: 0 });
    const sock = new THREE.Mesh(new THREE.PlaneGeometry(w, d), sockMat); sock.rotation.x = -Math.PI / 2; sock.position.y = 0.05 * UNIT; sock.receiveShadow = true;
    const footMat = new THREE.MeshBasicMaterial({ color: hdr(tint, 3), transparent: true, opacity: 0, depthWrite: false });
    const foot = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rrPoints(w / 2, d / 2, 1.2 * UNIT), true), 128, 0.22 * UNIT, 4, true), footMat);
    foot.position.y = 0.1 * UNIT;
    const poolMat = new THREE.MeshBasicMaterial({ map: discTexture(), color: hdr(tint, 1), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.9 + 30 * UNIT, d * 1.9 + 30 * UNIT), poolMat); pool.rotation.x = -Math.PI / 2; pool.position.y = 0.15 * UNIT;
    base.add(sock, foot, pool);
    // body group: the object itself (moves up, may travel)
    const body = new THREE.Group(); this.scene.add(body);
    const bodyMat = kind === 'chip'
      ? new THREE.MeshPhysicalMaterial({ color: '#1d2129', metalness: 0.55, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.12, envMap: this.envTex, envMapIntensity: 1.1, emissive: tint.clone(), emissiveIntensity: 0 })
      : kind === 'slab'
        ? new THREE.MeshPhysicalMaterial({ color: fill.clone().lerp(WHITE, 0.35), transmission: 0.82, thickness: 0.05, roughness: 0.22, ior: 1.4, attenuationColor: tint.clone().lerp(WHITE, 0.4), attenuationDistance: 0.8, clearcoat: 1, clearcoatRoughness: 0.08, envMap: this.envTex, envMapIntensity: 1.2, emissive: tint.clone(), emissiveIntensity: 0 })
        : new THREE.MeshPhysicalMaterial({ color: fill.clone(), roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.2, sheen: 0.4, sheenColor: tint.clone(), envMap: this.envTex, envMapIntensity: 0.7, emissive: tint.clone(), emissiveIntensity: 0 });
    const W1 = w + 2 * BZ, D1 = d + 2 * BZ;
    const box = new THREE.Mesh(new RoundedBoxGeometry(W1, T1, D1, 3, Math.min(T1 * 0.45, 1.4 * UNIT, BZ + 0.6 * UNIT)), bodyMat);
    box.castShadow = true; box.receiveShadow = kind !== 'slab';
    const topGeo = new THREE.PlaneGeometry(w, d), uv = topGeo.attributes.uv;
    const x0 = u0 / this.pw, x1 = u1 / this.pw, yb = 1 - v1 / this.ph, yt = 1 - v0 / this.ph;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, lerp(x0, x1, uv.getX(i)), lerp(yb, yt, uv.getY(i)));
    const topMat = paperShader(new THREE.MeshStandardMaterial({ map: this.tex, emissiveMap: this.tex, emissive: 0xffffff, emissiveIntensity: 1, roughness: 0.48, envMap: this.envTex, envMapIntensity: 0 }));
    const top = new THREE.Mesh(topGeo, topMat); top.rotation.x = -Math.PI / 2; top.receiveShadow = true;
    const rimMat = new THREE.MeshBasicMaterial({ color: hdr(tint, 3), transparent: true, opacity: 0, depthWrite: false });
    const rim = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rrPoints(W1 / 2, D1 / 2, Math.min(1.6 * UNIT, BZ + 0.6 * UNIT)), true), 160, 0.26 * UNIT, 5, true), rimMat);
    body.add(box, top, rim);
    let pins = null;
    if (kind === 'chip') {                               // pin rows along the two long sides
      const long = W1 >= D1, len = long ? W1 : D1, nper = Math.max(3, Math.min(12, Math.round(len / (7 * UNIT)))), n = 2 * nper;
      pins = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: '#8f8064', metalness: 1, roughness: 0.42, envMap: this.envTex, envMapIntensity: 0.9 }), n);
      const m4 = new THREE.Matrix4(), PL = 2.2 * UNIT, PW = Math.min(1.6 * UNIT, (len / nper) * 0.45), PH = 0.9 * UNIT;
      for (let i = 0; i < n; i++) {
        const side = i < nper ? -1 : 1, s = ((i % nper) + 0.5) / nper - 0.5;
        if (long) m4.compose(new THREE.Vector3(s * (W1 - 4 * UNIT), 0, side * (D1 / 2 + PL / 2 - 0.4 * UNIT)), new THREE.Quaternion(), new THREE.Vector3(PW, PH, PL));
        else m4.compose(new THREE.Vector3(side * (W1 / 2 + PL / 2 - 0.4 * UNIT), 0, s * (D1 - 4 * UNIT)), new THREE.Quaternion(), new THREE.Vector3(PL, PH, PW));
        pins.setMatrixAt(i, m4);
      }
      pins.castShadow = true; body.add(pins);
    }
    let frame = null;
    if (o.outline) {                                     // the figure's own stroke lifts as a frame of light around the top
      frame = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rrPoints(w / 2 + 0.9 * UNIT, d / 2 + 0.9 * UNIT, 1 * UNIT), true), 160, 0.55 * UNIT, 6, true),
        new THREE.MeshBasicMaterial({ color: hdr(o.outline, 4), transparent: true, opacity: 0, depthWrite: false }));
      body.add(frame);
    }
    const H_ = (o.h ?? 14) * UNIT, LAND = 0.5, SOLID = 0.55;
    const rise = t => Math.max(0, spring(t - o.t0, o.f ?? 1.4, o.z ?? 0.82));
    const landK = t => (o.t1 === undefined ? 0 : p(t, o.t1, o.t1 + LAND, ease.inOut));
    const sinkK = t => (o.sink ? keys(t, o.sink) : 1);
    const height = t => H_ * rise(t) * (1 - landK(t)) * lerp(0.28, 1, sinkK(t));
    const solidK = t => p(t, o.t0 + 0.12, o.t0 + 0.12 + SOLID, ease.inOut) * (1 - landK(t));   // paper -> object
    const baseY = t => (o.on ? o.on.topY(t) : 0);
    const landed = t => o.t1 !== undefined && t >= o.t1 + LAND;
    const tmp = new THREE.Vector3();
    const travelPos = t => {
      if (!o.travel) return null;
      const legs = o.travel.legs; if (t < legs[0].a) return null;
      let lg = legs[0]; for (const x of legs) if (t >= x.a) lg = x;
      return lg.curve.getPointAt(clamp(p(t, lg.a, lg.b, lg.e || ease.inOut)));
    };
    const mergeK = t => (o.travel?.merge !== undefined ? p(t, o.travel.merge, o.travel.merge + 0.35, ease.in) : 0);
    const thick = t => lerp(0.4 * UNIT, T1, solidK(t));
    const bob = t => (o.bob ?? 0.5) * UNIT * Math.sin((2 * Math.PI * (t - o.t0)) / 2.6) * solidK(t) * (o.travel ? 0 : 1);
    /** world position of the centre of the body's top face */
    const topCenter = t => {
      const tp = travelPos(t);
      if (tp) return tp.clone();
      const c = base.position; return new THREE.Vector3(c.x, baseY(t) + height(t) + thick(t) + bob(t), c.z);
    };
    const cNow = new THREE.Color(), fl = new THREE.Color();
    const part = {
      kind, rect: fig.rect, g: base, body, height, thick,
      topY: t => topCenter(t).y + 0.08 * UNIT,
      center: t => topCenter(t).add(tmp.set(0, -thick(t) / 2, 0)),
      top: (t, up = 0) => topCenter(t).add(tmp.set(0, up * UNIT, 0)),
      /** point on the top rim: side 'n' (top of the page), 's', 'w', 'e'; s = 0..1 along that edge (west->east / north->south) */
      edge: (t, side = 'n', s = 0.5, up = 0) => {
        const c = topCenter(t), hx = W1 / 2, hz = D1 / 2;
        const off = side === 'n' ? [lerp(-hx, hx, s), -hz] : side === 's' ? [lerp(-hx, hx, s), hz] : side === 'w' ? [-hx, lerp(-hz, hz, s)] : [hx, lerp(-hz, hz, s)];
        return new THREE.Vector3(c.x + off[0], c.y + up * UNIT, c.z + off[1]);
      },
      /** point on the top face at page point (u, v) (inside the box) */
      at: (t, u, v, up = 0) => { const c = topCenter(t); return new THREE.Vector3(c.x + (u - cu) * UNIT, c.y + up * UNIT, c.z + (v - cv) * UNIT); },
      update: t => {
        const up = t >= o.t0 && !landed(t), sk = solidK(t), h = height(t), L = this.L, gk = o.glow ? keys(t, o.glow) : 1, mk = mergeK(t), snk = sinkK(t);
        base.visible = up; body.visible = up && mk < 0.999;
        if (!up) return [0];
        base.position.y = baseY(t);
        const tc = topCenter(t);
        body.position.set(tc.x, tc.y - thick(t), tc.z);
        body.scale.setScalar(1 - mk);
        const th = thick(t), bz = lerp(0, 1, sk);
        box.scale.set((w + 2 * BZ * bz) / W1, th / T1, (d + 2 * BZ * bz) / D1); box.position.y = th / 2;
        top.position.y = th + 0.06 * UNIT;
        rim.scale.copy(box.scale); rim.scale.y = 1; rim.position.y = th + 0.02 * UNIT;
        if (pins) { pins.visible = sk > 0.35; pins.scale.set(box.scale.x, Math.max(0.01, sk), box.scale.z); pins.position.y = th * 0.42; }
        // colour: tint, flashes, the landing flash (Apple blue as the object settles back into its own box)
        let fe = 0; cNow.copy(tint);
        for (const f of o.flash || []) { const e = env(t, f.t, f.t + (f.dur ?? 0.6), 0.06, Math.min(0.4, (f.dur ?? 0.6) * 0.6)); if (e > fe) { fe = e; cNow.copy(tint).lerp(fl.set(f.color), e); } }
        const lf = o.t1 !== undefined ? env(t, o.t1 + LAND * 0.65, o.t1 + LAND + 0.3, 0.06, 0.25) : 0;
        if (lf > fe) cNow.copy(tint).lerp(fl.set('#0a84ff'), lf);
        const lit = clamp(h / Math.max(H_ * 0.3, 1e-6));
        const pe = this.paperMat.emissiveIntensity, dimK = Math.min(1, lerp(0.45, 1, snk));     // sink > 1 only raises
        topMat.emissiveIntensity = (pe * lerp(0.86, 1.08, Math.min(1, gk * sk)) + 0.14 * fe) * dimK;   // glow > 1 brightens rim / pool, never the pixels
        topMat.envMapIntensity = 0.1 * L * sk;
        const pk = o.on ? 1 : this.poolAt(cu, cv);
        sockMat.emissiveIntensity = (o.on ? o.on.topIntensity?.() ?? pe : pe) * pk; sockMat.envMapIntensity = this.paperMat.envMapIntensity;
        let rk = 0, rc = null;
        for (const [tr, col] of o.recolor || []) if (t >= tr) { rk = p(t, tr, tr + 0.35); rc = col; }
        if (rc) { cNow.lerp(fl.set(rc), rk); }
        bodyMat.emissive.copy(cNow); bodyMat.emissiveIntensity = (kind === 'chip' ? 0.05 : 0.12) * gk * sk * L * dimK + 0.5 * fe * L + 0.35 * rk * L;
        if (kind === 'card') { bodyMat.color.copy(fill).lerp(fill.clone().multiplyScalar(0.82), 1 - snk); if (rc) bodyMat.color.lerp(fl.set(rc), 0.75 * rk); }
        rimMat.color.copy(cNow).multiplyScalar(3.2); rimMat.opacity = Math.min(1, (0.75 * gk * sk + fe + lf) * L * dimK);
        const fk = lerp(o.foot ?? 0.15, 1, 1 - p(t, o.t0 + 0.5, o.t0 + 1.5));   // the footprint shows where it came from, then quiets down
        footMat.color.copy(cNow).multiplyScalar(3); footMat.opacity = Math.min(1, (fk * lit * gk + fe + lf) * L) * 0.75;
        poolMat.color.copy(cNow); poolMat.opacity = (o.pool ?? 0.5) * lit * L * (0.6 * gk + 0.6 * fe) * dimK;
        if (frame) { const oa = o.outlineAt ?? o.t0 + 0.4; frame.material.opacity = Math.min(1, env(t, oa, o.t1 ?? 1e9, 0.3, 0.3) * L * (0.8 + 0.6 * fe)); frame.position.y = th + 0.5 * UNIT + 0.8 * UNIT * env(t, oa, o.t1 ?? 1e9, 0.4, 0.3); }
        return [1, +(h / UNIT).toFixed(2), +sk.toFixed(3), +gk.toFixed(3), +fe.toFixed(3), +lf.toFixed(3), +mk.toFixed(3), +snk.toFixed(3), +tc.x.toFixed(4), +tc.y.toFixed(4), +tc.z.toFixed(4), +(L || 0).toFixed(3)];
      },
    };
    part.topIntensity = () => topMat.emissiveIntensity; part.topMat = topMat;
    this.parts.push(part);
    return part;
  }

  /** highlight the figure's own words printed on a solid's top (pt line boxes from board.find), drawn on [t0, t1], kept until `until` */
  markOn(solid, lines, o) {
    const color = new THREE.Color(o.color || '#0a84ff'), total = lines.reduce((s, r) => s + (r[2] - r[0]), 0);
    const [su0, sv0, su1, sv1] = solid.rect, cu = (su0 + su1) / 2, cv = (sv0 + sv1) / 2;
    const strokes = lines.map(([a0, b0, a1, b1]) => {
      const geo = new THREE.PlaneGeometry(1, (b1 - b0 + 1.2) * UNIT); geo.translate(0.5, 0, 0);
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
      m.rotation.x = -Math.PI / 2; solid.body.add(m);
      return { m, du: (a0 - 1 - cu) * UNIT, dv: ((b0 + b1) / 2 - cv) * UNIT, len: a1 - a0 + 2 };
    });
    const part = {
      update: t => {
        let u = p(t, o.t0, o.t1, ease.linear) * total;
        const fade = (o.until ? 1 - p(t, o.until, o.until + 0.4) : 1) * this.L, st = [+fade.toFixed(3)];
        const th = solid.thick(t);
        for (const s of strokes) {
          const f = clamp(u / s.len); u -= s.len;
          s.m.visible = f > 0 && fade > 0.003; s.m.position.set(s.du, th + 0.12 * UNIT, s.dv);
          s.m.scale.x = Math.max(1e-4, s.len * UNIT * f); s.m.material.opacity = (o.opacity ?? 0.32) * fade;
          st.push(+f.toFixed(3));
        }
        return st;
      },
    };
    this.parts.push(part);
    return part;
  }

  /**
   * The figure's own words, underlined by a warm line of light (drawn left -> right on [t0, t1], kept until `until`) — on the
   * floor, or on a solid's top with o.on. Use this instead of floating labels. lines = board.find(...) pt boxes;
   * o: { t0, t1, until, on, color ('#ffc65c'), w (line thickness pt, 0.7), wash (0..1: also a faint wash behind the words, 0.12) }
   */
  underline(lines, o) {
    const color = new THREE.Color(o.color || '#ffc65c'), total = lines.reduce((s, r) => s + (r[2] - r[0]), 0);
    const rect = o.on?.rect, cu = rect ? (rect[0] + rect[2]) / 2 : 0, cv = rect ? (rect[1] + rect[3]) / 2 : 0;
    const items = lines.map(([a0, b0, a1, b1]) => {
      const mk = (h, mat) => { const geo = new THREE.PlaneGeometry(1, h); geo.translate(0.5, 0, 0); const m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; (o.on ? o.on.body : this.scene).add(m); return m; };
      const bar = mk((o.w ?? 0.7) * UNIT, new THREE.MeshBasicMaterial({ color: hdr(color, 2.4), transparent: true, opacity: 0, depthWrite: false }));
      const wash = mk((b1 - b0 + 1.2) * UNIT, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
      return { bar, wash, u0: a0 - 0.5, vb: b1 + 0.6, vm: (b0 + b1) / 2, len: a1 - a0 + 1 };
    });
    const part = {
      update: t => {
        let u = p(t, o.t0, o.t1, ease.out) * total;
        const fade = (o.until ? 1 - p(t, o.until, o.until + 0.4) : 1) * this.L, st = [+fade.toFixed(3)], th = o.on ? o.on.thick(t) : 0;
        for (const it of items) {
          const f = clamp(u / it.len); u -= it.len;
          const vis_ = f > 0 && fade > 0.003; it.bar.visible = it.wash.visible = vis_;
          const pos = (v, up) => (o.on ? new THREE.Vector3((it.u0 - cu) * UNIT, th + up * UNIT, (v - cv) * UNIT) : this.P(it.u0, v, up));
          it.bar.position.copy(pos(it.vb, 0.14)); it.wash.position.copy(pos(it.vm, 0.12));
          it.bar.scale.x = it.wash.scale.x = Math.max(1e-4, it.len * UNIT * f);
          it.bar.material.opacity = fade; it.wash.material.opacity = (o.wash ?? 0.12) * fade;
          st.push(+f.toFixed(3));
        }
        return st;
      },
    };
    this.parts.push(part);
    return part;
  }

  // ---------------------------------------------------------------- pipes, flows, bursts
  /**
   * An arrow of the figure as a glass pipe: fresnel glass tube + glowing core + arrow head, drawn on [t0, t0 + dur].
   * src: THREE.Curve (world) or [a, b] world points (quadratic arc, o.bump pt up). o: { t0, dur, r (pt), color, bump, side,
   * head (true), core (0..1), glow keys, until (fade out), rev (draw from the far end) }. Returns { curve, update }.
   */
  pipe(src, o) {
    let curve = src;
    if (Array.isArray(src)) {
      const [a, b] = src, mid = a.clone().lerp(b, 0.5); mid.y += (o.bump ?? 10) * UNIT;
      if (o.side) mid.add(new THREE.Vector3(...o.side).multiplyScalar(UNIT));
      curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    }
    const R = (o.r ?? 1.1) * UNIT, SEG = 160, RAD = 14, color = new THREE.Color(o.color || '#9fc2ff');
    // glass: a clear tube that catches the studio reflections (reads as a cylinder) + a fresnel rim in the pipe's colour;
    // depthWrite off so the particles inside stay visible
    const glassGeo = new THREE.TubeGeometry(curve, SEG, R, RAD, !!o.closed);
    const shellMat = new THREE.MeshPhysicalMaterial({ color: color.clone().lerp(WHITE, 0.55), roughness: 0.06, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04,
      envMap: this.envTex, envMapIntensity: 2.4, transparent: true, opacity: 0, depthWrite: false });
    const shell = new THREE.Mesh(glassGeo, shellMat); shell.renderOrder = 11;
    const glassMat = glassRimMaterial(hdr(color, 1.3), { core: 0.04, pow: 2.6 });
    const glass = new THREE.Mesh(glassGeo, glassMat); glass.renderOrder = 12;
    const coreGeo = new THREE.TubeGeometry(curve, SEG, R * 0.24, 6, !!o.closed), coreMat = new THREE.MeshBasicMaterial({ color: hdr(color, 2.6), transparent: true, opacity: 0, depthWrite: false });
    const core = new THREE.Mesh(coreGeo, coreMat);
    let head = null, pad = null;
    if (o.head !== false && !o.closed) {
      // a short tapered nozzle + a glowing ring pad where the pipe meets its target (no flat arrowhead, no clipping)
      const end = curve.getPointAt(1), tg = curve.getTangentAt(0.999);
      head = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.45, R * 1.25, R * 3.2, 20, 1, true), new THREE.MeshBasicMaterial({ color: hdr(color, 3), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
      head.position.copy(end).addScaledVector(tg, -R * 1.8); head.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), tg);
      pad = new THREE.Mesh(new THREE.TorusGeometry(R * 2.2, R * 0.32, 8, 40), new THREE.MeshBasicMaterial({ color: hdr(color, 3.2), transparent: true, opacity: 0, depthWrite: false }));
      pad.position.copy(end); pad.position.y -= R * 0.6; pad.rotation.x = Math.PI / 2;
    }
    this.scene.add(shell, glass, core, ...(head ? [head, pad] : []));
    const gTotal = glassGeo.index.count, gPer = RAD * 6, cTotal = coreGeo.index.count, cPer = 6 * 6;
    const part = {
      curve,
      update: t => {
        const u = o.closed ? p(t, o.t0, o.t0 + (o.dur ?? 0.6), ease.inOut) : p(t, o.t0, o.t0 + (o.dur ?? 0.6), ease.inOut);
        const gk = (o.glow ? keys(t, o.glow) : 1) * (o.until ? 1 - p(t, o.until, o.until + 0.45) : 1), L = this.L;
        const vis_ = u > 0 && gk > 0.003;
        shell.visible = glass.visible = core.visible = vis_;
        if (head) head.visible = pad.visible = vis_ && u > 0.97;
        if (!vis_) return [0];
        const seg = Math.round(u * SEG);
        if (o.rev) { glassGeo.setDrawRange((SEG - seg) * gPer, seg * gPer); coreGeo.setDrawRange((SEG - seg) * cPer, seg * cPer); }
        else { glassGeo.setDrawRange(0, Math.round((u * gTotal) / gPer) * gPer); coreGeo.setDrawRange(0, Math.round((u * cTotal) / cPer) * cPer); }
        glassMat.uniforms.uOpacity.value = 0.75 * gk * L; coreMat.opacity = (o.core ?? 0.55) * gk * L; shellMat.opacity = 0.22 * gk * L;
        if (head) { const hk = gk * L * p(u, 0.97, 1); head.material.opacity = 0.8 * hk; pad.material.opacity = hk; }
        return [+u.toFixed(3), +gk.toFixed(3)];
      },
    };
    this.parts.push(part);
    return part;
  }
  /**
   * Particles streaming along a curve (data / tokens): a new one every 1/rate s from a to b, each takes `trip` s.
   * o: { a, b, rate (per s, default 14), trip (s, 1.0), size (pt, 1.6), color, spread (pt sideways jitter), trail (ghosts, 3),
   *      gain (HDR, 4), glow keys, rev, e (easing of each trip, default linear), head (size factor of a lead particle, 0 = none),
   *      colors [[t, '#hex'], ...] (particles born after t take that colour: the change travels down the pipe) }
   */
  flow(curve, o) {
    const rate = o.rate ?? 14, trip = o.trip ?? 1.0, size = (o.size ?? 1.6) * UNIT, spread = (o.spread ?? 0.6) * UNIT, trail = o.trail ?? 3;
    const col = hdr(o.color || '#9fc2ff', o.gain ?? 4), cols = (o.colors || []).map(([tc, c]) => [tc, hdr(c, o.gain ?? 4)]), e = o.e || ease.linear, v = new THREE.Vector3(), nrm = new THREE.Vector3(), bin = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    const emitter = (t, pool) => {
      const env_ = env(t, o.a, o.b + trip, o.fi ?? 0.25, o.fo ?? 0.35) * (o.glow ? keys(t, o.glow) : 1) * this.L;
      if (env_ <= 0.003) return;
      const last = Math.floor((Math.min(t, o.b) - o.a) * rate), first = Math.max(0, Math.floor((t - trip - o.a) * rate));
      for (let i = first; i <= last; i++) {
        const born = o.a + i / rate, age = t - born; if (age < 0 || age > trip) continue;
        for (let k = 0; k <= trail; k++) {
          const ak = age - k * 0.022; if (ak < 0) continue;
          let q = e(clamp(ak / trip)); if (o.rev) q = 1 - q;
          v.copy(curve.getPointAt(clamp(q)));
          if (spread > 0) {
            const tg = curve.getTangentAt(clamp(q, 0.001, 0.999)); nrm.crossVectors(tg, up).normalize(); bin.crossVectors(nrm, tg).normalize();
            const an = 2 * Math.PI * hash(i, 1), rr = spread * Math.sqrt(hash(i, 2));
            v.addScaledVector(nrm, Math.cos(an) * rr).addScaledVector(bin, Math.sin(an) * rr);
          }
          const fadeEnds = Math.min(1, q / 0.06, (1 - q) / 0.06 + (o.keepEnd ? 1 : 0));
          const s = size * (0.75 + 0.5 * hash(i, 3)) * (1 - k / (trail + 1.5)) * (i % 7 === 0 && o.head ? o.head : 1);
          let cc = col; for (const [tc, c] of cols) if (born >= tc) cc = c;      // colour by birth time: a new colour travels down the pipe
          pool.set(v, s, env_ * fadeEnds * (1 - k / (trail + 1)) * 0.9, cc);
        }
      }
    };
    this._emit.push(emitter);
    return { curve, emitter };
  }
  /** particles burst out of (o.mode 'out') or converge into ('in') a point at time t. o: { t, n (40), r (pt, 18), dur (0.8), color, size, up (pt) } */
  burst(center, o) {
    const n = o.n ?? 40, R = (o.r ?? 18) * UNIT, dur = o.dur ?? 0.8, size = (o.size ?? 1.4) * UNIT, col = hdr(o.color || '#ffffff', o.gain ?? 5), v = new THREE.Vector3();
    this._emit.push((t, pool) => {
      if (t < o.t || t > o.t + dur) return;
      const c = typeof center === 'function' ? center(t) : center, L = this.L, u = (t - o.t) / dur;
      for (let i = 0; i < n; i++) {
        const th = 2 * Math.PI * hash(i, 11), ph = Math.acos(lerp(-0.2, 1, hash(i, 12))), sp = lerp(0.45, 1, hash(i, 13));
        const k = o.mode === 'in' ? 1 - ease.out(u) : ease.out(u);
        v.set(Math.sin(ph) * Math.cos(th), Math.cos(ph) * 0.7 + (o.up ?? 0) * 0.02, Math.sin(ph) * Math.sin(th)).multiplyScalar(R * sp * k).add(c);
        pool.set(v, size * lerp(1.2, 0.5, u), L * (o.mode === 'in' ? ease.out(u) : 1 - ease.in(u)), col);
      }
    });
    return this;
  }
  /** slow floating dust in the light pool: rect [u0, v0, u1, v1] pt, heights [h0, h1] pt; visible on [a, b] (×lit) */
  dust(rect, o = {}) {
    const n = o.n ?? 140, [h0, h1] = o.h ?? [2, 60], col = hdr(o.color || '#ffe9c8', o.gain ?? 1.6), size = (o.size ?? 0.55) * UNIT, v = new THREE.Vector3();
    this._emit.push((t, pool) => {
      const e = env(t, o.a ?? -1e9, o.b ?? 1e9, 0.8, 0.6) * this.L; if (e <= 0.003) return;
      for (let i = 0; i < n; i++) {
        const sp = 0.06 + 0.1 * hash(i, 21), ph = hash(i, 22) * 50;
        const u = lerp(rect[0], rect[2], hash(i, 23)) + 6 * Math.sin(sp * t + ph), vv = lerp(rect[1], rect[3], hash(i, 24)) + 6 * Math.cos(sp * 0.8 * t + ph);
        const h = lerp(h0, h1, (hash(i, 25) + 0.025 * t * (0.5 + hash(i, 26))) % 1);
        v.copy(this.P(u, vv, h));
        const tw = 0.55 + 0.45 * Math.sin(t * (1 + hash(i, 27)) + ph);
        pool.set(v, size * (0.6 + 0.8 * hash(i, 28)), e * tw * 0.7, col);
      }
    });
    return this;
  }

  // ---------------------------------------------------------------- erase / orb / sheet
  /**
   * 升起即擦除: while an arrow of the figure is up as a 3D pipe, its printed copy on the page (or on a solid's top) is
   * inpainted away, so the picture never shows the same arrow twice. polys = [[[u, v], ...], ...] polylines in PDF points
   * (pymupdf get_drawings gives them); o: { w (band width pt, 3), t0, t1 (printed arrow back), on (solid: the arrow is printed on
   * its top), fade (0.3), ink (0.06: how much darker than the local background counts as ink) }. Call before done().
   */
  erase(polys, o) {
    const pts = polys.flat(), m = (o.w ?? 3) + 3.5;
    const u0 = Math.min(...pts.map(q => q[0])) - m, v0 = Math.min(...pts.map(q => q[1])) - m, u1 = Math.max(...pts.map(q => q[0])) + m, v1 = Math.max(...pts.map(q => q[1])) + m;
    const k = this.tw / this.pw, X0 = Math.floor(u0 * k), Y0 = Math.floor(v0 * k), Wd = Math.ceil((u1 - u0) * k), Hd = Math.ceil((v1 - v0) * k);
    const src = this.cv.getContext('2d').getImageData(X0, Y0, Wd, Hd), d = src.data, out = new Uint8ClampedArray(d), mask = new Uint8Array(Wd * Hd), cover = new Uint8Array(Wd * Hd);
    const half = ((o.w ?? 3) / 2) * k, off = half + 1.2 * k, ink = o.ink ?? 0.06, grow = 1.6 * k;
    const lum = i => (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
    const px = (x, y) => (Math.min(Hd - 1, Math.max(0, Math.round(y))) * Wd + Math.min(Wd - 1, Math.max(0, Math.round(x)))) * 4;
    const segs = []; for (const pl of polys) for (let i = 0; i < pl.length - 1; i++) segs.push([(pl[i][0] - u0) * k, (pl[i][1] - v0) * k, (pl[i + 1][0] - u0) * k, (pl[i + 1][1] - v0) * k]);
    for (let y = 0; y < Hd; y++) for (let x = 0; x < Wd; x++) {
      let best = 1e9, nx = 0, ny = 0;
      for (const [ax, ay, bx, by] of segs) {
        const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1, q = clamp(((x - ax) * dx + (y - ay) * dy) / L2);
        const cx = ax + q * dx, cy = ay + q * dy, dd = Math.hypot(x - cx, y - cy);
        if (dd < best) { best = dd; const l = Math.sqrt(L2); nx = -dy / l; ny = dx / l; }
      }
      if (best <= half + grow) cover[y * Wd + x] = 1;
      if (best > half) continue;
      // the paper next to the stroke: the lightest of 3 samples on each side (near a junction one side can be another arrow)
      const i = (y * Wd + x) * 4;
      let bg = px(x + nx * off, y + ny * off);
      for (const f of [1, 1.6, 2.3]) for (const sg of [1, -1]) { const c = px(x + sg * nx * off * f, y + sg * ny * off * f); if (lum(c) > lum(bg)) bg = c; }
      if (lum(i) < lum(bg) - ink * (1 - best / (half + 1e-6)) - 0.004) { out[i] = d[bg]; out[i + 1] = d[bg + 1]; out[i + 2] = d[bg + 2]; out[i + 3] = 255; mask[y * Wd + x] = 1;
        if (globalThis.__ERASE_DEBUG) { out[i] = 255; out[i + 1] = 0; out[i + 2] = 255; } }
    }
    // opaque over the whole band (+1.6 pt): replaced pixels plus untouched paper around them (same colours as underneath), so the
    // minified (mipmapped) patch keeps full alpha over the stroke — a 1-px mask let the printed arrow show through at 50%
    for (let i = 0; i < Wd * Hd; i++) out[i * 4 + 3] = cover[i] ? 255 : 0;
    // a DataTexture, not a canvas: transparent texels keep their real paper colour, so mipmaps never bleed black into the patch
    // (a canvas stores premultiplied pixels — alpha 0 loses the rgb — and the minified patch drew the arrows back in dark grey)
    const flip = new Uint8Array(out.length), row = Wd * 4;
    for (let y = 0; y < Hd; y++) flip.set(out.subarray((Hd - 1 - y) * row, (Hd - y) * row), y * row);
    const tex = new THREE.DataTexture(flip, Wd, Hd, THREE.RGBAFormat, THREE.UnsignedByteType); tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = this.maxAniso;
    tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = true; tex.needsUpdate = true;
    const pu0 = X0 / k, pv0 = Y0 / k, pu1 = (X0 + Wd) / k, pv1 = (Y0 + Hd) / k;
    // the patch must shade exactly like the surface under it, or the erased arrow comes back as a faint ghost:
    // on a solid -> its top material's roughness / emissive / env; on the floor -> the floor shader itself, light pool included
    const mat = paperShader(new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 1, roughness: o.on ? o.on.topMat.roughness : 0.62,
      envMap: this.envTex, envMapIntensity: 0, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }), o.on ? null : this.mask);
    const geo = new THREE.PlaneGeometry((pu1 - pu0) * UNIT, (pv1 - pv0) * UNIT);
    if (!o.on) {                                          // the light-pool mask reads page uv, not the patch's own uv
      const uvp = geo.attributes.uv, pg = new Float32Array(uvp.count * 2);
      for (let i = 0; i < uvp.count; i++) { pg[2 * i] = lerp(pu0, pu1, uvp.getX(i)) / this.pw; pg[2 * i + 1] = 1 - lerp(pv1, pv0, uvp.getY(i)) / this.ph; }
      geo.setAttribute('pageUv', new THREE.BufferAttribute(pg, 2));
      const ob = mat.onBeforeCompile, sp = this._specPool;
      mat.onBeforeCompile = sh => {
        ob(sh); sh.uniforms.uSpecPool = sp;
        sh.vertexShader = 'attribute vec2 pageUv; varying vec2 vPageUv;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvPageUv = pageUv;');
        sh.fragmentShader = 'varying vec2 vPageUv; uniform float uSpecPool;\n' + sh.fragmentShader
          .replace(/float pm = [^\n]*/, m => m.replace(/vMapUv/g, 'vPageUv'))
          .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular *= mix(1.0, pm, uSpecPool); reflectedLight.indirectSpecular *= mix(1.0, pm, uSpecPool);');
      };
      mat.customProgramCacheKey = () => 'paper-patch-v4';
    }
    const mesh = new THREE.Mesh(geo, mat); mesh.rotation.x = -Math.PI / 2; mesh.receiveShadow = true;   // in a card's shadow the patch must darken too
    if (o.on) o.on.body.add(mesh); else this.scene.add(mesh);
    (this.erased ||= []).push({ mesh, replaced: mask.reduce((n, x) => n + x, 0), size: [Wd, Hd], on: !!o.on });   // debug: how many pixels were inpainted
    const cu = (pu0 + pu1) / 2, cv_ = (pv0 + pv1) / 2;
    const part = {
      update: t => {
        const e = env(t, o.t0, o.t1 ?? 1e9, o.fade ?? 0.3, o.fade ?? 0.3);
        mesh.visible = e > 0.003; if (!mesh.visible) return [0];
        const ref = o.on ? o.on.topMat : this.paperMat;
        if (o.on) { const [su0, sv0, su1, sv1] = o.on.rect; mesh.position.set((cu - (su0 + su1) / 2) * UNIT, o.on.thick(t) + 0.075 * UNIT, (cv_ - (sv0 + sv1) / 2) * UNIT); }
        else mesh.position.copy(this.P(cu, cv_, 0.03));
        mat.emissiveIntensity = ref.emissiveIntensity; mat.envMapIntensity = ref.envMapIntensity;
        mat.opacity = e;
        return [+e.toFixed(3)];
      },
    };
    this.parts.push(part);
    return part;
  }
  /**
   * A glowing orb for the figure's dots (a start node, an ellipsis "• • •"): pos (Vector3 | t => Vector3), rises by o.h pt from t0.
   * o: { t0, t1, r (pt), color, h, glow [[t, 0..1]], flash [{ t, color, dur }] }
   */
  orb(pos, o) {
    const color = new THREE.Color(o.color || '#9fc2ff'), R = (o.r ?? 2.5) * UNIT;
    const mat = new THREE.MeshPhysicalMaterial({ color: color.clone().lerp(WHITE, 0.3), roughness: 0.18, clearcoat: 1, envMap: this.envTex, envMapIntensity: 1.2, emissive: color.clone(), emissiveIntensity: 0 });
    const m = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 20), mat); m.castShadow = true;
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTexture(), color: hdr(color, 1.6), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.scene.add(m, halo);
    const fl = new THREE.Color();
    const part = {
      pos: t => (typeof pos === 'function' ? pos(t) : pos).clone().add(new THREE.Vector3(0, (o.h ?? 4) * UNIT * clamp(spring(t - o.t0, 1.6, 0.8)) * (o.t1 !== undefined ? 1 - p(t, o.t1, o.t1 + 0.4) : 1) + R, 0)),
      update: t => {
        const k = p(t, o.t0, o.t0 + 0.3) * (o.t1 !== undefined ? 1 - p(t, o.t1 + 0.2, o.t1 + 0.5) : 1), L = this.L;
        m.visible = halo.visible = k > 0.003; if (!m.visible) return [0];
        const q = part.pos(t); m.position.copy(q); halo.position.copy(q);
        const gk = o.glow ? keys(t, o.glow) : 1;
        let fe = 0; fl.copy(color);
        for (const f of o.flash || []) { const e = env(t, f.t, f.t + (f.dur ?? 0.6), 0.06, 0.35); if (e > fe) { fe = e; fl.copy(color).lerp(new THREE.Color(f.color), e); } }
        m.scale.setScalar(k * (1 + 0.25 * fe)); mat.emissive.copy(fl); mat.emissiveIntensity = (0.6 * gk + 2.2 * fe) * L;
        halo.scale.setScalar(R * (3.5 + 3 * fe)); halo.material.color.copy(fl).multiplyScalar(1.4); halo.material.opacity = (0.22 * gk + 0.45 * fe) * k * L;
        return [+k.toFixed(3), +gk.toFixed(3), +fe.toFixed(3), +q.y.toFixed(4)];
      },
    };
    this.parts.push(part);
    return part;
  }
  /**
   * A translucent sheet of light between four world points (the figure's zoom wedge: "this panel is that box opened up").
   * quad = [p0, p1, p2, p3] (Vector3, in order around); o: { a, b, color, opacity (0.18), sweep: [[t0, t1], ...] (a band of light
   * travels from the p0-p1 side to the p3-p2 side) }
   */
  sheet(quad, o) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(quad.flatMap(v => [v.x, v.y, v.z]), 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0, 1, 1, 1, 1, 0], 2)); geo.setIndex([0, 1, 2, 0, 2, 3]);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(o.color || '#3fbf6a') }, uOpacity: { value: 0 }, uSweep: { value: -1 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 uColor; uniform float uOpacity; uniform float uSweep; varying vec2 vUv;
        void main(){ float edge = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.92, vUv.y);
          float dx = (vUv.x - uSweep) * 7.0; float band = uSweep < 0.0 ? 0.0 : exp(-dx * dx) * 1.2;   // no pow() of a negative base (NaN)
          float a = uOpacity * (0.45 + 0.55 * (1.0 - vUv.x)) * edge * (1.0 + band); gl_FragColor = vec4(uColor * (1.0 + band), min(1.0, a)); }`,
      transparent: true, depthWrite: false, side: THREE.DoubleSide });   // normal blending: a tinted film reads over the white page
    const mesh = new THREE.Mesh(geo, mat); mesh.renderOrder = 9; this.scene.add(mesh);
    // the two long sides (p0→p3, p1→p2) as thin lines of light: the wedge reads as a shape, not a haze
    const edgeMat = new THREE.MeshBasicMaterial({ color: hdr(o.color || '#3fbf6a', 2.2), transparent: true, opacity: 0, depthWrite: false });
    const edges = o.edges === false ? [] : [[quad[0], quad[3]], [quad[1], quad[2]]].map(([a, b]) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(a, b), 8, 0.28 * UNIT, 6, false), edgeMat));
    this.scene.add(...edges);
    const part = {
      update: t => {
        const e = env(t, o.a, o.b, 0.4, 0.4) * this.L;
        mesh.visible = e > 0.003; edges.forEach(m => (m.visible = mesh.visible)); edgeMat.opacity = 0.8 * e; if (!mesh.visible) return [0];
        let sw = -1; for (const [a, b] of o.sweep || []) if (t >= a && t <= b) sw = ease.inOut((t - a) / (b - a)) * 1.3 - 0.15;
        mat.uniforms.uOpacity.value = (o.opacity ?? 0.18) * e; mat.uniforms.uSweep.value = sw;
        return [+e.toFixed(3), +sw.toFixed(3)];
      },
    };
    this.parts.push(part);
    return part;
  }

  // ---------------------------------------------------------------- light and gates
  /**
   * 体积光 volumetric beam from above onto a target (Vector3 or t => Vector3): a soft cone + a light spot on the target + motes.
   * o: { a, b, color, r (pt radius at the target, 16), h (pt height of the apex above the target, 90), opacity (0.5), motes (24),
   *      floorY (t => world y of the surface under the target: the light pool lands there, e.g. parent.topY; default the page), spot (0.45) }
   */
  beam(target, o) {
    const color = new THREE.Color(o.color || '#fff1d6'), R = (o.r ?? 16) * UNIT, Hh = (o.h ?? 90) * UNIT;
    const geo = new THREE.CylinderGeometry(R * 0.06, R, Hh, 48, 1, true); geo.translate(0, -Hh / 2, 0);
    const coneMat = coneMaterial(hdr(color, 1.2), Hh), cone = new THREE.Mesh(geo, coneMat); cone.renderOrder = 15;
    const spotMat = new THREE.MeshBasicMaterial({ map: discTexture(), color: hdr(color, 1.3), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    const spot = new THREE.Mesh(new THREE.PlaneGeometry(R * 3.4, R * 3.4), spotMat); spot.rotation.x = -Math.PI / 2;
    this.scene.add(cone, spot);
    const mc = hdr(color, 2.2), v = new THREE.Vector3(), nM = o.motes ?? 24;
    const at = t => (typeof target === 'function' ? target(t) : target);
    const eAt = t => env(t, o.a, o.b, o.fi ?? 0.35, o.fo ?? 0.4) * this.L;
    this._emit.push((t, pool) => {
      const eNow = eAt(t); if (eNow <= 0.003) return;
      const c = at(t);
      for (let i = 0; i < nM; i++) {
        const y = ((hash(i, 31) + 0.08 * t * (0.4 + hash(i, 32))) % 1), rr = R * (1 - y * 0.85) * Math.sqrt(hash(i, 33)), an = 2 * Math.PI * hash(i, 34) + 0.3 * t;
        v.set(c.x + rr * Math.cos(an), c.y + y * Hh * 0.9, c.z + rr * Math.sin(an));
        pool.set(v, 0.5 * UNIT * (0.6 + hash(i, 35)), eNow * 0.6 * Math.sin(Math.PI * y), mc);
      }
    });
    const part = {
      update: t => {
        const e = eAt(t);
        cone.visible = spot.visible = e > 0.003; if (!cone.visible) return [0];
        const c = at(t);
        cone.position.set(c.x, c.y + Hh, c.z);
        coneMat.uniforms.uOpacity.value = (o.opacity ?? 0.5) * e;
        spot.position.set(c.x, (o.floorY ? o.floorY(t) : 0) + 0.12 * UNIT, c.z); spotMat.opacity = (o.spot ?? 0.45) * e;   // the pool lands under the object, not on its pixels
        return [+e.toFixed(3), +c.x.toFixed(4), +c.y.toFixed(4), +c.z.toFixed(4)];
      },
    };
    this.parts.push(part);
    return part;
  }
  /**
   * 闸门 gate: an upright frame of light with a membrane, standing at `at` (Vector3 | t => Vector3), facing along yaw (deg) — or
   * across a curve: o.curve + o.s (0..1) puts it at that point, facing along the curve. Use only where the paper has a check /
   * filter / selection step. o: { t0, t1 (sink), w, h (pt), color, verdict: [[t, 'pass' | 'block' | 'idle'], ...] }
   */
  gate(at, o) {
    const w = (o.w ?? 26) * UNIT, h = (o.h ?? 22) * UNIT, color = new THREE.Color(o.color || '#9fc2ff');
    const g = new THREE.Group(); this.scene.add(g);
    // a closed rounded frame of light (all four sides) on two slim glass posts sunk into the floor
    const fpts = rrPoints(w / 2, h / 2, Math.min(w, h) * 0.16, 96).map(q => new THREE.Vector3(q.x, -q.z + h / 2, 0));
    const frameMat = new THREE.MeshBasicMaterial({ color: hdr(color, 3.4), transparent: true, opacity: 0, depthWrite: false });
    const frame = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(fpts, true), 160, 0.75 * UNIT, 8, true), frameMat);
    const postMat = glassRimMaterial(hdr(color, 1.3), { core: 0.2, pow: 1.6 });
    const posts = [-1, 1].map(s => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.9 * UNIT, 1.3 * UNIT, h * 1.08, 16), postMat); m.position.set(s * (w / 2 + 1.2 * UNIT), h * 0.54, 0); return m; });
    const memMat = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: hdr(color, 1) }, uOpacity: { value: 0 }, uT: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 uColor; uniform float uOpacity; uniform float uT; varying vec2 vUv;
        void main(){ float scan = 0.55 + 0.45 * sin((vUv.y * 26.0 - uT * 3.0)); float edge = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
          float a = uOpacity * (0.22 + 0.28 * scan) * edge * (0.5 + 0.5 * vUv.y); gl_FragColor = vec4(uColor * a, a); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const mem = new THREE.Mesh(new THREE.PlaneGeometry(w, h), memMat); mem.position.y = h / 2;
    g.add(frame, ...posts, mem);
    const cs = { pass: new THREE.Color('#30d158'), block: new THREE.Color('#ff453a') }, cNow = new THREE.Color();
    const pos = t => (o.curve ? o.curve.getPointAt(o.s ?? 0.5) : typeof at === 'function' ? at(t) : at);
    const part = {
      g,
      update: t => {
        const k = p(t, o.t0, o.t0 + 0.6, ease.outQuart) * (o.t1 !== undefined ? 1 - p(t, o.t1, o.t1 + 0.45) : 1), L = this.L;
        g.visible = k > 0.003; if (!g.visible) return [0];
        g.position.copy(pos(t));
        if (o.curve) { const tg = o.curve.getTangentAt(clamp(o.s ?? 0.5, 0.001, 0.999)); g.rotation.set(0, Math.atan2(tg.x, tg.z), 0); }
        else g.rotation.set(0, (o.yaw ?? 0) * DEG, 0);
        g.scale.set(1, Math.max(0.001, k), 1);
        let vv = 'idle', vt = -1e9; for (const [tv, s] of o.verdict || []) if (t >= tv) { vv = s; vt = tv; }
        const fk = vv === 'idle' ? 0 : env(t, vt, vt + (o.hold ?? 1.0), 0.08, 0.35);
        cNow.copy(color).lerp(cs[vv] || color, fk);
        frameMat.color.copy(cNow).multiplyScalar(3.4); frameMat.opacity = Math.min(1, (0.8 + 0.6 * fk) * L); postMat.uniforms.uColor.value.copy(cNow).multiplyScalar(1.3); postMat.uniforms.uOpacity.value = 0.8 * L;
        memMat.uniforms.uColor.value.copy(cNow); memMat.uniforms.uOpacity.value = (0.6 + 1.4 * fk) * L; memMat.uniforms.uT.value = t;
        return [+k.toFixed(3), vv, +fk.toFixed(3), +t.toFixed(3)];
      },
    };
    this.parts.push(part);
    return part;
  }
}
