import {describe, expect, it, vi} from 'vitest';
import type {SimEvent} from '../sim/sim-api.ts';
import {Mixer} from './mixer.ts';
import {Synth} from './synth.ts';
import {VoicePlayer} from './voice-player.ts';

// A small stand-in for the Web Audio API: records what was created and started, with a hand-moved clock.
class FakeParam {
  value = 0;
  target = 0;
  setValueAtTime(v: number) { this.value = v; return this; }
  linearRampToValueAtTime(v: number) { this.target = v; return this; }
  exponentialRampToValueAtTime(v: number) { this.target = v; return this; }
  setTargetAtTime(v: number) { this.target = v; return this; }
  cancelScheduledValues() { return this; }
}
class FakeNode {
  gain = new FakeParam(); frequency = new FakeParam(); playbackRate = new FakeParam();
  threshold = new FakeParam(); ratio = new FakeParam();
  type = ''; buffer: FakeBuffer | null = null; loop = false; started: number[] = []; stopped: number[] = [];
  onended: (() => void) | null = null;
  readonly kind: string;
  constructor(kind: string) { this.kind = kind; }
  connect<T>(n: T) { return n; }
  disconnect() { /* recorded nowhere */ }
  start(_t = 0, offset = 0) { this.started.push(offset); }
  stop(t = 0) { this.stopped.push(t); }
}
class FakeBuffer {
  readonly data: Float32Array;
  readonly length: number;
  readonly sampleRate: number;
  constructor(length: number, sampleRate: number) {
    this.length = length;
    this.sampleRate = sampleRate;
    this.data = new Float32Array(length);
  }
  get duration() { return this.length / this.sampleRate; }
  get numberOfChannels() { return 1; }
  getChannelData() { return this.data; }
  copyToChannel(d: Float32Array) { this.data.set(d); }
}
class FakeContext {
  currentTime = 0; sampleRate = 1000; state = 'running'; destination = new FakeNode('out');
  nodes: FakeNode[] = [];
  private make(kind: string) { const n = new FakeNode(kind); this.nodes.push(n); return n; }
  createGain() { return this.make('gain'); }
  createOscillator() { return this.make('osc'); }
  createBufferSource() { return this.make('source'); }
  createBiquadFilter() { return this.make('filter'); }
  createDynamicsCompressor() { return this.make('comp'); }
  createBuffer(_c: number, length: number, rate: number) { return new FakeBuffer(length, rate); }
  count(kind: string) { return this.nodes.filter(n => n.kind === kind).length; }
  sources() { return this.nodes.filter(n => n.kind === 'source'); }
}

const asCtx = (c: FakeContext) => c as unknown as AudioContext;
const VOL = {muted: false, volume: 0.65, musicVolume: 0.55, announcerVolume: 0.85};

function voiceEvent(clips: string[], rate = 1): Extract<SimEvent, {k: 'voice'}> {
  return {k: 'voice', clip: 'x', caption: '', kind: 'announcer', clips, rate, gap: 0.14, steps: 60};
}

// A voice player whose recordings are already "decoded" (1 s each at 1000 Hz).
function player(ctx: FakeContext, speaking: boolean[] = []) {
  const vp = new VoicePlayer(asCtx(ctx), asCtx(ctx).destination, path => path, on => speaking.push(on));
  const internals = vp as unknown as {buffers: Record<string, FakeBuffer>; settled: Record<string, true>};
  for (const id of ['a', 'b']) { internals.buffers[id] = new FakeBuffer(1000, 1000); internals.settled[id] = true; }
  return vp;
}

describe('mixer', () => {
  it('sets the legacy levels and ducks music to 32% and effects to 85% under a voice', () => {
    const m = new Mixer(asCtx(new FakeContext()), VOL);
    expect(m.targets()).toEqual([0.65 * 0.58, 0.55, 0.55, 1.1 * 0.85]);
    m.setSpeaking(true);
    const [, music, fx] = m.targets();
    expect(music).toBeCloseTo(0.55 * 0.32);
    expect(fx).toBeCloseTo(0.55 * 0.85);
    m.setVolumes({...VOL, announcerVolume: 0});
    expect(m.targets()[1]).toBe(0.55);                 // no voice to hear: no ducking
    m.setVolumes({...VOL, muted: true});
    expect(m.targets()[0]).toBe(0);
  });
});

