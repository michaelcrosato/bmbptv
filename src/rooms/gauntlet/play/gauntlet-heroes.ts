// The four heroes: their vitality on top of HP, their permanent weapons (axes, piercing spears, bursting bolts,
// twin arrows), hero shots that stop at walls and break food, and the hero's speed.
import {clamp, cos, dist, type LineRef, lineRef, sin} from '../../../core/core-api.ts';
import {
  addBullet, bonusFactor, damageEnemy, floatText, isAlive, nearbyEnemies, playerPower, roomRecord, shake, sound, spark,
  tune, type Bullet, type Enemy, type Player, type Shot, type Sim,
} from '../../../sim/sim-api.ts';
import {GNT_COLORS, GNT_HERO_IDS, GNT_HEROES} from '../gauntlet.data.ts';
import {gntHero, gPlayer, isGntHero, newGntPlayer, type GntHeroId, type GntPlayer} from '../gauntlet-state.ts';
import {GNT, GNT_HERO_KEYS, GNT_SHARED} from '../gauntlet-tuning.ts';
import {gntBurst, gntRay, gntVisible} from '../keep/gauntlet-keep-api.ts';
import {gntFoodOnPath, gntRocketWall} from './gauntlet-items.ts';

const HERO_SHOTS: readonly string[] = ['gaxe', 'gspear', 'gbolt', 'garrow'];
const HERO_OF_SHOT: Readonly<Record<string, GntHeroId>> = {gaxe: 'warrior', gspear: 'valkyrie', gbolt: 'wizard',
  garrow: 'elf'};

// The class a player picked here is kept in the room record, so coming back from the Relic Vault keeps it.
const heroNote = (p: Player) => `gHero${p.pid}`;

// A player's hero on entry: the class picked earlier in this keep, a practice loadout naming a hero, else the Dev
// Mode choice (warrior by default).
function startHero(s: Sim, p: Player): GntHeroId {
  const picked = GNT_HERO_IDS[(roomRecord(s).extra[heroNote(p)] ?? 0) - 1];
  const loadout = s.w.config.loadout, dev = tune(s, GNT.keys.hero);
  return picked ?? (isGntHero(loadout) ? loadout : isGntHero(dev) ? dev : 'warrior');
}

export function gntNewPlayer(s: Sim, p: Player): GntPlayer {
  const hero = startHero(s, p), cap = tune(s, GNT.keys.potionCap);
  return newGntPlayer(hero, GNT_HEROES[hero].hp * tune(s, GNT.keys.vitalityScale),
    Math.min(tune(s, GNT.keys.startPotions), cap));
}

// Change class, keeping the share of vitality left (or filling it).
export function gntSetHero(s: Sim, p: Player, id: string, refill: boolean): void {
  const gp = gPlayer(p), hero = isGntHero(id) ? id : 'warrior';
  const ratio = gp.hpMax > 0 && Number.isFinite(gp.hp) ? clamp(gp.hp / gp.hpMax, 0, 1) : 1;
  gp.hero = hero;
  gp.hpMax = GNT_HEROES[hero].hp * tune(s, GNT.keys.vitalityScale);
  gp.hp = refill ? gp.hpMax : gp.hpMax * ratio;
  gp.chosen = true;
  roomRecord(s).extra[heroNote(p)] = GNT_HERO_IDS.indexOf(hero) + 1;
}

export function gntSpeed(_s: Sim, p: Player): number { return gntHero(gPlayer(p).hero).speed; }

export function gntWeaponLabel(_s: Sim, p: Player): LineRef | null {
  return p.weapon === 'blaster' && !p.vehicle ? lineRef(`room.gauntlet.hero.${gPlayer(p).hero}.weapon`) : null;
}

// When a special gun runs out, the hero's own weapon comes back: say so.
export function gntPlayerTick(s: Sim, p: Player): void {
  const gp = gPlayer(p);
  if (gp.lastWeapon !== 'blaster' && p.weapon === 'blaster' && !p.vehicle) {
    const hero = gntHero(gp.hero);
    floatText(s, lineRef(`room.gauntlet.hero.${gp.hero}.weapon`), p.x, p.y - 34, hero.color, 1);
  }
  gp.lastWeapon = p.weapon;
}

// A lost life resets the gun to the hero weapon without the "weapon back" notice.
export function gntPlayerDown(_s: Sim, p: Player): void { gPlayer(p).lastWeapon = 'blaster'; }

// Fire the hero weapon. Special guns and vehicles keep the shared rules.
export function gntFire(s: Sim, p: Player, angle: number): boolean {
  if (p.weapon !== 'blaster' || p.vehicle) return false;
  const gp = gPlayer(p), hero = gntHero(gp.hero), keys = GNT_HERO_KEYS[gp.hero];
  const power = playerPower(s, p) * tune(s, keys.damage);
  p.fireT = tune(s, keys.interval) / bonusFactor(s, p, 'rate') / tune(s, GNT_SHARED.fireRate);
  p.aim = angle;
  const v = tune(s, keys.shotSpeed), pierce = hero.pierce && tune(s, GNT_SHARED.laserPierce) ? 1 : 0;
  for (const off of hero.spread) {
    const a = angle + off, dx = cos(a), dy = sin(a), start = Math.min(17, gntRay(s, p.x, p.y, dx, dy, 17, 3));
    addBullet(s, {owner: p.pid, x: p.x + dx * start, y: p.y + dy * start, vx: dx * v, vy: dy * v, angle: a,
      type: hero.shot, weapon: 'blaster', t: 2, r: hero.r, damage: power, pierce});
  }
  p.stats.shots += hero.spread.length;
  s.w.team.shots += hero.spread.length;
  sound(s, gp.hero === 'wizard' ? 'laser' : 'shot');
  return true;
}

