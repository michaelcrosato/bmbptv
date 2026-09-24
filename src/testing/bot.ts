// A simple test bot: aims at the nearest enemy (or the boss) and fires, strafes around it, collects pickups when the
// room is quiet, and walks to an open door when the room is done. Good enough to play every room for smoke tests.
import {aimFromVector, NEUTRAL_INPUT, quantizeAxis, type InputFrame} from '../core/core-api.ts';

interface Pt { x: number; y: number }
interface BotWorld {
  tick: number; phase: string;
  players: (Pt & {lives: number; deadT: number})[];
  enemies: (Pt & {dead: boolean; claimable: boolean})[];
  pickups: (Pt & {collected: boolean})[];
  boss: (Pt & {dead: boolean}) | null;
}

const EXIT_PHASES = ['exit', 'secretExit', 'victoryExit', 'bonusEnd', 'intermission'];

function nearest<T extends Pt>(from: Pt, list: T[]): T | undefined {
  let best: T | undefined, d = Infinity;
  for (const it of list) {
    const dd = (it.x - from.x) ** 2 + (it.y - from.y) ** 2;
    if (dd < d) { d = dd; best = it; }
  }
  return best;
}

export function botFrame(w: BotWorld, pid: number): InputFrame {
  const p = w.players[pid];
  if (!p || p.lives <= 0) return NEUTRAL_INPUT;
  const foes: Pt[] = w.enemies.filter(e => !e.dead && !e.claimable);
  if (w.boss && !w.boss.dead) foes.push(w.boss);
  const target = nearest(p, foes);
  const items = nearest(p, w.pickups.filter(i => !i.collected));
  let goal: Pt = {x: 480, y: 280};
  if (target) {
    const t = w.tick / 60, dx = p.x - target.x, dy = p.y - target.y, d = Math.hypot(dx, dy) || 1;
    const keep = d < 160 ? 1 : -0.4; // back off when close, close in when far
    const swing = 80 * Math.sin(t);
    goal = {x: p.x + (dx / d) * keep * 100 - (dy / d) * swing, y: p.y + (dy / d) * keep * 100 + (dx / d) * swing};
  } else if (items) goal = items;
  else if (EXIT_PHASES.includes(w.phase)) goal = {x: 480, y: 10};
  const mx = goal.x - p.x, my = goal.y - p.y, len = Math.hypot(mx, my) || 1;
  const aim = target ? aimFromVector(target.x - p.x, target.y - p.y) : 3072;
  return {...NEUTRAL_INPUT, mx: quantizeAxis(mx / len), my: quantizeAxis(my / len), aim, fire: !!target,
    action: w.tick % 240 === 0 && target ? 1 : 0};
}
