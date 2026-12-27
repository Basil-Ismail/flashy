import './styles.css';
import {
  buildFallbackBriefing,
  buildGalaxyModel,
  formatCompactNumber,
  normalizeBriefing,
} from '../shared/cosmic-engine.js';
import { AudioController, buildCaptionCues } from './audio-controller.js';
import { GalaxyScene } from './galaxy-scene.js';
import { generateStarCardBlob } from './star-card.js';

const PRESET_HANDLES = {
  'basil-ismail': 'preset-basil',
  torvalds: 'preset-torvalds',
  karpathy: 'preset-karpathy',
  yyx990803: 'preset-evan',
};

const state = {
  galaxy: null,
  rawUser: null,
  rawRepos: [],
  briefing: null,
  audioUrls: {},
  voiceMode: 'solo',
  constellationsVisible: true,
  selectedPlanet: null,
  cinemaActive: false,
  telemetryDrawerOpen: false,
  exportingCard: false,
  studioKey: '', // Stored strictly in browser memory for the current session
  hasServerLiveNarrator: false,
  loadToken: 0,
  toastTimer: null,
};

const el = {
  canvas: document.getElementById('galaxy-canvas'),
  labelsLayer: document.getElementById('planet-labels-layer'),
  form: document.getElementById('username-form'),
  input: document.getElementById('username-input'),
  clearInputBtn: document.getElementById('clear-username-btn'),
  warpBtn: document.getElementById('warp-submit-btn'),
  presets: document.querySelectorAll('.preset-chip'),
  toggleLinksBtn: document.getElementById('toggle-constellations-btn'),
  cardExportBtn: document.getElementById('card-export-btn'),
  drawerCardBtn: document.getElementById('drawer-card-btn'),
  shareBtn: document.getElementById('share-link-btn'),
  cinemaBtn: document.getElementById('cinema-tour-btn'),
  exitCinemaBtn: document.getElementById('exit-cinema-btn'),
  cinemaSectorLabel: document.getElementById('cinema-sector-label'),
  cinemaSubtitle: document.getElementById('cinema-subtitle'),

  telemetryDrawer: document.getElementById('telemetry-drawer'),
  mobileTelemetryBtn: document.getElementById('mobile-telemetry-btn'),
  closeTelemetryBtn: document.getElementById('close-telemetry-btn'),
  sheetBackdrop: document.getElementById('sheet-backdrop'),

  systemView: document.getElementById('system-telemetry-view'),
  planetView: document.getElementById('planet-telemetry-view'),
  devAvatar: document.getElementById('dev-avatar'),
  starClass: document.getElementById('star-spectral-class'),
  devName: document.getElementById('dev-display-name'),
  devLink: document.getElementById('dev-profile-link'),
  sectorTitle: document.getElementById('sector-title-label'),
  summaryCopy: document.getElementById('spectral-summary-text'),
  metricRepos: document.getElementById('metric-repos'),
  metricStars: document.getElementById('metric-stars'),
  metricFollowers: document.getElementById('metric-followers'),
  mappedWorlds: document.getElementById('mapped-worlds-count'),
  spectrumBar: document.getElementById('language-spectrum-bar'),
  spectrumLegend: document.getElementById('language-legend'),
  flagshipBtns: document.getElementById('flagship-buttons'),

  planetArchetype: document.getElementById('planet-archetype-tag'),
  planetName: document.getElementById('planet-name'),
  planetNote: document.getElementById('planet-note'),
  planetStars: document.getElementById('planet-stars'),
  planetForks: document.getElementById('planet-forks'),
  planetMass: document.getElementById('planet-mass'),
  planetLang: document.getElementById('planet-language'),
  planetOrbitAu: document.getElementById('planet-orbit-au'),
  planetRepoLink: document.getElementById('planet-repo-link'),
  resetCameraBtn: document.getElementById('reset-camera-btn'),

  playBtn: document.getElementById('play-narration-btn'),
  playIcon: document.getElementById('play-icon'),
  pauseIcon: document.getElementById('pause-icon'),
  audioStatus: document.getElementById('audio-status-label'),
  modeSoloBtn: document.getElementById('mode-solo-btn'),
  modeDuetBtn: document.getElementById('mode-duet-btn'),
  visualizer: document.getElementById('audio-visualizer'),
  caption: document.getElementById('narration-caption'),
  ambientBtn: document.getElementById('ambient-audio-btn'),
  studioKeyBtn: document.getElementById('studio-key-btn'),
  studioKeyPopover: document.getElementById('studio-key-popover'),
  studioKeyInput: document.getElementById('studio-key-input'),
  studioKeySaveBtn: document.getElementById('studio-key-save-btn'),
  studioKeyClearBtn: document.getElementById('studio-key-clear-btn'),

  statusIndicator: document.getElementById('status-indicator'),
  statusText: document.getElementById('status-text'),
  toast: document.getElementById('toast-banner'),
};

