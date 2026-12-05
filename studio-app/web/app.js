// Gemini Paper Studio — Real-Time Paper-to-Video Workbench (ES Module, Pure English)

const ICONS = {
  antigravity: `<svg viewBox="0 0 18 18" fill="none" aria-hidden="true"><circle cx="9" cy="9" r="7.2" stroke="#4285F4" stroke-width="1.4"/><path d="M5.5 12.2L9 4.5l3.5 7.7M6.8 9.8h4.4" stroke="#4285F4" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  deepmind: `<svg viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M9 2.2l5.6 2.3v4.4c0 3.4-2.4 6-5.6 7-3.2-1-5.6-3.6-5.6-7V4.5L9 2.2Z" stroke="#188038" stroke-width="1.4" fill="#188038" fill-opacity="0.12"/><path d="M6.6 9.1l1.7 1.7 3.3-3.5" stroke="#188038" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  gemini: `<svg viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M9 1.8C9.9 5.9 12.1 8.1 16.2 9C12.1 9.9 9.9 12.1 9 16.2C8.1 12.1 5.9 9.9 1.8 9C5.9 8.1 8.1 5.9 9 1.8Z" fill="url(#gc-ic-gem)"/><defs><linearGradient id="gc-ic-gem" x1="2" y1="2" x2="16" y2="16" gradientUnits="userSpaceOnUse"><stop stop-color="#4285F4"/><stop offset="0.52" stop-color="#9B72CB"/><stop offset="1" stop-color="#D96570"/></linearGradient></defs></svg>`,
  vertex: `<svg viewBox="0 0 18 18" fill="none" aria-hidden="true"><polygon points="9,1.8 15.2,5.4 15.2,12.6 9,16.2 2.8,12.6 2.8,5.4" stroke="#4285F4" stroke-width="1.4" fill="#4285F4" fill-opacity="0.1"/><circle cx="9" cy="9" r="2.2" fill="#4285F4"/></svg>`,
  audio: `<svg viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M3 9v0M6 6v6M9 3.5v11M12 5.5v7M15 8v2" stroke="#E37400" stroke-width="1.7" stroke-linecap="round"/></svg>`,
  flow: `<svg viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M9 2.2l6 3.5v6.6l-6 3.5-6-3.5V5.7l6-3.5Z" stroke="#9B72CB" stroke-width="1.4" fill="#9B72CB" fill-opacity="0.12"/><path d="M7.5 6.8l4 2.2-4 2.2V6.8Z" fill="#9B72CB"/></svg>`,
  lyria: `<svg viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M7 13.2a1.8 1.8 0 1 1-3.6 0 1.8 1.8 0 0 1 3.6 0Zm7-1.4a1.8 1.8 0 1 1-3.6 0 1.8 1.8 0 0 1 3.6 0Z" fill="#0F9D58"/><path d="M7 13.2V5l7-1.5v8.3" stroke="#0F9D58" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  ultra: `<svg viewBox="0 0 18 18" fill="none" aria-hidden="true"><rect x="2.2" y="3.5" width="13.6" height="11" rx="3" stroke="#D96570" stroke-width="1.4" fill="#D96570" fill-opacity="0.1"/><path d="M6.2 7v2.4a2.8 2.8 0 0 0 5.6 0V7" stroke="#D96570" stroke-width="1.5" stroke-linecap="round"/></svg>`,
};

const STAGE_META = [
  {
    id: 'ingest', num: '1', title: 'Paper Ingest & Parse', en: 'INGEST',
    desc: 'PDF / arXiv ingestion, page rasterization, and figure extraction',
    railIcon: 'antigravity', railService: 'Antigravity · DeepMind Paper Finder',
    suite: [
      { icon: 'antigravity', label: 'Google Antigravity' },
      { icon: 'deepmind', label: 'DeepMind Paper Finder & Processing' },
    ],
  },
  {
    id: 'curate', num: '2', title: 'Provenance Curation', en: 'CURATE',
    desc: 'Scientific Literature metric extraction with normalized PDF bounding boxes',
    railIcon: 'deepmind', railService: 'DeepMind Dataset Curator',
    suite: [
      { icon: 'deepmind', label: 'DeepMind Dataset Curator' },
      { icon: 'antigravity', label: 'Provenance Viewer' },
    ],
  },
  {
    id: 'script', num: '3', title: 'Lecture Plan & Script', en: 'SCRIPT',
    desc: 'Lecture outline plan.md, line-by-line script.json, and fact-check audit',
    railIcon: 'gemini', railService: 'Gemini 4 · Citation Checker',
    suite: [
      { icon: 'gemini', label: 'Gemini 4' },
      { icon: 'deepmind', label: 'Citation Checker' },
    ],
  },
  {
    id: 'voice', num: '4', title: 'Gemini TTS Voiceover', en: 'VOICE',
    desc: 'Gemini TTS paragraph synthesis, forced alignment, and hook pacing check',
    railIcon: 'audio', railService: 'Gemini 3.8 Flash TTS · Vertex AI',
    suite: [
      { icon: 'audio', label: 'Gemini 3.8 Flash TTS' },
      { icon: 'vertex', label: 'Vertex AI' },
    ],
  },
  {
    id: 'visual', num: '5', title: '2D/3D Visual Staging', en: 'VISUAL',
    desc: 'paper-studio MechSet 2D/3D modules and rendered preview contact sheets',
    railIcon: 'flow', railService: 'Gemini 4 · Nano Banana Pro / Flow',
    suite: [
      { icon: 'gemini', label: 'Gemini 4' },
      { icon: 'flow', label: 'Nano Banana Pro / Google Flow' },
    ],
  },
  {
    id: 'export', num: '6', title: 'Final Mix & Delivery', en: 'EXPORT',
    desc: 'Final v4 mixed MP4 theater, live synced SRT captions, chapters, and export',
    railIcon: 'lyria', railService: 'Vertex Review · Lyria · AI Ultra',
    suite: [
      { icon: 'vertex', label: 'Vertex AI Gemini Review' },
      { icon: 'lyria', label: 'Lyria' },
      { icon: 'ultra', label: 'Google AI Ultra' },
    ],
  },
];

const REFERENCE_RUN_ID = 'duodiscover-2610.17184';

const state = {
  runs: [],
  currentRunId: null,
  previousLiveRunId: null,
  runData: null,
  activeStage: 'ingest',
  autoFollow: true,
  sse: null,
  events: [],
  seenEventSeqs: new Set(),
  streamOpen: true,
  clockOffsetMs: 0,
  timerIntervalId: null,
  // Stage-specific UI state
  ingestViewMode: 'pages', // 'pages' | 'pdf' | 'figures'
  ingestSelectedPage: 1,
  curateSearch: '',
  curateSelectedIdx: 0,
  scriptDocTab: 'plan',
  scriptSearch: '',
  scriptSceneFilter: 'all',
  // Live 2D/3D stage preview handles (cleaned up on stage switch)
  stagePlaying: false,
  stageCurrentTime: 0,
  stageRafId: null,
  stagePollId: null,
  stageResizeObs: null,
  // Prevent unnecessary DOM tear-down on live SSE updates
  lastInspectorSig: '',
  // Parsed SRT cues for active video
  srtCues: [],
  // 2-step agentic resolver state
  resolvedCandidates: [],
  selectedCandidateIdx: 0,
  lastResolveQuery: '',
  // Kinetic unlock tracking (populated on initial load, diffed on SSE)
  seenClips: new Set(),
  seenModules: new Set(),
  seenStills: new Set(),
  seenCovers: new Set(),
  seenDoneStages: new Set(),
  seenFactCount: 0,
  newlyUnlocked: new Set(),
  // Director feedback bar state
  feedbackAction: 'optimize',
  activeClipId: null,
  clipAudioEl: null,
  launchFilmCues: [],
  launchFilmVer: 'v2',
};

// DOM references
const el = {
  runSelect: document.getElementById('runSelect'),
  refreshBtn: document.getElementById('refreshBtn'),
  sseStatus: document.getElementById('sseStatus'),
  themeToggleBtn: document.getElementById('themeToggleBtn'),
  themeIconSun: document.getElementById('themeIconSun'),
  themeIconMoon: document.getElementById('themeIconMoon'),
  toggleStreamBtn: document.getElementById('toggleStreamBtn'),
  closeStreamBtn: document.getElementById('closeStreamBtn'),
  eventCountBadge: document.getElementById('eventCountBadge'),
  newRunBtn: document.getElementById('newRunBtn'),
  runBadge: document.getElementById('runBadge'),
  runTitle: document.getElementById('runTitle'),
  runIdTag: document.getElementById('runIdTag'),
  runElapsedBadge: document.getElementById('runElapsedBadge'),
  runElapsedValue: document.getElementById('runElapsedValue'),
  parallelPill: document.getElementById('parallelPill'),
  autoFollowToggle: document.getElementById('autoFollowToggle'),
  pipelineStepper: document.getElementById('pipelineStepper'),
  workspaceGrid: document.getElementById('workspaceGrid'),
  stageInspector: document.getElementById('stageInspector'),
  activityPanel: document.getElementById('activityPanel'),
  activityStream: document.getElementById('activityStream'),
  liveActivityCount: document.getElementById('liveActivityCount'),
  // New run modal (2-step agentic resolve & confirm)
  newRunModal: document.getElementById('newRunModal'),
  newRunModalSub: document.getElementById('newRunModalSub'),
  modalStepPill1: document.getElementById('modalStepPill1'),
  modalStepPill2: document.getElementById('modalStepPill2'),
  closeNewRunModal: document.getElementById('closeNewRunModal'),
  cancelNewRunBtn: document.getElementById('cancelNewRunBtn'),
  resolveForm: document.getElementById('resolveForm'),
  paperQueryInput: document.getElementById('paperQueryInput'),
  resolveLoading: document.getElementById('resolveLoading'),
  resolveFeedback: document.getElementById('resolveFeedback'),
  resolveSubmitBtn: document.getElementById('resolveSubmitBtn'),
  confirmRunForm: document.getElementById('confirmRunForm'),
  resolvedIntentBox: document.getElementById('resolvedIntentBox'),
  resolvedIntentText: document.getElementById('resolvedIntentText'),
  candidateList: document.getElementById('candidateList'),
  shortInput: document.getElementById('shortInput'),
  backToStep1Btn: document.getElementById('backToStep1Btn'),
  newRunFeedback: document.getElementById('newRunFeedback'),
  submitNewRunBtn: document.getElementById('submitNewRunBtn'),
  // Lightbox modal
  lightboxModal: document.getElementById('lightboxModal'),
  lightboxImg: document.getElementById('lightboxImg'),
  lightboxCaption: document.getElementById('lightboxCaption'),
  lightboxOpenRaw: document.getElementById('lightboxOpenRaw'),
  closeLightboxBtn: document.getElementById('closeLightboxBtn'),
  toastStack: document.getElementById('toastStack'),
  // 3-min launch film modal
  launchFilmBtn: document.getElementById('launchFilmBtn'),
  launchFilmModal: document.getElementById('launchFilmModal'),
  closeLaunchFilmBtn: document.getElementById('closeLaunchFilmBtn'),
  launchFilmVideo: document.getElementById('launchFilmVideo'),
  launchFilmSrtText: document.getElementById('launchFilmSrtText'),
  launchFilmSrtTime: document.getElementById('launchFilmSrtTime'),
  launchFilmMetaBadge: document.getElementById('launchFilmMetaBadge'),
  launchFilmDlSrt: document.getElementById('launchFilmDlSrt'),
  launchFilmDlMp4: document.getElementById('launchFilmDlMp4'),
};

// ---------- Utilities & Server-Calibrated Timers ----------

function showUnlockToast(message) {
  if (!el.toastStack || !message) return;
  const toast = document.createElement('div');
  toast.className = 'unlock-toast';
  toast.innerHTML = `<span class="toast-sparkle"></span><span>${esc(message)}</span>`;
  el.toastStack.appendChild(toast);
  while (el.toastStack.children.length > 4) {
    el.toastStack.removeChild(el.toastStack.firstChild);
  }
  setTimeout(() => {
    toast.classList.add('toast-out');
    setTimeout(() => toast.remove(), 260);
  }, 3500);
}

function resetUnlockTracking() {
  state.seenClips = new Set();
  state.seenModules = new Set();
  state.seenStills = new Set();
  state.seenCovers = new Set();
  state.seenDoneStages = new Set();
  state.seenFactCount = 0;
  state.newlyUnlocked = new Set();
}

function detectUnlocks(data, fromSse) {
  const fresh = new Set();
  const clips = Array.isArray(data.voice_clips) ? data.voice_clips : [];
  const mods = Array.isArray(data.film_modules) ? data.film_modules : [];
  const stills = Array.isArray(data.stills) ? data.stills : [];
  const covers = Array.isArray(data.covers) ? data.covers : [];
  const factsLen = normalizeFacts(data.facts_curated).length;
  const stages = Array.isArray(data.stages) ? data.stages : [];

  if (!fromSse) {
    clips.forEach((c) => state.seenClips.add(c.id));
    mods.forEach((m) => state.seenModules.add(m.name));
    stills.forEach((s) => state.seenStills.add(s.path || s.url));
    covers.forEach((c) => state.seenCovers.add(c.path || c.url));
    stages.forEach((s) => { if (s.status === 'done') state.seenDoneStages.add(s.id); });
    state.seenFactCount = factsLen;
    state.newlyUnlocked = new Set();
    return;
  }

  let newClips = 0;
  for (const c of clips) {
    if (!state.seenClips.has(c.id)) {
      state.seenClips.add(c.id);
      fresh.add(`clip:${c.id}`);
      newClips++;
    }
  }
  if (newClips > 0) {
    showUnlockToast(`+${newClips} Audio Clip${newClips > 1 ? 's' : ''} Ready (${state.seenClips.size} total)`);
  }

  let newMods = 0;
  for (const m of mods) {
    if (!state.seenModules.has(m.name)) {
      state.seenModules.add(m.name);
      fresh.add(`mod:${m.name}`);
      newMods++;
    }
  }
  if (newMods > 0) {
    showUnlockToast(`+${newMods} Visual Module${newMods > 1 ? 's' : ''} Landed`);
  }

  let newStills = 0;
  for (const s of stills) {
    const k = s.path || s.url;
    if (!state.seenStills.has(k)) {
      state.seenStills.add(k);
      fresh.add(`still:${k}`);
      newStills++;
    }
  }
  if (newStills > 0) {
    showUnlockToast(`+${newStills} Preview Still${newStills > 1 ? 's' : ''} Rendered`);
  }

  let newCovers = 0;
  for (const c of covers) {
    const k = c.path || c.url;
    if (!state.seenCovers.has(k)) {
      state.seenCovers.add(k);
      fresh.add(`cover:${k}`);
      newCovers++;
    }
  }
  if (newCovers > 0) {
    showUnlockToast(`+${newCovers} Cover Poster${newCovers > 1 ? 's' : ''} Ready`);
  }

  if (factsLen > state.seenFactCount) {
    const diff = factsLen - state.seenFactCount;
    state.seenFactCount = factsLen;
    showUnlockToast(`+${diff} Provenance Fact${diff > 1 ? 's' : ''} Verified`);
  }

  for (const s of stages) {
    if (s.status === 'done' && !state.seenDoneStages.has(s.id)) {
      state.seenDoneStages.add(s.id);
      fresh.add(`stage:${s.id}`);
      const meta = STAGE_META.find((m) => m.id === s.id);
      showUnlockToast(`Stage Complete: ${meta ? meta.title : s.label || s.id}`);
    }
  }

  state.newlyUnlocked = fresh;
}

function esc(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDuration(sec) {
  if (typeof sec !== 'number' || Number.isNaN(sec) || sec < 0) return '—';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const frac = sec < 10 ? `.${Math.floor((sec % 1) * 10)}` : '';
  return m > 0 ? `${m}:${String(s).padStart(2, '0')}` : `${s}${frac}s`;
}

function formatTimecode(sec) {
  if (typeof sec !== 'number' || Number.isNaN(sec)) return '00:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function calibrateClock(payload) {
  if (payload && typeof payload.server_now_ms === 'number' && !Number.isNaN(payload.server_now_ms)) {
    state.clockOffsetMs = payload.server_now_ms - Date.now();
  }
}

function calibratedNowMs() {
  return Date.now() + (state.clockOffsetMs || 0);
}

function formatTimer(seconds) {
  if (typeof seconds !== 'number' || Number.isNaN(seconds) || seconds < 0) return '—';
  const total = Math.max(0, Math.floor(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function computeStageSeconds(stage) {
  if (!stage) return null;
  const status = stage.status || 'pending';
  if (status === 'pending') return null;
  if (status === 'running') {
    const startMs =
      typeof stage.started_at_ms === 'number'
        ? stage.started_at_ms
        : stage.started_at
          ? Date.parse(stage.started_at)
          : NaN;
    if (!Number.isNaN(startMs)) {
      return Math.max(0, (calibratedNowMs() - startMs) / 1000);
    }
    return typeof stage.elapsed_s === 'number' ? Math.max(0, stage.elapsed_s) : 0;
  }
  if (typeof stage.elapsed_s === 'number' && !Number.isNaN(stage.elapsed_s)) {
    return Math.max(0, stage.elapsed_s);
  }
  const t0 = typeof stage.started_at_ms === 'number' ? stage.started_at_ms : Date.parse(stage.started_at || '');
  const t1 = typeof stage.finished_at_ms === 'number' ? stage.finished_at_ms : Date.parse(stage.finished_at || '');
  if (!Number.isNaN(t0) && !Number.isNaN(t1)) {
    return Math.max(0, (t1 - t0) / 1000);
  }
  return null;
}

function computeRunTotalSeconds(d) {
  if (!d || d.is_reference) return null;
  const anyRunning = d.status === 'running' || (d.stages || []).some((s) => s.status === 'running');
  if (anyRunning) {
    const startMs =
      typeof d.started_at_ms === 'number'
        ? d.started_at_ms
        : d.created_at
          ? Date.parse(d.created_at)
          : NaN;
    if (!Number.isNaN(startMs)) {
      return Math.max(0, (calibratedNowMs() - startMs) / 1000);
    }
  }
  if (typeof d.total_elapsed_s === 'number' && !Number.isNaN(d.total_elapsed_s)) {
    return Math.max(0, d.total_elapsed_s);
  }
  return null;
}

function tickLiveTimers() {
  const d = state.runData;
  if (!d) return;

  for (const s of d.stages || []) {
    const node = el.pipelineStepper.querySelector(`[data-stage-timer="${s.id}"]`);
    if (!node) continue;
    const sec = computeStageSeconds(s);
    node.textContent = sec === null ? (s.status === 'pending' ? '—' : '00:00') : formatTimer(sec);
  }

  if (el.runElapsedBadge && el.runElapsedValue) {
    const totalSec = computeRunTotalSeconds(d);
    if (totalSec === null) {
      el.runElapsedBadge.classList.add('hidden');
    } else {
      const anyRunning = d.status === 'running' || (d.stages || []).some((s) => s.status === 'running');
      el.runElapsedBadge.classList.remove('hidden');
      el.runElapsedBadge.classList.toggle('is-live', anyRunning);
      el.runElapsedValue.textContent = formatTimer(totalSec);
    }
  }
}

function startLiveTicker() {
  if (state.timerIntervalId) clearInterval(state.timerIntervalId);
  state.timerIntervalId = setInterval(tickLiveTimers, 1000);
}

function syncThemeIcons() {
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  if (el.themeIconSun) el.themeIconSun.classList.toggle('hidden', !isDark);
  if (el.themeIconMoon) el.themeIconMoon.classList.toggle('hidden', isDark);
}

function toggleTheme() {
  const cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  const next = cur === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  try {
    localStorage.setItem('geminicut_theme', next);
  } catch (_) {}
  syncThemeIcons();
}

function formatClock(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso).slice(11, 19);
  return d.toTimeString().slice(0, 8);
}

function getStageObj(runData, stageId) {
  if (!runData || !Array.isArray(runData.stages)) return null;
  return runData.stages.find((s) => s.id === stageId) || null;
}

function statusBadgeHtml(status) {
  const map = {
    done: ['badge-emerald', 'DONE'],
    running: ['badge-blue', 'RUNNING'],
    pending: ['badge-slate', 'PENDING'],
    error: ['badge-rose', 'ERROR'],
  };
  const [cls, text] = map[status] || ['badge-slate', String(status || 'UNKNOWN').toUpperCase()];
  return `<span class="badge ${cls}">${esc(text)}</span>`;
}

// Lightweight safe Markdown renderer for plan.md & factcheck.md
function renderMarkdown(md) {
  if (!md) return '<div class="empty-state"><p>No document content yet.</p></div>';
  const lines = String(md).replace(/\r\n/g, '\n').split('\n');
  let html = '';
  let inUl = false;
  let inOl = false;
  let inTable = false;

  const closeLists = () => {
    if (inUl) { html += '</ul>'; inUl = false; }
    if (inOl) { html += '</ol>'; inOl = false; }
    if (inTable) { html += '</tbody></table>'; inTable = false; }
  };

  const inline = (txt) => {
    let s = esc(txt);
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    return s;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) {
      closeLists();
      continue;
    }

    if (line.startsWith('|') && line.endsWith('|')) {
      const cells = line.slice(1, -1).split('|').map((c) => c.trim());
      if (cells.every((c) => /^:?-+:?$/.test(c))) continue;
      if (!inTable) {
        closeLists();
        inTable = true;
        html += '<table><thead><tr>' + cells.map((c) => `<th>${inline(c)}</th>`).join('') + '</tr></thead><tbody>';
      } else {
        html += '<tr>' + cells.map((c) => `<td>${inline(c)}</td>`).join('') + '</tr>';
      }
      continue;
    } else if (inTable) {
      closeLists();
    }

    if (line.startsWith('### ')) {
      closeLists();
      html += `<h3>${inline(line.slice(4))}</h3>`;
    } else if (line.startsWith('## ')) {
      closeLists();
      html += `<h2>${inline(line.slice(3))}</h2>`;
    } else if (line.startsWith('# ')) {
      closeLists();
      html += `<h1>${inline(line.slice(2))}</h1>`;
    } else if (line.startsWith('> ')) {
      closeLists();
      html += `<blockquote>${inline(line.slice(2))}</blockquote>`;
    } else if (/^[-*+]\s+/.test(line)) {
      if (inOl) { html += '</ol>'; inOl = false; }
      if (!inUl) { html += '<ul>'; inUl = true; }
      html += `<li>${inline(line.replace(/^[-*+]\s+/, ''))}</li>`;
    } else if (/^\d+\.\s+/.test(line)) {
      if (inUl) { html += '</ul>'; inUl = false; }
      if (!inOl) { html += '<ol>'; inOl = true; }
      html += `<li>${inline(line.replace(/^\d+\.\s+/, ''))}</li>`;
    } else if (/^---+$/.test(line)) {
      closeLists();
      html += '<hr style="border:0;border-top:1px solid var(--border-hairline);margin:12px 0;">';
    } else {
      closeLists();
      html += `<p>${inline(line)}</p>`;
    }
  }
  closeLists();
  return html;
}

// Parse SRT text into [{start, end, text}]
function parseSrt(srtText) {
  if (!srtText) return [];
  const blocks = String(srtText).replace(/\r\n/g, '\n').trim().split(/\n\s*\n/);
  const cues = [];
  const toSec = (ts) => {
    const m = ts.trim().match(/(\d+):(\d+):(\d+)[,.](\d+)/);
    if (!m) return 0;
    return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]) / 1000;
  };
  for (const block of blocks) {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length < 2) continue;
    const timeIdx = lines.findIndex((l) => l.includes('-->'));
    if (timeIdx === -1) continue;
    const [a, b] = lines[timeIdx].split('-->');
    const text = lines.slice(timeIdx + 1).join(' ');
    cues.push({ start: toSec(a), end: toSec(b), text });
  }
  return cues;
}

// Normalize facts.curated.json records across dataset_curator schemas
function normalizeFacts(raw) {
  if (!raw) return [];
  let list = [];
  if (Array.isArray(raw)) {
    list = raw;
  } else if (typeof raw === 'object') {
    list = raw.records || raw.facts || raw.items || raw.data || [];
    if (!Array.isArray(list)) list = [];
  }

  return list.map((rec, idx) => {
    const prov = rec.provenance || rec._provenance || {};
    const fields = prov.fields && typeof prov.fields === 'object' ? prov.fields : {};

    let page = rec.page_number ?? rec.page ?? prov.page_number ?? prov.page ?? null;
    if (page === null) {
      for (const f of Object.values(fields)) {
        if (f && (f.page_number || f.page)) {
          page = f.page_number || f.page;
          break;
        }
      }
    }

    const boxes = [];
    const pushBox = (b, label = '') => {
      if (!b) return;
      let norm = null;
      if (Array.isArray(b) && b.length === 4 && b.every((n) => typeof n === 'number')) {
        const [a, c, d, e] = b;
        if (d > a && e > c) {
          norm = { x: a, y: c, w: d - a, h: e - c, label };
        }
      } else if (typeof b === 'object') {
        if (typeof b.x0 === 'number' && typeof b.y0 === 'number' && typeof b.x1 === 'number' && typeof b.y1 === 'number') {
          norm = { x: b.x0, y: b.y0, w: b.x1 - b.x0, h: b.y1 - b.y0, label };
        } else if (typeof b.x === 'number' && typeof b.y === 'number' && typeof b.width === 'number' && typeof b.height === 'number') {
          norm = { x: b.x, y: b.y, w: b.width, h: b.height, label };
        } else if (typeof b.x === 'number' && typeof b.y === 'number' && typeof b.w === 'number' && typeof b.h === 'number') {
          norm = { x: b.x, y: b.y, w: b.w, h: b.h, label };
        } else if (typeof b.left === 'number' && typeof b.top === 'number' && typeof b.width === 'number' && typeof b.height === 'number') {
          norm = { x: b.left, y: b.top, w: b.width, h: b.height, label };
        } else if (typeof b.xmin === 'number' && typeof b.ymin === 'number' && typeof b.xmax === 'number' && typeof b.ymax === 'number') {
          norm = { x: b.xmin, y: b.ymin, w: b.xmax - b.xmin, h: b.ymax - b.ymin, label };
        }
      }
      if (norm && norm.w > 0 && norm.h > 0) {
        norm.x = Math.max(0, Math.min(1, norm.x));
        norm.y = Math.max(0, Math.min(1, norm.y));
        norm.w = Math.min(1 - norm.x, norm.w);
        norm.h = Math.min(1 - norm.y, norm.h);
        boxes.push(norm);
      }
    };

    pushBox(prov.box || prov.bbox || prov.bounding_box, 'provenance');
    if (Array.isArray(prov.boxes)) prov.boxes.forEach((b) => pushBox(b, 'provenance'));
    if (Array.isArray(prov.bboxes)) prov.bboxes.forEach((b) => pushBox(b, 'provenance'));
    pushBox(rec.box || rec.bbox, 'fact');

    for (const [fk, fv] of Object.entries(fields)) {
      if (!fv || typeof fv !== 'object') continue;
      pushBox(fv.box || fv.bbox || fv.bounding_box, fk);
      if (Array.isArray(fv.boxes)) fv.boxes.forEach((b) => pushBox(b, fk));
      if (Array.isArray(fv.bboxes)) fv.bboxes.forEach((b) => pushBox(b, fk));
    }

    const verified =
      rec.verified === true ||
      prov.verified === true ||
      prov.status === 'verified' ||
      boxes.length > 0;

    const metric =
      rec.metric || rec.name || rec.claim || rec.key || rec.indicator || rec.fact_id || `Fact #${idx + 1}`;
    const value =
      rec.value !== undefined && rec.value !== null
        ? String(rec.value)
        : rec.result !== undefined
          ? String(rec.result)
          : rec.number !== undefined
            ? String(rec.number)
            : '—';
    const unit = rec.unit || rec.units || '';
    const scope =
      rec.scope || rec.benchmark || rec.task || rec.context || rec.comparison || rec.notes || rec.description || '';
    const targetText =
      prov.target_text ||
      prov.quote ||
      rec.target_text ||
      rec.quote ||
      Object.values(fields).find((f) => f && f.target_text)?.target_text ||
      '';

    return {
      idx,
      id: rec.id || rec.fact_id || `F${String(idx + 1).padStart(2, '0')}`,
      metric,
      value,
      unit,
      scope,
      page: page ? Number(page) : null,
      verified,
      boxes,
      targetText,
      sourceType: prov.source_type || rec.source_type || 'pdf',
    };
  });
}

