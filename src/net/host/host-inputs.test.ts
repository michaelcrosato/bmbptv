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

  it('leaves the older frames of a catch-up in moves, so their movement is applied too', () => {
    const q = new HostInputs();
    q.accept(1, 1, frames(1, 1));
    q.take();
    for (let i = 0; i < 6; i++) q.take();
    q.accept(1, 2, frames(2, 12));
    expect(q.take().mx).toBe(4);       // the step's own frame is the newest...
    expect(q.moves.map(f => f.mx)).toEqual([2, 3]); // ...and the moves command carries the two before it
    q.take();
    q.take();
    expect(q.moves).toEqual([]);       // one frame a step again: nothing extra
  });

  it('keeps every press when frames are merged', () => {
    const m = mergeFrames([frame(1, {action: 1}), frame(2, {exit: 1, extra: 2}), frame(3, {action: 1, extra: 1})]);
    expect(m).toMatchObject({mx: 3, action: 2, exit: 1, extra: 3});
  });

  it('keeps a press made during the hit freeze for the next step, instead of losing it', () => {
    const q = new HostInputs();
    q.accept(1, 1, [frame(10, {action: 1}), frame(20), frame(30)]);
    expect(q.take(1 / 60, true)).toMatchObject({mx: 10, action: 1}); // frozen: the step ignores this frame
    expect(q.take()).toMatchObject({mx: 20, action: 1});             // the press comes with the next one
    expect(q.take()).toMatchObject({mx: 30, action: 0});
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

  it('works off frames that stayed spare for 4 s, one every 8 steps, down to what the network needs', () => {
    const q = new HostInputs();
    let sent = 0;
    const send = (n: number) => { q.accept(1, sent + 1, frames(sent + 1, n)); sent += n; };
    send(6);                                     // a stall left six frames waiting after this step
    const waiting: number[] = [];
    for (let i = 0; i < 60 * 8; i++) {
      send(1);                                   // then one arrives every step, steadily
      q.take();
      waiting.push(q.queued);
      if (i < 60 * 4 - 1) expect(q.moves).toEqual([]);  // four seconds of watching first
    }
    expect(waiting[60 * 4 - 2]).toBe(6);
    expect(waiting[waiting.length - 1]).toBe(0);  // none spare: each frame now arrives just in time
    expect(q.ack()[1]).toBe(sent);
  });

  it('keeps the frames a jittery network needs: a frame that is sometimes late is not drained', () => {
    const q = new HostInputs();
    let sent = 0;
    const send = (n: number) => { q.accept(1, sent + 1, frames(sent + 1, n)); sent += n; };
    send(2);
    for (let i = 0; i < 60 * 10; i++) {
      if (i % 90 === 45) { q.take(); send(0); continue; } // now and then a step's frame comes a step late...
      send(i % 90 === 46 ? 2 : 1);                 // ...with the next one
      q.take();
    }
    expect(q.queued).toBe(1);                      // one spare frame kept to cover it
  });

  it('ignores frames beyond the resend window', () => {
    const q = new HostInputs();
    q.accept(1, 1, frames(1, 1));
    q.accept(1, 500, frames(500, 1));
    expect(q.queued).toBe(1);
  });
});
