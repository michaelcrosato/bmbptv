import { BOUNDS, TAU } from '../../core/constants.js';
import { clamp, dist, money, norm, rnd } from '../../core/math.js';
import { simRandom } from '../../core/random.js';
import { R_SPECS, R_WAVES } from './data.js';
import { R_COLORS, rBurst, rLocal, rRing } from './render.js';
import { rLiving, rNotice, rRestore, rSafeSpot, rState } from './room.js';
import { audio } from '../../audio/audio.js';
import { dv } from '../../game/415-dev-tools-b.js';
import { addScore } from '../../net/dispatch.js';
import { coop } from '../../net/state.js';
import { AX, AY } from '../../sim/adaptive.js';
import { roomRecord } from '../../sim/circuit.js';
import { floatText } from '../../sim/effects.js';
import { spawnEnemy } from '../../sim/enemies.js';
import { buildGrid, nearby } from '../../sim/grid.js';
import { spawnPickup } from '../../sim/pickups.js';
import { hurtPlayer } from '../../sim/player.js';
import { checkSecret } from '../../sim/secrets.js';
import { setPhase, world } from '../../sim/state.js';
import { randomGun } from '../../sim/weapons.js';
import { announce } from '../../ui/overlays.js';
/** @typedef {import('./room.js').RobotronHuman} RobotronHuman */
/** @param {{ type: string }} e */
export function isREnemy(e) {
  return !!R_SPECS[e.type];
}
/** @param {Enemy} e */
export function rInitEnemy(e) {
  e.rAge = 0;
  e.rStun = 0;
  e.rDX = 0;
  e.rDY = 0;
  e.rMade = 0;
  e.rSpawnT = dv('rob.factoryGap');
  e.rTarget = 0;
  e.rHuman = null;
  e.shootT = rnd(0.8, 1.8);
}
/**
 * @param {string} type
 * @param {Point | null} [spot]
 * @param {number | null} [warmup] seconds of spawn warning (default rob.spawnWarning)
 */
export function rSpawn(type, spot = null, warmup = null, pl = world.p) {
  if (!rState() || !R_SPECS[type] || world.enemies.filter((e) => !e.dead).length >= dv('rob.enemyCap')) return null;
  const v = spot || rSafeSpot(R_SPECS[type][2], undefined, pl);
  const e = spawnEnemy(type, 0, undefined, undefined, pl);
  e.x = clamp(v.x, BOUNDS.l, BOUNDS.r);
  e.y = clamp(v.y, BOUNDS.t + e.r, BOUNDS.b - e.r);
  e.spawn = warmup ?? dv('rob.spawnWarning');
  return e;
}
/**
 * @param {Point | null} [spot]
 * @param {number | null} [style]
 */
