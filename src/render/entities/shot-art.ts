// Player bullets (tracers, laser bolts, rockets, thrown guns) and enemy shots (legacy drawShots 3454-3455).
import {weaponColor, type Bullet, type Shot, type WeaponId, type World} from '../../sim/sim-api.ts';
import {ellipse, line, rect, type Ctx} from '../sprites/pixel-kit.ts';
import type {Scene} from '../canvas/scene.ts';

const GOLD = '#ffd766', PINK = '#ff678d';
// Own guns' tracers: the shotgun's short pellets, the SMG's thin stream and the rifle's long streak.
const TRACERS: Readonly<Record<string, {len: number; color: string; width: number}>> = {
  shotgun: {len: 7, color: '#ffc36b', width: 4}, smg: {len: 9, color: '#b6f36b', width: 3},
  rifle: {len: 24, color: '#c9b6ff', width: 4},
};

function kindOf(b: Bullet): string {
  if (b.type === 'tossed') return 'tossed';
  if (b.type === 'laser' || b.weapon === 'laser') return 'laser';
  if (b.type === 'rocket' || b.weapon === 'rocket') return 'rocket';
  return b.weapon === 'rapid' || b.type === 'rapid' ? 'rapid' : 'bullet';
}

function drawBullet(g: Ctx, b: Bullet, t: number): void {
  const kind = kindOf(b), speed = Math.sqrt(b.vx * b.vx + b.vy * b.vy) || 1, ux = b.vx / speed, uy = b.vy / speed;
  if (kind === 'tossed') {
    g.save(); g.translate(Math.round(b.x), Math.round(b.y)); g.rotate(b.angle + t * 12);
    rect(g, -11, -4, 22, 8, weaponColor(b.weapon as WeaponId) || GOLD); rect(g, -6, 4, 7, 5, '#b7c9bc');
    g.restore();
  } else if (kind === 'laser') {
    const r = b.r || 3, tx = b.x - ux * 29, ty = b.y - uy * 29;
    line(g, tx, ty, b.x, b.y, '#61ccef55', 8 * r / 3); line(g, tx, ty, b.x, b.y, '#74ebf1', 4 * r / 3);
    line(g, tx, ty, b.x, b.y, '#eaffec', 2 * r / 3);
  } else if (kind === 'rocket') {
    g.save(); g.translate(Math.round(b.x), Math.round(b.y)); g.rotate(Math.atan2(b.vy, b.vx));
    rect(g, -12, -3, 17, 6, '#0e1a24'); rect(g, -10, -2, 12, 4, '#e3dab2'); rect(g, 1, -2, 4, 4, '#e0834f');
    rect(g, -17, -2, 7, 4, GOLD); rect(g, -20, -1, 4, 2, '#ffefb3');
    g.restore();
  } else {
    const own = TRACERS[b.weapon], len = own?.len ?? 12, tx = b.x - ux * len, ty = b.y - uy * len;
    const color = own?.color ?? (kind === 'rapid' ? '#ff9caf' : '#f8d17b'), width = own?.width ?? 4;
    line(g, tx, ty, b.x, b.y, '#1c2a31', width + 2); line(g, tx, ty, b.x, b.y, color, width);
    rect(g, b.x - 2, b.y - 2, 4, 4, '#ffffd4');
  }
}

export function shotColor(type: string): string {
  return type === 'core' ? '#ffbd70' : type === 'spiral' ? '#f29acc' : PINK;
}

function drawEnemyShot(g: Ctx, s: Shot): void {
  const color = shotColor(s.type), r = s.r;
  ellipse(g, s.x, s.y, r + 3, r + 3, '#0a1527');
  rect(g, s.x - r, s.y - r + 2, r * 2, r * 2 - 4, color); rect(g, s.x - r + 2, s.y - r, r * 2 - 4, r * 2, color);
  rect(g, s.x - 2, s.y - 2, 4, 4, '#fff0c0');
}

export function drawAllShots(g: Ctx, w: World, sc: Scene): void {
  for (const b of w.bullets) if (!b.dead) drawBullet(g, b, sc.t);
  for (const s of w.shots) if (!s.dead) drawEnemyShot(g, s);
}