describe('synth', () => {
  it('plays a recipe\'s parts and throttles rapid fire across guns', () => {
    const ctx = new FakeContext();
    const synth = new Synth(asCtx(ctx), asCtx(ctx).destination, new FakeBuffer(1000, 1000) as unknown as AudioBuffer);
    synth.play('shot');
    expect(ctx.count('osc')).toBe(1);
    expect(ctx.count('source')).toBe(1);
    ctx.currentTime = 0.03;
    synth.play('flame');                               // too soon after the shot
    expect(ctx.count('source')).toBe(1);
    synth.play('enemyShot');                           // Tilt's enemy shots are audible now
    expect(ctx.count('osc')).toBe(2);
    synth.play('clear');                               // an arpeggio plus the crowd's eight whoops
    expect(ctx.count('osc')).toBe(2 + 4 + 8);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    synth.play('no-such-sound');
    synth.play('no-such-sound');
    expect(warn).toHaveBeenCalledTimes(1);             // unknown names are silent, and warned about once
    warn.mockRestore();
  });
});

describe('co-op fire sounds', () => {
  it('each player\'s guns keep their own rate limit, so one flamer never swallows a teammate\'s shots', () => {
    const ctx = new FakeContext();
    const synth = new Synth(asCtx(ctx), asCtx(ctx).destination, new FakeBuffer(1000, 1000) as unknown as AudioBuffer);
    synth.play('flame', 0);
    ctx.currentTime = 0.03;
    synth.play('shot', 1);                             // a teammate's shot 30 ms after player 1's flame
    expect(ctx.count('osc')).toBe(2);
    synth.play('shot', 0);                             // player 1's own gun is still rate limited
    expect(ctx.count('osc')).toBe(2);
  });
});

describe('voice player', () => {
  it('plays a line at its rate, joins a cue\'s clips with the gap, and ducks while it speaks', () => {
    const ctx = new FakeContext(), speaking: boolean[] = [], vp = player(ctx, speaking);
    vp.play(voiceEvent(['a'], 0.94));
    expect(ctx.sources()[0]?.playbackRate.value).toBe(0.94);
    vp.play(voiceEvent(['a', 'b']));
    const second = ctx.sources()[1]!;
    expect(second.buffer?.length).toBe(2000 + 140);
    expect(ctx.sources()[0]?.stopped).toHaveLength(1);  // the new line replaced the old one
    second.onended?.();
    expect(speaking).toEqual([true, false, true, false]);
  });

  it('holds a line on pause and resumes it from the same point', () => {
    const ctx = new FakeContext(), vp = player(ctx);
    vp.play(voiceEvent(['a'], 0.5));
    ctx.currentTime = 0.4;
    vp.hold(true);
    expect(ctx.sources()[0]?.stopped).toHaveLength(1);
    ctx.currentTime = 9;
    vp.hold(false);
    expect(ctx.sources()[1]?.started[0]).toBeCloseTo(0.2);
  });

  it('a line that starts while the game is paused waits, then plays from its start', () => {
    const ctx = new FakeContext(), vp = player(ctx);
    vp.hold(true);
    vp.play(voiceEvent(['a']));
    expect(ctx.sources()).toHaveLength(0);
    vp.hold(false);
    expect(ctx.sources()[0]?.started[0]).toBe(0);
  });

  it('fetches each recording once, even when asked again while it loads', async () => {
    const ctx = new FakeContext();
    const fetchSpy = vi.fn(async () => ({ok: true, arrayBuffer: async () => new ArrayBuffer(8)}));
    vi.stubGlobal('fetch', fetchSpy);
    const decode = vi.fn(async () => new FakeBuffer(100, 1000));
    (ctx as unknown as {decodeAudioData: typeof decode}).decodeAudioData = decode;
    const vp = new VoicePlayer(asCtx(ctx), asCtx(ctx).destination, path => path, () => undefined);
    await Promise.all([vp.load(['a', 'b']), vp.load(['a'])]);
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(vp.ready(['a', 'b'])).toBe(true);
    vi.unstubAllGlobals();
  });

  it('a stop forgets a held line', () => {
    const ctx = new FakeContext(), vp = player(ctx);
    vp.play(voiceEvent(['a']));
    vp.hold(true);
    vp.stop();
    vp.hold(false);
    expect(ctx.sources()).toHaveLength(1);
  });
});
