// The looping show music, routed through the music bus once sound is switched on. It plays while the show is on air
// and pauses (keeping its place) in menus. A new run starts it from the top; a co-op guest follows the host's place.
import {MIX} from './sound-recipes.data.ts';

export class MusicPlayer {
  private readonly track: HTMLAudioElement;
  private source: MediaElementAudioSourceNode | null = null;
  private active = false;
  private blocked = false;
  private starting = false;

  constructor(url: string) {
    this.track = new Audio();
    this.track.loop = true;
    this.track.preload = 'auto';
    this.track.addEventListener('error', () => {
      this.blocked = true;
      console.warn('The music could not be played.');
    });
    this.track.src = url;
  }

  // Route the track through the music bus (once), and let a fresh user gesture retry music the browser blocked.
  connect(ctx: AudioContext, bus: AudioNode): void {
    if (!this.source) {
      try {
        this.source = ctx.createMediaElementSource(this.track);
        this.source.connect(bus);
      } catch (error) {
        console.warn('Music playback was blocked.', error);
      }
    }
    this.blocked = false;
    this.update();
  }

  setPlaying(on: boolean): void {
    this.active = on;
    this.update();
  }

  private update(): void {
    const t = this.track;
    if (!this.active || !this.source) { if (!t.paused) t.pause(); return; }
    if (this.blocked || this.starting || !t.paused) return;
    this.starting = true;
    const fail = (error: unknown): void => {
      this.starting = false;
      if ((error as {name?: string} | null)?.name === 'AbortError') return;
      this.blocked = true;
      console.warn('Music playback was blocked.');
    };
    try {
      t.play().then(() => { this.starting = false; if (!this.active) t.pause(); }, fail);
    } catch (error) { fail(error); }
  }

  restart(): void { this.seek(0); }
  time(): number { return this.track.currentTime || 0; }
  seek(seconds: number): void {
    try { this.track.currentTime = Math.max(0, seconds); } catch { /* not loaded yet: the next seek will land */ }
  }
  // Jump to the host's place when further apart than 2 s.
  follow(hostSeconds: number): void {
    if (loopDistance(this.time(), hostSeconds, this.track.duration) > MIX.musicFollow) this.seek(hostSeconds);
  }
  stop(): void { this.active = false; this.track.pause(); }
}

// Seconds between two places in a looping track, measured around the loop (347 s and 1 s of a 348 s track are 2 s
// apart). An unknown length (not loaded yet, or a stream) measures straight.
export function loopDistance(a: number, b: number, loop: number): number {
  const gap = Math.abs(a - b);
  if (!Number.isFinite(loop) || loop <= 0) return gap;
  const around = gap % loop;
  return Math.min(around, loop - around);
}
