// Drawing between steps (frame-loop.ts): the World drawn `alpha` of the way from the step before the newest to the
// newest, so players, enemies, bullets, enemy shots, pickups and the boss glide on screens faster than 60 Hz. The
// step's World is never changed: whatever moved is drawn from a copy. A room change, a new run, or a move longer than
// a step can make (a teleport, a respawn) draws the newest step as it is.
import type {World} from '../../sim/sim-api.ts';

interface At { x: number; y: number }
interface Moving extends At { id: number; px?: number; py?: number }

const LISTS = ['enemies', 'bullets', 'shots', 'pickups'] as const;
const JUMP = 48;            // units in one step: anything longer is a teleport, not motion

const near = (a: At, b: At) => Math.abs(a.x - b.x) <= JUMP && Math.abs(a.y - b.y) <= JUMP;

// `item` moved back toward where it was: a copy, or the item itself when it did not move.
function between<T extends At & {px?: number; py?: number}>(item: T, was: At | undefined, t: number): T {
  if (!was || (was.x === item.x && was.y === item.y) || !near(was, item)) return item;
  const dx = (was.x - item.x) * (1 - t), dy = (was.y - item.y) * (1 - t), out = {...item, x: item.x + dx,
    y: item.y + dy};
  if (out.px !== undefined && out.py !== undefined) { out.px += dx; out.py += dy; }
  return out;
}

export class StepBlend {
  private room = '';
  private players: (At | null)[] = [];
  private readonly lists = new Map<string, Map<number, At>>();
  private boss: At | null = null;

  // Just before a step: where everything is now (the step may change the World in place).
  capture(w: World | null): void {
    if (!w) { this.reset(); return; }
    this.room = w.circuit.current;
    this.players = w.players.map(p => ({x: p.x, y: p.y}));
    for (const key of LISTS) {
      const m = new Map<number, At>();
      for (const e of w[key] as readonly Moving[]) m.set(e.id, {x: e.x, y: e.y});
      this.lists.set(key, m);
    }
    this.boss = w.boss ? {x: w.boss.x, y: w.boss.y} : null;
  }

  // A new run or World: nothing to glide from.
  reset(): void {
    this.room = '';
    this.players = [];
    this.lists.clear();
    this.boss = null;
  }

  view(w: World | null, alpha: number): World | null {
    if (!w || alpha >= 1 || !this.room || w.circuit.current !== this.room) return w;
    const t = Math.max(0, alpha), out: World = {...w, players: w.players.map(p => between(p, this.players[p.pid] ??
      undefined, t))};
    for (const key of LISTS) {
      const was = this.lists.get(key);
      if (was) (out[key] as Moving[]) = (w[key] as readonly Moving[]).map(e => between(e, was.get(e.id), t));
    }
    if (w.boss) out.boss = between(w.boss, this.boss ?? undefined, t);
    return out;
  }
}