function toFilesUrl(rawPath) {
  if (!rawPath || typeof rawPath !== 'string') return '';
  if (rawPath.startsWith('/files/') || rawPath.startsWith('http://') || rawPath.startsWith('https://')) {
    return rawPath;
  }
  const markers = ['paper-studio/', 'studio-app/', 'assets/'];
  for (const m of markers) {
    const idx = rawPath.indexOf(m);
    if (idx !== -1) {
      return '/files/' + encodeURI(rawPath.slice(idx));
    }
  }
  return '';
}

function extractFiguresFromManifest(manifest) {
  if (!manifest || typeof manifest !== 'object') return [];
  const figs = [];
  const seen = new Set();

  const collect = (arr, fallbackType) => {
    if (!Array.isArray(arr)) return;
    for (const item of arr) {
      if (!item || typeof item !== 'object') continue;
      const url =
        item.url ||
        toFilesUrl(item.image_file) ||
        toFilesUrl(item.crop_path) ||
        toFilesUrl(item.image_path) ||
        toFilesUrl(item.file_path) ||
        '';
      if (!url || seen.has(url)) continue;
      seen.add(url);
      figs.push({
        label: item.label || item.image_id || item.id || item.name || item.figure_id || fallbackType,
        caption: item.caption || item.title || item.description || '',
        page: item.page || item.page_number || null,
        url,
      });
    }
  };

  collect(manifest.figures, 'Figure');
  collect(manifest.tables, 'Table');
  collect(manifest.crops, 'Crop');
  collect(manifest.elements, 'Element');
  collect(manifest.standalone_figures, 'Figure');

  if (Array.isArray(manifest.pdfs)) {
    for (const pdf of manifest.pdfs) {
      if (!pdf || typeof pdf !== 'object') continue;
      collect(pdf.figures, 'Figure');
      collect(pdf.tables, 'Table');
      if (Array.isArray(pdf.pages)) {
        for (const p of pdf.pages) {
          if (!p || typeof p !== 'object') continue;
          collect(p.figures, `p.${p.page || p.page_number || '?'} Figure`);
          collect(p.tables, `p.${p.page || p.page_number || '?'} Table`);
        }
      }
    }
  }

  if (Array.isArray(manifest.pages)) {
    for (const p of manifest.pages) {
      if (!p || typeof p !== 'object') continue;
      collect(p.figures, `p.${p.page || p.page_number || '?'} Figure`);
      collect(p.tables, `p.${p.page || p.page_number || '?'} Table`);
      collect(p.crops, `p.${p.page || p.page_number || '?'} Crop`);
    }
  }
  return figs;
}

