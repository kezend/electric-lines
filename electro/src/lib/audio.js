// AudioEngine — minimal Web Audio wrapper for reactive deformations.
// Decoupled from app state: caller pulls .getBands() each render frame.
//
// Usage:
//   const engine = new AudioEngine();
//   await engine.loadFile(file);   // File | Blob | ArrayBuffer
//   engine.play();                 // requires user gesture
//   const bands = engine.getBands(); // { bass, mid, treble, level } 0..1
//
// File audio is played through an <audio> element so it stays seekable and
// the browser handles decoding; AnalyserNode reads the live stream.

const FFT_SIZE = 2048;
// Band ranges (Hz). Tuned for typical electronic music — strong sub-bass,
// punchy mid, sparkly highs.
const BASS_HZ = [20, 180];
const MID_HZ = [180, 2200];
const TREBLE_HZ = [2200, 12000];

// Per-instrument detection bands.
const KICK_HZ = [40, 110];     // sub-bass thump
const SNARE_HZ = [180, 480];   // body of snare / clap
const HAT_HZ = [6000, 12000];  // hi-hat sparkle

// Eight-band reactor — log-spaced from 30 Hz to 16 kHz.
const MULTI_BANDS = [
  [30, 70],
  [70, 160],
  [160, 320],
  [320, 700],
  [700, 1600],
  [1600, 3500],
  [3500, 7500],
  [7500, 16000],
];

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

// BPM detection via autocorrelation of an onset envelope.
// Pushes onset strength every frame; periodically rescans to find peaks
// in the 60..200 BPM range.
class BpmEstimator {
  constructor() {
    this.window = []; // ring buffer of onset strengths
    this.windowSize = 360; // ~6s at 60Hz updates
    this.framesSinceScan = 0;
    this.scanEvery = 90; // rescan ~1.5s
    this.bpm = 0;
    this.confidence = 0;
  }

  push(onsetStrength) {
    this.window.push(onsetStrength);
    if (this.window.length > this.windowSize) this.window.shift();
    this.framesSinceScan += 1;
    if (this.framesSinceScan >= this.scanEvery && this.window.length >= 180) {
      this.framesSinceScan = 0;
      this.scan();
    }
  }

  scan() {
    // Frame rate assumed ~60Hz. Lag in frames for BPM range 60..200:
    //   lag_frames = 60 / (bpm / 60) = 3600 / bpm
    const data = this.window;
    let bestLag = 0;
    let bestScore = 0;
    const minLag = 18;  // ~200 BPM
    const maxLag = 60;  // ~60 BPM
    for (let lag = minLag; lag <= maxLag; lag += 1) {
      let sum = 0;
      let count = 0;
      for (let i = lag; i < data.length; i += 1) {
        sum += data[i] * data[i - lag];
        count += 1;
      }
      if (count === 0) continue;
      const score = sum / count;
      if (score > bestScore) {
        bestScore = score;
        bestLag = lag;
      }
    }
    if (bestLag > 0 && bestScore > 0.0002) {
      const bpm = Math.round(3600 / bestLag);
      // Smooth between scans.
      this.bpm = this.bpm > 0 ? Math.round(this.bpm * 0.5 + bpm * 0.5) : bpm;
      this.confidence = Math.min(1, bestScore * 400);
    } else {
      this.confidence *= 0.6;
    }
  }
}

export class AudioEngine {
  constructor() {
    this.audioEl = null;
    this.ctx = null;
    this.analyser = null;
    this.source = null;
    this.gain = null;
    this.freqArray = null;
    this.binHz = 0;
    this.objectUrl = null;
    this.smoothedBass = 0;
    this.smoothedMid = 0;
    this.smoothedTreble = 0;
    this.smoothedLevel = 0;
    // Spectral flux history for adaptive onset detection.
    // Per band we keep ring buffers of recent positive flux values so we
    // can compute a moving median (adaptive threshold).
    this.fluxHistory = {
      kick: [],
      snare: [],
      hat: [],
      generic: [],
    };
    this.fluxHistorySize = 43; // ~0.7s at 60Hz
    this.lastSpectrum = null; // previous FFT frame for flux calc
    this.lastOnsetAt = 0;
    this.lastKickAt = 0;
    this.lastSnareAt = 0;
    this.lastHatAt = 0;
    this.multiSmoothed = MULTI_BANDS.map(() => 0);
    this.smoothedCentroid = 0;
    this.smoothedRms = 0;
    this.smoothedStereo = 0;
    // Drop detector — tracks energy envelope and signals sudden surges
    // after a quiet build.
    this.energyHistory = [];
    this.dropHistorySize = 240; // ~4s at 60Hz
    this.lastDropAt = 0;
    this.dropFlash = 0;
    this.kickEnv = 0;
    this.snareEnv = 0;
    this.hatEnv = 0;
    this.onsetEnv = 0;
    this.dropEnv = 0;
    this.envelopeRelease = 1;
    // User-controlled multiplier on onset sensitivity. 1 = default,
    // <1 = stricter (fewer hits), >1 = more permissive (more hits, more
    // false positives). Lowers the gate proportionally and amplifies
    // post-gate strength.
    this.onsetSensitivity = 1.4;
    this.lastBandsAt = 0;
    this.analysis = null;
    this.bpmEstimator = new BpmEstimator();
    // Stereo analyser nodes (created on first use)
    this.splitter = null;
    this.analyserL = null;
    this.analyserR = null;
    this.freqL = null;
    this.freqR = null;
    // Public observable state for the UI.
    this.state = {
      hasTrack: false,
      playing: false,
      duration: 0,
      currentTime: 0,
      trackName: "",
    };
    this.listeners = new Set();
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit() {
    this.listeners.forEach((fn) => {
      try { fn(this.state); } catch (e) { console.warn("audio listener", e); }
    });
  }

  ensureContext() {
    if (this.ctx) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) throw new Error("Web Audio API не поддерживается этим браузером");
    this.ctx = new Ctx();
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = FFT_SIZE;
    this.analyser.smoothingTimeConstant = 0.72;
    this.gain = this.ctx.createGain();
    this.gain.gain.value = 1;
    // Stereo splitter for L/R width analysis.
    this.splitter = this.ctx.createChannelSplitter(2);
    this.analyserL = this.ctx.createAnalyser();
    this.analyserR = this.ctx.createAnalyser();
    this.analyserL.fftSize = 512;
    this.analyserR.fftSize = 512;
    this.analyserL.smoothingTimeConstant = 0.6;
    this.analyserR.smoothingTimeConstant = 0.6;
    this.freqL = new Uint8Array(this.analyserL.frequencyBinCount);
    this.freqR = new Uint8Array(this.analyserR.frequencyBinCount);
    this.splitter.connect(this.analyserL, 0);
    this.splitter.connect(this.analyserR, 1);

    this.analyser.connect(this.gain);
    this.gain.connect(this.ctx.destination);
    this.freqArray = new Uint8Array(this.analyser.frequencyBinCount);
    this.binHz = this.ctx.sampleRate / this.analyser.fftSize;
  }

