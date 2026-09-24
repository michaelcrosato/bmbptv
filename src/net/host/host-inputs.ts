// One guest's input frames on the host. A guest numbers every frame and resends all the host has not applied yet,
// so a lost or reordered message is repaired by the next. Each step the host applies the next frame; when more than
// six wait, it catches up with up to three in one step, spending only time it spent waiting earlier (credit), so
// nobody moves faster than the clock allows. A missing frame counts as neutral, keeping the last aim.
// Frames belong to a motion epoch: when the guest's player changes room, dies, respawns or boards or leaves a
// vehicle, the host starts a new epoch and drops the old frames, and the guest starts over from the snapshot.
import {NEUTRAL_INPUT, type InputFrame} from '../../core/core-api.ts';
import {STEP, type Player, type World} from '../../sim/sim-api.ts';
import {NET} from '../protocol/net-limits.ts';

// What must stay the same for queued frames to still mean what the guest meant.
export function motionKey(w: World, p: Player): string {
  return [w.circuit.current, w.phase === 'transition', p.connected, p.lives > 0, p.deadT > 0,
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
  moves: InputFrame[] = [];                 // the older frames of this step's catch-up (none in a normal step)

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

  // The frames for this step: the next one, up to three when catching up, or none (the guest is late).
  takeFrames(dt = STEP): InputFrame[] {
    this.credit = Math.min(NET.creditCap, this.credit + dt);
    const count = this.queue.size > NET.catchUpAfter ? NET.catchUp : 1, taken: InputFrame[] = [];
    while (taken.length < count && this.credit + 1e-9 >= dt && this.next !== null && this.queue.has(this.next)) {
      taken.push(this.queue.get(this.next) as InputFrame);
      this.queue.delete(this.next);
      this.applied = this.next++;
      this.credit -= dt;
    }
    const last = taken[taken.length - 1];
    if (last) this.aim = last.aim;
    return taken;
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
    return true;
  }

  get queued(): number { return this.queue.size; }
}
