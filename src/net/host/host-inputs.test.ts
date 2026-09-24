import {describe, expect, it} from 'vitest';
import {NEUTRAL_INPUT, type InputFrame} from '../../core/core-api.ts';
import {HostInputs, mergeFrames} from './host-inputs.ts';

const frame = (mx: number, extra: Partial<InputFrame> = {}): InputFrame => ({...NEUTRAL_INPUT, mx, ...extra});
const frames = (from: number, n: number) => Array.from({length: n}, (_, i) => frame(from + i));

describe('a guest\'s input frames on the host', () => {
  it('applies one frame a step, in order, whatever order messages arrive in', () => {
    const q = new HostInputs();
    q.accept(1, 1, frames(1, 1));
    q.accept(1, 1, frames(1, 3));      // a later message resends the unacknowledged ones
    expect([q.take().mx, q.take().mx, q.take().mx]).toEqual([1, 2, 3]);
    expect(q.ack()).toEqual([1, 3]);
  });

  it('counts a missing frame as neutral, keeping the last aim', () => {
    const q = new HostInputs();
    q.accept(1, 1, [frame(50, {aim: 1234, fire: true})]);
    q.take();
    const idle = q.take();
    expect(idle).toEqual({...NEUTRAL_INPUT, aim: 1234});
  });

  it('catches up at most three frames a step, and only with time it waited', () => {
    const q = new HostInputs();
    q.accept(1, 1, frames(1, 1));
    q.take();                          // steady: one frame
    for (let i = 0; i < 6; i++) q.take(); // the guest stalls; the host waits six steps
    q.accept(1, 2, frames(2, 12));     // then its frames arrive at once
    q.take();
    expect(q.ack()[1]).toBe(4);        // three frames in one step
    q.take();
    expect(q.ack()[1]).toBe(7);
    q.take();
    expect(q.ack()[1]).toBe(8);        // six or fewer queued: back to one a step
  });

  it('keeps every press when frames are merged', () => {
    const m = mergeFrames([frame(1, {action: 1}), frame(2, {exit: 1, extra: 2}), frame(3, {action: 1, extra: 1})]);
    expect(m).toMatchObject({mx: 3, action: 2, exit: 1, extra: 3});
  });

  it('drops old frames when the motion epoch changes', () => {
    const q = new HostInputs();
    q.accept(q.epoch, 1, frames(1, 5));
    expect(q.refresh('room-2')).toBe(true);
    q.accept(q.epoch - 1, 6, frames(6, 3)); // still the old epoch: ignored
    expect(q.take()).toEqual({...NEUTRAL_INPUT});
    q.accept(q.epoch, 9, frames(9, 2));
    expect(q.take().mx).toBe(9);
    expect(q.refresh('room-2')).toBe(false);
  });

  it('ignores frames beyond the resend window', () => {
    const q = new HostInputs();
    q.accept(1, 1, frames(1, 1));
    q.accept(1, 500, frames(500, 1));
    expect(q.queued).toBe(1);
  });
});
