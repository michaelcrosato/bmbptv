// The music director on a stand-in for Web Audio: what it schedules, where it goes, and when songs change.
import {afterEach, describe, expect, it, vi} from 'vitest';
import {createAudio} from '../audio-engine.ts';
import {stepSeconds} from './music-clock.ts';
import {MusicDeck} from './music-deck.ts';
import {MusicDirector, type MusicTicker} from './music-director.ts';
import {VoiceBank} from './music-voices.ts';

class FakeParam {
  value = 1;
  setValueAtTime(v: number) { this.value = v; return this; }
  linearRampToValueAtTime() { return this; }
  exponentialRampToValueAtTime() { return this; }
  setTargetAtTime() { return this; }
  cancelScheduledValues() { return this; }
  cancelAndHoldAtTime() { return this; }
}
class FakeNode {
  readonly kind: string;
  readonly made: number;              // the context's time when it was made
  outs: FakeNode[] = [];
  started: number[] = [];
  stopped: number[] = [];
  type = ''; buffer: unknown = null; loop = false; onended: (() => void) | null = null;
  gain = new FakeParam(); frequency = new FakeParam(); detune = new FakeParam(); Q = new FakeParam();
  delayTime = new FakeParam(); threshold = new FakeParam(); knee = new FakeParam(); ratio = new FakeParam();
  attack = new FakeParam(); release = new FakeParam();
  constructor(kind: string, made: number) { this.kind = kind; this.made = made; }
  connect<T>(n: T): T { this.outs.push(n as unknown as FakeNode); return n; }
  disconnect() { this.outs = []; }
  start(t = 0) { this.started.push(t); }
  stop(t = 0) { this.stopped.push(t); }
}
class FakeContext {
  currentTime = 0; state = 'running'; sampleRate = 1000;
  nodes: FakeNode[] = [];
  readonly destination = new FakeNode('out', 0);
  private make(kind: string) { const n = new FakeNode(kind, this.currentTime); this.nodes.push(n); return n; }
  createGain() { return this.make('gain'); }
  createOscillator() { return this.make('osc'); }
  createBufferSource() { return this.make('source'); }
  createBiquadFilter() { return this.make('filter'); }
  createDynamicsCompressor() { return this.make('comp'); }
  createDelay() { return this.make('delay'); }
  createBuffer(_c: number, length: number) { return {length, getChannelData: () => new Float32Array(length)}; }
  resume() { return Promise.resolve(); }
  sounds(from = 0) { return this.nodes.filter(n => (n.kind === 'osc' || n.kind === 'source') && n.started.length &&
    n.made >= from); }
}

const manual: MusicTicker = {start: () => undefined, stop: () => undefined};

function reaches(from: FakeNode, to: FakeNode, seen = new Set<FakeNode>()): boolean {
  if (from === to) return true;
  if (seen.has(from)) return false;
  seen.add(from);
  return from.outs.some(n => reaches(n, to, seen));
}

function rig() {
  const ctx = new FakeContext(), bus = new FakeNode('bus', 0);
  const music = new MusicDirector(ctx as unknown as AudioContext, bus as unknown as AudioNode,
    {} as AudioBuffer, manual);
  // Play from the context's time now up to `until`, as the 25 ms timer would.
  const run = (until: number) => {
    for (let t = ctx.currentTime; t <= until + 1e-9; t += 0.025) { ctx.currentTime = t; music.pump(t); }
  };
  return {ctx, bus, music, run};
}

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers(); });