  ensureSource() {
    if (!this.audioEl || !this.ctx) return;
    if (this.source) return;
    this.source = this.ctx.createMediaElementSource(this.audioEl);
    this.source.connect(this.analyser);
    if (this.splitter) this.source.connect(this.splitter);
  }

  async loadFile(file) {
    if (!file) return;
    // If a source was already created with bad settings (e.g. crossOrigin
    // anonymous from an older session in cached code), drop everything and
    // start with a fresh context. MediaElementSource can't be re-created on
    // the same <audio> element, so we throw the element away too.
    if (this.source && this.audioEl && this.audioEl.crossOrigin) {
      try { this.audioEl.pause(); } catch (_) {}
      this.audioEl = null;
      this.source = null;
      if (this.ctx) { try { this.ctx.close(); } catch (_) {} }
      this.ctx = null;
      this.analyser = null;
      this.analyserL = null;
      this.analyserR = null;
      this.splitter = null;
      this.gain = null;
    }
    this.ensureContext();
    // Reset one-shot diagnostics for new track.
    this._loggedFirstFft = false;
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }
    if (!this.audioEl) {
      this.audioEl = new Audio();
      // NB: do NOT set crossOrigin for blob: URLs — it forces CORS checks
      // that opaque blob origins can't pass, and the FFT will silently
      // return zeros even while the file plays back audibly.
      this.audioEl.preload = "auto";
      this.audioEl.addEventListener("timeupdate", () => {
        this.state.currentTime = this.audioEl.currentTime;
        this.emit();
      });
      this.audioEl.addEventListener("durationchange", () => {
        this.state.duration = isFinite(this.audioEl.duration) ? this.audioEl.duration : 0;
        this.emit();
      });
      this.audioEl.addEventListener("play", () => {
        this.state.playing = true;
        this.emit();
      });
      this.audioEl.addEventListener("pause", () => {
        this.state.playing = false;
        this.emit();
      });
      this.audioEl.addEventListener("ended", () => {
        this.state.playing = false;
        this.emit();
      });
    }
    this.objectUrl = URL.createObjectURL(file);
    this.audioEl.src = this.objectUrl;
    this.analysis = null;
    this.lastSpectrum = null;
    this.energyHistory = [];
    this.fluxHistory = { kick: [], snare: [], hat: [], generic: [] };
    this.kickEnv = 0;
    this.snareEnv = 0;
    this.hatEnv = 0;
    this.onsetEnv = 0;
    this.dropEnv = 0;
    this.dropFlash = 0;
    this.lastBandsAt = 0;
    // Reset BPM estimator so the previous track's window doesn't leak in.
    this.bpmEstimator = new BpmEstimator();
    // Diagnostic state — track silent-FFT condition so we can warn the user.
    this._fftZeroFrames = 0;
    this._fftFirstHit = false;
    this.state.trackName = file.name || "track";
    this.state.hasTrack = true;
    this.state.currentTime = 0;
    this.state.duration = 0;
    await new Promise((resolve, reject) => {
      const ok = () => { cleanup(); resolve(); };
      const fail = () => { cleanup(); reject(new Error("Не удалось загрузить трек")); };
      const cleanup = () => {
        this.audioEl.removeEventListener("loadedmetadata", ok);
        this.audioEl.removeEventListener("error", fail);
      };
      this.audioEl.addEventListener("loadedmetadata", ok);
      this.audioEl.addEventListener("error", fail);
    });
    this.ensureSource();
    this.emit();
  }

  async play() {
    if (!this.audioEl) return;
    if (this.ctx && this.ctx.state === "suspended") await this.ctx.resume();
    await this.audioEl.play();
  }

  pause() {
    if (!this.audioEl) return;
    this.audioEl.pause();
  }

  toggle() {
    if (!this.audioEl) return;
    if (this.audioEl.paused) this.play();
    else this.pause();
  }

  seek(seconds) {
    if (!this.audioEl) return;
    const clamped = Math.max(0, Math.min(this.state.duration || seconds, seconds));
    this.audioEl.currentTime = clamped;
  }

  setVolume(v) {
    if (!this.gain) return;
    this.gain.gain.value = Math.max(0, Math.min(2, v));
  }

  setEnvelopeRelease(multiplier = 1) {
    this.envelopeRelease = Math.max(0.35, Math.min(3, Number(multiplier) || 1));
  }

  setOnsetSensitivity(multiplier = 1) {
    // Clamped 0.3..3. Higher → more hits register (lower threshold).
    this.onsetSensitivity = Math.max(0.3, Math.min(3, Number(multiplier) || 1));
  }

  release() {
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.removeAttribute("src");
      this.audioEl.load();
    }
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }
    this.state.hasTrack = false;
    this.state.playing = false;
    this.state.duration = 0;
    this.state.currentTime = 0;
    this.state.trackName = "";
    this.emit();
  }

  async analyzeFile(file, { maxSeconds = 90 } = {}) {
    if (!file) return null;
    this.ensureContext();
    const arrayBuffer = await file.arrayBuffer();
    const audioBuffer = await this.ctx.decodeAudioData(arrayBuffer.slice(0));
    const sampleRate = audioBuffer.sampleRate;
    const channels = Math.max(1, audioBuffer.numberOfChannels);
    const total = Math.min(audioBuffer.length, Math.floor(sampleRate * maxSeconds));
    const frame = 2048;
    const hop = 1024;
    const energies = [];
    const times = [];

    for (let start = 0; start + frame < total; start += hop) {
      let sum = 0;
      for (let i = 0; i < frame; i += 1) {
        let sample = 0;
        for (let ch = 0; ch < channels; ch += 1) {
          sample += audioBuffer.getChannelData(ch)[start + i] || 0;
        }
        sample /= channels;
        sum += sample * sample;
      }
      energies.push(Math.sqrt(sum / frame));
      times.push(start / sampleRate);
    }

    if (energies.length < 16) {
      this.analysis = { bpm: 0, confidence: 0, beatTimes: [], energyMean: 0, energyPeak: 0 };
      return this.analysis;
    }

    const mean = energies.reduce((sum, v) => sum + v, 0) / energies.length;
    const variance = energies.reduce((sum, v) => sum + (v - mean) ** 2, 0) / energies.length;
    const sd = Math.sqrt(variance);
    const threshold = mean + sd * 0.72;
    const peaks = [];
    const minGap = 0.18;
    let lastPeakTime = -Infinity;
    for (let i = 2; i < energies.length - 2; i += 1) {
      const value = energies[i];
      if (value < threshold) continue;
      if (value < energies[i - 1] || value < energies[i + 1]) continue;
      const time = times[i];
      if (time - lastPeakTime < minGap) {
        if (peaks.length && value > peaks[peaks.length - 1].energy) {
          peaks[peaks.length - 1] = { time, energy: value };
          lastPeakTime = time;
        }
        continue;
      }
      peaks.push({ time, energy: value });
      lastPeakTime = time;
    }

    const histogram = new Map();
    for (let i = 1; i < peaks.length; i += 1) {
      for (let j = Math.max(0, i - 4); j < i; j += 1) {
        const interval = peaks[i].time - peaks[j].time;
        if (interval < 0.28 || interval > 1.25) continue;
        let bpm = 60 / interval;
        while (bpm < 70) bpm *= 2;
        while (bpm > 180) bpm /= 2;
        const key = Math.round(bpm);
        histogram.set(key, (histogram.get(key) || 0) + 1);
      }
    }

    let bpm = 0;
    let best = 0;
    histogram.forEach((score, key) => {
      if (score > best) {
        best = score;
        bpm = key;
      }
    });
    const confidence = peaks.length ? Math.min(1, best / Math.max(8, peaks.length * 0.6)) : 0;
    this.analysis = {
      bpm,
      confidence,
      beatTimes: peaks.map((p) => p.time),
      energyMean: mean,
      energyPeak: Math.max(...energies),
    };
    if (bpm) {
      // Always seed live estimator from offline result — even if the live one
      // already had a value, the offline result is computed from the whole
      // track and is much more reliable.
      this.bpmEstimator.bpm = bpm;
      this.bpmEstimator.confidence = Math.max(this.bpmEstimator.confidence, confidence);
    } else {
      console.warn("[audio] analyzeFile: BPM не определён по оффлайн-анализу. Peaks:", peaks.length);
    }
    return this.analysis;
  }

  bandAverage(loHz, hiHz) {
    if (!this.freqArray) return 0;
    const loBin = Math.max(0, Math.floor(loHz / this.binHz));
    const hiBin = Math.min(this.freqArray.length - 1, Math.ceil(hiHz / this.binHz));
    let sum = 0;
    let count = 0;
    for (let i = loBin; i <= hiBin; i += 1) {
      sum += this.freqArray[i];
      count += 1;
    }
    if (count === 0) return 0;
    return sum / count / 255;
  }

  spectralCentroid() {
    if (!this.freqArray || !this.binHz) return 0;
    let weighted = 0;
    let total = 0;
    for (let i = 1; i < this.freqArray.length; i += 1) {
      const v = this.freqArray[i] / 255;
      weighted += v * (i * this.binHz);
      total += v;
    }
    if (total < 0.001) return 0;
    // Normalize by nyquist
    const nyquist = this.ctx.sampleRate / 2;
    return clamp01((weighted / total) / nyquist);
  }

  rmsLevel() {
    if (!this.freqArray) return 0;
    let sum = 0;
    for (let i = 0; i < this.freqArray.length; i += 1) {
      const v = this.freqArray[i] / 255;
      sum += v * v;
    }
    return clamp01(Math.sqrt(sum / this.freqArray.length) * 1.6);
  }

  stereoWidth() {
    if (!this.analyserL || !this.analyserR) return 0;
    this.analyserL.getByteFrequencyData(this.freqL);
    this.analyserR.getByteFrequencyData(this.freqR);
    let diff = 0;
    let sum = 0;
    const len = this.freqL.length;
    for (let i = 0; i < len; i += 1) {
      const l = this.freqL[i] / 255;
      const r = this.freqR[i] / 255;
      diff += Math.abs(l - r);
      sum += (l + r) * 0.5;
    }
    if (sum < 0.001) return 0;
    return clamp01(diff / sum);
  }

  getBands() {
    if (!this.analyser || !this.audioEl || this.audioEl.paused) {
      // Decay smoothed values when paused to avoid frozen visuals.
      this.smoothedBass *= 0.86;
      this.smoothedMid *= 0.86;
      this.smoothedTreble *= 0.86;
      this.smoothedLevel *= 0.86;
      this.kickEnv *= 0.86;
      this.snareEnv *= 0.86;
      this.hatEnv *= 0.86;
      this.onsetEnv *= 0.86;
      this.dropEnv *= 0.86;
      this.dropFlash *= 0.82;
      this.multiSmoothed = this.multiSmoothed.map((v) => v * 0.86);
      return {
        bass: this.smoothedBass,
        mid: this.smoothedMid,
        treble: this.smoothedTreble,
        level: this.smoothedLevel,
        onset: this.onsetEnv,
        kick: this.kickEnv,
        snare: this.snareEnv,
        hat: this.hatEnv,
        kickHit: 0,
        snareHit: 0,
        hatHit: 0,
        onsetHit: 0,
        centroid: this.smoothedCentroid,
        rms: this.smoothedRms * 0.86,
        stereo: this.smoothedStereo,
        drop: Math.max(this.dropFlash, this.dropEnv),
        bpm: this.bpmEstimator.bpm || this.analysis?.bpm || 0,
        bpmConfidence: Math.max(this.bpmEstimator.confidence, this.analysis?.confidence || 0),
        analysis: this.analysis,
        multi: this.multiSmoothed.slice(),
      };
    }
    const now = performance.now();
    const dt = this.lastBandsAt ? Math.min(120, Math.max(8, now - this.lastBandsAt)) : 16;
    this.lastBandsAt = now;
    const release = this.envelopeRelease;
    this.kickEnv *= Math.exp(-dt / (170 * release));
    this.snareEnv *= Math.exp(-dt / (240 * release));
    this.hatEnv *= Math.exp(-dt / (115 * release));
    this.onsetEnv *= Math.exp(-dt / (220 * release));
    this.dropEnv *= Math.exp(-dt / (900 * release));

    this.analyser.getByteFrequencyData(this.freqArray);
    // Silent-FFT detector. After ~3s of playback with no spectral energy at
    // all, log a clear warning + try to recover by re-resuming the context.
    // Most common cause is the browser suspending the context after a tab
    // switch or autoplay-policy quirk.
    let fftSum = 0;
    for (let i = 0; i < this.freqArray.length; i += 1) fftSum += this.freqArray[i];
    if (fftSum > 0) {
      this._fftFirstHit = true;
      this._fftZeroFrames = 0;
    } else if (this.audioEl && !this.audioEl.paused) {
      this._fftZeroFrames = (this._fftZeroFrames || 0) + 1;
      if (this._fftZeroFrames === 180 && !this._fftFirstHit) {
        // ~3s at 60fps. Try a silent recovery first.
        if (this.ctx?.state === "suspended") {
          this.ctx.resume().catch(() => {});
        }
        console.warn("[audio] FFT тишина 3с при играющем треке — analyser не получает данные. Контекст:", this.ctx?.state);
      }
    }
    const rawBass = this.bandAverage(BASS_HZ[0], BASS_HZ[1]);
    const rawMid = this.bandAverage(MID_HZ[0], MID_HZ[1]);
    const rawTreble = this.bandAverage(TREBLE_HZ[0], TREBLE_HZ[1]);
    const rawLevel = (rawBass + rawMid + rawTreble) / 3;

    // Asymmetric smoothing: fast attack, slow decay.
    const attack = 0.6;
    const decay = 0.18;
    const smooth = (prev, next) => {
      const alpha = next > prev ? attack : decay;
      return prev + (next - prev) * alpha;
    };
    this.smoothedBass = smooth(this.smoothedBass, rawBass);
    this.smoothedMid = smooth(this.smoothedMid, rawMid);
    this.smoothedTreble = smooth(this.smoothedTreble, rawTreble);
    this.smoothedLevel = smooth(this.smoothedLevel, rawLevel);

    // Multi-band (8 log-spaced bins).
    const multiRaw = MULTI_BANDS.map(([lo, hi]) => this.bandAverage(lo, hi));
    for (let i = 0; i < MULTI_BANDS.length; i += 1) {
      this.multiSmoothed[i] = smooth(this.multiSmoothed[i], multiRaw[i]);
    }

    // Spectral centroid + RMS.
    const centroid = this.spectralCentroid();
    this.smoothedCentroid = this.smoothedCentroid * 0.7 + centroid * 0.3;
    const rms = this.rmsLevel();
    this.smoothedRms = smooth(this.smoothedRms, rms);
    const stereo = this.stereoWidth();
    this.smoothedStereo = this.smoothedStereo * 0.8 + stereo * 0.2;

    // Spectral flux: sum of positive frame-to-frame magnitude changes within
    // a band. Robust to amplitude drift and works well for percussion.
    const computeFlux = (loHz, hiHz) => {
      if (!this.lastSpectrum) return 0;
      const loBin = Math.max(0, Math.floor(loHz / this.binHz));
      const hiBin = Math.min(this.freqArray.length - 1, Math.ceil(hiHz / this.binHz));
      let flux = 0;
      for (let i = loBin; i <= hiBin; i += 1) {
        const diff = (this.freqArray[i] / 255) - (this.lastSpectrum[i] / 255);
        if (diff > 0) flux += diff;
      }
      // Normalize roughly by band width
      const bw = Math.max(1, hiBin - loBin + 1);
      return flux / bw;
    };

    // Adaptive threshold via moving median of recent flux values.
    // baseSensitivity defines stretch above median (lower = more triggers).
    // The user-controlled onsetSensitivity scales gating and strength.
    const sens = this.onsetSensitivity || 1;
    const pushAndThreshold = (history, value, baseSensitivity) => {
      history.push(value);
      if (history.length > this.fluxHistorySize) history.shift();
      if (history.length < 6) return { gate: false, strength: 0 };
      const sorted = history.slice().sort((a, b) => a - b);
      const median = sorted[Math.floor(sorted.length * 0.5)];
      const max = sorted[sorted.length - 1];
      // Effective sensitivity: bigger user multiplier → smaller stretch,
      // making the gate fire on smaller spikes above the median.
      const effective = Math.max(0.05, baseSensitivity / sens);
      const threshold = median + (max - median) * effective;
      // Median gate also loosens with user sensitivity (1.4 → ~1.15 at sens 2).
      const medianGate = Math.max(1.05, 1.4 / Math.sqrt(sens));
      const gate = value > threshold && value > median * medianGate;
      // Strength: boosted multiplier 4 → 12, also amplified by user sens.
      const strength = gate ? clamp01((value - threshold) * 12 * sens) : 0;
      return { gate, strength };
    };

    const fluxKick = computeFlux(KICK_HZ[0], KICK_HZ[1]);
    const fluxSnare = computeFlux(SNARE_HZ[0], SNARE_HZ[1]);
    const fluxHat = computeFlux(HAT_HZ[0], HAT_HZ[1]);
    const fluxGeneric = computeFlux(40, 4000);

    // Lowered base sensitivities to catch more hits. The user slider tweaks
    // them further at runtime.
    const kickRes = pushAndThreshold(this.fluxHistory.kick, fluxKick, 0.28);
    const snareRes = pushAndThreshold(this.fluxHistory.snare, fluxSnare, 0.32);
    const hatRes = pushAndThreshold(this.fluxHistory.hat, fluxHat, 0.36);
    const genericRes = pushAndThreshold(this.fluxHistory.generic, fluxGeneric, 0.32);

    let kick = 0;
    let snare = 0;
    let hat = 0;
    let onset = 0;
    if (kickRes.gate && now - this.lastKickAt > 60) {
      kick = kickRes.strength;
      this.kickEnv = Math.max(this.kickEnv, kick);
      this.lastKickAt = now;
    }
    if (snareRes.gate && now - this.lastSnareAt > 55) {
      snare = snareRes.strength;
      this.snareEnv = Math.max(this.snareEnv, snare);
      this.lastSnareAt = now;
    }
    if (hatRes.gate && now - this.lastHatAt > 35) {
      hat = hatRes.strength;
      this.hatEnv = Math.max(this.hatEnv, hat);
      this.lastHatAt = now;
    }
    if (genericRes.gate && now - this.lastOnsetAt > 60) {
      onset = genericRes.strength;
      this.onsetEnv = Math.max(this.onsetEnv, onset);
      this.lastOnsetAt = now;
    }

    // Persist current spectrum copy for next flux frame.
    if (!this.lastSpectrum || this.lastSpectrum.length !== this.freqArray.length) {
      this.lastSpectrum = new Uint8Array(this.freqArray.length);
    }
    this.lastSpectrum.set(this.freqArray);

    // BPM update via onset envelope (any percussive hit counts).
    // Use the flux values we just computed for kick/snare and the generic
    // band — these are the same signals the onset detector used above.
    const envelope = Math.max(fluxKick * 4, fluxSnare * 2.5, fluxGeneric * 2);
    this.bpmEstimator.push(envelope);

    // Drop detector: compare current short-window energy to long-window history.
    this.energyHistory.push(rawLevel);
    if (this.energyHistory.length > this.dropHistorySize) this.energyHistory.shift();
    let drop = 0;
    if (this.energyHistory.length >= this.dropHistorySize) {
      const longAvg = this.energyHistory.reduce((s, v) => s + v, 0) / this.energyHistory.length;
      const shortSlice = this.energyHistory.slice(-12);
      const shortAvg = shortSlice.reduce((s, v) => s + v, 0) / shortSlice.length;
      // Look 80..30 frames ago for build-up dip
      const buildSlice = this.energyHistory.slice(-80, -30);
      const buildAvg = buildSlice.length ? buildSlice.reduce((s, v) => s + v, 0) / buildSlice.length : longAvg;
      if (shortAvg > longAvg * 1.35 && shortAvg > buildAvg * 1.6 && now - this.lastDropAt > 6000) {
        drop = clamp01(shortAvg / Math.max(0.01, buildAvg) - 1.4);
        this.dropFlash = Math.max(this.dropFlash, drop);
        this.dropEnv = Math.max(this.dropEnv, drop);
        this.lastDropAt = now;
      }
    }
    // Decay flash
    this.dropFlash *= 0.94;

    return {
      bass: this.smoothedBass,
      mid: this.smoothedMid,
      treble: this.smoothedTreble,
      level: this.smoothedLevel,
      onset: this.onsetEnv,
      kick: this.kickEnv,
      snare: this.snareEnv,
      hat: this.hatEnv,
      kickHit: kick,
      snareHit: snare,
      hatHit: hat,
      onsetHit: onset,
      centroid: this.smoothedCentroid,
      rms: this.smoothedRms,
      stereo: this.smoothedStereo,
      drop: Math.max(this.dropFlash, this.dropEnv),
      bpm: this.bpmEstimator.bpm || this.analysis?.bpm || 0,
      bpmConfidence: Math.max(this.bpmEstimator.confidence, this.analysis?.confidence || 0),
      analysis: this.analysis,
      multi: this.multiSmoothed.slice(),
    };
  }
}

