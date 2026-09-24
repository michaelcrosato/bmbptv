// The host's recent snapshots: each is a frozen copy of the World that shares every unchanged part with the one
// before, with its fingerprint. A guest's snapshot is a patch against the newest one it confirmed, or the whole
// World when it has none (joining, rejoining, or after a failed check).
import {hashValue} from '../../core/core-api.ts';
import type {World} from '../../sim/sim-api.ts';
import {diff, share} from '../protocol/delta.ts';
import {NET} from '../protocol/net-limits.ts';
import type {Msg} from '../protocol/net-messages.ts';

export interface Snapshot { seq: number; tick: number; world: unknown; hash: string }
export type SnapHeader = Pick<Msg<'snap'>, 'run' | 'mode' | 'music' | 'acks'>;

export class SnapshotHistory {
  seq = 0;
  private readonly ring = new Map<number, Snapshot>();
  private last: Snapshot | null = null;

  take(world: World): Snapshot {
    const copy = share(this.last?.world, world);
    const last = this.last, hash = last && copy === last.world ? last.hash : hashValue(copy);
    const snap: Snapshot = {seq: ++this.seq, tick: world.tick, world: copy, hash};
    this.ring.set(snap.seq, snap);
    this.ring.delete(snap.seq - NET.history);
    this.last = snap;
    return snap;
  }

  get(seq: number): Snapshot | undefined { return this.ring.get(seq); }
  get latest(): Snapshot | null { return this.last; }

  clear(): void { this.ring.clear(); this.last = null; }
}

// The message for one guest: a patch from `base`, or the whole World.
export function snapMessage(snap: Snapshot, base: Snapshot | undefined, h: SnapHeader): Msg<'snap'> {
  // Undefined parts are left out of the text: no w means a patch, no d means nothing changed.
  return {t: 'snap', run: h.run, seq: snap.seq, base: base ? base.seq : -1, tick: snap.tick, mode: h.mode,
    hash: snap.hash, music: h.music, acks: h.acks, w: base ? undefined : snap.world,
    d: base && base !== snap ? diff(base.world, snap.world) : undefined};
}
