// Gemini Paper Studio — Deterministic Google Keynote / DeepMind Motion-Design Engine

export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, u) => a + (b - a) * u;
export const p = (t, a, b) => (b <= a ? (t >= a ? 1 : 0) : clamp((t - a) / (b - a), 0, 1));
export const smoothstep = (u) => {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
};
export const easeOutCubic = (u) => 1 - Math.pow(1 - clamp(u), 3);
export const easeInOutCubic = (u) => {
  const x = clamp(u);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
export const easeOutExpo = (u) => {
  const x = clamp(u);
  return x === 1 ? 1 : 1 - Math.pow(2, -10 * x);
};
export const easeOutBack = (u, s = 1.45) => {
  const x = clamp(u) - 1;
  return 1 + (s + 1) * x * x * x + s * x * x;
};
export const spring = (u, zeta = 0.72, omega = 10) => {
  const x = clamp(u);
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const decay = Math.exp(-zeta * omega * x);
  const wd = omega * Math.sqrt(Math.max(0.01, 1 - zeta * zeta));
  const raw = 1 - decay * (Math.cos(wd * x) + (zeta / Math.sqrt(Math.max(0.01, 1 - zeta * zeta))) * Math.sin(wd * x));
  const end = 1 - Math.exp(-zeta * omega) * (Math.cos(wd) + (zeta / Math.sqrt(Math.max(0.01, 1 - zeta * zeta))) * Math.sin(wd));
  return raw / (end || 1);
};
export const env = (t, a, b, fin = 0.45, fout = 0.45) => {
  if (t <= a || t >= b) return 0;
  const inP = fin > 0 ? easeOutCubic(p(t, a, a + fin)) : 1;
  const outP = fout > 0 ? 1 - easeOutCubic(p(t, b - fout, b)) : 1;
  return clamp(Math.min(inP, outP), 0, 1);
};

// Crisp Google AI Suite inline SVG icon dictionary
export const GOOGLE_ICONS = {
  gemini: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 2C13.3 7.7 16.3 10.7 22 12C16.3 13.3 13.3 16.3 12 22C10.7 16.3 7.7 13.3 2 12C7.7 10.7 10.7 7.7 12 2Z" fill="url(#kf-gem-g)"/><defs><linearGradient id="kf-gem-g" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop stop-color="#4285F4"/><stop offset="0.52" stop-color="#9B72CB"/><stop offset="1" stop-color="#D96570"/></linearGradient></defs></svg>`,
  sparkle: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3C13 8 16 11 21 12C16 13 13 16 12 21C11 16 8 13 3 12C8 11 11 8 12 3Z" fill="currentColor"/></svg>`,
  antigravity: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9.5" stroke="#4285F4" stroke-width="1.8"/><path d="M7.5 16.2L12 6l4.5 10.2M9.2 13h5.6" stroke="#4285F4" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  deepmind: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 2.8l7.5 3.1v5.8c0 4.6-3.2 8.1-7.5 9.5-4.3-1.4-7.5-4.9-7.5-9.5V5.9L12 2.8Z" stroke="#34A853" stroke-width="1.8" fill="#34A853" fill-opacity="0.14"/><path d="M8.8 12.2l2.3 2.3 4.4-4.7" stroke="#34A853" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  vertex: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><polygon points="12,2.5 20.2,7.2 20.2,16.8 12,21.5 3.8,16.8 3.8,7.2" stroke="#4285F4" stroke-width="1.8" fill="#4285F4" fill-opacity="0.14"/><circle cx="12" cy="12" r="3" fill="#4285F4"/></svg>`,
  tts: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 12v0M8 8v8M12 4.5v15M16 7.5v9M20 10.5v3" stroke="#FBBC04" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  lyria: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="7.5" cy="17.5" r="2.5" fill="#34A853"/><circle cx="17" cy="15.5" r="2.5" fill="#34A853"/><path d="M10 17.5V6.5l9.5-2v11" stroke="#34A853" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  flow: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 2.8l8 4.6v9.2l-8 4.6-8-4.6V7.4l8-4.6Z" stroke="#9B72CB" stroke-width="1.8" fill="#9B72CB" fill-opacity="0.14"/><path d="M10 9l5.5 3-5.5 3V9Z" fill="#9B72CB"/></svg>`,
  ultra: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3" y="4.5" width="18" height="15" rx="4" stroke="#D96570" stroke-width="1.8" fill="#D96570" fill-opacity="0.14"/><path d="M8.2 9.2v3.2a3.8 3.8 0 0 0 7.6 0V9.2" stroke="#D96570" stroke-width="2" stroke-linecap="round"/></svg>`,
  check: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9.5" fill="#34A853" fill-opacity="0.18" stroke="#34A853" stroke-width="1.8"/><path d="M8.2 12.2l2.6 2.6 5.2-5.4" stroke="#34A853" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  webgl: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3l8.2 4.7v8.6L12 21l-8.2-4.7V7.7L12 3Z" stroke="#8AB4F8" stroke-width="1.8"/><path d="M12 12l8.2-4.3M12 12v9M12 12L3.8 7.7" stroke="#8AB4F8" stroke-width="1.5"/></svg>`,
  paper: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 3h8l5 5v13H6V3Z" stroke="#8AB4F8" stroke-width="1.8" fill="#4285F4" fill-opacity="0.12"/><path d="M14 3v5h5M9 12h6M9 16h4" stroke="#8AB4F8" stroke-width="1.6" stroke-linecap="round"/></svg>`,
  play: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><polygon points="8,5 19,12 8,19" fill="currentColor"/></svg>`,
  clock: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.8"/><path d="M12 7v5l3.5 2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  shield: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3l7 3v5.5c0 4.4-3 7.8-7 9.3-4-1.5-7-4.9-7-9.3V6l7-3Z" stroke="#4285F4" stroke-width="1.8" fill="#4285F4" fill-opacity="0.14"/></svg>`,
};

export function el(tag, className = '', html = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (html) node.innerHTML = html;
  return node;
}

export function badge(iconKey, label, tone = 'dark') {
  const span = document.createElement('span');
  span.className = `kf-badge tone-${tone}`;
  const svg = GOOGLE_ICONS[iconKey] || '';
  span.innerHTML = `${svg}<span>${label}</span>`;
  return span;
}

// Cue Loader (reads /lf/<voDir>/timeline.json and align.json)
export async function loadCues(voDir = 'vo') {
  const tryJson = async (url) => {
    try {
      const r = await fetch(url);
      return r.ok ? await r.json() : null;
    } catch {
      return null;
    }
  };

  let tl = await tryJson(`/lf/${voDir}/timeline.json`);
  let al = await tryJson(`/lf/${voDir}/align.json`);
  if (!tl && voDir !== 'vo-est') {
    tl = await tryJson('/lf/vo-est/timeline.json');
    al = await tryJson('/lf/vo-est/align.json');
  }
  const lines = Array.isArray(tl?.lines) ? tl.lines : [];
  const byId = new Map();
  for (const l of lines) byId.set(l.id, l);

  const alignById = new Map();
  const alignLines = Array.isArray(al?.lines) ? al.lines : Array.isArray(al) ? al : [];
  for (const a of alignLines) {
    if (a && a.id) alignById.set(a.id, a);
  }

  const duration = Number(tl?.duration || (lines.length ? lines[lines.length - 1].end : 180));

  const st = (id) => {
    const l = byId.get(id);
    return l ? Number(l.start || 0) : 0;
  };

  const en = (id) => {
    const l = byId.get(id);
    return l ? Number(l.end || 0) : 0;
  };

  const dur = (id) => Math.max(0.05, en(id) - st(id));

  const at = (id, phrase, fallbackFrac = 0.35) => {
    const l = byId.get(id);
    if (!l) return 0;
    const s0 = Number(l.start || 0);
    const e0 = Number(l.end || s0 + 2);
    if (!phrase) return s0;

    const needle = String(phrase).toLowerCase().trim();
    const alObj = alignById.get(id);

    // Check word-level alignment
    if (alObj && Array.isArray(alObj.words) && alObj.words.length) {
      const words = alObj.words;
      const joined = words.map((w) => String(w.word || w.w || w.text || '').toLowerCase()).join(' ');
      const idx = joined.indexOf(needle);
      if (idx >= 0) {
        let acc = 0;
        for (const w of words) {
          const wt = String(w.word || w.w || w.text || '').toLowerCase();
          if (acc + wt.length >= idx) {
            return Number(w.start ?? w.t0 ?? w.t ?? s0);
          }
          acc += wt.length + 1;
        }
      }
      for (const w of words) {
        const wt = String(w.word || w.w || w.text || '').toLowerCase();
        if (wt.includes(needle) || needle.includes(wt) && wt.length >= 3) {
          return Number(w.start ?? w.t0 ?? w.t ?? s0);
        }
      }
    }

    // Check char-level alignment (chars: [[ch, t], ...] or [{c, t}])
    if (alObj && Array.isArray(alObj.chars) && alObj.chars.length) {
      const str = alObj.chars.map((c) => (Array.isArray(c) ? c[0] : c.c || c.char || '')).join('').toLowerCase();
      const idx = str.indexOf(needle);
      if (idx >= 0) {
        const entry = alObj.chars[idx];
        const ts = Array.isArray(entry) ? entry[1] : (entry.t ?? entry.start);
        if (typeof ts === 'number') return ts;
      }
    }

    // Proportional text fallback
    const full = String(l.disp || l.text || '').toLowerCase();
    const pos = full.indexOf(needle);
    if (pos >= 0 && full.length > 0) {
      return s0 + (e0 - s0) * (pos / full.length);
    }
    return s0 + (e0 - s0) * fallbackFrac;
  };

  const isSpeaking = (t) => lines.some((l) => t >= Number(l.start || 0) && t <= Number(l.end || 0));

  return { lines, byId, alignById, duration, st, en, dur, at, isSpeaking };
}

// Deterministic 30fps JPEG Sequence Player
export function createClipPlayerClass(registerImg) {
  return class ClipPlayer {
    constructor(name, opts = {}) {
      this.name = name;
      this.frames = Number(opts.frames || 180);
      this.fps = Number(opts.fps || 30);
      this.loop = opts.loop !== false;
      this.el = document.createElement('div');
      this.el.className = opts.className || 'kf-clip-wrap';
      this.el.style.cssText = 'position:relative;width:100%;height:100%;overflow:hidden;background:#080B12;';
      this.img = document.createElement('img');
      this.img.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block;';
      this.img.decoding = 'sync';
      this.el.appendChild(this.img);
      this.lastIdx = -1;
      registerImg(this.img);
      this.seek(0, 0);
    }

    seek(t, t0 = 0) {
      const local = Math.max(0, t - t0);
      let idx = Math.floor(local * this.fps) + 1;
      if (this.loop) {
        idx = ((idx - 1) % this.frames) + 1;
      } else {
        idx = clamp(idx, 1, this.frames);
      }
      if (idx !== this.lastIdx) {
        this.lastIdx = idx;
        this.img.src = `/lf/clips/${this.name}/${String(idx).padStart(4, '0')}.jpg`;
      }
    }

    setOpacity(v) {
      this.el.style.opacity = String(clamp(v, 0, 1));
    }
  };
}

// 3D Liquid Glass Browser / Display Showcase Frame
export class DeviceFrame {
  constructor(opts = {}) {
    const theme = opts.theme || 'dark';
    const width = opts.width || 1480;
    const height = opts.height || 860;
    const url = opts.url || 'geminipaper.studio';

    this.wrap = el('div', 'kf-device-stage');
    this.frame = el('div', `kf-device-frame theme-${theme}`);
    this.frame.style.width = `${width}px`;
    this.frame.style.height = `${height}px`;

    const chrome = el(
      'div',
      'kf-device-chrome',
      `
        <div class="kf-traffic-lights">
          <span class="kf-dot r"></span>
          <span class="kf-dot y"></span>
          <span class="kf-dot g"></span>
        </div>
        <div class="kf-url-pill">${url}</div>
        <div style="width:52px;"></div>
      `
    );

    this.screen = el('div', 'kf-device-screen');
    this.frame.appendChild(chrome);
    this.frame.appendChild(this.screen);
    this.wrap.appendChild(this.frame);
  }

  setImage(src, alt = '') {
    this.screen.innerHTML = '';
    const img = document.createElement('img');
    img.src = src;
    img.alt = alt;
    this.screen.appendChild(img);
    return img;
  }

  setTransform({ x = 0, y = 0, scale = 1, rx = 0, ry = 0, rz = 0, opacity = 1 } = {}) {
    this.frame.style.opacity = String(clamp(opacity, 0, 1));
    this.frame.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(4)}) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg)`;
  }
}

// V2 Keynote Primitives: LoupeZoom, PrismWipe, SpectrumWave, BentoWall6

export class LoupeZoom {
  constructor(opts = {}) {
    this.width = Number(opts.width || 640);
    this.height = Number(opts.height || 380);
    this.focusX = Number(opts.focusX ?? 0.5);
    this.focusY = Number(opts.focusY ?? 0.5);
    this.zoom = Number(opts.zoom || 2.1);
    this.accent = opts.accent || '#4285F4';

    this.el = el('div', 'kf-loupe');
    this.el.style.width = `${this.width}px`;
    this.el.style.height = `${this.height}px`;
    if (opts.accent) {
      this.el.style.borderColor = opts.accent;
    }

    this.img = document.createElement('img');
    this.img.className = 'kf-loupe-img';
    if (opts.src) this.img.src = opts.src;
    this.el.appendChild(this.img);

    this.ring = el('div', 'kf-loupe-ring');
    this.el.appendChild(this.ring);

    if (opts.label) {
      this.labelEl = el('div', 'kf-loupe-label', opts.label);
      this.el.appendChild(this.labelEl);
    }

    this.setFocus(this.focusX, this.focusY, this.zoom);
  }

  setFocus(fx = this.focusX, fy = this.focusY, zoom = this.zoom) {
    this.focusX = fx;
    this.focusY = fy;
    this.zoom = zoom;
    const tx = this.width * 0.5 - fx * 1920 * zoom;
    const ty = this.height * 0.5 - fy * 1080 * zoom;
    this.img.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${zoom.toFixed(4)})`;
  }

  setTransform({ x = 0, y = 0, scale = 1, rx = 0, ry = 0, opacity = 1 } = {}) {
    this.el.style.opacity = String(clamp(opacity, 0, 1));
    this.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(4)}) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
  }
}