// Predefined mappings of {bass, mid, treble, level, onset} -> motion settings.
// Each mapping returns an object of { paramName: deltaValue } that is added
// to the corresponding fields in the settings object.
export const AUDIO_MAPPINGS = {
  pump: {
    label: "Pump (bass → scale + depth)",
    apply(bands, settings) {
      return {
        depth: bands.bass * 90,
        bulge: bands.bass * 50,
        motionScale: 1 + bands.bass * 0.14,
        glow: bands.bass * 60,
      };
    },
  },
  spectrum: {
    label: "Spectrum (mid → wave/jitter)",
    apply(bands, settings) {
      return {
        wave: (bands.mid - 0.2) * 50,
        jitter: bands.mid * 36,
        twist: (bands.mid - 0.25) * 60,
        edgeImpulse: bands.mid * 80,
      };
    },
  },
  sparkle: {
    label: "Sparkle (treble → glitch)",
    apply(bands, settings) {
      return {
        slice: (bands.treble - 0.2) * 80,
        blockShift: (bands.treble - 0.2) * 100,
        electricStatic: bands.treble * 90,
        impulseSparks: bands.treble * 70,
      };
    },
  },
  fullband: {
    label: "Full band (all → everything)",
    apply(bands, settings) {
      return {
        depth: bands.bass * 70,
        wave: (bands.mid - 0.2) * 40,
        jitter: bands.mid * 28,
        slice: (bands.treble - 0.2) * 60,
        glow: bands.level * 50,
        motionScale: 1 + bands.bass * 0.1,
        edgeImpulse: bands.mid * 60,
        impulseField: bands.bass * 70,
      };
    },
  },
  onset: {
    label: "Onset (kick → jolt)",
    apply(bands, settings) {
      const j = bands.onset;
      return {
        depth: bands.bass * 50 + j * 80,
        slice: j * 90,
        spin: j * 50,
        electricVoltage: j * 110,
        impulseJump: j * 100,
        motionScale: 1 + j * 0.18,
      };
    },
  },
  drumkit: {
    label: "Drum kit (kick/snare/hat)",
    apply(bands, settings) {
      return {
        depth: bands.kick * 110 + bands.bass * 40,
        bulge: bands.kick * 80,
        slice: bands.snare * 90,
        blockShift: bands.snare * 70,
        electricStatic: bands.hat * 100,
        impulseSparks: bands.hat * 80,
        motionScale: 1 + bands.kick * 0.22,
      };
    },
  },
  drop: {
    label: "Drop detector (build → explode)",
    apply(bands, settings) {
      const d = bands.drop;
      return {
        depth: bands.bass * 60 + d * 140,
        bulge: d * 110,
        slice: d * 120,
        spin: d * 80,
        glow: bands.level * 30 + d * 90,
        impulseField: bands.bass * 50 + d * 110,
        impulseRings: d * 130,
        electricVoltage: d * 130,
        motionScale: 1 + d * 0.32,
      };
    },
  },
  centroid: {
    label: "Brightness (centroid → hue)",
    apply(bands, settings) {
      return {
        wave: (bands.centroid - 0.3) * 70,
        twist: (bands.centroid - 0.3) * 80,
        glow: bands.centroid * 60,
        edgeImpulse: bands.centroid * 60,
        filterContrast: 100 + (bands.centroid - 0.5) * 80,
      };
    },
  },
  beatdeform: {
    label: "Beat deform (letters + cells + contour)",
    apply(bands, settings) {
      const hit = Math.max(bands.kick, bands.onset);
      const cut = Math.max(bands.snare, bands.onset * 0.55);
      const air = Math.max(bands.hat, bands.treble * 0.75);
      return {
        depth: bands.bass * 70 + hit * 105,
        bulge: hit * 90 - bands.mid * 18,
        pinch: -hit * 70 + bands.mid * 28,
        shear: (bands.mid - 0.25) * 70 + cut * 34,
        slice: cut * 96 + air * 28,
        blockShift: cut * 82,
        edgeImpulse: bands.mid * 70 + hit * 76,
        edgeClump: hit * 42 + air * 32,
        strokeOffset: hit * 18,
        impulseField: bands.bass * 76 + hit * 84,
        impulseJump: hit * 112,
        impulseSparks: air * 110,
        electricVoltage: hit * 128,
        electricStatic: air * 105,
        motionScale: 1 + hit * 0.2,
      };
    },
  },
  basscrush: {
    label: "Bass crush (low end → body pressure)",
    apply(bands, settings) {
      return {
        tracking: -bands.bass * 18,
        depth: bands.bass * 130,
        bulge: bands.bass * 120,
        pinch: -bands.bass * 95,
        fisheye: bands.bass * 72,
        edgeImpulse: bands.bass * 88,
        strokeWidth: bands.bass * 8,
        impulseField: bands.bass * 120,
        impulseRings: bands.bass * 80,
        motionScale: 1 + bands.bass * 0.24,
      };
    },
  },
  snarecut: {
    label: "Snare cut (snare → sliced type)",
    apply(bands, settings) {
      const s = Math.max(bands.snare, bands.onset * 0.65);
      return {
        slice: s * 130,
        blockShift: s * 125,
        shear: s * 82 - bands.mid * 18,
        jitter: s * 56,
        inlineCut: s * 70,
        strokeBreak: s * 92,
        filterFeedback: s * 90,
        impulseTicks: s * 112,
      };
    },
  },
  hatcorona: {
    label: "Hat corona (highs → edge static)",
    apply(bands, settings) {
      const h = Math.max(bands.hat, bands.treble);
      return {
        dotJitter: h * 18,
        edgeImpulse: h * 120,
        edgeBreak: h * 92,
        edgeClump: h * 55,
        textureAmount: h * 100,
        electricStatic: h * 128,
        electricVoltage: h * 74,
        impulseSparks: h * 120,
        impulseRays: h * 96,
        glow: h * 48,
      };
    },
  },
  dropfracture: {
    label: "Drop fracture (drop → rupture)",
    apply(bands, settings) {
      const d = Math.max(bands.drop, bands.kick * 0.55);
      return {
        vectorPull: d * 135,
        tunnelWarp: d * 110,
        fanWarp: d * 120,
        depth: d * 150 + bands.bass * 52,
        bulge: d * 128,
        slice: d * 140,
        roughen: d * 105,
        edgeImpulse: d * 136,
        edgeClump: d * 80,
        impulseField: d * 132,
        impulseDebris: d * 125,
        impulseRays: d * 128,
        electricOverload: d * 130,
        motionScale: 1 + d * 0.36,
      };
    },
  },
  spectrumcells: {
    label: "Spectrum cells (8 bands → mesh map)",
    apply(bands, settings) {
      const multi = bands.multi || [];
      const low = Math.max(multi[0] || 0, multi[1] || 0, bands.bass || 0);
      const mid = Math.max(multi[3] || 0, multi[4] || 0, bands.mid || 0);
      const high = Math.max(multi[6] || 0, multi[7] || 0, bands.treble || 0);
      return {
        wave: mid * 68,
        twist: (multi[4] || mid) * 82 - low * 18,
        shear: (multi[2] || mid) * 72 - high * 22,
        ripple: high * 88,
        blockShift: high * 62,
        edgeImpulse: mid * 82 + high * 55,
        lineWork: mid * 80,
        electricTraces: low * 80 + mid * 55,
        impulseTicks: high * 112,
      };
    },
  },
  polyrhythm: {
    label: "Polyrhythm routes (kick/snare/hat → different axes)",
    apply(bands, settings) {
      const kick = Math.max(bands.kick, bands.kickHit || 0);
      const snare = Math.max(bands.snare, bands.snareHit || 0);
      const hat = Math.max(bands.hat, bands.hatHit || 0, bands.treble * 0.7);
      return {
        depth: kick * 105 + bands.bass * 52,
        vectorPull: kick * 96,
        shear: snare * 86 - bands.mid * 18,
        slice: snare * 108,
        ripple: hat * 82,
        blockShift: snare * 76 + hat * 28,
        edgeImpulse: kick * 70 + hat * 92,
        impulseTicks: hat * 118,
        impulseRays: kick * 76,
        electricTraces: bands.mid * 80 + hat * 35,
        motionScale: 1 + kick * 0.18,
      };
    },
  },
  pulsegrid: {
    label: "Pulse grid (8 bands → graphic density)",
    apply(bands, settings) {
      const multi = bands.multi || [];
      const low = Math.max(multi[0] || 0, multi[1] || 0, bands.bass);
      const lowMid = Math.max(multi[2] || 0, multi[3] || 0, bands.mid * 0.8);
      const highMid = Math.max(multi[4] || 0, multi[5] || 0, bands.mid);
      const high = Math.max(multi[6] || 0, multi[7] || 0, bands.treble);
      return {
        wave: lowMid * 52,
        charRouteBend: highMid * 88,
        charStepQuantize: high * 95,
        lineWork: lowMid * 85 + high * 35,
        overlayDensity: highMid * 82,
        graphicDensity: low * 42 + high * 78,
        graphicSpread: highMid * 120,
        graphicLength: low * 100 + highMid * 58,
        graphicStep: Math.max(0, 42 - high * 22),
        electricCurrent: low * 80 + highMid * 45,
        impulseTopo: highMid * 92,
      };
    },
  },
  stereowarp: {
    label: "Stereo warp (width → field spread)",
    apply(bands, settings) {
      const width = bands.stereo || 0;
      const bright = Math.max(bands.centroid || 0, bands.treble * 0.7);
      const hit = Math.max(bands.kick || 0, bands.onset || 0);
      return {
        perspective: (width - 0.25) * 120,
        orbitWarp: width * 125,
        fanWarp: width * 95,
        threeRotateY: (width - 0.35) * 32,
        threeDepth: width * 120 + hit * 40,
        graphicSpread: width * 170,
        graphicDrift: width * 72,
        electricStatic: bright * 82,
        impulseRings: width * 85 + hit * 45,
        motionScale: 1 + hit * 0.12 + width * 0.05,
      };
    },
  },
  subtunnel: {
    label: "Sub tunnel (bass → deep 3D corridor)",
    apply(bands, settings) {
      const sub = Math.max(bands.bass || 0, bands.kick || 0, (bands.drop || 0) * 0.7);
      const pressure = Math.max(sub, bands.rms || 0);
      return {
        depth: pressure * 150,
        tunnelWarp: sub * 150,
        fisheye: sub * 96,
        perspective: pressure * 82,
        threeDepth: pressure * 150,
        threeBend: (sub - 0.25) * 82,
        strokeOffset: sub * 18,
        impulseRings: sub * 126,
        electricCurrent: sub * 98,
        graphicLength: sub * 132,
        motionScale: 1 + sub * 0.22,
      };
    },
  },
  scannerprint: {
    label: "Scanner print (mid/hat → stepped print head)",
    apply(bands, settings) {
      const mid = Math.max(bands.mid || 0, bands.snare || 0);
      const hat = Math.max(bands.hat || 0, bands.treble || 0);
      return {
        wave: mid * 46,
        blockShift: mid * 92,
        charSignalTear: mid * 110 + hat * 32,
        charTerminalDrag: mid * 116,
        charStepQuantize: hat * 105,
        strokeBreak: hat * 82,
        lineWork: mid * 105,
        overlayDensity: hat * 96,
        graphicStep: Math.max(0, 46 - hat * 30),
        filterFeedback: mid * 58,
        impulseTopo: mid * 92,
      };
    },
  },
  dustbloom: {
    label: "Dust bloom (highs → CRT pixel bloom)",
    apply(bands, settings) {
      const dust = Math.max(bands.hat || 0, bands.treble || 0, bands.centroid || 0);
      const hit = Math.max(bands.onset || 0, bands.snare || 0);
      return {
        dotJitter: dust * 18,
        dotDropout: dust * 36,
        textureAmount: dust * 116,
        edgeImpulse: dust * 130,
        edgeBreak: dust * 86,
        glow: dust * 58,
        graphicDensity: dust * 115 + hit * 30,
        graphicSpread: dust * 130,
        impulseSparks: dust * 130,
        electricStatic: dust * 132,
      };
    },
  },
  drumglyph: {
    label: "Drum glyphs (kit → letter anatomy)",
    apply(bands, settings) {
      const kick = Math.max(bands.kick || 0, bands.kickHit || 0);
      const snare = Math.max(bands.snare || 0, bands.snareHit || 0);
      const hat = Math.max(bands.hat || 0, bands.hatHit || 0);
      return {
        charStemStretch: kick * 118 - hat * 24,
        charCounterPull: kick * 72 - snare * 52,
        charLetterRotate: snare * 72 - kick * 20,
        charBaselineDrift: (kick - hat) * 86,
        charFragment: snare * 95,
        charEdgeRipple: hat * 112,
        charInkSpread: kick * 52 + hat * 36,
        slice: snare * 96,
        edgeImpulse: hat * 92 + kick * 48,
        impulseRays: kick * 82,
      };
    },
  },
  profilemorph: {
    label: "Profile morph (A↔B)",
    apply() {
      return {};
    },
  },
};