export function rHuman(spot = null, style = null) {
  const r = rState();
  if (!r || r.humans.length >= 60) return null;
  const v = spot || rSafeSpot(11, false);
  const h = {
    id: ++r.serial,
    x: v.x,
    y: v.y,
    style: style ?? r.serial % 3,
    status: 'alive',
    angle: rnd(0, TAU),
    turnT: rnd(0.3, 1.5),
    captor: 0,
    progress: 0,
    walk: rnd(0, 6),
    safeT: 1.8,
  };
  r.humans.push(h);
  r.total++;
  r.waveTotal++;
  return h;
}
/** @param {number} number */
export function rWave(number) {
  const r = rState();
  if (!r) return;
  number = clamp(Math.floor(number), 1, 5);
  r.wave = number;
  r.stage = 'wave';
  r.ready = dv('rob.spawnWarning') + 0.35;
  r.chain = 0;
  r.waveSaved = 0;
  r.waveLost = 0;
  r.waveTotal = 0;
  r.humans = [];
  r.supplyT = dv('rob.supplyGap');
  r.overdrive = 0;
  setPhase('combat');
  world.state.phaseT = 0;
  world.state.chain = 0;
  world.state.chainT = 0;
  world.state.mult = 1;
  world.enemies = [];
  world.enemyBullets = [];
  world.bullets = [];
  world.hazards = [];
  world.flames = [];
  world.shotLines = [];
  world.pickups = [];
  rLocal.bits = [];
  for (const q of rLiving()) q.invuln = Math.max(q.invuln, r.ready + 0.6);
  const cfg = R_WAVES[number - 1],
    humans = clamp(Math.round(cfg.humans * dv('rob.humans')), 0, 40);
  // Place people first. Full robot formations appear around the living players.
  for (let i = 0; i < humans; i++) rHuman();
  for (const [type, count] of Object.entries(cfg.types)) {
    if (type === 'rElectrode' && !dv('rob.electrodes')) continue;
    const n = Math.round(count * dv('rob.waveSize'));
    for (let i = 0; i < n; i++) rSpawn(type, null, r.ready);
  }
  if (dv('spawn.supplies')) {
    const q = rLiving()[0] || world.p;
    if (number === 1)
      spawnPickup('invulnerability', clamp(q.x + 73, AX(140), AX(820)), clamp(q.y + 42, AY(125), AY(430)), 30);
    else spawnPickup(dv('room.robotron.gun'), AX(480), AY(350), 35);
  }
  buildGrid();
  rNotice(cfg.hint, 6);
  announce('WAVE ' + number + ' / ' + cfg.name, cfg.hint, '', 1.9, 'ROBOTRON / LAST HUMAN');
  audio.play('go');
}
/** @param {RobotronHuman} h */
export function rRescue(h, q = world.p) {
  const r = rState();
  if (!r || h.status !== 'alive' || q.deadT > 0 || !rLiving().includes(q)) return false;
  h.status = 'saved';
  h.captor = 0;
  h.progress = 0;
  r.rescued++;
  r.waveSaved++;
  r.chain++;
  r.bestChain = Math.max(r.bestChain, r.chain);
  const value = dv('rob.rescueValue') * Math.min(r.chain, 5);
  addScore(value);
  roomRecord().rSaved = (roomRecord().rSaved || 0) + 1;
  r.charge++;
  if (r.charge >= dv('rob.rescuesPerEMP')) {
    r.charge = 0;
    r.emp = Math.min(dv('rob.empCap'), r.emp + 1);
    r.overdrive = dv('rob.overdriveSeconds');
    rNotice('RESCUE POWER / EMP CHARGED / RAPID FIRE', 3);
    audio.play('power');
  } else
    rNotice(
      'HUMAN SAVED / ' + money(value) + ' / NEXT ' + money(dv('rob.rescueValue') * Math.min(r.chain + 1, 5)),
      2.1,
    );
  rBurst(h.x, h.y, '#a9fff4', 1.2);
  rRing(h.x, h.y, '#a9fff4', 75, 0.5);
  floatText('SAVED ' + money(value), h.x, h.y - 23, '#b6fff1', 1.1);
  audio.play('cash');
  checkSecret();
  return true;
}
/**
 * @param {RobotronHuman} h
 * @param {Enemy} e
 */
export function rConvert(h, e, pl = world.p) {
  const r = rState();
  if (!r || h.status !== 'alive') return false;
  // A full arena cannot swallow a human without creating its recoverable enemy.
  const prog = rSpawn('rProg', { x: h.x, y: h.y }, 0.7, pl);
  if (!prog) {
    h.progress = 0.95;
    return false;
  }
  prog.rHuman = h.id;
  h.status = 'converted';
  h.captor = 0;
  h.progress = 0;
  r.converted++;
  e.rTarget = 0;
  rBurst(h.x, h.y, '#ff76cd', 1.3);
  rRing(h.x, h.y, '#ff76cd', 55, 0.4);
  rNotice('HUMAN CONVERTED / DESTROY THE PROG TO FREE THEM', 3, pl);
  audio.play('warning');
  return true;
}
/**
 * @param {Enemy} e
 * @param {number} damage
 * @param {string} kind
 * @param {number} owner
 */
export function rDamageFilter(e, damage, kind, owner, pl = world.p) {
  const r = rState();
  if (!r || !isREnemy(e)) return false;
  if (e.spawn > 0 || r.ready > 0 || r.stage !== 'wave') return true;
  if (e.type !== 'rHulk') return false;
  e.burnT = 0;
  e.burnDmg = 0;
  e.hit = 0.09;
  const q = (coop.running ? coop.players : [pl]).find((q) => (q.pid ?? 0) === owner) || pl,
    n = norm(e.x - q.x, e.y - q.y);
  e.rDX = clamp((e.rDX || 0) + n.x * dv('rob.hulkPush'), -210, 210);
  e.rDY = clamp((e.rDY || 0) + n.y * dv('rob.hulkPush'), -210, 210);
  if (kind === 'nuke') e.rStun = Math.max(e.rStun, dv('rob.empStun'));
  return true;
}
/**
 * @param {Enemy} e
 * @param {boolean} noDrop
 */
