import { SAGAS } from './levels.js';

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
    this.sfxGain.gain.value = this.sfxVolume;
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
      this.sfxGain.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.03);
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
    return this.muted;
  }

  startMusic(sagaId = 1) {
    this.init();
    this.sagaId = sagaId;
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
      const bpm = saga.musicTempo * (this.overdrive ? 1.15 : 1.0);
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

  sfx(kind) {
    if (this.muted || this.sfxVolume <= 0) return;
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.connect(g);
    g.connect(this.sfxGain || this.master);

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
}

export const audio = new MidiAudioEngine();
