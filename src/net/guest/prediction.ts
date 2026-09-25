// A guest's own player and gun, predicted: every frame moves it and pulls its trigger at once with the host's own
// step code (predictStep), on the guest's own copy of the World, so its shots leave the gun, flash and sound at once.
// Each snapshot restarts that copy from the host's World and replays the frames the host has not applied yet: shots
// the host has fired fly on from where the host has them, the rest come from the replay, and a host shot takes over
// the drawn id of the predicted one it replaces. A correction shorter than 160 units fades out over a few frames
// instead of jumping; a new motion epoch (a respawn, a vehicle, a new room) snaps. The pause after any player's death
// (the hit freeze) holds the host's next steps: the host still takes one frame per step, so the frames it takes
// during the freeze do nothing, and the replay says so.
import type {InputFrame} from '../../core/core-api.ts';
import {isAlive, predictStep, STEP, type Bullet, type Player, type SimEvent, type StepContext,
  type World} from '../../sim/sim-api.ts';
import {NET} from '../protocol/net-limits.ts';

interface Pending { seq: number; frame: InputFrame }

const SHOT_IDS = 64;          // predicted shots are numbered -(frame × 64 + n): the same shots again in a replay
const TAKE_OVER = 12;         // units: a host shot this close to a predicted one that went is that shot

// How many of the host's next steps the hit freeze holds, after the step this World is from.
export function frozenSteps(w: World): number {
  return w.team.ended || w.team.freeze <= 0 ? 0 : Math.ceil(w.team.freeze / STEP - 1e-6);
}

// This player's gun sound and muzzle flash: the guest plays them from its prediction, not from the host's events.
export function ownFire(e: SimEvent, pid: number): boolean {
  return (e.k === 'sound' || (e.k === 'fx' && e.fx === 'muzzle')) && 'by' in e && e.by === pid;
}

const copyWorld = (w: World): World => JSON.parse(JSON.stringify(w)) as World;

export class GuestPrediction {
  epoch = 0;                    // the host's motion epoch for this player, from the newest snapshot
  private seq = 0;              // frame numbers, never reused in a session
  private pending: Pending[] = [];
  private local: World | null = null;  // the guest's own copy of the World, as many steps ahead as frames pending
  private pid = -1;
  private frozen = 0;           // new frames the host will take while the hit freeze holds it
  private ex = 0;
  private ey = 0;
  private drawnAs = new Map<number, number>();   // host shot id -> the predicted shot's id it took over

  reset(): void {
    this.epoch = 0;
    this.pending = [];
    this.local = null;
    this.frozen = 0;
    this.ex = this.ey = 0;
    this.drawnAs.clear();
  }

  // Keep this step's frame for sending, and run it in the prediction: the gun's sound and flash to play now, or
  // null when the frame was not kept (no World yet, or the window is full).
  step(frame: InputFrame, ctx: StepContext): SimEvent[] | null {
    const local = this.local;
    if (!local || this.pending.length >= NET.inputWindow) return null;
    const f = {seq: ++this.seq, frame};
    this.pending.push(f);
    const events = this.advance(local, f, ctx, this.frozen > 0);
    this.frozen = Math.max(0, this.frozen - 1);
    return events.filter(e => ownFire(e, this.pid));
  }

  // A snapshot arrived: the host's World, the epoch and the newest frame the host applied (-1: none yet).
  reconcile(auth: World, pid: number, epoch: number, ack: number, ctx: StepContext): void {
    if (!auth.players[pid]) { this.local = null; return; }
    const fresh = epoch !== this.epoch, was = this.me, before = fresh ? [] : this.own();
    const shown = was && !fresh ? {x: was.x + this.ex, y: was.y + this.ey} : null;
    if (fresh) { this.epoch = epoch; this.pending = []; this.drawnAs.clear(); }
    else this.pending = this.pending.filter(f => f.seq > ack);
    const local = copyWorld(auth);
    this.pid = pid;
    let frozen = frozenSteps(auth);
    for (const f of this.pending) { this.advance(local, f, ctx, frozen > 0); frozen = Math.max(0, frozen - 1); }
    this.frozen = frozen;
    this.local = local;
    this.takeOver(before);
    const me = local.players[pid] as Player;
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

  // This player's shots in flight now, as drawn: the host's (flown on to now) and the predicted ones. Copies: the
  // prediction's own World moves on with the next frame.
  get shots(): Bullet[] {
    return this.own().map(b => ({...b, id: this.drawnAs.get(b.id) ?? b.id}));
  }

  // The unacknowledged frames, oldest first, to send in every input message.
  outbox(): {epoch: number; first: number; frames: InputFrame[]} {
    const first = this.pending[0]?.seq ?? this.seq + 1;
    return {epoch: this.epoch, first, frames: this.pending.map(f => f.frame)};
  }

  get waiting(): number { return this.pending.length; }
  get predicted(): Player | null { return this.me; }
  private get me(): Player | null { return this.local?.players[this.pid] ?? null; }
  private own(): Bullet[] { return this.local?.bullets.filter(b => b.owner === this.pid) ?? []; }

  // One frame on the prediction's World (nothing while the hit freeze holds the host). The shots it fires are
  // numbered by the frame, so every replay draws them as the same shots.
  private advance(local: World, f: Pending, ctx: StepContext, frozen: boolean): SimEvent[] {
    if (frozen) return [];
    const from = local.nextId, events = predictStep(local, this.pid, f.frame, ctx);
    let n = 0;
    for (const b of local.bullets) if (b.id > from && b.owner === this.pid) b.id = -(f.seq * SHOT_IDS + n++);
    return events;
  }

  // The host fired shots that were predicted until now: each takes the drawn id of the predicted shot nearest it
  // that went, so it is drawn as the same shot flying on. before: this player's shots before the snapshot.
  private takeOver(before: readonly Bullet[]): void {
    const now = this.own(), ids = new Set(now.map(b => b.id));
    for (const id of this.drawnAs.keys()) if (!ids.has(id)) this.drawnAs.delete(id);
    const gone = before.filter(b => b.id < 0 && !ids.has(b.id));
    for (const b of now) {
      if (b.id < 0 || this.drawnAs.has(b.id) || before.some(o => o.id === b.id)) continue;
      let best: Bullet | null = null, d = TAKE_OVER * TAKE_OVER;
      for (const g of gone) {
        const dd = (g.x - b.x) * (g.x - b.x) + (g.y - b.y) * (g.y - b.y);
        if (dd < d) { d = dd; best = g; }
      }
      if (best) { this.drawnAs.set(b.id, best.id); gone.splice(gone.indexOf(best), 1); }
    }
  }
}
