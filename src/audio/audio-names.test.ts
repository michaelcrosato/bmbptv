// Sound names come from events, a co-op host's included. A name every plain object answers to
// ("constructor", "__proto__", "toString") is unknown here: silent, never a prototype member played as a recipe or a
// recording (which threw inside the frame and stopped the game). There are no voices now (plan D3).
import {afterEach, describe, expect, it, vi} from 'vitest';
import {Synth} from './synth.ts';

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

});

describe('names a co-op host may invent', () => {

  it('endless new sound names are silent and stop being remembered or warned about', () => {
    const {ctx, made} = fakeContext(), warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const synth = new Synth(ctx, ctx.destination, {} as AudioBuffer);
    for (let i = 0; i < 500; i++) synth.play(`made.up-${i}`);
    expect(made).toEqual(['out']);
    expect(warn.mock.calls.length).toBeLessThanOrEqual(32);
  });


});