// ---------- Lightbox & Modal ----------

const LAUNCH_FILM_EDITIONS = {
  v2: {
    mp4: '/files/launch-film/exports/Gemini-Paper-Studio-Launch-v2.mp4',
    srt: '/files/launch-film/exports/Gemini-Paper-Studio-Launch-v2.srt',
  },
  v1: {
    mp4: '/files/launch-film/exports/Gemini-Paper-Studio-Launch-3min.mp4',
    srt: '/files/launch-film/exports/Gemini-Paper-Studio-Launch-3min.srt',
  },
};

async function loadLaunchFilmEdition(ver = 'v2') {
  const ed = LAUNCH_FILM_EDITIONS[ver] || LAUNCH_FILM_EDITIONS.v2;
  state.launchFilmVer = ver;
  state.launchFilmCues = [];

  if (el.launchFilmModal) {
    el.launchFilmModal.querySelectorAll('[data-lf-ver]').forEach((b) =>
      b.classList.toggle('active', b.getAttribute('data-lf-ver') === ver)
    );
  }
  if (el.launchFilmDlMp4) el.launchFilmDlMp4.href = ed.mp4;
  if (el.launchFilmDlSrt) el.launchFilmDlSrt.href = ed.srt;
  if (el.launchFilmSrtText) {
    el.launchFilmSrtText.textContent = 'Press play to watch with synchronized English keynote captions';
  }
  if (el.launchFilmVideo && el.launchFilmVideo.getAttribute('src') !== ed.mp4) {
    el.launchFilmVideo.pause();
    el.launchFilmVideo.setAttribute('src', ed.mp4);
    el.launchFilmVideo.load();
  }
  try {
    const r = await fetch(ed.srt, { cache: 'no-store' });
    if (r.ok) {
      state.launchFilmCues = parseSrt(await r.text());
    }
  } catch (_) {}
}

async function openLaunchFilmModal() {
  if (!el.launchFilmModal || !el.launchFilmVideo) return;
  el.launchFilmModal.classList.remove('hidden');
  await loadLaunchFilmEdition(state.launchFilmVer || 'v2');
}

function closeLaunchFilmModal() {
  if (!el.launchFilmModal) return;
  el.launchFilmModal.classList.add('hidden');
  if (el.launchFilmVideo && !el.launchFilmVideo.paused) {
    el.launchFilmVideo.pause();
  }
}

function openLightbox(url, caption = '') {
  el.lightboxImg.src = url;
  el.lightboxCaption.textContent = caption || url;
  el.lightboxOpenRaw.href = url;
  el.lightboxModal.classList.remove('hidden');
}

function closeLightbox() {
  el.lightboxModal.classList.add('hidden');
  el.lightboxImg.src = '';
}

function setModalStep(step) {
  const isStep1 = step === 1;
  el.resolveForm.classList.toggle('hidden', !isStep1);
  el.confirmRunForm.classList.toggle('hidden', isStep1);
  el.modalStepPill1.className = isStep1 ? 'step-pill active' : 'step-pill done';
  el.modalStepPill2.className = isStep1 ? 'step-pill' : 'step-pill active';
  el.newRunModalSub.textContent = isStep1
    ? 'Paste a title, arXiv/DOI/HTML URL, local PDF path, or describe the paper in natural language.'
    : 'Review the resolved paper metadata and source links, then confirm to start full video production.';
}

function openNewRunModal() {
  el.resolveFeedback.classList.add('hidden');
  el.newRunFeedback.classList.add('hidden');
  el.resolveLoading.classList.add('hidden');
  setModalStep(1);
  el.newRunModal.classList.remove('hidden');
  el.paperQueryInput.focus();
}

function closeNewRunModal() {
  el.newRunModal.classList.add('hidden');
}

function renderResolvedCandidates() {
  const list = state.resolvedCandidates || [];
  if (!list.length) {
    el.candidateList.innerHTML = `
      <div class="sub-card">
        <p class="stage-header-desc">No automatic match found. You can go back to refine your query, or proceed directly with your original input.</p>
      </div>
    `;
    return;
  }

  if (state.selectedCandidateIdx >= list.length) {
    state.selectedCandidateIdx = 0;
  }

  const formatAuthors = (authors) => {
    if (!Array.isArray(authors) || !authors.length) return 'Unknown authors';
    return authors.length > 4 ? `${authors.slice(0, 4).join(', ')} et al.` : authors.join(', ');
  };

  el.candidateList.innerHTML = list
    .map((c, idx) => {
      const selected = idx === state.selectedCandidateIdx;
      const confCls = c.confidence === 'high' ? 'badge-emerald' : 'badge-amber';
      const pdfLink = c.pdf_url
        ? `<a href="${esc(c.pdf_url)}" target="_blank" rel="noopener" class="btn btn-accent btn-sm candidate-ext-link">Open PDF</a>`
        : '';
      const htmlLink = c.html_url
        ? `<a href="${esc(c.html_url)}" target="_blank" rel="noopener" class="btn btn-tonal btn-sm candidate-ext-link">Open HTML</a>`
        : '';
      return `
        <div class="candidate-card ${selected ? 'selected' : ''}" data-cand-idx="${idx}" role="radio" aria-checked="${selected ? 'true' : 'false'}" tabindex="0">
          <div class="candidate-top">
            <div class="candidate-title">${esc(c.title || c.id || 'Untitled Paper')}</div>
            <div class="candidate-badges">
              ${c.year ? `<span class="mono-chip">${esc(c.year)}</span>` : ''}
              ${c.venue ? `<span class="badge badge-blue">${esc(c.venue)}</span>` : ''}
              ${c.confidence ? `<span class="badge ${confCls}">${esc(String(c.confidence).toUpperCase())}</span>` : ''}
            </div>
          </div>
          <div class="candidate-authors">${esc(formatAuthors(c.authors))}</div>
          ${c.abstract ? `<div class="candidate-abstract">${esc(c.abstract)}</div>` : ''}
          <div class="candidate-links">
            ${pdfLink}
            ${htmlLink}
            ${c.id ? `<span class="mono-chip">${esc(c.id)}</span>` : ''}
          </div>
        </div>
      `;
    })
    .join('');

  const active = list[state.selectedCandidateIdx];
  if (active && el.shortInput) {
    el.shortInput.value = active.suggested_short || '';
  }

  el.candidateList.querySelectorAll('.candidate-ext-link').forEach((a) => {
    a.addEventListener('click', (e) => e.stopPropagation());
  });

  el.candidateList.querySelectorAll('.candidate-card').forEach((card) => {
    card.addEventListener('click', () => {
      state.selectedCandidateIdx = Number(card.getAttribute('data-cand-idx'));
      renderResolvedCandidates();
    });
  });
}

// ---------- SSE Connection ----------

function setSseUi(mode, label) {
  el.sseStatus.className = `sse-pill sse-${mode}`;
  el.sseStatus.querySelector('.sse-label').textContent = label;
}

function closeSse() {
  if (state.sse) {
    state.sse.close();
    state.sse = null;
  }
}

function connectSse(runId, isReference) {
  closeSse();
  if (!runId) return;
  if (isReference) {
    setSseUi('readonly', 'Read-only Ref');
    return;
  }

  setSseUi('connecting', 'Connecting SSE...');
  const url = `/api/runs/${encodeURIComponent(runId)}/events`;
  const es = new EventSource(url);
  state.sse = es;

  es.onopen = () => {
    setSseUi('connected', 'Live Sync');
  };

  es.addEventListener('state', (ev) => {
    setSseUi('connected', 'Live Sync');
    try {
      const payload = JSON.parse(ev.data);
      applyRunSnapshot(payload, true);
    } catch {
      // ignore malformed chunk
    }
  });

  es.addEventListener('log', (ev) => {
    try {
      const item = JSON.parse(ev.data);
      appendEventItem(item);
    } catch {
      // ignore
    }
  });

  es.onerror = () => {
    if (state.sse === es) {
      setSseUi('connecting', 'Reconnecting...');
    }
  };
}

// ---------- Data Fetching & State Sync ----------

