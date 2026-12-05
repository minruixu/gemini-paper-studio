// Liquid Glass UI kit for paper films (screen layer unless noted). Every animation is a pure function of t.
// Motion language: spring entrances with a little blur, liquid selectors that stretch while they move,
// glass that refracts the paper / ambient light behind it.
import { S, A, T, vis, el, on, p, env, ease, clamp, lerp, spring, keys, FRAME } from './core.js';
import { glass, glassPanel } from './glass.js';
import { SHUTTER } from './shutter.js';
import katex from './node_modules/katex/dist/katex.mjs';

export const APPLE = { blue: '#0a84ff', purple: '#bf5af2', teal: '#30d1dc', green: '#30d158', orange: '#ff9f0a', red: '#ff453a', yellow: '#ffd60a', pink: '#ff375f', indigo: '#5e5ce6' };

/** entrance/exit envelope with spring scale + blur: returns {o, s, b} */
export function enter(t, a, b, o = {}) {
  const u = env(t, a, b, o.fi ?? 0.35, o.fo ?? 0.3);
  const sp = spring(t - a, o.f ?? 2.2, o.z ?? 0.74);
  const out = b !== undefined && b !== null ? p(t, b - (o.fo ?? 0.3), b) : 0;
  return { o: u, s: lerp(o.s0 ?? 0.9, 1, clamp(sp)) - 0.04 * out, b: (1 - clamp(sp * 1.4)) * (o.blur ?? 10) + out * 6 };
}
const applyEnter = (node, e, extra = '') => {
  vis(node, e.o);
  if (e.o <= 0) return;
  S(node, 'transform', `${extra} scale(${e.s.toFixed(4)})`);
  S(node, 'filter', e.b > 0.2 ? `blur(${e.b.toFixed(1)}px)` : 'none');
};

/** glass card [x, y, w, h] visible in [a, b]; o.pages = [[t, html], ...] cross-fades content; returns {card, body} */
export function gcard(scr, [x, y, w, h], a, b, o = {}) {
  const card = glassPanel(scr, [x, y, w, h], { r: o.r ?? 34, tone: o.tone || 'dark', edge: o.edge ?? 16, bezel: o.bezel ?? 30, blur: o.blurBg ?? 14, sat: o.sat ?? 1.8 });
  card.style.transformOrigin = o.origin || '50% 50%';
  const body = el('div', 'gbody', card, { position: 'absolute', inset: '0', padding: o.pad ?? '30px 36px' });
  if (o.html) body.innerHTML = o.html;
  const pages = (o.pages || []).map(([t0, html]) => { const d = el('div', 'gpage', card, { position: 'absolute', inset: '0', padding: o.pad ?? '30px 36px' }); d.innerHTML = html; return [t0, d]; });
  on(t => {
    applyEnter(card, enter(t, a, b, o));
    if (!pages.length || t < a || t > b) return;
    pages.forEach(([t0, d], i) => {
      const t1 = pages[i + 1] ? pages[i + 1][0] : b + 1;
      const u = Math.min(p(t, t0, t0 + 0.35, ease.out), 1 - p(t, t1 - 0.12, t1 + 0.18));
      vis(d, u);
      if (u > 0) { S(d, 'transform', `translateY(${lerp(14, 0, p(t, t0, t0 + 0.45, ease.outQuart)).toFixed(1)}px)`); S(d, 'filter', u < 0.98 ? `blur(${((1 - u) * 6).toFixed(1)}px)` : 'none'); }
    });
  });
  return { card, body, pages: pages.map(q => q[1]) };
}

/** small glass pill with html at [x, y, w, h] in [a, b] */
export function gpill(scr, html, [x, y, w, h], a, b, o = {}) {
  const d = glassPanel(scr, [x, y, w, h], { r: o.r ?? h / 2, tone: o.tone || 'dark', edge: o.edge ?? 10, bezel: o.bezel ?? Math.min(18, h / 2.4), blur: 12 });
  const inner = el('div', 'gpill-in', d, { position: 'absolute', inset: '0', display: 'flex', alignItems: 'center', justifyContent: o.justify || 'center', gap: '10px', padding: '0 ' + (o.padX ?? 20) + 'px', font: o.font || '650 22px/1 GSans', color: o.color || (o.tone === 'light' ? '#111' : '#fff'), whiteSpace: 'nowrap' });
  inner.innerHTML = html;
  on(t => applyEnter(d, enter(t, a, b, { s0: 0.8, ...o })));
  return d;
}

