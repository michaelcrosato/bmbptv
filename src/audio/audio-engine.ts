// The audio engine: creates the Web Audio context on the first user gesture, then routes the simulation's events to
// the synth (effects and the crowd), the voice player and the music (its stings). Before sound is switched on
// everything is a no-op (the music remembers its scene and whether it is on air), and a device without Web Audio
// simply stays silent.
import type {SimEvent} from '../sim/sim-api.ts';
import type {AssetUrl, AudioVolumes, GameAudio, MusicScene, MusicSting, UiSound} from './audio-api.ts';
import {Mixer} from './mixer.ts';
import {MusicDirector} from './music/music-director.ts';
import {STING_FOR_RUN, STING_FOR_SOUND} from './music/music-mix.data.ts';
import {makeNoise, Synth} from './synth.ts';
import {VOICE_FILES} from './voice-files.data.ts';
import {VoicePlayer} from './voice-player.ts';

const DEFAULT_VOLUMES: AudioVolumes = {muted: false, volume: 0.65, musicVolume: 0.55, announcerVolume: 0.85};

interface Engine { ctx: AudioContext; mixer: Mixer; synth: Synth; voice: VoicePlayer; music: MusicDirector }

type ContextClass = typeof AudioContext;

function contextClass(): ContextClass | undefined {
  const g = globalThis as unknown as {AudioContext?: ContextClass; webkitAudioContext?: ContextClass};
  return g.AudioContext ?? g.webkitAudioContext;
}

// The sting an event plays, if any (names come from events, a co-op host's too: own keys only).
export function stingFor(ev: SimEvent): MusicSting | null {
  if (ev.k === 'sound') return Object.hasOwn(STING_FOR_SOUND, ev.id) ? (STING_FOR_SOUND[ev.id] ?? null) : null;
  if (ev.k === 'run') return Object.hasOwn(STING_FOR_RUN, ev.what) ? (STING_FOR_RUN[ev.what] ?? null) : null;
  return null;
}

class AudioEngine implements GameAudio {
  private engine: Engine | null = null;
  private vol: AudioVolumes = DEFAULT_VOLUMES;
  private held = false;
  private onAir = false;
  private lastScene: MusicScene | null = null;  // remembered until sound is switched on
  private readonly fileUrl: AssetUrl;

  constructor(fileUrl: AssetUrl) {
    this.fileUrl = fileUrl;
  }

  unlock(): void {
    if (!this.engine) this.engine = this.boot();
    const e = this.engine;
    if (!e) return;
    if (e.ctx.state === 'suspended') void e.ctx.resume().catch(() => undefined);
  }

  private boot(): Engine | null {
    const Ctx = contextClass();
    if (!Ctx) { console.warn('Audio is not available.'); return null; }
    try {
      const ctx = new Ctx(), mixer = new Mixer(ctx, this.vol), noise = makeNoise(ctx);
      const synth = new Synth(ctx, mixer.fx, noise), music = new MusicDirector(ctx, mixer.music, noise);
      const voice = new VoicePlayer(ctx, mixer.voice, this.fileUrl, on => mixer.setSpeaking(on));
      voice.hold(this.held);
      void voice.load(VOICE_FILES);
      music.setQuiet(this.musicQuiet());
      if (this.lastScene) music.setScene(this.lastScene);
      music.setOnAir(this.onAir);
      return {ctx, mixer, synth, voice, music};
    } catch (error) {
      console.warn('Audio is not available.', error);
      return null;
    }
  }

  setVolumes(v: AudioVolumes): void {
    this.vol = {muted: v.muted, volume: clamp01(v.volume), musicVolume: clamp01(v.musicVolume),
      announcerVolume: clamp01(v.announcerVolume)};
    this.engine?.mixer.setVolumes(this.vol);
    this.engine?.music.setQuiet(this.musicQuiet());
  }

  private musicQuiet(): boolean { return this.vol.muted || this.vol.volume <= 0 || this.vol.musicVolume <= 0; }

  onEvents(events: readonly SimEvent[], localPid: number): void {
    const e = this.engine;
    if (!e) return;
    const quiet = this.vol.muted;
    for (const ev of events) {
      if (ev.k === 'sound') { if (!quiet && (ev.pid === undefined || ev.pid === localPid)) e.synth.play(ev.id, ev.by); }
      else if (ev.k === 'crowd') { if (!quiet) e.synth.crowd(); }
      else if (ev.k === 'voice') e.voice.play(ev);
      else if (ev.k === 'voiceStop') e.voice.stop();
      const sting = stingFor(ev);
      if (sting && (ev.k !== 'sound' || ev.pid === undefined || ev.pid === localPid)) e.music.sting(sting);
    }
  }

  hold(held: boolean): void {
    if (held === this.held) return;
    this.held = held;
    this.engine?.voice.hold(held);
  }

  music(playing: boolean): void {
    this.onAir = playing;
    this.engine?.music.setOnAir(playing);
  }

  scene(scene: MusicScene): void {
    this.lastScene = scene;
    this.engine?.music.setScene(scene);
  }

  sting(name: MusicSting): void { this.engine?.music.sting(name); }
  restartMusic(): void { this.engine?.music.seek(0); }
  musicTime(): number { return this.engine?.music.time() ?? 0; }
  seekMusic(seconds: number): void { this.engine?.music.seek(seconds); }
  followMusic(hostSeconds: number): void { this.engine?.music.follow(hostSeconds); }
  stopVoice(): void { this.engine?.voice.stop(); }

  stopAll(): void {
    this.engine?.voice.stop();
    this.engine?.music.stop();
    this.onAir = false;
  }

  ui(sound: UiSound): void {
    if (!this.vol.muted) this.engine?.synth.play(`menu.${sound}`);
  }

  voicesReady(): boolean { return this.engine?.voice.ready(VOICE_FILES) ?? false; }
}

const clamp01 = (n: number): number => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0);

export function createAudio(fileUrl: AssetUrl): GameAudio { return new AudioEngine(fileUrl); }
