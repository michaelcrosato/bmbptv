// The audio engine: creates the Web Audio context on the first user gesture, then routes the simulation's events to
// the synth (effects and the crowd), the voice player and the music. Before sound is switched on everything is a
// no-op, and a device without Web Audio simply stays silent.
import type {SimEvent} from '../sim/sim-api.ts';
import type {AssetUrl, AudioVolumes, GameAudio, UiSound} from './audio-api.ts';
import {Mixer} from './mixer.ts';
import {MusicPlayer} from './music-player.ts';
import {makeNoise, Synth} from './synth.ts';
import {MUSIC_FILE, VOICE_FILES} from './voice-files.data.ts';
import {VoicePlayer} from './voice-player.ts';

const DEFAULT_VOLUMES: AudioVolumes = {muted: false, volume: 0.65, musicVolume: 0.55, announcerVolume: 0.85};

interface Engine { ctx: AudioContext; mixer: Mixer; synth: Synth; voice: VoicePlayer }

type ContextClass = typeof AudioContext;

function contextClass(): ContextClass | undefined {
  const g = globalThis as unknown as {AudioContext?: ContextClass; webkitAudioContext?: ContextClass};
  return g.AudioContext ?? g.webkitAudioContext;
}

class AudioEngine implements GameAudio {
  private engine: Engine | null = null;
  private vol: AudioVolumes = DEFAULT_VOLUMES;
  private held = false;
  private readonly fileUrl: AssetUrl;
  private readonly track: MusicPlayer | null;

  constructor(fileUrl: AssetUrl) {
    this.fileUrl = fileUrl;
    this.track = typeof Audio === 'function' ? new MusicPlayer(fileUrl(MUSIC_FILE)) : null;
  }

  unlock(): void {
    if (!this.engine) this.engine = this.boot();
    const e = this.engine;
    if (!e) return;
    if (e.ctx.state === 'suspended') void e.ctx.resume().catch(() => undefined);
    this.track?.connect(e.ctx, e.mixer.music);
  }

  private boot(): Engine | null {
    const Ctx = contextClass();
    if (!Ctx) { console.warn('Audio is not available.'); return null; }
    try {
      const ctx = new Ctx(), mixer = new Mixer(ctx, this.vol), synth = new Synth(ctx, mixer.fx, makeNoise(ctx));
      const voice = new VoicePlayer(ctx, mixer.voice, this.fileUrl, on => mixer.setSpeaking(on));
      voice.hold(this.held);
      void voice.load(VOICE_FILES);
      return {ctx, mixer, synth, voice};
    } catch (error) {
      console.warn('Audio is not available.', error);
      return null;
    }
  }

  setVolumes(v: AudioVolumes): void {
    this.vol = {muted: v.muted, volume: clamp01(v.volume), musicVolume: clamp01(v.musicVolume),
      announcerVolume: clamp01(v.announcerVolume)};
    this.engine?.mixer.setVolumes(this.vol);
  }

  onEvents(events: readonly SimEvent[], localPid: number): void {
    const e = this.engine;
    if (!e) return;
    const quiet = this.vol.muted;
    for (const ev of events) {
      if (ev.k === 'sound') { if (!quiet && (ev.pid === undefined || ev.pid === localPid)) e.synth.play(ev.id, ev.by); }
      else if (ev.k === 'crowd') { if (!quiet) e.synth.crowd(); }
      else if (ev.k === 'voice') e.voice.play(ev);
      else if (ev.k === 'voiceStop') e.voice.stop();
    }
  }

  hold(held: boolean): void {
    if (held === this.held) return;
    this.held = held;
    this.engine?.voice.hold(held);
  }

  music(playing: boolean): void { this.track?.setPlaying(playing); }
  restartMusic(): void { this.track?.restart(); }
  musicTime(): number { return this.track?.time() ?? 0; }
  seekMusic(seconds: number): void { this.track?.seek(seconds); }
  followMusic(hostSeconds: number): void { this.track?.follow(hostSeconds); }
  stopVoice(): void { this.engine?.voice.stop(); }

  stopAll(): void {
    this.engine?.voice.stop();
    this.track?.stop();
  }

  ui(sound: UiSound): void {
    if (!this.vol.muted) this.engine?.synth.play(`menu.${sound}`);
  }

  voicesReady(): boolean { return this.engine?.voice.ready(VOICE_FILES) ?? false; }
}

const clamp01 = (n: number): number => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0);

export function createAudio(fileUrl: AssetUrl): GameAudio { return new AudioEngine(fileUrl); }