export class PrismWipe {
  constructor(opts = {}) {
    this.topEl = opts.topEl || null;
    this.skewPct = Number(opts.skewPct ?? 14);
    this.beam = el('div', 'kf-prism-beam');
    this.beam.style.transform = 'translate3d(-120px, 0, 0) rotate(12deg)';
  }

  update(u) {
    const x = clamp(u, 0, 1);
    const pos = lerp(-this.skewPct - 4, 100 + this.skewPct + 4, x);
    const topX = clamp(pos + this.skewPct * 0.5, 0, 100);
    const botX = clamp(pos - this.skewPct * 0.5, 0, 100);
    if (this.topEl) {
      this.topEl.style.clipPath = `polygon(0% 0%, ${topX.toFixed(2)}% 0%, ${botX.toFixed(2)}% 100%, 0% 100%)`;
    }
    const beamX = (pos / 100) * 1920;
    const vis = x > 0.01 && x < 0.99 ? Math.sin(x * Math.PI) : 0;
    this.beam.style.opacity = String(clamp(vis * 1.15, 0, 1));
    this.beam.style.transform = `translate3d(${beamX.toFixed(1)}px, 0, 0) rotate(11deg)`;
  }
}

export class SpectrumWave {
  constructor(opts = {}) {
    this.barCount = Number(opts.bars || 36);
    this.maxHeight = Number(opts.height || 110);
    this.palette = opts.palette || ['#4285F4', '#6C8AF6', '#9B72CB', '#D96570', '#34A853'];

    this.el = el('div', 'kf-spectrum');
    if (opts.width) this.el.style.width = `${opts.width}px`;
    this.el.style.height = `${this.maxHeight + 28}px`;

    this.bars = [];
    for (let i = 0; i < this.barCount; i++) {
      const b = el('div', 'kf-spec-bar');
      const color = this.palette[Math.floor((i / this.barCount) * this.palette.length) % this.palette.length];
      b.style.background = color;
      b.style.boxShadow = `0 0 12px ${color}66`;
      this.el.appendChild(b);
      this.bars.push(b);
    }
  }

