// V2 Act 5: Live 30fps Theater Monitor, Diagonal PrismWipe Light -> Dark, LoupeZoom Feedback Bar, Radial QC Gauges & Real Covers
// Pure English, Gemini Paper Studio branding, zero fade-to-black gaps, continuous 30fps motion.

export default function act5StudioTheaterV2(ctx) {
  const {
    addLayer, el, GOOGLE_ICONS, ClipPlayer, DeviceFrame, LoupeZoom, PrismWipe,
    on, st, en, at, sfx,
    clamp, lerp, p, easeOutCubic, easeInOutCubic, easeOutExpo, spring, env,
  } = ctx;

  const t0 = st('A5_01');
  const tEnd = en('A5_05');
  const T = {
    a1: st('A5_01'),
    plays: at('A5_01', 'plays live', 0.62),
    a2: st('A5_02'),
    wipe: at('A5_02', 'Material 3 Dark', 0.34),
    a3: st('A5_03'),
    feedback: at('A5_03', 'Director Feedback Bar', 0.45),
    a4: st('A5_04'),
    qc: at('A5_04', 'Vertex AI Gemini Review', 0.12),
    lufs: at('A5_04', '14.11', 0.38),
    stat: at('A5_04', '7.9', 0.62),
    zero: at('A5_04', 'zero', 0.82),
    a5: st('A5_05'),
    covers: at('A5_05', '16-by-9', 0.45),
  };

  const layer = addLayer('act5-v2-layer', 50);

  // =========================================================================
  // Header Bar
  // =========================================================================
  const header = el(
    'div',
    '',
    `
      <div style="display:flex;align-items:center;justify-content:space-between;width:1760px;">
        <div>
          <div class="kf-eyebrow" style="margin-bottom:6px;">ACT 05 · STUDIO THEATER &amp; MULTIMODAL QC</div>
          <h2 class="kf-headline" style="font-size:54px;">
            Review, Steer &amp; <span class="kf-grad-text">Deliver Broadcast-Ready</span>
          </h2>
        </div>
        <div id="a5v2-theme-pill" class="kf-badge tone-light" style="font-size:17px;padding:9px 20px;">
          <span style="width:10px;height:10px;border-radius:50%;background:#1A73E8;"></span>
          <span>Google Clean Light</span>
        </div>
      </div>
    `
  );
  header.style.cssText = 'position:absolute;left:80px;top:42px;z-index:25;';
  layer.appendChild(header);
  const themePill = header.querySelector('#a5v2-theme-pill');

  // =========================================================================
  // Center Hero DeviceFrame: Light/Dark PrismWipe + LIVE 30fps ClipPlayer Monitor
  // =========================================================================
  const dev = new DeviceFrame({
    url: 'geminipaper.studio/?run=duodiscover-en-2610.17184#export',
    theme: 'light',
    width: 1380,
    height: 760,
  });
  layer.appendChild(dev.wrap);

  dev.screen.innerHTML = '';
  const imgLight = document.createElement('img');
  imgLight.src = '/lf/ui/ui_theater_light.png';
  imgLight.alt = 'Gemini Paper Studio Theater Light Theme';
  imgLight.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;';
  dev.screen.appendChild(imgLight);

  const imgDark = document.createElement('img');
  imgDark.src = '/lf/ui/ui_theater_dark.png';
  imgDark.alt = 'Gemini Paper Studio Theater Material 3 Dark Theme';
  imgDark.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;';
  dev.screen.appendChild(imgDark);

  // Diagonal luminous PrismWipe across Light -> Dark
  const prismWipe = new PrismWipe({ topEl: imgDark, skewPct: 14 });
  dev.screen.appendChild(prismWipe.beam);

  // LIVE 30fps ClipPlayer nested directly inside the theater video monitor area!
  const monitorSlot = el('div', '');
  monitorSlot.style.cssText = `
    position:absolute;left:2.4%;top:27.5%;width:61.6%;height:61.8%;z-index:6;
    border-radius:14px;overflow:hidden;border:1.5px solid rgba(138,180,248,0.45);
    box-shadow:0 18px 46px rgba(0,0,0,0.45);background:#080B12;
  `;
  const liveClip = new ClipPlayer('results', { frames: 300, fps: 30, loop: true });
  monitorSlot.appendChild(liveClip.el);

  const liveOverlay = el(
    'div',
    '',
    `
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
        <span class="kf-badge tone-dark" style="font-size:12px;padding:4px 12px;border-color:rgba(52,168,83,0.6);">
          <span style="width:7px;height:7px;border-radius:50%;background:#34A853;box-shadow:0 0 8px #34A853;"></span>
          <span>LIVE 30FPS STREAM · 1080P</span>
        </span>
        <span class="kf-tabular a5v2-tc" style="font-size:13px;font-weight:700;color:#FFFFFF;background:rgba(8,11,18,0.72);padding:4px 10px;border-radius:999px;">08:26 / 09:40</span>
      </div>
      <div style="height:4px;border-radius:999px;background:rgba(255,255,255,0.2);overflow:hidden;">
        <div class="a5v2-scrubber" style="height:100%;width:40%;background:var(--gemini-grad);"></div>
      </div>
    `
  );
  liveOverlay.style.cssText = 'position:absolute;left:14px;right:14px;bottom:12px;z-index:8;pointer-events:none;';
  monitorSlot.appendChild(liveOverlay);
  dev.screen.appendChild(monitorSlot);
  const tcEl = liveOverlay.querySelector('.a5v2-tc');
  const scrubEl = liveOverlay.querySelector('.a5v2-scrubber');

  // =========================================================================
  // Phase B (A5_03): Macro LoupeZoom + Interactive Director Feedback Bar + SSE Toast
  // =========================================================================
  const fbLoupe = new LoupeZoom({
    src: '/lf/ui/ui_theater_dark.png',
    focusX: 0.78,
    focusY: 0.62,
    zoom: 1.95,
    width: 480,
    height: 240,
    label: 'LIVE STAGE TELEMETRY',
    accent: '#9B72CB',
  });
  fbLoupe.el.style.cssText += 'position:absolute;left:1348px;top:210px;z-index:28;';
  layer.appendChild(fbLoupe.el);

  const feedbackPrompt = 'Sharpen the opening hook to 2.2s and boost the 1.92x vLLM highlight.';
  const feedbackBar = el(
    'div',
    'kf-glass-card',
    `
      <div style="display:flex;align-items:center;gap:16px;">
        <div style="width:46px;height:46px;border-radius:14px;background:var(--gemini-grad);display:flex;align-items:center;justify-content:center;flex-shrink:0;box-shadow:0 8px 24px rgba(66,133,244,0.45);">
          <div style="width:24px;height:24px;color:#FFFFFF;">${GOOGLE_ICONS.sparkle}</div>
        </div>
        <div style="flex:1;min-width:0;">
          <div class="kf-tabular" style="font-size:13px;font-weight:700;color:#8AB4F8;letter-spacing:0.09em;text-transform:uppercase;margin-bottom:4px;">
            Director Feedback Bar · Natural-Language Re-Cue
          </div>
          <div style="font-size:22px;font-weight:500;color:#FFFFFF;white-space:nowrap;overflow:hidden;">
            <span class="a5v2-typed"></span><span class="a5v2-cursor" style="display:inline-block;width:2.5px;height:22px;background:#8AB4F8;vertical-align:-3px;margin-left:3px;"></span>
          </div>
        </div>
        <div class="kf-badge tone-gemini" style="padding:11px 22px;font-size:16px;flex-shrink:0;">
          Re-Cue &amp; Render
        </div>
      </div>
    `
  );
  feedbackBar.style.cssText = `
    position:absolute;left:220px;bottom:148px;width:1480px;padding:18px 26px;z-index:30;
    border-radius:22px;border-color:rgba(138,180,248,0.52);
    background:rgba(11,16,28,0.94);box-shadow:0 28px 72px rgba(0,0,0,0.68), 0 0 42px rgba(66,133,244,0.24);
  `;
  layer.appendChild(feedbackBar);
  const typedEl = feedbackBar.querySelector('.a5v2-typed');
  const cursorEl = feedbackBar.querySelector('.a5v2-cursor');

  // SSE Toast pop-in
  const sseToast = el(
    'div',
    'kf-badge tone-green',
    `${GOOGLE_ICONS.check}<span class="kf-tabular">SSE · Re-queuing Act 1 &amp; Act 4 · Calibrated</span>`
  );
  sseToast.style.cssText = 'position:absolute;right:88px;top:470px;z-index:32;font-size:15px;padding:10px 20px;box-shadow:0 16px 40px rgba(0,0,0,0.5);';
  layer.appendChild(sseToast);

  // =========================================================================
  // Phase C (A5_04 - A5_05): Vertex AI Gemini Review Radial Gauges + Real 16:9 & 3:4 Covers
  // =========================================================================
  const rightStage = el('div', '');
  rightStage.style.cssText = 'position:absolute;left:994px;top:186px;width:854px;height:748px;z-index:24;';
  layer.appendChild(rightStage);

  const GAUGES = [
    { val: '9/10', label: 'Visual Craft', sub: 'Gemini Review', pct: 0.92, color: '#4285F4', cue: T.qc },
    { val: '-14.11', label: 'LUFS Audio', sub: 'Target -14.0', pct: 0.96, color: '#34A853', cue: T.lufs },
    { val: '0', label: 'Hallucinations', sub: '7.9% Static · 0 CJK', pct: 1.0, color: '#FBBC04', cue: T.zero },
  ];
  const R = 46;
  const CIRC = 2 * Math.PI * R;

  const qcCard = el(
    'div',
    'kf-glass-card',
    `
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:18px;">
        <div style="display:flex;align-items:center;gap:12px;">
          <div style="width:42px;height:42px;border-radius:12px;background:rgba(66,133,244,0.2);border:1px solid rgba(66,133,244,0.52);display:flex;align-items:center;justify-content:center;">
            <div style="width:24px;height:24px;">${GOOGLE_ICONS.vertex}</div>
          </div>
          <div>
            <div style="font-size:24px;font-weight:700;color:#FFFFFF;">Vertex AI Gemini Review</div>
            <div class="kf-tabular" style="font-size:14px;color:#8AB4F8;">Multimodal Broadcast Verification</div>
          </div>
        </div>
        <div class="kf-badge tone-green" style="font-size:15px;padding:6px 16px;">✓ Verified</div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(3, 1fr);gap:14px;">
        ${GAUGES.map((g, idx) => `
          <div style="display:flex;flex-direction:column;align-items:center;padding:14px 12px;border-radius:18px;background:rgba(255,255,255,0.045);border:1px solid ${g.color}44;">
            <div style="position:relative;width:112px;height:112px;">
              <svg viewBox="0 0 112 112" width="112" height="112" style="transform:rotate(-90deg);">
                <circle cx="56" cy="56" r="${R}" fill="none" stroke="rgba(255,255,255,0.1)" stroke-width="8"/>
                <circle class="a5v2-gauge-arc" data-idx="${idx}" cx="56" cy="56" r="${R}" fill="none" stroke="${g.color}" stroke-width="8" stroke-linecap="round"
                  stroke-dasharray="${CIRC.toFixed(1)} ${CIRC.toFixed(1)}" stroke-dashoffset="${CIRC.toFixed(1)}"/>
              </svg>
              <div class="kf-tabular" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:800;color:#FFFFFF;">${g.val}</div>
            </div>
            <div style="font-size:16px;font-weight:700;color:#FFFFFF;margin-top:8px;">${g.label}</div>
            <div style="font-size:12px;color:#9AA0A6;margin-top:2px;text-align:center;">${g.sub}</div>
          </div>
        `).join('')}
      </div>
    `
  );
  qcCard.style.cssText = 'position:absolute;left:0;top:0;width:848px;padding:22px 24px;border-radius:24px;border-color:rgba(66,133,244,0.48);';
  rightStage.appendChild(qcCard);
  const gaugeArcs = [...qcCard.querySelectorAll('.a5v2-gauge-arc')];

  // Real 16:9 & 3:4 Cover Posters fanning in 3D perspective (A5_05)
  const coversWrap = el('div', '');
  coversWrap.style.cssText = 'position:absolute;left:0;top:314px;width:848px;height:410px;perspective:1800px;';
  rightStage.appendChild(coversWrap);

  const cover16 = el(
    'div',
    '',
    `
      <img src="/ps/exports/duodiscover-en-2610.17184/cover/cover-16x9.jpg" alt="16:9 Landscape Cover"
           style="width:100%;height:100%;object-fit:cover;display:block;border-radius:18px;"/>
      <div class="kf-badge tone-dark" style="position:absolute;left:14px;bottom:14px;font-size:13px;padding:5px 14px;">16:9 Landscape Cover</div>
    `
  );
  cover16.style.cssText = `
    position:absolute;left:0;top:46px;width:540px;height:304px;border-radius:20px;overflow:hidden;
    border:1.5px solid rgba(255,255,255,0.3);box-shadow:0 28px 72px rgba(0,0,0,0.65);
  `;
  coversWrap.appendChild(cover16);

  const cover34 = el(
    'div',
    '',
    `
      <img src="/ps/exports/duodiscover-en-2610.17184/cover/cover-3x4.jpg" alt="3:4 Portrait Cover"
           style="width:100%;height:100%;object-fit:cover;display:block;border-radius:18px;"/>
      <div class="kf-badge tone-dark" style="position:absolute;left:12px;bottom:12px;font-size:13px;padding:5px 12px;">3:4 Portrait</div>
    `
  );
  cover34.style.cssText = `
    position:absolute;left:564px;top:16px;width:276px;height:368px;border-radius:20px;overflow:hidden;
    border:1.5px solid rgba(255,255,255,0.3);box-shadow:0 28px 72px rgba(0,0,0,0.68);
  `;
  coversWrap.appendChild(cover34);

  const srtPill = el(
    'div',
    'kf-badge tone-green',
    `${GOOGLE_ICONS.check}<span>Synced .SRT + 16:9 &amp; 3:4 Publication Covers</span>`
  );
  srtPill.style.cssText = 'position:absolute;left:80px;top:840px;z-index:26;font-size:17px;padding:10px 22px;';
  layer.appendChild(srtPill);

  // =========================================================================
  // SFX
  // =========================================================================
  sfx(T.a1, 'whoosh_soft', -9);
  sfx(T.wipe, 'reveal_shimmer', -8);
  sfx(T.feedback, 'glass_tick', -9);
  sfx(T.qc, 'ui_pop_soft', -9);
  sfx(T.covers, 'success_soft', -9);

  // =========================================================================
  // Deterministic Per-Frame Updater
  // =========================================================================
  on((t) => {
    const actOp = env(t, t0 - 0.5, tEnd + 0.5, 0.5, 0.5);
    layer.style.display = actOp > 0.001 ? 'block' : 'none';
    layer.style.opacity = String(actOp);
    if (actOp <= 0.001) return;

    // Header
    const hIn = easeOutExpo(p(t, t0 - 0.3, t0 + 0.55));
    header.style.opacity = String(hIn);
    header.style.transform = `translate3d(0, ${lerp(22, 0, hIn).toFixed(1)}px, 0)`;

    // Live 30fps playback inside theater monitor
    liveClip.seek(t, t0 - 0.5);
    const playSec = 506 + ((t - t0) % 10);
    const pm = Math.floor(playSec / 60);
    const ps = Math.floor(playSec % 60);
    tcEl.textContent = `${String(pm).padStart(2, '0')}:${String(ps).padStart(2, '0')} / 09:40`;
    scrubEl.style.width = `${(lerp(42, 88, p(t, t0, tEnd))).toFixed(1)}%`;

    // Pullback from Act 4 -> center -> split left at A5_04
    const pullU = easeOutExpo(p(t, t0 - 0.2, t0 + 1.2));
    const splitU = easeInOutCubic(p(t, T.a4 - 0.35, T.a4 + 0.7));
    const fbLift = easeInOutCubic(p(t, T.a3 - 0.1, T.a3 + 0.5)) * (1 - splitU);
    const drift = Math.sin((t - t0) * 0.65);

    dev.setTransform({
      x: lerp(0, -435, splitU),
      y: lerp(46, 6, fbLift) + lerp(0, 14, splitU),
      scale: lerp(1.12, 0.94, pullU) * lerp(1, 0.65, splitU),
      rx: lerp(0, 3.2, pullU) * (1 - 0.25 * splitU),
      ry: lerp(0, -2.2 + drift * 1.1, pullU) + lerp(0, 11.5, splitU),
      opacity: clamp(p(t, t0 - 0.45, t0 + 0.2)),
    });

    // Diagonal PrismWipe Light -> Dark
    const wipeU = easeInOutCubic(p(t, T.wipe - 0.25, T.wipe + 1.15));
    prismWipe.update(wipeU);
    const isDark = wipeU >= 0.48;
    dev.frame.classList.toggle('theme-dark', isDark);
    dev.frame.classList.toggle('theme-light', !isDark);
    themePill.className = `kf-badge ${isDark ? 'tone-dark' : 'tone-light'}`;
    themePill.innerHTML = isDark
      ? `<span style="width:10px;height:10px;border-radius:50%;background:#9B72CB;box-shadow:0 0 10px #9B72CB;"></span><span>Material 3 Dark</span>`
      : `<span style="width:10px;height:10px;border-radius:50%;background:#1A73E8;"></span><span>Google Clean Light</span>`;

    // Phase B: LoupeZoom + Director Feedback Bar + SSE Toast (A5_03)
    const fbOp = env(t, T.a3 - 0.1, T.a4 + 0.1, 0.38, 0.34);
    feedbackBar.style.display = fbOp > 0.005 ? 'block' : 'none';
    feedbackBar.style.opacity = String(fbOp);
    fbLoupe.el.style.display = fbOp > 0.005 ? 'block' : 'none';
    sseToast.style.display = fbOp > 0.005 ? 'inline-flex' : 'none';
    if (fbOp > 0.005) {
      const fbSlide = spring(p(t, T.a3 - 0.05, T.a3 + 0.6));
      feedbackBar.style.transform = `translate3d(0, ${lerp(34, 0, fbSlide).toFixed(1)}px, 0)`;
      const chars = Math.floor(p(t, T.a3 + 0.25, T.a4 - 0.55) * feedbackPrompt.length);
      typedEl.textContent = feedbackPrompt.slice(0, chars);
      cursorEl.style.opacity = Math.floor(t * 2.8) % 2 === 0 ? '1' : '0.15';

      fbLoupe.setTransform({
        x: lerp(36, 0, fbSlide),
        y: lerp(-18, 0, fbSlide),
        scale: lerp(0.9, 1, fbSlide),
        ry: -5,
        opacity: fbOp,
      });

      const toastU = spring(p(t, T.feedback + 0.35, T.feedback + 0.95));
      sseToast.style.opacity = String(clamp(toastU) * fbOp);
      sseToast.style.transform = `translate3d(${lerp(30, 0, toastU).toFixed(1)}px, 0, 0)`;
    }

    // Phase C: Vertex AI Gemini Review Radial Gauges + Real Covers
    rightStage.style.display = splitU > 0.01 ? 'block' : 'none';
    rightStage.style.opacity = String(splitU);
    if (splitU > 0.01) {
      const qcU = spring(p(t, T.qc - 0.15, T.qc + 0.6));
      qcCard.style.opacity = String(clamp(qcU));
      qcCard.style.transform = `translate3d(${lerp(46, 0, qcU).toFixed(1)}px, 0, 0)`;

      gaugeArcs.forEach((arc, idx) => {
        const g = GAUGES[idx];
        const fillU = easeOutCubic(p(t, g.cue - 0.15, g.cue + 0.85));
        const offset = CIRC * (1 - g.pct * fillU);
        arc.setAttribute('stroke-dashoffset', offset.toFixed(1));
      });

      const c16U = spring(p(t, T.a5 + 0.05, T.a5 + 0.85));
      const c34U = spring(p(t, T.covers - 0.1, T.covers + 0.7));
      cover16.style.opacity = String(clamp(c16U));
      cover16.style.transform = `translate3d(${lerp(56, 0, c16U).toFixed(1)}px, ${lerp(24, 0, c16U).toFixed(1)}px, 0) rotateY(${lerp(-14, -4, c16U).toFixed(2)}deg)`;
      cover34.style.opacity = String(clamp(c34U));
      cover34.style.transform = `translate3d(${lerp(66, 0, c34U).toFixed(1)}px, ${lerp(32, 0, c34U).toFixed(1)}px, 0) rotateY(${lerp(-18, -7, c34U).toFixed(2)}deg)`;
    }

    const srtU = spring(p(t, T.a5, T.a5 + 0.6));
    srtPill.style.opacity = String(clamp(srtU) * splitU);
    srtPill.style.transform = `translate3d(0, ${lerp(18, 0, srtU).toFixed(1)}px, 0)`;
  });
}
