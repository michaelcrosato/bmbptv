import { BOUNDS, TAU } from '../../core/constants.js';
import { $, ctx } from '../../core/dom.js';
import { R_SPECS, R_WAVES } from './data.js';
import { clamp, coop, dist, irnd, money, norm, rnd, settings, simRandom } from '../../game/010-core.js';
import { setPhase, world } from '../../game/018-state.js';
import { audio } from '../../game/020-audio.js';
import { line, makeSprite, rect } from '../../game/030-font-sprites-prizes.js';
import { bonusValue } from '../../game/040-weapons-perks.js';
import { randomGun } from '../../game/070-vehicles-sponsors-host.js';
import { announce, floatText } from '../../game/080-camera-combat-a.js';
import { clearWave, spawnEnemy } from '../../game/085-camera-combat-b.js';
import { damageEnemy, hurtPlayer, spawnPickup } from '../../game/090-pickups-damage.js';
import { arcadeInputBlocked } from '../../game/110-secrets-arcade-stage.js';
import { roomRecord } from '../../game/165-rooms-blueprints-b.js';
import { checkSecret } from '../../game/170-rooms-blueprints-2.js';
import { creditEnemy } from '../../game/190-combat-systems.js';
import { buildGrid, nearby, rocketBlast, splash } from '../../game/200-player-enemies.js';
import { coopLiving } from '../../game/240-coop-base.js';
import { coopEvent } from '../../game/250-coop-net-1.js';
import { coopAction } from '../../game/265-coop-net-b.js';
import { recordBump } from '../../game/280-records.js';
import { addScore } from '../../game/290-coop-sim.js';
import { dv } from '../../game/415-dev-tools-b.js';
import { AX, AY } from '../../game/460-adaptive-geometry.js';
export const R_COLORS = {
  rGrunt: '#ff493e',
  rHulk: '#53ff76',
  rSphere: '#ff71ed',
  rEnforcer: '#ffbe50',
  rBrain: '#d880ff',
  rProg: '#ff738f',
  rQuark: '#77e4ff',
  rTank: '#688fff',
  rElectrode: '#ee5662',
};
export const rLocal = { bits: [], rings: [], pad: false, sprites: new Map() };
export function isRobotron() {
  return world.room === 'robotron';
}
export function rState() {
  return isRobotron() ? world.state.robotron : null;
}
export function isREnemy(e) {
  return !!R_SPECS[e.type];
}
export function rLiving(pl = world.p) {
  return coop.running ? coopLiving(pl) : pl.deadT <= 0 && pl.lives > 0 ? [pl] : [];
}
export function rActiveCount() {
  let n = 0;
  for (const e of world.enemies) if (!e.dead && !e.claimable && e.type !== 'rHulk' && e.type !== 'rElectrode') n++;
  return n;
}
export function rNotice(text, seconds = 3, pl = world.p) {
  const r = rState();
  if (!r) return;
  r.notice = text;
  r.noticeT = seconds;
  if (!coop.running || pl.pid === coop.myId) $('a11yStatus').textContent = text;
}
export function rInit(returning = false) {
  world.state.robotron = {
    stage: returning ? 'clear' : 'wave',
    wave: 1,
    time: 0,
    ready: 0,
    breakT: 0,
    humans: [],
    serial: 0,
    rescued: 0,
    lost: 0,
    missed: 0,
    converted: 0,
    recovered: 0,
    total: 0,
    chain: 0,
    bestChain: 0,
    waveSaved: 0,
    waveLost: 0,
    waveTotal: 0,
    history: [],
    emp: Math.min(dv('rob.empCap'), dv('rob.startEMP')),
    charge: 0,
    empCD: 0,
    empUsed: 0,
    overdrive: 0,
    supplyT: 12,
    notice: 'SAVE THE HUMANS / SURVIVE THE MACHINES',
    noticeT: 5,
    shotDown: 0,
  };
  rLocal.bits = [];
  rLocal.rings = [];
  if (returning) {
    const saved = roomRecord().rSummary;
    if (saved)
      Object.assign(world.state.robotron, JSON.parse(JSON.stringify(saved)), {
        stage: 'clear',
        humans: [],
        ready: 0,
        overdrive: 0,
      });
    else world.state.robotron.rescued = roomRecord().rSaved || 0;
    world.state.robotron.notice = 'HUMANITY SURVIVES / USE AN OPEN EXIT';
    world.state.robotron.noticeT = 12;
  }
}
export function rStart() {
  rInit();
  setPhase('combat');
  world.state.phaseT = 0;
  world.state.encounter = null;
  world.state.giftChosen = false;
  (coop.running ? coop.players : [world.p]).forEach((q, i) => {
    q.x = AX(480) + (i - 1.5) * 27;
    q.y = AY(290);
  });
  rWave(Number(dv('rob.startWave')));
}
export function rSafeSpot(radius = 12, avoidHumans = true, pl = world.p) {
  const players = rLiving(pl);
  let best = { x: AX(130), y: AY(120) },
    rating = -Infinity;
  for (let i = 0; i < 100; i++) {
    const v = {
      x: rnd(BOUNDS.l + radius + 8, BOUNDS.r - radius - 8),
      y: rnd(BOUNDS.t + radius + 8, BOUNDS.b - radius - 8),
    };
    let score = 500;
    for (const q of players) score = Math.min(score, dist(v, q) - dv('rob.safeRadius') - radius);
    for (const e of world.enemies) if (!e.dead) score = Math.min(score, dist(v, e) - e.r - radius - 8);
    if (avoidHumans)
      for (const h of rState()?.humans || [])
        if (h.status === 'alive') score = Math.min(score, dist(v, h) - radius - 28);
    if (score > rating) {
      rating = score;
      best = v;
    }
    if (score >= 0) return v;
  }
  return best;
}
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
export function rSpawn(type, spot = null, warmup = null, pl = world.p) {
  if (!rState() || !R_SPECS[type] || world.enemies.filter((e) => !e.dead).length >= dv('rob.enemyCap')) return null;
  const v = spot || rSafeSpot(R_SPECS[type][2], undefined, pl);
  const e = spawnEnemy(type, 0, undefined, undefined, pl);
  e.x = clamp(v.x, BOUNDS.l, BOUNDS.r);
  e.y = clamp(v.y, BOUNDS.t + e.r, BOUNDS.b - e.r);
  e.spawn = warmup ?? dv('rob.spawnWarning');
  return e;
}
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
export function rRestore(e) {
  const r = rState(),
    h = r?.humans.find((h) => h.id === e.rHuman && h.status === 'converted');
  if (!h) return;
  h.status = 'alive';
  h.x = e.x;
  h.y = e.y;
  h.safeT = 2.2;
  h.progress = 0;
  h.captor = 0;
  r.recovered++;
  e.rHuman = null;
  rBurst(h.x, h.y, '#afffdb', 0.7);
  floatText('HUMAN FREE', h.x, h.y - 23, '#aaffde', 1);
}
export function rEMP() {
  if (arcadeInputBlocked() || world.p.rollT > 0) return false;
  const r = rState();
  if (
    !r ||
    world.state.mode !== 'play' ||
    world.state.phase !== 'combat' ||
    r.stage !== 'wave' ||
    world.p.deadT > 0 ||
    world.p.lives <= 0 ||
    r.ready > 0
  )
    return false;
  if (coop.running && coop.role === 'client') {
    coopAction('robotronEMP');
    return true;
  }
  if (r.empCD > 0) return false;
  if (r.emp <= 0 && !dv('player.infiniteAbility')) {
    rNotice('SAVE ' + (dv('rob.rescuesPerEMP') - r.charge) + ' HUMANS TO CHARGE AN EMP', 2);
    return false;
  }
  if (!dv('player.infiniteAbility')) r.emp--;
  r.empCD = 0.6;
  r.empUsed++;
  world.enemyBullets = [];
  world.hazards = [];
  rRing(world.p.x, world.p.y, '#9efffb', 1000, 0.75, false);
  coopEvent('rEMP', { x: world.p.x, y: world.p.y });
  for (const e of [...world.enemies])
    if (!e.dead) {
      e.rStun = dv('rob.empStun');
      e.burnT = 0;
      if (e.type === 'rProg' && e.rHuman) {
        e.dead = true;
        creditEnemy(e);
        rRestore(e);
      } else if (e.type !== 'rHulk') damageEnemy(e, dv('rob.empDamage'), true, 'robotEMP');
    }
  for (const h of r.humans) {
    h.progress = 0;
    h.captor = 0;
  }
  rNotice('EMP / SHOTS CLEARED / MACHINES STOPPED', 2);
  world.state.shake = Math.max(world.state.shake, 3);
  audio.play('shield');
  return true;
}
export function rRing(x, y, color, radius = 80, life = 0.4, send = true) {
  rLocal.rings.push({ x, y, color, radius, t: life, max: life });
  if (rLocal.rings.length > 24) rLocal.rings.shift();
  if (send) coopEvent('rRing', { x, y, color, radius, life });
}
export function rBurst(x, y, color, power = 1, send = true) {
  const count = Math.round((settings.fx ? 20 : 5) * power * dv('rob.particles'));
  for (let i = 0; i < count; i++) {
    const angle = rnd(0, TAU),
      v = rnd(38, 210) * Math.sqrt(power),
      life = rnd(0.22, 0.58);
    rLocal.bits.push({
      x,
      y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v,
      t: life,
      max: life,
      size: irnd(1, 3),
      color,
    });
  }
  const cap = dv('rob.particleCap');
  if (rLocal.bits.length > cap) rLocal.bits.splice(0, rLocal.bits.length - cap);
  if (power >= 1.1) rRing(x, y, color, 25 + power * 13, 0.22 + power * 0.1, false);
  if (send) coopEvent('rBurst', { x, y, color, power });
}
export function rFX(dt) {
  for (const b of rLocal.bits) {
    b.t -= dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.vx *= 0.975;
    b.vy *= 0.975;
  }
  rLocal.bits = rLocal.bits.filter((b) => b.t > 0);
  for (const b of rLocal.rings) b.t -= dt;
  rLocal.rings = rLocal.rings.filter((b) => b.t > 0);
}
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
    const victims = r.humans.filter((h) => h.status === 'alive');
    let h = victims.find((h) => h.id === e.rTarget);
    if (!h && victims.length) h = victims.reduce((a, h) => (dist(e, h) < dist(e, a) ? h : a), victims[0]);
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
export function rShotStep(b, dt) {
  if (!isRobotron() || !b.type?.startsWith('r')) return;
  b.rAge = (b.rAge || 0) + dt;
  if (b.type === 'rCruise' && rState().stage === 'wave') {
    const live = rLiving();
    if (live.length) {
      const q = live.reduce((a, q) => (dist(q, b) < dist(a, b) ? q : a), live[0]),
        a = Math.atan2(b.vy, b.vx),
        wanted = Math.atan2(q.y - b.y, q.x - b.x) + Math.sin(b.rAge * 8) * 0.32,
        delta = Math.atan2(Math.sin(wanted - a), Math.cos(wanted - a)),
        turn = dv('rob.cruiseTurn') * dt,
        heading = a + clamp(delta, -turn, turn);
      b.vx = Math.cos(heading) * b.rSpeed;
      b.vy = Math.sin(heading) * b.rSpeed;
    }
  }
  if (b.type === 'rShell') {
    let bounced = false;
    if (b.x < BOUNDS.l + b.r) {
      b.x = BOUNDS.l + b.r;
      b.vx = Math.abs(b.vx);
      bounced = true;
    } else if (b.x > BOUNDS.r - b.r) {
      b.x = BOUNDS.r - b.r;
      b.vx = -Math.abs(b.vx);
      bounced = true;
    }
    if (b.y < BOUNDS.t + b.r) {
      b.y = BOUNDS.t + b.r;
      b.vy = Math.abs(b.vy);
      bounced = true;
    } else if (b.y > BOUNDS.b - b.r) {
      b.y = BOUNDS.b - b.r;
      b.vy = -Math.abs(b.vy);
      bounced = true;
    }
    if (bounced) {
      b.rBounces = (b.rBounces || 0) + 1;
      if (b.rBounces > dv('rob.shellBounces')) b.dead = true;
      else rBurst(b.x, b.y, '#87bdff', 0.25, false);
    }
  }
  // Hulks are moving cover. Player shots and EMP can also clear these attacks.
  for (const e of nearby(b.x, b.y))
    if (!e.dead && e.type === 'rHulk' && e.spawn <= 0 && dist(e, b) < e.r + b.r) {
      b.dead = true;
      rBurst(b.x, b.y, '#7bff9e', 0.25, false);
      break;
    }
}
export function rClearShot(b) {
  if (b.dead) return;
  b.dead = true;
  const r = rState();
  if (r) r.shotDown++;
  rBurst(b.x, b.y, '#fff2bd', 0.32, false);
}
export function rBulletContact(b) {
  if (!isRobotron()) return false;
  const vx = b.x - b.px,
    vy = b.y - b.py,
    len2 = vx * vx + vy * vy || 1;
  for (const shot of world.enemyBullets) {
    if (shot.dead) continue;
    const t = clamp(((shot.x - b.px) * vx + (shot.y - b.py) * vy) / len2, 0, 1);
    if (Math.hypot(shot.x - b.px - vx * t, shot.y - b.py - vy * t) < shot.r + b.r + 2) {
      rClearShot(shot);
      if (b.type === 'rocket') {
        b.dead = true;
        splash(b.x, b.y, rocketBlast(b), b.damage, b.owner ?? 0);
      } else if (b.type !== 'laser') b.dead = true;
      if (b.dead) return true;
    }
  }
  return false;
}
export function rFire(a, demo = false, pl = world.p) {
  const r = rState();
  if (!r || r.stage !== 'wave' || r.ready > 0) return;
  pl.aim = a;
  pl.fireT =
    dv('rob.blasterInterval') / (1 + bonusValue('rate', pl)) / dv('player.fireRate') / (r.overdrive > 0 ? 1.55 : 1);
  const speed = dv('rob.blasterSpeed'),
    damage = dv('rob.blasterDamage') * (1 + bonusValue('damage', pl)) * dv('player.damage'),
    cx = Math.cos(a),
    cy = Math.sin(a);
  world.bullets.push({
    x: pl.x + cx * 12,
    y: pl.y + cy * 12,
    px: pl.x,
    py: pl.y,
    vx: cx * speed,
    vy: cy * speed,
    angle: a,
    type: 'blaster',
    t: 1.3,
    r: 3,
    damage,
    owner: pl.pid ?? 0,
    hitIds: new Set(),
    dead: false,
  });
  if (!demo) {
    world.state.shots++;
    recordBump('shots', undefined, pl);
  }
  audio.play('shot');
}
export function rFinish() {
  const r = rState();
  if (!r || r.stage === 'clear') return;
  r.stage = 'clear';
  r.ready = 0;
  r.overdrive = 0;
  world.enemies = [];
  world.enemyBullets = [];
  world.hazards = [];
  roomRecord().rSaved = Math.max(roomRecord().rSaved || 0, r.rescued);
  roomRecord().rSummary = {
    wave: r.wave,
    rescued: r.rescued,
    lost: r.lost,
    missed: r.missed,
    total: r.total,
    converted: r.converted,
    recovered: r.recovered,
    empUsed: r.empUsed,
    history: r.history.slice(),
    bestChain: r.bestChain,
    shotDown: r.shotDown,
  };
  checkSecret();
  clearWave();
  rNotice('HUMANITY SURVIVES / ' + r.rescued + ' SAVED / TAKE ONE GIFT', 15);
  rRing(AX(480), AY(280), '#acfff3', 500, 1);
  audio.play('clear');
}
export function rStep(dt) {
  const r = rState();
  if (!r || world.state.phase === 'transition') return;
  r.time += dt;
  r.noticeT = Math.max(0, r.noticeT - dt);
  r.empCD = Math.max(0, r.empCD - dt);
  r.overdrive = Math.max(0, r.overdrive - dt);
  if (world.state.phase !== 'combat' || r.stage === 'clear') return;
  r.ready = Math.max(0, r.ready - dt);
  // Rescue runs on the host once, outside the per-player movement loop.
  const live = rLiving();
  for (const h of r.humans) {
    if (h.status === 'converted' && !world.enemies.some((e) => !e.dead && e.rHuman === h.id)) {
      h.status = 'alive';
      h.safeT = 2.2;
      h.progress = 0;
      h.captor = 0;
      r.recovered++;
    }
    if (h.status !== 'alive') continue;
    h.safeT = Math.max(0, h.safeT - dt);
    const brain = h.captor
      ? world.enemies.find((e) => e.id === h.captor && !e.dead && e.rStun <= 0 && e.spawn <= 0)
      : null;
    if (!brain || dist(h, brain) > dv('rob.captureRange') + 5) {
      h.captor = 0;
      h.progress = Math.max(0, h.progress - dt * 2);
    }
    if (r.ready <= 0 && !dv('sim.freezeAI') && !dv('rob.freezeHumans')) {
      h.turnT -= dt;
      if (h.turnT <= 0) {
        h.turnT = rnd(0.6, 1.8);
        h.angle += rnd(-1.7, 1.7);
      }
      const speed = dv('rob.humanSpeed') * (h.captor ? 0.32 : 1);
      h.x += Math.cos(h.angle) * speed * dt;
      h.y += Math.sin(h.angle) * speed * dt;
      h.walk += dt * 6;
      if (h.x < AX(94) || h.x > AX(866)) {
        h.angle = Math.PI - h.angle;
        h.x = clamp(h.x, AX(94), AX(866));
      }
      if (h.y < AY(105) || h.y > AY(458)) {
        h.angle = -h.angle;
        h.y = clamp(h.y, AY(105), AY(458));
      }
    }
    for (const q of live)
      if (dist(h, q) < dv('rob.rescueRadius') + (q.vehicle ? 9 : 0)) {
        rRescue(h, q);
        break;
      }
  }
  if (!live.length) return;
  if (r.stage === 'rescue') {
    r.breakT = Math.max(0, r.breakT - dt);
    if (r.breakT <= 0) {
      for (const h of r.humans)
        if (h.status === 'alive') {
          h.status = 'missed';
          r.missed++;
        }
      r.history.push({ wave: r.wave, saved: r.waveSaved, lost: r.waveLost, total: r.waveTotal });
      if (dv('rob.loopWave')) rWave(r.wave);
      else if (r.wave >= 5) rFinish();
      else rWave(r.wave + 1);
    }
    return;
  }
  if (r.ready > 0) return;
  if (dv('spawn.supplies')) {
    r.supplyT -= dt;
    if (r.supplyT <= 0) {
      const q = live[0];
      spawnPickup(
        r.wave % 2 ? 'shield' : dv('room.robotron.gun'),
        clamp(q.x + 70, AX(130), AX(830)),
        clamp(q.y + 45, AY(125), AY(440)),
        20,
      );
      r.supplyT = dv('rob.supplyGap');
    }
  }
  if (rActiveCount() === 0) {
    r.stage = 'rescue';
    r.breakT = dv('rob.rescueWindow');
    world.enemyBullets = [];
    world.bullets = [];
    world.hazards = [];
    world.enemies = [];
    for (const q of live) q.invuln = Math.max(q.invuln, 0.8);
    addScore(dv('rob.waveBonus') * r.wave);
    rNotice('WAVE CLEAR / RESCUE THE REMAINING HUMANS', r.breakT);
    rRing(AX(480), AY(280), '#9fffda', 450, 0.65);
    audio.play('clear');
  }
}
// The room uses small, solid pixels, not the Geometry room's vector renderer.
export const R_ART = {
  rGrunt: [
    '....yyyy....',
    '...yyyyyy...',
    '...ykkyky...',
    '....yyyy....',
    '.rrrrrrrrrr.',
    'rrrRRRRRRrrr',
    'yy.RRyyRR.yy',
    'yy.RRRRRR.yy',
    '...rrrrrr...',
    '...rr..rr...',
    '...rr..rr...',
    '..rr....rr..',
    '..rr....rr..',
    '..ww....ww..',
  ],
  rHulk: [
    '.....ffff.....',
    '....ffffff....',
    '....fkkfkf....',
    '.....ffff.....',
    '..gggggggggg..',
    '.ggGGGGGGGGgg.',
    'gggGGGggGGGggg',
    'gg.GGGggGGG.gg',
    'gg.GGGGGGGG.gg',
    'ff.gggggggg.ff',
    '...gggggggg...',
    '...ggg..ggg...',
    '...ggg..ggg...',
    '...ggg..ggg...',
    '..GGGG..GGGG..',
    '..kkkk..kkkk..',
  ],
  rBrain: [
    '....pppppp....',
    '..pPPpPPpPPp..',
    '.pPPppPPppPPp.',
    'pPPpPPppPPpPPp',
    'pPpPpPPpPpPPpp',
    'pPPpPPpPPppPPp',
    '.pPwwPPwwPPp..',
    '...ppPPPPpp...',
    '.....gggg.....',
    '...gGggggGg...',
    '...gGgkkgGg...',
    '....gggggg....',
    '....gg..gg....',
    '...gg....gg...',
    '...ww....ww...',
  ],
  rEnforcer: [
    '......y......',
    '.....yyy.....',
    '.....yyy.....',
    '....ywywy....',
    '....yykyy....',
    '...yyyyyyy...',
    '..yyyyyyyyy..',
    '.yyyyyyyyyyy.',
    '..kkkwwwkkk..',
    '....rrrrr....',
    '.....rrr.....',
    '......r......',
  ],
  rProg: [
    '....rrrr....',
    '...rffffr...',
    '...frkkff...',
    '....ffff....',
    '..rrrrrrrr..',
    '.rrrwwwwrrr.',
    'ff.rrkkrr.ff',
    'ff.rrrrrr.ff',
    '...rrrrrr...',
    '...yy..yy...',
    '...yy..yy...',
    '..yy....yy..',
    '..kk....kk..',
  ],
  rTank: [
    '..bbbbbbbb..',
    '.bBBBBBBBBb.',
    'bbBBwwwwBBbb',
    'bbBBkkkkBBbb',
    'bbBBwwwwBBbb',
    'bbBBBBBBBBbb',
    'bbBBBBBBBBbb',
    'kkbbbbbbbbkk',
    'kkkkkkkkkkkk',
    'kk..kkkk..kk',
  ],
};
export function rSprite(type) {
  let s = rLocal.sprites.get(type);
  if (s) return s;
  const pal = {
    y: '#ffd477',
    k: '#08090f',
    r: '#ff5048',
    R: '#e82d35',
    w: '#fff6d7',
    g: '#3cff68',
    G: '#c2ff88',
    f: '#e6e5c0',
    p: '#a548e4',
    P: '#e4a6ff',
    b: '#477cef',
    B: '#99bcff',
  };
  s = makeSprite(R_ART[type] || R_ART.rGrunt, pal);
  rLocal.sprites.set(type, s);
  return s;
}
export function rText(text, x, y, size = 10, color = '#e9f5ef', align = 'center') {
  ctx.save();
  ctx.font = 'bold ' + size + 'px "Courier New",monospace';
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}
export function rDrawHuman(h) {
  const color = ['#66e6ff', '#ffb4da', '#ffe36a'][h.style % 3],
    walk = Math.sin(h.walk) > 0 ? 1 : -1;
  ctx.save();
  ctx.translate(Math.round(h.x), Math.round(h.y));
  ctx.scale(h.style === 2 ? 1.7 : 1.9, h.style === 2 ? 1.7 : 1.9);
  ctx.globalAlpha = 0.14;
  rect(-9, -11, 18, 26, color);
  ctx.globalAlpha = 1;
  rect(-2, -9, 5, 4, '#fff0c5');
  rect(-3, -10, 6, 2, h.style === 1 ? '#f6de83' : '#ab6c3e');
  rect(1, -8, 1, 1, '#142633');
  rect(-3, -4, 7, 7, color);
  rect(-5, -3, 2, 5, '#ffecc5');
  rect(4, -3, 2, 5, '#ffecc5');
  if (h.style === 1) {
    rect(-4, 1, 9, 3, color);
  }
  rect(-3, 3, 2, 4 + walk, '#faf1dc');
  rect(2, 3, 2, 4 - walk, '#faf1dc');
  rect(-4, 7 + walk, 3, 1, '#93dce6');
  rect(2, 7 - walk, 3, 1, '#93dce6');
  ctx.restore();
  const captive = h.progress > 0;
  ctx.save();
  ctx.setLineDash(captive ? [] : [2, 4]);
  ctx.strokeStyle = captive ? '#f19fff' : color;
  ctx.lineWidth = 1;
  ctx.strokeRect(h.x - 15, h.y - 22, 30, 41);
  ctx.restore();
  if (captive) {
    rect(h.x - 15, h.y - 29, 30, 4, '#352642');
    rect(h.x - 15, h.y - 29, 30 * h.progress, 4, '#e791ff');
    rText('HELP!', h.x, h.y - 34, 7, '#ffc6ff');
  } else {
    line(h.x - 4, h.y - 28, h.x, h.y - 24, color, 1);
    line(h.x, h.y - 24, h.x + 4, h.y - 28, color, 1);
  }
}
