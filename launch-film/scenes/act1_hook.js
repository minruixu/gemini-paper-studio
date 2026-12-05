// Act 1 (A1_01..A1_04): Cold Open & Gemini Paper Studio Hero
// Pure English, deterministic time-driven Google Keynote / DeepMind motion choreography.

export default function act1(ctx) {
  const {
    addLayer, el, badge, GOOGLE_ICONS, ClipPlayer, DeviceFrame,
    on, st, en, at, sfx, clamp, lerp, p, easeOutCubic, easeInOutCubic, easeOutExpo, spring, env,
  } = ctx;

  const tStart = 0;
  const tA1End = en('A1_01');
  const tA2 = st('A1_02');
  const tA3 = st('A1_03');
  const tA4 = st('A1_04');
  const tActEnd = st('A2_01') || (en('A1_04') + 0.55);

  const layer = addLayer('act1-hook', 10);

  // Radial Gemini burst glow behind the cold open
  const burst = el('div', '', '');
  burst.style.cssText = `
    position:absolute;left:50%;top:42%;width:1200px;height:800px;
    transform:translate(-50%,-50%);border-radius:50%;
    background:radial-gradient(closest-side, rgba(66,133,244,0.34), rgba(155,114,203,0.18) 48%, rgba(217,101,112,0.06) 72%, transparent 100%);
    filter:blur(48px);pointer-events:none;
  `;
  layer.appendChild(burst);

  // Subtle orbital ring behind the Gemini sparkle
  const ringWrap = el('div', '', `
    <svg width="360" height="360" viewBox="0 0 360 360" fill="none">
      <circle cx="180" cy="180" r="132" stroke="url(#a1-ring)" stroke-width="1.5" stroke-dasharray="6 10" opacity="0.55"/>
      <circle cx="180" cy="180" r="92" stroke="rgba(138,180,248,0.28)" stroke-width="1"/>
      <defs>
        <linearGradient id="a1-ring" x1="40" y1="40" x2="320" y2="320" gradientUnits="userSpaceOnUse">
          <stop stop-color="#4285F4"/><stop offset="0.5" stop-color="#9B72CB"/><stop offset="1" stop-color="#D96570"/>
        </linearGradient>
      </defs>
    </svg>
  `);
  ringWrap.style.cssText = 'position:absolute;left:50%;top:220px;width:360px;height:360px;margin-left:-180px;margin-top:-180px;pointer-events:none;';
  layer.appendChild(ringWrap);

  // Hero Gemini Sparkle Emblem
  const emblem = el('div', '', GOOGLE_ICONS.gemini);
  emblem.style.cssText = `
    position:absolute;left:50%;top:220px;width:96px;height:96px;margin-left:-48px;margin-top:-48px;
    filter:drop-shadow(0 0 32px rgba(155,114,203,0.75));pointer-events:none;
  `;
  layer.appendChild(emblem);

  // Cold-open Keynote Headline Block
  const heroText = el('div', '', '');
  heroText.style.cssText = `
    position:absolute;left:0;right:0;top:310px;text-align:center;
    display:flex;flex-direction:column;align-items:center;gap:18px;pointer-events:none;
  `;
  const eyebrow = badge('sparkle', 'GOOGLE AI SUITE · SCIENTIFIC FILM STUDIO', 'blue');
  const h1 = el('h1', 'kf-headline', `
    <span style="display:block;">From any paper.</span>
    <span class="a1-grad-line" style="display:block;margin-top:8px;background:linear-gradient(90deg,#FFFFFF 0%,#8AB4F8 22%,#4285F4 42%,#9B72CB 62%,#D96570 80%,#FFFFFF 100%);background-size:220% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;">To a cinema-grade explainer.</span>
  `);
  h1.style.fontSize = '84px';
  const gradLine = h1.querySelector('.a1-grad-line');
  const sub = el('p', 'kf-subhead', 'Autonomous, provenance-verified scientific cinema — built end-to-end with Google AI.');
  sub.style.maxWidth = '960px';
  heroText.append(eyebrow, h1, sub);
  layer.appendChild(heroText);

  // Phase 2 (A1_02): Floating PDF card + 2 live 30fps preview clip cards bursting outward
  const burstStage = el('div', '', '');
  burstStage.style.cssText = 'position:absolute;inset:0;perspective:2200px;pointer-events:none;';
  layer.appendChild(burstStage);

  // Connecting SVG laser rays
  const raysSvg = el('div', '', `
    <svg width="1920" height="1080" viewBox="0 0 1920 1080" fill="none">
      <path id="a1-ray-l" d="M840 600 C 700 580, 620 550, 520 535" stroke="url(#a1-lg)" stroke-width="2.5" stroke-dasharray="6 6" opacity="0.8"/>
      <path id="a1-ray-r" d="M1080 600 C 1220 580, 1300 550, 1400 535" stroke="url(#a1-rg)" stroke-width="2.5" stroke-dasharray="6 6" opacity="0.8"/>
      <defs>
        <linearGradient id="a1-lg" x1="840" y1="600" x2="520" y2="535" gradientUnits="userSpaceOnUse">
          <stop stop-color="#4285F4"/><stop offset="1" stop-color="#34A853"/>
        </linearGradient>
        <linearGradient id="a1-rg" x1="1080" y1="600" x2="1400" y2="535" gradientUnits="userSpaceOnUse">
          <stop stop-color="#9B72CB"/><stop offset="1" stop-color="#D96570"/>
        </linearGradient>
      </defs>
    </svg>
  `);
  raysSvg.style.cssText = 'position:absolute;inset:0;pointer-events:none;';
  burstStage.appendChild(raysSvg);

  // Left live 30fps preview card: clips/hook
  const clipLeftWrap = el('div', 'kf-glass-card', '');
  clipLeftWrap.style.cssText = `
    position:absolute;left:96px;top:370px;width:580px;height:356px;overflow:hidden;
    border:1px solid rgba(66,133,244,0.45);box-shadow:0 32px 80px rgba(0,0,0,0.6), 0 0 40px rgba(66,133,244,0.22);
    transform-style:preserve-3d;
  `;
  const clipHook = new ClipPlayer('hook', { frames: 180, fps: 30, loop: true });
  clipLeftWrap.appendChild(clipHook.el);
  const clipLeftTag = el('div', '', '');
  clipLeftTag.style.cssText = 'position:absolute;left:16px;top:16px;z-index:5;';
  clipLeftTag.appendChild(badge('play', '30fps Live Output · Computing Stack', 'blue'));
  clipLeftWrap.appendChild(clipLeftTag);
  burstStage.appendChild(clipLeftWrap);

  // Right live 30fps preview card: clips/loops3d
  const clipRightWrap = el('div', 'kf-glass-card', '');
  clipRightWrap.style.cssText = `
    position:absolute;right:96px;top:370px;width:580px;height:356px;overflow:hidden;
    border:1px solid rgba(155,114,203,0.5);box-shadow:0 32px 80px rgba(0,0,0,0.6), 0 0 40px rgba(155,114,203,0.25);
    transform-style:preserve-3d;
  `;
  const clipLoops = new ClipPlayer('loops3d', { frames: 360, fps: 30, loop: true });
  clipRightWrap.appendChild(clipLoops.el);
  const clipRightTag = el('div', '', '');
  clipRightTag.style.cssText = 'position:absolute;left:16px;top:16px;z-index:5;';
  clipRightTag.appendChild(badge('webgl', 'WebGL 3D Paper-as-Stage', 'gemini'));
  clipRightWrap.appendChild(clipRightTag);
  burstStage.appendChild(clipRightWrap);

  // Center floating Academic PDF card
  const pdfCard = el('div', 'kf-light-card', `
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;">
      <span style="font-family:var(--font-mono);font-size:13px;font-weight:700;color:#1A73E8;letter-spacing:0.08em;">arXiv:2610.17184</span>
      <span style="padding:3px 10px;border-radius:999px;background:#E8F0FE;color:#1A73E8;font-size:12px;font-weight:700;">PDF · 35 PAGES</span>
    </div>
    <div style="font-family:var(--font-serif);font-size:22px;font-weight:700;line-height:1.25;color:#111827;margin-bottom:10px;">
      DuoDiscover: Scaling Autonomous Discovery Beyond the Evaluation Bottleneck
    </div>
    <div style="font-size:13px;color:#5F6368;margin-bottom:16px;">Google · UC Berkeley · Stanford University</div>
    <div style="display:flex;flex-direction:column;gap:8px;">
      <div style="height:8px;width:96%;border-radius:4px;background:#E2E8F0;"></div>
      <div style="height:8px;width:88%;border-radius:4px;background:#E2E8F0;"></div>
      <div style="height:8px;width:92%;border-radius:4px;background:#DBEAFE;border:1px solid #93C5FD;"></div>
      <div style="height:8px;width:76%;border-radius:4px;background:#E2E8F0;"></div>
    </div>
    <div style="margin-top:16px;padding:12px;border-radius:12px;background:#F8FAFC;border:1px solid #E2E8F0;display:grid;grid-template-columns:1fr 1fr;gap:10px;">
      <div style="height:64px;border-radius:8px;background:linear-gradient(135deg,#DBEAFE,#EDE9FE);display:flex;align-items:center;justify-content:center;font-family:var(--font-mono);font-size:12px;font-weight:700;color:#1E40AF;">FIG 2 · LOOPS</div>
      <div style="height:64px;border-radius:8px;background:linear-gradient(135deg,#DCFCE7,#FEF3C7);display:flex;align-items:center;justify-content:center;font-family:var(--font-mono);font-size:12px;font-weight:700;color:#166534;">TABLE 1–6</div>
    </div>
  `);
  pdfCard.style.cssText = `
    position:absolute;left:50%;top:388px;width:360px;height:368px;margin-left:-180px;padding:22px;
    border-radius:20px;box-shadow:0 36px 90px rgba(0,0,0,0.65), 0 0 0 1px rgba(255,255,255,0.85);
    transform-style:preserve-3d;
  `;
  burstStage.appendChild(pdfCard);

  // Phase 3 (A1_03..A1_04): 3D-tilted Gemini Paper Studio Hero DeviceFrame
  const studioHeader = el('div', '', '');
  studioHeader.style.cssText = `
    position:absolute;left:0;right:0;top:52px;display:flex;align-items:center;justify-content:center;gap:18px;
    pointer-events:none;z-index:20;
  `;
  const studioLogo = el('div', '', GOOGLE_ICONS.gemini);
  studioLogo.style.cssText = 'width:44px;height:44px;filter:drop-shadow(0 0 18px rgba(155,114,203,0.65));';
  const studioTitle = el('div', '', '<span style="font-size:42px;font-weight:750;letter-spacing:-0.03em;color:#FFFFFF;">Gemini Paper Studio</span>');
  const studioPill = badge('gemini', 'Powered by Google AI Suite', 'gemini');
  studioHeader.append(studioLogo, studioTitle, studioPill);
  layer.appendChild(studioHeader);

  const heroFrame = new DeviceFrame({
    url: 'geminipaper.studio/?run=duodiscover-en-2610.17184',
    theme: 'light',
    width: 1420,
    height: 760,
  });
  heroFrame.setImage('/lf/ui/ui_ingest.png', 'Gemini Paper Studio live workbench');
  heroFrame.wrap.style.zIndex = '15';
  layer.appendChild(heroFrame.wrap);

  // Phase 4 (A1_04): Input chips on the left & Autonomous verification pill on the right
  const inputDock = el('div', '', '');
  inputDock.style.cssText = 'position:absolute;left:56px;top:240px;display:flex;flex-direction:column;gap:14px;z-index:25;pointer-events:none;';
  const chipPdf = badge('paper', 'Drop a Local PDF', 'light');
  const chipArxiv = badge('antigravity', 'Paste an arXiv ID', 'blue');
  const chipTitle = badge('sparkle', 'Or Any Paper Title', 'gemini');
  [chipPdf, chipArxiv, chipTitle].forEach((c) => {
    c.style.boxShadow = '0 16px 36px rgba(0,0,0,0.45)';
    inputDock.appendChild(c);
  });
  layer.appendChild(inputDock);

  const verifyCard = el('div', 'kf-glass-card', `
    <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;">
      <span style="width:10px;height:10px;border-radius:50%;background:#34A853;box-shadow:0 0 12px #34A853;"></span>
      <span style="font-family:var(--font-mono);font-size:13px;font-weight:700;letter-spacing:0.1em;color:#A8DAB5;">AUTONOMOUS PIPELINE</span>
    </div>
    <div style="font-size:24px;font-weight:700;color:#FFFFFF;line-height:1.25;">Broadcast-Ready Film</div>
    <div style="margin-top:8px;font-family:var(--font-mono);font-size:15px;color:#CBD5E1;">1920×1080 · 30fps · 100% Verified</div>
  `);
  verifyCard.style.cssText = 'position:absolute;right:56px;bottom:146px;padding:18px 24px;z-index:25;border-color:rgba(52,168,83,0.45);';
  layer.appendChild(verifyCard);

  // Cue timestamps
  const tShimmer = at('A1_01', 'cinema');
  const tBurst = at('A1_02', 'more');
  const tPdf = at('A1_04', 'PDF');
  const tArxiv = at('A1_04', 'arXiv');
  const tTitle = at('A1_04', 'title');
  const tAuto = at('A1_04', 'autonomous');

  // SFX accents
  sfx(0.02, 'boom_sub', -8);
  sfx(tShimmer, 'reveal_shimmer', -7);
  sfx(tBurst, 'whoosh_soft', -8);
  sfx(tA3, 'ui_pop_soft', -8);
  sfx(tPdf, 'glass_tick', -10);
  sfx(tArxiv, 'glass_tick', -10);
  sfx(tTitle, 'glass_tick', -10);
  sfx(tAuto, 'lock_in', -9);

  on((t) => {
    const actVis = env(t, tStart, tActEnd, 0, 0.5);
    layer.style.opacity = String(actVis);
    if (actVis <= 0) return;

    // 1. Cold Open Glow + Sparkle + Headline (visible across A1_01..A1_02, exits at A1_03)
    const openOut = easeInOutCubic(p(t, tA3 - 0.35, tA3 + 0.35));
    const openVis = 1 - openOut;
    const shiftUp = easeInOutCubic(p(t, tA2 - 0.1, tA2 + 0.65));

    burst.style.opacity = String(lerp(0.95, 0.45, openOut));
    burst.style.transform = `translate(-50%,-50%) scale(${(1 + 0.08 * Math.sin(t * 0.9)).toFixed(4)})`;

    const emScale = lerp(0.85, 1.0, spring(p(t, 0, 0.9))) * lerp(1, 0.62, shiftUp);
    emblem.style.opacity = String(openVis);
    emblem.style.transform = `translateY(${lerp(0, -110, shiftUp).toFixed(1)}px) scale(${emScale.toFixed(4)}) rotate(${(t * 10).toFixed(1)}deg)`;

    ringWrap.style.opacity = String(openVis * lerp(0.85, 0.25, shiftUp));
    ringWrap.style.transform = `translateY(${lerp(0, -110, shiftUp).toFixed(1)}px) scale(${lerp(0.92, 1.08, p(t, 0, tA2)).toFixed(4)}) rotate(${(-t * 14).toFixed(1)}deg)`;

    heroText.style.opacity = String(openVis);
    heroText.style.transform = `translateY(${lerp(0, -210, shiftUp).toFixed(1)}px) scale(${lerp(1.0, 0.72, shiftUp).toFixed(4)})`;
    sub.style.opacity = String(1 - easeOutCubic(p(t, tA2 - 0.15, tA2 + 0.3)));

    const sh = easeInOutCubic(p(t, tShimmer - 0.08, tA1End + 0.25));
    gradLine.style.backgroundPosition = `${lerp(100, 0, sh).toFixed(1)}% 0`;

    // 2. Floating PDF + Bursting 30fps Live Preview Cards (A1_02)
    const pdfIn = spring(p(t, tA2 - 0.05, tA2 + 0.75));
    const cardsVis = p(t, tA2 - 0.1, tA2 + 0.35) * (1 - openOut);
    burstStage.style.opacity = String(cardsVis);

    if (cardsVis > 0.001) {
      const pdfY = lerp(120, 0, pdfIn) + lerp(0, -40, openOut);
      const pdfRy = Math.sin((t - tA2) * 1.1) * 5;
      pdfCard.style.opacity = String(clamp(pdfIn));
      pdfCard.style.transform = `translate3d(0, ${pdfY.toFixed(1)}px, 0) scale(${lerp(0.82, 1, pdfIn).toFixed(4)}) rotateX(6deg) rotateY(${pdfRy.toFixed(2)}deg)`;

      const burstU = spring(p(t, tBurst - 0.12, tBurst + 0.85));
      const clipOp = clamp(p(t, tBurst - 0.15, tBurst + 0.25));
      raysSvg.style.opacity = String(clipOp * 0.9);

      clipLeftWrap.style.opacity = String(clipOp);
      clipLeftWrap.style.transform = `translate3d(${lerp(280, 0, burstU).toFixed(1)}px, ${lerp(30, 0, burstU).toFixed(1)}px, 0) scale(${lerp(0.62, 1, burstU).toFixed(4)}) rotateY(${lerp(28, 12, burstU).toFixed(2)}deg) rotateX(4deg)`;

      clipRightWrap.style.opacity = String(clipOp);
      clipRightWrap.style.transform = `translate3d(${lerp(-280, 0, burstU).toFixed(1)}px, ${lerp(30, 0, burstU).toFixed(1)}px, 0) scale(${lerp(0.62, 1, burstU).toFixed(4)}) rotateY(${lerp(-28, -12, burstU).toFixed(2)}deg) rotateX(4deg)`;

      clipHook.seek(t, tBurst - 0.15);
      clipLoops.seek(t, tBurst - 0.15);
    }

    // 3. Gemini Paper Studio Hero DeviceFrame (A1_03..A1_04)
    const heroIn = easeOutExpo(p(t, tA3 - 0.1, tA3 + 1.05));
    const heroOp = p(t, tA3 - 0.15, tA3 + 0.35);
    studioHeader.style.opacity = String(heroOp);
    studioHeader.style.transform = `translateY(${lerp(-24, 0, heroIn).toFixed(1)}px)`;

    const drift = p(t, tA3 + 0.8, tActEnd);
    heroFrame.setTransform({
      x: lerp(0, 18, drift),
      y: lerp(140, 44, heroIn) + lerp(0, -10, drift),
      scale: lerp(0.76, 0.93, heroIn) + lerp(0, 0.03, drift),
      rx: lerp(16, 4.5, heroIn) + lerp(0, -2, drift),
      ry: lerp(-14, -3, heroIn) + lerp(0, 2.5, drift),
      opacity: heroOp,
    });

    // 4. Input Chips + Verification Pill (A1_04)
    const animChip = (node, tCue) => {
      const u = spring(p(t, tCue - 0.08, tCue + 0.55));
      const op = p(t, tCue - 0.1, tCue + 0.2);
      node.style.opacity = String(op);
      node.style.transform = `translateX(${lerp(-44, 0, u).toFixed(1)}px) scale(${lerp(0.86, 1, u).toFixed(4)})`;
    };
    animChip(chipPdf, tPdf);
    animChip(chipArxiv, tArxiv);
    animChip(chipTitle, tTitle);

    const vU = spring(p(t, tAuto - 0.08, tAuto + 0.65));
    const vOp = p(t, tAuto - 0.1, tAuto + 0.25);
    verifyCard.style.opacity = String(vOp);
    verifyCard.style.transform = `translateY(${lerp(36, 0, vU).toFixed(1)}px) scale(${lerp(0.88, 1, vU).toFixed(4)})`;
  });
}