const audio = new AudioController();
const vizCtx = el.visualizer.getContext('2d');

const galaxyScene = new GalaxyScene(el.canvas, el.labelsLayer, {
  onSelectPlanet: (planet) => showPlanetTelemetry(planet),
  onCinemaEnd: () => exitCinemaMode(),
});

function isMobileViewport() {
  return window.matchMedia('(max-width: 768px)').matches;
}

function setMobileDrawerOpen(open) {
  state.telemetryDrawerOpen = Boolean(open);
  el.telemetryDrawer?.classList.toggle('is-sheet-open', state.telemetryDrawerOpen);
  el.mobileTelemetryBtn?.classList.toggle('is-active', state.telemetryDrawerOpen);
  el.mobileTelemetryBtn?.setAttribute('aria-expanded', String(state.telemetryDrawerOpen));
  el.sheetBackdrop?.classList.toggle('is-hidden', !state.telemetryDrawerOpen);
}

function showToast(msg) {
  if (state.toastTimer) clearTimeout(state.toastTimer);
  el.toast.textContent = msg;
  el.toast.classList.remove('is-hidden');
  state.toastTimer = setTimeout(() => {
    el.toast.classList.add('is-hidden');
  }, 2600);
}

function setLoading(active, text = 'Aligning star charts...') {
  el.statusText.textContent = text;
  el.statusIndicator.classList.toggle('is-hidden', !active);
}

function setPlayUi(isPlaying, statusLabel) {
  el.playBtn.classList.toggle('is-playing', isPlaying);
  el.playIcon.classList.toggle('is-hidden', isPlaying);
  el.pauseIcon.classList.toggle('is-hidden', !isPlaying);
  if (statusLabel) {
    el.audioStatus.textContent = statusLabel;
  } else {
    el.audioStatus.textContent = isPlaying ? 'TRANSMITTING' : 'READY';
  }
}

function updatePresetHighlight(username) {
  const slug = String(username || '').toLowerCase();
  el.presets.forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.user.toLowerCase() === slug);
  });
}

function updateVoiceModeUi() {
  const slug = state.galaxy?.user?.login?.toLowerCase() || '';
  const hasDuetRecording = Boolean(state.audioUrls?.duet);
  const canLiveDuet = Boolean(state.studioKey || state.hasServerLiveNarrator);
  el.modeSoloBtn.classList.toggle('is-active', state.voiceMode === 'solo');
  el.modeDuetBtn.classList.toggle('is-active', state.voiceMode === 'duet');
  if (hasDuetRecording || canLiveDuet) {
    el.modeDuetBtn.title = 'Two-host observatory dialogue';
  } else {
    el.modeDuetBtn.title = 'Dual-Host Comms uses voice briefing synthesis';
  }
  if (!hasDuetRecording && slug !== 'basil-ismail' && !canLiveDuet) {
    el.modeDuetBtn.dataset.fallback = 'true';
  } else {
    delete el.modeDuetBtn.dataset.fallback;
  }
}