  update(t, speaking = true) {
    const amp = speaking ? 1.0 : 0.22;
    const mid = (this.barCount - 1) * 0.5;
    for (let i = 0; i < this.barCount; i++) {
      const dist = 1 - Math.abs(i - mid) / (mid + 1);
      const wave =
        0.48 +
        0.3 * Math.sin(t * 9.5 + i * 0.62) +
        0.22 * Math.cos(t * 14.3 - i * 0.91);
      const h = Math.max(10, Math.round((12 + wave * (this.maxHeight - 16) * (0.45 + 0.55 * dist)) * amp));
      const b = this.bars[i];
      b.style.height = `${h}px`;
      b.style.opacity = String(speaking ? 0.95 : 0.55);
    }
  }
}

export function createBentoWall6Class(ClipPlayer) {
  return class BentoWall6 {
    constructor(tileConfigs = []) {
      this.wrap = el('div', 'kf-bento6-stage');
      this.grid = el('div', 'kf-bento6-grid');
      this.wrap.appendChild(this.grid);

      this.tiles = tileConfigs.slice(0, 6).map((cfg) => {
        const tileEl = el('div', 'kf-bento6-tile');
        const player = new ClipPlayer(cfg.name, {
          frames: cfg.frames || 240,
          fps: cfg.fps || 30,
          loop: true,
        });
        tileEl.appendChild(player.el);

        const accent = cfg.accent || '#4285F4';
        const tag = el(
          'div',
          'kf-bento6-tile-tag',
          `<span class="kf-bento6-dot" style="background:${accent};"></span><span>${cfg.label || cfg.name}</span>`
        );
        tileEl.appendChild(tag);
        this.grid.appendChild(tileEl);
        return { el: tileEl, player, tag, accent, cfg };
      });
    }

    seekAll(t, t0 = 0) {
      for (const item of this.tiles) {
        item.player.seek(t, t0);
      }
    }

    setWallTransform({ x = 0, y = 0, scale = 1, rx = 0, ry = 0, opacity = 1 } = {}) {
      this.grid.style.opacity = String(clamp(opacity, 0, 1));
      this.grid.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(4)}) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
    }

    spotlight(activeIndex = -1, strength = 1) {
      const s = clamp(strength, 0, 1);
      this.tiles.forEach((item, idx) => {
        if (activeIndex < 0) {
          item.el.style.transform = 'translate3d(0, 0, 0) scale(1)';
          item.el.style.opacity = '1';
          item.el.style.borderColor = 'rgba(255, 255, 255, 0.2)';
          item.el.style.boxShadow = '0 22px 54px rgba(0, 0, 0, 0.52)';
        } else if (idx === activeIndex) {
          item.el.style.transform = `translate3d(0, ${(-6 * s).toFixed(1)}px, ${(44 * s).toFixed(1)}px) scale(${(1 + 0.045 * s).toFixed(4)})`;
          item.el.style.opacity = '1';
          item.el.style.borderColor = item.accent;
          item.el.style.boxShadow = `0 30px 76px rgba(0, 0, 0, 0.65), 0 0 0 2px ${item.accent}, 0 0 34px ${item.accent}66`;
        } else {
          item.el.style.transform = `translate3d(0, 0, ${(-18 * s).toFixed(1)}px) scale(${(1 - 0.03 * s).toFixed(4)})`;
          item.el.style.opacity = String((1 - 0.38 * s).toFixed(3));
          item.el.style.borderColor = 'rgba(255, 255, 255, 0.12)';
          item.el.style.boxShadow = '0 16px 36px rgba(0, 0, 0, 0.4)';
        }
      });
    }

    zoomToTile(index, u) {
      const k = easeInOutCubic(clamp(u, 0, 1));
      const col = index % 3;
      const row = Math.floor(index / 3);
      // Grid is 1740x860 centered on 1920x1080; tile center offsets:
      const offsetX = (1 - col) * 588;
      const offsetY = (0.5 - row) * 441;
      const scale = lerp(1, 3.38, k);
      const tx = lerp(0, offsetX * scale, k);
      const ty = lerp(0, offsetY * scale, k);
      this.grid.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
    }
  };
}

