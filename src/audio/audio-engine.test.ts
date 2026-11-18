import {describe, expect, it, vi} from 'vitest';
import {Mixer} from './mixer.ts';
import {Synth} from './synth.ts';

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
const VOL = {muted: false, volume: 0.65, musicVolume: 0.55, effectsVolume: 1};

describe('mixer', () => {
  it('sets the levels from the player\'s volumes, and 52in1\'s music and effects levels multiply them', () => {
    const m = new Mixer(asCtx(new FakeContext()), VOL);
    expect(m.targets()).toEqual([0.65 * 0.58, 0.55, 0.55]);
    m.setVolumes({...VOL, effectsVolume: 0.5});
    expect(m.targets()[2]).toBeCloseTo(0.55 * 0.5);
    m.setHubLevels({music: 0.3, effects: 0.6});
    expect(m.targets()[1]).toBeCloseTo(0.55 * 0.3);
    expect(m.targets()[2]).toBeCloseTo(0.55 * 0.5 * 0.6);
    expect(m.targets()[0]).toBeCloseTo(0.65 * 0.58);   // 52in1 applies its master volume itself, never the game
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