describe('the music director', () => {
  it('schedules notes a little ahead on the context clock, into the music bus', () => {
    const {ctx, bus, music, run} = rig();
    music.setScene({track: 'show', intensity: 1});
    music.setOnAir(true);
    run(2);
    const sounds = ctx.sounds();
    expect(sounds.length).toBeGreaterThan(20);
    for (const s of sounds) {
      expect(reaches(s, bus)).toBe(true);
      expect(s.started[0]).toBeGreaterThanOrEqual(s.made - 1e-9);          // never in the past
      expect(s.started[0]).toBeLessThanOrEqual(s.made + 0.12 + 1e-9);      // never further than the look-ahead
    }
    expect(Math.min(...sounds.map(s => s.started[0] as number))).toBeCloseTo(0.05, 9); // the song's first step
  });

  it('the same scene again makes nothing new; a new intensity only fades parts', () => {
    const {ctx, music, run} = rig();
    music.setOnAir(true);
    music.setScene({track: 'show', intensity: 0});
    run(1);
    const made = ctx.nodes.length, time = music.time();
    music.setScene({track: 'show', intensity: 0});
    music.setScene({track: 'show', intensity: 2});
    music.setScene({track: 'show', intensity: 2});
    expect(ctx.nodes.length).toBe(made);
    expect(music.time()).toBe(time);
  });

  it('a new song starts on the next bar line of the one playing', () => {
    const {ctx, music, run} = rig();
    music.setScene({track: 'show'});
    music.setOnAir(true);
    run(1.5);
    const bar = 16 * stepSeconds(128), before = ctx.nodes.length;
    music.setScene({track: 'title'});
    run(2.5);
    const fresh = ctx.nodes.slice(before).filter(n => (n.kind === 'osc' || n.kind === 'source') && n.started.length);
    expect(fresh.some(n => Math.abs((n.started[0] as number) - (0.05 + bar)) < 1e-9)).toBe(true);
    expect(music.time()).toBeCloseTo(2.5 - (0.05 + bar), 6);
  });

  it('off air it schedules nothing and keeps its place; back on air it carries on from there', () => {
    const {ctx, music, run} = rig();
    music.setOnAir(true);
    run(3);
    music.setOnAir(false);
    const at = music.time(), made = ctx.nodes.length;
    ctx.currentTime = 10;
    music.pump(10);
    expect(ctx.nodes.length).toBe(made);
    expect(music.time()).toBe(at);
    music.setOnAir(true);
    run(10.05);
    expect(music.time()).toBeCloseTo(at, 6);
    expect(ctx.sounds(10).length).toBeGreaterThan(0);
  });

  it('muted, the song moves on without a sound', () => {
    const {ctx, music, run} = rig();
    music.setQuiet(true);
    music.setOnAir(true);
    run(2);
    expect(ctx.sounds()).toHaveLength(0);
    expect(music.time()).toBeCloseTo(1.95, 6);
    music.setQuiet(false);
    run(3);
    expect(ctx.sounds(2).length).toBeGreaterThan(0);
  });

  it('never has more than 16 voices sounding, even at full tilt', () => {
    const admit = vi.spyOn(VoiceBank.prototype, 'admit');
    const {music, run} = rig();
    music.setScene({track: 'show', intensity: 2});
    music.setOnAir(true);
    run(8);
    const bank = admit.mock.contexts[0] as VoiceBank;
    expect(admit.mock.calls.length).toBeGreaterThan(100);
    for (let t = 0; t < 8; t += 0.01) expect(bank.sounding(t)).toBeLessThanOrEqual(16);
  });

  it('a sting lands on the music\'s next 8th, once, and only on air', () => {
    const place = vi.spyOn(MusicDeck.prototype, 'place');
    const {ctx, music, run} = rig();
    music.sting('bingo');                                  // off air: nothing
    expect(place).not.toHaveBeenCalled();
    music.setOnAir(true);
    run(1);
    const before = ctx.nodes.length, songs = place.mock.calls.length;
    music.sting('bingo');
    music.sting('bingo');                                  // too soon: skipped
    expect(place.mock.calls.length).toBe(songs + 1);
    run(1.6);
    const eighth = 2 * stepSeconds(128), first = 0.05 + Math.ceil((1.05 - 0.05) / eighth) * eighth;
    expect(place.mock.calls.at(-1)?.[0]).toBeCloseTo(first, 9);
    const fresh = ctx.nodes.slice(before).filter(n => n.started.length).map(n => n.started[0] as number);
    expect(fresh.some(t => Math.abs(t - first) < 1e-9)).toBe(true);
  });

  it('seeks, and a co-op guest follows the host only when more than 2 s apart, around the loop', () => {
    const {music, run} = rig();
    music.setOnAir(true);
    run(0.5);
    music.seek(20);
    expect(music.time()).toBeCloseTo(20 - 0.05, 6);
    music.follow(21.5);
    expect(music.time()).toBeCloseTo(19.95, 6);
    music.follow(40);
    expect(music.time()).toBeCloseTo(39.95, 6);
    music.seek(63.6);                                      // near the end of the show's loop (3.75 s + 60 s)
    music.follow(4);                                       // just past its start: 0.4 s away around the loop
    expect(music.time()).toBeCloseTo(63.55, 6);
  });

  it('a silent scene fades the music away and stops scheduling it', () => {
    const {ctx, music, run} = rig();
    music.setOnAir(true);
    run(1);
    music.setScene({track: 'silent'});
    expect(music.time()).toBe(0);
    run(4);
    expect(ctx.sounds(1.2)).toHaveLength(0);
  });
});

describe('the audio engine\'s music', () => {
  it('remembers the scene until sound is switched on, then plays it through the music bus', () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn(async () => ({ok: false, status: 404})));
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const made: FakeContext[] = [];
    vi.stubGlobal('AudioContext', class extends FakeContext { constructor() { super(); made.push(this); } });
    const audio = createAudio(path => path);
    audio.scene({track: 'title'});
    audio.music(true);
    expect(audio.musicTime()).toBe(0);
    audio.unlock();
    vi.advanceTimersByTime(100);
    const ctx = made[0] as FakeContext;
    expect(ctx.sounds().length).toBeGreaterThan(0);
    for (const s of ctx.sounds()) expect(reaches(s, ctx.destination)).toBe(true);
    audio.stopAll();
    const count = ctx.nodes.length;
    ctx.currentTime = 5;
    vi.advanceTimersByTime(500);
    expect(ctx.nodes.length).toBe(count);
  });
});
