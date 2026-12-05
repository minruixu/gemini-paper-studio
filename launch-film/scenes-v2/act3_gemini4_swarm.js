// V2 Act 3: 3D Isometric Gemini 4 Pipeline Hub, Citation Checker, Gemini 3.8 Flash TTS SpectrumWave & Lyria/Flow
// Pure English, Gemini Paper Studio branding, zero fade-to-black gaps, continuous 30fps motion.

export default function act3Gemini4SwarmV2(ctx) {
  const {
    addLayer, el, GOOGLE_ICONS, DeviceFrame, LoupeZoom, SpectrumWave, isSpeaking,
    on, st, en, at, sfx,
    clamp, lerp, p, easeOutCubic, easeInOutCubic, easeOutExpo, spring, env,
  } = ctx;

  const t0 = st('A3_01');
  const tEnd = en('A3_04');
  const T = {
    a1: st('A3_01'),
    g4: at('A3_01', 'Gemini 4', 0.24),
    six: at('A3_01', 'six parallel', 0.42),
    a2: st('A3_02'),
    cite: at('A3_02', 'Citation Checker', 0.14),
    timers: at('A3_02', 'live timers', 0.68),
    a3: st('A3_03'),
    tts: at('A3_03', 'Gemini 3.8 Flash TTS', 0.08),
    clips56: at('A3_03', '56', 0.34),
    a4: st('A3_04'),
    lyria: at('A3_04', 'Lyria', 0.05),
    nano: at('A3_04', 'Nano Banana Pro', 0.44),
    ultra: at('A3_04', 'Google AI Ultra', 0.82),
  };

  const layer = addLayer('act3-v2-layer', 30);

  // =========================================================================
  // Header Bar
  // =========================================================================
  const header = el(
    'div',
    '',
    `
      <div style="display:flex;align-items:center;justify-content:space-between;width:1760px;">
        <div>
          <div class="kf-eyebrow" style="margin-bottom:6px;">ACT 03 · AUTONOMOUS GOOGLE AI SWARM</div>
          <h2 class="kf-headline" style="font-size:56px;">
            <span class="kf-grad-text">Gemini 4</span> Parallel Swarm &amp; Voice Suite
          </h2>
        </div>
        <div id="a3v2-pill" class="kf-badge tone-blue" style="font-size:18px;padding:10px 22px;">
          <span class="a3v2-dot" style="width:10px;height:10px;border-radius:50%;background:#34A853;box-shadow:0 0 12px #34A853;"></span>
          <span class="kf-tabular">Parallel Active (6)</span>
        </div>
      </div>
    `
  );
  header.style.cssText = 'position:absolute;left:80px;top:44px;z-index:25;';
  layer.appendChild(header);
  const topPill = header.querySelector('#a3v2-pill');

  // =========================================================================
  // Phase A (A3_01 - A3_02): 3D Isometric Living Pipeline Hub
  // =========================================================================
  const swarmStage = el('div', '');
  swarmStage.style.cssText = 'position:absolute;inset:0;perspective:2200px;z-index:12;';
  layer.appendChild(swarmStage);

  const swarmPlane = el('div', '');
  swarmPlane.style.cssText = 'position:absolute;inset:0;transform-style:preserve-3d;will-change:transform,opacity;';
  swarmStage.appendChild(swarmPlane);

  // SVG curved rails + dual-packet orbs
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', '0 0 1920 1080');
  svg.setAttribute('width', '1920');
  svg.setAttribute('height', '1080');
  svg.style.cssText = 'position:absolute;inset:0;pointer-events:none;';
  swarmPlane.appendChild(svg);

  const defs = document.createElementNS(svgNS, 'defs');
  defs.innerHTML = `
    <filter id="a3v2-glow" x="-35%" y="-35%" width="170%" height="170%">
      <feGaussianBlur stdDeviation="5.5" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  `;
  svg.appendChild(defs);

  // Gemini 4 Director Hub
  const HUB_X = 316;
  const HUB_Y = 478;
  const hub = el(
    'div',
    'kf-glass-card',
    `
      <div style="position:relative;width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;">
        <div class="a3v2-ring1" style="position:absolute;inset:-20px;border-radius:50%;border:2px dashed rgba(66,133,244,0.52);"></div>
        <div class="a3v2-ring2" style="position:absolute;inset:-38px;border-radius:50%;border:1.5px solid rgba(155,114,203,0.34);box-shadow:0 0 70px rgba(66,133,244,0.28);"></div>
        <div style="width:78px;height:78px;">${GOOGLE_ICONS.gemini}</div>
        <div style="font-size:34px;font-weight:800;letter-spacing:-0.025em;color:#FFFFFF;">Gemini 4</div>
        <div class="kf-tabular" style="font-size:14px;color:#8AB4F8;letter-spacing:0.1em;text-transform:uppercase;">Swarm Director</div>
      </div>
    `
  );
  hub.style.cssText = `
    position:absolute;left:${HUB_X - 144}px;top:${HUB_Y - 144}px;width:288px;height:288px;border-radius:50%;
    background:radial-gradient(circle at 32% 28%, rgba(66,133,244,0.3), rgba(15,20,34,0.94) 72%);
    border:1.5px solid rgba(138,180,248,0.48);box-shadow:0 32px 84px rgba(0,0,0,0.6), 0 0 80px rgba(155,114,203,0.28);
  `;
  swarmPlane.appendChild(hub);
  const ring1 = hub.querySelector('.a3v2-ring1');
  const ring2 = hub.querySelector('.a3v2-ring2');

  const AGENTS = [
    { name: 'Script & Plan', role: '12-Chapter Lecture Graph', tool: 'Gemini 4', color: '#4285F4', icon: 'gemini', baseSec: 38.12 },
    { name: 'Intro & Hook', role: 'Liquid Glass Open + Abstract', tool: '2D Engine', color: '#8AB4F8', icon: 'paper', baseSec: 44.51 },
    { name: 'Method & Math', role: 'KaTeX · Rank Ladder · Fig 2', tool: 'MechSet 2D', color: '#34A853', icon: 'sparkle', baseSec: 51.84 },
    { name: '3D WebGL Stages', role: '3 Paper-as-Stage Worlds', tool: 'Three.js', color: '#9B72CB', icon: 'webgl', baseSec: 63.27 },
    { name: '17-Board Results', role: 'Tables 1–6 & Figs 1–12', tool: 'Data Wall', color: '#FBBC04', icon: 'check', baseSec: 47.09 },
    { name: 'Quality Control', role: 'Multimodal Audio + Stills', tool: 'Vertex AI', color: '#EA4335', icon: 'vertex', baseSec: 29.65 },
  ];

  const COL_X = [696, 1286];
  const ROW_Y = [212, 412, 612];
  const CARD_W = 552;
  const CARD_H = 166;

  const agentItems = AGENTS.map((ag, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = COL_X[col];
    const y = ROW_Y[row];

    const sx = HUB_X + 144;
    const sy = HUB_Y;
    const ex = x;
    const ey = y + CARD_H / 2;
    const c1x = lerp(sx, ex, 0.44);
    const c2x = lerp(sx, ex, 0.64);
    const dStr = `M ${sx} ${sy} C ${c1x} ${sy}, ${c2x} ${ey}, ${ex} ${ey}`;

    const railBg = document.createElementNS(svgNS, 'path');
    railBg.setAttribute('d', dStr);
    railBg.setAttribute('fill', 'none');
    railBg.setAttribute('stroke', 'rgba(255,255,255,0.09)');
    railBg.setAttribute('stroke-width', '2.5');
    svg.appendChild(railBg);

    const rail = document.createElementNS(svgNS, 'path');
    rail.setAttribute('d', dStr);
    rail.setAttribute('fill', 'none');
    rail.setAttribute('stroke', ag.color);
    rail.setAttribute('stroke-width', '3.5');
    rail.setAttribute('stroke-linecap', 'round');
    rail.setAttribute('filter', 'url(#a3v2-glow)');
    svg.appendChild(rail);

    const orb1 = document.createElementNS(svgNS, 'circle');
    orb1.setAttribute('r', '6.5');
    orb1.setAttribute('fill', '#FFFFFF');
    orb1.setAttribute('filter', 'url(#a3v2-glow)');
    svg.appendChild(orb1);

    const orb2 = document.createElementNS(svgNS, 'circle');
    orb2.setAttribute('r', '5');
    orb2.setAttribute('fill', ag.color);
    orb2.setAttribute('filter', 'url(#a3v2-glow)');
    svg.appendChild(orb2);

    const card = el(
      'div',
      'kf-glass-card',
      `
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
          <div style="display:flex;align-items:center;gap:12px;">
            <div style="width:38px;height:38px;border-radius:11px;background:${ag.color}24;border:1px solid ${ag.color}70;display:flex;align-items:center;justify-content:center;">
              <div style="width:21px;height:21px;">${GOOGLE_ICONS[ag.icon]}</div>
            </div>
            <div>
              <div style="font-size:23px;font-weight:700;color:#FFFFFF;letter-spacing:-0.015em;">${ag.name}</div>
              <div style="font-size:15px;color:#9AA0A6;margin-top:2px;">${ag.role}</div>
            </div>
          </div>
          <div style="text-align:right;">
            <div style="display:inline-flex;align-items:center;gap:6px;padding:4px 12px;border-radius:9999px;background:${ag.color}22;border:1px solid ${ag.color}66;font-size:12px;font-weight:700;color:#FFFFFF;">
              <span style="width:7px;height:7px;border-radius:50%;background:${ag.color};"></span>
              <span>LIVE</span>
            </div>
            <div class="kf-tabular a3v2-ms" style="font-size:17px;font-weight:700;color:#E2E8F0;margin-top:6px;">00:00.000</div>
          </div>
        </div>
        <div style="height:7px;border-radius:999px;background:rgba(255,255,255,0.08);overflow:hidden;margin-top:14px;">
          <div class="a3v2-bar" style="height:100%;width:0%;border-radius:999px;background:linear-gradient(90deg, ${ag.color}, #FFFFFF);box-shadow:0 0 12px ${ag.color};"></div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:9px;font-size:13px;color:#94A3B8;">
          <span class="kf-tabular">${ag.tool}</span>
          <span class="kf-tabular a3v2-pct" style="font-weight:700;color:#FFFFFF;">0%</span>
        </div>
      `
    );
    card.style.cssText = `
      position:absolute;left:${x}px;top:${y}px;width:${CARD_W}px;height:${CARD_H}px;
      padding:18px 22px;border-radius:20px;border-color:${ag.color}55;
    `;
    swarmPlane.appendChild(card);

    return {
      ag, idx, card, railBg, rail, orb1, orb2,
      msEl: card.querySelector('.a3v2-ms'),
      barEl: card.querySelector('.a3v2-bar'),
      pctEl: card.querySelector('.a3v2-pct'),
      len: 0,
    };
  });

  // DeepMind Citation Checker cascading green audit bar (A3_02)
  const CHECKS = ['CrossRef DOI', 'OpenAlex Index', 'Verbatim Quotes', '0 Fabrications'];
  const citeBar = el(
    'div',
    'kf-glass-card',
    `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:18px;">
        <div style="display:flex;align-items:center;gap:14px;">
          <div style="width:44px;height:44px;border-radius:13px;background:rgba(52,168,83,0.2);border:1px solid rgba(52,168,83,0.55);display:flex;align-items:center;justify-content:center;">
            <div style="width:24px;height:24px;">${GOOGLE_ICONS.deepmind}</div>
          </div>
          <div>
            <div style="font-size:21px;font-weight:700;color:#FFFFFF;">DeepMind Citation Checker</div>
            <div style="font-size:14px;color:#A8DAB5;">Real-time reference &amp; provenance audit</div>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:12px;">
          ${CHECKS.map((c) => `
            <div class="a3v2-chk kf-badge tone-green" style="font-size:15px;padding:7px 16px;opacity:0;">
              ${GOOGLE_ICONS.check}<span>${c}</span>
            </div>
          `).join('')}
        </div>
      </div>
    `
  );
  citeBar.style.cssText = 'position:absolute;left:80px;top:808px;width:1758px;padding:18px 26px;border-radius:20px;border-color:rgba(52,168,83,0.5);';
  swarmPlane.appendChild(citeBar);
  const checkEls = [...citeBar.querySelectorAll('.a3v2-chk')];

  // =========================================================================
  // Phase B (A3_03 - A3_04): Gemini 3.8 Flash TTS SpectrumWave + 56-Clip Cascade + Lyria + Flow
  // =========================================================================
  const voiceWrap = el('div', '');
  voiceWrap.style.cssText = 'position:absolute;inset:0;perspective:2200px;z-index:16;';
  layer.appendChild(voiceWrap);

  const voiceDev = new DeviceFrame({
    url: 'geminipaper.studio/?run=duodiscover-en-2610.17184#voice',
    theme: 'light',
    width: 1060,
    height: 640,
  });
  voiceDev.setImage('/lf/ui/ui_voice.png', 'Gemini 3.8 Flash TTS Voice Deck');
  voiceWrap.appendChild(voiceDev.wrap);

  // Macro LoupeZoom spotlighting the 56-clip audition deck inside ui_voice.png
  const voiceLoupe = new LoupeZoom({
    src: '/lf/ui/ui_voice.png',
    focusX: 0.56,
    focusY: 0.56,
    zoom: 1.9,
    width: 520,
    height: 220,
    label: '56-CLIP CHAR-ALIGNED DECK',
    accent: '#FBBC04',
  });
  voiceLoupe.el.style.cssText += 'position:absolute;left:1300px;top:675px;z-index:26;';
  voiceWrap.appendChild(voiceLoupe.el);

  // Left hero card: Gemini 3.8 Flash TTS + 36-bar SpectrumWave + cascading clip pills
  const ttsCard = el(
    'div',
    'kf-glass-card',
    `
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;">
        <div style="display:flex;align-items:center;gap:12px;">
          <div style="width:44px;height:44px;border-radius:12px;background:rgba(251,188,4,0.18);border:1px solid rgba(251,188,4,0.52);display:flex;align-items:center;justify-content:center;">
            <div style="width:24px;height:24px;">${GOOGLE_ICONS.tts}</div>
          </div>
          <div>
            <div style="font-size:25px;font-weight:700;color:#FFFFFF;">Gemini 3.8 Flash TTS</div>
            <div class="kf-tabular" style="font-size:14px;color:#FDE293;">56 Clips · 17 Paragraphs · 0.00 CER</div>
          </div>
        </div>
        <div class="kf-badge tone-amber" style="font-size:14px;padding:5px 14px;">Vertex AI</div>
      </div>
      <div class="a3v2-spec-slot"></div>
      <div style="margin-top:14px;overflow:hidden;border-radius:12px;background:rgba(8,11,18,0.62);border:1px solid rgba(255,255,255,0.08);padding:10px 12px;">
        <div class="a3v2-clip-track" style="display:flex;gap:10px;white-space:nowrap;will-change:transform;"></div>
      </div>
    `
  );
  ttsCard.style.cssText = 'position:absolute;left:76px;top:196px;width:620px;padding:24px 26px;border-radius:24px;border-color:rgba(251,188,4,0.45);';
  voiceWrap.appendChild(ttsCard);

  const spectrum = new SpectrumWave({
    bars: 36,
    width: 566,
    height: 94,
    palette: ['#4285F4', '#8AB4F8', '#9B72CB', '#FBBC04', '#34A853'],
  });
  ttsCard.querySelector('.a3v2-spec-slot').appendChild(spectrum.el);

  const CLIP_PILLS = [
    'H01 · 2.2s', 'A01 · 4.1s', 'A06 · 5.0s', 'O01 · 5.4s', 'P01 · 6.1s',
    'G03 · 5.7s', 'L01 · 6.2s', 'F01 · 5.8s', 'R02 · 4.6s', 'R08 · 4.9s',
  ];
  const clipTrack = ttsCard.querySelector('.a3v2-clip-track');
  clipTrack.innerHTML = [...CLIP_PILLS, ...CLIP_PILLS].map((label, idx) => {
    const col = ['#4285F4', '#34A853', '#FBBC04', '#9B72CB'][idx % 4];
    return `<span class="kf-tabular" style="display:inline-flex;align-items:center;gap:6px;padding:5px 12px;border-radius:999px;background:${col}20;border:1px solid ${col}55;font-size:13px;font-weight:600;color:#F8FAFC;">
      <span style="width:6px;height:6px;border-radius:50%;background:${col};"></span>${label}
    </span>`;
  }).join('');

  // Lyria Harmonic Ribbon Card (A3_04)
  const lyriaCard = el(
    'div',
    'kf-glass-card',
    `
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
        <div style="display:flex;align-items:center;gap:12px;">
          <div style="width:38px;height:38px;border-radius:11px;background:rgba(52,168,83,0.2);border:1px solid rgba(52,168,83,0.55);display:flex;align-items:center;justify-content:center;">
            <div style="width:21px;height:21px;">${GOOGLE_ICONS.lyria}</div>
          </div>
          <div>
            <div style="font-size:21px;font-weight:700;color:#FFFFFF;">Lyria Adaptive Soundtrack</div>
            <div style="font-size:13px;color:#A8DAB5;">Dynamic voice ducking · -14 LUFS broadcast bed</div>
          </div>
        </div>
      </div>
      <svg class="a3v2-lyria-svg" viewBox="0 0 560 44" width="560" height="44" style="display:block;width:100%;height:44px;">
        <path class="a3v2-lw1" fill="none" stroke="#34A853" stroke-width="2.6" stroke-linecap="round"/>
        <path class="a3v2-lw2" fill="none" stroke="#8AB4F8" stroke-width="2" stroke-opacity="0.7" stroke-linecap="round"/>
      </svg>
    `
  );
  lyriaCard.style.cssText = 'position:absolute;left:76px;top:560px;width:620px;padding:18px 22px;border-radius:20px;border-color:rgba(52,168,83,0.48);';
  voiceWrap.appendChild(lyriaCard);
  const lw1 = lyriaCard.querySelector('.a3v2-lw1');
  const lw2 = lyriaCard.querySelector('.a3v2-lw2');

  // Bottom chips: Nano Banana Pro & Google Flow + Google AI Ultra
  const chipRow = el('div', '');
  chipRow.style.cssText = 'position:absolute;left:76px;top:724px;width:620px;display:grid;grid-template-columns:1.25fr 1fr;gap:14px;';
  voiceWrap.appendChild(chipRow);

  const flowChip = el(
    'div',
    'kf-glass-card',
    `
      <div style="display:flex;align-items:center;gap:12px;">
        <div style="width:38px;height:38px;border-radius:11px;background:rgba(155,114,203,0.2);border:1px solid rgba(155,114,203,0.55);display:flex;align-items:center;justify-content:center;flex-shrink:0;">
          <div style="width:21px;height:21px;">${GOOGLE_ICONS.flow}</div>
        </div>
        <div>
          <div style="font-size:18px;font-weight:700;color:#FFFFFF;">Nano Banana Pro &amp; Flow</div>
          <div style="font-size:13px;color:#CBD5E1;">Bespoke AI visuals &amp; Veo 3.1</div>
        </div>
      </div>
    `
  );
  flowChip.style.cssText = 'padding:16px 18px;border-radius:18px;border-color:rgba(155,114,203,0.5);';
  chipRow.appendChild(flowChip);

  const ultraChip = el(
    'div',
    'kf-glass-card',
    `
      <div style="display:flex;align-items:center;gap:12px;">
        <div style="width:38px;height:38px;border-radius:11px;background:rgba(217,101,112,0.2);border:1px solid rgba(217,101,112,0.55);display:flex;align-items:center;justify-content:center;flex-shrink:0;">
          <div style="width:21px;height:21px;">${GOOGLE_ICONS.ultra}</div>
        </div>
        <div>
          <div style="font-size:18px;font-weight:700;color:#FFFFFF;">Google AI Ultra</div>
          <div style="font-size:13px;color:#CBD5E1;">Unified creative suite</div>
        </div>
      </div>
    `
  );
  ultraChip.style.cssText = 'padding:16px 18px;border-radius:18px;border-color:rgba(217,101,112,0.5);';
  chipRow.appendChild(ultraChip);

  // =========================================================================
  // SFX
  // =========================================================================
  sfx(T.a1, 'whoosh_soft', -9);
  sfx(T.six, 'glass_tick', -8);
  sfx(T.cite, 'success_soft', -9);
  sfx(T.a3, 'whoosh_soft', -9);
  sfx(T.lyria, 'reveal_shimmer', -9);
  sfx(T.nano, 'ui_pop_soft', -9);

  // =========================================================================
  // Deterministic Per-Frame Updater
  // =========================================================================
  const fmtMs = (sec) => {
    const s = Math.max(0, sec);
    const m = Math.floor(s / 60);
    const rem = s - m * 60;
    const whole = Math.floor(rem);
    const ms = Math.floor((rem - whole) * 1000);
    return `${String(m).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
  };

  const wavePath = (t, phase, amp, freq) => {
    const pts = [];
    for (let x = 0; x <= 560; x += 14) {
      const envW = Math.sin((x / 560) * Math.PI);
      const y = 22 + Math.sin(x * freq - t * 5.2 + phase) * amp * envW;
      pts.push(`${x === 0 ? 'M' : 'L'}${x},${y.toFixed(1)}`);
    }
    return pts.join(' ');
  };

  on((t) => {
    const actOp = env(t, t0 - 0.5, tEnd + 0.5, 0.5, 0.5);
    layer.style.display = actOp > 0.001 ? 'block' : 'none';
    layer.style.opacity = String(actOp);
    if (actOp <= 0.001) return;

    const hIn = easeOutExpo(p(t, t0 - 0.3, t0 + 0.55));
    header.style.opacity = String(hIn);
    header.style.transform = `translate3d(0, ${lerp(22, 0, hIn).toFixed(1)}px, 0)`;

    const swapU = easeInOutCubic(p(t, T.a3 - 0.45, T.a3 + 0.45));
    const opA = 1 - swapU;

    // Phase A: 3D Isometric Pipeline Hub
    swarmStage.style.display = opA > 0.005 ? 'block' : 'none';
    swarmStage.style.opacity = String(opA);
    if (opA > 0.005) {
      const sway = Math.sin((t - t0) * 0.55);
      const planeRx = lerp(4.5, 1.5, p(t, t0, T.a3)) + sway * 0.8;
      const planeRy = lerp(-4.5, 3.0, p(t, t0, T.a3)) - swapU * 14;
      swarmPlane.style.transform = `translate3d(${(-swapU * 140).toFixed(1)}px, 0, 0) scale(${lerp(1, 0.92, swapU).toFixed(4)}) rotateX(${planeRx.toFixed(2)}deg) rotateY(${planeRy.toFixed(2)}deg)`;

      const hubU = spring(p(t, T.a1 - 0.15, T.a1 + 0.75));
      hub.style.opacity = String(clamp(hubU));
      hub.style.transform = `scale(${lerp(0.74, 1, hubU).toFixed(4)})`;
      ring1.style.transform = `rotate(${((t - t0) * 28).toFixed(1)}deg)`;
      ring2.style.transform = `scale(${(1 + 0.04 * Math.sin((t - t0) * 4.2)).toFixed(4)})`;

      topPill.style.opacity = String(easeOutCubic(p(t, T.six - 0.2, T.six + 0.3)) * opA);

      for (const item of agentItems) {
        if (!item.len) item.len = item.rail.getTotalLength() || 600;
        const c0 = T.six - 0.25 + item.idx * 0.12;
        const drawU = easeOutCubic(p(t, c0 - 0.15, c0 + 0.5));
        const cardU = spring(p(t, c0, c0 + 0.7));

        item.railBg.style.opacity = String(drawU * 0.75);
        item.rail.style.opacity = String(drawU);
        item.rail.setAttribute('stroke-dasharray', `${item.len.toFixed(1)} ${item.len.toFixed(1)}`);
        item.rail.setAttribute('stroke-dashoffset', (item.len * (1 - drawU)).toFixed(1));

        if (drawU > 0.55) {
          const u1 = ((t - c0) * 0.68 + item.idx * 0.16) % 1;
          const u2 = (u1 + 0.5) % 1;
          const p1 = item.rail.getPointAtLength(item.len * Math.max(0, u1));
          const p2 = item.rail.getPointAtLength(item.len * Math.max(0, u2));
          item.orb1.setAttribute('cx', p1.x.toFixed(1));
          item.orb1.setAttribute('cy', p1.y.toFixed(1));
          item.orb1.style.opacity = String(Math.sin(Math.max(0, u1) * Math.PI));
          item.orb2.setAttribute('cx', p2.x.toFixed(1));
          item.orb2.setAttribute('cy', p2.y.toFixed(1));
          item.orb2.style.opacity = String(Math.sin(Math.max(0, u2) * Math.PI) * 0.85);
        } else {
          item.orb1.style.opacity = '0';
          item.orb2.style.opacity = '0';
        }

        item.card.style.opacity = String(clamp(cardU));
        item.card.style.transform = `translate3d(${lerp(42, 0, cardU).toFixed(1)}px, 0, 0) scale(${lerp(0.94, 1, cardU).toFixed(4)})`;

        const elapsed = Math.max(0, t - c0);
        const pct = clamp(lerp(22 + item.idx * 6, 99, p(t, c0, T.a3 - 0.15)), 0, 100);
        item.msEl.textContent = fmtMs(item.ag.baseSec + elapsed);
        item.barEl.style.width = `${pct.toFixed(1)}%`;
        item.pctEl.textContent = `${Math.round(pct)}%`;
      }

      // Citation Checker cascading checkmarks
      const citeU = spring(p(t, T.cite - 0.25, T.cite + 0.55));
      citeBar.style.opacity = String(clamp(citeU));
      citeBar.style.transform = `translate3d(0, ${lerp(34, 0, citeU).toFixed(1)}px, 0)`;
      checkEls.forEach((chk, i) => {
        const cu = spring(p(t, T.cite + 0.15 + i * 0.22, T.cite + 0.6 + i * 0.22));
        chk.style.opacity = String(clamp(cu));
        chk.style.transform = `scale(${lerp(0.82, 1, cu).toFixed(4)})`;
      });
    }

    // Phase B: Voice Deck + SpectrumWave + LoupeZoom + Lyria + Flow
    voiceWrap.style.display = swapU > 0.005 ? 'block' : 'none';
    voiceWrap.style.opacity = String(swapU);
    if (swapU > 0.005) {
      const drift = (t - T.a3) * 0.4;
      voiceDev.setTransform({
        x: lerp(420, 352, swapU),
        y: lerp(70, 12, swapU),
        scale: lerp(0.84, 0.94, swapU),
        rx: lerp(9, 3.0, swapU),
        ry: lerp(-15, -6.5 + Math.sin(drift) * 1.5, swapU),
        opacity: swapU,
      });

      const loupeU = spring(p(t, T.clips56 - 0.15, T.clips56 + 0.65));
      voiceLoupe.setFocus(0.55 + Math.sin(drift) * 0.03, 0.56, 1.9);
      voiceLoupe.setTransform({
        x: lerp(40, 0, loupeU),
        y: lerp(28, 0, loupeU),
        scale: lerp(0.88, 1, loupeU),
        ry: -4,
        opacity: clamp(loupeU),
      });

      const ttsU = spring(p(t, T.a3 - 0.1, T.a3 + 0.65));
      ttsCard.style.opacity = String(clamp(ttsU));
      ttsCard.style.transform = `translate3d(${lerp(-44, 0, ttsU).toFixed(1)}px, 0, 0)`;

      spectrum.update(t, isSpeaking(t));

      const scrollX = -(((t - T.a3) * 78) % 920);
      clipTrack.style.transform = `translate3d(${scrollX.toFixed(1)}px, 0, 0)`;

      // Lyria harmonic ribbon
      const lyrU = spring(p(t, T.lyria - 0.15, T.lyria + 0.55));
      lyriaCard.style.opacity = String(clamp(lyrU));
      lyriaCard.style.transform = `translate3d(${lerp(-36, 0, lyrU).toFixed(1)}px, 0, 0)`;
      lw1.setAttribute('d', wavePath(t, 0, 14, 0.028));
      lw2.setAttribute('d', wavePath(t, 1.4, 10, 0.042));

      // Nano Banana Pro + Google Flow & Google AI Ultra
      const flU = spring(p(t, T.nano - 0.15, T.nano + 0.5));
      flowChip.style.opacity = String(clamp(flU));
      flowChip.style.transform = `translate3d(0, ${lerp(24, 0, flU).toFixed(1)}px, 0) scale(${lerp(0.92, 1, flU).toFixed(4)})`;

      const ulU = spring(p(t, T.ultra - 0.15, T.ultra + 0.5));
      ultraChip.style.opacity = String(clamp(ulU));
      ultraChip.style.transform = `translate3d(0, ${lerp(24, 0, ulU).toFixed(1)}px, 0) scale(${lerp(0.92, 1, ulU).toFixed(4)})`;
    }
  });
}
