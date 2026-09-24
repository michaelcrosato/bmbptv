// The depth-sorted actor pass: enemies, the boss and contestants, lower on screen drawn later (so after the
// portrait turn the order still reads right). Every actor stands screen-upright, whatever the camera's turn.
import type {Player, World} from '../../sim/sim-api.ts';
import {drawStudioContestant} from '../entities/player-art.ts';
import {drawEnemyShape} from '../entities/unit-art.ts';
import type {Ctx} from '../sprites/pixel-kit.ts';
import type {DrawInfo, RoomView} from '../render-api.ts';
import type {Scene} from './scene.ts';

interface Slot { depth: number; kind: 0 | 1 | 2; index: number }
const ENEMY = 0, BOSS = 1, PLAYER = 2;

// Who is drawn: connected contestants who are not mid-death (a solo contestant stays visible at zero lives).
export function contestantVisible(p: Player, solo: boolean): boolean {
  return p.connected && p.deadT <= 0 && (p.lives > 0 || solo);
}

export class ActorPass {
  private readonly pool: Slot[] = [];
  private readonly order: Slot[] = [];

  private slot(n: number, depth: number, kind: 0 | 1 | 2, index: number): Slot {
    let s = this.pool[n];
    if (!s) { s = {depth, kind, index}; this.pool[n] = s; }
    s.depth = depth; s.kind = kind; s.index = index;
    return s;
  }

  // The actors in draw order (exposed for tests).
  collect(w: World, sinR: number, cosR: number, withBoss: boolean): readonly Slot[] {
    const order = this.order;
    order.length = 0;
    let n = 0;
    w.enemies.forEach((e, i) => { if (!e.dead) order.push(this.slot(n++, e.x * sinR + e.y * cosR, ENEMY, i)); });
    if (withBoss && w.boss) order.push(this.slot(n++, w.boss.x * sinR + w.boss.y * cosR, BOSS, 0));
    const solo = w.players.length === 1;
    w.players.forEach((p, i) => {
      if (contestantVisible(p, solo)) order.push(this.slot(n++, p.x * sinR + p.y * cosR, PLAYER, i));
    });
    order.sort((a, b) => a.depth - b.depth || a.kind - b.kind || a.index - b.index);
    return order;
  }

  draw(g: Ctx, w: World, view: RoomView | undefined, d: DrawInfo, sc: Scene): void {
    const order = this.collect(w, Math.sin(sc.rot), Math.cos(sc.rot), Boolean(view?.boss));
    for (const s of order) {
      if (s.kind === ENEMY) {
        const e = w.enemies[s.index];
        if (!e) continue;
        sc.up(g, e.x, e.y);
        if (!view?.enemy?.(g, e, w, d)) drawEnemyShape(g, e, w, sc);
        sc.down(g);
      } else if (s.kind === BOSS) {
        if (w.boss) view?.boss?.(g, w.boss, w, d);
      } else {
        const p = w.players[s.index];
        if (!p) continue;
        sc.up(g, p.x, p.y);
        if (!view?.player?.(g, p, w, d)) drawStudioContestant(g, p, w, sc);
        sc.down(g);
      }
    }
  }
}