async function fetchRunsList() {
  const res = await fetch('/api/runs', { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  calibrateClock(data);
  state.runs = Array.isArray(data.runs) ? data.runs : [];
  renderRunSelector();
  return state.runs;
}

async function selectRun(runId, { pushUrl = true } = {}) {
  if (!runId) return;
  if (state.currentRunId && state.runData && !state.runData.is_reference && runId === REFERENCE_RUN_ID) {
    state.previousLiveRunId = state.currentRunId;
  }

  state.currentRunId = runId;
  state.events = [];
  state.seenEventSeqs = new Set();
  state.lastInspectorSig = '';
  state.curateSelectedIdx = 0;
  state.ingestSelectedPage = 1;
  resetUnlockTracking();

  if (pushUrl) {
    const u = new URL(window.location.href);
    u.searchParams.set('run', runId);
    window.history.replaceState({}, '', u.toString());
  }

  renderRunSelector();
  el.stageInspector.innerHTML = `<div class="empty-state"><div class="spinner"></div><p>Loading ${esc(runId)} ...</p></div>`;

  try {
    const res = await fetch(`/api/runs/${encodeURIComponent(runId)}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`Failed to load run ${runId} (HTTP ${res.status})`);
    const data = await res.json();

    const runningStage = (data.stages || []).find((s) => s.status === 'running');
    if (data.status === 'completed' || data.is_reference) {
      state.activeStage = 'export';
    } else if (runningStage) {
      state.activeStage = runningStage.id;
    } else {
      const lastDone = [...(data.stages || [])].reverse().find((s) => s.status === 'done');
      state.activeStage = lastDone ? lastDone.id : 'ingest';
    }

    applyRunSnapshot(data, false);
    connectSse(runId, Boolean(data.is_reference));
  } catch (err) {
    el.stageInspector.innerHTML = `<div class="empty-state"><h4>Unable to Load Run</h4><p>${esc(err.message)}</p></div>`;
  }
}

function applyRunSnapshot(data, fromSse) {
  if (!data || data.run_id !== state.currentRunId) return;
  calibrateClock(data);
  detectUnlocks(data, fromSse);
  state.runData = data;
  state.srtCues = parseSrt(data.srt_text || '');

  if (Array.isArray(data.events)) {
    for (const ev of data.events) {
      const seq = ev.seq ?? `${ev.ts}-${ev.message}`;
      if (!state.seenEventSeqs.has(seq)) {
        state.seenEventSeqs.add(seq);
        state.events.push(ev);
      }
    }
  }

  if (fromSse && state.autoFollow && !data.is_reference) {
    const runningStages = (data.stages || []).filter((s) => s.status === 'running');
    const activeStillRunning = runningStages.some((s) => s.id === state.activeStage);
    if (runningStages.length && !activeStillRunning) {
      state.activeStage = runningStages[runningStages.length - 1].id;
      state.lastInspectorSig = '';
    } else if (!runningStages.length && data.status === 'completed' && state.activeStage !== 'export') {
      state.activeStage = 'export';
      state.lastInspectorSig = '';
    }
  }

  renderHeaderMeta();
  renderStepper();
  tickLiveTimers();
  renderActivityStream();
  renderInspectorIfNeeded();
}

function appendEventItem(item) {
  if (!item) return;
  const seq = item.seq ?? `${item.ts}-${item.message}`;
  if (state.seenEventSeqs.has(seq)) return;
  state.seenEventSeqs.add(seq);
  state.events.push(item);
  if (state.events.length > 200) {
    state.events = state.events.slice(-200);
  }
  renderActivityStream();
}

// ---------- Render: Header, Selector, Stepper, Activity ----------

function renderRunSelector() {
  if (!state.runs.length) {
    el.runSelect.innerHTML = '<option value="">No runs yet (click + New Paper Run)</option>';
    return;
  }
  el.runSelect.innerHTML = state.runs
    .map((r) => {
      const tag = r.is_reference ? '[Ref] ' : r.status === 'completed' ? '[Done] ' : '[Live] ';
      const selected = r.run_id === state.currentRunId ? 'selected' : '';
      return `<option value="${esc(r.run_id)}" ${selected}>${esc(tag + r.run_id)}</option>`;
    })
    .join('');
}

function renderHeaderMeta() {
  const d = state.runData;
  if (!d) return;
  el.runTitle.textContent = d.title || d.run_id;
  el.runIdTag.textContent = d.run_id;

  const runningStages = (d.stages || []).filter((s) => s.status === 'running');
  if (el.parallelPill) {
    if (!d.is_reference && runningStages.length >= 2) {
      const names = runningStages
        .map((s) => {
          const meta = STAGE_META.find((m) => m.id === s.id);
          return meta ? `${meta.num}. ${meta.title}` : s.label || s.id;
        })
        .join(' · ');
      el.parallelPill.innerHTML = `<span class="parallel-dot"></span><span>Parallel Active (${runningStages.length})</span><span class="parallel-stages">${esc(names)}</span>`;
      el.parallelPill.classList.remove('hidden');
    } else {
      el.parallelPill.classList.add('hidden');
      el.parallelPill.innerHTML = '';
    }
  }

  if (d.is_reference) {
    el.runBadge.className = 'badge badge-amber';
    el.runBadge.textContent = 'REFERENCE v3';
  } else if (d.status === 'completed') {
    el.runBadge.className = 'badge badge-emerald';
    el.runBadge.textContent = 'COMPLETED';
  } else if (runningStages.length >= 2) {
    el.runBadge.className = 'badge badge-blue';
    el.runBadge.textContent = `PARALLEL ×${runningStages.length}`;
  } else {
    el.runBadge.className = 'badge badge-blue';
    el.runBadge.textContent = 'LIVE PIPELINE';
  }
}

function renderStepper() {
  const d = state.runData;
  const lp = d?.live_progress || {};
  el.pipelineStepper.innerHTML = STAGE_META.map((meta) => {
    const s = getStageObj(d, meta.id) || { status: 'pending', summary: 'Waiting' };
    const status = s.status || 'pending';
    const isActive = state.activeStage === meta.id;
    const isFreshDone = state.newlyUnlocked.has(`stage:${meta.id}`);
    const icon =
      status === 'done' ? '✓' : status === 'running' ? '●' : status === 'error' ? '!' : '○';
    const sec = computeStageSeconds(s);
    const elapsed = sec === null ? (status === 'pending' ? '—' : '00:00') : formatTimer(sec);
    const summary = s.summary || (status === 'pending' ? 'Waiting for previous stage' : '');

    // Compute subtle stage progress fill percentage
    let pct = status === 'done' ? 100 : 0;
    if (status === 'running') {
      if (meta.id === 'voice' && lp.clips_total > 0) {
        pct = Math.max(8, Math.min(98, Math.round(((lp.clips_ready || 0) / lp.clips_total) * 100)));
      } else if (meta.id === 'visual' && lp.modules_total > 0) {
        pct = Math.max(12, Math.min(98, Math.round(((lp.modules_ready || 0) / lp.modules_total) * 100)));
      } else {
        pct = 45;
      }
    }

    return `
      <button
        type="button"
        class="stage-step status-${esc(status)} ${isActive ? 'active' : ''} ${isFreshDone ? 'pop-unlock' : ''}"
        data-stage="${esc(meta.id)}"
        role="tab"
        aria-selected="${isActive ? 'true' : 'false'}"
      >
        <div class="stage-step-top">
          <span class="stage-index">${meta.num}. ${esc(meta.title)}</span>
          <span class="stage-status-icon">${icon}</span>
        </div>
        <div class="stage-step-meta">
          <span class="stage-code">${meta.en}</span>
          <span class="stage-elapsed tabular-num" data-stage-timer="${esc(meta.id)}">${esc(elapsed)}</span>
        </div>
        <div class="stage-service-row" title="${esc(meta.railService)}">
          ${ICONS[meta.railIcon] || ''}
          <span class="stage-service-name">${esc(meta.railService)}</span>
        </div>
        <div class="stage-summary" title="${esc(summary)}">${esc(summary)}</div>
        <div class="stage-progress-track">
          <div class="stage-progress-fill" style="width:${pct}%;"></div>
        </div>
      </button>
    `;
  }).join('');

  el.pipelineStepper.querySelectorAll('.stage-step').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.getAttribute('data-stage');
      if (next && next !== state.activeStage) {
        state.activeStage = next;
        state.lastInspectorSig = '';
        renderStepper();
        renderInspectorIfNeeded(true);
      }
    });
  });
}

function trimHeadline(msg) {
  const clean = String(msg || '').replace(/\s+/g, ' ').trim();
  if (!clean) return 'Pipeline update';
  const cut = clean.split(/[;\n]| — | -- /)[0].trim();
  return cut.length > 56 ? cut.slice(0, 54).trim() + '…' : cut;
}

function renderActivityStream() {
  const n = state.events.length;
  el.eventCountBadge.textContent = String(n);
  if (el.liveActivityCount) {
    el.liveActivityCount.textContent = state.runData?.is_reference
      ? `Ref · ${n} events`
      : `Live · ${n} event${n === 1 ? '' : 's'}`;
  }
  if (!n) {
    const msg = state.runData?.is_reference
      ? 'Reference film is a static snapshot with no live SSE events.'
      : 'Waiting for pipeline events...';
    el.activityStream.innerHTML = `<div class="activity-empty">${esc(msg)}</div>`;
    return;
  }

  const recent = [...state.events].reverse();
  el.activityStream.innerHTML = recent
    .map((ev, idx) => {
      const stage = String(ev.stage || 'system').toLowerCase();
      const dotCls =
        ev.level === 'error' || ev.type === 'error' ? 'dot-error' : `dot-${stage}`;
      const fullMsg = ev.message || ev.type || '';
      const headline = trimHeadline(fullMsg);
      return `
        <div class="event-row" data-ev-idx="${idx}" title="Click to expand details">
          <div class="event-row-line">
            <span class="event-ts">${esc(formatClock(ev.ts))}</span>
            <span class="event-stage-dot ${esc(dotCls)}"></span>
            <span class="event-headline">${esc(headline)}</span>
          </div>
          <div class="event-detail"><strong>[${esc(stage.toUpperCase())}]</strong> ${esc(fullMsg)}</div>
        </div>
      `;
    })
    .join('');

  el.activityStream.querySelectorAll('.event-row').forEach((row) => {
    row.addEventListener('click', () => row.classList.toggle('expanded'));
  });
}

// ---------- Inspector Signature & Dispatch ----------

function cleanupLiveStage() {
  state.stagePlaying = false;
  if (state.stageRafId) {
    cancelAnimationFrame(state.stageRafId);
    state.stageRafId = null;
  }
  if (state.stagePollId) {
    clearInterval(state.stagePollId);
    state.stagePollId = null;
  }
  if (state.stageResizeObs) {
    try { state.stageResizeObs.disconnect(); } catch (_) {}
    state.stageResizeObs = null;
  }
}

function computeInspectorSig() {
  const d = state.runData;
  if (!d) return '';
  const st = getStageObj(d, state.activeStage);
  const fbLen = Array.isArray(d.feedback) ? d.feedback.length : 0;
  const base = `${d.run_id}|${state.activeStage}|${st?.status}|fb:${fbLen}`;
  if (state.activeStage === 'ingest') {
    return `${base}|mode:${state.ingestViewMode}|pages:${(d.paper_pages || []).length}|figs:${Boolean(d.processed_manifest)}|sel:${state.ingestSelectedPage}`;
  }
  if (state.activeStage === 'curate') {
    const f = normalizeFacts(d.facts_curated);
    return `${base}|facts:${f.length}|sel:${state.curateSelectedIdx}|q:${state.curateSearch}`;
  }
  if (state.activeStage === 'script') {
    return `${base}|plan:${(d.plan_md || '').length}|lines:${(d.script_json?.lines || []).length}|tab:${state.scriptDocTab}|q:${state.scriptSearch}|sc:${state.scriptSceneFilter}`;
  }
  if (state.activeStage === 'voice') {
    return `${base}|audio:${d.audio_url || ''}|tl:${(d.vo_timeline?.lines || []).length}|clips:${(d.voice_clips || []).length}`;
  }
  if (state.activeStage === 'visual') {
    return `${base}|preview:${d.stage_preview_url || ''}|stills:${(d.stills || []).length}|mods:${(d.film_modules || []).length}`;
  }
  if (state.activeStage === 'export') {
    return `${base}|vid:${d.output?.video_url || ''}|srt:${(d.srt_text || '').length}|covers:${(d.covers || []).length}`;
  }
  return base;
}

function renderInspectorIfNeeded(force = false) {
  if (!state.runData) return;
  const sig = computeInspectorSig();
  if (!force && sig === state.lastInspectorSig) return;
  state.lastInspectorSig = sig;
  cleanupLiveStage();

  const meta = STAGE_META.find((m) => m.id === state.activeStage) || STAGE_META[0];
  const st = getStageObj(state.runData, meta.id) || { status: 'pending', summary: '' };

  switch (meta.id) {
    case 'ingest':
      renderStageIngest(meta, st);
      break;
    case 'curate':
      renderStageCurate(meta, st);
      break;
    case 'script':
      renderStageScript(meta, st);
      break;
    case 'voice':
      renderStageVoice(meta, st);
      break;
    case 'visual':
      renderStageVisual(meta, st);
      break;
    case 'export':
      renderStageExport(meta, st);
      break;
  }

  mountDirectorFeedbackBar();
}

function mountDirectorFeedbackBar() {
  const d = state.runData;
  if (!d || d.is_reference) return;

  const existing = document.getElementById('directorFeedbackBar');
  if (existing) existing.remove();

  const items = Array.isArray(d.feedback) ? d.feedback : [];
  const actions = [
    { id: 'optimize', label: 'Optimize' },
    { id: 'remove', label: 'Skip / Remove' },
    { id: 'regenerate', label: 'Regenerate' },
    { id: 'note', label: 'Note' },
  ];

  const bar = document.createElement('div');
  bar.id = 'directorFeedbackBar';
  bar.className = 'director-bar';
  bar.innerHTML = `
    ${
      items.length
        ? `
          <div class="feedback-chips">
            ${items
              .slice(-8)
              .map(
                (f) => `
                  <span class="feedback-chip">
                    <span class="badge badge-blue">${esc(String(f.action || 'note').toUpperCase())}</span>
                    ${f.target ? `<span class="mono-chip">${esc(f.target)}</span>` : ''}
                    <span>${esc(f.message || '')}</span>
                  </span>
                `
              )
              .join('')}
          </div>
        `
        : ''
    }
    <form id="directorFeedbackForm" class="director-form">
      <div class="action-chip-group" role="group" aria-label="Feedback action">
        ${actions
          .map(
            (a) =>
              `<button type="button" class="action-chip ${state.feedbackAction === a.id ? 'active' : ''}" data-fb-action="${a.id}">${a.label}</button>`
          )
          .join('')}
      </div>
      <input
        type="text"
        id="directorTargetInput"
        class="director-target-input"
        placeholder="Target (e.g. M03)"
        aria-label="Target line or segment"
      />
      <input
        type="text"
        id="directorMsgInput"
        class="director-msg-input"
        required
        placeholder="Director note for ${esc(state.activeStage)} stage (steers live production)..."
        aria-label="Director feedback message"
      />
      <button type="submit" id="directorSendBtn" class="btn btn-primary btn-sm">Send Feedback</button>
    </form>
  `;

  el.stageInspector.appendChild(bar);

  bar.querySelectorAll('[data-fb-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.feedbackAction = btn.getAttribute('data-fb-action') || 'note';
      bar.querySelectorAll('[data-fb-action]').forEach((b) =>
        b.classList.toggle('active', b.getAttribute('data-fb-action') === state.feedbackAction)
      );
    });
  });

  const form = document.getElementById('directorFeedbackForm');
  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const target = (document.getElementById('directorTargetInput')?.value || '').trim();
      const message = (document.getElementById('directorMsgInput')?.value || '').trim();
      const sendBtn = document.getElementById('directorSendBtn');
      if (!message || !state.currentRunId) return;

      if (sendBtn) {
        sendBtn.disabled = true;
        sendBtn.textContent = 'Sending...';
      }
      try {
        const res = await fetch(`/api/runs/${encodeURIComponent(state.currentRunId)}/feedback`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            stage: state.activeStage,
            target,
            action: state.feedbackAction,
            message,
          }),
        });
        const payload = await res.json();
        if (!res.ok || !payload.ok) throw new Error(payload.error || `HTTP ${res.status}`);
        if (!Array.isArray(state.runData.feedback)) state.runData.feedback = [];
        if (payload.entry) state.runData.feedback.push(payload.entry);
        showUnlockToast(`Director feedback logged (${state.feedbackAction.toUpperCase()})`);
        mountDirectorFeedbackBar();
      } catch (err) {
        showUnlockToast(`Feedback failed: ${err.message}`);
      } finally {
        if (sendBtn) {
          sendBtn.disabled = false;
          sendBtn.textContent = 'Send Feedback';
        }
      }
    });
  }
}

function stageHeaderHtml(meta, st, rightHtml = '') {
  const suiteHtml = Array.isArray(meta.suite) && meta.suite.length
    ? `<div class="suite-badge-strip">${meta.suite
        .map((item) => `<span class="suite-chip">${ICONS[item.icon] || ''}<span>${esc(item.label)}</span></span>`)
        .join('')}</div>`
    : '';
  return `
    <div class="stage-header-bar">
      <div class="stage-header-left">
        <div class="stage-header-title">
          <h3>${meta.num}. ${esc(meta.title)}</h3>
          <span class="badge badge-blue">${meta.en}</span>
          ${statusBadgeHtml(st.status || 'pending')}
        </div>
        <p class="stage-header-desc">${esc(st.summary || meta.desc)}</p>
        ${suiteHtml}
      </div>
      <div class="stage-header-actions">${rightHtml}</div>
    </div>
  `;
}

// ---------- STAGE 1: INGEST ----------

function renderStageIngest(meta, st) {
  const d = state.runData;
  const src = d.source_info || {};
  const pages = d.paper_pages || [];
  const figures = extractFiguresFromManifest(d.processed_manifest);

  if (pages.length && !pages.some((p) => p.page === state.ingestSelectedPage)) {
    state.ingestSelectedPage = pages[0].page;
  }
  const activePageObj = pages.find((p) => p.page === state.ingestSelectedPage) || pages[0];

  const pdfBtn = src.pdf_url
    ? `<a href="${esc(src.pdf_url)}" target="_blank" rel="noopener" class="btn btn-accent btn-sm">Open Source PDF</a>`
    : '';

  const sourceLink = src.source_url || d.paper_input || 'Local PDF';
  const shaShort = src.sha256 ? `${src.sha256.slice(0, 12)}…` : '—';
  const pageCount = src.pages || pages.length || '—';
  const authors = src.metadata?.author || '—';

  const mode = state.ingestViewMode || 'pages';
  const segmentedHtml = `
    <div class="m3-segmented" role="tablist" aria-label="Paper view mode">
      <button type="button" class="m3-seg-btn ${mode === 'pages' ? 'active' : ''}" data-ingest-mode="pages">Page Gallery (${pages.length})</button>
      <button type="button" class="m3-seg-btn ${mode === 'pdf' ? 'active' : ''}" data-ingest-mode="pdf">Inline PDF Viewer</button>
      <button type="button" class="m3-seg-btn ${mode === 'figures' ? 'active' : ''}" data-ingest-mode="figures">Extracted Figures (${figures.length})</button>
    </div>
  `;

  let mainContentHtml = '';
  if (mode === 'pdf') {
    mainContentHtml = src.pdf_url
      ? `
        <div class="inline-pdf-wrap">
          <iframe class="inline-pdf-frame" src="${esc(src.pdf_url)}" title="Inline PDF Viewer"></iframe>
        </div>
      `
      : `<div class="sub-card"><p class="stage-header-desc">Source PDF is not available yet.</p></div>`;
  } else if (mode === 'figures') {
    mainContentHtml = figures.length
      ? `
        <div class="figures-grid" style="max-height:640px;">
          ${figures
            .map(
              (f, i) => `
                <div class="figure-card" data-fig-idx="${i}">
                  <div class="figure-thumb-wrap">
                    <img src="${esc(f.url)}" alt="${esc(f.label)}" loading="lazy" />
                  </div>
                  <div class="figure-meta">
                    <span class="figure-label">${esc(f.label)}${f.page ? ` · p.${f.page}` : ''}</span>
                    <span class="figure-caption">${esc(f.caption || 'Click to enlarge')}</span>
                  </div>
                </div>
              `
            )
            .join('')}
        </div>
      `
      : `<div class="sub-card"><p class="stage-header-desc">No cropped figures in paper_manifest.json yet.</p></div>`;
  } else {
    mainContentHtml = `
      <div class="ingest-split">
        <div>
          <div class="section-heading">
            <span>Paper Page Filmstrip (${pages.length} pages)</span>
            ${activePageObj ? `<span class="mono-chip">Page ${activePageObj.page}</span>` : ''}
          </div>
          ${
            pages.length
              ? `
                <div class="filmstrip" id="ingestFilmstrip">
                  ${pages
                    .map(
                      (p) => `
                        <button type="button" class="thumb-btn ${p.page === activePageObj?.page ? 'active' : ''}" data-page="${p.page}">
                          <img src="${esc(p.thumb_url)}" alt="Page ${p.page}" loading="lazy" />
                          <span>p.${p.page}</span>
                        </button>
                      `
                    )
                    .join('')}
                </div>
                <div class="page-viewer-frame">
                  <img
                    id="ingestMainPageImg"
                    class="page-viewer-img"
                    src="${esc(activePageObj.image_url)}"
                    alt="Paper Page ${activePageObj.page}"
                  />
                </div>
              `
              : `<div class="sub-card"><p class="stage-header-desc">Generating page thumbnails and high-resolution page renders...</p></div>`
          }
        </div>

        <div>
          <div class="section-heading">
            <span>Extracted Figures &amp; Crops (paper_manifest.json)</span>
            <span class="mono-chip">${figures.length} items</span>
          </div>
          ${
            figures.length
              ? `
                <div class="figures-grid">
                  ${figures
                    .map(
                      (f, i) => `
                        <div class="figure-card" data-fig-idx="${i}">
                          <div class="figure-thumb-wrap">
                            <img src="${esc(f.url)}" alt="${esc(f.label)}" loading="lazy" />
                          </div>
                          <div class="figure-meta">
                            <span class="figure-label">${esc(f.label)}${f.page ? ` · p.${f.page}` : ''}</span>
                            <span class="figure-caption">${esc(f.caption || 'Click to enlarge')}</span>
                          </div>
                        </div>
                      `
                    )
                    .join('')}
                </div>
              `
              : `<div class="sub-card"><p class="stage-header-desc">No cropped figures in paper_manifest.json yet. Click any page thumbnail on the left to inspect full pages.</p></div>`
          }
        </div>
      </div>
    `;
  }

  const bodyHtml =
    !pages.length && !src.pdf_url && st.status === 'pending'
      ? `<div class="empty-state"><h4>Waiting for Paper Ingest</h4><p>The pipeline has not parsed the paper PDF and figures yet.</p></div>`
      : `
        <div class="info-grid">
          <div class="metric-tile">
            <span class="metric-label">SOURCE / INPUT</span>
            <span class="metric-value" title="${esc(sourceLink)}">${esc(sourceLink)}</span>
          </div>
          <div class="metric-tile">
            <span class="metric-label">PAGES &amp; FIGURES</span>
            <span class="metric-value mono">${esc(pageCount)} pages · ${figures.length} figures</span>
          </div>
          <div class="metric-tile">
            <span class="metric-label">SHA-256</span>
            <span class="metric-value mono" title="${esc(src.sha256 || '')}">${esc(shaShort)}</span>
          </div>
          <div class="metric-tile">
            <span class="metric-label">AUTHORS</span>
            <span class="metric-value" title="${esc(authors)}">${esc(authors)}</span>
          </div>
        </div>

        <div class="table-toolbar" style="margin-bottom:0;">
          ${segmentedHtml}
        </div>

        ${mainContentHtml}
      `;

  el.stageInspector.innerHTML = stageHeaderHtml(meta, st, pdfBtn) + bodyHtml;

  el.stageInspector.querySelectorAll('[data-ingest-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.ingestViewMode = btn.getAttribute('data-ingest-mode') || 'pages';
      renderInspectorIfNeeded(true);
    });
  });

  el.stageInspector.querySelectorAll('.thumb-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.ingestSelectedPage = Number(btn.getAttribute('data-page'));
      renderInspectorIfNeeded(true);
    });
  });

  const mainImg = document.getElementById('ingestMainPageImg');
  if (mainImg && activePageObj) {
    mainImg.addEventListener('click', () => openLightbox(activePageObj.image_url, `Paper Page ${activePageObj.page}`));
  }

  el.stageInspector.querySelectorAll('.figure-card').forEach((card) => {
    card.addEventListener('click', () => {
      const idx = Number(card.getAttribute('data-fig-idx'));
      const f = figures[idx];
      if (f) openLightbox(f.url, `${f.label}${f.caption ? ' — ' + f.caption : ''}`);
    });
  });
}

// ---------- STAGE 2: CURATE (PROVENANCE FACT TABLE + GOOGLE BLUE BBOX OVERLAY) ----------

function renderStageCurate(meta, st) {
  const d = state.runData;
  const allFacts = normalizeFacts(d.facts_curated);
  const q = state.curateSearch.trim().toLowerCase();
  const filtered = q
    ? allFacts.filter((f) =>
        `${f.id} ${f.metric} ${f.value} ${f.unit} ${f.scope} ${f.targetText}`.toLowerCase().includes(q)
      )
    : allFacts;

  const verifiedCount = allFacts.filter((f) => f.verified).length;
  const boxedCount = allFacts.filter((f) => f.boxes.length > 0).length;

  const rightPills = `
    <span class="badge badge-emerald">Verified ${verifiedCount}/${allFacts.length}</span>
    <span class="badge badge-blue">Bounding Boxes ${boxedCount}</span>
  `;

  if (!allFacts.length) {
    const emptyMsg = d.is_reference
      ? 'This legacy reference film did not run Scientific Literature Dataset Curator. Switch to a live Gemini 4 run to inspect verified PDF provenance.'
      : st.status === 'running'
        ? 'Extracting quantitative metrics from the paper and verifying bounding-box provenance...'
        : 'Waiting for Provenance Curation to produce facts.curated.json.';
    el.stageInspector.innerHTML =
      stageHeaderHtml(meta, st, rightPills) +
      `<div class="empty-state">${st.status === 'running' ? '<div class="spinner"></div>' : ''}<h4>No Curated Provenance Facts Yet</h4><p>${esc(emptyMsg)}</p></div>`;
    return;
  }

  if (state.curateSelectedIdx >= filtered.length) {
    state.curateSelectedIdx = 0;
  }
  const activeFact = filtered[state.curateSelectedIdx] || filtered[0];
  const pages = d.paper_pages || [];
  const pageObj =
    pages.find((p) => p.page === activeFact?.page) ||
    pages[0] ||
    null;

  const bboxHtml = (activeFact?.boxes || [])
    .map(
      (b) => `
        <div
          class="bbox-highlight"
          style="left:${(b.x * 100).toFixed(2)}%;top:${(b.y * 100).toFixed(2)}%;width:${(b.w * 100).toFixed(2)}%;height:${(b.h * 100).toFixed(2)}%;"
        >
          ${b.label ? `<span class="bbox-label">${esc(b.label)}</span>` : ''}
        </div>
      `
    )
    .join('');

  el.stageInspector.innerHTML =
    stageHeaderHtml(meta, st, rightPills) +
    `
      <div class="curate-split">
        <div>
          <div class="table-toolbar">
            <input
              type="text"
              id="curateSearchInput"
              class="studio-input"
              placeholder="Filter metrics, values, benchmarks, or quotes..."
              value="${esc(state.curateSearch)}"
            />
            <span class="tech-tag">Select any row to highlight its PDF bounding box</span>
          </div>

          <div class="table-scroll">
            <table class="studio-table">
              <thead>
                <tr>
                  <th>Metric / Claim</th>
                  <th>Value</th>
                  <th>Benchmark / Scope</th>
                  <th>Page</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                ${filtered
                  .map(
                    (f, i) => `
                      <tr class="${i === state.curateSelectedIdx ? 'selected' : ''}" data-fact-row="${i}">
                        <td>
                          <div style="font-weight:600;color:var(--text-primary);">${esc(f.metric)}</div>
                          <div class="tech-tag">${esc(f.id)}</div>
                        </td>
                        <td class="fact-value-cell">${esc(f.value)}${f.unit ? ` <span style="font-weight:400;color:var(--text-secondary);">${esc(f.unit)}</span>` : ''}</td>
                        <td class="fact-scope">${esc(f.scope || '—')}</td>
                        <td><span class="mono-chip">${f.page ? `p.${f.page}` : '—'}</span></td>
                        <td>
                          ${
                            f.boxes.length
                              ? '<span class="badge badge-emerald">BBOX ✓</span>'
                              : f.verified
                                ? '<span class="badge badge-blue">VERIFIED</span>'
                                : '<span class="badge badge-amber">RAW</span>'
                          }
                        </td>
                      </tr>
                    `
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="provenance-viewer">
          <div class="section-heading" style="margin-bottom:2px;">
            <span>PDF Provenance Inspector</span>
            <span class="mono-chip">${activeFact?.page ? `Page ${activeFact.page}` : 'Page —'} · ${activeFact?.boxes.length || 0} box</span>
          </div>

          ${
            pageObj
              ? `
                <div class="provenance-canvas-wrap" id="provenanceCanvasWrap">
                  <img
                    class="provenance-page-img"
                    src="${esc(pageObj.image_url)}"
                    alt="PDF Page ${pageObj.page}"
                  />
                  <div class="bbox-layer">${bboxHtml}</div>
                </div>
              `
              : `<div class="empty-state" style="padding:32px 12px;"><p>Page render unavailable for this record.</p></div>`
          }

          ${
            activeFact?.targetText
              ? `
                <div class="quote-box">
                  <strong>VERBATIM PROVENANCE QUOTE</strong>
                  ${esc(activeFact.targetText)}
                </div>
              `
              : ''
          }
        </div>
      </div>
    `;

  const searchInput = document.getElementById('curateSearchInput');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      state.curateSearch = e.target.value;
      state.curateSelectedIdx = 0;
      renderInspectorIfNeeded(true);
    });
  }

  el.stageInspector.querySelectorAll('tr[data-fact-row]').forEach((tr) => {
    tr.addEventListener('click', () => {
      state.curateSelectedIdx = Number(tr.getAttribute('data-fact-row'));
      renderInspectorIfNeeded(true);
    });
  });

  const canvasWrap = document.getElementById('provenanceCanvasWrap');
  if (canvasWrap && pageObj) {
    canvasWrap.style.cursor = 'zoom-in';
    canvasWrap.addEventListener('click', () => openLightbox(pageObj.image_url, `Provenance Page ${pageObj.page} · ${activeFact.metric}`));
  }
}

// ---------- STAGE 3: SCRIPT & PLAN ----------

function renderStageScript(meta, st) {
  const d = state.runData;
  const script = d.script_json;
  const lines = Array.isArray(script?.lines) ? script.lines : [];
  const scenes = [...new Set(lines.map((l) => l.scene).filter(Boolean))];

  const q = state.scriptSearch.trim().toLowerCase();
  const filteredLines = lines.filter((l) => {
    if (state.scriptSceneFilter !== 'all' && l.scene !== state.scriptSceneFilter) return false;
    if (!q) return true;
    return `${l.id || ''} ${l.scene || ''} ${l.text || ''} ${l.say || ''} ${l.ev || ''}`.toLowerCase().includes(q);
  });

  const rightBadges = `
    ${script?.style ? `<span class="badge badge-blue">${esc(script.style)}</span>` : ''}
    ${lines.length ? `<span class="badge badge-slate">${lines.length} lines</span>` : ''}
    ${script?.tempo ? `<span class="mono-chip">tempo ${esc(script.tempo)}</span>` : ''}
  `;

  if (!d.plan_md && !lines.length && !d.check_md) {
    el.stageInspector.innerHTML =
      stageHeaderHtml(meta, st, rightBadges) +
      `<div class="empty-state">${st.status === 'running' ? '<div class="spinner"></div>' : ''}<h4>Waiting for Lecture Plan &amp; Script</h4><p>Generating plan.md, script.json, and fact-check audit.</p></div>`;
    return;
  }

  const docContent =
    state.scriptDocTab === 'check' && d.check_md
      ? renderMarkdown(d.check_md)
      : renderMarkdown(d.plan_md || d.check_md || 'No plan.md found for this run.');

  el.stageInspector.innerHTML =
    stageHeaderHtml(meta, st, rightBadges) +
    `
      <div class="script-split">
        <div>
          <div class="doc-tabs">
            <button type="button" class="tab-pill ${state.scriptDocTab === 'plan' ? 'active' : ''}" data-doc-tab="plan">
              Lecture Plan (plan.md)
            </button>
            ${
              d.check_md
                ? `<button type="button" class="tab-pill ${state.scriptDocTab === 'check' ? 'active' : ''}" data-doc-tab="check">Fact-Check Audit</button>`
                : ''
            }
          </div>
          <div class="markdown-body">${docContent}</div>
        </div>

        <div>
          <div class="table-toolbar">
            <input
              type="text"
              id="scriptSearchInput"
              class="studio-input"
              placeholder="Search line ID, narration, or evidence..."
              value="${esc(state.scriptSearch)}"
            />
            <select id="scriptSceneSelect" class="studio-select" style="min-width:140px;padding:7px 28px 7px 12px;">
              <option value="all">All Scenes (${lines.length})</option>
              ${scenes
                .map(
                  (sc) =>
                    `<option value="${esc(sc)}" ${state.scriptSceneFilter === sc ? 'selected' : ''}>${esc(sc)}</option>`
                )
                .join('')}
            </select>
          </div>

          <div class="script-cards-list">
            ${
              filteredLines.length
                ? filteredLines
                    .map((l) => {
                      const sayDiff = l.say && l.say !== l.text;
                      return `
                        <div class="script-card">
                          <div class="script-card-top">
                            <div class="script-id-group">
                              <span class="mono-chip" style="color:var(--g-blue);font-weight:600;">${esc(l.id || '—')}</span>
                              ${l.scene ? `<span class="badge badge-blue">${esc(l.scene)}</span>` : ''}
                              ${l.para ? `<span class="badge badge-slate">para ${esc(l.para)}</span>` : ''}
                              ${l.emph ? `<span class="badge badge-amber">emph</span>` : ''}
                            </div>
                            ${l.gap !== undefined ? `<span class="tech-tag">gap ${esc(l.gap)}s</span>` : ''}
                          </div>
                          <div class="script-text">${esc(l.text || '')}</div>
                          ${sayDiff ? `<div class="script-say">TTS Spoken: ${esc(l.say)}</div>` : ''}
                          ${l.ev ? `<div class="script-ev">ev: ${esc(l.ev)}</div>` : ''}
                        </div>
                      `;
                    })
                    .join('')
                : `<div class="sub-card"><p class="stage-header-desc">No matching script lines.</p></div>`
            }
          </div>
        </div>
      </div>
    `;

  el.stageInspector.querySelectorAll('[data-doc-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.scriptDocTab = btn.getAttribute('data-doc-tab');
      renderInspectorIfNeeded(true);
    });
  });

  const sInput = document.getElementById('scriptSearchInput');
  if (sInput) {
    sInput.addEventListener('input', (e) => {
      state.scriptSearch = e.target.value;
      renderInspectorIfNeeded(true);
    });
  }

  const sSelect = document.getElementById('scriptSceneSelect');
  if (sSelect) {
    sSelect.addEventListener('change', (e) => {
      state.scriptSceneFilter = e.target.value;
      renderInspectorIfNeeded(true);
    });
  }
}

// ---------- STAGE 4: VOICE (GEMINI TTS + TIMELINE) ----------

function renderStageVoice(meta, st) {
  const d = state.runData;
  const tl = d.vo_timeline;
  const lines = Array.isArray(tl?.lines) ? tl.lines : [];
  const clips = Array.isArray(d.voice_clips) ? d.voice_clips : [];
  const lp = d.live_progress || {};
  const clipsTotal = lp.clips_total || d.script_json?.lines?.length || clips.length || 0;
  const clipsReady = clips.length || lp.clips_ready || 0;
  const clipPct = clipsTotal > 0 ? Math.min(100, Math.round((clipsReady / clipsTotal) * 100)) : 0;

  const totalDur =
    tl?.duration ||
    tl?.total_duration ||
    (lines.length ? Number(lines[lines.length - 1].end || 0) : 0);

  const h01 = lines.find((l) => l.id === 'H01') || lines[0];
  const h01Dur = h01 && typeof h01.end === 'number' ? h01.end - (h01.start || 0) : null;
  const h01Ok = h01Dur !== null && h01Dur <= 2.35;

  const dlAudio = `
    ${clipsTotal > 0 ? `<span class="badge badge-blue tabular-num">${clipsReady} / ${clipsTotal} clips</span>` : ''}
    ${d.audio_url ? `<a href="${esc(d.audio_url)}" download class="btn btn-tonal btn-sm">Download vo.wav</a>` : ''}
  `;

  if (!d.audio_url && !lines.length && !clips.length) {
    el.stageInspector.innerHTML =
      stageHeaderHtml(meta, st, dlAudio) +
      `<div class="empty-state">${st.status === 'running' ? '<div class="spinner"></div>' : ''}<h4>Waiting for Gemini TTS Voiceover</h4><p>Synthesizing paragraph audio and running forced alignment.</p></div>`;
    return;
  }

  const waveSegments = totalDur
    ? lines
        .map((l, i) => {
          const left = ((Number(l.start || 0) / totalDur) * 100).toFixed(2);
          const width = Math.max(0.6, ((Number(l.end || 0) - Number(l.start || 0)) / totalDur) * 100).toFixed(2);
          return `<div class="wave-seg" data-seek="${Number(l.start || 0)}" data-line-idx="${i}" style="left:${left}%;width:${width}%;" title="${esc(l.id)}: ${esc(l.disp || l.text || '')}"></div>`;
        })
        .join('')
    : '';

  const clipDeckHtml = clips.length
    ? `
      <div class="clip-deck-card">
        <div class="section-heading" style="margin-bottom:0;">
          <span>Live Audio Clip Deck (Click any clip to audition)</span>
          <span class="mono-chip">${clipsReady} / ${clipsTotal || clipsReady} ready · ${clipPct}%</span>
        </div>
        <div class="progress-bar-wrap">
          <div class="progress-bar-fill" style="width:${clipPct}%;"></div>
        </div>
        <div class="clip-grid" id="voiceClipGrid">
          ${clips
            .map((c) => {
              const isFresh = state.newlyUnlocked.has(`clip:${c.id}`);
              const isPlaying = state.activeClipId === c.id;
              return `
                <button
                  type="button"
                  class="clip-card ${isFresh ? 'pop-unlock' : ''} ${isPlaying ? 'playing' : ''}"
                  data-clip-id="${esc(c.id)}"
                  data-clip-url="${esc(c.url)}"
                  title="Audition ${esc(c.id)}.wav"
                >
                  <span>${esc(c.id)}</span>
                  <span class="clip-play-dot">${isPlaying ? '❚❚' : '▶'}</span>
                </button>
              `;
            })
            .join('')}
        </div>
      </div>
    `
    : '';

  el.stageInspector.innerHTML =
    stageHeaderHtml(meta, st, dlAudio) +
    `
      <div class="info-grid">
        <div class="metric-tile">
          <span class="metric-label">TOTAL DURATION</span>
          <span class="metric-value mono">${esc(formatDuration(totalDur))}</span>
        </div>
        <div class="metric-tile">
          <span class="metric-label">SYNTHESIZED CLIPS</span>
          <span class="metric-value mono">${clipsReady}${clipsTotal ? ` / ${clipsTotal}` : ''} clips</span>
        </div>
        <div class="metric-tile">
          <span class="metric-label">TEMPO / LEAD</span>
          <span class="metric-value mono">${esc(tl?.tempo ?? '1.0')}x · lead ${esc(tl?.lead ?? '0.15')}s</span>
        </div>
        <div class="metric-tile">
          <span class="metric-label">OPENING HOOK (H01)</span>
          <span class="metric-value">
            ${
              h01Dur !== null
                ? `<span class="badge ${h01Ok ? 'badge-emerald' : 'badge-amber'}">${h01Dur.toFixed(2)}s ${h01Ok ? '≤ 2.2s PASS' : 'CHECK'}</span>`
                : '<span class="badge badge-slate">PENDING</span>'
            }
          </span>
        </div>
      </div>

      ${clipDeckHtml}

      ${
        d.audio_url || lines.length
          ? `
            <div class="audio-studio-card">
              ${
                d.audio_url
                  ? `<audio id="voAudioPlayer" controls preload="metadata" src="${esc(d.audio_url)}"></audio>`
                  : `<p class="stage-header-desc">Full stitched vo.wav is assembling — audition individual clips above in the meantime.</p>`
              }
              <div class="waveform-track" id="waveformTrack" title="Click anywhere on the timeline to seek">
                ${waveSegments}
                <div class="wave-playhead" id="wavePlayhead"></div>
              </div>
            </div>
          `
          : ''
      }

      ${
        lines.length
          ? `
            <div class="table-scroll" style="max-height:340px;">
              <table class="studio-table" id="voiceTimelineTable">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Scene</th>
                    <th>Time Range</th>
                    <th>Duration</th>
                    <th>Line Text</th>
                  </tr>
                </thead>
                <tbody>
                  ${lines
                    .map((l, i) => {
                      const dur = (Number(l.end || 0) - Number(l.start || 0)).toFixed(2);
                      return `
                        <tr data-voice-row="${i}" data-start="${Number(l.start || 0)}">
                          <td><span class="mono-chip">${esc(l.id)}</span></td>
                          <td><span class="badge badge-blue">${esc(l.scene || '—')}</span></td>
                          <td class="mono-chip" style="white-space:nowrap;">${formatTimecode(l.start)} → ${formatTimecode(l.end)}</td>
                          <td style="font-family:var(--font-mono);color:var(--text-secondary);">${dur}s</td>
                          <td>${esc(l.disp || l.text || '')}</td>
                        </tr>
                      `;
                    })
                    .join('')}
                </tbody>
              </table>
            </div>
          `
          : ''
      }
    `;

  // Wire Live Audio Clip Deck audition clicks
  el.stageInspector.querySelectorAll('.clip-card').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-clip-id');
      const url = btn.getAttribute('data-clip-url');
      if (!url) return;
      if (!state.clipAudioEl) {
        state.clipAudioEl = new Audio();
        state.clipAudioEl.addEventListener('ended', () => {
          state.activeClipId = null;
          el.stageInspector.querySelectorAll('.clip-card').forEach((c) => {
            c.classList.remove('playing');
            const dot = c.querySelector('.clip-play-dot');
            if (dot) dot.textContent = '▶';
          });
        });
      }
      if (state.activeClipId === id && !state.clipAudioEl.paused) {
        state.clipAudioEl.pause();
        state.activeClipId = null;
      } else {
        state.clipAudioEl.src = url;
        state.clipAudioEl.play().catch(() => {});
        state.activeClipId = id;
      }
      el.stageInspector.querySelectorAll('.clip-card').forEach((c) => {
        const playing = c.getAttribute('data-clip-id') === state.activeClipId;
        c.classList.toggle('playing', playing);
        const dot = c.querySelector('.clip-play-dot');
        if (dot) dot.textContent = playing ? '❚❚' : '▶';
      });
    });
  });

  const audio = document.getElementById('voAudioPlayer');
  const playhead = document.getElementById('wavePlayhead');
  const track = document.getElementById('waveformTrack');

  const seekAudio = (t) => {
    if (!audio) return;
    audio.currentTime = Math.max(0, t);
    audio.play().catch(() => {});
  };

  el.stageInspector.querySelectorAll('tr[data-voice-row]').forEach((tr) => {
    tr.addEventListener('click', () => seekAudio(Number(tr.getAttribute('data-start') || 0)));
  });

  if (track && totalDur > 0) {
    track.addEventListener('click', (e) => {
      const rect = track.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      seekAudio(ratio * totalDur);
    });
  }

  if (audio) {
    audio.addEventListener('timeupdate', () => {
      const t = audio.currentTime;
      const dur = audio.duration || totalDur || 1;
      if (playhead) {
        playhead.style.left = `${Math.min(100, (t / dur) * 100).toFixed(2)}%`;
      }
      el.stageInspector.querySelectorAll('tr[data-voice-row]').forEach((tr, idx) => {
        const l = lines[idx];
        const active = l && t >= Number(l.start || 0) && t <= Number(l.end || 0);
        tr.classList.toggle('selected', Boolean(active));
      });
    });
  }
}

// ---------- STAGE 5: VISUAL (LIVE 2D/3D STAGE SANDBOX + STILLS GALLERY & MODULES) ----------

function renderStageVisual(meta, st) {
  const d = state.runData;
  const stills = d.stills || [];
  const modules = d.film_modules || [];
  const previewUrl = d.stage_preview_url || '';
  const previewVo = d.stage_preview_vo || 'vo';

  const rightBadges = `
    ${previewUrl ? `<span class="badge badge-emerald">Live 2D/3D Sandbox (${esc(previewVo)})</span>` : ''}
    <span class="badge badge-blue">${modules.length} modules</span>
    <span class="badge badge-slate">${stills.length} previews</span>
  `;

  if (!previewUrl && !stills.length && !modules.length) {
    el.stageInspector.innerHTML =
      stageHeaderHtml(meta, st, rightBadges) +
      `<div class="empty-state">${st.status === 'running' ? '<div class="spinner"></div>' : ''}<h4>Waiting for 2D/3D Visual Staging</h4><p>Building film.js + seg/*.js modules and rendering preview contact sheets.</p></div>`;
    return;
  }

  const fallbackChapters = buildChapterPills(d);

  el.stageInspector.innerHTML =
    stageHeaderHtml(meta, st, rightBadges) +
    `
      ${
        previewUrl
          ? `
            <div class="live-stage-card">
              <div class="section-heading" style="margin-bottom:0;">
                <span>Interactive Live 2D/3D WebGL Stage Preview</span>
                <span id="stageStatusPill" class="badge badge-amber">Loading 2D/3D Engine...</span>
              </div>

              <div class="live-stage-viewport" id="liveStageViewport">
                <iframe
                  id="stageIframe"
                  class="live-stage-iframe"
                  src="${esc(previewUrl)}"
                  title="Live 2D/3D WebGL Stage Preview"
                ></iframe>
              </div>

              <div class="live-stage-controls">
                <button type="button" id="stagePlayBtn" class="btn btn-primary btn-sm" disabled>Play</button>
                <input
                  type="range"
                  id="stageScrubber"
                  class="stage-scrubber"
                  min="0"
                  max="100"
                  step="0.05"
                  value="0"
                  disabled
                  aria-label="Live 2D/3D stage timeline scrubber"
                />
                <span id="stageTimeReadout" class="stage-time-readout">00:00 / 00:00</span>
              </div>

              <div id="stageChapterPills" class="chapter-pills">
                ${fallbackChapters
                  .map(
                    (c) => `
                      <button type="button" class="chapter-pill" data-stage-seek="${c.start}">
                        <span>${esc(c.scene)}</span>
                        <span class="tech-tag">${formatTimecode(c.start)}</span>
                      </button>
                    `
                  )
                  .join('')}
              </div>
            </div>
          `
          : ''
      }

      ${
        stills.length
          ? `
            <div>
              <div class="section-heading">
                <span>Preview Stills &amp; Contact Sheets (click to zoom)</span>
                <span class="tech-tag">1920×1080 Preview Stills</span>
              </div>
              <div class="stills-grid">
                ${stills
                  .map(
                    (img, i) => `
                      <div class="still-card ${state.newlyUnlocked.has(`still:${img.path || img.url}`) ? 'pop-unlock' : ''}" data-still-idx="${i}">
                        <img src="${esc(img.url)}" alt="${esc(img.label)}" loading="lazy" />
                        <div class="still-card-footer">
                          <span>${esc(img.label)}</span>
                          <span class="badge badge-slate">PNG</span>
                        </div>
                      </div>
                    `
                  )
                  .join('')}
              </div>
            </div>
          `
          : `<div class="sub-card"><p class="stage-header-desc">Film modules ready — rendering preview contact sheets...</p></div>`
      }

      ${
        modules.length
          ? `
            <div class="sub-card">
              <div class="section-heading" style="margin-bottom:8px;">
                <span>paper-studio Film Modules</span>
                <span class="tech-tag">2D MechSet · World3D · Paper Boards</span>
              </div>
              <div class="module-badges">
                ${modules
                  .map(
                    (m) =>
                      `<a href="${esc(m.url)}" target="_blank" rel="noopener" class="mono-chip ${state.newlyUnlocked.has(`mod:${m.name}`) ? 'pop-unlock' : ''}" style="text-decoration:none;color:var(--g-blue);font-weight:500;">${esc(m.name)}</a>`
                  )
                  .join('')}
              </div>
            </div>
          `
          : ''
      }
    `;

  el.stageInspector.querySelectorAll('.still-card').forEach((card) => {
    card.addEventListener('click', () => {
      const idx = Number(card.getAttribute('data-still-idx'));
      const item = stills[idx];
      if (item) openLightbox(item.url, item.label);
    });
  });

  if (previewUrl) {
    initLiveStageController();
  }
}

function initLiveStageController() {
  const viewport = document.getElementById('liveStageViewport');
  const iframe = document.getElementById('stageIframe');
  const playBtn = document.getElementById('stagePlayBtn');
  const scrubber = document.getElementById('stageScrubber');
  const readout = document.getElementById('stageTimeReadout');
  const statusPill = document.getElementById('stageStatusPill');
  const chapterContainer = document.getElementById('stageChapterPills');
  if (!viewport || !iframe) return;

  const updateScale = () => {
    const w = viewport.clientWidth || 960;
    iframe.style.transform = `scale(${w / 1920})`;
  };
  updateScale();
  if (typeof ResizeObserver !== 'undefined') {
    state.stageResizeObs = new ResizeObserver(updateScale);
    state.stageResizeObs.observe(viewport);
  }

  let stageDur = 60;
  let lastFrameWall = 0;

  const seekStage = (t) => {
    const clamped = Math.max(0, Math.min(stageDur, t));
    state.stageCurrentTime = clamped;
    if (scrubber) scrubber.value = clamped.toFixed(2);
    if (readout) readout.textContent = `${formatTimecode(clamped)} / ${formatTimecode(stageDur)}`;
    try {
      const win = iframe.contentWindow;
      if (win && typeof win.__seek === 'function') {
        win.__seek(clamped);
      }
    } catch (_) {}
  };

  const stopPlayback = () => {
    state.stagePlaying = false;
    if (state.stageRafId) {
      cancelAnimationFrame(state.stageRafId);
      state.stageRafId = null;
    }
    if (playBtn) playBtn.textContent = 'Play';
  };

  const stepPlayback = (now) => {
    if (!state.stagePlaying) return;
    const dt = lastFrameWall ? Math.min(0.1, (now - lastFrameWall) / 1000) : 0;
    lastFrameWall = now;
    const next = state.stageCurrentTime + dt;
    if (next >= stageDur) {
      seekStage(stageDur);
      stopPlayback();
      return;
    }
    seekStage(next);
    state.stageRafId = requestAnimationFrame(stepPlayback);
  };

  if (playBtn) {
    playBtn.addEventListener('click', () => {
      if (state.stagePlaying) {
        stopPlayback();
      } else {
        if (state.stageCurrentTime >= stageDur - 0.1) state.stageCurrentTime = 0;
        state.stagePlaying = true;
        lastFrameWall = 0;
        playBtn.textContent = 'Pause';
        state.stageRafId = requestAnimationFrame(stepPlayback);
      }
    });
  }

  if (scrubber) {
    scrubber.addEventListener('input', (e) => {
      stopPlayback();
      seekStage(Number(e.target.value));
    });
  }

  const wireChapterButtons = () => {
    if (!chapterContainer) return;
    chapterContainer.querySelectorAll('[data-stage-seek]').forEach((btn) => {
      btn.addEventListener('click', () => {
        stopPlayback();
        seekStage(Number(btn.getAttribute('data-stage-seek') || 0));
      });
    });
  };
  wireChapterButtons();

  // Poll lightly until stage.html sets window.__ready = true
  state.stagePollId = setInterval(() => {
    try {
      const win = iframe.contentWindow;
      if (win && win.__error) {
        clearInterval(state.stagePollId);
        state.stagePollId = null;
        if (statusPill) {
          statusPill.className = 'badge badge-rose';
          statusPill.textContent = 'Stage Load Error';
        }
        return;
      }
      if (win && win.__ready) {
        clearInterval(state.stagePollId);
        state.stagePollId = null;

        const info = win.__info || {};
        const dur = Number(info.duration || win.__duration || win.duration || state.runData?.vo_timeline?.duration || 60);
        stageDur = dur > 0 ? dur : 60;
        if (scrubber) {
          scrubber.max = stageDur.toFixed(2);
          scrubber.disabled = false;
        }
        if (playBtn) playBtn.disabled = false;
        if (statusPill) {
          statusPill.className = 'badge badge-emerald';
          statusPill.textContent = `Live 2D/3D Ready · ${formatDuration(stageDur)}`;
        }

        // Populate rich chapters directly from stage.html __info.chapters
        const filmChapters = Array.isArray(info.chapters) ? info.chapters : (Array.isArray(win.__chapters) ? win.__chapters : null);
        if (filmChapters && filmChapters.length && chapterContainer) {
          chapterContainer.innerHTML = filmChapters
            .map((c) => {
              const t = Number(c.t ?? c.start ?? 0);
              const label = c.label || c.title || c.name || 'Chapter';
              return `
                <button type="button" class="chapter-pill" data-stage-seek="${t}">
                  <span>${esc(label)}</span>
                  <span class="tech-tag">${formatTimecode(t)}</span>
                </button>
              `;
            })
            .join('');
          wireChapterButtons();
        }

        // Render an immediate hero frame (t = 0.5s) so the viewport is vivid on load
        seekStage(Math.min(0.5, stageDur));
      }
    } catch (_) {}
  }, 200);
}

// ---------- STAGE 6: EXPORT (PLAYABLE VIDEO THEATER) ----------

function buildChapterPills(d) {
  const tlLines = d.vo_timeline?.lines || [];
  if (!tlLines.length) return [];
  const chapters = [];
  let lastScene = null;
  for (const l of tlLines) {
    const sc = l.scene || 'scene';
    if (sc !== lastScene) {
      chapters.push({ scene: sc, start: Number(l.start || 0), id: l.id || '' });
      lastScene = sc;
    }
  }
  return chapters;
}

function renderStageExport(meta, st) {
  const d = state.runData;
  const out = d.output || {};
  const videoUrl = out.video_url || '';
  const srtUrl = out.srt_url || '';
  const chapters = buildChapterPills(d);

  const hasRef = state.runs.some((r) => r.run_id === REFERENCE_RUN_ID);
  let compareBtn = '';
  if (d.is_reference && state.previousLiveRunId) {
    compareBtn = `<button type="button" id="compareSwitchBtn" class="btn btn-accent btn-sm">Back to Live Film (${esc(state.previousLiveRunId)})</button>`;
  } else if (!d.is_reference && hasRef) {
    compareBtn = `<button type="button" id="compareSwitchBtn" class="btn btn-accent btn-sm">Compare Reference v3</button>`;
  }

  const actionsHtml = `
    ${compareBtn}
    ${videoUrl ? `<a href="${esc(videoUrl)}" download class="btn btn-primary btn-sm">Download MP4</a>` : ''}
    ${srtUrl ? `<a href="${esc(srtUrl)}" download class="btn btn-tonal btn-sm">Download SRT</a>` : ''}
  `;

  if (!videoUrl) {
    el.stageInspector.innerHTML =
      stageHeaderHtml(meta, st, actionsHtml) +
      `<div class="empty-state">${st.status === 'running' ? '<div class="spinner"></div>' : ''}<h4>Waiting for Final Mixed MP4</h4><p>Once rendering and v4 audio mastering complete, the 16:9 Video Theater and synced SRT captions will appear here.</p></div>`;
    wireCompareBtn();
    return;
  }

  const qc = d.qc_summary || {};
  const lufs = qc.lufs ?? qc.integrated_lufs ?? '-14.1 LUFS (v4)';

  el.stageInspector.innerHTML =
    stageHeaderHtml(meta, st, actionsHtml) +
    `
      <div class="theater-wrap">
        <div class="video-stage-box">
          <video id="studioVideoPlayer" controls preload="metadata" playsinline src="${esc(videoUrl)}"></video>
        </div>

        <div class="srt-live-bar">
          <span class="badge badge-blue">SYNC SRT</span>
          <div id="srtLiveText" class="srt-live-text">Press play to follow live synchronized captions</div>
          <span id="srtLiveTime" class="srt-live-time">00:00 / ${formatTimecode(out.duration || 0)}</span>
        </div>

        ${
          chapters.length
            ? `
              <div>
                <div class="section-heading" style="margin-bottom:7px;">
                  <span>Chapter Timeline</span>
                  <span class="tech-tag">${chapters.length} chapters</span>
                </div>
                <div class="chapter-pills">
                  ${chapters
                    .map(
                      (c) => `
                        <button type="button" class="chapter-pill" data-chapter-seek="${c.start}">
                          <span>${esc(c.scene)}</span>
                          <span class="tech-tag">${formatTimecode(c.start)}</span>
                        </button>
                      `
                    )
                    .join('')}
                </div>
              </div>
            `
            : ''
        }

        <div class="qc-bar">
          <div class="qc-pills">
            <span class="badge badge-emerald" id="qcResPill">1920×1080 · H.264</span>
            <span class="badge badge-blue" id="qcDurPill">Duration ${esc(formatDuration(out.duration))}</span>
            <span class="badge badge-slate">Mix ${esc(String(lufs))}</span>
            <span class="badge badge-slate">HTTP 206 Range Streaming</span>
          </div>
          <span class="tech-tag">${esc(out.video || '')}</span>
        </div>

        ${
          Array.isArray(d.covers) && d.covers.length
            ? `
              <div>
                <div class="section-heading">
                  <span>Generated Cover Posters (16:9 &amp; 3:4)</span>
                  <span class="tech-tag">${d.covers.length} posters · click to zoom</span>
                </div>
                <div class="covers-grid">
                  ${d.covers
                    .map(
                      (c, i) => `
                        <div class="cover-card ${state.newlyUnlocked.has(`cover:${c.path || c.url}`) ? 'pop-unlock' : ''}" data-cover-idx="${i}">
                          <div class="cover-card-media">
                            <img src="${esc(c.url)}" alt="${esc(c.label || 'Cover Poster')}" loading="lazy" />
                          </div>
                          <div class="cover-card-footer">
                            <span>${esc(c.label || 'Cover')}</span>
                            <a href="${esc(c.url)}" download class="btn btn-tonal btn-sm cover-dl-btn">Download</a>
                          </div>
                        </div>
                      `
                    )
                    .join('')}
                </div>
              </div>
            `
            : ''
        }
      </div>
    `;

  wireCompareBtn();

  el.stageInspector.querySelectorAll('.cover-dl-btn').forEach((a) => {
    a.addEventListener('click', (e) => e.stopPropagation());
  });
  el.stageInspector.querySelectorAll('.cover-card').forEach((card) => {
    card.addEventListener('click', () => {
      const idx = Number(card.getAttribute('data-cover-idx'));
      const item = (d.covers || [])[idx];
      if (item) openLightbox(item.url, item.label || 'Cover Poster');
    });
  });

  const video = document.getElementById('studioVideoPlayer');
  const srtTextEl = document.getElementById('srtLiveText');
  const srtTimeEl = document.getElementById('srtLiveTime');
  const qcResPill = document.getElementById('qcResPill');
  const qcDurPill = document.getElementById('qcDurPill');

  if (video) {
    video.addEventListener('loadedmetadata', () => {
      if (video.videoWidth && video.videoHeight && qcResPill) {
        qcResPill.textContent = `${video.videoWidth}×${video.videoHeight} · H.264`;
      }
      if (video.duration && qcDurPill) {
        qcDurPill.textContent = `Duration ${formatDuration(video.duration)}`;
      }
      if (srtTimeEl) {
        srtTimeEl.textContent = `00:00 / ${formatTimecode(video.duration || out.duration || 0)}`;
      }
    });

    video.addEventListener('timeupdate', () => {
      const t = video.currentTime;
      const dur = video.duration || out.duration || 0;
      if (srtTimeEl) {
        srtTimeEl.textContent = `${formatTimecode(t)} / ${formatTimecode(dur)}`;
      }
      if (srtTextEl && state.srtCues.length) {
        const cue = state.srtCues.find((c) => t >= c.start && t <= c.end);
        srtTextEl.textContent = cue ? cue.text : '…';
      }
      let activeIdx = -1;
      for (let i = 0; i < chapters.length; i++) {
        if (t >= chapters[i].start) activeIdx = i;
      }
      el.stageInspector.querySelectorAll('.chapter-pill').forEach((btn, idx) => {
        btn.classList.toggle('active', idx === activeIdx);
      });
    });
  }

  el.stageInspector.querySelectorAll('.chapter-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      const t = Number(btn.getAttribute('data-chapter-seek') || 0);
      if (video) {
        video.currentTime = t;
        video.play().catch(() => {});
      }
    });
  });
}

function wireCompareBtn() {
  const btn = document.getElementById('compareSwitchBtn');
  if (!btn) return;
  btn.addEventListener('click', () => {
    if (state.runData?.is_reference && state.previousLiveRunId) {
      selectRun(state.previousLiveRunId);
    } else {
      selectRun(REFERENCE_RUN_ID);
    }
  });
}

// ---------- Global Event Bindings ----------

function bindGlobalEvents() {
  el.runSelect.addEventListener('change', (e) => {
    if (e.target.value) selectRun(e.target.value);
  });

  el.refreshBtn.addEventListener('click', async () => {
    await fetchRunsList();
    if (state.currentRunId) {
      await selectRun(state.currentRunId, { pushUrl: false });
    }
  });

  if (el.themeToggleBtn) {
    el.themeToggleBtn.addEventListener('click', toggleTheme);
  }
  syncThemeIcons();
  startLiveTicker();

  el.autoFollowToggle.addEventListener('change', (e) => {
    state.autoFollow = e.target.checked;
  });

  const toggleStream = () => {
    state.streamOpen = !state.streamOpen;
    el.workspaceGrid.classList.toggle('stream-collapsed', !state.streamOpen);
  };
  el.toggleStreamBtn.addEventListener('click', toggleStream);
  el.closeStreamBtn.addEventListener('click', toggleStream);

  el.newRunBtn.addEventListener('click', openNewRunModal);
  el.closeNewRunModal.addEventListener('click', closeNewRunModal);
  el.cancelNewRunBtn.addEventListener('click', closeNewRunModal);
  el.newRunModal.addEventListener('click', (e) => {
    if (e.target === el.newRunModal) closeNewRunModal();
  });

  el.closeLightboxBtn.addEventListener('click', closeLightbox);
  el.lightboxModal.addEventListener('click', (e) => {
    if (e.target === el.lightboxModal) closeLightbox();
  });

  if (el.launchFilmBtn) {
    el.launchFilmBtn.addEventListener('click', openLaunchFilmModal);
  }
  if (el.closeLaunchFilmBtn) {
    el.closeLaunchFilmBtn.addEventListener('click', closeLaunchFilmModal);
  }
  if (el.launchFilmModal) {
    el.launchFilmModal.addEventListener('click', (e) => {
      if (e.target === el.launchFilmModal) closeLaunchFilmModal();
    });
    el.launchFilmModal.querySelectorAll('[data-lf-ver]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ver = btn.getAttribute('data-lf-ver') || 'v2';
        if (ver !== state.launchFilmVer) loadLaunchFilmEdition(ver);
      });
    });
  }
  if (el.launchFilmVideo) {
    el.launchFilmVideo.addEventListener('loadedmetadata', () => {
      const v = el.launchFilmVideo;
      if (v.videoWidth && v.videoHeight && el.launchFilmMetaBadge) {
        el.launchFilmMetaBadge.textContent = `${v.videoWidth}×${v.videoHeight} · ${formatDuration(v.duration)}`;
      }
      if (el.launchFilmSrtTime) {
        el.launchFilmSrtTime.textContent = `00:00 / ${formatTimecode(v.duration || 0)}`;
      }
    });
    el.launchFilmVideo.addEventListener('timeupdate', () => {
      const v = el.launchFilmVideo;
      const t = v.currentTime;
      const dur = v.duration || 0;
      if (el.launchFilmSrtTime) {
        el.launchFilmSrtTime.textContent = `${formatTimecode(t)} / ${formatTimecode(dur)}`;
      }
      if (el.launchFilmSrtText && state.launchFilmCues.length) {
        const cue = state.launchFilmCues.find((c) => t >= c.start && t <= c.end);
        el.launchFilmSrtText.textContent = cue ? cue.text : '…';
      }
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeLightbox();
      closeNewRunModal();
      closeLaunchFilmModal();
    }
  });

  el.resolveForm.querySelectorAll('.example-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      el.paperQueryInput.value = chip.getAttribute('data-example') || '';
      el.paperQueryInput.focus();
    });
  });

  el.backToStep1Btn.addEventListener('click', () => {
    el.newRunFeedback.classList.add('hidden');
    setModalStep(1);
    el.paperQueryInput.focus();
  });

  // Step 1: Resolve paper with agent
  el.resolveForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const query = el.paperQueryInput.value.trim();
    if (!query) return;

    state.lastResolveQuery = query;
    el.resolveSubmitBtn.disabled = true;
    el.resolveSubmitBtn.textContent = 'Resolving...';
    el.resolveFeedback.classList.add('hidden');
    el.resolveLoading.classList.remove('hidden');

    try {
      const res = await fetch('/api/runs/resolve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query }),
      });
      const payload = await res.json();
      if (!res.ok || !payload.ok) {
        throw new Error(payload.error || `HTTP ${res.status}`);
      }

      state.resolvedCandidates = Array.isArray(payload.candidates) ? payload.candidates : [];
      state.selectedCandidateIdx = 0;

      if (payload.interpreted_intent) {
        el.resolvedIntentText.textContent = payload.interpreted_intent;
        el.resolvedIntentBox.classList.remove('hidden');
      } else {
        el.resolvedIntentBox.classList.add('hidden');
      }

      renderResolvedCandidates();
      setModalStep(2);
    } catch (err) {
      el.resolveFeedback.className = 'form-feedback err';
      el.resolveFeedback.textContent = `Resolution failed: ${err.message}`;
      el.resolveFeedback.classList.remove('hidden');
    } finally {
      el.resolveLoading.classList.add('hidden');
      el.resolveSubmitBtn.disabled = false;
      el.resolveSubmitBtn.textContent = 'Resolve Paper with Agent';
    }
  });

  // Step 2: Confirm & start full video production
  el.confirmRunForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const chosen = state.resolvedCandidates[state.selectedCandidateIdx] || null;
    const paper = (chosen?.source_input || state.lastResolveQuery || '').trim();
    const short = el.shortInput.value.trim();
    const title = chosen?.title || '';
    const plan_only = document.getElementById('planOnlyCheck').checked;
    const audit_citations = document.getElementById('auditCitationsCheck').checked;

    if (!paper) return;
    el.submitNewRunBtn.disabled = true;
    el.submitNewRunBtn.textContent = 'Starting Production...';
    el.newRunFeedback.classList.add('hidden');

    try {
      const res = await fetch('/api/runs/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paper, short, title, plan_only, audit_citations }),
      });
      const payload = await res.json();
      if (!res.ok || !payload.ok) {
        throw new Error(payload.error || `HTTP ${res.status}`);
      }

      el.newRunFeedback.className = 'form-feedback ok';
      el.newRunFeedback.textContent = `Job ${payload.run_id} started. Switching to live workbench...`;
      el.newRunFeedback.classList.remove('hidden');

      await fetchRunsList();
      setTimeout(() => {
        closeNewRunModal();
        el.resolveForm.reset();
        el.confirmRunForm.reset();
        state.resolvedCandidates = [];
        selectRun(payload.run_id);
      }, 450);
    } catch (err) {
      el.newRunFeedback.className = 'form-feedback err';
      el.newRunFeedback.textContent = `Launch failed: ${err.message}`;
      el.newRunFeedback.classList.remove('hidden');
    } finally {
      el.submitNewRunBtn.disabled = false;
      el.submitNewRunBtn.textContent = 'Confirm & Start Full Video Production';
    }
  });
}

// ---------- Boot ----------

async function boot() {
  bindGlobalEvents();
  try {
    const runs = await fetchRunsList();
    const urlRun = new URLSearchParams(window.location.search).get('run');
    let initialId = urlRun;
    if (!initialId || !runs.some((r) => r.run_id === initialId)) {
      const liveRun = runs.find((r) => !r.is_reference);
      initialId = liveRun ? liveRun.run_id : runs[0]?.run_id;
    }
    if (initialId) {
      await selectRun(initialId, { pushUrl: !urlRun });
    } else {
      setSseUi('readonly', 'Idle');
      el.runTitle.textContent = 'No Paper Runs Yet';
      el.stageInspector.innerHTML = `
        <div class="empty-state">
          <h4>Welcome to Gemini Paper Studio</h4>
          <p>Click "+ New Paper Run" to paste a PDF path, arXiv URL, or DOI and watch the full paper-to-video pipeline unfold live.</p>
        </div>
      `;
    }
  } catch (err) {
    setSseUi('connecting', 'Backend Offline');
    el.stageInspector.innerHTML = `<div class="empty-state"><h4>Cannot Connect to Backend</h4><p>${esc(err.message)}</p></div>`;
  }
}

boot();
