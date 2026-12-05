// Act 2 V2 (A2_01..A2_04): Macro LoupeZoom Agentic Resolver + 35-Page 3D Arc + Laser-Scanned DeepMind Provenance
// 100% pure English, zero fade-to-black, macro readability on every UI shot.

export default function act2(ctx) {
  const {
    addLayer, el, badge, GOOGLE_ICONS, DeviceFrame, LoupeZoom,
    on, st, en, at, sfx, clamp, lerp, p, easeOutCubic, easeInOutCubic, easeOutExpo, spring, env,
  } = ctx;

  const tStart = st('A2_01');
  const tA2 = st('A2_02');
  const tA3 = st('A2_03');
  const tA4 = st('A2_04');
  const tActEnd = (st('A3_01') || (en('A2_04') + 0.4)) + 0.55; // 0.55s overlap with Act 3

  const layer = addLayer('act2-v2-ingest-curate', 12);

  // Top Keynote Header Bar
  const topBar = el('div', '', '');
  topBar.style.cssText = `
    position:absolute;left:72px;right:72px;top:40px;display:flex;align-items:center;
    justify-content:space-between;z-index:32;pointer-events:none;
  `;
  const topLeft = el('div', '', `
    <div class="kf-eyebrow" style="margin-bottom:4px;">STAGE 01–02 · DEEPMIND SCIENTIFIC LITERATURE</div>
    <div style="font-size:34px;font-weight:760;letter-spacing:-0.025em;color:#FFFFFF;">
      Agentic Resolve &amp; Verifiable Provenance
    </div>
  `);
  const topBadges = el('div', '', '');
  topBadges.style.cssText = 'display:flex;align-items:center;gap:12px;';
  const bAnti = badge('antigravity', 'Google Antigravity', 'blue');
  const bFinder = badge('deepmind', 'DeepMind Paper Finder', 'green');
  const bCurator = badge('deepmind', 'DeepMind Dataset Curator', 'green');
  topBadges.append(bAnti, bFinder, bCurator);
  topBar.append(topLeft, topBadges);
  layer.appendChild(topBar);

  // =========================================================================
  // PHASE 1 (A2_01..A2_02a): Resolver DeviceFrame + Macro LoupeZoom + Live Typing
  // =========================================================================
  const resolverFrame = new DeviceFrame({
    url: 'geminipaper.studio · 2-Step Agentic Paper Resolver',
    theme: 'light',
    width: 1220,
    height: 690,
  });
  resolverFrame.setImage('/lf/ui/ui_resolver.png', 'Agentic Paper Resolver');
  resolverFrame.wrap.style.zIndex = '14';
  layer.appendChild(resolverFrame.wrap);

  // Macro LoupeZoom magnifying the Resolver candidate card & input
  const resolverLoupe = new LoupeZoom({
    src: '/lf/ui/ui_resolver.png',
    focusX: 0.50,
    focusY: 0.44,
    zoom: 2.05,
    width: 680,
    height: 410,
    label: 'MACRO VIEW · AGENTIC RESOLVER',
    accent: '#4285F4',
  });
  resolverLoupe.el.style.cssText += 'position:absolute;right:68px;top:276px;z-index:26;';
  layer.appendChild(resolverLoupe.el);

  // Live animated typing search pill above the Resolver Loupe
  const typePill = el('div', 'kf-glass-card', `
    <div style="display:flex;align-items:center;gap:14px;">
      <span style="width:28px;height:28px;display:inline-flex;align-items:center;justify-content:center;">${GOOGLE_ICONS.antigravity}</span>
      <span class="a2v2-typed kf-tabular" style="font-size:23px;font-weight:650;color:#FFFFFF;"></span>
      <span class="a2v2-cursor" style="display:inline-block;width:3px;height:25px;background:#4285F4;border-radius:2px;"></span>
      <span class="a2v2-resolved" style="margin-left:auto;padding:5px 14px;border-radius:999px;background:rgba(52,168,83,0.22);border:1px solid rgba(52,168,83,0.58);color:#A8DAB5;font-size:14px;font-weight:700;">✓ PDF + HTML Ready</span>
    </div>
  `);
  typePill.style.cssText = `
    position:absolute;right:68px;top:178px;width:680px;padding:14px 20px;z-index:28;
    border-color:rgba(66,133,244,0.58);box-shadow:0 22px 54px rgba(0,0,0,0.58), 0 0 32px rgba(66,133,244,0.28);
  `;
  const typedSpan = typePill.querySelector('.a2v2-typed');
  const cursorSpan = typePill.querySelector('.a2v2-cursor');
  const resolvedTag = typePill.querySelector('.a2v2-resolved');
  layer.appendChild(typePill);

  // =========================================================================
  // PHASE 2 (A2_02b): 35 Floating Glass Pages Fanning in a 3D Arc
  // =========================================================================
  const arcPanel = el('div', '', '');
  arcPanel.style.cssText = 'position:absolute;right:64px;top:156px;width:960px;height:740px;z-index:24;pointer-events:none;perspective:1800px;';
  layer.appendChild(arcPanel);

  const arcHeader = el('div', '', '');
  arcHeader.style.cssText = 'display:flex;align-items:center;justify-content:space-between;margin-bottom:24px;';
  const procBadge = badge('deepmind', 'DeepMind Paper Processing', 'green');
  const pgCounter = el('div', 'kf-tabular', '<span class="a2v2-pg" style="font-size:54px;font-weight:800;color:#FFFFFF;">0</span><span style="font-size:22px;color:#9AA0A6;margin-left:10px;">/ 35 pages</span>');
  const pgNumSpan = pgCounter.querySelector('.a2v2-pg');
  arcHeader.append(procBadge, pgCounter);
  arcPanel.appendChild(arcHeader);

  const arcStage = el('div', '', '');
  arcStage.style.cssText = 'position:relative;width:940px;height:400px;transform-style:preserve-3d;';
  arcPanel.appendChild(arcStage);

  const ARC_PAGES = [
    ['p.1', 'Abstract', '#4285F4'],
    ['p.2', '§1 Intro', '#4285F4'],
    ['p.3', 'Fig 2 · Loops', '#9B72CB'],
    ['p.4', '§2.3 Fleet', '#9B72CB'],
    ['p.6', 'Table 1', '#34A853'],
    ['p.7', 'Fig 3 · vLLM', '#34A853'],
    ['p.8', 'Table 2 · DPC4', '#FBBC04'],
    ['p.10', 'Ablations', '#FBBC04'],
    ['p.35', 'Appendix F', '#D96570'],
  ];
  const arcCards = ARC_PAGES.map(([pg, title, col], i) => {
    const c = el('div', 'kf-light-card', `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <span style="font-family:var(--font-mono);font-size:12px;font-weight:800;color:${col};">${pg}</span>
        <span style="width:7px;height:7px;border-radius:50%;background:${col};"></span>
      </div>
      <div style="font-size:15px;font-weight:750;color:#111827;margin-bottom:10px;">${title}</div>
      <div style="display:flex;flex-direction:column;gap:5px;">
        <div style="height:5px;width:92%;border-radius:3px;background:#E2E8F0;"></div>
        <div style="height:5px;width:78%;border-radius:3px;background:#E2E8F0;"></div>
        <div style="height:5px;width:85%;border-radius:3px;background:${col}33;"></div>
      </div>
      <div style="margin-top:12px;height:80px;border-radius:9px;background:linear-gradient(135deg,${col}22,#F8FAFC);border:1px solid ${col}55;display:flex;align-items:center;justify-content:center;font-family:var(--font-mono);font-size:11px;font-weight:700;color:#1F2937;">
        300 PPI · GEOM
      </div>
    `);
    c.style.cssText = `
      position:absolute;left:${i * 86}px;top:40px;width:186px;height:236px;padding:14px;border-radius:16px;
      box-shadow:0 24px 52px rgba(0,0,0,0.52), 0 0 0 1px rgba(255,255,255,0.85);
    `;
    arcStage.appendChild(c);
    return c;
  });

  const exRow = el('div', '', '');
  exRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:14px;margin-top:10px;';
  const exText = badge('paper', 'Structured Text · 35 Pages', 'blue');
  const exCrops = badge('deepmind', 'Figure Crops · 300 PPI', 'green');
  const exGeom = badge('webgl', 'Normalized 3D Layout Geometry', 'gemini');
  exRow.append(exText, exCrops, exGeom);
  arcPanel.appendChild(exRow);

  // =========================================================================
  // PHASE 3 (A2_03..A2_04): DeepMind Dataset Curator + Vertical Laser Scan + Macro Loupe + 14/14 Lock
  // =========================================================================
  const provFrame = new DeviceFrame({
    url: 'geminipaper.studio · DeepMind Dataset Curator & Provenance Viewer',
    theme: 'light',
    width: 1360,
    height: 740,
  });
  provFrame.setImage('/lf/ui/ui_provenance.png', 'DeepMind Dataset Curator');
  provFrame.wrap.style.zIndex = '18';
  layer.appendChild(provFrame.wrap);

  // Macro LoupeZoom on the right-hand PDF Provenance pane with animated Laser Scan Beam & Bounding Boxes!
  const provLoupe = new LoupeZoom({
    src: '/lf/ui/ui_provenance.png',
    focusX: 0.74,
    focusY: 0.45,
    zoom: 2.1,
    width: 720,
    height: 490,
    label: 'VERBATIM PDF PROVENANCE · BOUNDING-BOX LOCK',
    accent: '#1A73E8',
  });
  provLoupe.el.style.cssText += 'position:absolute;right:64px;top:172px;z-index:26;';
  layer.appendChild(provLoupe.el);

  // Vertical Glowing Google Blue Laser Scan Beam inside provLoupe
  const laserBeam = el('div', '', '');
  laserBeam.style.cssText = `
    position:absolute;left:0;right:0;top:0;height:6px;z-index:12;pointer-events:none;
    background:linear-gradient(90deg, transparent 0%, #4285F4 20%, #8AB4F8 50%, #4285F4 80%, transparent 100%);
    box-shadow:0 0 24px 6px rgba(66,133,244,0.85), 0 0 48px 12px rgba(66,133,244,0.45);
    opacity:0;
  `;
  provLoupe.el.appendChild(laserBeam);

  // 3 Glowing Google Blue Bounding Boxes locked as the laser passes
  const LOCK_BOXES = [
    { top: 112, height: 68, label: 'FACT #01 · SWE-fficiency 15.02×', lockY: 0.25 },
    { top: 218, height: 74, label: 'FACT #06 · vLLM 1.92× Gain', lockY: 0.50 },
    { top: 336, height: 76, label: 'FACT #14 · DPC4 +6.31% IPC', lockY: 0.76 },
  ];
  const lockNodes = LOCK_BOXES.map((b) => {
    const box = el('div', '', `
      <span style="position:absolute;left:0;top:-26px;padding:3px 10px;border-radius:6px;background:#1A73E8;color:#FFFFFF;font-family:var(--font-mono);font-size:12px;font-weight:750;white-space:nowrap;box-shadow:0 4px 16px rgba(26,115,232,0.6);">${b.label}</span>
    `);
    box.style.cssText = `
      position:absolute;left:56px;right:56px;top:${b.top}px;height:${b.height}px;z-index:11;
      border:2.5px solid #1A73E8;border-radius:10px;background:rgba(26,115,232,0.18);
      box-shadow:0 0 0 4px rgba(26,115,232,0.2), 0 0 28px rgba(26,115,232,0.5);
      opacity:0;pointer-events:none;
    `;
    provLoupe.el.appendChild(box);
    return { box, lockY: b.lockY };
  });

  // Floating 14/14 Provenance Audit Telemetry Card (bottom-left, safely above subtitles)
  const auditCard = el('div', 'kf-glass-card', `
    <div style="display:flex;align-items:center;gap:12px;margin-bottom:10px;">
      <span style="width:26px;height:26px;">${GOOGLE_ICONS.check}</span>
      <span style="font-family:var(--font-mono);font-size:14px;font-weight:750;letter-spacing:0.1em;color:#A8DAB5;">PROVENANCE VERIFIED</span>
    </div>
    <div style="display:flex;align-items:baseline;gap:12px;">
      <span class="a2v2-cnt kf-tabular" style="font-size:68px;font-weight:850;line-height:1;color:#FFFFFF;">0</span>
      <span class="kf-tabular" style="font-size:30px;font-weight:750;color:#8AB4F8;">/ 14</span>
      <span style="font-size:20px;font-weight:600;color:#CBD5E1;margin-left:4px;">verified facts</span>
    </div>
    <div class="a2v2-pills" style="display:flex;gap:10px;margin-top:16px;"></div>
  `);
  auditCard.style.cssText = `
    position:absolute;left:68px;bottom:132px;padding:22px 28px;z-index:30;
    border-color:rgba(52,168,83,0.55);box-shadow:0 28px 72px rgba(0,0,0,0.62), 0 0 40px rgba(52,168,83,0.24);
  `;
  const factCountSpan = auditCard.querySelector('.a2v2-cnt');
  const auditPills = auditCard.querySelector('.a2v2-pills');
  const pillZero = badge('check', 'Zero Hallucinations', 'green');
  const pillAudit = badge('shield', '100% Auditable', 'blue');
  auditPills.append(pillZero, pillAudit);
  layer.appendChild(auditCard);

  // Cue timestamps
  const queryStr = 'DuoDiscover, arXiv 2610.17184';
  const tTypeStart = tA2;
  const tTypeEnd = at('A2_02', 'DeepMind');
  const tProc = at('A2_02', 'Processing');
  const tExText = at('A2_02', 'text');
  const tExCrops = at('A2_02', 'figure');
  const tExGeom = at('A2_02', '3D');
  const tScanStart = at('A2_03', 'extracts');
  const tZero = at('A2_04', 'zero');
  const tAuditable = at('A2_04', 'auditable');

  // SFX accents
  sfx(tStart + 0.05, 'whoosh_soft', -8);
  sfx(tTypeEnd, 'success_soft', -8);
  sfx(tProc, 'paper_slide', -8);
  sfx(tExText, 'glass_tick', -10);
  sfx(tExCrops, 'glass_tick', -10);
  sfx(tExGeom, 'glass_tick', -10);
  sfx(tA3 + 0.05, 'whoosh_soft', -8);
  sfx(tScanStart, 'reveal_shimmer', -7);
  sfx(tA4 + 0.1, 'lock_in', -7);
  sfx(tZero, 'success_soft', -7);

  on((t) => {
    const actVis = env(t, tStart - 0.35, tActEnd, 0.5, 0.55);
    layer.style.opacity = String(actVis);
    if (actVis <= 0) return;

    const handoffOut = easeInOutCubic(p(t, tActEnd - 0.55, tActEnd));
    const inCurate = easeInOutCubic(p(t, tA3 - 0.3, tA3 + 0.35));

    bAnti.style.opacity = String(lerp(1, 0.5, inCurate));
    bFinder.style.opacity = String(lerp(1, 0.5, inCurate));
    bCurator.style.opacity = String(lerp(0.45, 1, inCurate));
    bCurator.style.transform = `scale(${lerp(0.95, 1.05, inCurate).toFixed(3)})`;

    // Phase 1 & 2: Resolver Frame + Loupe -> 35-Page 3D Arc
    const resIn = easeOutExpo(p(t, tStart - 0.1, tStart + 0.85));
    const toArc = easeInOutCubic(p(t, tProc - 0.25, tProc + 0.55));
    const resOut = easeInOutCubic(p(t, tA3 - 0.35, tA3 + 0.25));
    const resOp = p(t, tStart - 0.15, tStart + 0.25) * (1 - resOut);

    resolverFrame.setTransform({
      x: lerp(-120, -240, resIn) + lerp(0, -260, toArc),
      y: lerp(96, 56, resIn),
      scale: lerp(0.80, 0.86, resIn) * lerp(1, 0.72, toArc),
      rx: lerp(10, 3, resIn),
      ry: lerp(12, 8, resIn) + lerp(0, 12, toArc),
      opacity: resOp,
    });

    // Resolver Macro Loupe + Live Typing Pill (active A2_01..tProc)
    const loupe1Op = p(t, tStart + 0.15, tStart + 0.55) * (1 - toArc);
    const loupe1In = spring(p(t, tStart + 0.15, tStart + 0.85));
    resolverLoupe.setFocus(0.50, lerp(0.41, 0.49, p(t, tTypeStart, tProc)), 2.05);
    resolverLoupe.setTransform({
      x: lerp(60, 0, loupe1In),
      y: lerp(24, 0, loupe1In),
      scale: lerp(0.88, 1, loupe1In),
      rx: 2,
      ry: -6,
      opacity: loupe1Op,
    });

    const pillOp = p(t, tTypeStart - 0.35, tTypeStart) * (1 - toArc);
    typePill.style.opacity = String(pillOp);
    if (pillOp > 0.001) {
      const typeU = p(t, tTypeStart, tTypeEnd);
      typedSpan.textContent = queryStr.slice(0, Math.floor(typeU * queryStr.length));
      cursorSpan.style.opacity = typeU < 1 ? (Math.floor(t * 5) % 2 === 0 ? '1' : '0.2') : '0';
      const rU = spring(p(t, tTypeEnd - 0.1, tTypeEnd + 0.45));
      resolvedTag.style.opacity = String(p(t, tTypeEnd - 0.1, tTypeEnd + 0.15));
      resolvedTag.style.transform = `scale(${lerp(0.82, 1, rU).toFixed(4)})`;
    }

    // Phase 2: 35-Page 3D Arc (tProc..tA3)
    const arcOp = p(t, tProc - 0.1, tProc + 0.3) * (1 - resOut);
    arcPanel.style.opacity = String(arcOp);
    if (arcOp > 0.001) {
      const cU = easeOutCubic(p(t, tProc, tProc + 1.3));
      pgNumSpan.textContent = String(Math.round(cU * 35));
      arcCards.forEach((c, i) => {
        const u = spring(p(t, tProc + i * 0.05, tProc + 0.65 + i * 0.05));
        const mid = i - 4;
        const archY = mid * mid * 5.2;
        const rotY = mid * -5.5;
        const rotZ = mid * 3.2;
        c.style.opacity = String(clamp(u));
        c.style.transform = `translate3d(${lerp(-60, 0, u).toFixed(1)}px, ${(archY + lerp(60, 0, u)).toFixed(1)}px, ${(40 - Math.abs(mid) * 14).toFixed(1)}px) rotateY(${rotY.toFixed(1)}deg) rotateZ(${rotZ.toFixed(1)}deg) scale(${lerp(0.82, 1, u).toFixed(4)})`;
      });
      const showPill = (node, tCue) => {
        const u = spring(p(t, tCue - 0.08, tCue + 0.45));
        node.style.opacity = String(p(t, tCue - 0.1, tCue + 0.18));
        node.style.transform = `translateY(${lerp(20, 0, u).toFixed(1)}px) scale(${lerp(0.86, 1, u).toFixed(4)})`;
      };
      showPill(exText, tExText);
      showPill(exCrops, tExCrops);
      showPill(exGeom, tExGeom);
    }

    // Phase 3: DeepMind Dataset Curator + Macro Loupe + Laser Scan Beam (A2_03..A2_04)
    const provIn = easeOutExpo(p(t, tA3 - 0.1, tA3 + 0.85));
    const provOp = p(t, tA3 - 0.15, tA3 + 0.3) * (1 - handoffOut * 0.85);
    provFrame.setTransform({
      x: lerp(-100, -210, provIn),
      y: lerp(96, 56, provIn),
      scale: lerp(0.80, 0.86, provIn) + lerp(0, 0.08, handoffOut),
      rx: lerp(10, 3, provIn),
      ry: lerp(12, 8, provIn),
      opacity: provOp,
    });

    const pLoupeU = spring(p(t, tA3 + 0.05, tA3 + 0.8));
    provLoupe.setFocus(0.74, lerp(0.42, 0.50, p(t, tScanStart, tActEnd)), 2.1);
    provLoupe.setTransform({
      x: lerp(72, 0, pLoupeU),
      y: lerp(26, 0, pLoupeU),
      scale: lerp(0.86, 1, pLoupeU),
      rx: 2,
      ry: -5,
      opacity: provOp,
    });

    // Vertical laser scan sweep across provLoupe (0 -> 490px)
    const scanU = p(t, tScanStart, tScanStart + 2.2);
    const beamOp = env(t, tScanStart, tScanStart + 2.35, 0.18, 0.35) * provOp;
    laserBeam.style.opacity = String(beamOp);
    laserBeam.style.transform = `translateY(${lerp(10, 480, scanU).toFixed(1)}px)`;

    // Bounding boxes lock as laser beam crosses each lockY
    lockNodes.forEach(({ box, lockY }) => {
      const hitU = p(scanU, lockY - 0.04, lockY + 0.14);
      const pulse = 1 + 0.014 * Math.sin((t - tScanStart) * 5.5);
      box.style.opacity = String(easeOutCubic(hitU) * provOp);
      box.style.transform = `scale(${(lerp(1.16, 1, spring(hitU)) * pulse).toFixed(4)})`;
    });

    // 14/14 Provenance Audit Telemetry Card
    const cardU = spring(p(t, tA4 - 0.15, tA4 + 0.55));
    const cardOp = p(t, tA4 - 0.15, tA4 + 0.2) * (1 - handoffOut);
    auditCard.style.opacity = String(cardOp);
    auditCard.style.transform = `translateY(${lerp(42, 0, cardU).toFixed(1)}px) scale(${lerp(0.88, 1, cardU).toFixed(4)})`;
    if (cardOp > 0.001) {
      factCountSpan.textContent = String(Math.round(easeOutCubic(p(t, tA4, tA4 + 1.0)) * 14));
      const zU = spring(p(t, tZero - 0.08, tZero + 0.45));
      pillZero.style.opacity = String(p(t, tZero - 0.1, tZero + 0.15));
      pillZero.style.transform = `scale(${lerp(0.82, 1, zU).toFixed(4)})`;
      const aU = spring(p(t, tAuditable - 0.08, tAuditable + 0.45));
      pillAudit.style.opacity = String(p(t, tAuditable - 0.1, tAuditable + 0.15));
      pillAudit.style.transform = `scale(${lerp(0.82, 1, aU).toFixed(4)})`;
    }
  });
}
