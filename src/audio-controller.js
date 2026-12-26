/**
 * Web Audio narration controller, FFT analyzer, timed subtitle teleprompter,
 * ambient deep-space drone synth, and graceful Web Speech API fallback.
 */

export function stripSpeechTags(text) {
  return String(text || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildCaptionCues(briefing, mode = 'solo') {
  if (!briefing) return [];

  if (mode === 'duet' && Array.isArray(briefing.duetTurns) && briefing.duetTurns.length > 0) {
    const cleaned = briefing.duetTurns.map((t) => ({
      speaker: t.speaker || 'Nova',
      text: stripSpeechTags(t.text),
    }));
    const totalChars = Math.max(
      1,
      cleaned.reduce((sum, item) => sum + item.text.length, 0)
    );
    let cursor = 0;
    return cleaned.map((item) => {
      const span = item.text.length / totalChars;
      const cue = {
        speaker: item.speaker,
        text: item.text,
        start: cursor,
        end: cursor + span,
      };
      cursor += span;
      return cue;
    });
  }

  const cleanSolo = stripSpeechTags(briefing.soloScript || briefing.spectralSummary || '');
  if (!cleanSolo) return [];

  // Split into natural readable phrases/sentences
  const sentences = cleanSolo
    .split(/(?<=[.!?—])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks = [];
  for (const s of sentences) {
    if (s.length > 105 && s.includes(',')) {
      const parts = s.split(/(?<=,)\s+/).filter(Boolean);
      chunks.push(...parts);
    } else {
      chunks.push(s);
    }
  }

  const totalChars = Math.max(
    1,
    chunks.reduce((sum, c) => sum + c.length, 0)
  );
  let cursor = 0;
  return chunks.map((text) => {
    const span = text.length / totalChars;
    const cue = {
      speaker: null,
      text,
      start: cursor,
      end: cursor + span,
    };
    cursor += span;
    return cue;
  });
}

function decodeBase64ToArrayBuffer(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export class AudioController {
  constructor() {
    this.ctx = null;
    this.analyser = null;
    this.freqData = null;
    this.narrationGain = null;
    this.ambientGain = null;
    this.ambientNodes = null;
    this.ambientEnabled = false;

    this.activeSource = null;
    this.activeBuffer = null;
    this.isPlaying = false;
    this.usingSpeechFallback = false;
    this.startTime = 0;
    this.durationSec = 0;
    this.cues = [];
    this.onEnd = null;
    this.speechTimer = null;
    this.speechStartMs = 0;
    this.speechEstimatedSec = 18;
    this.smoothEnergy = 0;
    this.bufferCache = new Map();
    this.playToken = 0;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.analyser.smoothingTimeConstant = 0.78;
      this.freqData = new Uint8Array(this.analyser.frequencyBinCount);

      this.narrationGain = this.ctx.createGain();
      this.narrationGain.gain.value = 1.0;
      this.narrationGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = 0.0;
      this.ambientGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  async loadAudioBufferFromUrl(url) {
    if (this.bufferCache.has(url)) {
      return this.bufferCache.get(url);
    }
    const ctx = this.ensureContext();
    if (!ctx) return null;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Audio fetch failed: ${res.status}`);
    const arrayBuf = await res.arrayBuffer();
    const audioBuf = await ctx.decodeAudioData(arrayBuf.slice(0));
    this.bufferCache.set(url, audioBuf);
    return audioBuf;
  }

  async playAudioUrl(url, cues, onEnd) {
    const token = ++this.playToken;
    this.stopNarration();
    this.cues = cues || [];
    this.onEnd = onEnd || null;

    const ctx = this.ensureContext();
    if (!ctx) {
      return this.playSpeechFallback(cues, onEnd, token);
    }
    if (ctx.state === 'suspended') {
      await ctx.resume().catch(() => {});
    }

    const buf = await this.loadAudioBufferFromUrl(url);
    if (token !== this.playToken) return 0;
    return this._startBuffer(buf, cues, onEnd);
  }

  async playAudioBase64(base64, cues, onEnd) {
    const token = ++this.playToken;
    this.stopNarration();
    this.cues = cues || [];
    this.onEnd = onEnd || null;

    const ctx = this.ensureContext();
    if (!ctx) {
      return this.playSpeechFallback(cues, onEnd, token);
    }
    if (ctx.state === 'suspended') {
      await ctx.resume().catch(() => {});
    }

    const raw = decodeBase64ToArrayBuffer(base64);
    const buf = await ctx.decodeAudioData(raw);
    if (token !== this.playToken) return 0;
    return this._startBuffer(buf, cues, onEnd);
  }

  _startBuffer(buffer, cues, onEnd) {
    const ctx = this.ctx;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(this.narrationGain);

    this.activeSource = source;
    this.activeBuffer = buffer;
    this.cues = cues || [];
    this.onEnd = onEnd || null;
    this.startTime = ctx.currentTime;
    this.durationSec = Math.max(0.5, buffer.duration);
    this.isPlaying = true;
    this.usingSpeechFallback = false;

    this._duckAmbient(true);

    source.onended = () => {
      if (this.activeSource === source) {
        this.isPlaying = false;
        this.activeSource = null;
        this._duckAmbient(false);
        if (this.onEnd) {
          const cb = this.onEnd;
          this.onEnd = null;
          cb();
        }
      }
    };

    source.start(0);
    return this.durationSec;
  }

  playSpeechFallback(cues, onEnd, providedToken) {
    const token = providedToken ?? ++this.playToken;
    if (providedToken === undefined) {
      this.stopNarration();
    }
    this.cues = cues || [];
    this.onEnd = onEnd || null;

    const fullText = this.cues.map((c) => c.text).join(' ');
    const words = fullText.split(/\s+/).filter(Boolean).length;
    this.speechEstimatedSec = Math.max(10, words / 2.45);
    this.durationSec = this.speechEstimatedSec;
    this.speechStartMs = performance.now();
    this.isPlaying = true;
    this.usingSpeechFallback = true;
    this._duckAmbient(true);

    const finish = () => {
      if (token !== this.playToken) return;
      if (this.speechTimer) {
        clearTimeout(this.speechTimer);
        this.speechTimer = null;
      }
      this.isPlaying = false;
      this.usingSpeechFallback = false;
      this._duckAmbient(false);
      if (this.onEnd) {
        const cb = this.onEnd;
        this.onEnd = null;
        cb();
      }
    };

    if ('speechSynthesis' in window && fullText) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(fullText);
        utter.rate = 0.96;
        utter.pitch = 0.92;
        utter.onend = finish;
        utter.onerror = finish;
        // Safety watchdog in case a mobile browser drops speechSynthesis onend
        this.speechTimer = setTimeout(finish, (this.speechEstimatedSec + 4) * 1000);
        window.speechSynthesis.speak(utter);
      } catch {
        this.speechTimer = setTimeout(finish, this.speechEstimatedSec * 1000);
      }
    } else {
      this.speechTimer = setTimeout(finish, this.speechEstimatedSec * 1000);
    }

    return this.durationSec;
  }

  stopNarration() {
    this.isPlaying = false;
    this.usingSpeechFallback = false;
    this.onEnd = null;

    if (this.speechTimer) {
      clearTimeout(this.speechTimer);
      this.speechTimer = null;
    }

    if (this.activeSource) {
      try {
        this.activeSource.onended = null;
        this.activeSource.stop();
        this.activeSource.disconnect();
      } catch {
        // Already stopped
      }
      this.activeSource = null;
    }

    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }

    this._duckAmbient(false);
  }

  getProgress() {
    if (!this.isPlaying) return 0;
    if (this.usingSpeechFallback) {
      return Math.min(1, (performance.now() - this.speechStartMs) / (this.speechEstimatedSec * 1000));
    }
    if (!this.ctx || !this.durationSec) return 0;
    return Math.min(1, Math.max(0, (this.ctx.currentTime - this.startTime) / this.durationSec));
  }

  getCurrentCue() {
    if (!this.isPlaying || !this.cues.length) return null;
    const p = this.getProgress();
    for (const cue of this.cues) {
      if (p >= cue.start && p <= cue.end) return { ...cue, progress: p };
    }
    return { ...this.cues[this.cues.length - 1], progress: p };
  }

  getAudioMetrics() {
    const bins = 28;
    const bars = new Float32Array(bins);
    let rawRms = 0;
    let rawBass = 0;

    if (this.isPlaying && !this.usingSpeechFallback && this.analyser && this.freqData) {
      this.analyser.getByteFrequencyData(this.freqData);
      let sum = 0;
      let bassSum = 0;
      for (let i = 0; i < this.freqData.length; i += 1) {
        const val = this.freqData[i] / 255;
        sum += val * val;
        if (i < 10) bassSum += val;
      }
      rawRms = Math.sqrt(sum / Math.max(1, this.freqData.length));
      rawBass = bassSum / 10;

      for (let b = 0; b < bins; b += 1) {
        const idx = Math.floor((b / bins) * (this.freqData.length * 0.72));
        bars[b] = this.freqData[idx] / 255;
      }
    } else if (this.isPlaying && this.usingSpeechFallback) {
      const t = performance.now() * 0.006;
      rawRms = 0.28 + Math.sin(t) * 0.14 + Math.sin(t * 2.7) * 0.08;
      rawBass = 0.3 + Math.sin(t * 0.8) * 0.12;
      for (let b = 0; b < bins; b += 1) {
        const env = Math.sin((b / bins) * Math.PI);
        bars[b] = Math.max(0.08, env * (0.38 + Math.sin(t * 1.9 + b * 0.55) * 0.26));
      }
    } else {
      const t = performance.now() * 0.0018;
      for (let b = 0; b < bins; b += 1) {
        bars[b] = 0.045 + Math.sin(t + b * 0.34) * 0.025;
      }
    }

    this.smoothEnergy += (rawRms - this.smoothEnergy) * 0.18;
    return {
      rms: this.smoothEnergy,
      bass: rawBass,
      bars,
      isPlaying: this.isPlaying,
    };
  }

  _duckAmbient(ducked) {
    if (!this.ambientGain || !this.ctx || !this.ambientEnabled) return;
    const now = this.ctx.currentTime;
    const target = ducked ? 0.055 : 0.14;
    this.ambientGain.gain.cancelScheduledValues(now);
    this.ambientGain.gain.linearRampToValueAtTime(target, now + 0.5);
  }

  toggleAmbient() {
    this.ambientEnabled = !this.ambientEnabled;
    const ctx = this.ensureContext();
    if (!ctx) return false;

    if (this.ambientEnabled && !this.ambientNodes) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 185;
      filter.Q.value = 1.2;

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.07;
      const lfoDepth = ctx.createGain();
      lfoDepth.gain.value = 62;
      lfo.connect(lfoDepth);
      lfoDepth.connect(filter.frequency);

      const osc1 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.value = 55; // A1
      const g1 = ctx.createGain();
      g1.gain.value = 0.25;
      osc1.connect(g1);
      g1.connect(filter);

      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.value = 82.41; // E2
      const g2 = ctx.createGain();
      g2.gain.value = 0.35;
      osc2.connect(g2);
      g2.connect(filter);

      const osc3 = ctx.createOscillator();
      osc3.type = 'sine';
      osc3.frequency.value = 110.2; // A2 slightly detuned shimmer
      const g3 = ctx.createGain();
      g3.gain.value = 0.16;
      osc3.connect(g3);
      g3.connect(filter);

      filter.connect(this.ambientGain);
      osc1.start();
      osc2.start();
      osc3.start();
      lfo.start();
      this.ambientNodes = { osc1, osc2, osc3, lfo, filter };
    }

    const now = ctx.currentTime;
    this.ambientGain.gain.cancelScheduledValues(now);
    const target = this.ambientEnabled ? (this.isPlaying ? 0.055 : 0.14) : 0.0;
    this.ambientGain.gain.linearRampToValueAtTime(target, now + 0.7);
    return this.ambientEnabled;
  }

  playWarpSfx() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(62, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.42);
      osc.frequency.exponentialRampToValueAtTime(48, now + 1.05);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(280, now);
      filter.frequency.exponentialRampToValueAtTime(1600, now + 0.35);
      filter.frequency.exponentialRampToValueAtTime(160, now + 1.05);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.09, now + 0.18);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.08);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 1.1);
    } catch {
      // Ignore audio SFX hiccups
    }
  }
}
