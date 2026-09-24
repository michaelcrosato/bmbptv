// Ordinary enemies: grunts with clubs, runners with fists, gunners with purple guns, plus the dispatch to
// zombies, mines and vehicles (legacy drawUnit 3165-3170). Types a plug-in room adds but does not draw itself get
// the grunt's body, so nothing is ever invisible.
import type {Enemy, World} from '../../sim/sim-api.ts';
import {context2d, makeCanvas, rect, type Ctx, type Sprite} from '../sprites/pixel-kit.ts';
import type {Scene} from '../canvas/scene.ts';
import {drawMine, drawZombie, MINE_TRIGGER} from './creature-art.ts';
import {drawEnemyVehicle} from './vehicle-art.ts';

const PINK = '#ff678d';
const ZOMBIES: readonly string[] = ['zombie', 'zrunner', 'zbrute'];
const VEHICLES: readonly string[] = ['jeep', 'helicopter', 'tank'];
// Still arriving through a door: the enemy cannot be hurt yet (sim: spawn > .34), so it is drawn faded.
export const SPAWN_GUARD = 0.34;

// The grunt's club, painted once and swung as one image.
let club: Sprite | null = null;
function clubSprite(): Sprite {
  if (club) return club;
  club = makeCanvas(6, 23);
  const g = context2d(club);
  g.translate(2, 18);
  rect(g, -2, -17, 6, 22, '#09191e'); rect(g, -1, -16, 4, 18, '#846d48');
  rect(g, -2, -17, 6, 7, '#aaa085'); rect(g, -1, -18, 4, 2, '#e0c39a');
  return club;
}

function drawClub(g: Ctx, x: number, y: number, walk: number): void {
  g.save();
  g.translate(x + 15, y - 1);
  g.rotate(-0.32 + Math.sin(walk) * 0.26);
  g.drawImage(clubSprite(), -2, -18);
  g.restore();
}

export function drawHumanoid(g: Ctx, e: Enemy, sc: Scene): void {
  const x = Math.round(e.x), y = Math.round(e.y), kind = sc.sprites.has(e.type) ? e.type : 'grunt';
  g.drawImage(sc.sprites.shadow(16, 6, '#08151d78'), x - 16, y + 6);
  const aiming = e.aim + sc.rot, armed = kind === 'gunner';
  const gx = x + Math.cos(aiming) * 8, gy = y - 2 + Math.sin(aiming) * 8;
  if (armed && Math.sin(aiming) < 0) sc.guns.draw(g, gx, gy, aiming, '#bd87de', false);
  const bob = Math.sin(e.walk * 1.9) > 0.2 ? 1 : 0;
  const sprite = sc.sprites.unit(kind, Math.floor(e.walk) % 2, e.hit > 0);
  if (sprite) g.drawImage(sprite, x - 16, y - 22 - bob, 32, 36);
  if (kind === 'grunt') drawClub(g, x, y, e.walk);
  else if (kind === 'runner') { rect(g, x - 17, y - 4, 4, 6, '#9e3d4c'); rect(g, x + 13, y - 4, 4, 6, '#c06959'); }
  if (armed && Math.sin(aiming) >= 0) sc.guns.draw(g, gx, gy, aiming, '#bd87de', false);
  if (e.maxHp > 1 && e.hp < e.maxHp) {
    rect(g, x - 13, y - 30, 26, 3, '#111b26'); rect(g, x - 13, y - 30, 26 * Math.max(0, e.hp) / e.maxHp, 3, PINK);
  }
}

function playerNear(w: World, e: Enemy): boolean {
  const reach = (MINE_TRIGGER + 45) * (MINE_TRIGGER + 45);
  for (const p of w.players) {
    if (p.connected && p.deadT <= 0 && (p.x - e.x) * (p.x - e.x) + (p.y - e.y) * (p.y - e.y) < reach) return true;
  }
  return false;
}

// The shared look of one enemy, drawn around its position (the caller sets up the upright frame).
export function drawEnemyShape(g: Ctx, e: Enemy, w: World, sc: Scene): void {
  const fading = e.spawn > SPAWN_GUARD, alpha = g.globalAlpha;
  if (fading) g.globalAlpha = alpha * 0.55;
  if (VEHICLES.includes(e.type)) drawEnemyVehicle(g, e, sc);
  else if (ZOMBIES.includes(e.type)) drawZombie(g, e, sc);
  else if (e.type === 'mine') drawMine(g, e, playerNear(w, e), sc);
  else drawHumanoid(g, e, sc);
  if (fading) g.globalAlpha = alpha;
}
