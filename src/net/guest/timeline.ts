// What a guest draws of everyone else: one timeline about 100 ms behind the newest snapshot, blending between the
// two snapshots around it, so other players, enemies, shots, pickups and the boss glide instead of stepping at
// 20 Hz, and are never shown past the newest pose. The playback clock drifts between 0.9x and 1.15x to keep the
// buffer; events are released on the same clock, so a blast shows when its enemy dies on screen.
import type {Player, World} from '../../sim/sim-api.ts';
import {NET} from '../protocol/net-limits.ts';

interface Entry { tick: number; world: World; ids: Map<string, Map<number, Moving>> }
interface Moving { id: number; x: number; y: number; dead?: boolean; type?: string }

const LISTS = ['enemies', 'bullets', 'shots', 'pickups'] as const;
const RESET_MS = NET.resetTicks * 1000 / 60;

function byId(list: readonly Moving[]): Map<number, Moving> {
  const m = new Map<number, Moving>();
  for (const item of list) m.set(item.id, item);
  return m;
}

function glide<T extends {x: number; y: number}>(a: T, b: {x: number; y: number} | undefined, t: number,
  span: number): T {
  if (!b || t <= 0 || (a.x === b.x && a.y === b.y)) return a;
  const dx = b.x - a.x, dy = b.y - a.y;
  if (dx * dx + dy * dy > Math.max(NET.jumpUnits, NET.jumpPerTick * span) ** 2) return a;
  return {...a, x: a.x + dx * t, y: a.y + dy * t};
}

export class GuestTimeline {
  play = -1;
  private entries: Entry[] = [];
  private arrived = 0;

  reset(): void { this.entries = []; this.play = -1; }

  add(tick: number, world: World, now: number): void {
    const last = this.entries[this.entries.length - 1];
    if (last && tick < last.tick) return;
    const entry: Entry = {tick, world, ids: new Map()};
    if (last && tick === last.tick) this.entries[this.entries.length - 1] = entry;
    else this.entries.push(entry);
    if (this.entries.length > 16) this.entries.shift();
    const newRoom = last && last.world.circuit.current !== world.circuit.current;
    if (newRoom) this.entries = [entry];
    if (this.play < 0 || newRoom) this.play = tick - (newRoom ? 0 : NET.bufferTicks);
    else if (now - this.arrived > RESET_MS) this.play = Math.max(this.play, tick - NET.bufferTicks);
    this.arrived = now;
  }

  // One step of the playback clock.
  advance(): void {
    const last = this.entries[this.entries.length - 1];
    if (!last) return;
    const gap = last.tick - NET.bufferTicks - this.play;
    const rate = Math.min(NET.rateMax, Math.max(NET.rateMin, 1 + gap / NET.rateSpan));
    this.play = Math.min(last.tick, this.play + rate);
  }

  // The World to draw: the snapshot at the playback time with everything moving blended toward the next one, and
  // the local player (predicted) in its own slot.
  view(localPid: number, local: Player | null): World | null {
    const i = this.entries.findLastIndex(e => e.tick <= this.play), a = this.entries[Math.max(0, i)];
    if (!a) return null;
    const b = i >= 0 ? this.entries[i + 1] : undefined, span = b ? b.tick - a.tick : 1;
    const t = b ? Math.min(1, Math.max(0, (this.play - a.tick) / span)) : 0, w = a.world;
    const out: World = {...w, players: w.players.map(p => {
      if (p.pid === localPid && local) return local;
      const q = b?.world.players[p.pid];
      return q && q.deadT > 0 === p.deadT > 0 && !q.vehicle === !p.vehicle ? glide(p, q, t, span) : p;
    })};
    for (const key of LISTS) {
      const next = b ? this.index(b, key) : null;
      (out[key] as Moving[]) = (w[key] as unknown as Moving[]).map(e => {
        const q = next?.get(e.id);
        return q && q.dead === e.dead && q.type === e.type ? glide(e, q, t, span) : e;
      });
    }
    if (w.boss && b?.world.boss && !w.boss.dead) out.boss = glide(w.boss, b.world.boss, t, span);
    return out;
  }

  get latest(): World | null { return this.entries[this.entries.length - 1]?.world ?? null; }

  private index(e: Entry, key: string): Map<number, Moving> {
    let m = e.ids.get(key);
    if (!m) { m = byId(e.world[key as keyof World] as unknown as Moving[]); e.ids.set(key, m); }
    return m;
  }
}