/** segmented control with a liquid selector. items [{label, a, b}], box [x, y, w, h] */
export function segmented(scr, items, [x, y, w, h], a, b) {
  const bar = glassPanel(scr, [x, y, w, h], { r: h / 2, tone: 'dark', edge: 10, bezel: 18, blur: 16 });
  const n = items.length, sw = (w - 12) / n;
  const sel = glassPanel(bar, [6, 6, sw, h - 12], { r: (h - 12) / 2, tone: 'light', edge: 9, bezel: 14, mag: 0.9, blur: 3, sat: 1.4, bright: 1.05 });
  sel.style.zIndex = 3; sel.style.transformOrigin = '50% 50%';
  const labs = items.map((it, i) => el('div', 'seg-l', bar, { position: 'absolute', left: 6 + i * sw + 'px', top: '0', width: sw + 'px', height: h + 'px', display: 'flex', alignItems: 'center', justifyContent: 'center', font: '650 22px/1 GSans', letterSpacing: '0.01em', zIndex: 4 }));
  labs.forEach((l, i) => (l.textContent = items[i].label));
  let fitted = false;
  on(t => {
    vis(bar, env(t, a, b, 0.6, 0.4));
    if (!fitted && bar.style.display !== 'none') {     // 22 px labels; one common smaller size if the longest one would touch the selector
      fitted = true;
      const r = document.createRange(), wmax = Math.max(...labs.map(l => (r.selectNodeContents(l), r.getBoundingClientRect().width)));
      if (wmax > sw - 26) { const fs = Math.max(17, (22 * (sw - 26)) / wmax).toFixed(1); labs.forEach(l => (l.style.fontSize = fs + 'px')); FRAME.dirty = true; }
    }
    // selector position: eased move between section indices; stretch while moving
    let pos = 0, vel = 0;
    for (let i = 0; i < n; i++) {
      const it = items[i];
      if (t >= it.a - 0.45) { const u = p(t, it.a - 0.45, it.a + 0.25, ease.inOut); const prev = pos; pos = lerp(i === 0 ? 0 : pos, i, u); vel = Math.sin(Math.PI * u) * (i === 0 ? 0 : 1); }
    }
    S(sel, 'transform', `translateX(${(pos * sw).toFixed(1)}px) scale(${(1 + 0.22 * vel).toFixed(3)},${(1 - 0.1 * vel).toFixed(3)})`);
    labs.forEach((l, i) => S(l, 'color', Math.abs(pos - i) < 0.5 ? '#0b0b0f' : 'rgba(255,255,255,0.72)'));
  });
  return bar;
}

// "g_T", "c_f", "n_c", "x_{0}" in narration text -> a real subscript (letter + up to 3 subscript characters)
// underscore subscripts (2026-10-31: no longer cuts identifiers — SCHED_IDLE, pack_diff stay as written):
//   x_{…} braces (≤8 chars) · any letter + 1–3 chars to the end of the word (g_T, log_n) · a lone letter + 4–8 chars (L_eval, M_exec)
// 2026-11-01: bases may be accented Latin (Â_k) or carry combining marks (V̂_k)
const SUBRE = /([A-Za-z\u00C0-\u024F\u0370-\u03ff][\u0300-\u036f]*)_(?:\{([^{}]{1,8})\}|([A-Za-z0-9\u0370-\u03ff]{1,3})(?![A-Za-z0-9_\u0370-\u03ff])|(?<=(?:^|[^A-Za-z0-9_\u00C0-\u024F\u0370-\u03ff\u0300-\u036f])[A-Za-z\u00C0-\u024F\u0370-\u03ff][\u0300-\u036f]*_)([A-Za-z0-9\u0370-\u03ff]{4,8})(?![A-Za-z0-9_\u0370-\u03ff]))/g;
// caret superscripts (2026-11-01): R^P, f^rep, X_b^t, N^{log_n R} — applied before subscripts
const SUPRE = /(?<=[A-Za-z0-9\u00C0-\u024F\u0370-\u03ff\u0300-\u036f)\]])\^(?:\{([^{}]{1,10})\}|([A-Za-z0-9\u0370-\u03ff]{1,4})(?![A-Za-z0-9_\u0370-\u03ff]))/g;
const subOf = (b, c, d) => b ?? c ?? d;
// subtitle pieces never start with closing punctuation (2026-11-01: cake「、IR 原语…」, lone「）」/「。」pieces showed empty capsules)
const NOSTART = /^[、，。；：！？）」』》”’]/;
const SPUN = /[，。！？、；：“”‘’「」《》…—·\s,.!?;:]/g;   // same set as core.js PUN (align chars skip these)
const escH = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** plain text with underscore subscripts -> safe HTML with <sub> (subtitles, labels) */
export const subHtml = s => escH(s).replace(SUPRE, (m, x, y) => `<sup>${x ?? y}</sup>`).replace(SUBRE, (m, a, b, c, d) => `${a}<sub>${subOf(b, c, d)}</sub>`)
  .replace(/([A-Za-z])([\u0300-\u036f]+)/g, '<span style="font-family:GLatin">$1$2</span>');   // V̂: keep base + hat in one font

