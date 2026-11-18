// The players' side: the pulse rifle, rescue overdrive, the rescue-powered EMP (T), how robots take damage (warm-up
// immunity, Hulks pushed instead of hurt), what destroyed robots leave behind, and respawn spots clear of robots.
import {clamp, cos, dist, lineRef, norm, PI, sin, type Vec} from '../../../core/core-api.ts';
import {
  addBullet, bonusFactor, BOUNDS, creditEnemy, damageEnemy, isAlive, playerPower, randPick, rand, shake, sound,
  spawnPickup, tune,
  type Enemy, type Player, type Sim,
} from '../../../sim/sim-api.ts';
import {robBurst, robNotice, robRing} from '../play/robotron-arena.ts';
import {robRelease, robRestore} from '../play/robotron-humans.ts';
import {ROB_COLORS, ROB_DEATH_POWER, ROB_FX, ROB_GUNS} from '../robotron.data.ts';
import {isRobType, robEnemy, robState, type RobotronState} from '../play/robotron-state.ts';
import {ROB_KEYS, ROB_SHARED} from '../robotron-tuning.ts';

const OVERDRIVE = 1.55;

// The fire hook. No firing while a wave warms up or between waves; the pulse rifle is the room's own blaster.
export function robFire(s: Sim, p: Player, angle: number): boolean {
  const r = robState(s);
  if (!r) return false;
  if (r.stage !== 'wave' || r.ready > 0) return true;
  if (p.vehicle || p.weapon !== 'blaster') return false;
  const rate = bonusFactor(s, p, 'rate') * tune(s, ROB_SHARED.playerFireRate);
  p.fireT = tune(s, ROB_KEYS.blasterInterval) / Math.max(0.01, rate);
  const speed = tune(s, ROB_KEYS.blasterSpeed), cx = cos(angle), cy = sin(angle);
  const damage = tune(s, ROB_KEYS.blasterDamage) * playerPower(s, p);
  const b = addBullet(s, {owner: p.pid, x: p.x + cx * 12, y: p.y + cy * 12, vx: cx * speed, vy: cy * speed, angle,
    type: 'pulse', weapon: 'blaster', t: 1.3, r: 3, damage});
  if (b) { b.px = p.x; b.py = p.y; }
  p.aim = angle;
  p.stats.shots++;
  s.w.team.shots++;
  sound(s, 'shot');
  return true;
}

// The playerTick hook: overdrive makes any gun cycle 1.55 times as fast.
export function robPlayerTick(s: Sim, p: Player): void {
  const r = robState(s);
  if (r && r.overdrive > 0 && p.fireT > 0) p.fireT = Math.max(0, p.fireT - s.dt * (OVERDRIVE - 1));
}

// The action hook (T, gamepad Y, the EMP button): clears enemy shots, stuns every robot, frees captives and converted
// humans, and deals EMP damage (Hulks are only stunned). Rescues recharge it. Returns whether it fired.
export function robEMP(s: Sim, p: Player): boolean {
  const r = robState(s);
  if (!r || p.rollT > 0 || !isAlive(p) || s.w.phase !== 'combat' || r.stage !== 'wave' || r.ready > 0) return false;
  if (r.empCD > 0) return false;
  const infinite = tune(s, ROB_SHARED.infiniteAbility);
  if (r.emp <= 0 && !infinite) {
    const count = Math.max(1, tune(s, ROB_KEYS.rescuesPerEMP) - r.charge);
    robNotice(s, r, lineRef('room.robotron.save_to_charge', {count}), 2);
    return false;
  }
  if (!infinite) r.emp--;
  r.empCD = 0.6;
  r.empUsed++;
  s.w.shots.length = 0;
  s.w.hazards.length = 0;
  robRing(s, p.x, p.y, ROB_FX.emp, 1000, 0.75);
  const stun = tune(s, ROB_KEYS.empStun), dmg = tune(s, ROB_KEYS.empDamage);
  for (const e of s.w.enemies) {
    if (e.dead) continue;
    robEnemy(e).stun = stun;
    e.burnT = 0;
    if (e.type === 'rProg' && robEnemy(e).human) empKillProg(s, r, e, p);
    else if (e.type !== 'rHulk') damageEnemy(s, e, dmg, {noDrop: true, kind: 'robotEMP', owner: p.pid});
  }
  for (const h of r.humans) { h.progress = 0; h.captor = 0; }
  robNotice(s, r, lineRef('room.robotron.emp'), 2);
  shake(s, 3);
  sound(s, 'shield');
  return true;
}

