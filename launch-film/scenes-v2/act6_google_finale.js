// Act 6 (V2 Showstopper): 3x3 Google AI Suite Glass Constellation -> Radiant Gemini Starburst -> Hero Lockup
// Zero fade-to-black overlap with Act 5; holds cleanly to the final frame.

export default function act(ctx) {
  const {
    addLayer, el, GOOGLE_ICONS,
    clamp, lerp, p, easeOutCubic, easeInOutCubic, easeOutExpo, spring, env,
    on, st, at, sfx, duration,
  } = ctx;

  const layer = addLayer('act6-v2-google-finale', 60);

  const tStart = st('A6_01') - 0.5;
  const tLock = st('A6_03') - 0.25;
  const tPaperIn = at('A6_03', 'Paper in', 0.46);
  const tCinemaOut = at('A6_03', 'Cinema out', 0.72);
  const tReady = st('A6_04') - 0.05;
  const tCli = at('A6_04', 'agy', 0.65);
  const tEnd = duration + 1.0;

  // ------------------------------------------------------------------ 1. 3x3 Google AI Suite Glass Constellation
  const bentoWrap = el('div', '', '');
  Object.assign(bentoWrap.style, {
    position: 'absolute',
    inset: '0',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    paddingTop: '48px',
    perspective: '2200px',
    opacity: '0',
    willChange: 'transform, opacity',
  });
  layer.appendChild(bentoWrap);

  const bentoHeader = el('div', '', `
    <div class="kf-eyebrow" style="margin-bottom:8px;text-align:center;">ONE UNIFIED CREATIVE STACK</div>
    <h2 class="kf-headline" style="font-size:56px;text-align:center;">Powered by the <span class="kf-grad-text">Google AI Suite</span></h2>
  `);
  bentoWrap.appendChild(bentoHeader);

  const grid = el('div', '', '');
  Object.assign(grid.style, {
    width: '1540px',
    marginTop: '34px',
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '22px',
    transformStyle: 'preserve-3d',
  });
  bentoWrap.appendChild(grid);

  const products = [
    { name: 'Gemini 4', role: 'Chief Director & Multi-Agent Swarm', icon: GOOGLE_ICONS.gemini, color: '#4285F4', cue: at('A6_02', 'Gemini 4', 0.02) },
    { name: 'Google Antigravity', role: 'Agentic Workspace & Live Studio', icon: GOOGLE_ICONS.antigravity, color: '#8AB4F8', cue: at('A6_02', 'Antigravity', 0.12) },
    { name: 'DeepMind Scientific Literature', role: 'Paper Finder · Curator · Citation Audit', icon: GOOGLE_ICONS.deepmind, color: '#34A853', cue: at('A6_02', 'DeepMind', 0.24) },
    { name: 'Gemini 3.8 Flash TTS', role: 'Paragraph-Level Expressive Lecture Voice', icon: GOOGLE_ICONS.tts, color: '#FBBC04', cue: at('A6_02', 'Flash TTS', 0.42) },
    { name: 'Vertex AI', role: 'Multimodal Gemini Review & Governance', icon: GOOGLE_ICONS.vertex, color: '#4285F4', cue: at('A6_02', 'Vertex AI', 0.56) },
    { name: 'Lyria', role: 'Adaptive Keynote & Lecture Soundtrack', icon: GOOGLE_ICONS.lyria, color: '#9B72CB', cue: at('A6_02', 'Lyria', 0.65) },
    { name: 'Nano Banana Pro', role: 'Keyframes & Editorial Visual Assets', icon: GOOGLE_ICONS.sparkle, color: '#D96570', cue: at('A6_02', 'Nano Banana', 0.74) },
    { name: 'Google Flow', role: 'Veo 3.1 & Omni 1.2 Motion Generation', icon: GOOGLE_ICONS.flow, color: '#34A853', cue: at('A6_02', 'Google Flow', 0.84) },
    { name: 'Google AI Ultra', role: 'Unified Creative AI Subscription', icon: GOOGLE_ICONS.ultra, color: '#FBBC04', cue: at('A6_02', 'AI Ultra', 0.92) },
  ];

  const tiles = products.map((prod, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const card = el('div', 'kf-glass-card', `
      <div style="display:flex;align-items:center;gap:18px;">
        <div class="bento-icon" style="width:54px;height:54px;border-radius:16px;display:flex;align-items:center;justify-content:center;background:${prod.color}22;border:1px solid ${prod.color}60;color:${prod.color};flex-shrink:0;">
          ${prod.icon}
        </div>
        <div style="display:flex;flex-direction:column;gap:4px;min-width:0;">
          <div style="font-size:23px;font-weight:700;color:#FFFFFF;letter-spacing:-0.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${prod.name}</div>
          <div style="font-size:15px;font-weight:500;color:#9AA0A6;line-height:1.3;">${prod.role}</div>
        </div>
      </div>
    `);
    Object.assign(card.style, {
      padding: '26px 28px',
      borderRadius: '22px',
      background: 'rgba(17, 22, 35, 0.74)',
      border: '1px solid rgba(255, 255, 255, 0.14)',
      opacity: '0',
      willChange: 'transform, opacity, border-color, box-shadow',
    });
    const iconEl = card.querySelector('.bento-icon svg');
    if (iconEl) {
      iconEl.style.width = '28px';
      iconEl.style.height = '28px';
    }
    grid.appendChild(card);
    return { card, prod, idx, dx: (1 - col) * 140, dy: (1 - row) * 90 };
  });

  // ------------------------------------------------------------------ 2. Radiant Starburst & Hero Lockup (A6_03 - A6_04)
  const heroWrap = el('div', '', '');
  Object.assign(heroWrap.style, {
    position: 'absolute',
    inset: '0',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: '82px',
    opacity: '0',
    willChange: 'transform, opacity',
  });
  layer.appendChild(heroWrap);

  // Expanding luminous shockwave ring on convergence
  const ring = el('div', '', '');
  Object.assign(ring.style, {
    position: 'absolute',
    width: '320px',
    height: '320px',
    borderRadius: '50%',
    border: '2px solid rgba(138, 180, 248, 0.55)',
    boxShadow: '0 0 60px rgba(66, 133, 244, 0.45), inset 0 0 40px rgba(155, 114, 203, 0.35)',
    pointerEvents: 'none',
    opacity: '0',
    willChange: 'transform, opacity',
  });
  heroWrap.appendChild(ring);

  // Radiant halo
  const halo = el('div', '', '');
  Object.assign(halo.style, {
    position: 'absolute',
    width: '760px',
    height: '760px',
    borderRadius: '50%',
    background: 'radial-gradient(circle, rgba(66,133,244,0.34) 0%, rgba(155,114,203,0.22) 38%, rgba(217,101,112,0.08) 65%, transparent 78%)',
    filter: 'blur(26px)',
    pointerEvents: 'none',
    willChange: 'transform, opacity',
  });
  heroWrap.appendChild(halo);

  // Large 4-point Gemini Starburst Emblem
  const emblem = el('div', '', `
    <svg width="92" height="92" viewBox="0 0 24 24" fill="none">
      <defs>
        <linearGradient id="lf-v2-finale-grad" x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#4285F4"/>
          <stop offset="50%" stop-color="#9B72CB"/>
          <stop offset="100%" stop-color="#D96570"/>
        </linearGradient>
      </defs>
      <path d="M12 1.2C12.9 7.4 16.6 11.1 22.8 12C16.6 12.9 12.9 16.6 12 22.8C11.1 16.6 7.4 12.9 1.2 12C7.4 11.1 11.1 7.4 12 1.2Z" fill="url(#lf-v2-finale-grad)"/>
    </svg>
  `);
  Object.assign(emblem.style, {
    position: 'relative',
    width: '112px',
    height: '112px',
    borderRadius: '30px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'rgba(17, 22, 35, 0.80)',
    border: '1.5px solid rgba(255, 255, 255, 0.25)',
    boxShadow: '0 28px 80px rgba(66, 133, 244, 0.42), inset 0 1px 0 rgba(255,255,255,0.25)',
    marginBottom: '28px',
    willChange: 'transform, opacity',
  });
  heroWrap.appendChild(emblem);

  // Giant Wordmark
  const wordmark = el('h1', 'kf-headline', `Gemini <span class="kf-grad-text">Paper Studio</span>`);
  Object.assign(wordmark.style, {
    position: 'relative',
    fontSize: '100px',
    fontWeight: '800',
    letterSpacing: '-0.04em',
    lineHeight: '1.04',
    marginBottom: '20px',
  });
  heroWrap.appendChild(wordmark);

  // Kinetic Tagline ("Paper in. Cinema out.")
  const tagline = el('div', '', '');
  Object.assign(tagline.style, {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    gap: '22px',
    fontSize: '46px',
    fontWeight: '600',
    letterSpacing: '-0.02em',
    marginBottom: '42px',
  });
  const tagPaper = el('span', '', 'Paper in.');
  tagPaper.style.color = '#F8FAFC';
  tagPaper.style.opacity = '0';
  const tagCinema = el('span', '', 'Cinema out.');
  tagCinema.style.color = '#8AB4F8';
  tagCinema.style.opacity = '0';
  tagline.appendChild(tagPaper);
  tagline.appendChild(tagCinema);
  heroWrap.appendChild(tagline);

  // Built with Google AI + Antigravity App + agy CLI pills
  const ctaRow = el('div', '', '');
  Object.assign(ctaRow.style, {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
    opacity: '0',
    willChange: 'transform, opacity',
  });

  const builtPill = el('div', 'kf-badge tone-light', `
    <span style="display:inline-flex;gap:5px;align-items:center;margin-right:4px;">
      <i style="width:9px;height:9px;border-radius:50%;background:#4285F4;display:inline-block;"></i>
      <i style="width:9px;height:9px;border-radius:50%;background:#EA4335;display:inline-block;"></i>
      <i style="width:9px;height:9px;border-radius:50%;background:#FBBC04;display:inline-block;"></i>
      <i style="width:9px;height:9px;border-radius:50%;background:#34A853;display:inline-block;"></i>
    </span>
    <span>Built with Google AI</span>
  `);
  builtPill.style.padding = '12px 24px';
  builtPill.style.fontSize = '19px';

  const agyAppPill = el('div', 'kf-badge tone-blue', `
    ${GOOGLE_ICONS.antigravity}
    <span>Google Antigravity App</span>
  `);
  agyAppPill.style.padding = '12px 24px';
  agyAppPill.style.fontSize = '19px';

  const cliPill = el('div', 'kf-badge tone-dark', `
    <span style="font-family:var(--font-mono);color:#34A853;font-weight:700;">$</span>
    <span style="font-family:var(--font-mono);color:#F8FAFC;font-weight:600;">agy · paper2video</span>
  `);
  cliPill.style.padding = '12px 24px';
  cliPill.style.fontSize = '19px';

  ctaRow.appendChild(builtPill);
  ctaRow.appendChild(agyAppPill);
  ctaRow.appendChild(cliPill);
  heroWrap.appendChild(ctaRow);

  // ------------------------------------------------------------------ 3. SFX
  sfx(st('A6_01'), 'whoosh_soft', -10);
  products.forEach((prod, i) => {
    if (i % 2 === 0) sfx(prod.cue, 'glass_tick', -14);
  });
  sfx(tLock, 'boom_sub', -11);
  sfx(tLock + 0.05, 'reveal_shimmer', -9);
  sfx(tCinemaOut, 'ui_pop_soft', -10);

  // ------------------------------------------------------------------ 4. Deterministic Frame Updater
  on((t) => {
    if (t < tStart - 0.1 || t > tEnd + 0.1) {
      layer.style.opacity = '0';
      return;
    }

    const actIn = p(t, tStart, tStart + 0.45);
    layer.style.opacity = actIn.toFixed(4);

    // 1. 3x3 Glass Constellation -> converges smoothly inward at tLock
    const uConv = easeInOutCubic(p(t, tLock - 0.12, tLock + 0.42));
    const bentoOp = actIn * (1 - uConv);
    bentoWrap.style.opacity = bentoOp.toFixed(4);

    if (bentoOp > 0.002) {
      const tiltY = lerp(-2.5, 2.5, p(t, tStart, tLock));
      grid.style.transform = `rotateX(3deg) rotateY(${tiltY.toFixed(2)}deg)`;

      for (const { card, prod, idx, dx, dy } of tiles) {
        const tEnter = st('A6_01') + 0.08 + idx * 0.11;
        const uEnter = easeOutExpo(p(t, tEnter, tEnter + 0.55));
        const uLit = easeOutCubic(p(t, prod.cue - 0.06, prod.cue + 0.25));
        const uPeak = env(t, prod.cue - 0.06, prod.cue + 0.95, 0.18, 0.5);

        const sc = (lerp(0.90, 1.0, uEnter) + uPeak * 0.042) * lerp(1.0, 0.65, uConv);
        const tx = lerp(0, dx, uConv);
        const ty = lerp(22, 0, uEnter) - uPeak * 5 + lerp(0, dy, uConv);
        card.style.opacity = uEnter.toFixed(4);
        card.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, ${(uPeak * 28).toFixed(1)}px) scale(${sc.toFixed(4)})`;

        if (uLit > 0.01) {
          const glowAlpha = Math.round((0.18 + 0.30 * uPeak) * 255).toString(16).padStart(2, '0');
          card.style.borderColor = prod.color;
          card.style.boxShadow = `0 20px 54px rgba(0,0,0,0.5), 0 0 ${(24 + 32 * uPeak).toFixed(0)}px ${prod.color}66, inset 0 1px 0 rgba(255,255,255,0.35)`;
          card.style.background = `linear-gradient(135deg, ${prod.color}${glowAlpha} 0%, rgba(17,22,35,0.88) 70%)`;
        } else {
          card.style.borderColor = 'rgba(255, 255, 255, 0.14)';
          card.style.boxShadow = '0 16px 40px rgba(0, 0, 0, 0.35)';
          card.style.background = 'rgba(17, 22, 35, 0.74)';
        }
      }
    }

    // 2. Radiant Starburst & Hero Lockup
    const uHero = easeOutExpo(p(t, tLock + 0.05, tLock + 0.9));
    heroWrap.style.opacity = uHero.toFixed(4);

    if (uHero > 0.002) {
      // Shockwave ring expands once on lockup
      const uRing = easeOutExpo(p(t, tLock + 0.05, tLock + 1.2));
      ring.style.opacity = ((1 - uRing) * 0.85 * uHero).toFixed(4);
      ring.style.transform = `scale(${lerp(0.35, 3.2, uRing).toFixed(4)})`;

      const breathe = 1 + 0.04 * Math.sin((t - tLock) * 1.6);
      halo.style.transform = `scale(${(lerp(0.6, 1.08, uHero) * breathe).toFixed(4)})`;
      halo.style.opacity = (0.9 * uHero).toFixed(4);

      const uEmblem = spring(p(t, tLock + 0.05, tLock + 0.85));
      const rot = lerp(-32, 0, clamp(uEmblem, 0, 1)) + (t - tLock) * 2.6;
      emblem.style.transform = `scale(${lerp(0.6, 1.0, clamp(uEmblem, 0, 1.06)).toFixed(4)}) rotate(${rot.toFixed(2)}deg)`;

      wordmark.style.transform = `translateY(${lerp(28, 0, uHero).toFixed(1)}px)`;

      // Kinetic tagline
      const uP = easeOutCubic(p(t, tPaperIn - 0.1, tPaperIn + 0.32));
      const uC = easeOutCubic(p(t, tCinemaOut - 0.1, tCinemaOut + 0.32));
      tagPaper.style.opacity = uP.toFixed(4);
      tagPaper.style.transform = `translateY(${lerp(18, 0, uP).toFixed(1)}px)`;
      tagCinema.style.opacity = uC.toFixed(4);
      tagCinema.style.transform = `translateY(${lerp(18, 0, uC).toFixed(1)}px)`;

      // CTA row
      const uCta = easeOutExpo(p(t, tReady - 0.08, tReady + 0.55));
      ctaRow.style.opacity = uCta.toFixed(4);
      ctaRow.style.transform = `translateY(${lerp(20, 0, uCta).toFixed(1)}px)`;

      const uCli = easeOutCubic(p(t, tCli - 0.06, tCli + 0.32));
      cliPill.style.borderColor = uCli > 0.2 ? '#34A853' : 'rgba(255,255,255,0.16)';
      cliPill.style.boxShadow = uCli > 0.2 ? `0 0 ${(22 * uCli).toFixed(0)}px rgba(52,168,83,0.4)` : 'none';
    }
  });
}
