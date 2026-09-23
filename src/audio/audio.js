import { $ } from '../core/dom.js';
import { audioRandom, audioRnd } from '../core/random.js';
import { settings } from '../core/storage.js';
import { ANNOUNCER_CLIP_INFO, ANNOUNCER_CUES, ANNOUNCER_RECORDINGS, VOICES, VOICE_PRIORITY } from './announcer.js';
import { coopSoundAt } from '../net/dispatch.js';
import { coopEvent } from '../net/link.js';
import { coop } from '../net/state.js';
import { CLEAR_IDLE_SECONDS } from '../sim/circuit.js';
import { exitIdleAllowed, exitIdlePrompt } from '../sim/doors.js';
import { HOST_LINES } from '../sim/host.js';
import { PRIZE_PHASES, world } from '../sim/state.js';
/** @typedef {import('./announcer.js').VoiceJob} VoiceJob */
export class Sound {
  constructor() {
    /** @type {AudioContext | null} */
    this.ctx = null;
    /** @type {Record<string, AudioBuffer>} */
    this.buffers = {};
    this.lastVoice = -10;
    /** @type {AudioBufferSourceNode | null} */
    this.voice = null;
    this.lastShot = 0;
    this.lastHit = 0;
    /** @type {VoiceJob | null} */
    this.voiceJob = null;
    /** @type {GainNode | null} */
    this.voiceGain = null;
    /** @type {VoiceJob[]} */
    this.voiceQueue = [];
    /** @type {Map<string, AudioBuffer>} */
    this.voiceCache = new Map();
    /** @type {Record<string, number>} */
    this.voiceVariants = {};
    /** @type {Set<string>} */
    this.voiceFailed = new Set();
    /** @type {Promise<void[]> | null} */
    this.voiceReady = null;
    this.voiceSerial = 0;
    this.voiceNextAt = 0;
    this.lastVoiceEnd = -10;
    /** @type {Map<string, number>} */
    this.voiceRecent = new Map();
    /** @type {HTMLAudioElement} */
    this.track = $('gameMusic');
    /** @type {MediaElementAudioSourceNode | null} */
    this.musicSource = null;
    this.musicActive = false;
    /** @type {Promise<void> | null} */
    this.musicPromise = null;
    this.musicBlocked = false;
    this.track.addEventListener('error', () => {
      this.musicBlocked = true;
      console.warn('The music could not be played.', this.track.error?.code);
    });
  }
  init() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        const ac = this.ctx;
        /** @type {GainNode} */
        this.master = ac.createGain();
        this.master.gain.value = settings.muted ? 0 : settings.volume * 0.58;
        const comp = ac.createDynamicsCompressor();
        comp.threshold.value = -15;
        comp.ratio.value = 5;
        this.master.connect(comp);
        comp.connect(ac.destination);
        /** @type {GainNode} */
        this.musicBus = ac.createGain();
        this.musicBus.gain.value = settings.musicVolume;
        this.musicBus.connect(this.master);
        /** @type {GainNode} */
        this.fxBus = ac.createGain();
        this.fxBus.gain.value = 0.55;
        this.fxBus.connect(this.master);
        /** @type {GainNode} */
        this.voiceBus = ac.createGain();
        this.voiceBus.gain.value = 1.1 * settings.announcerVolume;
        this.voiceBus.connect(this.master);
        /** @type {AudioBuffer} */
        this.noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
        const data = this.noise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = audioRandom() * 2 - 1;
        // Decode the supplied clips first. A pending cue waits until all its parts are ready.
        const names = [
          ...Object.keys(ANNOUNCER_RECORDINGS),
          ...Object.keys(VOICES).filter((k) => !ANNOUNCER_RECORDINGS[k]),
        ];
        this.voiceReady = Promise.all(
          names.map((name) => {
            return fetch(VOICES[name])
              .then((r) => r.arrayBuffer())
              .then((bytes) => ac.decodeAudioData(bytes))
              .then((buffer) => {
                this.buffers[name] = this.balanceVoice(buffer);
                this.pumpVoice();
              })
              .catch((error) => {
                this.voiceFailed.add(name);
                console.warn('An announcer clip could not be read:', name, error.name);
                this.pumpVoice();
              });
          }),
        );
      }
      this.initMusic();
      this.musicBlocked = false;
      if (this.ctx.state === 'suspended')
        this.ctx
          .resume()
          .then(() => this.pumpVoice())
          .catch(() => {});
    } catch (error) {
      console.warn('Audio is not available.', error);
    }
  }
  /** @param {AudioBuffer} buffer */
  balanceVoice(buffer) {
    // Match average speech level without clipping. Keep the source pitch and texture.
    let sum = 0,
      peak = 0,
      samples = 0;
    for (let c = 0; c < buffer.numberOfChannels; c++) {
      const data = buffer.getChannelData(c);
      samples += data.length;
      for (let i = 0; i < data.length; i++) {
        sum += data[i] * data[i];
        peak = Math.max(peak, Math.abs(data[i]));
      }
    }
    const rms = Math.sqrt(sum / Math.max(1, samples)),
      gain = Math.min(5, 0.86 / Math.max(0.0001, peak), 0.1 / Math.max(0.0001, rms));
    const edge = Math.max(1, Math.round(buffer.sampleRate * 0.003));
    for (let c = 0; c < buffer.numberOfChannels; c++) {
      const data = buffer.getChannelData(c);
      for (let i = 0; i < data.length; i++) data[i] *= gain * Math.min(1, i / edge, (data.length - 1 - i) / edge);
    }
    return buffer;
  }
  setVolume() {
    if (this.master)
      this.master.gain.setTargetAtTime(
        settings.muted ? 0 : settings.volume * 0.58,
        /** @type {AudioContext} */ (this.ctx).currentTime,
        0.025,
      );
  }
  setMusicVolume() {
    if (!this.ctx) return;
    const speaking = Boolean(this.voice) && settings.announcerVolume > 0;
    if (this.musicBus)
      this.musicBus.gain.setTargetAtTime(
        settings.musicVolume * (speaking ? 0.32 : 1),
        this.ctx.currentTime,
        speaking ? 0.04 : 0.16,
      );
    if (this.fxBus) this.fxBus.gain.setTargetAtTime(0.55 * (speaking ? 0.85 : 1), this.ctx.currentTime, 0.04);
  }
  setAnnouncerVolume() {
    if (this.voiceBus)
      this.voiceBus.gain.setTargetAtTime(
        1.1 * settings.announcerVolume,
        /** @type {AudioContext} */ (this.ctx).currentTime,
        0.025,
      );
    if (settings.announcerVolume <= 0) this.stopVoiceLocal();
    else this.setMusicVolume();
  }
  initMusic() {
    if (!this.ctx || this.musicSource) return;
    // Send the embedded MP3 through the same master volume and mute controls.
    this.musicSource = this.ctx.createMediaElementSource(this.track);
    this.musicSource.connect(this.musicBus);
  }
  resetMusic() {
    this.music(false);
    this.musicBlocked = false;
    try {
      this.track.currentTime = 0;
    } catch {}
  }
  /**
   * @param {number} f
   * @param {number} [d]
   * @param {OscillatorType} [type]
   * @param {number} [gain]
   * @param {number} [slide]
   * @param {number} [at]
   * @param {AudioNode | null} [bus]
   */
  tone(f, d = 0.1, type = 'square', gain = 0.1, slide = 0, at = 0, bus = null) {
    if (!this.ctx || settings.muted) return;
    const ac = this.ctx,
      t = at || ac.currentTime,
      o = ac.createOscillator(),
      g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(20, f), t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + d);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(g);
    g.connect(bus || this.fxBus);
    o.start(t);
    o.stop(t + d + 0.02);
    o.onended = () => {
      o.disconnect();
      g.disconnect();
    };
  }
  hiss(d = 0.15, gain = 0.15, f = 1800, at = 0) {
    if (!this.ctx || settings.muted) return;
    const ac = this.ctx,
      t = at || ac.currentTime,
      s = ac.createBufferSource(),
      g = ac.createGain(),
      filter = ac.createBiquadFilter();
    s.buffer = this.noise;
    filter.type = 'lowpass';
    filter.frequency.value = f;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + d);
    s.connect(filter);
    filter.connect(g);
    g.connect(this.fxBus);
    s.start(t, audioRandom() * 0.5, d);
    s.onended = () => {
      s.disconnect();
      filter.disconnect();
      g.disconnect();
    };
  }
  // Co-op: the host mirrors every sound to guests as an event (at most one per name every 65 ms).
  /** @param {string} name */
  play(name) {
    if (coop.running && coop.role === 'host') {
      const now = performance.now();
      if (now - (coopSoundAt[name] || 0) > 65) {
        coopSoundAt[name] = now;
        coopEvent('sound', { name });
      }
    }
    return this.playLocal(name);
  }
  /** @param {string} name */
  playLocal(name) {
    if (!this.ctx || settings.muted || world.state?.mode === 'title') return;
    const t = this.ctx.currentTime;
    switch (name) {
      case 'minigun':
        if (t - this.lastShot < 0.047) return;
        this.lastShot = t;
        this.tone(88, 0.07, 'sawtooth', 0.13, 46);
        this.hiss(0.065, 0.16, 3900);
        this.tone(165, 0.045, 'square', 0.05, 100);
        break;
      case 'flame':
        if (t - this.lastShot < 0.08) return;
        this.lastShot = t;
        this.hiss(0.2, 0.18, 1250);
        this.tone(61, 0.15, 'sawtooth', 0.07, 39);
        break;
      case 'board':
        this.tone(98, 0.25, 'sawtooth', 0.12, 220);
        [523, 784, 1047].forEach((f, i) => this.tone(f, 0.13, 'square', 0.1, 0, t + i * 0.08));
        break;
      case 'shot':
        if (t - this.lastShot < 0.047) return;
        this.lastShot = t;
        this.tone(900, 0.055, 'square', 0.07, 160);
        this.hiss(0.035, 0.07, 3600);
        break;
      case 'laser':
        if (t - this.lastShot < 0.07) return;
        this.lastShot = t;
        this.tone(1300, 0.07, 'sawtooth', 0.065, 430);
        break;
      case 'rocket':
        this.tone(110, 0.2, 'sawtooth', 0.13, 35);
        this.hiss(0.14, 0.16, 1400);
        break;
      case 'hit':
        if (t - this.lastHit < 0.055) return;
        this.lastHit = t;
        this.tone(180, 0.04, 'square', 0.07, 55);
        this.hiss(0.04, 0.075, 2400);
        break;
      case 'boom':
        this.hiss(0.36, 0.35, 1500);
        this.tone(95, 0.3, 'sawtooth', 0.2, 28);
        this.tone(52, 0.4, 'sine', 0.2, 22);
        break;
      case 'cash':
        this.tone(1174, 0.07, 'square', 0.08);
        this.tone(1568, 0.14, 'square', 0.07, 0, t + 0.055);
        break;
      case 'power':
        [392, 494, 587, 784].forEach((f, i) => this.tone(f, 0.14, 'square', 0.14, 0, t + i * 0.065));
        break;
      case 'death':
        this.hiss(0.3, 0.25, 2100);
        [330, 260, 165, 82].forEach((f, i) => this.tone(f, 0.17, 'sawtooth', 0.16, 0, t + i * 0.09));
        break;
      case 'count':
        this.tone(660, 0.09, 'square', 0.13);
        break;
      case 'go':
        this.tone(1320, 0.3, 'square', 0.15, 660);
        break;
      case 'clear':
        [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.24, 'square', 0.13, 0, t + i * 0.12));
        this.crowd();
        break;
      case 'warning':
        this.tone(330, 0.22, 'sawtooth', 0.1, 500);
        break;
      case 'shield':
        this.tone(1400, 0.22, 'sine', 0.15, 300);
        break;
      case 'click':
        this.tone(600, 0.05, 'square', 0.08, 900);
        break;
      case 'nuke':
        this.hiss(0.9, 0.44, 2200);
        this.tone(190, 0.7, 'sawtooth', 0.26, 23);
        this.crowd();
        break;
      case 'enemyShot':
        this.tone(420, 0.09, 'square', 0.06, 190);
        break;
    }
  }
  crowd() {
    if (!this.ctx || settings.muted) return;
    this.hiss(1.1, 0.13, 950);
    const t = this.ctx.currentTime;
    for (let i = 0; i < 8; i++)
      this.tone(audioRnd(480, 790), audioRnd(0.3, 0.7), 'triangle', 0.028, audioRnd(900, 1250), t + audioRnd(0, 0.4));
  }
  voiceScope() {
    return world.state.phase === 'intro' ? 'money' : world.circuit?.current || 'money';
  }
  /** @param {VoiceJob | null} job */
  voiceAllowed(job) {
    if (!job || settings.muted || settings.announcerVolume <= 0 || document.hidden) return false;
    // The final death cheer continues onto the game-over screen, once only.
    const finalDeath = job.name === 'death' && job.mode === 'play' && world.state.mode === 'end' && !world.state.win;
    if ((job.mode !== world.state.mode && !finalDeath) || !['play', 'end'].includes(world.state.mode)) return false;
    if (
      job.name === 'idleGo' &&
      job !== this.voiceJob &&
      (!exitIdleAllowed() ||
        !world.state.exitIdle ||
        world.state.exitIdle.elapsed < CLEAR_IDLE_SECONDS ||
        world.state.exitIdle.phase !== world.state.phase)
    )
      return false;
    if (job.mode === 'play' && job.room !== this.voiceScope()) return false;
    if (job.name === 'tenSeconds') {
      if (!PRIZE_PHASES.includes(world.state.phase) || world.state.bonusT <= 0) return false;
      // Only a waiting warning can become late. Let an active warning finish its full clip.
      if (job !== this.voiceJob && (world.state.bonusT < 9.4 || world.state.bonusT > 10.001)) return false;
    }
    return true;
  }
  // Co-op: the host mirrors announcer lines to guests as events.
  /** @param {string} name */
  say(name, force = false) {
    coopEvent('voice', { name, force });
    return this.sayLocal(name, force);
  }
  /** @param {string} name */
  sayLocal(name, force = false) {
    if (
      !this.ctx ||
      settings.muted ||
      settings.announcerVolume <= 0 ||
      document.hidden ||
      !['play', 'end'].includes(world.state.mode)
    )
      return false;
    const definition = ANNOUNCER_CUES[name],
      t = this.ctx.currentTime;
    if (!definition && !VOICES[name]) return false;
    const priority = Math.max(definition?.priority || VOICE_PRIORITY[name] || 1, force ? 2 : 1);
    // Do not build a backlog of reactions to old prizes or kills.
    if (
      priority === 1 &&
      (this.voice || this.voiceQueue.length || t - this.lastVoiceEnd < 1.25 || t - this.lastVoice < 3.8)
    )
      return false;
    const repeatable = definition?.repeatable === true;
    // A second bomb or pickup is a new event, not a duplicate line.
    if (!repeatable && (this.voiceJob?.name === name || this.voiceQueue.some((q) => q.name === name))) return false;
    const variant = this.voiceVariants[name] || 0;
    const clips = definition ? definition.variants[variant % definition.variants.length] : [name];
    const signature = clips.join('|');
    if (priority === 1 && t - (this.voiceRecent.get(signature) ?? -100) < 10) return false;
    const job = {
      name,
      clips: clips.slice(),
      signature,
      priority,
      repeatable,
      mode: world.state.mode,
      room: this.voiceScope(),
      requested: t,
      expires: repeatable
        ? Infinity
        : t + (name === 'tenSeconds' ? 0.45 : name === 'idleGo' ? 1.5 : priority >= 3 ? 5 : priority === 2 ? 2.6 : 1.4),
      rate: definition || ANNOUNCER_CLIP_INFO[name] ? 1 : 0.94,
      text: definition ? clips.map((k) => ANNOUNCER_CLIP_INFO[k].text).join(' ') : HOST_LINES[name] || '',
    };
    if (!this.voiceAllowed(job)) return false;
    this.voiceVariants[name] = variant + 1;
    if (priority >= 4 && name !== 'powerup') {
      // Keep one call per bomb, life lost, and power-up. Never play two at once.
      this.voiceQueue = this.voiceQueue.filter((q) => q.repeatable || q.priority >= priority);
      if (
        this.voice &&
        priority > /** @type {VoiceJob} */ (this.voiceJob).priority &&
        !(/** @type {VoiceJob} */ (this.voiceJob).repeatable)
      )
        this.cancelActiveVoice(true);
    }
    if (!repeatable && this.voiceQueue.length >= 3) {
      const optional = this.voiceQueue.filter((q) => !q.repeatable);
      if (!optional.length) return false;
      const lowest = optional.reduce((a, b) => (a.priority < b.priority ? a : b));
      if (lowest.priority >= priority) return false;
      this.voiceQueue.splice(this.voiceQueue.indexOf(lowest), 1);
    }
    this.voiceQueue.push(job);
    this.voiceQueue.sort((a, b) => b.priority - a.priority || a.requested - b.requested);
    this.pumpVoice();
    return true;
  }
  /** @param {VoiceJob} job */
  cueBuffer(job) {
    if (job.clips.some((name) => !this.buffers[name])) return null;
    if (job.clips.length === 1) return this.buffers[job.clips[0]];
    if (this.voiceCache.has(job.signature)) return this.voiceCache.get(job.signature);
    const parts = job.clips.map((name) => this.buffers[name]),
      rate = /** @type {AudioContext} */ (this.ctx).sampleRate;
    // Brief, fixed pauses keep each recorded word intact and the joined line natural.
    const gap = Math.round(rate * 0.14),
      length = parts.reduce((n, b) => n + b.length, 0) + gap * (parts.length - 1);
    const joined = /** @type {AudioContext} */ (this.ctx).createBuffer(1, length, rate),
      out = joined.getChannelData(0);
    let offset = 0;
    for (const part of parts) {
      out.set(part.getChannelData(0), offset);
      offset += part.length + gap;
    }
    this.voiceCache.set(job.signature, joined);
    return joined;
  }
  pumpVoice() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.voiceQueue = this.voiceQueue.filter(
      (q) => q.expires >= t && this.voiceAllowed(q) && !q.clips.some((k) => this.voiceFailed.has(k)),
    );
    if (this.voice && !this.voiceAllowed(this.voiceJob)) this.cancelActiveVoice(true);
    if (this.voice || !this.voiceQueue.length || this.ctx.state !== 'running' || t < this.voiceNextAt) return;
    const job = this.voiceQueue[0],
      buffer = this.cueBuffer(job);
    if (!buffer) return;
    this.voiceQueue.shift();
    const source = this.ctx.createBufferSource(),
      gain = this.ctx.createGain();
    source.buffer = buffer;
    source.playbackRate.value = job.rate;
    source.connect(gain);
    gain.connect(this.voiceBus);
    this.voice = source;
    this.voiceGain = gain;
    this.voiceJob = job;
    this.lastVoice = t;
    this.voiceRecent.set(job.signature, t);
    const serial = ++this.voiceSerial;
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
      if (serial !== this.voiceSerial || this.voice !== source) return;
      this.voice = null;
      this.voiceGain = null;
      this.voiceJob = null;
      this.lastVoiceEnd = /** @type {AudioContext} */ (this.ctx).currentTime;
      this.voiceNextAt = /** @type {AudioContext} */ (this.ctx).currentTime + 0.1;
      this.setMusicVolume();
    };
    source.start();
    this.setMusicVolume();
    if (job.text) {
      world.state.quip = job.text;
      world.state.quipT = buffer.duration / job.rate + 0.5;
      world.state.caption = job.name === 'idleGo' ? exitIdlePrompt() : job.text;
      world.state.captionT = buffer.duration / job.rate + (job.name === 'idleGo' ? 3 : 1);
      $('a11yStatus').textContent = world.state.caption;
    }
  }
  cancelActiveVoice(fade = false) {
    const source = this.voice,
      gain = this.voiceGain;
    if (!source) return;
    this.voice = null;
    this.voiceGain = null;
    this.voiceJob = null;
    ++this.voiceSerial;
    const t = /** @type {AudioContext} */ (this.ctx).currentTime;
    try {
      if (fade && gain) {
        gain.gain.cancelScheduledValues(t);
        gain.gain.setValueAtTime(gain.gain.value, t);
        gain.gain.linearRampToValueAtTime(0, t + 0.008);
        source.stop(t + 0.009);
        this.voiceNextAt = t + 0.012;
      } else source.stop();
    } catch {}
    this.lastVoiceEnd = t;
    this.setMusicVolume();
  }
  finishDeathVoice() {
    this.voiceQueue = this.voiceQueue.filter((q) => q.name === 'death');
    if (this.voice && this.voiceJob?.name !== 'death') this.cancelActiveVoice(true);
    this.pumpVoice();
  }
  // Co-op: the host mirrors voice stops to guests as events.
  stopVoice() {
    coopEvent('stopVoice', {});
    return this.stopVoiceLocal();
  }
  stopVoiceLocal() {
    this.voiceQueue = [];
    this.cancelActiveVoice();
    this.voiceNextAt = 0;
    this.setMusicVolume();
  }
  resetVoice() {
    this.stopVoice();
    this.voiceVariants = {};
    this.voiceRecent.clear();
    this.lastVoice = -10;
    this.lastVoiceEnd = -10;
  }
  // Preserve the track position during a pause or a continue. New runs start at zero.
  /** @param {boolean} active */
  music(active) {
    this.musicActive = Boolean(active) && !document.hidden;
    const track = this.track;
    if (!this.musicActive) {
      if (!track.paused) track.pause();
      return;
    }
    if (!this.ctx || !this.musicSource || this.musicBlocked || this.musicPromise || !track.paused) return;
    try {
      const pending = track.play();
      if (pending && typeof pending.then === 'function') {
        this.musicPromise = pending;
        pending
          .then(() => {
            if (!this.musicActive) track.pause();
          })
          .catch((error) => {
            // A pause can cancel a pending play request. Retry other failures only on user input.
            if (error.name !== 'AbortError') {
              this.musicBlocked = true;
              console.warn('Music playback was blocked.', error.name);
            }
          })
          .finally(() => {
            if (this.musicPromise === pending) this.musicPromise = null;
          });
      }
    } catch (error) {
      this.musicBlocked = true;
      console.warn('Music playback was blocked.', /** @type {Error} */ (error).name);
    }
  }
}
export const audio = new Sound();
