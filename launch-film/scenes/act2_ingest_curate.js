// Act 2 (A2_01..A2_05): Agentic Resolver, DeepMind Paper Finder & Processing, Dataset Curator 14/14 Provenance
// Pure English, deterministic Google Keynote / DeepMind motion choreography.

export default function act2(ctx) {
  const {
    addLayer, el, badge, GOOGLE_ICONS, DeviceFrame,
    on, st, en, at, sfx, clamp, lerp, p, easeOutCubic, easeInOutCubic, easeOutExpo, spring, env,
  } = ctx;

  const tStart = st('A2_01');
  const tA2 = st('A2_02');
  const tA3 = st('A2_03');
  const tA4 = st('A2_04');
  const tA5 = st('A2_05');
  const tActEnd = st('A3_01') || (en('A2_05') + 0.6);

  const layer = addLayer('act2-ingest-curate', 12);

  // Top Keynote Header Bar
  const topBar = el('div', '', '');
  topBar.style.cssText = `
    position:absolute;left:72px;right:72px;top:44px;display:flex;align-items:center;
    justify-content:space-between;z-index:30;pointer-events:none;
  `;
  const topLeft = el('div', '', `
    <div class="kf-eyebrow" style="margin-bottom:6px;">STAGE 01–02 · SCIENTIFIC LITERATURE PIPELINE</div>
    <div class="a2-phase-title" style="font-size:36px;font-weight:750;letter-spacing:-0.025em;color:#FFFFFF;">
      Agentic Resolve &amp; Verifiable Provenance
    </div>
  `);
  const topBadges = el('div', '', '');
  topBadges.style.cssText = 'display:flex;align-items:center;gap:12px;';
  const bAntigravity = badge('antigravity', 'Google Antigravity', 'blue');
  const bFinder = badge('deepmind', 'DeepMind Paper Finder', 'green');
  const bCurator = badge('deepmind', 'DeepMind Dataset Curator', 'green');
  topBadges.append(bAntigravity, bFinder, bCurator);
  topBar.append(topLeft, topBadges);
  layer.appendChild(topBar);

  // =========================================================================
  // PHASE 1 & 2 (A2_01..A2_03): Resolver DeviceFrame + Live Typing + 35-Page Fan-Out
  // =========================================================================
  const resolverFrame = new DeviceFrame({
    url: 'geminipaper.studio · Agentic Paper Resolver',
    theme: 'light',
    width: 1340,
    height: 730,
  });
  resolverFrame.setImage('/lf/ui/ui_resolver.png', 'Agentic Paper Resolver modal');
  resolverFrame.wrap.style.zIndex = '14';
  layer.appendChild(resolverFrame.wrap);

  // Live animated typing search pill over the Resolver
  const typePill = el('div', 'kf-glass-card', `
    <div style="display:flex;align-items:center;gap:14px;">
      <span style="width:28px;height:28px;display:inline-flex;align-items:center;justify-content:center;">${GOOGLE_ICONS.antigravity}</span>
      <span class="a2-typed kf-tabular" style="font-size:24px;font-weight:600;color:#FFFFFF;letter-spacing:-0.01em;"></span>
      <span class="a2-cursor" style="display:inline-block;width:3px;height:26px;background:#4285F4;border-radius:2px;"></span>
      <span class="a2-resolved" style="margin-left:auto;padding:5px 14px;border-radius:999px;background:rgba(52,168,83,0.22);border:1px solid rgba(52,168,83,0.55);color:#A8DAB5;font-size:15px;font-weight:700;">✓ High Confidence · 2610.17184</span>
    </div>
  `);
  typePill.style.cssText = `
    position:absolute;left:50%;top:160px;width:820px;margin-left:-410px;padding:14px 22px;
    z-index:26;border-color:rgba(66,133,244,0.55);box-shadow:0 24px 60px rgba(0,0,0,0.55), 0 0 36px rgba(66,133,244,0.25);
  `;
  const typedSpan = typePill.querySelector('.a2-typed');
  const cursorSpan = typePill.querySelector('.a2-cursor');
  const resolvedTag = typePill.querySelector('.a2-resolved');
  layer.appendChild(typePill);

  // Phase 2 (A2_03): 35-Page Decomposition Fan-Out on the right
  const fanPanel = el('div', '', '');
  fanPanel.style.cssText = 'position:absolute;right:78px;top:172px;width:760px;height:740px;z-index:20;pointer-events:none;perspective:1800px;';
  layer.appendChild(fanPanel);

  const fanHeader = el('div', '', '');
  fanHeader.style.cssText = 'display:flex;align-items:center;justify-content:space-between;margin-bottom:24px;';
  const procBadge = badge('deepmind', 'DeepMind Paper Processing', 'green');
  const pageCounter = el('div', 'kf-tabular', '<span class="a2-pg-num" style="font-size:46px;font-weight:800;color:#FFFFFF;">0</span><span style="font-size:20px;color:#9AA0A6;margin-left:10px;">/ 35 pages</span>');
  const pgNumSpan = pageCounter.querySelector('.a2-pg-num');
  fanHeader.append(procBadge, pageCounter);
  fanPanel.appendChild(fanHeader);

  // 7 Fanned Page Cards representing the 35-page decomposition
  const fanStack = el('div', '', '');
  fanStack.style.cssText = 'position:relative;width:720px;height:360px;margin-top:16px;';
  fanPanel.appendChild(fanStack);

  const pageLabels = [
    ['p.1', 'Abstract & Title'],
    ['p.2', '§1 Motivation'],
    ['p.3', 'Figure 2 · Loops'],
    ['p.4', '§2.3 Orchestrator'],
    ['p.6', 'Table 1 · Results'],
    ['p.8', 'Table 2 · DPC4'],
    ['p.35', 'Appendix F · Proofs'],
  ];
  const pageCards = pageLabels.map(([pg, title], i) => {
    const c = el('div', 'kf-light-card', `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <span style="font-family:var(--font-mono);font-size:13px;font-weight:700;color:#1A73E8;">${pg}</span>
        <span style="width:8px;height:8px;border-radius:50%;background:#34A853;"></span>
      </div>
      <div style="font-size:16px;font-weight:700;color:#1F1F1F;margin-bottom:12px;">${title}</div>
      <div style="display:flex;flex-direction:column;gap:6px;">
        <div style="height:6px;width:92%;border-radius:3px;background:#E2E8F0;"></div>
        <div style="height:6px;width:80%;border-radius:3px;background:#E2E8F0;"></div>
        <div style="height:6px;width:86%;border-radius:3px;background:#DBEAFE;"></div>
      </div>
      <div style="margin-top:14px;height:88px;border-radius:10px;background:linear-gradient(135deg,#EFF6FF,#F3E8FF);border:1px solid #BFDBFE;display:flex;align-items:center;justify-content:center;font-family:var(--font-mono);font-size:12px;color:#1E40AF;font-weight:700;">
        BBOX + 3D GEOM
      </div>
    `);
    c.style.cssText = `
      position:absolute;left:${20 + i * 74}px;top:${20 + Math.abs(i - 3) * 8}px;
      width:210px;height:252px;padding:16px;border-radius:16px;
      box-shadow:0 22px 48px rgba(0,0,0,0.45);
    `;
    fanStack.appendChild(c);
    return c;
  });

  // Three extraction capability pills below the fan
  const extractRow = el('div', '', '');
  extractRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:14px;margin-top:18px;';
  const exText = badge('paper', 'Structured Text · 35 Pages', 'blue');
  const exCrops = badge('deepmind', 'Figure Crops · 300 PPI', 'green');
  const exGeom = badge('webgl', 'Normalized 3D Layout Geometry', 'gemini');
  extractRow.append(exText, exCrops, exGeom);
  fanPanel.appendChild(extractRow);

  // =========================================================================
  // PHASE 3 (A2_04..A2_05): DeepMind Dataset Curator + Glowing PDF Bounding Boxes
  // =========================================================================
  const provFrame = new DeviceFrame({
    url: 'geminipaper.studio · DeepMind Dataset Curator & Provenance Viewer',
    theme: 'light',
    width: 1480,
    height: 780,
  });
  provFrame.setImage('/lf/ui/ui_provenance.png', 'DeepMind Dataset Curator with PDF provenance highlights');
  provFrame.wrap.style.zIndex = '18';
  layer.appendChild(provFrame.wrap);

  // Animated Google Blue Bounding-Box Lock Overlay positioned inside provFrame.screen
  const bboxOverlay = el('div', '', '');
  bboxOverlay.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:5;';
  provFrame.screen.appendChild(bboxOverlay);

  const BBOXES = [
    { left: '59.5%', top: '26%', width: '32%', height: '9%', label: 'FACT #01 · SWE-fficiency 15.02×' },
    { left: '59.5%', top: '42%', width: '32%', height: '10%', label: 'FACT #06 · vLLM 1.92× Gain' },
    { left: '59.5%', top: '60%', width: '32%', height: '11%', label: 'FACT #14 · DPC4 +6.31% IPC' },
  ];
  const bboxNodes = BBOXES.map((b) => {
    const box = el('div', '', `
      <span style="position:absolute;left:0;top:-26px;padding:3px 10px;border-radius:6px;background:#1A73E8;color:#FFFFFF;font-family:var(--font-mono);font-size:12px;font-weight:700;white-space:nowrap;box-shadow:0 4px 14px rgba(26,115,232,0.5);">${b.label}</span>
    `);
    box.style.cssText = `
      position:absolute;left:${b.left};top:${b.top};width:${b.width};height:${b.height};
      border:2.5px solid #1A73E8;border-radius:8px;
      background:rgba(26,115,232,0.16);
      box-shadow:0 0 0 4px rgba(26,115,232,0.18), 0 0 28px rgba(26,115,232,0.45);
      opacity:0;
    `;
    bboxOverlay.appendChild(box);
    return box;
  });

  // Floating 14/14 Provenance Audit Telemetry Card (bottom-left, safely above subtitles)
  const auditCard = el('div', 'kf-glass-card', `
    <div style="display:flex;align-items:center;gap:12px;margin-bottom:10px;">
      <span style="width:24px;height:24px;">${GOOGLE_ICONS.check}</span>
      <span style="font-family:var(--font-mono);font-size:14px;font-weight:700;letter-spacing:0.1em;color:#A8DAB5;">PROVENANCE LOCKED</span>
    </div>
    <div style="display:flex;align-items:baseline;gap:12px;">
      <span class="a2-fact-count kf-tabular" style="font-size:64px;font-weight:800;line-height:1;color:#FFFFFF;">0</span>
      <span class="kf-tabular" style="font-size:28px;font-weight:700;color:#8AB4F8;">/ 14</span>
      <span style="font-size:20px;font-weight:600;color:#CBD5E1;margin-left:4px;">verified facts</span>
    </div>
    <div class="a2-audit-pills" style="display:flex;gap:10px;margin-top:16px;"></div>
  `);
  auditCard.style.cssText = `
    position:absolute;left:72px;bottom:136px;padding:22px 28px;z-index:28;
    border-color:rgba(52,168,83,0.52);box-shadow:0 28px 72px rgba(0,0,0,0.6), 0 0 36px rgba(52,168,83,0.22);
  `;
  const factCountSpan = auditCard.querySelector('.a2-fact-count');
  const auditPillsRow = auditCard.querySelector('.a2-audit-pills');
  const pillZero = badge('check', 'Zero Hallucinations', 'green');
  const pillAudit = badge('shield', '100% Auditable', 'blue');
  auditPillsRow.append(pillZero, pillAudit);
  layer.appendChild(auditCard);

  // Cue timestamps
  const queryStr = 'DuoDiscover, arXiv 2610.17184';
  const tTypeStart = tA2;
  const tTypeEnd = at('A2_02', 'DeepMind');
  const tInstant = at('A2_02', 'instantly');
  const tExText = at('A2_03', 'structured');
  const tExCrops = at('A2_03', 'figure');
  const tExGeom = at('A2_03', '3D');
  const tBbox1 = at('A2_04', 'extracts');
  const tZero = at('A2_05', 'zero');
  const tAuditable = at('A2_05', 'auditable');

  // SFX accents
  sfx(tStart + 0.05, 'whoosh_soft', -9);
  sfx(tInstant, 'success_soft', -8);
  sfx(tA3 + 0.1, 'paper_slide', -8);
  sfx(tExText, 'glass_tick', -10);
  sfx(tExCrops, 'glass_tick', -10);
  sfx(tExGeom, 'glass_tick', -10);
  sfx(tA4 + 0.05, 'whoosh_soft', -8);
  sfx(tBbox1, 'ui_tick', -9);
  sfx(tA5 + 0.15, 'lock_in', -7);
  sfx(tZero, 'success_soft', -7);

  on((t) => {
    const actVis = env(t, tStart - 0.15, tActEnd, 0.45, 0.45);
    layer.style.opacity = String(actVis);
    if (actVis <= 0) return;

    // Top bar badges highlight per phase
    const inCurate = easeInOutCubic(p(t, tA4 - 0.3, tA4 + 0.35));
    bAntigravity.style.opacity = String(lerp(1, 0.55, inCurate));
    bFinder.style.opacity = String(lerp(1, 0.55, inCurate));
    bCurator.style.opacity = String(lerp(0.45, 1, inCurate));
    bCurator.style.transform = `scale(${lerp(0.95, 1.04, inCurate).toFixed(3)})`;

    // Phase 1 & 2: Resolver Frame + Live Typing + 35-Page Fan
    const resIn = easeOutExpo(p(t, tStart, tStart + 0.9));
    const shiftLeft = easeInOutCubic(p(t, tA3 - 0.15, tA3 + 0.7));
    const resOut = easeInOutCubic(p(t, tA4 - 0.35, tA4 + 0.25));
    const resOp = p(t, tStart, tStart + 0.3) * (1 - resOut);

    resolverFrame.setTransform({
      x: lerp(0, -420, shiftLeft),
      y: lerp(90, 56, resIn) + lerp(0, 12, shiftLeft),
      scale: lerp(0.84, 0.92, resIn) * lerp(1, 0.72, shiftLeft),
      rx: lerp(10, 2, resIn),
      ry: lerp(10, 2, resIn) + lerp(0, 16, shiftLeft),
      opacity: resOp,
    });

    // Live typing pill (active during A2_01..A2_02, hides as A2_03 fans out)
    const pillOp = p(t, tTypeStart - 0.35, tTypeStart) * (1 - easeOutCubic(p(t, tA3 - 0.2, tA3 + 0.25)));
    typePill.style.opacity = String(pillOp);
    if (pillOp > 0.001) {
      const typeU = p(t, tTypeStart, tTypeEnd);
      const chars = Math.floor(typeU * queryStr.length);
      typedSpan.textContent = queryStr.slice(0, chars);
      cursorSpan.style.opacity = typeU < 1 ? (Math.floor(t * 4) % 2 === 0 ? '1' : '0.2') : '0';
      const resU = spring(p(t, tInstant - 0.1, tInstant + 0.45));
      resolvedTag.style.opacity = String(p(t, tInstant - 0.1, tInstant + 0.15));
      resolvedTag.style.transform = `scale(${lerp(0.8, 1, resU).toFixed(4)})`;
    }

    // 35-Page Fan-Out (A2_03)
    const fanOp = p(t, tA3 - 0.05, tA3 + 0.35) * (1 - resOut);
    fanPanel.style.opacity = String(fanOp);
    if (fanOp > 0.001) {
      const countU = easeOutCubic(p(t, tA3 + 0.1, tA3 + 1.5));
      pgNumSpan.textContent = String(Math.round(countU * 35));
      pageCards.forEach((c, i) => {
        const u = spring(p(t, tA3 + 0.05 + i * 0.08, tA3 + 0.75 + i * 0.08));
        const rot = (i - 3) * 4.5;
        c.style.opacity = String(clamp(u));
        c.style.transform = `translate3d(${lerp(-90, 0, u).toFixed(1)}px, ${lerp(50, 0, u).toFixed(1)}px, 0) rotate(${rot.toFixed(1)}deg) scale(${lerp(0.84, 1, u).toFixed(4)})`;
      });
      const showPill = (node, tCue) => {
        const u = spring(p(t, tCue - 0.08, tCue + 0.5));
        node.style.opacity = String(p(t, tCue - 0.1, tCue + 0.18));
        node.style.transform = `translateY(${lerp(22, 0, u).toFixed(1)}px) scale(${lerp(0.88, 1, u).toFixed(4)})`;
      };
      showPill(exText, tExText);
      showPill(exCrops, tExCrops);
      showPill(exGeom, tExGeom);
    }

    // Phase 3: DeepMind Dataset Curator + Glowing PDF Bounding Boxes (A2_04..A2_05)
    const provIn = easeOutExpo(p(t, tA4 - 0.1, tA4 + 0.95));
    const provOp = p(t, tA4 - 0.15, tA4 + 0.35);
    const zoomIn = easeInOutCubic(p(t, tBbox1, tA5 + 1.5));
    provFrame.setTransform({
      x: lerp(80, 0, provIn) + lerp(0, -28, zoomIn),
      y: lerp(110, 52, provIn) + lerp(0, -14, zoomIn),
      scale: lerp(0.84, 0.94, provIn) + lerp(0, 0.07, zoomIn),
      rx: lerp(10, 2.5, provIn) * (1 - zoomIn * 0.6),
      ry: lerp(-10, -2, provIn) * (1 - zoomIn * 0.6),
      opacity: provOp,
    });

    // Lock bounding boxes sequentially
    bboxNodes.forEach((box, idx) => {
      const tb = tBbox1 + idx * 0.55;
      const u = spring(p(t, tb, tb + 0.55));
      const op = p(t, tb, tb + 0.2) * provOp;
      const pulse = 1 + 0.015 * Math.sin((t - tb) * 5);
      box.style.opacity = String(op);
      box.style.transform = `scale(${(lerp(1.18, 1, u) * pulse).toFixed(4)})`;
    });

    // 14/14 Provenance Audit Telemetry Card
    const cardU = spring(p(t, tA5 - 0.15, tA5 + 0.6));
    const cardOp = p(t, tA5 - 0.15, tA5 + 0.2);
    auditCard.style.opacity = String(cardOp);
    auditCard.style.transform = `translateY(${lerp(42, 0, cardU).toFixed(1)}px) scale(${lerp(0.9, 1, cardU).toFixed(4)})`;
    if (cardOp > 0.001) {
      const fc = easeOutCubic(p(t, tA5, tA5 + 1.1));
      factCountSpan.textContent = String(Math.round(fc * 14));
      const zU = spring(p(t, tZero - 0.08, tZero + 0.45));
      pillZero.style.opacity = String(p(t, tZero - 0.1, tZero + 0.15));
      pillZero.style.transform = `scale(${lerp(0.82, 1, zU).toFixed(4)})`;
      const aU = spring(p(t, tAuditable - 0.08, tAuditable + 0.45));
      pillAudit.style.opacity = String(p(t, tAuditable - 0.1, tAuditable + 0.15));
      pillAudit.style.transform = `scale(${lerp(0.82, 1, aU).toFixed(4)})`;
    }
  });
}
