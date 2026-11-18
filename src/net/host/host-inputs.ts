// One guest's input frames on the host. A guest numbers every frame and resends all the host has not applied yet,
// so a lost or reordered message is repaired by the next. Each step the host applies the next frame; when more than
// six wait, it catches up with up to three in one step, spending only time it spent waiting earlier (credit). A
// missing frame counts as neutral, keeping the last aim, and the frames behind it then wait a step longer: that
// waiting is kept only while the network needs it. When a frame has always been spare for the last few seconds
// (late frames, a stalled page or a faster clock left it there), the host takes it along with the next one, so a
// guest's delay goes back down instead of adding up.
// Frames belong to a motion epoch: when the guest's player changes room, dies, respawns or boards or leaves a
// vehicle, the host starts a new epoch and drops the old frames, and the guest starts over from the snapshot.
import {NEUTRAL_INPUT, type InputFrame} from '../../core/core-api.ts';
import {STEP, type Player, type World} from '../../sim/sim-api.ts';
import {NET} from '../protocol/net-limits.ts';

// What must stay the same for queued frames to still mean what the guest meant.
export function motionKey(w: World, p: Player): string {
  return [w.circuit.current, w.phase === 'transition', p.connected, p.hp > 0, p.deadT > 0,
    p.vehicle?.type ?? 'foot'].join('|');
}

// Several frames applied in one step: presses add up (none is lost), stick, aim and trigger come from the newest
// (the older frames' movement is not lost either: see take).
export function mergeFrames(frames: readonly InputFrame[]): InputFrame {
  const last = frames[frames.length - 1] ?? NEUTRAL_INPUT;
  if (frames.length < 2) return last;
  const presses = (key: 'action' | 'exit' | 'room') => Math.min(8, frames.reduce((n, f) => n + f[key], 0));
  return {...last, action: presses('action'), exit: presses('exit'), room: presses('room'),
    extra: frames.reduce((bits, f) => bits | f.extra, 0)};
}

export class HostInputs {
  epoch = 1;
  key = '';
  private next: number | null = null;       // the next frame number to apply; null until the epoch's first message
  private applied = -1;                     // the last frame number applied in this epoch
  private readonly queue = new Map<number, InputFrame>();
  private credit = 0;
  private aim = 0;
  private held: InputFrame | null = null;   // presses from a frame taken in a frozen step, for the next step
  private spans: number[] = [];             // the fewest spare frames in each of the last full spans
  private low = Infinity;                   // ...and in the span so far
  private span = 0;                         // steps into the span
  private sinceDrain = 0;
  moves: InputFrame[] = [];                 // the older frames of this step's catch-up (none in a normal step)
  private readonly catchUpAfter: number;

  // catchUpAfter: frames queued before the host catches up (more where frames arrive in batches: over 52in1).
  constructor(catchUpAfter: number = NET.catchUpAfter) { this.catchUpAfter = catchUpAfter; }

  // The newest frame applied, for the snapshot's acknowledgement: [epoch, frame number or -1].
  ack(): [number, number] { return [this.epoch, this.applied]; }

  // Frames first, first+1, ... from one input message.
  accept(epoch: number, first: number, frames: readonly InputFrame[]): void {
    if (epoch !== this.epoch) return;
    if (this.next === null) this.next = first;
    for (let i = 0; i < frames.length; i++) {
      const seq = first + i;
      if (seq < this.next) continue;
      if (seq >= this.next + NET.inputWindow) break;
      if (!this.queue.has(seq)) this.queue.set(seq, frames[i] as InputFrame);
    }
  }

  // The frames for this step: the next one, up to three when catching up, two when draining a spare one, or none
  // (the guest is late).
  takeFrames(dt = STEP): InputFrame[] {
    this.credit = Math.min(NET.creditCap, this.credit + dt);
    const drain = this.watch(), count = this.queue.size > this.catchUpAfter ? NET.catchUp : 1, taken: InputFrame[] = [];
    while (taken.length < count && this.credit + 1e-9 >= dt && this.pop(taken)) this.credit -= dt;
    if (drain && taken.length === 1 && this.pop(taken)) this.drained();
    const last = taken[taken.length - 1];
    if (last) this.aim = last.aim;
    return taken;
  }

  private pop(into: InputFrame[]): boolean {
    const f = this.next === null ? undefined : this.queue.get(this.next);
    if (!f || this.next === null) return false;
    into.push(f);
    this.queue.delete(this.next);
    this.applied = this.next++;
    return true;
  }

  // Counts this step's spare frames (in order after the one it takes). True when one has been spare all along.
  private watch(): boolean {
    let ready = 0;
    if (this.next !== null) while (this.queue.has(this.next + ready)) ready++;
    this.low = Math.min(this.low, Math.max(0, ready - 1));
    this.sinceDrain++;
    if (++this.span >= NET.spareSteps) {
      this.spans = [...this.spans.slice(1 - NET.spareSpans), this.low];
      this.low = Infinity;
      this.span = 0;
    }
    return this.spans.length >= NET.spareSpans && this.sinceDrain >= NET.drainEvery &&
      Math.min(this.low, ...this.spans) >= NET.spareKeep + 1;
  }

  // One spare frame went: every span saw one fewer than it counted.
  private drained(): void {
    this.sinceDrain = 0;
    this.low -= 1;
    this.spans = this.spans.map(n => n - 1);
  }

  // One frame for this step. The step takes one frame per player, so a catch-up merges its frames (every press
  // counts; the stick is the newest) and leaves the older ones in `moves`, whose movement the moves command applies
  // first. A missing frame is neutral with the last aim. frozen: the hit freeze holds this step, so the frame does not
  // move the player (the guest's prediction knows) and its presses wait for the next step instead of being lost.
  take(dt = STEP, frozen = false): InputFrame {
    const taken = this.takeFrames(dt);
    this.moves = taken.slice(0, -1);
    const frame = mergeFrames([...(this.held ? [this.held] : []), ...taken,
      ...(taken.length ? [] : [{...NEUTRAL_INPUT, aim: this.aim}])]);
    this.held = frozen && (frame.action || frame.exit || frame.room || frame.extra) ?
      {...NEUTRAL_INPUT, action: frame.action, exit: frame.exit, room: frame.room, extra: frame.extra} : null;
    return frame;
  }

  // A new epoch when the key changed (or always, with force). Returns whether it started one.
  refresh(key: string, force = false): boolean {
    if (key === this.key && !force) return false;
    this.key = key;
    this.epoch++;
    this.next = null;
    this.applied = -1;
    this.queue.clear();
    this.credit = 0;
    this.spans = [];
    this.low = Infinity;
    this.span = 0;
    return true;
  }

  get queued(): number { return this.queue.size; }
}