// A Prog holding a human always falls to the EMP, even while it materialises, and its human walks free.
function empKillProg(s: Sim, r: RobotronState, e: Enemy, p: Player): void {
  e.dead = true;
  e.killedBy = 'robotEMP';
  e.creditPid = p.pid;
  creditEnemy(s, e);
  robDeath(s, r, e, true);
}

// The damageEnemy hook: robots are immune while materialising and between waves; Hulks are pushed, never hurt.
export function robDamageFilter(s: Sim, e: Enemy, dmg: number, kind: string, owner: number): number | null {
  const r = robState(s);
  if (!r || !isRobType(e.type)) return dmg;
  if (e.spawn > 0 || r.ready > 0 || r.stage !== 'wave') return null;
  if (e.type !== 'rHulk') return dmg;
  const m = robEnemy(e), push = tune(s, ROB_KEYS.hulkPush);
  const q = s.w.players[owner] ?? s.w.players[0];
  const n = q ? norm(e.x - q.x, e.y - q.y) : {x: 0, y: 0};
  e.burnT = 0;
  e.burnDmg = 0;
  e.hit = 0.09;
  m.dx = clamp(m.dx + n.x * push, -210, 210);
  m.dy = clamp(m.dy + n.y * push, -210, 210);
  if (kind === 'nuke') m.stun = Math.max(m.stun, tune(s, ROB_KEYS.empStun));
  return null;
}

// The shootable hook: player shots pass through robots that are still materialising.
export function robShootable(s: Sim, e: Enemy): boolean {
  return !(robState(s) && isRobType(e.type) && e.spawn > 0);
}

// The enemyDeath hook: a burst in the robot's colour, a Prog frees its human, a Brain lets its captives go, and
// sometimes a drop (never from electrodes or EMP kills). True: handled. (The shared kill has already rolled the
// invulnerability star every enemy gets.)
export function robEnemyDeath(s: Sim, e: Enemy, noDrop: boolean): boolean {
  const r = robState(s);
  if (!r || !isRobType(e.type)) return false;
  robDeath(s, r, e, noDrop);
  return true;
}

function robDeath(s: Sim, r: RobotronState, e: Enemy, noDrop: boolean): void {
  robBurst(s, r, e.x, e.y, ROB_COLORS[e.type] ?? ROB_FX.death, ROB_DEATH_POWER[e.type] ?? 1.2);
  if (e.type === 'rProg') robRestore(s, r, e);
  if (e.type === 'rBrain') robRelease(r, e);
  if (noDrop || e.type === 'rElectrode') return;
  const n = rand(s, 'robotron-drops');
  if (n < 0.018) spawnPickup(s, randPick(s, 'robotron-drops', ROB_GUNS), e.x, e.y, 25);
  else if (n < 0.04) spawnPickup(s, 'shield', e.x, e.y, 25);
  else if (n < 0.12) spawnPickup(s, 'cash', e.x, e.y, 22);
}

// The playerDeath hook: a lost life breaks the rescue chain.
export function robPlayerDeath(s: Sim, _p: Player): void {
  const r = robState(s);
  if (r) r.chain = 0;
}

// The safeSpot hook (respawns): the nearest point to the shared safest spot (itself, then rings of 60, 120 and 180)
// with room around it, so nobody comes back inside a robot formation.
export function robSafeSpotFor(s: Sim, _p: Player, spot: Vec): Vec {
  let best = clampSpot(spot), bestD = clearance(s, best);
  if (bestD >= 110) return best;
  for (let ring = 1; ring <= 3; ring++) {
    for (let i = 0; i < 12; i++) {
      const a = i * PI / 6, v = clampSpot({x: spot.x + cos(a) * 60 * ring, y: spot.y + sin(a) * 60 * ring});
      const d = clearance(s, v);
      if (d >= 110) return v;
      if (d > bestD) { best = v; bestD = d; }
    }
  }
  return best;
}

const clampSpot = (v: Vec): Vec => ({x: clamp(v.x, BOUNDS.l + 30, BOUNDS.r - 30), y: clamp(v.y, BOUNDS.t + 30,
  BOUNDS.b - 30)});

function clearance(s: Sim, v: Vec): number {
  let d = Infinity;
  for (const e of s.w.enemies) if (!e.dead) d = Math.min(d, dist(v, e) - e.r);
  return d;
}