// Per-letter audio modulation: each letter is assigned to one of the
// percussion channels (kick / snare / hat / mid / treble) by its index,
// so different letters react to different parts of the spectrum.
// Returns an array of { index, x, y, scale, rotate, wave, twist } deltas.
// `count` is the number of letters in the current text.
export function audioLetterDeltas(bands, count, options = {}) {
  if (!count) return [];
  const intensity = options.intensity ?? 1;
  const mode = options.mode || "fullband";
  const strong = [
    "beatdeform",
    "basscrush",
    "snarecut",
    "hatcorona",
    "dropfracture",
    "spectrumcells",
    "polyrhythm",
    "pulsegrid",
    "stereowarp",
    "subtunnel",
    "scannerprint",
    "dustbloom",
    "drumglyph",
  ].includes(mode) ? 1.55 : 1;
  const channels = ["kick", "snare", "hat", "mid", "treble", "bass"];
  const deltas = [];
  for (let i = 0; i < count; i += 1) {
    const channel = channels[i % channels.length];
    const value = clamp01((bands[channel] || 0) * intensity);
    const kick = clamp01((bands.kick || 0) * intensity);
    const snare = clamp01((bands.snare || 0) * intensity);
    const hat = clamp01((bands.hat || 0) * intensity);
    const bass = clamp01((bands.bass || 0) * intensity);
    const mid = clamp01((bands.mid || 0) * intensity);
    const treble = clamp01((bands.treble || 0) * intensity);
    const drop = clamp01((bands.drop || 0) * intensity);
    const sign = i % 2 === 0 ? 1 : -1;
    const phaseShift = (i * 0.37) % 1;
    const sidePull = (snare * 44 + mid * 18 + drop * 70) * strong;
    const topPull = (kick * 54 + bass * 30 + drop * 82) * strong;
    const staticPull = (hat * 28 + treble * 18) * strong;
    deltas.push({
      index: i,
      x: (value * 18 + snare * 20 + drop * 34) * sign * strong,
      y: (kick * -28 + value * 16 * (phaseShift - 0.5) * 2 + drop * 24 * sign) * strong,
      scale: (kick * 28 + bass * 14 - snare * 8 + drop * 24) * strong,
      rotate: (snare * 24 + hat * 9 + value * 10) * sign * strong,
      wave: (mid * 45 + value * 18 + drop * 34) * sign * strong,
      twist: (snare * 58 + treble * 24 + drop * 48) * sign * strong,
      pinch: (-kick * 56 + mid * 22 + drop * 38) * strong,
      points: {
        left: { x: -sidePull * sign, y: staticPull * 0.28 * sign },
        right: { x: sidePull * 0.86 * sign, y: -staticPull * 0.36 * sign },
        top: { x: snare * 16 * sign, y: -topPull },
        bottom: { x: -snare * 12 * sign, y: topPull * 0.72 },
        center: { x: drop * 26 * sign, y: kick * 22 },
        inner: { x: -sidePull * 0.32 * sign, y: topPull * 0.28 },
      },
    });
  }
  return deltas;
}

export function applyAudioModulation(settings, bands, mappingKey) {
  const mapping = AUDIO_MAPPINGS[mappingKey] || AUDIO_MAPPINGS.fullband;
  const deltas = mapping.apply(bands, settings) || {};
  for (const key in deltas) {
    const next = (settings[key] || 0) + deltas[key];
    // motionScale is a multiplier, others are additive caps.
    if (key === "motionScale") {
      settings[key] = next;
    } else {
      settings[key] = next;
    }
  }
}
