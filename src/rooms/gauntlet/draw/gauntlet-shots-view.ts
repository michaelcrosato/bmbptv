// Shots in the keep (spinning axes, spears, arcane orbs and arrows with trails in the hero's colour; special-gun
// slugs; glowing enemy bolts) and the dungeon's particle bursts.
import {ellipse, line, rect, ring, type Ctx, type DrawInfo} from '../../../render/render-api.ts';
import {weaponColor, type FxEvent, type World} from '../../../sim/sim-api.ts';
import {GNT_HEROES} from '../gauntlet.data.ts';
import type {GntRoom} from '../gauntlet-state.ts';
import {gntSeeded} from './gauntlet-floor-view.ts';
import {gntPath} from './gauntlet-shapes-view.ts';

const HERO_OF: Readonly<Record<string, keyof typeof GNT_HEROES>> = {gaxe: 'warrior', gspear: 'valkyrie',
  gbolt: 'wizard', garrow: 'elf'};
const SHOT_COLOR: Readonly<Record<string, string>> = {arcane: '#aa8ce0', royal: '#edc87e'};

function heroShot(g: Ctx, b: World['bullets'][number], hero: keyof typeof GNT_HEROES, t: number): void {
  const col = GNT_HEROES[hero].color;
  line(g, b.x - b.vx * 0.014, b.y - b.vy * 0.014, b.x, b.y, col, 2);
  g.save();
  g.translate(b.x, b.y);
  g.rotate(hero === 'warrior' ? t * 18 : Math.atan2(b.vy, b.vx));
  if (hero === 'warrior') {
    rect(g, -8, -1, 16, 3, '#bf9c68');
    gntPath(g, [[1, -1], [3, -8], [9, -7], [9, 7], [3, 6]], '#d9d9c0', '#eee3bb', 1);
  } else if (hero === 'wizard') {
    ellipse(g, 0, 0, 6, 6, '#b097ec');
    ellipse(g, 0, 0, 3, 3, '#fcf2ff');
  } else {
    line(g, -12, 0, 6, 0, '#e8d9a6', 2);
    gntPath(g, [[5, -3], [12, 0], [5, 3]], col);
    line(g, -8, -3, -5, 0, col, 1);
    line(g, -8, 3, -5, 0, col, 1);
  }
  g.restore();
}

// Every bullet and enemy shot in the keep.
export function gntDrawShots(g: Ctx, w: World, d: DrawInfo): boolean {
  for (const b of w.bullets) {
    if (b.dead) continue;
    const hero = HERO_OF[b.type];
    if (hero) { heroShot(g, b, hero, d.t); continue; }
    g.save();
    g.translate(b.x, b.y);
    g.rotate(Math.atan2(b.vy, b.vx));
    rect(g, -10, -2, 14, 4, weaponColor(b.weapon) || '#ebd6a0');
    rect(g, -4, -1, 10, 2, '#fff5d1');
    g.restore();
  }
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (const s of w.shots) {
    if (s.dead) continue;
    line(g, s.x - s.vx * 0.03, s.y - s.vy * 0.03, s.x, s.y, SHOT_COLOR[s.type] ?? '#f49256', s.r || 4);
    ellipse(g, s.x, s.y, s.r || 4, s.r || 4, '#ffe0b2');
  }
  g.restore();
  return true;
}

// Particles: kind 0 diamonds, 1-3 streaks, 4 an expanding ring. Presentation only, capped.
interface Spark {
  x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; spin: number;
  angle: number; size: number; kind: number;
}
const sparks: Spark[] = [];
const CAP = 650;
let lastTime = 0;

function push(p: Spark): void {
  sparks.push(p);
  if (sparks.length > CAP) sparks.splice(0, sparks.length - CAP);
}

export function gntFx(e: FxEvent & {fx: 'room'}, d: DrawInfo): void {
  if (e.name === 'ring') {
    push({x: e.x, y: e.y, vx: 0, vy: 0, life: e.b, max: e.b, color: e.color, spin: 0, angle: 0, size: e.a, kind: 4});
    return;
  }
  if (e.name !== 'burst') return;
  const rand = gntSeeded(e.seed), power = e.a, count = Math.min(CAP, Math.round((d.effects ? 24 : 8) * power * e.b));
  const range = (lo: number, hi: number) => lo + rand() * (hi - lo);
  for (let i = 0; i < count; i++) {
    const a = rand() * Math.PI * 2, v = range(30, 180) * Math.sqrt(power);
    push({x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: range(0.3, 0.85), max: 0.85,
      color: e.color, spin: range(-8, 8), angle: range(0, Math.PI * 2), size: range(1.5, 4.5), kind: i % 4});
  }
  push({x: e.x, y: e.y, vx: 0, vy: 0, life: 0.5, max: 0.5, color: e.color, spin: 0, angle: 0, size: 36 * power,
    kind: 4});
}

export function gntDrawSparks(g: Ctx, w: World, d: DrawInfo): void {
  const time = (w.room as GntRoom | null)?.time ?? 0, drag = Math.exp(-3 * d.dt);
  if (time < lastTime) sparks.length = 0; // a new visit: forget the last one's bursts
  lastTime = time;
  for (const q of sparks) {
    q.life -= d.dt;
    if (q.kind === 4) continue;
    q.x += q.vx * d.dt; q.y += q.vy * d.dt; q.vx *= drag; q.vy *= drag; q.angle += q.spin * d.dt;
  }
  for (let i = sparks.length - 1; i >= 0; i--) if ((sparks[i]?.life ?? 0) <= 0) sparks.splice(i, 1);
  g.save();
  g.globalCompositeOperation = 'lighter';
  const alpha = g.globalAlpha;
  for (const q of sparks) {
    g.globalAlpha = alpha * Math.min(1, q.life / (q.max * 0.45));
    if (q.kind === 4) { ring(g, q.x, q.y, q.size * (1 - q.life / q.max), q.color, 1 + 2 * q.life / q.max); continue; }
    g.save();
    g.translate(q.x, q.y);
    g.rotate(q.angle);
    if (q.kind === 0) gntPath(g, [[0, -q.size], [q.size, 0], [0, q.size], [-q.size, 0]], q.color);
    else rect(g, -q.size / 2, -1, q.size + q.life * 3, 2, q.color);
    g.restore();
  }
  g.restore();
}
