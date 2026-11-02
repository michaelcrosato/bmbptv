// Plays the voice lines the simulation schedules, exactly when told: it never refuses or re-orders (the schedule
// already decided). Recordings are fetched and decoded when sound is switched on, evened out in loudness, and a cue's
// clips are joined into one line. Pausing the game holds the line and resumes it from the same point, so what is
// heard stays in step with the show.
import type {SimEvent} from '../sim/sim-api.ts';
import type {AssetUrl} from './audio-api.ts';
import {MIX} from './sound-recipes.data.ts';
import {evenVoice, joinClips} from './voice-buffers.ts';
import {VOICE_FILES} from './voice-files.data.ts';

type VoiceEvent = Extract<SimEvent, {k: 'voice'}>;
interface Line { buffer: AudioBuffer; rate: number; offset: number }
interface Playing extends Line { src: AudioBufferSourceNode; gain: GainNode; startedAt: number }

// Clip ids come in events, a co-op host's too: only this build's recordings are ever fetched, and only a few joined
// cues are kept (the show has a handful; a host could ask for endless orders and gaps, each seconds of audio).
const isVoiceFile = (id: string): boolean => VOICE_FILES.includes(id);
const JOINED_CAP = 16;

export class VoicePlayer {
  // Keyed by clip ids from events (a co-op host's too): no prototype, so "constructor" finds nothing.
  private readonly buffers: Record<string, AudioBuffer> = Object.create(null) as Record<string, AudioBuffer>;
  private readonly settled: Record<string, true> = Object.create(null) as Record<string, true>; // decoded or failed
  private readonly loading: Record<string, Promise<void>> = Object.create(null) as Record<string, Promise<void>>;
  private readonly joined = new Map<string, AudioBuffer>();
  private playing: Playing | null = null;
  private held: Line | null = null;
  private paused = false;
  private pending: {event: VoiceEvent; at: number} | null = null;
  private readonly ctx: BaseAudioContext;
  private readonly out: AudioNode;
  private readonly fileUrl: AssetUrl;
  private readonly onSpeaking: (on: boolean) => void;

  constructor(ctx: BaseAudioContext, out: AudioNode, fileUrl: AssetUrl, onSpeaking: (on: boolean) => void) {
    this.ctx = ctx;
    this.out = out;
    this.fileUrl = fileUrl;
    this.onSpeaking = onSpeaking;
  }

  // Fetch and decode recordings (each once, even when asked again while loading). A file that fails stays silent;
  // everything else still plays.
  load(ids: readonly string[]): Promise<void> {
    return Promise.all(ids.map(id => (this.loading[id] ??= this.loadOne(id)))).then(() => undefined);
  }

  // Nothing left to wait for: every recording decoded or failed, or not one of this build's.
  ready(ids: readonly string[]): boolean { return ids.every(id => this.settled[id] || !isVoiceFile(id)); }

  private async loadOne(id: string): Promise<void> {
    try {
      const res = await fetch(this.fileUrl(`audio/${id}.mp3`));
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buffer = await this.ctx.decodeAudioData(await res.arrayBuffer());
      const channels = [];
      for (let c = 0; c < buffer.numberOfChannels; c++) channels.push(buffer.getChannelData(c));
      evenVoice(channels, buffer.sampleRate);
      this.buffers[id] = buffer;
    } catch (error) {
      console.warn('A voice recording could not be read:', id, error);
    }
    this.settled[id] = true;
    this.retryPending();
  }

  // A line starts now; it replaces whatever was playing. While the game is paused it waits at its start.
  play(event: VoiceEvent): void {
    this.stop();
    const buffer = this.lineBuffer(event.clips, event.gap);
    if (buffer) this.begin({buffer, rate: event.rate, offset: 0});
    else if (!this.ready(event.clips)) {
      this.pending = {event, at: this.ctx.currentTime};
      void this.load(event.clips.filter(isVoiceFile));
    }
  }

  // Still loading when its turn came: start it if it is only a moment late, otherwise let it go.
  private retryPending(): void {
    const p = this.pending;
    if (!p || !this.ready(p.event.clips)) return;
    this.pending = null;
    const buffer = this.lineBuffer(p.event.clips, p.event.gap);
    if (buffer && this.ctx.currentTime - p.at <= MIX.lateVoice && !this.playing && !this.held) {
      this.begin({buffer, rate: p.event.rate, offset: 0});
    }
  }

  private begin(line: Line): void {
    if (this.paused) this.held = line;
    else this.start(line);
  }

  private lineBuffer(clips: readonly string[], gap: number): AudioBuffer | null {
    const parts = clips.map(id => this.buffers[id]);
    if (!parts.length || parts.some(b => !b)) return null;
    if (parts.length === 1) return parts[0] as AudioBuffer;
    const key = `${clips.join('|')}@${gap}`, cached = this.joined.get(key);
    if (cached) return cached;
    const rate = this.ctx.sampleRate;
    const data = joinClips(parts.map(b => (b as AudioBuffer).getChannelData(0)), gap * rate);
    const out = this.ctx.createBuffer(1, Math.max(1, data.length), rate);
    out.copyToChannel(data, 0);
    this.joined.set(key, out);
    if (this.joined.size > JOINED_CAP) this.joined.delete(this.joined.keys().next().value as string);
    return out;
  }

  private start(line: Line): void {
    const ctx = this.ctx, src = ctx.createBufferSource(), gain = ctx.createGain();
    src.buffer = line.buffer;
    src.playbackRate.value = line.rate;
    src.connect(gain).connect(this.out);
    const playing: Playing = {...line, src, gain, startedAt: ctx.currentTime};
    src.onended = () => {
      src.disconnect();
      gain.disconnect();
      if (this.playing !== playing) return;
      this.playing = null;
      this.onSpeaking(false);
    };
    src.start(0, line.offset);
    this.playing = playing;
    this.onSpeaking(true);
  }

  // Cut the line with a short fade (8 ms).
  stop(): void {
    this.pending = null;
    this.held = null;
    this.cut();
  }

  private cut(): void {
    const p = this.playing;
    if (!p) return;
    this.playing = null;
    const t = this.ctx.currentTime;
    p.gain.gain.cancelScheduledValues(t);
    p.gain.gain.setValueAtTime(p.gain.gain.value, t);
    p.gain.gain.linearRampToValueAtTime(0, t + MIX.voiceFade);
    p.src.stop(t + MIX.voiceFade + 0.001);
    this.onSpeaking(false);
  }

  // The game paused (true) or resumed (false): hold the line where it is, then carry on from there.
  hold(on: boolean): void {
    if (on === this.paused) return;
    this.paused = on;
    if (on) {
      const p = this.playing;
      if (!p) return;
      const offset = p.offset + (this.ctx.currentTime - p.startedAt) * p.rate;
      this.cut();
      if (offset < p.buffer.duration) this.held = {buffer: p.buffer, rate: p.rate, offset};
    } else if (this.held) {
      const line = this.held;
      this.held = null;
      this.start(line);
    }
  }
}