function renderSystemTelemetry(galaxy, briefing) {
  state.selectedPlanet = null;
  el.planetView.classList.add('is-hidden');
  el.systemView.classList.remove('is-hidden');

  const { user, star, stats, flagships } = galaxy;
  el.devAvatar.src = user.avatar_url || '';
  el.devAvatar.alt = `${user.name} avatar`;
  el.starClass.textContent = star.spectralClass;
  el.devName.textContent = user.name || user.login;
  el.devLink.textContent = `@${user.login}`;
  el.devLink.href = user.html_url;
  el.sectorTitle.textContent = briefing.sectorTitle;
  el.cinemaSectorLabel.textContent = briefing.sectorTitle;
  el.summaryCopy.textContent = briefing.spectralSummary;

  el.metricRepos.textContent = formatCompactNumber(stats.totalRepos);
  el.metricStars.textContent = formatCompactNumber(stats.totalStars);
  el.metricFollowers.textContent = formatCompactNumber(stats.followers);
  el.mappedWorlds.textContent = `${stats.mappedWorlds} WORLDS`;

  // Language spectrum bar + legend (safe DOM nodes + 0-repo empty state)
  el.spectrumBar.textContent = '';
  el.spectrumLegend.textContent = '';
  if (stats.languages.length === 0) {
    const emptySpec = document.createElement('span');
    emptySpec.className = 'legend-item';
    emptySpec.textContent = 'Uncharted spectrum';
    el.spectrumLegend.appendChild(emptySpec);
  } else {
    for (const lang of stats.languages) {
      const seg = document.createElement('div');
      seg.className = 'spectrum-seg';
      seg.style.width = `${Math.max(4, lang.share)}%`;
      seg.style.background = lang.color;
      el.spectrumBar.appendChild(seg);

      const item = document.createElement('span');
      item.className = 'legend-item';
      const dot = document.createElement('span');
      dot.className = 'legend-dot';
      dot.style.background = lang.color;
      item.append(dot, document.createTextNode(`${lang.name} ${lang.share}%`));
      el.spectrumLegend.appendChild(item);
    }
  }

  // Flagship quick-focus buttons (safe DOM nodes + 0-repo empty state)
  el.flagshipBtns.textContent = '';
  if (flagships.length === 0) {
    const emptyFlag = document.createElement('span');
    emptyFlag.className = 'mono-dim';
    emptyFlag.textContent = 'No public repositories charted yet.';
    el.flagshipBtns.appendChild(emptyFlag);
  } else {
    for (const fp of flagships) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'flagship-btn';
      const dot = document.createElement('span');
      dot.className = 'legend-dot';
      dot.style.background = fp.archetype.primaryColor;
      btn.append(dot, document.createTextNode(fp.name));
      btn.addEventListener('click', () => {
        galaxyScene.focusPlanet(fp.id);
        showPlanetTelemetry(fp);
      });
      el.flagshipBtns.appendChild(btn);
    }
  }
}

function showPlanetTelemetry(planet) {
  state.selectedPlanet = planet;
  el.systemView.classList.add('is-hidden');
  el.planetView.classList.remove('is-hidden');

  el.planetArchetype.textContent = planet.archetype.name;
  el.planetArchetype.style.color = planet.archetype.primaryColor;
  el.planetName.textContent = planet.name;

  const note =
    state.briefing?.planetNotes?.[planet.name] ||
    planet.description ||
    `An orbiting ${planet.archetype.name.toLowerCase()} shaped by ${planet.language}.`;
  el.planetNote.textContent = note;

  el.planetStars.textContent = formatCompactNumber(planet.stargazers_count);
  el.planetForks.textContent = formatCompactNumber(planet.forks_count);
  el.planetMass.textContent = formatCompactNumber(planet.size);
  el.planetLang.textContent = planet.language;
  el.planetOrbitAu.textContent = `${(planet.orbitRadius / 10).toFixed(2)} AU`;
  el.planetRepoLink.href = planet.html_url;

  if (isMobileViewport()) {
    setMobileDrawerOpen(true);
  }
}

function renderCaptionNode(speaker, text) {
  el.caption.textContent = '';
  if (speaker) {
    const tag = document.createElement('span');
    tag.className = speaker === 'Orion' ? 'caption-speaker is-orion' : 'caption-speaker';
    tag.textContent = `${speaker.toUpperCase()}:`;
    el.caption.append(tag, document.createTextNode(text));
    el.cinemaSubtitle.textContent = `${speaker.toUpperCase()} — ${text}`;
  } else {
    el.caption.textContent = text;
    el.cinemaSubtitle.textContent = text;
  }
}

