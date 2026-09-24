// A guest's own player, predicted: every frame moves it at once with the host's own movement code, and each
// snapshot restarts it from the host's position and replays the frames the host has not applied yet. A correction
// shorter than 160 units fades out over a few frames instead of jumping; a new motion epoch (a respawn, a vehicle,
// a new room) snaps. The pause after any player's death (the hit freeze) holds the host's next steps: the host still
// takes one frame per step, so the frames it takes during the freeze do not move, and the replay says so.
import type {InputFrame} from '../../core/core-api.ts';
import {guestMove, isAlive, makeSim, STEP, type Player, type StepContext, type World} from '../../sim/sim-api.ts';
import {NET} from '../protocol/net-limits.ts';

interface Pending { seq: number; frame: InputFrame }

// How many of the host's next steps the hit freeze holds, after the step this World is from.
export function frozenSteps(w: World): number {
  return w.team.ended || w.team.freeze <= 0 ? 0 : Math.ceil(w.team.freeze / STEP - 1e-6);
}

// One frame of the prediction: the host's own movement for a guest's frame (the host decides; this is its guess).
function advance(w: World, p: Player, frame: InputFrame, ctx: StepContext, frozen: boolean): void {
  if (!frozen) guestMove(makeSim(w, ctx.tuning, ctx.rooms, []), p, frame);
}

const copyPlayer = (p: Player): Player => JSON.parse(JSON.stringify(p)) as Player;

export class GuestPrediction {
  epoch = 0;                    // the host's motion epoch for this player, from the newest snapshot
  private seq = 0;              // frame numbers, never reused in a session
  private pending: Pending[] = [];
  private me: Player | null = null;
  private frozen = 0;           // new frames the host will take while the hit freeze holds it
  private ex = 0;
  private ey = 0;

  reset(): void {
    this.epoch = 0;
    this.pending = [];
    this.me = null;
    this.frozen = 0;
    this.ex = this.ey = 0;
  }

  // Keep this step's frame for sending, and move the prediction by it. False when the window is full.
  step(auth: World, frame: InputFrame, ctx: StepContext): boolean {
    if (!this.me || this.pending.length >= NET.inputWindow) return false;
    this.pending.push({seq: ++this.seq, frame});
    advance(auth, this.me, frame, ctx, this.frozen > 0);
    this.frozen = Math.max(0, this.frozen - 1);
    return true;
  }

  // A snapshot arrived: the host's player, the epoch and the newest frame the host applied (-1: none yet).
  reconcile(auth: World, pid: number, epoch: number, ack: number, ctx: StepContext): void {
    const host = auth.players[pid];
    if (!host) { this.me = null; return; }
    const fresh = epoch !== this.epoch;
    const shown = this.me && !fresh ? {x: this.me.x + this.ex, y: this.me.y + this.ey} : null;
    if (fresh) { this.epoch = epoch; this.pending = []; }
    else this.pending = this.pending.filter(f => f.seq > ack);
    const me = copyPlayer(host);
    let frozen = frozenSteps(auth);
    for (const f of this.pending) { advance(auth, me, f.frame, ctx, frozen > 0); frozen = Math.max(0, frozen - 1); }
    this.frozen = frozen;
    this.me = me;
    const ex = shown ? shown.x - me.x : 0, ey = shown ? shown.y - me.y : 0;
    const keep = Math.sqrt(ex * ex + ey * ey) < NET.snapUnits && isAlive(me);
    this.ex = keep ? ex : 0;
    this.ey = keep ? ey : 0;
  }

  // The player to draw: the prediction plus what is left of the last correction, which fades by dt.
  shown(dt: number): Player | null {
    const me = this.me;
    if (!me) return null;
    const fade = Math.exp(-NET.errorDecay * dt);
    this.ex *= fade;
    this.ey *= fade;
    if (Math.abs(this.ex) < 0.01 && Math.abs(this.ey) < 0.01) this.ex = this.ey = 0;
    return this.ex || this.ey ? {...me, x: me.x + this.ex, y: me.y + this.ey} : me;
  }

  // The unacknowledged frames, oldest first, to send in every input message.
  outbox(): {epoch: number; first: number; frames: InputFrame[]} {
    const first = this.pending[0]?.seq ?? this.seq + 1;
    return {epoch: this.epoch, first, frames: this.pending.map(f => f.frame)};
  }

  get waiting(): number { return this.pending.length; }
  get predicted(): Player | null { return this.me; }
}
