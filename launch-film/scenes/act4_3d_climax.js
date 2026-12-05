// Act 4: 3D WebGL Climax Showstopper (A4_01 - A4_07)
// 1) Enters through the live 2D/3D WebGL Sandbox frame (ui_sandbox.png)
// 2) Zooms straight into full-bleed "Paper Figures -> 3D Stage" (clips/loops3d + clips/hook inset)
// 3) Pulls back into a simultaneous 2x2 Glass Bento Motion Mosaic where ALL 4 real 30fps
//    ClipPlayers (loops3d, fleet3d, vllm3d, results) play at once with 3D tilt & spotlight focus
// 4) Zooms smoothly out of the mosaic into full-bleed 17-Board Results Wall + verified metric chips.

export default function act(ctx) {
  const {
    addLayer, el, badge, GOOGLE_ICONS,
    clamp, lerp, p, easeOutCubic, easeInOutCubic, easeOutExpo, spring, env,
    on, st, en, at, sfx, ClipPlayer, DeviceFrame,
  } = ctx;

  const layer = addLayer('act4-3d-climax', 40);

  const tStart = st('A4_01') - 0.45;
  const tZoom0 = en('A4_01') - 0.95;
  const tZoom1 = st('A4_02') + 0.35;
  const tMosaicIn = st('A4_04') - 0.35;
  const tMosaicVllm = st('A4_05') - 0.2;
  const tResultsIn = st('A4_06') - 0.35;
  const tSummary = st('A4_07') - 0.15;
  const tEnd = en('A4_07') + 0.65;

  // Cues for floating metric chips during A4_06
  const tMet1 = at('A4_06', '1502', 0.25);
  const tMet2 = at('A4_06', '192', 0.52);
  const tMet3 = at('A4_06', '631', 0.72);

  // ------------------------------------------------------------------ 1. Full-bleed Hero Reel (Loops3D & Results)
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

  // Floating "PDF -> 3D Exploded Stack" inset card (clips/hook) during A4_02
  const cHookPip = new ClipPlayer('hook', { frames: 180, fps: 30, loop: true });
  const hookPip = el('div', '', '');
  Object.assign(hookPip.style, {
    position: 'absolute',
    right: '64px',
    top: '112px',
    width: '440px',
    borderRadius: '20px',
    overflow: 'hidden',
    background: 'rgba(10, 14, 24, 0.85)',
    border: '1px solid rgba(66, 133, 244, 0.55)',
    boxShadow: '0 24px 60px rgba(0, 0, 0, 0.55), 0 0 28px rgba(66, 133, 244, 0.25)',
    opacity: '0',
    willChange: 'transform, opacity',
  });
  const hookPipMedia = el('div', '', '');
  Object.assign(hookPipMedia.style, {
    position: 'relative',
    width: '440px',
    height: '248px',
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
    <span style="width:8px;height:8px;border-radius:50%;background:#4285F4;box-shadow:0 0 10px #4285F4;"></span>
    <span style="font-family:var(--font-mono);font-size:13px;font-weight:700;letter-spacing:0.08em;color:#E2E8F0;">PAPER FIGURES → 3D STAGE</span>
  `);
  Object.assign(hookPipCap.style, {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '10px 16px',
    background: 'rgba(10, 14, 24, 0.92)',
    borderTop: '1px solid rgba(255, 255, 255, 0.1)',
  });
  hookPip.appendChild(hookPipMedia);
  hookPip.appendChild(hookPipCap);
  reel.appendChild(hookPip);

  // Subtle top/bottom vignette over full-bleed footage
  const vig = el('div', '', '');
  Object.assign(vig.style, {
    position: 'absolute',
    inset: '0',
    pointerEvents: 'none',
    background: 'linear-gradient(180deg, rgba(6,9,16,0.42) 0%, rgba(6,9,16,0) 14%, rgba(6,9,16,0) 76%, rgba(6,9,16,0.58) 100%)',
  });
  reel.appendChild(vig);

  // Top-left live render telemetry badge over full-bleed footage
  const liveTag = el('div', '', `
    <span style="width:9px;height:9px;border-radius:50%;background:#34A853;box-shadow:0 0 12px #34A853;display:inline-block;"></span>
    <span style="font-family:var(--font-mono);font-size:13px;font-weight:700;letter-spacing:0.1em;color:#E2E8F0;">REAL RENDER · 1920×1080 · 30 FPS</span>
    <span style="width:1px;height:14px;background:rgba(255,255,255,0.2);"></span>
    <span style="font-size:13px;font-weight:600;color:#8AB4F8;">DuoDiscover (arXiv:2610.17184)</span>
  `);
  Object.assign(liveTag.style, {
    position: 'absolute',
    left: '64px',
    top: '42px',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '12px',
    padding: '10px 20px',
    borderRadius: '9999px',
    background: 'rgba(10, 14, 24, 0.74)',
    border: '1px solid rgba(255, 255, 255, 0.16)',
    backdropFilter: 'blur(16px)',
    opacity: '0',
    willChange: 'transform, opacity',
  });
  reel.appendChild(liveTag);

  // ------------------------------------------------------------------ 2. Simultaneous 2x2 Glass Bento Motion Mosaic (A4_04 - A4_05)
  const mosaicStage = el('div', '', '');
  Object.assign(mosaicStage.style, {
    position: 'absolute',
    inset: '0',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    paddingTop: '34px',
    perspective: '2400px',
    opacity: '0',
    willChange: 'opacity',
  });
  layer.appendChild(mosaicStage);

  const mosaicHeader = el('div', '', `
    <span style="width:9px;height:9px;border-radius:50%;background:#34A853;box-shadow:0 0 12px #34A853;"></span>
    <span style="font-family:var(--font-mono);font-size:14px;font-weight:700;letter-spacing:0.12em;color:#8AB4F8;">SIMULTANEOUS MULTI-MODULE ENGINE</span>
    <span style="width:1px;height:14px;background:rgba(255,255,255,0.2);"></span>
    <span style="font-size:16px;font-weight:600;color:#F8FAFC;">4 Live 30fps 2D/3D Stages · Playing in Parallel</span>
  `);
  Object.assign(mosaicHeader.style, {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '12px',
    padding: '10px 24px',
    borderRadius: '9999px',
    background: 'rgba(14, 19, 32, 0.84)',
    border: '1px solid rgba(255, 255, 255, 0.16)',
    backdropFilter: 'blur(18px)',
    boxShadow: '0 14px 36px rgba(0, 0, 0, 0.45)',
    marginBottom: '22px',
  });
  mosaicStage.appendChild(mosaicHeader);

  const mosaicGrid = el('div', '', '');
  Object.assign(mosaicGrid.style, {
    width: '1720px',
    height: '828px',
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gridTemplateRows: '1fr 1fr',
    gap: '22px',
    transformStyle: 'preserve-3d',
    willChange: 'transform',
  });
  mosaicStage.appendChild(mosaicGrid);

  const mosaicSpecs = [
    {
      key: 'loops3d',
      player: new ClipPlayer('loops3d', { frames: 360, fps: 30, loop: true }),
      title: 'Paper Figures → 3D Stage',
      tag: 'WEBGL · DUAL LOOPS',
      color: '#4285F4',
      offset: 2.0,
    },
    {
      key: 'fleet3d',
      player: new ClipPlayer('fleet3d', { frames: 300, fps: 30, loop: true }),
      title: 'Bottom-Up 3D Fleet',
      tag: 'WEBGL · ORCHESTRATOR',
      color: '#9B72CB',
      offset: 0.0,
    },
    {
      key: 'vllm3d',
      player: new ClipPlayer('vllm3d', { frames: 300, fps: 30, loop: true }),
      title: 'vLLM 3D Swim-Lane',
      tag: 'KENDALL’S τ · FIDELITY',
      color: '#FBBC04',
      offset: 0.0,
    },
    {
      key: 'results',
      player: new ClipPlayer('results', { frames: 300, fps: 30, loop: true }),
      title: '17-Board Results Wall',
      tag: 'VERIFIED BENCHMARKS',
      color: '#34A853',
      offset: 0.0,
    },
  ];

  const mosaicTiles = mosaicSpecs.map((spec) => {
    const tile = el('div', '', '');
    Object.assign(tile.style, {
      position: 'relative',
      borderRadius: '22px',
      overflow: 'hidden',
      background: '#090D16',
      border: '1.5px solid rgba(255, 255, 255, 0.16)',
      boxShadow: '0 24px 60px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.22)',
      willChange: 'transform, border-color, box-shadow',
    });

    Object.assign(spec.player.el.style, {
      position: 'absolute',
      inset: '0',
      width: '100%',
      height: '100%',
    });
    tile.appendChild(spec.player.el);

    // Subtle specular sheen + bottom scrim
    const scrim = el('div', '', '');
    Object.assign(scrim.style, {
      position: 'absolute',
      inset: '0',
      pointerEvents: 'none',
      background: 'linear-gradient(180deg, rgba(255,255,255,0.06) 0%, rgba(0,0,0,0) 18%, rgba(0,0,0,0) 68%, rgba(6,9,16,0.82) 100%)',
    });
    tile.appendChild(scrim);

    // Minimal glass label inside each tile
    const labelBar = el('div', '', `
      <div style="display:flex;align-items:center;gap:10px;">
        <span style="width:9px;height:9px;border-radius:50%;background:${spec.color};box-shadow:0 0 12px ${spec.color};"></span>
        <span style="font-size:20px;font-weight:700;color:#FFFFFF;letter-spacing:-0.015em;">${spec.title}</span>
      </div>
      <span style="font-family:var(--font-mono);font-size:12px;font-weight:700;letter-spacing:0.08em;color:${spec.color};background:${spec.color}1F;border:1px solid ${spec.color}55;padding:4px 10px;border-radius:9999px;">${spec.tag}</span>
    `);
    Object.assign(labelBar.style, {
      position: 'absolute',
      left: '16px',
      right: '16px',
      bottom: '14px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '10px 16px',
      borderRadius: '14px',
      background: 'rgba(10, 14, 24, 0.72)',
      border: '1px solid rgba(255, 255, 255, 0.14)',
      backdropFilter: 'blur(14px)',
    });
    tile.appendChild(labelBar);

    mosaicGrid.appendChild(tile);
    return { tile, ...spec };
  });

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

  // Entry header above sandbox
  const entryHeader = el('div', '', '');
  Object.assign(entryHeader.style, {
    position: 'absolute',
    left: '0',
    right: '0',
    top: '36px',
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

  // ------------------------------------------------------------------ 4. Keynote Lower-Third Pills (Full-bleed shots only)
  const lowerSpecs = [
    {
      a: st('A4_02') - 0.1,
      b: st('A4_03') - 0.12,
      icon: GOOGLE_ICONS.webgl,
      accent: '#4285F4',
      title: 'Paper Figures → 3D Stage',
      sub: 'FLAT PDF FIGURES LIFTED INTO LIVE WEBGL SPACE',
    },
    {
      a: st('A4_03') - 0.05,
      b: tMosaicIn - 0.12,
      icon: GOOGLE_ICONS.sparkle,
      accent: '#34A853',
      title: 'Fast & Slow Dual Loops',
      sub: 'SECONDS ON YARDSTICK · HOURS ON TRUE EVALUATION',
    },
    {
      a: st('A4_06') - 0.05,
      b: tSummary - 0.12,
      icon: GOOGLE_ICONS.check,
      accent: '#4285F4',
      title: '17-Board Verified Results Wall',
      sub: 'PROVENANCE-LOCKED BENCHMARKS & ABLATIONS',
    },
    {
      a: tSummary,
      b: tEnd - 0.25,
      icon: GOOGLE_ICONS.antigravity,
      accent: '#8AB4F8',
      title: '12 Visual Modules · 3 WebGL Stages',
      sub: 'EVERY FRAME LOCKED TO THE SPOKEN WORD',
    },
  ];

  const lowerEls = lowerSpecs.map((spec) => {
    const pill = el('div', 'kf-lower-third', `
      <div style="width:42px;height:42px;border-radius:12px;display:flex;align-items:center;justify-content:center;background:${spec.accent}24;border:1px solid ${spec.accent}66;color:${spec.accent};flex-shrink:0;">
        ${spec.icon}
      </div>
      <div style="display:flex;flex-direction:column;gap:3px;">
        <div class="kf-lower-third-title">${spec.title}</div>
        <div class="kf-lower-third-sub">${spec.sub}</div>
      </div>
    `);
    pill.style.opacity = '0';
    pill.style.willChange = 'transform, opacity';
    layer.appendChild(pill);
    return { pill, ...spec };
  });

  // ------------------------------------------------------------------ 5. Floating Verified Metric Chips (A4_06)
  const metricStack = el('div', '', '');
  Object.assign(metricStack.style, {
    position: 'absolute',
    right: '64px',
    top: '116px',
    display: 'flex',
    flexDirection: 'column',
    gap: '14px',
    pointerEvents: 'none',
  });
  layer.appendChild(metricStack);

  const metricSpecs = [
    { t0: tMet1, val: '15.02×', label: 'SWE-fficiency Speedup', color: '#4285F4' },
    { t0: tMet2, val: '1.92×', label: 'vLLM Serving Gain', color: '#34A853' },
    { t0: tMet3, val: '+6.31%', label: 'CPU Microarchitecture IPC', color: '#9B72CB' },
  ];

  const metricEls = metricSpecs.map((m) => {
    const card = el('div', '', `
      <div style="width:6px;height:44px;border-radius:4px;background:${m.color};box-shadow:0 0 16px ${m.color};flex-shrink:0;"></div>
      <div style="display:flex;flex-direction:column;gap:2px;">
        <div class="kf-tabular" style="font-size:32px;font-weight:800;line-height:1;color:#FFFFFF;letter-spacing:-0.02em;">${m.val}</div>
        <div style="font-size:15px;font-weight:600;color:#CBD5E1;">${m.label}</div>
      </div>
    `);
    Object.assign(card.style, {
      display: 'flex',
      alignItems: 'center',
      gap: '16px',
      padding: '14px 24px 14px 18px',
      borderRadius: '18px',
      background: 'rgba(10, 14, 24, 0.80)',
      border: `1px solid ${m.color}55`,
      backdropFilter: 'blur(18px)',
      boxShadow: '0 16px 40px rgba(0, 0, 0, 0.45)',
      opacity: '0',
      willChange: 'transform, opacity',
    });
    metricStack.appendChild(card);
    return { card, ...m };
  });

  // ------------------------------------------------------------------ 6. SFX
  sfx(st('A4_01'), 'whoosh_soft', -10);
  sfx(tZoom0 + 0.15, 'reveal_shimmer', -10);
  sfx(tMosaicIn, 'whoosh_soft', -10);
  sfx(tMosaicVllm, 'glass_tick', -12);
  sfx(tResultsIn, 'whoosh_soft', -10);
  sfx(tMet1, 'ui_pop_soft', -10);
  sfx(tMet2, 'ui_pop_soft', -10);
  sfx(tMet3, 'ui_pop_soft', -10);
  sfx(tSummary, 'glass_tick', -10);

  // ------------------------------------------------------------------ 7. Deterministic Frame Updater
  on((t) => {
    if (t < tStart - 0.1 || t > tEnd + 0.1) {
      layer.style.opacity = '0';
      return;
    }

    const actEnv = env(t, tStart, tEnd, 0.45, 0.55);
    layer.style.opacity = actEnv.toFixed(4);

    // 1. Sandbox entry & glass zoom-through
    const uIn = easeOutExpo(p(t, tStart, tStart + 0.9));
    const uZoom = easeInOutCubic(p(t, tZoom0, tZoom1));
    const devOp = clamp(uIn, 0, 1) * (1 - p(t, tZoom0 + 0.35, tZoom1));

    sandbox.setTransform({
      x: 0,
      y: lerp(42, 16, uIn) + lerp(0, -18, uZoom),
      scale: lerp(0.86, 0.94, uIn) + lerp(0, 0.62, uZoom),
      rx: lerp(12, 5, uIn) * (1 - uZoom),
      ry: lerp(-8, -3, uIn) * (1 - uZoom),
      rz: 0,
      opacity: devOp,
    });

    const headOp = env(t, tStart + 0.15, tZoom0 + 0.45, 0.4, 0.35);
    entryHeader.style.opacity = headOp.toFixed(4);
    entryHeader.style.transform = `translateY(${lerp(-18, 0, easeOutCubic(p(t, tStart + 0.15, tStart + 0.7))).toFixed(1)}px)`;

    // 2. Full-bleed hero reel (active during A4_02-A4_03 AND A4_06-A4_07)
    const opLoops = p(t, tZoom0, tZoom1) * (1 - p(t, tMosaicIn, tMosaicIn + 0.55));
    const opResults = p(t, tResultsIn, tResultsIn + 0.6);
    const reelOp = clamp(Math.max(opLoops, opResults), 0, 1);
    reel.style.opacity = reelOp.toFixed(4);

    wLoops.style.opacity = opLoops.toFixed(4);
    if (opLoops > 0.002) {
      cLoops.seek(t, tZoom0);
      const sc = lerp(1.01, 1.05, p(t, tZoom0, tMosaicIn + 0.55));
      wLoops.style.transform = `scale(${sc.toFixed(4)})`;
    }

    // Floating Paper->3D inset card during A4_02
    const pipOp = env(t, st('A4_02') + 0.1, st('A4_03') + 0.4, 0.4, 0.45) * opLoops;
    hookPip.style.opacity = pipOp.toFixed(4);
    if (pipOp > 0.002) {
      cHookPip.seek(t, st('A4_02'));
      const uPip = easeOutExpo(p(t, st('A4_02') + 0.1, st('A4_02') + 0.75));
      hookPip.style.transform = `translate3d(${lerp(42, 0, uPip).toFixed(1)}px, ${lerp(-14, 0, uPip).toFixed(1)}px, 0) scale(${lerp(0.92, 1.0, uPip).toFixed(4)})`;
    }

    wResults.style.opacity = opResults.toFixed(4);
    if (opResults > 0.002) {
      cResults.seek(t, tResultsIn);
      const uResZoom = easeOutExpo(p(t, tResultsIn, tResultsIn + 0.75));
      const sc = lerp(1.12, 1.0, uResZoom) + lerp(0, 0.045, p(t, tResultsIn + 0.75, tEnd));
      wResults.style.transform = `scale(${sc.toFixed(4)})`;
    }

    // Top-left live telemetry pill (full-bleed moments only)
    const tagOp = Math.max(
      env(t, tZoom1 - 0.1, tMosaicIn + 0.1, 0.4, 0.35),
      env(t, tResultsIn + 0.15, tEnd - 0.2, 0.4, 0.4)
    );
    liveTag.style.opacity = tagOp.toFixed(4);

    // 3. Simultaneous 2x2 Glass Bento Motion Mosaic (A4_04 - A4_05)
    const uMosIn = easeOutExpo(p(t, tMosaicIn, tMosaicIn + 0.7));
    const uMosOut = easeInOutCubic(p(t, tResultsIn - 0.05, tResultsIn + 0.6));
    const mosOp = clamp(uMosIn, 0, 1) * (1 - uMosOut);
    mosaicStage.style.opacity = mosOp.toFixed(4);

    if (mosOp > 0.002) {
      // Smooth 3D keynote orbit across the 2x2 wall, then zoom directly toward bottom-right (Results tile)
      const uPan = p(t, tMosaicIn, tResultsIn);
      const rx = lerp(7, 3.2, uMosIn) * (1 - uMosOut);
      const ry = lerp(-4.5, 4.0, uPan) * (1 - uMosOut);
      const baseSc = lerp(0.90, 1.0, uMosIn);
      const zoomSc = lerp(1.0, 1.88, uMosOut);
      const tx = lerp(0, -430, uMosOut);
      const ty = lerp(24, 0, uMosIn) + lerp(0, -210, uMosOut);
      mosaicGrid.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${(baseSc * zoomSc).toFixed(4)}) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;

      // Spotlight weights: Fleet during A4_04, vLLM during A4_05
      const spotFleet = env(t, st('A4_04') - 0.1, tMosaicVllm + 0.2, 0.35, 0.35);
      const spotVllm = env(t, tMosaicVllm, tResultsIn + 0.05, 0.35, 0.3);

      for (const item of mosaicTiles) {
        // ALL 4 real 30fps ClipPlayers advance simultaneously!
        item.player.seek(t, tMosaicIn - item.offset);

        const spot = item.key === 'fleet3d' ? spotFleet : item.key === 'vllm3d' ? spotVllm : 0;
        const tileSc = 1.0 + spot * 0.026;
        item.tile.style.transform = `scale(${tileSc.toFixed(4)}) translateZ(${(spot * 24).toFixed(1)}px)`;
        if (spot > 0.02) {
          item.tile.style.borderColor = item.color;
          item.tile.style.boxShadow = `0 28px 70px rgba(0, 0, 0, 0.62), 0 0 ${(32 * spot).toFixed(0)}px ${item.color}66, inset 0 1px 0 rgba(255, 255, 255, 0.35)`;
        } else {
          item.tile.style.borderColor = 'rgba(255, 255, 255, 0.16)';
          item.tile.style.boxShadow = '0 22px 54px rgba(0, 0, 0, 0.52), inset 0 1px 0 rgba(255, 255, 255, 0.18)';
        }
      }
    }

    // 4. Keynote lower-third pills
    for (const item of lowerEls) {
      const o = env(t, item.a, item.b, 0.35, 0.3);
      item.pill.style.opacity = o.toFixed(4);
      if (o > 0.002) {
        const uSlide = easeOutCubic(p(t, item.a, item.a + 0.45));
        item.pill.style.transform = `translate3d(${lerp(-24, 0, uSlide).toFixed(1)}px, 0, 0)`;
      }
    }

    // 5. Floating metric callout chips (A4_06 -> end of A4_07)
    for (const m of metricEls) {
      const o = env(t, m.t0, tEnd - 0.3, 0.3, 0.4);
      m.card.style.opacity = o.toFixed(4);
      if (o > 0.002) {
        const uPop = spring(p(t, m.t0, m.t0 + 0.55));
        const tx = lerp(36, 0, clamp(uPop, 0, 1.08));
        const sc = lerp(0.88, 1.0, clamp(uPop, 0, 1.06));
        m.card.style.transform = `translate3d(${tx.toFixed(1)}px, 0, 0) scale(${sc.toFixed(4)})`;
      }
    }
  });
}
