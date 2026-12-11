import { SAGAS } from './levels.js';
import { VOICE_PROFILES } from './config.js';

/* Dramatic minor/diminished 4-bar boss chord progressions per Saga (1–4) */
const BOSS_CHORDS = {
  1: [[57, 60, 64], [53, 57, 60], [50, 53, 56], [52, 56, 59]], // Am - F  - Ddim  - E
  2: [[50, 53, 57], [58, 62, 65], [56, 59, 62], [57, 61, 64]], // Dm - Bb - G#dim - A
  3: [[52, 55, 59], [48, 52, 55], [54, 57, 60], [59, 63, 66]], // Em - C  - F#dim - B
  4: [[48, 51, 55], [56, 60, 63], [54, 57, 60], [55, 59, 62]]  // Cm - Ab - F#dim - G
};

/* =========================================================================
   4-BAR CHORD-LOCKED MIDI LOOKAHEAD SEQUENCER & WEB AUDIO SFX
   ========================================================================= */
export class MidiAudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.musicVolume = 0.8;
    this.sfxVolume = 0.9;
    this.filter = null;
    this.muted = false;
    this.playing = false;
    this.paused = false;
    this.step = 0;
    this.nextNoteTime = 0;
    this.timer = null;
    this.sagaId = 1;
    this.overdrive = false;
    this.danger = false;
    this.tension = false;
    this.bossMode = false;
    this.bossPhase = 1;
    this.soundscape = null;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 18;
    comp.ratio.value = 6;
    comp.connect(this.ctx.destination);
    this.master = comp;

    this.filter = this.ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 14000;
    this.filter.connect(this.master);

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = this.muted ? 0 : 0.3 * this.musicVolume;
    this.musicGain.connect(this.filter);

    // Dedicated SFX bus (bypasses the pause low-pass so menus stay crisp)
    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = this.muted ? 0 : this.sfxVolume;
    this.sfxGain.connect(this.master);
  }

  setMusicVolume(v) {
    this.musicVolume = Math.max(0, Math.min(1, Number(v) || 0));
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.muted ? 0 : 0.3 * this.musicVolume, this.ctx.currentTime, 0.05);
    }
  }

  setSfxVolume(v) {
    this.sfxVolume = Math.max(0, Math.min(1, Number(v) || 0));
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.muted ? 0 : this.sfxVolume, this.ctx.currentTime, 0.03);
    }
  }

  midiToFreq(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  setPaused(isPaused) {
    this.paused = isPaused;
    if (!this.ctx || !this.filter) return;
    const now = this.ctx.currentTime;
    this.filter.frequency.cancelScheduledValues(now);
    this.filter.frequency.setTargetAtTime(isPaused ? 420 : 14000, now, 0.08);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.muted ? 0 : 0.3 * this.musicVolume, this.ctx.currentTime, 0.05);
    }
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.muted ? 0 : this.sfxVolume, this.ctx.currentTime, 0.03);
    }
    return this.muted;
  }

  setBossMusicMode(active, phase = 1) {
    this.bossMode = Boolean(active);
    this.bossPhase = this.bossMode ? Math.max(1, Number(phase) || 1) : 1;
  }

  setTrack(sagaId = 1) {
    this.sagaId = sagaId;
    this.bossMode = false;
    this.bossPhase = 1;
  }

  stopMusic() {
    this.playing = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.step = 0;
    this.bossMode = false;
    this.bossPhase = 1;
    this.stopComicSoundscape();
  }

  startMusic(sagaId = 1) {
    this.init();
    this.sagaId = sagaId;
    this.bossMode = false;
    this.bossPhase = 1;
    if (!this.ctx || this.playing) return;
    this.playing = true;
    this.step = 0;
    this.nextNoteTime = this.ctx.currentTime + 0.05;
    this.timer = setInterval(() => this.scheduler(), 25);
  }

  scheduler() {
    if (!this.playing || !this.ctx || this.muted) return;
    while (this.nextNoteTime < this.ctx.currentTime + 0.12) {
      this.playStep(this.step, this.nextNoteTime);
      const saga = SAGAS[this.sagaId - 1] || SAGAS[0];
      let bpm = saga.musicTempo;
      if (this.bossMode) {
        // Dramatic boss battle pacing + Phase 2 tempo surge (+12 BPM / +14%)
        if (this.bossPhase >= 2) {
          bpm = Math.max(bpm + 12, bpm * 1.14);
        }
      }
      if (this.overdrive) {
        bpm *= 1.15;
      }
      const sixteenth = 60 / bpm / 4;
      this.nextNoteTime += sixteenth;
      this.step = (this.step + 1) % 64;
    }
  }

  playStep(step, t) {
    const saga = SAGAS[this.sagaId - 1] || SAGAS[0];
    const bar = (step >> 4) & 3;
    const sub = step & 15;
    const transpose = this.overdrive ? 1 : 0;

    if (this.bossMode) {
      const bossProg = BOSS_CHORDS[this.sagaId] || BOSS_CHORDS[1];
      const chord = bossProg[bar].map(n => n + transpose);

      // Driving boss drums: punchy double-kick accents, tight snare + bar-end fill, 16th hats
      if (sub === 0 || sub === 4 || sub === 8 || sub === 10 || sub === 12 || (this.bossPhase >= 2 && sub === 14)) {
        this.trigKick(t);
      }
      if (sub === 4 || sub === 12 || (bar === 3 && (sub === 14 || sub === 15))) {
        this.trigSnare(t);
      }
      this.trigHat(t, sub % 2 === 1 ? 0.055 : 0.028);

      // Dark dramatic pad underpinning each bar
      if (sub === 0) {
        chord.forEach(n => this.trigTone(this.midiToFreq(n + 12), t, 1.1, 'triangle', 0.045));
      }

      // Driving 16th-note octave bassline (relentless low-high pulse with fifth/tritone bite)
      const bossBass = [0, 12, 0, 12, 0, 12, 7, 12, 0, 12, 0, 12, 7, 12, 10, 12];
      const bp = bossBass[sub];
      this.trigTone(this.midiToFreq(chord[0] - 12 + bp), t, 0.095, 'sawtooth', 0.13);

      // Punchy syncopated synth stabs
      if (sub === 0 || sub === 3 || sub === 6 || sub === 10 || sub === 12) {
        const stabDur = sub === 0 || sub === 6 ? 0.14 : 0.1;
        chord.forEach(n => this.trigTone(this.midiToFreq(n + 12), t, stabDur, 'sawtooth', 0.052));
      }

      // Phase 2+ high urgent arpeggio lead (16th-note cascade with octave peaks)
      if (this.bossPhase >= 2) {
        const arpOrder = [0, 1, 2, 1, 0, 2, 1, 2];
        const arpNote = chord[arpOrder[sub % arpOrder.length]] + (sub % 4 === 3 ? 36 : 24);
        this.trigTone(this.midiToFreq(arpNote), t, 0.085, 'square', 0.052);
        if (sub === 0 || sub === 6 || sub === 12) {
          this.trigTone(this.midiToFreq(chord[2] + 24), t, 0.16, 'triangle', 0.055);
        }
      } else if ((this.tension || this.overdrive) && sub % 2 === 0) {
        const arpNote = chord[(sub >> 1) % chord.length] + 24;
        this.trigTone(this.midiToFreq(arpNote), t, 0.1, 'square', 0.04);
      }

      // Danger siren pulse when player HP < 35%
      if (this.danger && (sub === 2 || sub === 10)) {
        this.trigTone(this.midiToFreq(chord[1] + 24), t, 0.18, 'sine', 0.06);
      }
      return;
    }

    const chord = saga.chords[bar].map(n => n + transpose);

    // Kick on 0, 4, 8, 12
    if (sub % 4 === 0) this.trigKick(t);
    // Snare on 4, 12
    if (sub === 4 || sub === 12) this.trigSnare(t);
    // Hi-hat on even 16ths
    if (sub % 2 === 0) this.trigHat(t, sub % 4 === 2 ? 0.06 : 0.03);

    // Pad chord at bar start
    if (sub === 0) {
      chord.forEach(n => this.trigTone(this.midiToFreq(n + 12), t, 1.35, 'triangle', 0.055));
    }

    // Groovy Octave Bassline
    const bassPattern = [0, -1, 0, 12, 0, -1, 7, -1, 0, -1, 0, 12, 7, -1, 5, -1];
    const bp = bassPattern[sub];
    if (bp >= 0) {
      this.trigTone(this.midiToFreq(chord[0] - 12 + bp), t, 0.16, 'sawtooth', 0.12);
    }

    // Tension Arpeggio (when enemies nearby or Overdrive)
    if ((this.tension || this.overdrive) && sub % 2 === 0) {
      const arpNote = chord[(sub >> 1) % chord.length] + 12;
      this.trigTone(this.midiToFreq(arpNote), t, 0.11, 'square', 0.045);
    }

    // Danger Lead (when HP < 35%)
    if (this.danger && (sub === 0 || sub === 6 || sub === 10 || sub === 14)) {
      const leadNote = chord[sub === 6 ? 2 : 1] + 24;
      this.trigTone(this.midiToFreq(leadNote), t, 0.22, 'sine', 0.07);
    }
  }

  trigKick(t) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(135, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.12);
    g.gain.setValueAtTime(0.35, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  trigSnare(t) {
    const len = Math.floor(this.ctx.sampleRate * 0.1);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.value = 1800;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    src.connect(flt);
    flt.connect(g);
    g.connect(this.musicGain);
    src.start(t);
  }

  trigHat(t, vol) {
    const len = Math.floor(this.ctx.sampleRate * 0.035);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'highpass';
    flt.frequency.value = 7000;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
    src.connect(flt);
    flt.connect(g);
    g.connect(this.musicGain);
    src.start(t);
  }

  trigTone(freq, t, dur, type, vol) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  voiceBlip(speakerId = 'narrator', syllables = 2) {
    if (this.muted || this.sfxVolume <= 0) return;
    this.init();
    if (!this.ctx) return;

    const rawKey = String(speakerId || 'narrator').toLowerCase();
    const key = rawKey === 'rescue_tech' ? 'tech' : rawKey;
    const profile = VOICE_PROFILES[key] || VOICE_PROFILES.narrator;
    const count = Math.max(1, Math.min(6, Math.round(Number(syllables) || 1)));
    const dest = this.sfxGain || this.master;
    const now = this.ctx.currentTime;

    if (profile.isDog) {
      // Distinct pitched dog barks / yips with formant filtering
      const gap = profile.dur + 0.045;
      for (let i = 0; i < count; i++) {
        const t = now + i * gap;
        const jitter = (Math.random() - 0.5) * 0.14;
        const startHz = profile.baseHz * (0.92 + jitter * 0.4);
        const peakHz = (profile.baseHz + profile.rangeHz * (0.72 + (i % 2) * 0.28)) * (1 + jitter);
        const endHz = Math.max(55, peakHz * (profile.pitchDrop || 0.7));

        const osc = this.ctx.createOscillator();
        const flt = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();

        osc.type = profile.type;
        osc.frequency.setValueAtTime(startHz, t);
        osc.frequency.exponentialRampToValueAtTime(peakHz, t + Math.min(0.02, profile.dur * 0.25));
        osc.frequency.exponentialRampToValueAtTime(endHz, t + profile.dur);

        // Formant filter gives Scooby deep woof, Charlie mid ruff, Brigitte bright yip
        flt.type = 'lowpass';
        const formHi = key === 'scooby' ? 760 : key === 'brigitte' ? 2600 : 1400;
        const formLo = key === 'scooby' ? 280 : key === 'brigitte' ? 1200 : 540;
        flt.frequency.setValueAtTime(formHi, t);
        flt.frequency.exponentialRampToValueAtTime(formLo, t + profile.dur);
        flt.Q.value = key === 'brigitte' ? 2.2 : 1.6;

        const peakVol = key === 'brigitte' ? 0.14 : key === 'scooby' ? 0.13 : 0.12;
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(peakVol, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, t + profile.dur + 0.012);

        osc.connect(flt);
        flt.connect(g);
        g.connect(dest);
        osc.start(t);
        osc.stop(t + profile.dur + 0.02);

        // Subtle breathy bark transient for hounds
        if (key === 'scooby' || key === 'charlie') {
          this.trigNoiseBurst(t, 0.028, key === 'scooby' ? 680 : 1250, 0.045);
        }
      }
      return;
    }

    // Human / Rescue Tech / All / Narrator musical dialogue blips
    const melodyContours = [0.0, 0.45, 0.2, 0.78, 0.35, 0.92];
    const gap = profile.dur + 0.024;
    for (let i = 0; i < count; i++) {
      const t = now + i * gap;
      const contour = melodyContours[(i + Math.floor(Math.random() * 2)) % melodyContours.length];
      const freq = profile.baseHz + profile.rangeHz * contour + (Math.random() - 0.5) * 8;
      const tailFreq = freq * (i === count - 1 ? 0.95 : 1.04);

      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = profile.type;
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.linearRampToValueAtTime(tailFreq, t + profile.dur);

      const vol =
        key === 'narrator' ? 0.05 :
        profile.type === 'sawtooth' ? 0.075 :
        profile.type === 'square' ? 0.068 :
        0.1;

      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, t + profile.dur + 0.01);

      if (profile.type === 'sawtooth' || profile.type === 'square') {
        const flt = this.ctx.createBiquadFilter();
        flt.type = 'lowpass';
        flt.frequency.value = key === 'cody' ? 920 : 1650;
        osc.connect(flt);
        flt.connect(g);
      } else {
        osc.connect(g);
      }
      g.connect(dest);
      osc.start(t);
      osc.stop(t + profile.dur + 0.018);
    }
  }

  sfx(kind) {
    if (this.muted || this.sfxVolume <= 0) return;
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const dest = this.sfxGain || this.master;

    const trigVoice = (freq, startTime, dur, type, vol, endFreq = null, cutoff = 0) => {
      const o = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, startTime);
      if (endFreq !== null) {
        o.frequency.exponentialRampToValueAtTime(Math.max(18, endFreq), startTime + dur);
      }
      gain.gain.setValueAtTime(0.001, startTime);
      gain.gain.linearRampToValueAtTime(vol, startTime + Math.min(0.014, dur * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + dur);
      if (cutoff > 0) {
        const f = this.ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = cutoff;
        o.connect(f);
        f.connect(gain);
      } else {
        o.connect(gain);
      }
      gain.connect(dest);
      o.start(startTime);
      o.stop(startTime + dur + 0.02);
    };

    if (kind === 'ultimate') {
      // Heroic 6-note rising fanfare + energy blast
      const notes = [523.25, 659.25, 783.99, 880.0, 987.77, 1046.5];
      notes.forEach((hz, idx) => {
        const nt = t + idx * 0.062;
        const isLast = idx === notes.length - 1;
        const dur = isLast ? 0.44 : 0.11;
        trigVoice(hz, nt, dur, 'sawtooth', isLast ? 0.13 : 0.095, null, 3400);
        trigVoice(hz * 0.5, nt, dur, 'triangle', isLast ? 0.12 : 0.075);
      });
      // Triumphant harmony chord + energy detonation blast
      const blastT = t + 0.36;
      trigVoice(783.99, blastT, 0.42, 'triangle', 0.1);
      trigVoice(195, blastT, 0.48, 'sine', 0.32, 34);
      this.trigNoiseBurst(blastT, 0.42, 1650, 0.24);
      return;
    }

    if (kind === 'collect') {
      // Sparkling double-chime for golden bones / family photos
      trigVoice(987.77, t, 0.19, 'sine', 0.16);
      trigVoice(1975.53, t, 0.13, 'triangle', 0.065);
      trigVoice(1318.51, t + 0.075, 0.28, 'sine', 0.18);
      trigVoice(2637.02, t + 0.075, 0.2, 'triangle', 0.075);
      return;
    }

    if (kind === 'boss_intro') {
      // Dramatic low brass horn + heavy cinematic impact
      const hornDur = 0.85;
      [65.41, 65.95, 98.0].forEach((hz, idx) => {
        const o = this.ctx.createOscillator();
        const f = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(hz, t);
        f.type = 'lowpass';
        f.frequency.setValueAtTime(220, t);
        f.frequency.exponentialRampToValueAtTime(1150, t + 0.18);
        f.frequency.exponentialRampToValueAtTime(360, t + hornDur);
        const v = idx === 2 ? 0.09 : 0.13;
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(v, t + 0.05);
        gain.gain.setValueAtTime(v * 0.85, t + 0.42);
        gain.gain.exponentialRampToValueAtTime(0.001, t + hornDur);
        o.connect(f);
        f.connect(gain);
        gain.connect(dest);
        o.start(t);
        o.stop(t + hornDur + 0.03);
      });
      trigVoice(145, t, 0.48, 'sine', 0.34, 28);
      this.trigNoiseBurst(t, 0.36, 640, 0.25);
      return;
    }

    if (kind === 'car_boom') {
      // Deep fiery car detonation + secondary crackle
      trigVoice(132, t, 0.56, 'sine', 0.36, 24);
      trigVoice(96, t, 0.36, 'sawtooth', 0.18, 28, 480);
      this.trigNoiseBurst(t, 0.52, 520, 0.3);
      this.trigNoiseBurst(t + 0.055, 0.34, 1700, 0.16);
      return;
    }

    if (kind === 'buy') {
      // Crisp arcade upgrade chime
      const chord = [659.25, 830.61, 987.77, 1318.51];
      chord.forEach((hz, idx) => {
        const nt = t + idx * 0.048;
        const isLast = idx === chord.length - 1;
        trigVoice(hz, nt, isLast ? 0.26 : 0.1, 'triangle', isLast ? 0.18 : 0.13);
        trigVoice(hz, nt, 0.04, 'square', 0.045, null, 2800);
      });
      return;
    }

    if (kind === 'revive') {
      // Warm rising harp chime
      const harp = [261.63, 329.63, 392.0, 493.88, 587.33, 659.25, 783.99, 1046.5];
      harp.forEach((hz, idx) => {
        const nt = t + idx * 0.046;
        trigVoice(hz, nt, 0.38, 'triangle', 0.12);
        trigVoice(hz * 2, nt, 0.22, 'sine', 0.045);
      });
      return;
    }

    if (kind === 'trophy') {
      // Bright 4-note celebratory fanfare for unlocked family achievements
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((hz, idx) => {
        const nt = t + idx * 0.072;
        const isLast = idx === notes.length - 1;
        const dur = isLast ? 0.48 : 0.14;
        trigVoice(hz, nt, dur, 'triangle', isLast ? 0.19 : 0.14);
        trigVoice(hz * 2, nt, isLast ? 0.32 : 0.1, 'sine', isLast ? 0.08 : 0.055);
      });
      // Sparkling major-third chord tail
      trigVoice(1318.51, t + 0.22, 0.42, 'sine', 0.09);
      return;
    }

    if (kind === 'assist') {
      // Snappy tag-assist chime (bright energetic rising triad + punchy sparkle)
      const triad = [587.33, 880.0, 1174.66];
      triad.forEach((hz, idx) => {
        const nt = t + idx * 0.038;
        const isLast = idx === triad.length - 1;
        trigVoice(hz, nt, isLast ? 0.22 : 0.09, 'triangle', isLast ? 0.18 : 0.13);
        trigVoice(hz * 1.5, nt, 0.07, 'sine', 0.06);
      });
      trigVoice(260, t, 0.09, 'sawtooth', 0.08, 620, 2200);
      return;
    }

    if (kind === 'warp') {
      // Swirling sci-fi portal warp whoosh
      trigVoice(220, t, 0.48, 'sine', 0.16, 980);
      trigVoice(330, t + 0.03, 0.44, 'triangle', 0.12, 1320);
      trigVoice(660, t + 0.08, 0.36, 'sine', 0.09, 240);
      this.trigNoiseBurst(t, 0.42, 1900, 0.14);
      this.trigNoiseBurst(t + 0.12, 0.32, 3200, 0.09);
      return;
    }

    if (kind === 'split_good') {
      // Crisp green PB split ding
      trigVoice(880.0, t, 0.16, 'sine', 0.16);
      trigVoice(1760.0, t, 0.12, 'triangle', 0.055);
      trigVoice(1318.51, t + 0.065, 0.28, 'sine', 0.18);
      trigVoice(2637.02, t + 0.065, 0.18, 'triangle', 0.06);
      return;
    }

    if (kind === 'charge_ready') {
      // Bright crystalline charge-full chime
      const notes = [587.33, 880.0, 1174.66, 1760.0];
      notes.forEach((hz, idx) => {
        const nt = t + idx * 0.036;
        const isLast = idx === notes.length - 1;
        trigVoice(hz, nt, isLast ? 0.34 : 0.11, 'triangle', isLast ? 0.16 : 0.11);
        trigVoice(hz * 2, nt, isLast ? 0.24 : 0.07, 'sine', isLast ? 0.07 : 0.045);
      });
      return;
    }

    if (kind === 'charged_shot') {
      // Powerful overcharged hero energy discharge
      trigVoice(820, t, 0.24, 'sawtooth', 0.18, 130, 3200);
      trigVoice(440, t, 0.28, 'triangle', 0.16, 85);
      trigVoice(190, t, 0.32, 'sine', 0.28, 42);
      trigVoice(1240, t + 0.02, 0.16, 'square', 0.07, 420, 2600);
      this.trigNoiseBurst(t, 0.26, 2100, 0.2);
      return;
    }

    if (kind === 'shield_clang') {
      // Metallic deflection clang (inharmonic steel partials + crisp impact)
      const partials = [
        [620, 0.15, 0.22],
        [968, 0.12, 0.19],
        [1485, 0.09, 0.16],
        [2190, 0.06, 0.12]
      ];
      partials.forEach(([hz, vol, dur]) => {
        trigVoice(hz, t, dur, 'triangle', vol, hz * 0.96);
      });
      this.trigNoiseBurst(t, 0.06, 3600, 0.18);
      return;
    }

    if (kind === 'switch_click') {
      // Crisp mechanical relay switch toggle + confirmation blip
      this.trigNoiseBurst(t, 0.03, 2800, 0.16);
      trigVoice(320, t, 0.045, 'square', 0.11, 180, 1800);
      trigVoice(783.99, t + 0.045, 0.1, 'triangle', 0.15);
      trigVoice(1174.66, t + 0.095, 0.16, 'sine', 0.14);
      return;
    }

    if (kind === 'victory_fanfare') {
      // Triumphant 5-note celebration fanfare with rich harmony
      const notes = [523.25, 659.25, 783.99, 987.77, 1046.5];
      const offsets = [0, 0.085, 0.17, 0.255, 0.36];
      notes.forEach((hz, idx) => {
        const nt = t + offsets[idx];
        const isLast = idx === notes.length - 1;
        const dur = isLast ? 0.62 : 0.14;
        trigVoice(hz, nt, dur, 'triangle', isLast ? 0.2 : 0.14);
        trigVoice(hz * 0.5, nt, dur, 'sawtooth', isLast ? 0.11 : 0.07, null, 2200);
        trigVoice(hz * 2, nt, isLast ? 0.42 : 0.09, 'sine', isLast ? 0.08 : 0.045);
      });
      // Sparkling major chord tail on the final note
      trigVoice(659.25, t + 0.36, 0.56, 'triangle', 0.1);
      trigVoice(783.99, t + 0.36, 0.56, 'triangle', 0.1);
      trigVoice(1318.51, t + 0.38, 0.48, 'sine', 0.07);
      return;
    }

    if (kind === 'camera_snap') {
      // Mechanical dual-curtain shutter click + subtle mirror thump
      this.trigNoiseBurst(t, 0.028, 4200, 0.22);
      trigVoice(210, t, 0.032, 'sine', 0.16, 75);
      this.trigNoiseBurst(t + 0.045, 0.032, 3100, 0.17);
      trigVoice(160, t + 0.045, 0.038, 'triangle', 0.1, 65);
      trigVoice(2400, t + 0.07, 0.09, 'sine', 0.035, 3600);
      return;
    }

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.connect(g);
    g.connect(dest);

    if (kind === 'jump') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(240, t);
      osc.frequency.exponentialRampToValueAtTime(560, t + 0.14);
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      osc.start(t);
      osc.stop(t + 0.16);
    } else if (kind === 'attack') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(520, t);
      osc.frequency.exponentialRampToValueAtTime(140, t + 0.12);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      osc.start(t);
      osc.stop(t + 0.14);
    } else if (kind === 'ufo') {
      // Classic pop-culture sci-fi UFO warble
      osc.type = 'sine';
      osc.frequency.setValueAtTime(680, t);
      osc.frequency.linearRampToValueAtTime(920, t + 0.09);
      osc.frequency.linearRampToValueAtTime(540, t + 0.22);
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.start(t);
      osc.stop(t + 0.25);
    } else if (kind === 'heal') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, t);
      osc.frequency.setValueAtTime(659.25, t + 0.07);
      osc.frequency.setValueAtTime(783.99, t + 0.14);
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.start(t);
      osc.stop(t + 0.3);
    } else if (kind === 'hit') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(160, t);
      osc.frequency.exponentialRampToValueAtTime(55, t + 0.18);
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
      osc.start(t);
      osc.stop(t + 0.2);
    } else if (kind === 'page') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(340, t);
      osc.frequency.exponentialRampToValueAtTime(680, t + 0.09);
      g.gain.setValueAtTime(0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      osc.start(t);
      osc.stop(t + 0.11);
    } else if (kind === 'swap') {
      // Snappy comic Tag-Team swap chime (ascending harmonic flourish)
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, t);
      osc.frequency.setValueAtTime(659.25, t + 0.045);
      osc.frequency.setValueAtTime(783.99, t + 0.09);
      osc.frequency.exponentialRampToValueAtTime(1046.5, t + 0.17);
      g.gain.setValueAtTime(0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.start(t);
      osc.stop(t + 0.23);
    } else if (kind === 'type') {
      // Crisp comic typewriter key click
      osc.type = 'square';
      osc.frequency.setValueAtTime(760 + Math.random() * 240, t);
      osc.frequency.exponentialRampToValueAtTime(220, t + 0.025);
      g.gain.setValueAtTime(0.045, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.028);
      osc.start(t);
      osc.stop(t + 0.03);
    } else if (kind === 'bzzzt') {
      // Electric alien survey beam buzz
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(140, t);
      osc.frequency.linearRampToValueAtTime(320, t + 0.08);
      osc.frequency.linearRampToValueAtTime(95, t + 0.22);
      osc.frequency.linearRampToValueAtTime(260, t + 0.34);
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      osc.start(t);
      osc.stop(t + 0.39);
    } else if (kind === 'kraaak') {
      // Tectonic rock-splitting crack + rumble
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.36);
      g.gain.setValueAtTime(0.24, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      osc.start(t);
      osc.stop(t + 0.4);
      this.trigNoiseBurst(t, 0.28, 1200, 0.22);
    } else if (kind === 'whirrr') {
      // Servo / searchlight mechanical spin-up
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(180, t);
      osc.frequency.exponentialRampToValueAtTime(740, t + 0.26);
      osc.frequency.exponentialRampToValueAtTime(420, t + 0.42);
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.44);
      osc.start(t);
      osc.stop(t + 0.45);
    } else if (kind === 'krakoom' || kind === 'boom') {
      // Massive core / mothership explosion
      osc.type = 'sine';
      osc.frequency.setValueAtTime(150, t);
      osc.frequency.exponentialRampToValueAtTime(28, t + 0.48);
      g.gain.setValueAtTime(0.32, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.52);
      osc.start(t);
      osc.stop(t + 0.54);
      this.trigNoiseBurst(t, 0.45, 700, 0.26);
    } else if (kind === 'whoosh') {
      // Dawn / wind / portal sweep
      osc.type = 'sine';
      osc.frequency.setValueAtTime(220, t);
      osc.frequency.exponentialRampToValueAtTime(660, t + 0.3);
      g.gain.setValueAtTime(0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      osc.start(t);
      osc.stop(t + 0.38);
      this.trigNoiseBurst(t, 0.32, 2200, 0.12);
    } else if (kind === 'radio') {
      // Lightweight 2-tone walkie-talkie chirp for in-game radio banter
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, t);
      osc.frequency.setValueAtTime(1174.66, t + 0.055);
      g.gain.setValueAtTime(0.09, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.start(t);
      osc.stop(t + 0.15);
    } else if (kind === 'victory') {
      // Triumphant major arpeggio fanfare
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, t);
      osc.frequency.setValueAtTime(659.25, t + 0.1);
      osc.frequency.setValueAtTime(783.99, t + 0.2);
      osc.frequency.setValueAtTime(1046.5, t + 0.32);
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.72);
      osc.start(t);
      osc.stop(t + 0.74);
    }
  }

  trigNoiseBurst(t, dur, cutoff, vol) {
    if (!this.ctx || !this.master) return;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.value = cutoff;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(this.sfxGain || this.master);
    src.start(t);
  }

  /* =======================================================================
     COMIC READER AMBIENT SOUNDSCAPES (#10)
     Subtle, atmospheric background audio per issue/bonus theme (~0.12 max).
     Strictly routed through sfxGain so sfxVolume & muted are always obeyed.
     ======================================================================= */
  stopComicSoundscape() {
    const sc = this.soundscape;
    if (!sc) return;
    this.soundscape = null;

    sc.intervals.forEach(id => clearInterval(id));
    sc.timeouts.forEach(id => clearTimeout(id));
    sc.intervals.length = 0;
    sc.timeouts.length = 0;

    const now = this.ctx ? this.ctx.currentTime : 0;
    if (sc.gain && this.ctx) {
      try {
        sc.gain.gain.cancelScheduledValues(now);
        sc.gain.gain.setTargetAtTime(0.0001, now, 0.035);
      } catch (_) {}
    }

    const stopAt = now + 0.12;
    sc.sources.forEach(src => {
      try {
        src.stop(stopAt);
      } catch (_) {
        try {
          src.stop();
        } catch (__) {}
      }
    });

    const cleanupNodes = [...sc.sources, ...sc.nodes, sc.gain].filter(Boolean);
    setTimeout(() => {
      cleanupNodes.forEach(node => {
        try {
          node.disconnect();
        } catch (_) {}
      });
    }, 180);
  }

  startComicSoundscape(theme = 'suburbs') {
    const validThemes = new Set(['suburbs', 'storm', 'cyber', 'rift', 'dawn']);
    const normTheme = validThemes.has(theme) ? theme : 'suburbs';

    if (this.soundscape && this.soundscape.theme === normTheme) {
      return;
    }
    this.stopComicSoundscape();

    this.init();
    if (!this.ctx) return;

    const dest = this.sfxGain || this.master;
    if (!dest) return;

    const now = this.ctx.currentTime;
    const scGain = this.ctx.createGain();
    scGain.gain.setValueAtTime(0.0001, now);
    // Subtle ceiling (~0.12, below 0.14 max so voice blips & music shine)
    scGain.gain.linearRampToValueAtTime(0.12, now + 0.45);
    scGain.connect(dest);

    const state = {
      theme: normTheme,
      gain: scGain,
      sources: [],
      nodes: [],
      intervals: [],
      timeouts: []
    };
    this.soundscape = state;

    const createNoiseLoop = (sec = 2.0) => {
      const len = Math.max(1, Math.floor(this.ctx.sampleRate * sec));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      state.sources.push(src);
      return src;
    };

    const spawnTone = (freq, startT, dur, type, vol, endFreq = null, filterHz = 0) => {
      if (!this.ctx || this.soundscape !== state || this.muted || this.sfxVolume <= 0) return;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, startT);
      if (endFreq !== null) {
        o.frequency.exponentialRampToValueAtTime(Math.max(24, endFreq), startT + dur);
      }
      g.gain.setValueAtTime(0.0001, startT);
      g.gain.linearRampToValueAtTime(vol, startT + Math.min(0.02, dur * 0.25));
      g.gain.exponentialRampToValueAtTime(0.0001, startT + dur);
      if (filterHz > 0) {
        const f = this.ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = filterHz;
        o.connect(f);
        f.connect(g);
      } else {
        o.connect(g);
      }
      g.connect(scGain);
      o.start(startT);
      o.stop(startT + dur + 0.03);
    };

    const schedulePeriodic = (ms, fn) => {
      const id = setInterval(() => {
        if (!this.ctx || this.soundscape !== state || this.muted || this.sfxVolume <= 0) return;
        fn();
      }, ms);
      state.intervals.push(id);
    };

    if (normTheme === 'suburbs') {
      // Twilight cricket chirps + faint eerie UFO hum
      const ufoA = this.ctx.createOscillator();
      const ufoB = this.ctx.createOscillator();
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      const flt = this.ctx.createBiquadFilter();
      const ufoGain = this.ctx.createGain();

      ufoA.type = 'sine';
      ufoB.type = 'triangle';
      ufoA.frequency.value = 114;
      ufoB.frequency.value = 116.4;
      lfo.type = 'sine';
      lfo.frequency.value = 0.28;
      lfoGain.gain.value = 7;

      flt.type = 'lowpass';
      flt.frequency.value = 340;
      ufoGain.gain.value = 0.32;

      lfo.connect(lfoGain);
      lfoGain.connect(ufoA.frequency);
      lfoGain.connect(ufoB.frequency);
      ufoA.connect(flt);
      ufoB.connect(flt);
      flt.connect(ufoGain);
      ufoGain.connect(scGain);

      ufoA.start(now);
      ufoB.start(now);
      lfo.start(now);
      state.sources.push(ufoA, ufoB, lfo);
      state.nodes.push(lfoGain, flt, ufoGain);

      const chirp = () => {
        const t0 = this.ctx.currentTime + 0.02;
        const baseHz = 4150 + Math.random() * 260;
        const pulses = 3 + Math.floor(Math.random() * 2);
        for (let i = 0; i < pulses; i++) {
          spawnTone(baseHz, t0 + i * 0.048, 0.03, 'sine', 0.32, baseHz * 1.03);
        }
      };
      const tFirst = setTimeout(() => {
        if (this.soundscape === state && !this.muted && this.sfxVolume > 0) chirp();
      }, 450);
      state.timeouts.push(tFirst);
      schedulePeriodic(1650, () => {
        if (Math.random() < 0.78) chirp();
      });
      return;
    }

    if (normTheme === 'storm') {
      // Soft filtered wind noise + distant low thunder rumble
      const windSrc = createNoiseLoop(2.4);
      const windFlt = this.ctx.createBiquadFilter();
      windFlt.type = 'bandpass';
      windFlt.frequency.value = 460;
      windFlt.Q.value = 1.9;
      const windLfo = this.ctx.createOscillator();
      const windLfoGain = this.ctx.createGain();
      windLfo.type = 'sine';
      windLfo.frequency.value = 0.16;
      windLfoGain.gain.value = 190;
      const windGain = this.ctx.createGain();
      windGain.gain.value = 0.42;

      windLfo.connect(windLfoGain);
      windLfoGain.connect(windFlt.frequency);
      windSrc.connect(windFlt);
      windFlt.connect(windGain);
      windGain.connect(scGain);

      windSrc.start(now);
      windLfo.start(now);
      state.sources.push(windLfo);
      state.nodes.push(windFlt, windLfoGain, windGain);

      const rumble = () => {
        const t0 = this.ctx.currentTime + 0.04;
        spawnTone(56 + Math.random() * 14, t0, 1.15, 'sine', 0.45, 32);
        const dur = 0.95;
        const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        const flt = this.ctx.createBiquadFilter();
        flt.type = 'lowpass';
        flt.frequency.value = 150;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, t0);
        g.gain.linearRampToValueAtTime(0.35, t0 + 0.22);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
        src.connect(flt);
        flt.connect(g);
        g.connect(scGain);
        src.start(t0);
      };
      const tFirst = setTimeout(() => {
        if (this.soundscape === state && !this.muted && this.sfxVolume > 0) rumble();
      }, 900);
      state.timeouts.push(tFirst);
      schedulePeriodic(3300, () => {
        if (Math.random() < 0.7) rumble();
      });
      return;
    }

    if (normTheme === 'cyber') {
      // Low server-room hum + occasional soft telemetry bleep
      const humA = this.ctx.createOscillator();
      const humB = this.ctx.createOscillator();
      const humFlt = this.ctx.createBiquadFilter();
      const humGain = this.ctx.createGain();
      humA.type = 'sine';
      humB.type = 'triangle';
      humA.frequency.value = 60;
      humB.frequency.value = 120.5;
      humFlt.type = 'lowpass';
      humFlt.frequency.value = 230;
      humGain.gain.value = 0.42;

      humA.connect(humFlt);
      humB.connect(humFlt);
      humFlt.connect(humGain);
      humGain.connect(scGain);
      humA.start(now);
      humB.start(now);
      state.sources.push(humA, humB);
      state.nodes.push(humFlt, humGain);

      // Subtle server-rack airflow
      const fanSrc = createNoiseLoop(2.0);
      const fanFlt = this.ctx.createBiquadFilter();
      fanFlt.type = 'bandpass';
      fanFlt.frequency.value = 980;
      fanFlt.Q.value = 2.5;
      const fanGain = this.ctx.createGain();
      fanGain.gain.value = 0.12;
      fanSrc.connect(fanFlt);
      fanFlt.connect(fanGain);
      fanGain.connect(scGain);
      fanSrc.start(now);
      state.nodes.push(fanFlt, fanGain);

      const telemetry = [880, 1046.5, 1318.5, 1567.98, 1760];
      const bleep = () => {
        const t0 = this.ctx.currentTime + 0.02;
        const count = 2 + Math.floor(Math.random() * 2);
        for (let i = 0; i < count; i++) {
          const hz = telemetry[Math.floor(Math.random() * telemetry.length)];
          spawnTone(hz, t0 + i * 0.085, 0.055, 'sine', 0.24);
        }
      };
      const tFirst = setTimeout(() => {
        if (this.soundscape === state && !this.muted && this.sfxVolume > 0) bleep();
      }, 600);
      state.timeouts.push(tFirst);
      schedulePeriodic(1950, () => {
        if (Math.random() < 0.72) bleep();
      });
      return;
    }

    if (normTheme === 'rift') {
      // Eerie cosmic wind sweep + minor harmonic shimmer
      const windSrc = createNoiseLoop(2.6);
      const windFlt = this.ctx.createBiquadFilter();
      windFlt.type = 'bandpass';
      windFlt.frequency.value = 560;
      windFlt.Q.value = 3.2;
      const windLfo = this.ctx.createOscillator();
      const windLfoGain = this.ctx.createGain();
      windLfo.type = 'sine';
      windLfo.frequency.value = 0.11;
      windLfoGain.gain.value = 280;
      const windGain = this.ctx.createGain();
      windGain.gain.value = 0.28;

      windLfo.connect(windLfoGain);
      windLfoGain.connect(windFlt.frequency);
      windSrc.connect(windFlt);
      windFlt.connect(windGain);
      windGain.connect(scGain);
      windSrc.start(now);
      windLfo.start(now);
      state.sources.push(windLfo);
      state.nodes.push(windFlt, windLfoGain, windGain);

      // Minor cosmic drone (C3 - Eb3 - G3)
      const droneFlt = this.ctx.createBiquadFilter();
      droneFlt.type = 'lowpass';
      droneFlt.frequency.value = 620;
      const droneGain = this.ctx.createGain();
      droneGain.gain.value = 0.2;
      droneFlt.connect(droneGain);
      droneGain.connect(scGain);
      state.nodes.push(droneFlt, droneGain);

      [130.81, 155.56, 196.0].forEach((hz, idx) => {
        const osc = this.ctx.createOscillator();
        osc.type = idx === 1 ? 'triangle' : 'sine';
        osc.frequency.value = hz;
        osc.connect(droneFlt);
        osc.start(now);
        state.sources.push(osc);
      });

      const shimmerNotes = [622.25, 783.99, 932.33, 1174.66];
      const shimmer = () => {
        const t0 = this.ctx.currentTime + 0.02;
        const hz = shimmerNotes[Math.floor(Math.random() * shimmerNotes.length)];
        spawnTone(hz, t0, 1.05, 'sine', 0.22, hz * 1.015);
      };
      const tFirst = setTimeout(() => {
        if (this.soundscape === state && !this.muted && this.sfxVolume > 0) shimmer();
      }, 500);
      state.timeouts.push(tFirst);
      schedulePeriodic(2300, () => {
        if (Math.random() < 0.8) shimmer();
      });
      return;
    }

    // 'dawn': warm peaceful sunrise chord pad + gentle morning bird chirps
    const padFlt = this.ctx.createBiquadFilter();
    padFlt.type = 'lowpass';
    padFlt.frequency.value = 880;
    const padGain = this.ctx.createGain();
    padGain.gain.value = 0.26;
    padFlt.connect(padGain);
    padGain.connect(scGain);
    state.nodes.push(padFlt, padGain);

    // Warm Cmaj9 sunrise pad (C3, G3, E4, B4, D5)
    [130.81, 196.0, 329.63, 493.88, 587.33].forEach((hz, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = idx < 2 ? 'sine' : 'triangle';
      osc.frequency.value = hz;
      osc.connect(padFlt);
      osc.start(now);
      state.sources.push(osc);
    });

    const birdChirp = () => {
      const t0 = this.ctx.currentTime + 0.02;
      const base = 1850 + Math.random() * 480;
      spawnTone(base, t0, 0.085, 'sine', 0.24, base * 1.38);
      spawnTone(base * 1.28, t0 + 0.11, 0.095, 'sine', 0.22, base * 0.96);
      if (Math.random() < 0.55) {
        spawnTone(base * 1.12, t0 + 0.23, 0.08, 'sine', 0.18, base * 1.45);
      }
    };
    const tFirst = setTimeout(() => {
      if (this.soundscape === state && !this.muted && this.sfxVolume > 0) birdChirp();
    }, 550);
    state.timeouts.push(tFirst);
    schedulePeriodic(2100, () => {
      if (Math.random() < 0.78) birdChirp();
    });
  }
}

export const audio = new MidiAudioEngine();