function renderIdleCaption() {
  if (!state.briefing) return;
  const cues = buildCaptionCues(state.briefing, state.voiceMode);
  if (cues.length > 0) {
    const first = cues[0];
    renderCaptionNode(first.speaker, first.text);
  } else {
    el.caption.textContent = 'Select Play to hear the orbital briefing for this star system.';
  }
}

const USERNAME_RE = /^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/;

function normalizeHandle(raw) {
  let cleaned = String(raw || '').trim();
  cleaned = cleaned.replace(/^https?:\/\/(www\.)?github\.com\//i, '');
  cleaned = cleaned.replace(/^(www\.)?github\.com\//i, '');
  cleaned = cleaned.split(/[?#]/)[0].split('/')[0];
  cleaned = cleaned.replace(/^@+/, '').trim();
  return cleaned;
}

async function fetchExplorerData(username) {
  const clean = normalizeHandle(username);
  if (!USERNAME_RE.test(clean)) {
    throw new Error('Enter a valid GitHub username (letters, numbers, single hyphens).');
  }
  const slug = clean.toLowerCase();

  // 1) Pre-generated featured systems load statically with zero API quota usage
  if (Object.prototype.hasOwnProperty.call(PRESET_HANDLES, slug)) {
    try {
      const staticRes = await fetch(`/featured/${encodeURIComponent(slug)}.json`);
      if (staticRes.ok) {
        return await staticRes.json();
      }
    } catch {
      // Fall through to backend
    }
    const apiRes = await fetch(`/api/github/${encodeURIComponent(slug)}`);
    if (apiRes.ok) {
      return await apiRes.json();
    }
  }

  // 2) For custom handles, fetch directly from GitHub in the visitor's browser FIRST
  //    so each LinkedIn visitor uses their own 60 req/hr IP quota instead of Cloud Run's shared IP.
  try {
    const headers = { Accept: 'application/vnd.github+json' };
    const [uRes, rRes] = await Promise.all([
      fetch(`https://api.github.com/users/${encodeURIComponent(clean)}`, { headers }),
      fetch(`https://api.github.com/users/${encodeURIComponent(clean)}/repos?per_page=40&sort=updated`, { headers }),
    ]);
    if (uRes.status === 404) {
      throw new Error(`GitHub callsign "@${clean}" not found.`);
    }
    if (uRes.ok) {
      return {
        user: await uRes.json(),
        repos: rRes.ok ? await rRes.json() : [],
        source: 'browser',
      };
    }
  } catch (err) {
    if (err.message && err.message.includes('not found')) throw err;
  }

  // 3) Fallback to backend cached proxy if direct browser request hits CORS/network/403
  const res = await fetch(`/api/github/${encodeURIComponent(clean)}`);
  if (res.ok) {
    return await res.json();
  }
  if (res.status === 404) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error || `GitHub callsign "@${clean}" not found.`);
  }
  if (res.status === 400) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error || 'Enter a valid GitHub username.');
  }
  throw new Error(
    res.status === 429
      ? 'GitHub rate limit reached. Try a featured star system or retry shortly.'
      : 'Unable to contact GitHub star chart feed.'
  );
}

