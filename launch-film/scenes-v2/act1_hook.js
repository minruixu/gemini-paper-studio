// Act 1 V2 (A1_01..A1_03): Instant Radiant Gemini Starburst + 4-Clip 3D Orbiting Carousel + Gemini Paper Studio Hero
// 100% pure English, zero fade-to-black, Frame 0 instantly alive.

export default function act1(ctx) {
  const {
    addLayer, el, badge, GOOGLE_ICONS, ClipPlayer, DeviceFrame, LoupeZoom,
    on, st, en, at, sfx, clamp, lerp, p, easeOutCubic, easeInOutCubic, easeOutExpo, spring, env,
  } = ctx;

  const tA1End = en('A1_01');
  const tA2 = st('A1_02');
  const tA3 = st('A1_03');
  const tActEnd = (st('A2_01') || (en('A1_03') + 0.4)) + 0.55; // 0.55s overlap with Act 2 (zero black gap)

  const layer = addLayer('act1-v2-hook', 10);

  // =========================================================================
  // FRAME 0: Radiant Gemini Starburst + Dual Rotating Halo Rings
  // =========================================================================
  const burst = el('div', '', '');
  burst.style.cssText = `
    position:absolute;left:50%;top:44%;width:1420px;height:900px;
    transform:translate(-50%,-50%);border-radius:50%;
    background:radial-gradient(closest-side, rgba(66,133,244,0.42), rgba(155,114,203,0.24) 44%, rgba(217,101,112,0.10) 70%, transparent 100%);
    filter:blur(56px);pointer-events:none;
  `;
  layer.appendChild(burst);

  const rings = el('div', '', `
    <svg width="520" height="520" viewBox="0 0 520 520" fill="none">
      <circle cx="260" cy="260" r="236" stroke="url(#a1v2-r1)" stroke-width="1.6" stroke-dasharray="10 14" opacity="0.6"/>
      <circle cx="260" cy="260" r="168" stroke="url(#a1v2-r2)" stroke-width="1.4" stroke-dasharray="4 10" opacity="0.72"/>
      <circle cx="260" cy="260" r="108" stroke="rgba(255,255,255,0.22)" stroke-width="1.2"/>
      <defs>
        <linearGradient id="a1v2-r1" x1="20" y1="20" x2="500" y2="500" gradientUnits="userSpaceOnUse">
          <stop stop-color="#4285F4"/><stop offset="0.5" stop-color="#9B72CB"/><stop offset="1" stop-color="#D96570"/>
        </linearGradient>
        <linearGradient id="a1v2-r2" x1="500" y1="40" x2="40" y2="480" gradientUnits="userSpaceOnUse">
          <stop stop-color="#34A853"/><stop offset="0.5" stop-color="#4285F4"/><stop offset="1" stop-color="#FBBC04"/>
        </linearGradient>
      </defs>
    </svg>
  `);
  rings.style.cssText = 'position:absolute;left:50%;top:210px;width:520px;height:520px;margin-left:-260px;margin-top:-260px;pointer-events:none;';
  layer.appendChild(rings);

  const emblem = el('div', '', GOOGLE_ICONS.gemini);
  emblem.style.cssText = `
    position:absolute;left:50%;top:210px;width:112px;height:112px;margin-left:-56px;margin-top:-56px;
    filter:drop-shadow(0 0 42px rgba(155,114,203,0.9)) drop-shadow(0 0 18px rgba(66,133,244,0.8));
    pointer-events:none;
  `;
  layer.appendChild(emblem);

  // Kinetic Headline (fully visible at Frame 0!)
  const heroText = el('div', '', '');
  heroText.style.cssText = `
    position:absolute;left:0;right:0;top:292px;text-align:center;
    display:flex;flex-direction:column;align-items:center;gap:16px;pointer-events:none;z-index:18;
  `;
  const eyebrow = badge('sparkle', 'GOOGLE AI SUITE · AUTONOMOUS SCIENTIFIC CINEMA', 'blue');
  const h1 = el('h1', 'kf-headline', `
    <span style="display:block;">From any paper.</span>
    <span class="a1v2-grad" style="display:block;margin-top:8px;background:linear-gradient(90deg,#FFFFFF 0%,#8AB4F8 20%,#4285F4 42%,#9B72CB 62%,#D96570 82%,#FFFFFF 100%);background-size:230% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;">To a cinema-grade explainer.</span>
  `);
  h1.style.fontSize = '88px';
  const gradLine = h1.querySelector('.a1v2-grad');
  heroText.append(eyebrow, h1);
  layer.appendChild(heroText);

  // =========================================================================
  // 3D ORBITING CAROUSEL: 4 Live 30fps ClipPlayer Glass Cards around a Glowing PDF
  // =========================================================================
  const orbitStage = el('div', '', '');
  orbitStage.style.cssText = 'position:absolute;inset:0;perspective:2200px;pointer-events:none;z-index:12;';
  layer.appendChild(orbitStage);

  // Center glowing PDF card
  const pdfCenter = el('div', 'kf-light-card', `
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
      <span style="font-family:var(--font-mono);font-size:12px;font-weight:800;color:#1A73E8;">arXiv:2610.17184</span>
      <span style="padding:2px 9px;border-radius:999px;background:#E8F0FE;color:#1A73E8;font-size:11px;font-weight:700;">35 PAGES</span>
    </div>
    <div style="font-family:var(--font-serif);font-size:18px;font-weight:700;line-height:1.22;color:#111827;margin-bottom:8px;">
      DuoDiscover: Scaling Autonomous Discovery Beyond the Evaluation Bottleneck
    </div>
    <div style="font-size:11px;color:#5F6368;margin-bottom:12px;">Google · UC Berkeley · Stanford</div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
      <div style="height:56px;border-radius:8px;background:linear-gradient(135deg,#DBEAFE,#EDE9FE);display:flex;align-items:center;justify-content:center;font-family:var(--font-mono);font-size:11px;font-weight:700;color:#1E40AF;">FIG 2 · 3D</div>
      <div style="height:56px;border-radius:8px;background:linear-gradient(135deg,#DCFCE7,#FEF3C7);display:flex;align-items:center;justify-content:center;font-family:var(--font-mono);font-size:11px;font-weight:700;color:#166534;">14/14 FACTS</div>
    </div>
  `);
  pdfCenter.style.cssText = `
    position:absolute;left:50%;top:640px;width:280px;height:240px;margin-left:-140px;margin-top:-120px;
    padding:18px;border-radius:18px;z-index:10;
    box-shadow:0 30px 70px rgba(0,0,0,0.65), 0 0 42px rgba(66,133,244,0.35), 0 0 0 1px rgba(255,255,255,0.9);
  `;
  orbitStage.appendChild(pdfCenter);

  const ORBIT_CLIPS = [
    { name: 'hook', frames: 180, label: 'Computing Stack', tone: 'blue', accent: '#4285F4', angle0: -Math.PI * 0.82 },
    { name: 'loops3d', frames: 360, label: '3D Dual Loops', tone: 'gemini', accent: '#9B72CB', angle0: -Math.PI * 0.18 },
    { name: 'fidelity3d', frames: 240, label: 'Fidelity Chamber', tone: 'amber', accent: '#FBBC04', angle0: Math.PI * 0.25 },
    { name: 'results', frames: 300, label: '17-Board Results', tone: 'green', accent: '#34A853', angle0: Math.PI * 0.78 },
  ];

  const orbitNodes = ORBIT_CLIPS.map((cfg) => {
    const card = el('div', 'kf-glass-card', '');
    card.style.cssText = `
      position:absolute;left:50%;top:640px;width:430px;height:256px;margin-left:-215px;margin-top:-128px;
      overflow:hidden;border-radius:20px;border:1.5px solid ${cfg.accent}99;
      box-shadow:0 28px 64px rgba(0,0,0,0.62), 0 0 32px ${cfg.accent}33;
      transform-style:preserve-3d;
    `;
    const player = new ClipPlayer(cfg.name, { frames: cfg.frames, fps: 30, loop: true });
    card.appendChild(player.el);
    const pillWrap = el('div', '', '');
    pillWrap.style.cssText = 'position:absolute;left:14px;top:14px;z-index:5;';
    pillWrap.appendChild(badge('play', cfg.label, cfg.tone));
    card.appendChild(pillWrap);
    orbitStage.appendChild(card);
    return { card, player, cfg };
  });

  // =========================================================================
  // PHASE 2 (A1_02..A1_03): Gemini Paper Studio Hero DeviceFrame + Input Chips + Macro Loupe
  // =========================================================================
  const studioHeader = el('div', '', '');
  studioHeader.style.cssText = `
    position:absolute;left:0;right:0;top:46px;display:flex;align-items:center;justify-content:center;gap:18px;
    pointer-events:none;z-index:26;
  `;
  const studioLogo = el('div', '', GOOGLE_ICONS.gemini);
  studioLogo.style.cssText = 'width:46px;height:46px;filter:drop-shadow(0 0 22px rgba(155,114,203,0.8));';
  const studioTitle = el('div', '', '<span style="font-size:44px;font-weight:780;letter-spacing:-0.03em;color:#FFFFFF;">Gemini Paper Studio</span>');
  const studioPill = badge('gemini', 'Powered by Google AI Suite', 'gemini');
  studioHeader.append(studioLogo, studioTitle, studioPill);
  layer.appendChild(studioHeader);

  const heroFrame = new DeviceFrame({
    url: 'geminipaper.studio/?run=duodiscover-en-2610.17184',
    theme: 'light',
    width: 1420,
    height: 750,
  });
  heroFrame.setImage('/lf/ui/ui_ingest.png', 'Gemini Paper Studio live workbench');
  heroFrame.wrap.style.zIndex = '20';
  layer.appendChild(heroFrame.wrap);

  // Input chips on left edge
  const inputDock = el('div', '', '');
  inputDock.style.cssText = 'position:absolute;left:54px;top:248px;display:flex;flex-direction:column;gap:14px;z-index:28;pointer-events:none;';
  const chipPdf = badge('paper', 'Drop a Local PDF', 'light');
  const chipArxiv = badge('antigravity', 'Paste an arXiv ID', 'blue');
  const chipTitle = badge('sparkle', 'Or Any Paper Title', 'gemini');
  [chipPdf, chipArxiv, chipTitle].forEach((c) => {
    c.style.boxShadow = '0 16px 38px rgba(0,0,0,0.48)';
    inputDock.appendChild(c);
  });
  layer.appendChild(inputDock);

  // Macro LoupeZoom spotlighting the 6-stage Google AI pipeline rail on A1_03
  const railLoupe = new LoupeZoom({
    src: '/lf/ui/ui_ingest.png',
    focusX: 0.16,
    focusY: 0.50,
    zoom: 2.15,
    width: 520,
    height: 360,
    label: '6-STAGE GOOGLE AI PIPELINE · LIVE TELEMETRY',
    accent: '#4285F4',
  });
  railLoupe.el.style.cssText += 'position:absolute;right:56px;bottom:136px;z-index:28;';
  layer.appendChild(railLoupe.el);

  // Cues
  const tShimmer = at('A1_01', 'cinema');
  const tHero = at('A1_02', 'Gemini');
  const tPdf = at('A1_03', 'PDF');
  const tArxiv = at('A1_03', 'arXiv');
  const tTitle = at('A1_03', 'title');
  const tVerified = at('A1_03', 'verified');

  // SFX accents
  sfx(0.02, 'boom_sub', -7);
  sfx(tShimmer, 'reveal_shimmer', -6);
  sfx(tHero, 'whoosh_soft', -7);
  sfx(tPdf, 'glass_tick', -9);
  sfx(tArxiv, 'glass_tick', -9);
  sfx(tTitle, 'glass_tick', -9);
  sfx(tVerified, 'lock_in', -8);

  on((t) => {
    const actVis = env(t, 0, tActEnd, 0, 0.55); // Frame 0 = 1.0 opacity immediately!
    layer.style.opacity = String(actVis);
    if (actVis <= 0) return;

    const handoffOut = easeInOutCubic(p(t, tActEnd - 0.55, tActEnd));
    const heroSwitch = easeInOutCubic(p(t, tHero - 0.15, tHero + 0.55));
    const openVis = 1 - heroSwitch;

    // 1. Radiant Starburst + Headline (alive from t = 0.00s!)
    burst.style.opacity = String(lerp(1.0, 0.42, heroSwitch));
    burst.style.transform = `translate(-50%,-50%) scale(${(1.02 + 0.08 * Math.sin(t * 1.4)).toFixed(4)})`;

    const emScale = lerp(1.08, 1.0, easeOutCubic(p(t, 0, 0.8))) * lerp(1, 0.55, heroSwitch);
    emblem.style.opacity = String(openVis);
    emblem.style.transform = `translateY(${lerp(0, -100, heroSwitch).toFixed(1)}px) scale(${emScale.toFixed(4)}) rotate(${(t * 14).toFixed(1)}deg)`;

    rings.style.opacity = String(openVis * 0.92);
    rings.style.transform = `scale(${lerp(0.95, 1.12, p(t, 0, tHero)).toFixed(4)}) rotate(${(-t * 16).toFixed(1)}deg)`;

    heroText.style.opacity = String(openVis);
    heroText.style.transform = `translateY(${lerp(0, -90, heroSwitch).toFixed(1)}px) scale(${lerp(1, 0.88, heroSwitch).toFixed(4)})`;

    const sh = easeInOutCubic(p(t, tShimmer - 0.1, tA1End + 0.25));
    gradLine.style.backgroundPosition = `${lerp(100, 0, sh).toFixed(1)}% 0`;

    // 2. 4-Clip 3D Orbiting Carousel (already visible and rotating from t = 0.00s!)
    orbitStage.style.opacity = String(openVis);
    if (openVis > 0.001) {
      const spread = lerp(0.86, 1.0, easeOutExpo(p(t, 0, 1.2)));
      const flyOut = lerp(1.0, 1.45, heroSwitch);
      const pdfRy = Math.sin(t * 1.2) * 8;
      pdfCenter.style.transform = `scale(${(spread * lerp(1, 0.72, heroSwitch)).toFixed(4)}) rotateX(8deg) rotateY(${pdfRy.toFixed(2)}deg)`;

      orbitNodes.forEach(({ card, player, cfg }) => {
        const ang = cfg.angle0 + t * 0.38;
        const rx = 640 * spread * flyOut;
        const ry = 128 * spread;
        const x = Math.cos(ang) * rx;
        const y = Math.sin(ang) * ry;
        const depth = (Math.sin(ang) + 1) * 0.5; // 0 = back, 1 = front
        const sc = lerp(0.76, 1.04, depth);
        const rotY = -Math.cos(ang) * 18;
        card.style.zIndex = String(Math.round(depth * 20));
        card.style.opacity = String(lerp(0.68, 1.0, depth));
        card.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${sc.toFixed(4)}) rotateY(${rotY.toFixed(2)}deg) rotateX(4deg)`;
        player.seek(t, 0);
      });
    }

    // 3. Gemini Paper Studio Hero DeviceFrame (A1_02..A1_03)
    const heroIn = easeOutExpo(p(t, tHero - 0.05, tHero + 0.95));
    const heroOp = p(t, tHero - 0.1, tHero + 0.35);
    studioHeader.style.opacity = String(heroOp * (1 - handoffOut));
    studioHeader.style.transform = `translateY(${lerp(-24, 0, heroIn).toFixed(1)}px)`;

    const drift = p(t, tHero + 0.6, tActEnd);
    heroFrame.setTransform({
      x: lerp(0, -14, drift),
      y: lerp(150, 44, heroIn) + lerp(0, -12, drift),
      scale: lerp(0.74, 0.93, heroIn) + lerp(0, 0.06, drift) + lerp(0, 0.12, handoffOut),
      rx: lerp(16, 4, heroIn) * (1 - handoffOut),
      ry: lerp(-14, -2.5, heroIn) + lerp(0, 3, drift),
      opacity: heroOp * (1 - handoffOut * 0.85),
    });

    // 4. Input Chips + Macro LoupeZoom (A1_03)
    const animChip = (node, tCue) => {
      const u = spring(p(t, tCue - 0.08, tCue + 0.5));
      const op = p(t, tCue - 0.1, tCue + 0.18) * (1 - handoffOut);
      node.style.opacity = String(op);
      node.style.transform = `translateX(${lerp(-48, 0, u).toFixed(1)}px) scale(${lerp(0.84, 1, u).toFixed(4)})`;
    };
    animChip(chipPdf, tPdf);
    animChip(chipArxiv, tArxiv);
    animChip(chipTitle, tTitle);

    const lU = spring(p(t, tVerified - 0.1, tVerified + 0.6));
    const lOp = p(t, tVerified - 0.12, tVerified + 0.22) * (1 - handoffOut);
    railLoupe.setFocus(0.15, lerp(0.32, 0.62, p(t, tVerified, tActEnd)), 2.15);
    railLoupe.setTransform({
      x: lerp(54, 0, lU),
      y: lerp(28, 0, lU),
      scale: lerp(0.86, 1, lU),
      rx: 3,
      ry: -6,
      opacity: lOp,
    });
  });
}