export function rEnemyDeath(e, noDrop) {
  rBurst(e.x, e.y, R_COLORS[e.type] || '#b2fff6', e.type === 'rBrain' ? 2 : e.type === 'rGrunt' ? 0.8 : 1.2);
  if (e.type === 'rProg') rRestore(e);
  if (e.type === 'rBrain') {
    for (const h of rState().humans)
      if (h.captor === e.id) {
        h.captor = 0;
        h.progress = 0;
      }
  }
  if (noDrop || e.type === 'rElectrode') return;
  const n = simRandom();
  if (n < 0.018) spawnPickup(randomGun(), e.x, e.y, 25);
  else if (n < 0.04) spawnPickup('shield', e.x, e.y, 25);
  else if (n < 0.12) spawnPickup('cash', e.x, e.y, 22);
}
/**
 * @param {Enemy} e
 * @param {number} angle
 */
export function rEmit(e, angle, type = 'rSpark') {
  if (!dv('enemy.fire') || world.enemyBullets.length >= 150) return;
  const speed =
    (type === 'rShell' ? dv('rob.shellSpeed') : type === 'rCruise' ? dv('rob.cruiseSpeed') : dv('rob.sparkSpeed')) *
    dv('enemy.bulletSpeed') *
    dv('enemy.' + e.type + '.bulletSpeed', 1);
  world.enemyBullets.push({
    x: e.x,
    y: e.y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    t: type === 'rCruise' ? 5 : 6,
    r: type === 'rShell' ? 5 : 4,
    type,
    dead: false,
    rAge: 0,
    rBounces: 0,
    rSpeed: speed,
  });
}
/**
 * @param {Enemy} e
 * @param {number} dt
 */