async function loadExplorer(username, { triggerWarp = true } = {}) {
  const clean = normalizeHandle(username);
  if (!clean) return;
  if (!USERNAME_RE.test(clean)) {
    showToast('Enter a valid GitHub username (letters, numbers, single hyphens).');
    return;
  }
  const token = ++state.loadToken;

  if (isMobileViewport()) {
    setMobileDrawerOpen(false);
  }
  audio.stopNarration();
  setPlayUi(false, 'SYNCING');
  setLoading(true, `Charting @${clean}...`);

  if (triggerWarp) {
    galaxyScene.triggerWarp();
    audio.playWarpSfx();
  }

  try {
    const data = await fetchExplorerData(clean);
    if (token !== state.loadToken) return;

    const galaxy = buildGalaxyModel(data.user, data.repos);
    const briefing = data.briefing
      ? normalizeBriefing(data.briefing, galaxy)
      : buildFallbackBriefing(galaxy);

    state.rawUser = data.user;
    state.rawRepos = data.repos;
    state.galaxy = galaxy;
    state.briefing = briefing;
    state.audioUrls = data.audioUrls || {};

    // Default Basil-Ismail to solo cleanly, keep duet if user chose it and it exists
    if (state.voiceMode === 'duet' && !state.audioUrls.duet && !state.studioKey && !state.hasServerLiveNarrator) {
      state.voiceMode = 'solo';
    }

    el.input.value = galaxy.user.login;
    syncClearButton();
    updatePresetHighlight(galaxy.user.login);
    updateVoiceModeUi();
    renderSystemTelemetry(galaxy, briefing);
    renderIdleCaption();
    galaxyScene.loadGalaxy(galaxy);
    setPlayUi(false, state.audioUrls[state.voiceMode] ? 'LOG READY' : 'READY');

    // Sync shareable deep link URL
    const nextUrl = new URL(window.location.href);
    nextUrl.searchParams.set('user', galaxy.user.login);
    window.history.replaceState({}, '', nextUrl.toString());
  } catch (err) {
    if (token !== state.loadToken) return;
    showToast(err.message || 'Could not chart that callsign.');
    setPlayUi(false, 'READY');
  } finally {
    if (token === state.loadToken) {
      setLoading(false);
    }
  }
}

async function synthesizeWithBrowserStudioKey(galaxy, mode, apiKey) {
  const { GoogleGenAI } = await import('@google/genai');
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { apiVersion: 'v1beta', timeout: 120_000 },
  });

  const repoDigest = galaxy.flagships
    .slice(0, 6)
    .map((p) => `- ${p.name} (${p.language}, ${p.stargazers_count} stars): ${p.description || 'no description'}`)
    .join('\n');

  const schema = {
    type: 'object',
    properties: {
      sectorTitle: { type: 'string' },
      spectralSummary: { type: 'string' },
      planetNotes: {
        type: 'array',
        items: {
          type: 'object',
          properties: { repoName: { type: 'string' }, note: { type: 'string' } },
          required: ['repoName', 'note'],
        },
      },
      soloScript: { type: 'string' },
      duetTurns: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            speaker: { type: 'string', enum: ['Nova', 'Orion'] },
            style: { type: 'string' },
            text: { type: 'string' },
          },
          required: ['speaker', 'style', 'text'],
        },
      },
    },
    required: ['sectorTitle', 'spectralSummary', 'planetNotes', 'soloScript', 'duetTurns'],
  };

  const bRes = await ai.interactions.create({
    model: 'gemini-helium',
    store: false,
    input: `Create a vivid 45-word astronomy briefing and 4-turn Nova/Orion dialogue for GitHub developer ${galaxy.user.name} (@${galaxy.user.login}), bio "${galaxy.user.bio}", ${galaxy.stats.totalRepos} repos, stars ${galaxy.stats.totalStars}, flagship worlds:\n${repoDigest}`,
    response_format: { type: 'text', mime_type: 'application/json', schema },
  });

  const briefing = normalizeBriefing(JSON.parse(bRes.output_text), galaxy);
  const inputContent =
    mode === 'duet'
      ? briefing.duetTurns.map((t) => ({
          type: 'text',
          text: t.text,
          annotations: [{ type: 'speech_metadata', speaker: t.speaker, style: t.style }],
        }))
      : [
          {
            type: 'text',
            text: briefing.soloScript,
            annotations: [{ type: 'speech_metadata', style: 'cinematic deep-space astronomer, warm and awe-inspired' }],
          },
        ];

  const speechConfig =
    mode === 'duet'
      ? { speakers: [{ speaker: 'Nova', voice: 'Kore' }, { speaker: 'Orion', voice: 'Puck' }] }
      : [{ voice: 'Sadaltager' }];

  const tRes = await ai.interactions.create({
    model: 'gemini-3.8-flash-tts',
    store: false,
    input: [{ type: 'user_input', content: inputContent }],
    response_format: { type: 'audio' },
    generation_config: { speech_config: speechConfig },
  });

  return {
    briefing,
    audioBase64: tRes.output_audio?.data || null,
  };
}