/** subtitles in a dark glass capsule; width follows the text (quantised so glass maps are reused) */
export function gsubs(scr, cues, o = {}) {
  const maxW = o.maxW || 1180, chunks = [], kz = (o.size || 34) / 34;
  const est0 = s => kz * [...s].reduce((w, c) => w + (/[\u3000-\u9fff\uff00-\uffef]/.test(c) ? 36 : /[A-Z]/.test(c) ? 23 : /\s/.test(c) ? 10 : 19), 0);
  const est = s => { let sc = ''; const b = s.replace(SUPRE, (m, x, y) => { sc += x ?? y; return ''; }).replace(SUBRE, (m, a, b, c, d) => { sc += subOf(b, c, d); return a; }); return est0(b) + 0.62 * est0(sc); };
  const core = s => s.replace(/[\s，；：。！？、]/g, '');   // 2026-11-01: parts / pieces of ≤2 characters (「二：」「化」) are merged, never flashed alone
  // 2026-11-01 line breaks are planned per sentence part: even widths + good seams, never inside a word when avoidable.
  // seam cost before token j: after 、：； 0 · CJK|Latin 0.1 · Latin space 0.3 · Latin|CJK 0.35 (0.6 when the CJK clings: 上 的 多 个 …) · inside CJK 0.5
  const isLat = t => /^[A-Za-z0-9\u00C0-\u024F]/.test(t), isCJK = t => /^[\u3000-\u9fff\uff00-\uffef]/.test(t), ATTACH = /^[上的中里内外后前时多个次倍种类等们了着过地得]/;
  const seam = (ts, j) => { const a = ts[j - 1], b = ts[j]; if (!a || !b || NOSTART.test(b) || /[（「『《“‘(\[]\s*$/.test(a)) return Infinity;
    if (/[、：；]\s*$/.test(a)) return 0; if (isCJK(a) && isLat(b)) return 0.1; if (isLat(a) && isCJK(b)) return ATTACH.test(b) ? 0.6 : 0.35;
    if (isLat(a) && isLat(b)) return 0.3; if (isCJK(a) && isCJK(b)) return 0.5; return 0.4; };
  const plan = (toks, total, kk) => {
    const n = toks.length, W = [0]; for (const t of toks) W.push(W[W.length - 1] + est(t));
    const dep = [0]; for (const t of toks) dep.push(Math.max(0, dep[dep.length - 1] + (t.match(/[（(「《“\[]/g) || []).length - (t.match(/[）)」》”\]]/g) || []).length));   // inside brackets: +0.8
    const tgt = total / kk, f = Array.from({ length: kk + 1 }, () => new Array(n + 1).fill(Infinity)), bk = Array.from({ length: kk + 1 }, () => new Array(n + 1).fill(-1));
    f[0][0] = 0;
    for (let c = 1; c <= kk; c++) for (let j = 1; j <= n; j++) for (let i = c - 1; i < j; i++) {
      if (f[c - 1][i] === Infinity) continue;
      const wd = W[j] - W[i]; if (wd > maxW * 1.06) continue;
      const v = f[c - 1][i] + 4 * ((wd - tgt) / tgt) ** 2 + (j < n ? seam(toks, j) + (dep[j] > 0 ? 0.8 : 0) : 0);
      if (v < f[c][j]) { f[c][j] = v; bk[c][j] = i; }
    }
    if (f[kk][n] === Infinity) return null;
    const cuts = []; for (let c = kk, j = n; c > 0; j = bk[c][j], c--) cuts.unshift(bk[c][j]);
    return cuts.map((a, x) => toks.slice(a, x + 1 < cuts.length ? cuts[x + 1] : n).join('').trim());
  };
  for (const L of cues.lines) {
    const disp = L.disp || L.text;
    const parts = disp.split(/(?<=[，；：。！？])/).map(s => s.trim()).filter(Boolean)
      .reduce((acc, s) => { if (acc.length && core(acc[acc.length - 1]).length <= 2) acc[acc.length - 1] += s; else acc.push(s); return acc; }, []);
    if (parts.length > 1 && core(parts[parts.length - 1]).length <= 2) parts[parts.length - 2] += parts.pop();
    const pieces = [];
    for (const s of parts) {
      // tokens: single CJK characters or whole ASCII words (never break inside an English word or a g_T symbol)
      const toks = s.match(/[A-Za-z0-9\u00C0-\u024F][A-Za-z0-9\u00C0-\u024F\u0300-\u036f_.\-–×%’'\/+^{}]*\s*|[^A-Za-z0-9\u00C0-\u024F]/g) || [s];
      const total = est(s);
      if (total <= maxW) { pieces.push(s); continue; }
      const k = Math.ceil(total / maxW), target = total / k;
      let mine = plan(toks, total, k) || plan(toks, total, k + 1);
      if (!mine) {
        mine = []; let cur = '', w = 0;
        for (const tk of toks) {
          const tw = est(tk);
          if (cur && w + tw > target * 1.08 && !NOSTART.test(tk)) { mine.push(cur.trim()); cur = ''; w = 0; }
          cur += tk; w += tw;
        }
        if (cur.trim()) mine.push(cur.trim());
      }
      if (mine.length > 1 && core(mine[mine.length - 1]).length <= 2) mine[mine.length - 2] += mine.pop();
      pieces.push(...mine);
    }
    // 2026-11-01: pieces are timed by the spoken words (align chars): each display clause is anchored at the time its first two
    // letters / CJK characters are said (searched forward in the spoken text), offsets in between interpolate. Display length
    // alone made mixed Chinese-English lines run 1.4–1.8 s ahead of the voice (dgm O01, R02). No chars / no anchor -> old split.
    let tAt = null;
    if (L.chars && L.chars.length > 3 && pieces.length > 1) {
      const nsp = x => x.replace(/\s/g, '').length;
      const Dc = disp.split(/(?<=[，；：。！？])/).map(x => x.trim()).filter(Boolean);
      const sc = []; L.chars.forEach((c, i) => { const ch = String(c.c).toLowerCase(); if (!/[-–]/.test(ch)) sc.push([ch, i]); });
      const sayN = sc.map(x => x[0]).join('');
      const pts = [[0, L.start]]; let off = 0, from = 0; const dTot = Dc.reduce((q, x) => q + nsp(x), 0) || 1;
      Dc.forEach((c, i) => {
        if (i > 0) {
          // key = the clause's first 4 (else 3, else 2) letters / CJK chars; repeated words -> the occurrence nearest the proportional spot
          const full = c.replace(SPUN, '').replace(/[-–]/g, '').toLowerCase(), expect = Math.round(sayN.length * off / dTot);
          let k = -1;
          for (const n of [4, 3, 2]) {
            const key = full.slice(0, n); if (key.length < n || !/[a-z\u3400-\u9fff]/.test(key)) continue;
            let bd = Infinity; for (let q = sayN.indexOf(key, from); q >= 0; q = sayN.indexOf(key, q + 1)) { const d = Math.abs(q - expect); if (d < bd) { bd = d; k = q; } }
            if (k >= 0) { if (n === 2 && bd > 0.25 * sayN.length) k = -1; break; }
          }
          if (k >= 0) { const t = L.chars[sc[k][1]].t0; if (t > pts[pts.length - 1][1] && t < L.end) { pts.push([off, t]); from = k + 1; } }
        }
        off += nsp(c);
      });
      pts.push([off, L.end]);
      if (pts.length > 2) tAt = x => { let j = 0; while (j < pts.length - 2 && x >= pts[j + 1][0]) j++; const [o0, t0] = pts[j], [o1, t1] = pts[j + 1]; return t0 + (t1 - t0) * Math.min(1, Math.max(0, (x - o0) / ((o1 - o0) || 1))); };
    }
    const total = pieces.reduce((s, q) => s + q.length, 0);
    let acc = 0, accN = 0;
    const starts = pieces.map(s => { const a = L.start + (L.end - L.start) * (acc / total); acc += s.length; return a; });
    if (tAt) pieces.forEach((s, i) => { if (i) starts[i] = tAt(accN); accN += s.replace(/\s/g, '').length; });
    // 2026-11-01: a piece on screen < 0.8 s (「方法二：」0.47 s) joins the next piece — or the last joins the previous — if the line still fits
    const endOf = i => (i === pieces.length - 1 ? L.end + 0.12 : starts[i + 1]);
    for (let i = 0; i < pieces.length && pieces.length > 1;) {
      if (endOf(i) - starts[i] >= 0.8) { i++; continue; }
      const j = i < pieces.length - 1 ? i + 1 : i - 1, lo = Math.min(i, j);
      const joined = pieces[lo] + (/[\u3000-\u9fff\uff00-\uffef]$/.test(pieces[lo]) || /^[\u3000-\u9fff\uff00-\uffef]/.test(pieces[lo + 1]) ? '' : ' ') + pieces[lo + 1];
      if (est(joined) > maxW * 1.06) { i++; continue; }
      pieces.splice(lo, 2, joined); starts.splice(lo + 1, 1);
      i = lo;
    }
    pieces.forEach((s, i) => chunks.push({ a: starts[i], b: endOf(i), s: s.replace(/[，；：。、]$/, '') }));
  }
  const H = Math.round(70 * Math.max(1, kz * 0.92)), Y = o.y ?? (o.size ? 1046 - H : 972), boxes = new Map();
  const get = w => {
    if (boxes.has(w)) return boxes.get(w);
    const d = glassPanel(scr, [960 - w / 2, Y, w, H], { r: H / 2, tone: 'dark', edge: 10, bezel: 20, blur: 18, sat: 1.6 });
    const tx = el('div', 'gsub', d, { position: 'absolute', inset: '0', display: 'flex', alignItems: 'center', justifyContent: 'center', font: `600 ${o.size || 34}px/1 GSans`, color: '#fff', letterSpacing: '0.01em', whiteSpace: 'nowrap' });
    vis(d, 0);
    const rec = { d, tx }; boxes.set(w, rec); return rec;
  };
  for (const c of chunks) { c.w = Math.min(1700, Math.ceil((est(c.s) + 64) / 80) * 80); c.rec = get(c.w); c.html = `<span>${subHtml(c.s)}</span>`; }   // one inline run: <sub> keeps its baseline in the flex box
  on(t => {
    const tf = SHUTTER.frame ?? t;          // motion blur: a sub-frame shows the frame's chunk (no ghosted subtitle)
    const c = chunks.find(q => tf >= q.a && tf < q.b);
    for (const r of boxes.values()) if (!c || r !== c.rec) vis(r.d, 0);
    if (!c) return;
    vis(c.rec.d, 1);
    if (c.rec.tx._s !== c.s) { c.rec.tx.innerHTML = c.html; c.rec.tx._s = c.s; FRAME.dirty = true; }
  });
  return chunks;
}

// ---------------------------------------------------------------- depth of field
// Every focus window is registered per board, so read() can ask the focus to follow the line being read
// (focusFollow). Follow requests are resolved once, at the first frame, when every module has registered its windows.
const FOCI = new Map();              // board -> [{ b, box, t0, t1, o, d, follow, want }]
let fociResolved = false;
const DOF_M = 400;
function focusMask(f, box) {
  const { b, o } = f, pad = o.pad ?? 6;
  const [x0, y0, x1, y1] = b.local([box[0] - pad, box[1] - pad, box[2] + pad, box[3] + pad]);
  const W = b.w, H = b.h, M = DOF_M, feather = o.feather ?? 26;
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${W + 2 * M}' height='${H + 2 * M}'><defs><filter id='f' x='-20%' y='-20%' width='140%' height='140%'><feGaussianBlur stdDeviation='${feather / 2}'/></filter></defs><path filter='url(#f)' fill='white' fill-rule='evenodd' d='M0 0H${W + 2 * M}V${H + 2 * M}H0Z M${x0 + M} ${y0 + M + 12}q0 -12 12 -12H${x1 + M - 12}q12 0 12 12V${y1 + M - 12}q0 12 -12 12H${x0 + M + 12}q-12 0 -12 -12Z'/></svg>`;
  const url = `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
  f.d.style.webkitMaskImage = url; f.d.style.maskImage = url;
  f.box = box;
}
function focusLayer(f) {
  const { b, o } = f, M = DOF_M;
  f.d = el('div', 'dof', b.ov, { position: 'absolute', left: -M + 'px', top: -M + 'px', width: b.w + 2 * M + 'px', height: b.h + 2 * M + 'px',
    WebkitMaskSize: '100% 100%', maskSize: '100% 100%', backdropFilter: `blur(${o.blur ?? 3.2}px) saturate(0.85) brightness(${o.dim ?? 0.8})`, background: o.tint || 'rgba(10, 14, 24, 0.12)' });
  (FOCI.get(b) || FOCI.set(b, []).get(b)).push(f);
  on(t => {
    if (!fociResolved) resolveFoci();
    if (!f.box || f.t1 <= f.t0) { vis(f.d, 0); return; }
    if (b.visible) vis(f.d, Math.min(p(t, f.t0, f.t0 + 0.5), 1 - p(t, f.t1 - 0.4, f.t1)));
  });
  return f;
}
/** follow requests: when a depth-of-field focus is up at R.t0 and does not cover R's lines, hand over to a focus on the
 *  union (the lines sit next to the current focus) or on R's lines alone (rack focus); no focus up -> the page stays sharp */
function resolveFoci() {
  fociResolved = true;
  for (const list of FOCI.values()) {
    for (const R of list.filter(f => f.follow).sort((x, y) => x.t0 - y.t0)) {
      const [, ry0, , ry1] = R.want, t0 = R.t0;
      const live = list.filter(F => F !== R && F.box && F.t1 > F.t0 && F.t0 <= t0 + 0.1 && F.t1 > t0 + 0.3);
      if (!live.length || live.some(F => F.box[1] <= ry0 + 2 && F.box[3] >= ry1 - 2)) { R.t1 = R.t0; continue; }
      const F = live.sort((x, y) => y.t0 - x.t0)[0];
      const gap = Math.max(F.box[1] - ry1, ry0 - F.box[3]);
      const box = gap <= 24 ? [Math.min(F.box[0], R.want[0]), Math.min(F.box[1], ry0), Math.max(F.box[2], R.want[2]), Math.max(F.box[3], ry1)] : R.want;
      const end = Math.max(F.t1, R.t1);
      F.t1 = Math.max(F.t0 + 0.5, t0 + 0.35);          // the old focus fades out while the new one fades in (rack focus)
      R.t0 = t0 - 0.25; R.t1 = end;
      focusMask(R, box);
    }
  }
}

/** depth-of-field focus on a paper board: everything outside box (pt) is blurred and dimmed, with a soft edge */
export function focus(b, box, t0, t1, o = {}) {
  const f = focusLayer({ b, t0, t1, o });
  focusMask(f, box);
  return f.d;
}
/**
 * Make the depth of field follow a line being read: if a focus() is up on board b at t0 and box (pt) is outside it,
 * the focus moves to cover box until max(t1, the old focus's end). Used by read() for its `focus: false` halves.
 */
export function focusFollow(b, box, t0, t1, o = {}) {
  return focusLayer({ b, want: box, t0, t1, o, follow: true }).d;
}

// ---------------------------------------------------------------- reading loupe
// Droplet lens: uniform magnification M in the middle, easing back to 1 at the rim, so the picture under the lens is
// continuous with the page around it (no doubled or missing letters at the lens edge, unlike a flat magnifier).
let lensDefs = null;
const LENS = new Map();
function lensFilter(w, h, M) {
  const key = [w, h, M].map(v => Math.round(v * 100)).join(',');
  if (LENS.has(key)) return LENS.get(key);
  if (!lensDefs) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', '0'); svg.setAttribute('height', '0'); svg.style.position = 'absolute';
    lensDefs = document.createElementNS('http://www.w3.org/2000/svg', 'defs'); svg.appendChild(lensDefs); document.body.appendChild(svg);
  }
  const W = Math.round(w), H = Math.round(h), hw = w / 2, hh = h / 2, k = 1 - 1 / M, r1 = 0.55;
  const vals = new Float32Array(W * H * 2);
  let maxD = 0.5;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const px = x + 0.5 - hw, py = y + 0.5 - hh;
    // full magnification across the middle 55 % of the width (the lines above / below are magnified and clipped like a
    // real loupe); towards the rounded ends it eases back to 1, so the reading line runs on continuously at both ends
    const u = clamp((Math.abs(px) / hw - r1) / (1 - r1)), wgt = 1 - u * u * (3 - 2 * u);
    const dx = -k * wgt * px, dy = -k * wgt * py;           // sample p * (1 - k w): magnified by 1 / (1 - k w)
    vals[(y * W + x) * 2] = dx; vals[(y * W + x) * 2 + 1] = dy;
    maxD = Math.max(maxD, Math.abs(dx), Math.abs(dy));
  }
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), img = g.createImageData(W, H), d = img.data;
  for (let i = 0; i < W * H; i++) {
    d[i * 4] = Math.round(127.5 + (vals[i * 2] / maxD) * 127.5);
    d[i * 4 + 1] = Math.round(127.5 + (vals[i * 2 + 1] / maxD) * 127.5);
    d[i * 4 + 2] = 128; d[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const id = 'lens' + LENS.size;
  const f = document.createElementNS('http://www.w3.org/2000/svg', 'filter');
  f.setAttribute('id', id); f.setAttribute('x', '0'); f.setAttribute('y', '0'); f.setAttribute('width', w); f.setAttribute('height', h);
  f.setAttribute('filterUnits', 'userSpaceOnUse'); f.setAttribute('color-interpolation-filters', 'sRGB');
  f.innerHTML = `<feImage href="${c.toDataURL('image/png')}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="m"/>
    <feDisplacementMap in="SourceGraphic" in2="m" scale="${(2 * maxD).toFixed(3)}" xChannelSelector="R" yChannelSelector="G"/>`;
  lensDefs.appendChild(f);
  LENS.set(key, id);
  return id;
}

/**
 * Reading loupe: a clear glass droplet that travels along text lines (pt boxes on board b) during [t0, t1],
 * magnifying the words under it. Size in screen px. Lines share the time by length.
 * o.zoom = magnification in the middle (default 1.4); the old o.mag (sample scale, 0.8 = 1.25x) still works.
 */
export function loupe(scr, b, lines, t0, t1, o = {}) {
  const w = o.w ?? 230, h = o.h ?? 62;
  const lens = glassPanel(scr, [0, 0, w, h], { r: h / 2, tone: 'clear', edge: 0, bezel: 2, blur: 0, sat: 1.15, bright: 1.03 });
  const M = o.zoom ?? (o.mag ? 1 / o.mag : 1.4);
  lens.style.backdropFilter = `url(#${lensFilter(w, h, M)}) saturate(1.12) brightness(1.03)`;
  lens.style.boxShadow = '0 10px 28px rgba(0,0,0,.26), 0 2px 6px rgba(0,0,0,.16), inset 0 1.2px .5px rgba(255,255,255,.95), inset 0 -1.5px 2px rgba(255,255,255,.35), inset 0 0 14px rgba(10,132,255,.10)';
  lens.style.transformOrigin = '50% 50%';
  const anchors = lines.map(r => b.anchor(r));
  const lens_ = lines.map(r => r[2] - r[0]), total = lens_.reduce((s, x) => s + x, 0);
  on(t => {
    const show = Math.min(p(t, t0 - 0.15, t0 + 0.1), 1 - p(t, t1, t1 + 0.25));
    if (show <= 0 || !b.visible) { vis(lens, 0); return; }
    let u = p(t, t0, t1, ease.linear) * total, i = 0;
    while (i < lines.length - 1 && u > lens_[i]) { u -= lens_[i]; i++; }
    const f = clamp(u / lens_[i]);
    const r = anchors[i].getBoundingClientRect();
    const cx = lerp(r.left, r.right, f), cy = (r.top + r.bottom) / 2;
    vis(lens, show);
    const s = lerp(0.6, 1, show);
    S(lens, 'transform', `translate(${(cx - w / 2).toFixed(1)}px,${(cy - h / 2).toFixed(1)}px) scale(${s.toFixed(3)})`);
  });
  return lens;
}

// ---------------------------------------------------------------- formulas
// KaTeX faces are requested up front so document.fonts.ready (stage.html) waits for them: formula() measures its
// typeset width at the first visible frame and shrinks it to fit the card.
let katexFonts = false;
function loadKatexFonts() {
  if (katexFonts || !document.fonts) return; katexFonts = true;
  for (const f of ['400 1em KaTeX_Main', '700 1em KaTeX_Main', 'italic 400 1em KaTeX_Main', 'italic 400 1em KaTeX_Math', 'italic 700 1em KaTeX_Math',
    '400 1em KaTeX_AMS', '400 1em KaTeX_Caligraphic', '400 1em KaTeX_Size1', '400 1em KaTeX_Size2', '400 1em KaTeX_Size3', '400 1em KaTeX_Size4'])
    document.fonts.load(f).catch(() => {});
}

/**
 * KaTeX formula in a glass card. tex may wrap parts in \htmlClass{t1}{...}; steps = [[t, 't1'], ...] reveal terms,
 * glow = [[t0, t1, 't2', color]] highlights a term, notes = [[t, 't1', '中文说明']] caption under a term.
 * The formula is scaled down to fit the card (o.margin px left/right, default 36; o.fit = false keeps o.size).
 */
export function formula(scr, box, tex, a, b, o = {}) {
  loadKatexFonts();
  const { card, body } = gcard(scr, box, a, b, { pad: '0', ...o.card });
  const size = o.size ?? 52;
  const k = el('div', 'kx', body, { position: 'absolute', left: '0', right: '0', top: o.top ?? '50%', transform: 'translateY(-50%)', textAlign: 'center', fontSize: size + 'px' });
  const inner = el('span', 'kx-in', k, { display: 'inline-block', whiteSpace: 'nowrap' });
  inner.innerHTML = katex.renderToString(tex, { trust: true, output: 'html', strict: false, displayMode: false });
  const terms = {};
  k.querySelectorAll('.enclosing').forEach(e => { for (const c of e.classList) if (/^t\d+$/.test(c)) terms[c] = e; });
  const steps = o.steps || [];
  const notes = (o.notes || []).map(([t0, id, txt, col]) => { const d = el('div', 'fnote', body, { position: 'absolute', font: '600 22px/1.25 GSans', color: col || 'rgba(255,255,255,.78)', whiteSpace: 'nowrap', transform: 'translateX(-50%)' }); d.textContent = txt; return { t0, id, d }; });
  let placed = false, fitted = o.fit === false;
  on(t => {
    if (t < a || t > b) return;
    if (!fitted && card.style.display !== 'none' && inner.offsetWidth > 0) {
      // fit the typeset formula inside the card (width, and height when it carries notes)
      const mw = o.margin ?? 36, availW = box[2] - 2 * mw, availH = box[3] - (notes.length ? 64 : 24);
      const s = Math.min(1, availW / inner.offsetWidth, availH / inner.offsetHeight);
      if (s < 0.995) { k.style.fontSize = (size * Math.max(0.55, s)).toFixed(2) + 'px'; FRAME.dirty = true; }
      fitted = true;
    }
    for (const [id, e] of Object.entries(terms)) {
      const st = steps.find(q => q[1] === id);
      if (!st) continue;
      const u = p(t, st[0] - 0.05, st[0] + 0.4, ease.outQuart);
      S(e, 'opacity', u.toFixed(3)); S(e, 'filter', u < 0.98 ? `blur(${((1 - u) * 8).toFixed(1)}px)` : 'none');
      S(e, 'transform', `translateY(${lerp(12, 0, u).toFixed(1)}px)`);
    }
    for (const [g0, g1, id, col] of o.glow || []) {
      const e = terms[id]; if (!e) continue;
      const u = Math.min(p(t, g0, g0 + 0.3), 1 - p(t, g1 - 0.3, g1));
      S(e, 'textShadow', u > 0.01 ? `0 0 ${(18 * u).toFixed(1)}px ${col}, 0 0 ${(4 * u).toFixed(1)}px ${col}` : 'none');
      S(e, 'color', u > 0.5 ? col : '');
    }
    if (!placed && fitted) {
      const cr = card.getBoundingClientRect(), s = cr.width / box[2], row = [];
      for (const n of notes) {
        const e = terms[n.id]; if (!e) continue;
        const r = e.getBoundingClientRect();
        const dsp = n.d.style.display; n.d.style.display = ''; const nw = n.d.offsetWidth; n.d.style.display = dsp;
        row.push({ n, w: nw, cx: ((r.left + r.right) / 2 - cr.left) / s, top: Math.min((r.bottom - cr.top) / s + 10, box[3] - 34) });
      }
      // notes under neighbouring terms: keep ≥ 16 px apart and inside the card (left -> right, then pull back from the right edge)
      const same = row.slice().sort((x, y) => x.cx - y.cx);
      for (let i = 0; i < same.length; i++) {
        const q = same[i], prev = same[i - 1];
        q.cx = Math.max(q.cx, 20 + q.w / 2, prev && Math.abs(prev.top - q.top) < 20 ? prev.cx + prev.w / 2 + 16 + q.w / 2 : -1e9);
      }
      for (let i = same.length - 1; i >= 0; i--) {
        const q = same[i], next = same[i + 1];
        q.cx = Math.min(q.cx, box[2] - 20 - q.w / 2, next && Math.abs(next.top - q.top) < 20 ? next.cx - next.w / 2 - 16 - q.w / 2 : 1e9);
      }
      for (const q of row) { q.n.d.style.left = q.cx.toFixed(1) + 'px'; q.n.d.style.top = q.top.toFixed(1) + 'px'; }
      placed = cr.width > 10;
    }
    for (const n of notes) { const u = p(t, n.t0, n.t0 + 0.35); vis(n.d, u); if (u > 0) S(n.d, 'transform', `translateX(-50%) translateY(${lerp(8, 0, u).toFixed(1)}px)`); }
  });
  for (const e of Object.values(terms)) { e.style.display = 'inline-block'; e.style.opacity = '0'; e.style.transition = 'none'; }
  return { card, terms };
}

// ---------------------------------------------------------------- section title
/** soft dark scrim over the whole frame during [a, b] (screen layer; put it before the element it should sit under) */
export function scrim(scr, a, b, o = {}) {
  const d = el('div', 'scrim', scr, { position: 'absolute', inset: '0', pointerEvents: 'none',
    background: o.bg || 'radial-gradient(ellipse 64% 58% at 50% 47%, rgba(4,6,12,.66), rgba(4,6,12,.42) 62%, rgba(4,6,12,.30))' });
  on(t => vis(d, env(t, a, b, o.fi ?? 0.3, o.fo ?? 0.35) * (o.k ?? 1)));
  return d;
}

/** big section title (English) with Chinese line, centred, quick in/out. A soft scrim darkens the scene behind it so the
 *  glass reads dark even over a white page (o.scrim = false: old look; o.scrim = 0..1: strength).
 *  o.style = 'hairline' (+ o.num '§2.3') swaps in chapterCard() with the same call. */
export function titleCard(scr, en, zh, a, dur = 1.3, o = {}) {
  if (o.style === 'hairline') return chapterCard(scr, { ...o, en, zh, a, dur: Math.max(1.8, o.dur ?? dur + 0.6) }).root;   // v3 look, same call
  const w = o.w ?? 760, h = o.h ?? 200;
  if (o.scrim !== false) scrim(scr, a - 0.12, a + dur + 0.08, { k: typeof o.scrim === 'number' ? o.scrim : 1 });
  const { card } = gcard(scr, [960 - w / 2, 540 - h / 2 - 20, w, h], a, a + dur, { r: 44, html: `<div style="text-align:center;padding-top:34px"><div class="h-xl" style="text-shadow:0 2px 18px rgba(0,0,0,.35)">${en}</div><div class="t-m" style="margin-top:10px;color:rgba(255,255,255,.86)">${zh}</div></div>`, pad: '0', s0: 0.86, blur: 14, blurBg: 22 });
  if (o.scrim !== false) card.style.background = 'linear-gradient(180deg, rgba(26,28,38,.52), rgba(10,11,17,.64))';
  return card;
}

/**
 * Chapter card (v3): a hairline draws with a running light, the section number rises out of it, the English title drops
 * out of it (letter-spacing settles), the Chinese line fades in; on exit everything folds back into the line and the line
 * retracts to the right. A soft scrim keeps it legible over a white page; a faint outline numeral can sit behind.
 * Place it on a camera move. o: { num: '§2.3', en: 'Loops & orchestrator', zh: '两个循环', a, dur = 2.1, y = 548 (line),
 * w = 940 (line length), color = APPLE.blue (glow), ghost = true, scrim = 1 }. Returns { root, line, num, title, zh }.
 */
export function chapterCard(scr, o = {}) {
  const a = o.a ?? 0, D = Math.max(1.6, o.dur ?? 2.1), y = o.y ?? 548, w = o.w ?? 940, x0 = 960 - w / 2;
  const col = o.color || APPLE.blue, NS = o.numSize ?? 132, TS = o.size ?? 74, TH = Math.round(TS * 1.3);
  const land = u => 1 - (1 - clamp(u)) ** 4, fold = u => ease.inOut(clamp(u));
  if (o.scrim !== 0 && o.scrim !== false) scrim(scr, a - 0.05, a + D + 0.05, { k: typeof o.scrim === 'number' ? o.scrim : 1, fi: 0.4, fo: 0.45 });
  const root = el('div', 'chapcard', scr, { position: 'absolute', inset: '0', pointerEvents: 'none' });
  const digits = String(o.num ?? '').replace(/[^0-9.]/g, '');
  const ghost = o.ghost !== false && digits ? el('div', '', root, { position: 'absolute', right: 960 - w / 2 - 40 + 'px', top: y - 420 + 'px',
    font: `200 560px/1 GNum`, letterSpacing: '-0.04em', color: 'transparent', WebkitTextStroke: '1.6px rgba(255,255,255,.11)', whiteSpace: 'nowrap' }) : null;
  if (ghost) ghost.textContent = digits;
  const nMask = el('div', '', root, { position: 'absolute', left: x0 - 10 + 'px', top: y - NS - 8 + 'px', width: w + 20 + 'px', height: NS + 6 + 'px', overflow: 'hidden' });
  const num = el('div', '', nMask, { position: 'absolute', left: '10px', bottom: -Math.round(NS * 0.12) + 'px', font: `250 ${NS}px/1 GNum`, letterSpacing: '-0.02em',
    whiteSpace: 'nowrap', color: 'transparent', WebkitBackgroundClip: 'text', backgroundClip: 'text',
    backgroundImage: `linear-gradient(180deg, #ffffff 10%, #dfe8ff 48%, ${col} 130%)` });
  num.textContent = o.num ?? '';
  const line = el('div', '', root, { position: 'absolute', left: x0 + 'px', top: y + 'px', width: w + 'px', height: '2px', borderRadius: '1px',
    background: 'linear-gradient(90deg, rgba(255,255,255,.95), rgba(255,255,255,.85) 70%, rgba(255,255,255,.15))', boxShadow: `0 0 14px ${col}88, 0 0 3px rgba(255,255,255,.6)` });
  const spark = el('div', '', root, { position: 'absolute', left: '0', top: y - 10 + 'px', width: '120px', height: '22px', borderRadius: '50%',
    background: `radial-gradient(closest-side, rgba(255,255,255,.95), ${col}66 45%, ${col}00)` });
  const tMask = el('div', '', root, { position: 'absolute', left: x0 - 10 + 'px', top: y + 8 + 'px', width: w + 40 + 'px', height: TH + 6 + 'px', overflow: 'hidden' });
  const title = el('div', '', tMask, { position: 'absolute', left: '10px', top: '0', font: `720 ${TS}px/${TH}px GSans`, color: '#fff', whiteSpace: 'nowrap',
    letterSpacing: '0.02em', textShadow: '0 4px 30px rgba(0,0,0,.45)' });
  title.innerHTML = o.en ?? '';
  const zh = o.zh ? el('div', '', root, { position: 'absolute', left: x0 + 'px', top: y + TH + 22 + 'px', font: '500 30px/1.2 GSans', color: 'rgba(255,255,255,.84)',
    letterSpacing: '0.06em', whiteSpace: 'nowrap' }) : null;
  if (zh) zh.innerHTML = o.zh;
  on(t => {
    const u = t - a;
    if (u < 0 || u > D + 0.02) { vis(root, 0); return; }
    vis(root, 1);
    const kin = land(u / 0.5), out = clamp((u - (D - 0.34)) / 0.34);
    S(line, 'transformOrigin', out > 0 ? '100% 50%' : '0% 50%');
    S(line, 'transform', `scaleX(${(out > 0 ? 1 - fold(out) : kin).toFixed(4)})`);
    vis(spark, Math.sin(Math.PI * clamp(u / 0.55)) * 0.95);
    S(spark, 'transform', `translateX(${(x0 + w * kin - 60).toFixed(1)}px)`);
    const back = fold((u - (D - 0.62)) / 0.42);
    S(num, 'transform', `translateY(${((1 - land((u - 0.16) / 0.7) + back) * NS * 1.02).toFixed(1)}px)`);
    S(title, 'transform', `translateY(${(-(1 - land((u - 0.26) / 0.66) + back) * TH * 1.05).toFixed(1)}px)`);
    S(title, 'letterSpacing', `${lerp(0.22, 0.02, land((u - 0.26) / 1.1)).toFixed(3)}em`);
    if (zh) { vis(zh, clamp((u - 0.55) / 0.35) * (1 - clamp((u - (D - 0.6)) / 0.3))); S(zh, 'transform', `translateY(${(10 * (1 - land((u - 0.55) / 0.45))).toFixed(1)}px)`); }
    if (ghost) { vis(ghost, env(u, 0.1, D, 0.6, 0.5)); S(ghost, 'transform', `translateX(${lerp(24, -24, u / D).toFixed(1)}px)`); }
  });
  return { root, line, num, title, zh };
}
