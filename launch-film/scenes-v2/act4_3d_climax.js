// Act 4 (V2 Showstopper): Paper Figures -> 3D Stage + 6-Screen Simultaneous BentoWall6 + 96px Results Wall
// Zero fade-to-black transitions: overlaps Act 3 and Act 5 by 0.5s with continuous zoom handoffs.

export default function act(ctx) {
  const {
    addLayer, el, badge, GOOGLE_ICONS,
    clamp, lerp, p, easeOutCubic, easeInOutCubic, easeOutExpo, spring, env,
    on, st, en, at, sfx, ClipPlayer, DeviceFrame, BentoWall6,
  } = ctx;

  const layer = addLayer('act4-v2-3d-climax', 40);

  const tStart = st('A4_01') - 0.5;
  const tZoom0 = en('A4_01') - 0.8;
  const tZoom1 = st('A4_02') + 0.35;
  const tWallIn = st('A4_03') - 0.4;
  const tResIn = st('A4_05') - 0.35;
  const tSummary = st('A4_06') - 0.15;
  const tEnd = en('A4_06') + 0.65;

  // Roll-call cues during A4_04 (exact 6 tiles of BentoWall6)
  const wallCues = [
    at('A4_04', 'Triple-zoom', 0.02),
    at('A4_04', 'state-space', 0.20),
    at('A4_04', 'dual 3D', 0.34),
    at('A4_04', 'bottom-up', 0.48),
    at('A4_04', 'vLLM fidelity', 0.64),
    at('A4_04', 'Kendall', 0.78),
  ];
  const tLockstep = at('A4_04', 'lockstep', 0.92);

  // Metric callout cues during A4_05
  const tMet1 = at('A4_05', '15.02', 0.32);
  const tMet2 = at('A4_05', '1.92', 0.54);
  const tMet3 = at('A4_05', '6.31', 0.72);

  // ------------------------------------------------------------------ 1. Full-Bleed Cinema Reel (Loops3D + Results)
  const reel = el('div', '', '');
  Object.assign(reel.style, {
    position: 'absolute',
    inset: '0',
    width: '1920px',
    height: '1080px',
    overflow: 'hidden',
    background: '#05070D',
    opacity: '0',
    willChange: 'opacity',
  });
  layer.appendChild(reel);

  const mkFullWrap = (player) => {
    const w = el('div', '', '');
    Object.assign(w.style, {
      position: 'absolute',
      inset: '0',
      width: '1920px',
      height: '1080px',
      overflow: 'hidden',
      opacity: '0',
      willChange: 'transform, opacity',
    });
    Object.assign(player.el.style, {
      position: 'absolute',
      inset: '0',
      width: '100%',
      height: '100%',
    });
    w.appendChild(player.el);
    reel.appendChild(w);
    return w;
  };

  const cLoops = new ClipPlayer('loops3d', { frames: 360, fps: 30, loop: true });
  const cResults = new ClipPlayer('results', { frames: 300, fps: 30, loop: true });
  const wLoops = mkFullWrap(cLoops);
  const wResults = mkFullWrap(cResults);

  // Floating "Paper Figures -> 3D Stage" inset card (clips/hook) during A4_02
  const cHookPip = new ClipPlayer('hook', { frames: 180, fps: 30, loop: true });
  const hookPip = el('div', '', '');
  Object.assign(hookPip.style, {
    position: 'absolute',
    right: '56px',
    top: '96px',
    width: '432px',
    borderRadius: '20px',
    overflow: 'hidden',
    background: 'rgba(10, 14, 24, 0.86)',
    border: '1.5px solid rgba(66, 133, 244, 0.6)',
    boxShadow: '0 24px 64px rgba(0, 0, 0, 0.58), 0 0 32px rgba(66, 133, 244, 0.28)',
    opacity: '0',
    willChange: 'transform, opacity',
  });
  const hookPipMedia = el('div', '', '');
  Object.assign(hookPipMedia.style, {
    position: 'relative',
    width: '432px',
    height: '243px',
    overflow: 'hidden',
  });
  Object.assign(cHookPip.el.style, {
    position: 'absolute',
    inset: '0',
    width: '100%',
    height: '100%',
  });
  hookPipMedia.appendChild(cHookPip.el);
  const hookPipCap = el('div', '', `
    <span style="width:9px;height:9px;border-radius:50%;background:#4285F4;box-shadow:0 0 12px #4285F4;"></span>
    <span style="font-family:var(--font-mono);font-size:13px;font-weight:700;letter-spacing:0.09em;color:#F8FAFC;">PAPER FIGURES → 3D STAGE</span>
  `);
  Object.assign(hookPipCap.style, {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '10px 16px',
    background: 'rgba(10, 14, 24, 0.94)',
    borderTop: '1px solid rgba(255, 255, 255, 0.12)',
  });
  hookPip.appendChild(hookPipMedia);
  hookPip.appendChild(hookPipCap);
  reel.appendChild(hookPip);

  // Subtle top/bottom vignette for HUD legibility
  const vig = el('div', '', '');
  Object.assign(vig.style, {
    position: 'absolute',
    inset: '0',
    pointerEvents: 'none',
    background: 'linear-gradient(180deg, rgba(6,9,16,0.44) 0%, rgba(6,9,16,0) 15%, rgba(6,9,16,0) 75%, rgba(6,9,16,0.62) 100%)',
  });
  reel.appendChild(vig);

  // Top-left live render telemetry badge
  const liveTag = el('div', '', `
    <span style="width:9px;height:9px;border-radius:50%;background:#34A853;box-shadow:0 0 12px #34A853;display:inline-block;"></span>
    <span style="font-family:var(--font-mono);font-size:13px;font-weight:700;letter-spacing:0.1em;color:#E2E8F0;">REAL RENDER · 1920×1080 · 30 FPS</span>
    <span style="width:1px;height:14px;background:rgba(255,255,255,0.22);"></span>
    <span style="font-size:13px;font-weight:600;color:#8AB4F8;">DuoDiscover (arXiv:2610.17184)</span>
  `);
  Object.assign(liveTag.style, {
    position: 'absolute',
    left: '56px',
    top: '36px',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '12px',
    padding: '10px 20px',
    borderRadius: '9999px',
    background: 'rgba(10, 14, 24, 0.76)',
    border: '1px solid rgba(255, 255, 255, 0.18)',
    backdropFilter: 'blur(16px)',
    opacity: '0',
    willChange: 'opacity',
  });
  reel.appendChild(liveTag);

  // ------------------------------------------------------------------ 2. 6-Screen Simultaneous Glass Mosaic (BentoWall6)
  const wallLayer = el('div', '', '');
  Object.assign(wallLayer.style, {
    position: 'absolute',
    inset: '0',
    opacity: '0',
    willChange: 'opacity',
  });
  layer.appendChild(wallLayer);

  const wall6 = new BentoWall6([
    { name: 'abstract', frames: 240, fps: 30, label: 'Triple-Zoom Highlights', accent: '#4285F4' },
    { name: 'method2d', frames: 240, fps: 30, label: 'State-Space Climbers', accent: '#34A853' },
    { name: 'loops3d', frames: 360, fps: 30, label: 'Dual 3D Loops', accent: '#8AB4F8' },
    { name: 'fleet3d', frames: 300, fps: 30, label: 'Bottom-Up 3D Fleet', accent: '#9B72CB' },
    { name: 'vllm3d', frames: 300, fps: 30, label: 'vLLM Fidelity Chamber', accent: '#FBBC04' },
    { name: 'fidelity3d', frames: 240, fps: 30, label: 'Kendall’s τ Validation', accent: '#D96570' },
  ]);
  wallLayer.appendChild(wall6.wrap);

  const wallHeader = el('div', '', `
    <span style="width:9px;height:9px;border-radius:50%;background:#34A853;box-shadow:0 0 12px #34A853;"></span>
    <span style="font-family:var(--font-mono);font-size:14px;font-weight:700;letter-spacing:0.12em;color:#8AB4F8;">SIMULTANEOUS 6-SCREEN MOTION WALL</span>
    <span style="width:1px;height:14px;background:rgba(255,255,255,0.22);"></span>
    <span style="font-size:16px;font-weight:600;color:#F8FAFC;">6 Real 30fps 2D &amp; 3D Modules · Playing in Lockstep</span>
  `);
  Object.assign(wallHeader.style, {
    position: 'absolute',
    top: '28px',
    left: '50%',
    transform: 'translateX(-50%)',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '12px',
    padding: '10px 24px',
    borderRadius: '9999px',
    background: 'rgba(12, 17, 29, 0.86)',
    border: '1px solid rgba(255, 255, 255, 0.18)',
    backdropFilter: 'blur(18px)',
    boxShadow: '0 14px 36px rgba(0, 0, 0, 0.48)',
    zIndex: '20',
  });
  wallLayer.appendChild(wallHeader);

  // ------------------------------------------------------------------ 3. Sandbox 3D DeviceFrame (Entry)
  const devStage = el('div', 'kf-device-stage', '');
  layer.appendChild(devStage);

  const sandbox = new DeviceFrame({
    url: 'geminipaper.studio/sandbox · webgl-stage',
    theme: 'dark',
    width: 1520,
    height: 860,
  });
  sandbox.setImage('/lf/ui/ui_sandbox.png');
  devStage.appendChild(sandbox.wrap);

  const entryHeader = el('div', '', '');
  Object.assign(entryHeader.style, {
    position: 'absolute',
    left: '0',
    right: '0',
    top: '32px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '14px',
    opacity: '0',
    willChange: 'transform, opacity',
  });
  entryHeader.appendChild(badge('webgl', 'Paper Figures → 3D Stage', 'gemini'));
  entryHeader.appendChild(badge('play', 'Real DuoDiscover Footage', 'dark'));
  layer.appendChild(entryHeader);

  // ------------------------------------------------------------------ 4. Keynote Lower-Third Pills
  const lowerSpecs = [
    {
      a: st('A4_02') - 0.1,
      b: tWallIn - 0.1,
      icon: GOOGLE_ICONS.webgl,
      accent: '#4285F4',
      title: 'Paper Figures → 3D Stage',
      sub: 'FAST INNER LOOP (SECONDS) · SLOW OUTER LOOP (HOURS)',
    },
    {
      a: st('A4_05') - 0.05,
      b: tSummary - 0.12,
      icon: GOOGLE_ICONS.check,
      accent: '#34A853',
      title: '17-Board Verified Results Wall',
      sub: 'PROVENANCE-LOCKED BENCHMARKS & ABLATIONS',
    },
    {
      a: tSummary,
      b: tEnd - 0.2,
      icon: GOOGLE_ICONS.antigravity,
      accent: '#8AB4F8',
      title: '12 Visual Modules · 3 WebGL Stages',
      sub: 'EVERY FRAME LOCKED TO THE SPOKEN WORD',
    },
  ];

  const lowerEls = lowerSpecs.map((spec) => {
    const pill = el('div', 'kf-lower-third', `
      <div style="width:44px;height:44px;border-radius:13px;display:flex;align-items:center;justify-content:center;background:${spec.accent}24;border:1px solid ${spec.accent}66;color:${spec.accent};flex-shrink:0;">
        ${spec.icon}
      </div>
      <div style="display:flex;flex-direction:column;gap:3px;">
        <div class="kf-lower-third-title">${spec.title}</div>
        <div class="kf-lower-third-sub">${spec.sub}</div>
      </div>
    `);
    pill.style.bottom = '126px';
    pill.style.opacity = '0';
    pill.style.willChange = 'transform, opacity';
    layer.appendChild(pill);
    return { pill, ...spec };
  });

  // ------------------------------------------------------------------ 5. Massive 96px Keynote Metric Callouts (A4_05)
  const metricDock = el('div', '', '');
  Object.assign(metricDock.style, {
    position: 'absolute',
    right: '56px',
    top: '96px',
    display: 'flex',
    alignItems: 'stretch',
    gap: '18px',
    pointerEvents: 'none',
  });
  layer.appendChild(metricDock);

  const metricSpecs = [
    { t0: tMet1, val: '15.02×', label: 'SWE-fficiency', sub: 'SPEEDUP', color: '#4285F4' },
    { t0: tMet2, val: '1.92×', label: 'vLLM Serving', sub: 'GAIN', color: '#34A853' },
    { t0: tMet3, val: '+6.31%', label: 'CPU IPC · DPC4', sub: 'OVERALL', color: '#9B72CB' },
  ];

  const metricEls = metricSpecs.map((m) => {
    const card = el('div', '', `
      <div style="position:absolute;top:0;left:0;right:0;height:4px;background:${m.color};box-shadow:0 0 18px ${m.color};"></div>
      <div style="font-family:var(--font-mono);font-size:12px;font-weight:700;letter-spacing:0.12em;color:${m.color};margin-bottom:6px;">${m.sub}</div>
      <div class="kf-tabular" style="font-size:84px;font-weight:800;line-height:0.96;color:#FFFFFF;letter-spacing:-0.04em;text-shadow:0 6px 28px ${m.color}55;">${m.val}</div>
      <div style="font-size:17px;font-weight:600;color:#CBD5E1;margin-top:8px;">${m.label}</div>
    `);
    Object.assign(card.style, {
      position: 'relative',
      overflow: 'hidden',
      minWidth: '286px',
      padding: '22px 26px 20px',
      borderRadius: '22px',
      background: 'rgba(10, 14, 24, 0.84)',
      border: `1.5px solid ${m.color}66`,
      backdropFilter: 'blur(20px)',
      boxShadow: `0 24px 60px rgba(0, 0, 0, 0.55), 0 0 36px ${m.color}28`,
      opacity: '0',
      willChange: 'transform, opacity',
    });
    metricDock.appendChild(card);
    return { card, ...m };
  });

  // ------------------------------------------------------------------ 6. SFX
  sfx(st('A4_01'), 'whoosh_soft', -10);
  sfx(tZoom0 + 0.1, 'reveal_shimmer', -9);
  sfx(tWallIn, 'whoosh_soft', -9);
  wallCues.forEach((c, i) => { if (i % 2 === 0) sfx(c, 'glass_tick', -13); });
  sfx(tResIn, 'hit_deep', -10);
  sfx(tMet1, 'ui_pop_soft', -9);
  sfx(tMet2, 'ui_pop_soft', -9);
  sfx(tMet3, 'ui_pop_soft', -9);
  sfx(tSummary, 'reveal_shimmer', -10);

  // ------------------------------------------------------------------ 7. Deterministic Frame Updater
  on((t) => {
    if (t < tStart - 0.1 || t > tEnd + 0.1) {
      layer.style.opacity = '0';
      return;
    }

    const actEnv = env(t, tStart, tEnd, 0.45, 0.55);
    layer.style.opacity = actEnv.toFixed(4);

    // 1. Sandbox glass entry & zoom-through
    const uIn = easeOutExpo(p(t, tStart, tStart + 0.85));
    const uZoom = easeInOutCubic(p(t, tZoom0, tZoom1));
    const devOp = clamp(uIn, 0, 1) * (1 - p(t, tZoom0 + 0.3, tZoom1));

    sandbox.setTransform({
      x: 0,
      y: lerp(38, 14, uIn) + lerp(0, -18, uZoom),
      scale: lerp(0.88, 0.95, uIn) + lerp(0, 0.65, uZoom),
      rx: lerp(11, 4.5, uIn) * (1 - uZoom),
      ry: lerp(-7, -2.5, uIn) * (1 - uZoom),
      rz: 0,
      opacity: devOp,
    });

    const headOp = env(t, tStart + 0.1, tZoom0 + 0.35, 0.35, 0.3);
    entryHeader.style.opacity = headOp.toFixed(4);
    entryHeader.style.transform = `translateY(${lerp(-16, 0, easeOutCubic(p(t, tStart + 0.1, tStart + 0.65))).toFixed(1)}px)`;

    // 2. Full-bleed cinema reel (Loops3D during A4_02, Results during A4_05-A4_06)
    const opLoops = p(t, tZoom0, tZoom1) * (1 - p(t, tWallIn, tWallIn + 0.5));
    const opResults = p(t, tResIn, tResIn + 0.55);
    const reelOp = clamp(Math.max(opLoops, opResults), 0, 1);
    reel.style.opacity = reelOp.toFixed(4);

    wLoops.style.opacity = opLoops.toFixed(4);
    if (opLoops > 0.002) {
      cLoops.seek(t, tZoom0);
      const sc = lerp(1.01, 1.055, p(t, tZoom0, tWallIn + 0.5));
      wLoops.style.transform = `scale(${sc.toFixed(4)})`;
    }

    // Floating Paper->3D inset card during A4_02
    const pipOp = env(t, st('A4_02') + 0.15, tWallIn - 0.1, 0.4, 0.4) * opLoops;
    hookPip.style.opacity = pipOp.toFixed(4);
    if (pipOp > 0.002) {
      cHookPip.seek(t, st('A4_02'));
      const uPip = easeOutExpo(p(t, st('A4_02') + 0.15, st('A4_02') + 0.8));
      hookPip.style.transform = `translate3d(${lerp(42, 0, uPip).toFixed(1)}px, ${lerp(-12, 0, uPip).toFixed(1)}px, 0) scale(${lerp(0.92, 1.0, uPip).toFixed(4)})`;
    }

    wResults.style.opacity = opResults.toFixed(4);
    if (opResults > 0.002) {
      cResults.seek(t, tResIn);
      const uBurst = easeOutExpo(p(t, tResIn, tResIn + 0.7));
      const sc = lerp(1.16, 1.0, uBurst) + lerp(0, 0.045, p(t, tResIn + 0.7, tEnd));
      wResults.style.transform = `scale(${sc.toFixed(4)})`;
    }

    const tagOp = Math.max(
      env(t, tZoom1 - 0.1, tWallIn + 0.05, 0.35, 0.3),
      env(t, tResIn + 0.15, tEnd - 0.2, 0.35, 0.4)
    );
    liveTag.style.opacity = tagOp.toFixed(4);

    // 3. 6-Screen Simultaneous Glass Mosaic (BentoWall6) during A4_03 - A4_04
    const uWallIn = easeOutExpo(p(t, tWallIn, tWallIn + 0.65));
    const uWallOut = easeInOutCubic(p(t, tResIn - 0.1, tResIn + 0.55));
    const wallOp = clamp(uWallIn, 0, 1) * (1 - uWallOut);
    wallLayer.style.opacity = wallOp.toFixed(4);

    if (wallOp > 0.002) {
      // ALL 6 real 30fps ClipPlayers advance simultaneously!
      wall6.seekAll(t, tWallIn);

      if (uWallOut > 0.005) {
        wall6.spotlight(5, 1 - uWallOut);
        wall6.zoomToTile(5, uWallOut);
        wallHeader.style.opacity = (1 - p(t, tResIn - 0.1, tResIn + 0.25)).toFixed(4);
      } else {
        const uOrbit = p(t, tWallIn, tResIn);
        wall6.setWallTransform({
          x: 0,
          y: lerp(28, 12, uWallIn),
          scale: lerp(0.88, 0.96, uWallIn),
          rx: lerp(7, 3.2, uWallIn),
          ry: lerp(-4.5, 4.2, uOrbit),
          opacity: uWallIn,
        });
        wallHeader.style.opacity = uWallIn.toFixed(4);

        // Determine active spotlight tile during A4_04 roll call
        let activeIdx = -1;
        if (t >= wallCues[0] - 0.08 && t < tLockstep - 0.05) {
          for (let i = wallCues.length - 1; i >= 0; i--) {
            if (t >= wallCues[i] - 0.08) {
              activeIdx = i;
              break;
            }
          }
        }
        wall6.spotlight(activeIdx, 0.92);
      }
    }

    // 4. Lower-third Keynote pills
    for (const item of lowerEls) {
      const o = env(t, item.a, item.b, 0.35, 0.3);
      item.pill.style.opacity = o.toFixed(4);
      if (o > 0.002) {
        const uSlide = easeOutCubic(p(t, item.a, item.a + 0.42));
        item.pill.style.transform = `translate3d(${lerp(-24, 0, uSlide).toFixed(1)}px, 0, 0)`;
      }
    }

    // 5. Massive 96px Keynote Metric Callouts
    for (const m of metricEls) {
      const o = env(t, m.t0, tEnd - 0.25, 0.28, 0.4);
      m.card.style.opacity = o.toFixed(4);
      if (o > 0.002) {
        const uPop = spring(p(t, m.t0, m.t0 + 0.55));
        const ty = lerp(-32, 0, clamp(uPop, 0, 1.08));
        const sc = lerp(0.84, 1.0, clamp(uPop, 0, 1.06));
        m.card.style.transform = `translate3d(0, ${ty.toFixed(1)}px, 0) scale(${sc.toFixed(4)})`;
      }
    }
  });
}
