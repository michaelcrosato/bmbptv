// Sound and voice names come from events, a co-op host's included. A name every plain object answers to
// ("constructor", "__proto__", "toString") is unknown here: silent, never a prototype member played as a recipe or a
// recording (which threw inside the frame and stopped the game).
import {afterEach, describe, expect, it, vi} from 'vitest';
import {Synth} from './synth.ts';
import {VoicePlayer} from './voice-player.ts';

const NAMES = ['constructor', '__proto__', 'toString', 'hasOwnProperty'];

// Just enough Web Audio to count the nodes a call makes.
function fakeContext() {
  const made: string[] = [];
  const node = (kind: string) => {
    made.push(kind);
    const param = {value: 0, setValueAtTime: () => param, linearRampToValueAtTime: () => param,
      exponentialRampToValueAtTime: () => param, cancelScheduledValues: () => param};
    return {gain: param, frequency: param, playbackRate: param, buffer: null, connect: <T>(n: T) => n,
      disconnect: () => undefined, start: () => undefined, stop: () => undefined};
  };
  const ctx = {currentTime: 0, sampleRate: 1000, destination: node('out'), createGain: () => node('gain'),
    createOscillator: () => node('osc'), createBufferSource: () => node('source'),
    createBiquadFilter: () => node('filter')};
  return {ctx: ctx as unknown as AudioContext, made};
}

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('names from events', () => {
  it('a sound named after a prototype member is an unknown sound: silent, warned once', () => {
    const {ctx, made} = fakeContext(), warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const synth = new Synth(ctx, ctx.destination, {} as AudioBuffer);
    for (const id of NAMES) {
      expect(() => synth.play(id, 1)).not.toThrow();
      synth.play(id);
    }
    expect(made).toEqual(['out']);
    expect(warn).toHaveBeenCalledTimes(NAMES.length);
  });

  it('a voice line naming a prototype member plays nothing, however often it comes', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ok: false, status: 404})));
    const {ctx, made} = fakeContext();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const voice = new VoicePlayer(ctx, ctx.destination, path => path, () => undefined);
    for (const clip of NAMES) {
      const line = {k: 'voice', clip, caption: '', kind: 'host', clips: [clip], rate: 1, gap: 0, steps: 60} as const;
      expect(() => voice.play({...line, clips: [clip]})).not.toThrow();
    }
    await new Promise(r => setTimeout(r, 0));
    expect(made).toEqual(['out']);
    expect(voice.ready(NAMES)).toBe(true);    // each looked up as its own (missing) recording
  });
});

describe('names a co-op host may invent', () => {
  const line = (clips: string[], gap = 0) =>
    ({k: 'voice', clip: 'cue', caption: '', kind: 'announcer', clips, rate: 1, gap, steps: 60} as const);

  it('endless new sound names are silent and stop being remembered or warned about', () => {
    const {ctx, made} = fakeContext(), warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const synth = new Synth(ctx, ctx.destination, {} as AudioBuffer);
    for (let i = 0; i < 500; i++) synth.play(`made.up-${i}`);
    expect(made).toEqual(['out']);
    expect(warn.mock.calls.length).toBeLessThanOrEqual(32);
  });

  it('a voice line naming recordings this build does not have fetches nothing', () => {
    const fetch = vi.fn(async () => ({ok: false, status: 404}));
    vi.stubGlobal('fetch', fetch);
    const {ctx} = fakeContext();
    const voice = new VoicePlayer(ctx, ctx.destination, path => path, () => undefined);
    for (let i = 0; i < 50; i++) voice.play(line([`announcer/made-up-${i}`]));
    expect(fetch).not.toHaveBeenCalled();
    expect(voice.ready(['announcer/made-up-1'])).toBe(true);   // nothing to wait for
  });

  it('keeps only a few joined cues, however many orders and gaps a host asks for', async () => {
    const joined: number[] = [];
    const buffer = (n: number) => ({duration: n / 1000, numberOfChannels: 1, sampleRate: 1000, length: n,
      getChannelData: () => new Float32Array(n), copyToChannel: () => undefined});
    const {ctx} = fakeContext();
    Object.assign(ctx, {decodeAudioData: async () => buffer(100),
      createBuffer: (_c: number, n: number) => { joined.push(n); return buffer(n); }});
    vi.stubGlobal('fetch', vi.fn(async () => ({ok: true, arrayBuffer: async () => new ArrayBuffer(8)})));
    const voice = new VoicePlayer(ctx, ctx.destination, path => path, () => undefined);
    const clips = ['announcer/go', 'announcer/yeah'];
    await voice.load(clips);
    voice.play(line(clips, 0));
    voice.play(line(clips, 0));
    expect(joined.length).toBe(1);                            // a cue said again reuses its joined recording
    for (let i = 1; i <= 100; i++) voice.play(line(clips, i / 100));
    const made = joined.length;
    voice.play(line(clips, 0));                               // long since let go: joined again
    expect(joined.length).toBe(made + 1);
  });
});