async function startNarration() {
  if (!state.galaxy || !state.briefing) return 0;
  const mode = state.voiceMode;
  const featuredUrl = state.audioUrls?.[mode];
  const onEnd = () => {
    setPlayUi(false, 'COMPLETE');
  };

  // 1) Pre-generated high-fidelity studio recording (instant!)
  if (featuredUrl) {
    setPlayUi(true, mode === 'duet' ? 'DUAL COMMS' : 'TRANSMITTING');
    try {
      const cues = buildCaptionCues(state.briefing, mode);
      return await audio.playAudioUrl(featuredUrl, cues, onEnd);
    } catch {
      const cues = buildCaptionCues(state.briefing, mode);
      return audio.playSpeechFallback(cues, onEnd);
    }
  }

  // 2) Optional browser-only custom key (session memory)
  if (state.studioKey) {
    setPlayUi(false, 'SYNTHESIZING');
    setLoading(true, 'Composing live audio log...');
    try {
      const result = await synthesizeWithBrowserStudioKey(state.galaxy, mode, state.studioKey);
      state.briefing = result.briefing;
      renderSystemTelemetry(state.galaxy, result.briefing);
      setLoading(false);
      if (result.audioBase64) {
        const cues = buildCaptionCues(result.briefing, mode);
        setPlayUi(true, mode === 'duet' ? 'DUAL COMMS' : 'TRANSMITTING');
        return await audio.playAudioBase64(result.audioBase64, cues, onEnd);
      }
    } catch (err) {
      setLoading(false);
      showToast('Custom key synthesis unavailable — using voice fallback.');
    }
  }

  // 3) Server live narration endpoint (when available on backend host)
  if (state.hasServerLiveNarrator) {
    setPlayUi(false, 'SYNTHESIZING');
    setLoading(true, 'Composing orbital briefing...');
    try {
      const res = await fetch('/api/narrate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: state.galaxy.user.login,
          user: state.rawUser,
          repos: state.rawRepos,
          mode,
        }),
      });
      const payload = await res.json();
      setLoading(false);
      if (payload.briefing) {
        state.briefing = normalizeBriefing(payload.briefing, state.galaxy);
        renderSystemTelemetry(state.galaxy, state.briefing);
      }
      const cues = buildCaptionCues(state.briefing, mode);
      if (payload.audioUrl) {
        setPlayUi(true, mode === 'duet' ? 'DUAL COMMS' : 'TRANSMITTING');
        return await audio.playAudioUrl(payload.audioUrl, cues, onEnd);
      }
      if (payload.audioBase64) {
        setPlayUi(true, mode === 'duet' ? 'DUAL COMMS' : 'TRANSMITTING');
        return await audio.playAudioBase64(payload.audioBase64, cues, onEnd);
      }
    } catch {
      setLoading(false);
    }
  }

  // 4) Graceful zero-error Web Speech API voice + animated FFT envelope
  const cues = buildCaptionCues(state.briefing, mode);
  setPlayUi(true, 'VOICE LOG');
  return audio.playSpeechFallback(cues, onEnd);
}

async function togglePlayNarration() {
  if (audio.isPlaying) {
    audio.stopNarration();
    setPlayUi(false, 'PAUSED');
    return;
  }
  await startNarration();
}

async function enterCinemaMode() {
  if (state.cinemaActive) return;
  state.cinemaActive = true;
  document.body.classList.add('is-cinema');
  el.studioKeyPopover.classList.add('is-hidden');
  if (isMobileViewport()) {
    setMobileDrawerOpen(false);
  }

  let duration = 22;
  if (!audio.isPlaying) {
    const d = await startNarration();
    if (d && d > 8) duration = d;
  } else if (audio.durationSec > 8) {
    duration = Math.max(10, audio.durationSec * (1 - audio.getProgress()));
  }
  galaxyScene.startCinemaTour(duration);
}

function exitCinemaMode() {
  if (!state.cinemaActive) return;
  state.cinemaActive = false;
  document.body.classList.remove('is-cinema');
  galaxyScene.stopCinemaTour();
}

