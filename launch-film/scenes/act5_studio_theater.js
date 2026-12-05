// Act 5: Studio Theater Light -> Dark Wipe, Director Feedback Bar, Vertex AI Gemini Review QC & Real Covers
// Pure English, deterministic time-driven Google Keynote / DeepMind motion scene.

export default function act5StudioTheater(ctx) {
  const {
    addLayer, el, GOOGLE_ICONS, DeviceFrame,
    on, st, en, at, sfx,
    clamp, lerp, p, easeOutCubic, easeInOutCubic, easeOutExpo, spring, env,
  } = ctx;

  const t0 = st('A5_01');
  const tEnd = en('A5_05');
  const T = {
    a1: st('A5_01'),
    stream: at('A5_01', 'streams', 0.62),
    a2: st('A5_02'),
    wipe: at('A5_02', 'Material 3 Dark', 0.36),
    a3: st('A5_03'),
    feedback: at('A5_03', 'Director Feedback Bar', 0.45),
    a4: st('A5_04'),
    qc: at('A5_04', 'Vertex AI Gemini Review', 0.18),
    lufs: at('A5_04', '14.11', 0.48),
    stat: at('A5_04', '7.9', 0.68),
    zero: at('A5_04', 'zero', 0.85),
    a5: st('A5_05'),
    covers: at('A5_05', '16-by-9', 0.45),
  };

  const layer = addLayer('act5-layer', 50);

  // =========================================================================
  // Header Bar
  // =========================================================================
  const header = el(
    'div',
    '',
    `
      <div style="display:flex;align-items:center;justify-content:space-between;width:1760px;">
        <div>
          <div class="kf-eyebrow" style="margin-bottom:8px;">ACT 05 · STUDIO THEATER &amp; MULTIMODAL QC</div>
          <h2 class="kf-headline" style="font-size:56px;">
            Review, Refine &amp; <span class="kf-grad-text">Ship Broadcast-Ready</span>
          </h2>
        </div>
        <div id="a5-theme-pill" class="kf-badge tone-light" style="font-size:17px;padding:9px 20px;">
          <span style="width:10px;height:10px;border-radius:50%;background:#1A73E8;"></span>
          <span>Google Clean Light</span>
        </div>
      </div>
    `
  );
  header.style.cssText = 'position:absolute;left:80px;top:48px;z-index:25;';
  layer.appendChild(header);
  const themePill = header.querySelector('#a5-theme-pill');

  // =========================================================================
  // Center Hero DeviceFrame with Light -> Dark Wipe Transition
  // =========================================================================
  const dev = new DeviceFrame({
    url: 'geminipaper.studio/?run=duodiscover-en-2610.17184#export',
    theme: 'light',
    width: 1380,
    height: 770,
  });
  layer.appendChild(dev.wrap);

  // Stacked Light & Dark UI images inside dev.screen for buttery clip-path wipe
  dev.screen.innerHTML = '';
  const imgLight = document.createElement('img');
  imgLight.src = '/lf/ui/ui_theater_light.png';
  imgLight.alt = 'Gemini Paper Studio Theater Light Theme';
  imgLight.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;';
  dev.screen.appendChild(imgLight);

  const imgDark = document.createElement('img');
  imgDark.src = '/lf/ui/ui_theater_dark.png';
  imgDark.alt = 'Gemini Paper Studio Theater Material 3 Dark Theme';
  imgDark.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;clip-path:inset(0 100% 0 0);';
  dev.screen.appendChild(imgDark);

  // Glowing vertical Gemini wipe beam
  const wipeBeam = el('div', '');
  wipeBeam.style.cssText = `
    position:absolute;top:0;bottom:0;left:0%;width:4px;z-index:8;
    background:linear-gradient(180deg, #4285F4, #9B72CB, #D96570);
    box-shadow:0 0 28px 6px rgba(66,133,244,0.75), 0 0 60px 14px rgba(155,114,203,0.45);
    opacity:0;pointer-events:none;
  `;
  dev.screen.appendChild(wipeBeam);

  // Floating theater spec badge (top-left of screen during A5_01 - A5_02)
  const specBadge = el(
    'div',
    'kf-badge tone-dark',
    `<span style="width:9px;height:9px;border-radius:50%;background:#34A853;box-shadow:0 0 10px #34A853;"></span>
     <span class="kf-tabular">9:40 · 1920×1080 · 30fps · HTTP 206 Range</span>`
  );
  specBadge.style.cssText = 'position:absolute;left:22px;bottom:22px;z-index:10;font-size:15px;padding:8px 18px;';
  dev.screen.appendChild(specBadge);

  // =========================================================================
  // Beat 2 (A5_03): Interactive Director Feedback Bar Callout
  // =========================================================================
  const feedbackPrompt = 'Tighten the opening hook to 2.2s and emphasize the 1.92x vLLM speedup.';
  const feedbackBar = el(
    'div',
    'kf-glass-card',
    `
      <div style="display:flex;align-items:center;gap:16px;">
        <div style="width:44px;height:44px;border-radius:14px;background:var(--gemini-grad);display:flex;align-items:center;justify-content:center;flex-shrink:0;box-shadow:0 6px 22px rgba(66,133,244,0.42);">
          <div style="width:24px;height:24px;color:#FFFFFF;">${GOOGLE_ICONS.sparkle}</div>
        </div>
        <div style="flex:1;min-width:0;">
          <div class="kf-tabular" style="font-size:13px;font-weight:700;color:#8AB4F8;letter-spacing:0.08em;text-transform:uppercase;margin-bottom:4px;">
            Director Feedback Bar · Live Re-Cue
          </div>
          <div style="font-size:21px;font-weight:500;color:#FFFFFF;white-space:nowrap;overflow:hidden;">
            <span class="a5-typed"></span><span class="a5-cursor" style="display:inline-block;width:2px;height:22px;background:#8AB4F8;vertical-align:-3px;margin-left:3px;"></span>
          </div>
        </div>
        <div class="kf-badge tone-gemini" style="padding:11px 22px;font-size:16px;flex-shrink:0;">
          Re-Cue &amp; Render
        </div>
      </div>
    `
  );
  feedbackBar.style.cssText = `
    position:absolute;left:240px;bottom:148px;width:1440px;padding:18px 26px;z-index:30;
    border-radius:22px;border-color:rgba(138,180,248,0.48);
    background:rgba(13,18,30,0.92);box-shadow:0 26px 70px rgba(0,0,0,0.65), 0 0 40px rgba(66,133,244,0.22);
  `;
  layer.appendChild(feedbackBar);
  const typedEl = feedbackBar.querySelector('.a5-typed');
  const cursorEl = feedbackBar.querySelector('.a5-cursor');

  // =========================================================================
  // Beat 3 (A5_04 - A5_05): Vertex AI Gemini Review QC Panel + Real Covers
  // =========================================================================
  const rightStage = el('div', '');
  rightStage.style.cssText = 'position:absolute;left:1010px;top:200px;width:840px;height:730px;z-index:22;';
  layer.appendChild(rightStage);

  const qcPanel = el(
    'div',
    'kf-glass-card',
    `
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:18px;">
        <div style="display:flex;align-items:center;gap:12px;">
          <div style="width:42px;height:42px;border-radius:12px;background:rgba(66,133,244,0.18);border:1px solid rgba(66,133,244,0.5);display:flex;align-items:center;justify-content:center;">
            <div style="width:24px;height:24px;">${GOOGLE_ICONS.vertex}</div>
          </div>
          <div>
            <div style="font-size:24px;font-weight:700;color:#FFFFFF;">Vertex AI Gemini Review</div>
            <div class="kf-tabular" style="font-size:14px;color:#8AB4F8;">Multimodal Audio + Visual QC</div>
          </div>
        </div>
        <div class="kf-badge tone-green" style="font-size:15px;padding:6px 16px;">✓ Broadcast Pass</div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(3, 1fr);gap:14px;">
        <div class="a5-metric" style="padding:16px 18px;border-radius:16px;background:rgba(255,255,255,0.05);border:1px solid rgba(66,133,244,0.35);">
          <div class="kf-tabular" style="font-size:32px;font-weight:800;color:#8AB4F8;">-14.11</div>
          <div style="font-size:15px;font-weight:600;color:#FFFFFF;margin-top:4px;">LUFS Loudness</div>
          <div style="font-size:13px;color:#9AA0A6;margin-top:2px;">Target -14.0 LUFS</div>
        </div>
        <div class="a5-metric" style="padding:16px 18px;border-radius:16px;background:rgba(255,255,255,0.05);border:1px solid rgba(52,168,83,0.35);">
          <div class="kf-tabular" style="font-size:32px;font-weight:800;color:#34A853;">7.9%</div>
          <div style="font-size:15px;font-weight:600;color:#FFFFFF;margin-top:4px;">Near-Static</div>
          <div style="font-size:13px;color:#9AA0A6;margin-top:2px;">&lt;30% Motion Gate</div>
        </div>
        <div class="a5-metric" style="padding:16px 18px;border-radius:16px;background:rgba(255,255,255,0.05);border:1px solid rgba(251,188,4,0.35);">
          <div class="kf-tabular" style="font-size:32px;font-weight:800;color:#FDE293;">0 CJK</div>
          <div style="font-size:15px;font-weight:600;color:#FFFFFF;margin-top:4px;">Language Audit</div>
          <div style="font-size:13px;color:#9AA0A6;margin-top:2px;">100% Pure English</div>
        </div>
      </div>
    `
  );
  qcPanel.style.cssText = 'position:absolute;left:0;top:0;width:830px;padding:24px 26px;border-radius:24px;border-color:rgba(66,133,244,0.42);';
  rightStage.appendChild(qcPanel);
  const metricEls = [...qcPanel.querySelectorAll('.a5-metric')];

  // Real Cover Posters showcase (below QC panel, fanning in on A5_05)
  const coversWrap = el('div', '');
  coversWrap.style.cssText = 'position:absolute;left:0;top:292px;width:830px;height:420px;perspective:1800px;';
  rightStage.appendChild(coversWrap);

  const cover16 = el(
    'div',
    '',
    `
      <img src="/ps/exports/duodiscover-en-2610.17184/cover/cover-16x9.jpg" alt="16:9 Publication Cover"
           style="width:100%;height:100%;object-fit:cover;display:block;border-radius:18px;"/>
      <div class="kf-badge tone-dark" style="position:absolute;left:14px;bottom:14px;font-size:13px;padding:5px 14px;">16:9 Landscape Cover</div>
    `
  );
  cover16.style.cssText = `
    position:absolute;left:0;top:48px;width:530px;height:298px;border-radius:20px;overflow:hidden;
    border:1.5px solid rgba(255,255,255,0.28);box-shadow:0 28px 70px rgba(0,0,0,0.62);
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
    position:absolute;left:552px;top:16px;width:274px;height:365px;border-radius:20px;overflow:hidden;
    border:1.5px solid rgba(255,255,255,0.28);box-shadow:0 28px 70px rgba(0,0,0,0.65);
  `;
  coversWrap.appendChild(cover34);

  // Synced .SRT pill under DeviceFrame when split
  const srtPill = el(
    'div',
    'kf-badge tone-green',
    `${GOOGLE_ICONS.check}<span>Synced .SRT + 16:9 &amp; 3:4 Publication Covers</span>`
  );
  srtPill.style.cssText = 'position:absolute;left:80px;top:848px;z-index:25;font-size:17px;padding:10px 22px;';
  layer.appendChild(srtPill);

  // =========================================================================
  // SFX
  // =========================================================================
  sfx(T.a1 + 0.05, 'whoosh_soft', -10);
  sfx(T.wipe, 'reveal_shimmer', -9);
  sfx(T.feedback, 'glass_tick', -9);
  sfx(T.qc, 'ui_pop_soft', -9);
  sfx(T.covers, 'success_soft', -9);

  // =========================================================================
  // Per-frame Deterministic Updater
  // =========================================================================
  on((t) => {
    const actOp = env(t, t0 - 0.35, tEnd + 0.45, 0.4, 0.45);
    layer.style.display = actOp > 0.001 ? 'block' : 'none';
    layer.style.opacity = String(actOp);
    if (actOp <= 0.001) return;

    // Header entrance
    const hIn = easeOutExpo(p(t, t0 - 0.15, t0 + 0.65));
    header.style.opacity = String(hIn);
    header.style.transform = `translateY(${lerp(24, 0, hIn).toFixed(1)}px)`;

    // Pullback from Act 4 -> center -> split left at A5_04
    const pullU = easeOutExpo(p(t, t0, t0 + 1.4));
    const splitU = easeInOutCubic(p(t, T.a4 - 0.35, T.a4 + 0.75));
    const fbLift = easeInOutCubic(p(t, T.a3, T.a3 + 0.6)) * (1 - splitU);

    const devX = lerp(0, -425, splitU);
    const devY = lerp(52, 10, fbLift) + lerp(0, 12, splitU);
    const devScale = lerp(1.08, 0.94, pullU) * lerp(1, 0.67, splitU);
    const devRx = lerp(0, 3.0, pullU) * (1 - 0.3 * splitU);
    const devRy = lerp(0, -2.5, pullU) + lerp(0, 10.5, splitU);

    dev.setTransform({
      x: devX,
      y: devY,
      scale: devScale,
      rx: devRx,
      ry: devRy,
      opacity: clamp(p(t, t0 - 0.25, t0 + 0.35)),
    });

    // Google Clean Light -> Material 3 Dark clip-path wipe
    const wipeU = easeInOutCubic(p(t, T.wipe - 0.2, T.wipe + 1.25));
    const pct = wipeU * 100;
    imgDark.style.clipPath = `inset(0 ${(100 - pct).toFixed(2)}% 0 0)`;
    wipeBeam.style.left = `${pct.toFixed(2)}%`;
    wipeBeam.style.opacity = String(wipeU > 0.01 && wipeU < 0.99 ? Math.sin(wipeU * Math.PI) : 0);

    // Toggle device chrome & header pill when wipe crosses 50%
    const isDark = wipeU >= 0.5;
    dev.frame.classList.toggle('theme-dark', isDark);
    dev.frame.classList.toggle('theme-light', !isDark);
    themePill.className = `kf-badge ${isDark ? 'tone-dark' : 'tone-light'}`;
    themePill.innerHTML = isDark
      ? `<span style="width:10px;height:10px;border-radius:50%;background:#9B72CB;box-shadow:0 0 10px #9B72CB;"></span><span>Material 3 Dark</span>`
      : `<span style="width:10px;height:10px;border-radius:50%;background:#1A73E8;"></span><span>Google Clean Light</span>`;

    // Spec badge
    specBadge.style.opacity = String(easeOutCubic(p(t, T.stream - 0.2, T.stream + 0.4)) * (1 - splitU));

    // Beat 2: Director Feedback Bar (A5_03)
    const fbOp = env(t, T.a3 - 0.05, T.a4 + 0.15, 0.42, 0.38);
    feedbackBar.style.display = fbOp > 0.005 ? 'block' : 'none';
    feedbackBar.style.opacity = String(fbOp);
    if (fbOp > 0.005) {
      const fbSlide = spring(p(t, T.a3, T.a3 + 0.7));
      feedbackBar.style.transform = `translate3d(0, ${lerp(36, 0, fbSlide).toFixed(1)}px, 0)`;
      const chars = Math.floor(p(t, T.a3 + 0.35, T.a4 - 0.65) * feedbackPrompt.length);
      typedEl.textContent = feedbackPrompt.slice(0, chars);
      cursorEl.style.opacity = Math.floor(t * 2.5) % 2 === 0 ? '1' : '0.15';
    }

    // Beat 3: Vertex AI Gemini Review QC + Real Covers
    rightStage.style.display = splitU > 0.01 ? 'block' : 'none';
    rightStage.style.opacity = String(splitU);

    if (splitU > 0.01) {
      const qcU = spring(p(t, T.qc - 0.15, T.qc + 0.65));
      qcPanel.style.opacity = String(clamp(qcU));
      qcPanel.style.transform = `translate3d(${lerp(48, 0, qcU).toFixed(1)}px, 0, 0)`;

      const mCues = [T.lufs, T.stat, T.zero];
      metricEls.forEach((m, i) => {
        const mu = easeOutCubic(p(t, mCues[i] - 0.2, mCues[i] + 0.35));
        m.style.opacity = String(0.35 + 0.65 * mu);
        m.style.transform = `scale(${lerp(0.95, 1, mu).toFixed(4)})`;
      });

      // Real 16:9 & 3:4 Cover Posters fanning in with 3D perspective
      const c16U = spring(p(t, T.a5 + 0.1, T.a5 + 0.95));
      const c34U = spring(p(t, T.covers - 0.1, T.covers + 0.75));
      cover16.style.opacity = String(clamp(c16U));
      cover16.style.transform = `translate3d(${lerp(60, 0, c16U).toFixed(1)}px, ${lerp(28, 0, c16U).toFixed(1)}px, 0) rotateY(${lerp(-14, -4, c16U).toFixed(2)}deg)`;
      cover34.style.opacity = String(clamp(c34U));
      cover34.style.transform = `translate3d(${lerp(70, 0, c34U).toFixed(1)}px, ${lerp(36, 0, c34U).toFixed(1)}px, 0) rotateY(${lerp(-18, -7, c34U).toFixed(2)}deg)`;
    }

    // Synced .SRT + Covers pill
    const srtU = spring(p(t, T.a5, T.a5 + 0.65));
    srtPill.style.opacity = String(clamp(srtU) * splitU);
    srtPill.style.transform = `translate3d(0, ${lerp(18, 0, srtU).toFixed(1)}px, 0)`;
  });
}