export function createSubtitles(stageEl, ctx, lines) {
  const wrap = el('div', 'kf-subs-wrap');
  const pill = el('div', 'kf-subs-pill');
  wrap.appendChild(pill);
  stageEl.appendChild(wrap);

  const cues = (Array.isArray(lines) ? lines : []).map((l) => ({
    start: Number(l.start || 0),
    end: Number(l.end || 0),
    text: l.disp || l.text || '',
  }));

  let lastText = '';
  ctx.on((t) => {
    const active = cues.find((c) => t >= c.start && t <= c.end);
    const txt = active ? active.text : '';
    if (txt !== lastText) {
      lastText = txt;
      pill.textContent = txt;
      pill.classList.toggle('visible', Boolean(txt));
    }
  });
}

export function createContext(stageEl, cues, opts = {}) {
  const updaters = [];
  const sfxList = [];
  const trackedImgs = new Set();

  const registerImg = (img) => trackedImgs.add(img);
  const ClipPlayer = createClipPlayerClass(registerImg);
  const BentoWall6 = createBentoWall6Class(ClipPlayer);

  const waitImages = async () => {
    const imgs = [...stageEl.querySelectorAll('img'), ...trackedImgs];
    const pending = [];
    for (const img of imgs) {
      if (!img.getAttribute('src')) continue;
      if (!img.complete || img.naturalWidth === 0) {
        pending.push(
          new Promise((resolve) => {
            const done = () => {
              img.removeEventListener('load', done);
              img.removeEventListener('error', done);
              resolve();
            };
            img.addEventListener('load', done);
            img.addEventListener('error', done);
            setTimeout(done, 1500);
          })
        );
      } else if (typeof img.decode === 'function') {
        pending.push(img.decode().catch(() => {}));
      }
    }
    if (pending.length) await Promise.all(pending);
  };

  const addLayer = (id, zIndex = 10) => {
    const layer = el('div', 'kf-layer');
    if (id) layer.id = id;
    layer.style.zIndex = String(zIndex);
    stageEl.appendChild(layer);
    return layer;
  };

  const ctx = {
    stage: stageEl,
    voDir: opts.voDir || 'vo',
    cues,
    duration: cues.duration,
    st: cues.st,
    en: cues.en,
    dur: cues.dur,
    at: cues.at,
    isSpeaking: cues.isSpeaking,
    on: (fn) => updaters.push(fn),
    sfx: (t, name, db = -10) => sfxList.push({ t: Number(t.toFixed(3)), name, db }),
    addLayer,
    ClipPlayer,
    DeviceFrame,
    LoupeZoom,
    PrismWipe,
    SpectrumWave,
    BentoWall6,
    GOOGLE_ICONS,
    badge,
    el,
    clamp,
    lerp,
    p,
    smoothstep,
    easeOutCubic,
    easeInOutCubic,
    easeOutExpo,
    easeOutBack,
    spring,
    env,
    _sfx: sfxList,
    _waitImages: waitImages,
    _seek: (t) => {
      for (const fn of updaters) fn(t);
      return true;
    },
  };

  return ctx;
}