function drawVisualizer(bars, isPlaying) {
  const w = el.visualizer.width;
  const h = el.visualizer.height;
  vizCtx.clearRect(0, 0, w, h);

  const count = bars.length;
  const gap = 2;
  const barW = (w - gap * (count - 1)) / count;

  for (let i = 0; i < count; i += 1) {
    const v = Math.min(1, Math.max(0.06, bars[i]));
    const bh = v * (h - 4);
    const x = i * (barW + gap);
    const y = (h - bh) / 2;
    if (isPlaying) {
      vizCtx.fillStyle = i % 3 === 0 ? '#38D6E8' : '#F7B955';
    } else {
      vizCtx.fillStyle = 'rgba(243, 245, 248, 0.28)';
    }
    vizCtx.beginPath();
    vizCtx.roundRect(x, y, barW, bh, 2);
    vizCtx.fill();
  }
}

function renderLoop() {
  requestAnimationFrame(renderLoop);
  const metrics = audio.getAudioMetrics();
  drawVisualizer(metrics.bars, metrics.isPlaying);
  galaxyScene.tick(metrics.rms);

  if (metrics.isPlaying) {
    const cue = audio.getCurrentCue();
    if (cue) {
      renderCaptionNode(cue.speaker, cue.text);
    }
  }
}

function syncClearButton() {
  if (!el.clearInputBtn) return;
  el.clearInputBtn.classList.toggle('is-hidden', !el.input.value.trim());
}

async function exportStarCard() {
  if (!state.galaxy || state.exportingCard) return;
  state.exportingCard = true;
  if (el.cardExportBtn) el.cardExportBtn.disabled = true;
  if (el.drawerCardBtn) el.drawerCardBtn.disabled = true;

  try {
    const { blob, filename } = await generateStarCardBlob(galaxyScene, state.galaxy, state.briefing);
    const login = state.galaxy.user?.login || 'explorer';
    const file = new File([blob], filename, { type: 'image/png' });

    if (isMobileViewport() && navigator.share && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title: `@${login}'s Star System — PROTON ATLAS`,
          text: `Explore @${login} as a 3D GitHub star system on PROTON ATLAS`,
          url: window.location.href,
        });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
        // Fall through to direct PNG download if share fails
      }
    }

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    showToast('Star Card PNG saved!');
  } catch {
    showToast('Could not export Star Card right now.');
  } finally {
    state.exportingCard = false;
    if (el.cardExportBtn) el.cardExportBtn.disabled = false;
    if (el.drawerCardBtn) el.drawerCardBtn.disabled = false;
  }
}

// Event Bindings
el.form.addEventListener('submit', (e) => {
  e.preventDefault();
  el.input.blur();
  loadExplorer(el.input.value);
});

el.input.addEventListener('input', syncClearButton);

el.input.addEventListener('focus', () => {
  const val = el.input.value.trim().toLowerCase();
  if (Object.prototype.hasOwnProperty.call(PRESET_HANDLES, val)) {
    el.input.select();
  }
});

el.clearInputBtn?.addEventListener('click', () => {
  el.input.value = '';
  syncClearButton();
  el.input.focus();
});

el.mobileTelemetryBtn?.addEventListener('click', () => {
  setMobileDrawerOpen(!state.telemetryDrawerOpen);
});

el.closeTelemetryBtn?.addEventListener('click', () => {
  setMobileDrawerOpen(false);
});

el.sheetBackdrop?.addEventListener('click', () => {
  setMobileDrawerOpen(false);
});

el.presets.forEach((btn) => {
  btn.addEventListener('click', () => {
    loadExplorer(btn.dataset.user);
  });
});

el.toggleLinksBtn.addEventListener('click', () => {
  state.constellationsVisible = !state.constellationsVisible;
  galaxyScene.setConstellationsVisible(state.constellationsVisible);
  el.toggleLinksBtn.classList.toggle('is-active', state.constellationsVisible);
  el.toggleLinksBtn.setAttribute('aria-pressed', String(state.constellationsVisible));
});

el.cardExportBtn?.addEventListener('click', exportStarCard);
el.drawerCardBtn?.addEventListener('click', exportStarCard);

