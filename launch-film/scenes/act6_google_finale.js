// Act 6: Google AI Suite Bento Wall & Hero Lockup Finale (A6_01 - A6_04)
// Lights up all 9 Google AI Suite products in sync with spoken roll call, then
// transitions into the final Gemini Paper Studio hero lockup ("Paper in. Cinema out.").

export default function act(ctx) {
  const {
    addLayer, el, GOOGLE_ICONS,
    clamp, lerp, p, easeOutCubic, easeInOutCubic, easeOutExpo, spring, env,
    on, st, en, at, sfx, duration,
  } = ctx;

  const layer = addLayer('act6-google-finale', 60);

  const tStart = st('A6_01') - 0.45;
  const tLock = st('A6_03') - 0.3;
  const tPaperIn = at('A6_03', 'Paper in', 0.45);
  const tCinemaOut = at('A6_03', 'Cinema out', 0.72);
  const tBuilt = st('A6_04') - 0.05;
  const tCli = at('A6_04', 'Antigravity', 0.52);
  const tEnd = duration + 1.0;

  // ------------------------------------------------------------------ 1. Google AI Suite Bento Wall
  const bentoWrap = el('div', '', '');
  Object.assign(bentoWrap.style, {
    position: 'absolute',
    inset: '0',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    paddingTop: '56px',
    opacity: '0',
    willChange: 'transform, opacity',
  });
  layer.appendChild(bentoWrap);

  const bentoHeader = el('div', '', `
    <div class="kf-eyebrow" style="margin-bottom:10px;text-align:center;">ONE UNIFIED CREATIVE STACK</div>
    <h2 class="kf-headline" style="font-size:58px;text-align:center;">Powered by the <span class="kf-grad-text">Google AI Suite</span></h2>
  `);
  bentoWrap.appendChild(bentoHeader);

  const grid = el('div', '', '');
  Object.assign(grid.style, {
    width: '1540px',
    marginTop: '36px',
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '22px',
  });
  bentoWrap.appendChild(grid);

  const products = [
    {
      name: 'Gemini 4',
      role: 'Chief Director & Multi-Agent Swarm',
      icon: GOOGLE_ICONS.gemini,
      color: '#4285F4',
      cue: at('A6_02', 'Gemini 4', 0.02),
    },
    {
      name: 'Google Antigravity',
      role: 'Agentic Workspace & Live Studio',
      icon: GOOGLE_ICONS.antigravity,
      color: '#8AB4F8',
      cue: at('A6_02', 'Antigravity', 0.12),
    },
    {
      name: 'DeepMind Scientific Literature',
      role: 'Paper Finder · Curator · Citation Audit',
      icon: GOOGLE_ICONS.deepmind,
      color: '#34A853',
      cue: at('A6_02', 'DeepMind', 0.24),
    },
    {
      name: 'Gemini 3.8 Flash TTS',
      role: 'Paragraph-Level Expressive Lecture Voice',
      icon: GOOGLE_ICONS.tts,
      color: '#FBBC04',
      cue: at('A6_02', 'Flash TTS', 0.42),
    },
    {
      name: 'Vertex AI',
      role: 'Multimodal Gemini Review & Governance',
      icon: GOOGLE_ICONS.vertex,
      color: '#4285F4',
      cue: at('A6_02', 'Vertex AI', 0.56),
    },
    {
      name: 'Lyria',
      role: 'Adaptive Keynote & Lecture Music Bed',
      icon: GOOGLE_ICONS.lyria,
      color: '#9B72CB',
      cue: at('A6_02', 'Lyria', 0.65),
    },
    {
      name: 'Nano Banana Pro',
      role: 'Keyframes & Editorial Visual Assets',
      icon: GOOGLE_ICONS.sparkle,
      color: '#D96570',
      cue: at('A6_02', 'Nano Banana', 0.74),
    },
    {
      name: 'Google Flow',
      role: 'Veo 3.1 & Omni 1.2 Motion Generation',
      icon: GOOGLE_ICONS.flow,
      color: '#34A853',
      cue: at('A6_02', 'Google Flow', 0.84),
    },
    {
      name: 'Google AI Ultra',
      role: 'Unified Creative AI Subscription',
      icon: GOOGLE_ICONS.ultra,
      color: '#FBBC04',
      cue: at('A6_02', 'AI Ultra', 0.92),
    },
  ];

  const tiles = products.map((prod, idx) => {
    const card = el('div', 'kf-glass-card', `
      <div style="display:flex;align-items:center;gap:18px;">
        <div class="bento-icon" style="width:54px;height:54px;border-radius:16px;display:flex;align-items:center;justify-content:center;background:${prod.color}20;border:1px solid ${prod.color}55;color:${prod.color};flex-shrink:0;">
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
      background: 'rgba(17, 22, 35, 0.72)',
      border: '1px solid rgba(255, 255, 255, 0.12)',
      opacity: '0',
      willChange: 'transform, opacity, border-color, box-shadow',
    });
    const iconEl = card.querySelector('.bento-icon svg');
    if (iconEl) {
      iconEl.style.width = '28px';
      iconEl.style.height = '28px';
    }
    grid.appendChild(card);
    return { card, prod, idx };
  });

  // ------------------------------------------------------------------ 2. Final Hero Lockup (A6_03 - A6_04)
  const heroWrap = el('div', '', '');
  Object.assign(heroWrap.style, {
    position: 'absolute',
    inset: '0',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: '76px',
    opacity: '0',
    willChange: 'transform, opacity',
  });
  layer.appendChild(heroWrap);

  // Radiant halo behind the Gemini emblem
  const halo = el('div', '', '');
  Object.assign(halo.style, {
    position: 'absolute',
    width: '680px',
    height: '680px',
    borderRadius: '50%',
    background: 'radial-gradient(circle, rgba(66,133,244,0.28) 0%, rgba(155,114,203,0.18) 38%, rgba(217,101,112,0.06) 65%, transparent 78%)',
    filter: 'blur(24px)',
    pointerEvents: 'none',
    willChange: 'transform, opacity',
  });
  heroWrap.appendChild(halo);

  // Large Gemini Sparkle Emblem
  const emblem = el('div', '', `
    <svg width="88" height="88" viewBox="0 0 24 24" fill="none">
      <defs>
        <linearGradient id="lf-finale-grad" x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#4285F4"/>
          <stop offset="52%" stop-color="#9B72CB"/>
          <stop offset="100%" stop-color="#D96570"/>
        </linearGradient>
      </defs>
      <path d="M12 1.5C12.8 7.5 16.5 11.2 22.5 12C16.5 12.8 12.8 16.5 12 22.5C11.2 16.5 7.5 12.8 1.5 12C7.5 11.2 11.2 7.5 12 1.5Z" fill="url(#lf-finale-grad)"/>
    </svg>
  `);
  Object.assign(emblem.style, {
    position: 'relative',
    width: '104px',
    height: '104px',
    borderRadius: '28px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'rgba(17, 22, 35, 0.78)',
    border: '1px solid rgba(255, 255, 255, 0.22)',
    boxShadow: '0 24px 70px rgba(66, 133, 244, 0.35), inset 0 1px 0 rgba(255,255,255,0.2)',
    marginBottom: '28px',
    willChange: 'transform, opacity',
  });
  heroWrap.appendChild(emblem);

  // Giant Wordmark
  const wordmark = el('h1', 'kf-headline', `Gemini <span class="kf-grad-text">Paper Studio</span>`);
  Object.assign(wordmark.style, {
    position: 'relative',
    fontSize: '96px',
    fontWeight: '800',
    letterSpacing: '-0.04em',
    lineHeight: '1.04',
    marginBottom: '22px',
  });
  heroWrap.appendChild(wordmark);

  // Kinetic Tagline ("Paper in. Cinema out.")
  const tagline = el('div', '', '');
  Object.assign(tagline.style, {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    gap: '22px',
    fontSize: '44px',
    fontWeight: '600',
    letterSpacing: '-0.02em',
    marginBottom: '44px',
  });
  const tagPaper = el('span', '', 'Paper in.');
  tagPaper.style.color = '#E2E8F0';
  tagPaper.style.opacity = '0';
  const tagCinema = el('span', '', 'Cinema out.');
  tagCinema.style.color = '#8AB4F8';
  tagCinema.style.opacity = '0';
  tagline.appendChild(tagPaper);
  tagline.appendChild(tagCinema);
  heroWrap.appendChild(tagline);

  // Built with Google AI + Antigravity App & agy CLI pills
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
  sfx(tLock, 'reveal_shimmer', -9);
  sfx(tCinemaOut, 'ui_pop_soft', -11);

  // ------------------------------------------------------------------ 4. Deterministic Frame Updater
  on((t) => {
    if (t < tStart - 0.1 || t > tEnd + 0.1) {
      layer.style.opacity = '0';
      return;
    }

    const actIn = p(t, tStart, tStart + 0.45);
    layer.style.opacity = actIn.toFixed(4);

    // Bento Wall: enters during A6_01, lights up across A6_02, recedes at A6_03
    const bentoOut = p(t, tLock - 0.15, tLock + 0.45);
    const bentoOp = actIn * (1 - bentoOut);
    bentoWrap.style.opacity = bentoOp.toFixed(4);
    bentoWrap.style.transform = `scale(${lerp(1.0, 0.92, easeInOutCubic(bentoOut)).toFixed(4)}) translateY(${lerp(0, -18, bentoOut).toFixed(1)}px)`;

    if (bentoOp > 0.002) {
      for (const { card, prod, idx } of tiles) {
        const tEnter = st('A6_01') + 0.12 + idx * 0.14;
        const uEnter = easeOutExpo(p(t, tEnter, tEnter + 0.65));
        const uLit = easeOutCubic(p(t, prod.cue - 0.06, prod.cue + 0.28));
        const uPeak = env(t, prod.cue - 0.06, prod.cue + 1.05, 0.2, 0.55);

        const sc = lerp(0.92, 1.0, uEnter) + uPeak * 0.038;
        const ty = lerp(24, 0, uEnter) - uPeak * 4;
        card.style.opacity = uEnter.toFixed(4);
        card.style.transform = `translate3d(0, ${ty.toFixed(1)}px, 0) scale(${sc.toFixed(4)})`;

        if (uLit > 0.01) {
          const glowAlpha = (0.18 + 0.28 * uPeak).toFixed(3);
          const borderAlpha = (0.35 + 0.55 * uPeak).toFixed(3);
          card.style.borderColor = prod.color;
          card.style.boxShadow = `0 18px 48px rgba(0,0,0,0.45), 0 0 ${(22 + 28 * uPeak).toFixed(0)}px ${prod.color}55, inset 0 0 0 1px rgba(255,255,255,${borderAlpha})`;
          card.style.background = `linear-gradient(135deg, ${prod.color}${Math.round(parseFloat(glowAlpha) * 255).toString(16).padStart(2, '0')} 0%, rgba(17,22,35,0.88) 70%)`;
        } else {
          card.style.borderColor = 'rgba(255, 255, 255, 0.12)';
          card.style.boxShadow = '0 16px 40px rgba(0, 0, 0, 0.35)';
          card.style.background = 'rgba(17, 22, 35, 0.72)';
        }
      }
    }

    // Hero Lockup: blooms on A6_03 and holds through end
    const uHero = easeOutExpo(p(t, tLock + 0.1, tLock + 1.0));
    heroWrap.style.opacity = uHero.toFixed(4);
    if (uHero > 0.002) {
      const breathe = 1 + 0.035 * Math.sin((t - tLock) * 1.4);
      halo.style.transform = `scale(${(lerp(0.65, 1.05, uHero) * breathe).toFixed(4)})`;
      halo.style.opacity = (0.85 * uHero).toFixed(4);

      const uEmblem = spring(p(t, tLock + 0.1, tLock + 0.9));
      const rot = lerp(-24, 0, clamp(uEmblem, 0, 1)) + (t - tLock) * 2.2;
      emblem.style.transform = `scale(${lerp(0.7, 1.0, clamp(uEmblem, 0, 1.06)).toFixed(4)}) rotate(${rot.toFixed(2)}deg)`;

      wordmark.style.transform = `translateY(${lerp(28, 0, uHero).toFixed(1)}px)`;

      // Kinetic tagline words
      const uP = easeOutCubic(p(t, tPaperIn - 0.1, tPaperIn + 0.35));
      const uC = easeOutCubic(p(t, tCinemaOut - 0.1, tCinemaOut + 0.35));
      tagPaper.style.opacity = uP.toFixed(4);
      tagPaper.style.transform = `translateY(${lerp(18, 0, uP).toFixed(1)}px)`;
      tagCinema.style.opacity = uC.toFixed(4);
      tagCinema.style.transform = `translateY(${lerp(18, 0, uC).toFixed(1)}px)`;

      // CTA row ("Built with Google AI" + Antigravity & agy CLI)
      const uCta = easeOutExpo(p(t, tBuilt, tBuilt + 0.65));
      ctaRow.style.opacity = uCta.toFixed(4);
      ctaRow.style.transform = `translateY(${lerp(20, 0, uCta).toFixed(1)}px)`;

      const uCli = easeOutCubic(p(t, tCli - 0.05, tCli + 0.35));
      agyAppPill.style.opacity = lerp(0.55, 1, uCli).toFixed(4);
      cliPill.style.opacity = lerp(0.55, 1, uCli).toFixed(4);
    }
  });
}
