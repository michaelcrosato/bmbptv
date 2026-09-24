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
    const voice = new VoicePlayer(ctx, ctx.destination, '', () => undefined);
    for (const clip of NAMES) {
      const line = {k: 'voice', clip, caption: '', kind: 'host', clips: [clip], rate: 1, gap: 0, steps: 60} as const;
      expect(() => voice.play({...line, clips: [clip]})).not.toThrow();
    }
    await new Promise(r => setTimeout(r, 0));
    expect(made).toEqual(['out']);
    expect(voice.ready(NAMES)).toBe(true);    // each looked up as its own (missing) recording
  });
});