el.shareBtn.addEventListener('click', async () => {
  const url = window.location.href;
  const login = state.galaxy?.user?.login || 'Basil-Ismail';

  if (isMobileViewport() && navigator.share) {
    try {
      await navigator.share({
        title: `@${login} — PROTON ATLAS`,
        text: `Explore @${login} as a 3D GitHub star system on PROTON ATLAS`,
        url,
      });
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }

  try {
    await navigator.clipboard.writeText(url);
    showToast('Shareable orbit link copied to clipboard.');
  } catch {
    showToast(url);
  }
});

el.cinemaBtn.addEventListener('click', enterCinemaMode);
el.exitCinemaBtn.addEventListener('click', exitCinemaMode);
el.playBtn.addEventListener('click', togglePlayNarration);

el.modeSoloBtn.addEventListener('click', () => {
  if (state.voiceMode === 'solo') return;
  state.voiceMode = 'solo';
  audio.stopNarration();
  setPlayUi(false, state.audioUrls?.solo ? 'LOG READY' : 'READY');
  updateVoiceModeUi();
  renderIdleCaption();
});

el.modeDuetBtn.addEventListener('click', () => {
  if (state.voiceMode === 'duet') return;
  state.voiceMode = 'duet';
  audio.stopNarration();
  setPlayUi(false, state.audioUrls?.duet ? 'DUET READY' : 'READY');
  updateVoiceModeUi();
  renderIdleCaption();
});

el.resetCameraBtn.addEventListener('click', () => {
  galaxyScene.resetCamera(true);
  if (state.galaxy && state.briefing) {
    renderSystemTelemetry(state.galaxy, state.briefing);
  }
  if (isMobileViewport()) {
    setMobileDrawerOpen(false);
  }
});

el.ambientBtn.addEventListener('click', () => {
  const enabled = audio.toggleAmbient();
  el.ambientBtn.classList.toggle('is-active', enabled);
  el.ambientBtn.setAttribute('aria-pressed', String(enabled));
  showToast(enabled ? 'Deep-space ambient drone engaged.' : 'Ambient drone muted.');
});

el.studioKeyBtn.addEventListener('click', () => {
  const isOpen = !el.studioKeyPopover.classList.contains('is-hidden');
  el.studioKeyPopover.classList.toggle('is-hidden', isOpen);
  el.studioKeyBtn.setAttribute('aria-expanded', String(!isOpen));
});

el.studioKeySaveBtn.addEventListener('click', () => {
  const val = el.studioKeyInput.value.trim();
  if (val.length < 10) {
    showToast('Enter a valid key or click Clear.');
    return;
  }
  state.studioKey = val;
  el.studioKeyPopover.classList.add('is-hidden');
  el.studioKeyBtn.classList.add('is-active');
  updateVoiceModeUi();
  showToast('Custom narration key active for this session.');
});

el.studioKeyClearBtn.addEventListener('click', () => {
  state.studioKey = '';
  el.studioKeyInput.value = '';
  el.studioKeyBtn.classList.remove('is-active');
  el.studioKeyPopover.classList.add('is-hidden');
  updateVoiceModeUi();
  showToast('Custom narration key cleared.');
});

document.addEventListener('keydown', (e) => {
  const tag = document.activeElement?.tagName;
  const typing = tag === 'INPUT' || tag === 'TEXTAREA';

  if (e.key === 'Escape') {
    if (state.cinemaActive) {
      exitCinemaMode();
    } else if (state.telemetryDrawerOpen) {
      setMobileDrawerOpen(false);
    } else if (!el.studioKeyPopover.classList.contains('is-hidden')) {
      el.studioKeyPopover.classList.add('is-hidden');
      el.studioKeyBtn.setAttribute('aria-expanded', 'false');
    }
    return;
  }

  if (typing) return;
  if (e.key === 'c' || e.key === 'C') {
    if (state.cinemaActive) exitCinemaMode();
    else enterCinemaMode();
  } else if (e.key === ' ') {
    e.preventDefault();
    togglePlayNarration();
  }
});

// Boot Sequence
(async function init() {
  syncClearButton();
  renderLoop();

  fetch('/api/health')
    .then((r) => r.json())
    .then((d) => {
      state.hasServerLiveNarrator = Boolean(d?.hasLiveNarrator);
      updateVoiceModeUi();
    })
    .catch(() => {});

  const params = new URLSearchParams(window.location.search);
  const initialUser = params.get('user') || 'Basil-Ismail';
  await loadExplorer(initialUser, { triggerWarp: false });
})();