// A wizard bolt bursts: every other enemy close by and in sight takes 55%.
function magicImpact(s: Sim, b: Bullet, hit: Enemy): void {
  for (const e of s.w.enemies) {
    if (e === hit || e.dead || dist(e, b) >= 42 + e.r || !gntVisible(s, b, e)) continue;
    damageEnemy(s, e, b.damage * 0.55, {kind: 'normal', owner: b.owner});
  }
  gntBurst(s, b.x, b.y, GNT_COLORS.magic, 0.45);
}

// What the shot touches this step: the first enemy, or every one for a piercing spear.
function touched(s: Sim, b: Bullet): Enemy[] {
  const out: Enemy[] = [];
  for (const e of b.pierce ? s.w.enemies : nearbyEnemies(s, b.x, b.y)) {
    if (e.dead || e.claimable || e.spawn > 0.34 || b.hitIds.includes(e.id) || dist(b, e) >= e.r + b.r) continue;
    out.push(e);
    if (!b.pierce) break;
  }
  return out;
}

// Wall check along this step's path: true when the shot stopped at a wall.
function hitsWall(s: Sim, b: Bullet, color: string): boolean {
  const dx = b.x - b.px, dy = b.y - b.py, d = Math.sqrt(dx * dx + dy * dy);
  if (!d) return false;
  const t = gntRay(s, b.px, b.py, dx / d, dy / d, d, b.r || 2);
  if (t >= d - 0.001) return false;
  const back = Math.max(0, t - 0.3);
  b.x = b.px + dx / d * back;
  b.y = b.py + dy / d * back;
  b.dead = true;
  spark(s, b.x, b.y, color, 3, 60);
  return true;
}

function heroShotStep(s: Sim, b: Bullet): void {
  const hero = HERO_OF_SHOT[b.type] ?? 'warrior';
  b.px = b.x;
  b.py = b.y;
  b.x += b.vx * s.dt;
  b.y += b.vy * s.dt;
  b.t -= s.dt;
  if (b.t <= 0 || b.x < 7 || b.x > 953 || b.y < 17 || b.y > 543) {
    b.dead = true;
    spark(s, b.x, b.y, GNT_COLORS.spent, 3, 80);
    return;
  }
  if (hitsWall(s, b, GNT_HEROES[hero].color)) return;
  if (gntFoodOnPath(s, b.px, b.py, b.x, b.y, b.r)) { b.dead = true; return; }
  const hits = touched(s, b);
  if (!hits.length) return;
  if (!b.hitIds.length) { // a shot counts one hit however many it pierces
    s.w.team.hits++;
    const owner = s.w.players[b.owner];
    if (owner) owner.stats.hits++;
  }
  for (const hit of hits) {
    damageEnemy(s, hit, b.damage, {kind: 'normal', owner: b.owner});
    if (hero === 'wizard') magicImpact(s, b, hit);
    b.hitIds.push(hit.id);
    if (b.hitIds.length > 32) b.hitIds.shift();
  }
  if (!b.pierce) b.dead = true;
}

// Hero shots fly here, whole: walls, food, one enemy per step, piercing spears and bursting bolts.
export function gntBulletStep(s: Sim, b: Bullet): boolean {
  if (!HERO_SHOTS.includes(b.type)) return false;
  heroShotStep(s, b);
  return true;
}

// Other shots (special guns) after the shared move: they stop at walls and break food; rockets still explode.
export function gntBulletContact(s: Sim, b: Bullet): boolean {
  if (!hitsWall(s, b, GNT_COLORS.wall) && !gntFoodOnPath(s, b.px, b.py, b.x, b.y, b.r)) return false;
  b.dead = true;
  gntRocketWall(s, b);
  return true;
}

// Enemy shots stop at walls (lobbed marks and potions ignore walls).
export function gntShotContact(s: Sim, shot: Shot): boolean {
  const px = shot.x - shot.vx * s.dt, py = shot.y - shot.vy * s.dt, dx = shot.x - px, dy = shot.y - py;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (!d || gntRay(s, px, py, dx / d, dy / d, d, shot.r) >= d - 0.001) return false;
  shot.dead = true;
  return true;
}

// Vitality takes the hit first; at zero it refills and the hit costs a life as usual.
export function gntAbsorb(s: Sim, p: Player, amount: number): boolean {
  if (!['combat', 'intro'].includes(s.w.phase) || !isAlive(p) || p.shield > 0 || p.vehicle) return false;
  if (tune(s, GNT_SHARED.god)) return false;
  const gp = gPlayer(p), taken = amount * tune(s, GNT.keys.damageTaken);
  if (!Number.isFinite(gp.hp)) gntSetHero(s, p, gp.hero, true);
  gp.hp = Math.max(0, gp.hp - taken);
  if (gp.hp <= 0) { gp.hp = gp.hpMax; return false; }
  p.invuln = tune(s, GNT.keys.hitGrace);
  shake(s, 3);
  gntBurst(s, p.x, p.y, GNT_COLORS.hurt, 0.35);
  sound(s, 'hit');
  floatText(s, lineRef('room.gauntlet.hurt', {amount: Math.round(taken)}), p.x, p.y - 24, GNT_COLORS.hurtText, 1);
  return true;
}