export function rEnemyUpdate(e, dt, pl = world.p) {
  const r = rState();
  if (!r || r.stage !== 'wave' || r.ready > 0 || e.spawn > 0) return;
  e.rAge += dt;
  e.rStun = Math.max(0, (e.rStun || 0) - dt);
  if (e.rDX || e.rDY) {
    e.x = clamp(e.x + e.rDX * dt, BOUNDS.l, BOUNDS.r);
    e.y = clamp(e.y + e.rDY * dt, BOUNDS.t, BOUNDS.b);
    e.rDX *= Math.exp(-dt * 7);
    e.rDY *= Math.exp(-dt * 7);
  }
  if (e.rStun > 0) return;
  const live = rLiving(pl);
  if (!live.length) return;
  const gunTarget = live.reduce((a, q) => (dist(e, q) < dist(e, a) ? q : a), live[0]);
  let target = gunTarget;
  let vx = 0,
    vy = 0,
    speed = e.speed,
    angle = Math.atan2(target.y - e.y, target.x - e.x),
    distance = dist(e, target);
  if (e.type === 'rElectrode') {
    for (const q of live)
      if (dist(e, q) < e.r + q.r - 2) {
        hurtPlayer(q, pl);
      }
    for (const g of nearby(e.x, e.y))
      if (g !== e && !g.dead && g.type === 'rGrunt' && g.spawn <= 0 && dist(g, e) < g.r + e.r) {
        g.dead = true;
        e.dead = true;
        rBurst(e.x, e.y, '#ff8860', 1.1);
        break;
      }
    return;
  }
  if (e.type === 'rHulk' || e.type === 'rBrain') {
    const victims = r.humans.filter((/** @type {RobotronHuman} */ h) => h.status === 'alive');
    let h = victims.find((/** @type {RobotronHuman} */ h) => h.id === e.rTarget);
    if (!h && victims.length)
      h = victims.reduce(
        (/** @type {RobotronHuman} */ a, /** @type {RobotronHuman} */ h) => (dist(e, h) < dist(e, a) ? h : a),
        victims[0],
      );
    if (h) {
      target = h;
      e.rTarget = h.id;
      distance = dist(e, h);
      angle = Math.atan2(h.y - e.y, h.x - e.x);
    }
    if (e.type === 'rBrain' && h && distance < dv('rob.captureRange')) {
      speed = 0;
      if (!h.captor || h.captor === e.id) {
        h.captor = e.id;
        h.progress = Math.min(1, h.progress + dt / dv('rob.convertSeconds'));
        if (h.progress >= 1) rConvert(h, e, pl);
      }
    }
    if (e.type === 'rHulk' && h && distance < e.r + 9 && h.safeT <= 0 && dv('rob.humansVulnerable')) {
      h.status = 'lost';
      h.captor = 0;
      h.progress = 0;
      r.lost++;
      r.waveLost++;
      r.chain = 0;
      rBurst(h.x, h.y, '#f5bc72', 0.7);
      rNotice('HUMAN LOST / PUSH HULKS AWAY FROM PEOPLE', 2, pl);
      floatText('LOST', h.x, h.y - 20, '#ff8476', 1);
    }
  }
  if (e.type === 'rSphere' || e.type === 'rQuark') {
    angle = e.seed + Math.sin(e.rAge * 0.6) * 1.3;
    speed *= 0.7;
    e.rSpawnT -= dt * dv('rob.factoryRate') * dv('spawn.rate');
    if (e.rSpawnT <= 0 && !dv('spawn.stop') && !r.spawnStopped && e.rMade < dv('rob.factoryLimit')) {
      const pos = { x: clamp(e.x + rnd(-26, 26), AX(90), AX(870)), y: clamp(e.y + rnd(-26, 26), AY(98), AY(464)) },
        child = rSpawn(e.type === 'rSphere' ? 'rEnforcer' : 'rTank', pos, 1, pl);
      if (child) {
        e.rMade++;
        rBurst(e.x, e.y, R_COLORS[e.type], 0.7);
      }
      e.rSpawnT = dv('rob.factoryGap');
    }
  }
  if (e.type === 'rEnforcer') {
    angle += distance < 170 ? Math.PI * 0.68 : distance < 300 ? Math.PI * 0.42 * Math.sign(Math.sin(e.seed) || 1) : 0;
    speed *= 0.8 + Math.sin(e.rAge * 3 + e.seed) * 0.2;
  }
  if (e.type === 'rTank' && distance < 220) angle += Math.PI / 2;
  if (e.type === 'rGrunt') angle += Math.sin(e.rAge * 2 + e.seed) * 0.055;
  if (e.type === 'rProg') angle += Math.sin(e.rAge * 5 + e.seed) * 0.25;
  vx = Math.cos(angle) * speed;
  vy = Math.sin(angle) * speed;
  e.aim = Math.atan2(target.y - e.y, target.x - e.x);
  if (e.type === 'rEnforcer' || e.type === 'rBrain' || e.type === 'rTank') {
    const factor = dv('enemy.frequency') * dv('enemy.' + e.type + '.frequency', 1) * dv('rob.fireRate');
    e.shootT -= dt * factor;
    e.tell = e.shootT < 0.38 ? Math.max(0.01, e.shootT) : 0;
    if (e.shootT <= 0) {
      const aim = Math.atan2(gunTarget.y - e.y, gunTarget.x - e.x);
      rEmit(e, aim, e.type === 'rBrain' ? 'rCruise' : e.type === 'rTank' ? 'rShell' : 'rSpark');
      e.shootT =
        e.type === 'rBrain' ? dv('rob.brainFire') : e.type === 'rTank' ? dv('rob.tankFire') : dv('rob.enforcerFire');
    }
  }
  let sx = 0,
    sy = 0;
  for (const other of nearby(e.x, e.y)) {
    if (other === e || other.dead || other.type === 'rElectrode') continue;
    const dx = e.x - other.x,
      dy = e.y - other.y,
      d = Math.hypot(dx, dy),
      min = e.r + other.r;
    if (d > 0.01 && d < min) {
      const push = ((min - d) / min) * 48;
      sx += (dx / d) * push;
      sy += (dy / d) * push;
    }
  }
  e.x = clamp(e.x + (vx + sx) * dt, BOUNDS.l, BOUNDS.r);
  e.y = clamp(e.y + (vy + sy) * dt, BOUNDS.t, BOUNDS.b);
  for (const q of live)
    if (dist(e, q) < e.r + q.r - 2) {
      hurtPlayer(q, pl);
    }
}
