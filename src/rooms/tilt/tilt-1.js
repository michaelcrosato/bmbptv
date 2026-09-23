import { ARENA_H, ARENA_W, BOUNDS, TAU } from '../../core/constants.js';
import { $, ctx } from '../../core/dom.js';
import { tAssaultInit, tAssaultStep, tEngineUpdate } from './assault.js';
import { T_BUMPERS, T_SPECS, T_TARGETS } from './data.js';
import { clamp, coop, dist, norm, rnd, settings, simRandom } from '../../game/010-core.js';
import { setPhase, world } from '../../game/018-state.js';
import { audio } from '../../game/020-audio.js';
import { ellipse, line, rect, ring } from '../../game/030-font-sprites-prizes.js';
import { announce, floatDamage, floatText, spark, upright } from '../../game/080-camera-combat-a.js';
import { clearWave, spawnEnemy } from '../../game/085-camera-combat-b.js';
import { damageEnemy, spawnPickup } from '../../game/090-pickups-damage.js';
import { arcadeInputBlocked } from '../../game/110-secrets-arcade-stage.js';
import { roomRecord } from '../../game/165-rooms-blueprints-b.js';
import { creditEnemy } from '../../game/190-combat-systems.js';
import { nearby } from '../../game/200-player-enemies.js';
import { coopLiving } from '../../game/240-coop-base.js';
import { coopEvent } from '../../game/250-coop-net-1.js';
import { coopAction } from '../../game/265-coop-net-b.js';
import { addScore, hitPlayer } from '../../game/290-coop-sim.js';
import { dev, dv } from '../../game/415-dev-tools-b.js';
import { AX, AY } from '../../game/460-adaptive-geometry.js';
export const T_COLORS = ['#f3b857', '#78ead3', '#ec8b94'];
export const tLocal = { fx: [], trails: new Map(), pad: false, canvas: null, bumperFlash: [0, 0, 0], hitHint: 0 };
export function isTilt() {
  return world.room === 'tilt';
}
export function tState() {
  return isTilt() ? world.state.tilt : null;
}
export function isTEnemy(e) {
  return !!T_SPECS[e.type];
}
export function tInitEnemy(e) {
  e.tAge = 0;
  e.tPhase = 1;
  e.tOpen = false;
  e.tPause = 0;
  e.tCarry = false;
  e.tTell = 0;
  e.tAttack = 0;
  e.shootT = 2.2;
}
export function tInit(returning = false) {
  world.state.tilt = {
    time: 0,
    stage: returning ? 'clear' : 'banks',
    targets: T_TARGETS.map(() => returning),
    banks: [returning, returning, returning],
    balls: [],
    serial: 0,
    spawnT: 3,
    serveT: 0.8,
    supplyT: 13,
    multiT: 0,
    heat: 0,
    lockT: 0,
    flipper: 0,
    drains: 0,
    combo: 0,
    comboT: 0,
    notice: 'SHOOT STEEL BALLS / T: CATCH + LAUNCH',
    noticeT: 7,
  };
  tLocal.hitHint = 0;
  tLocal.fx = [];
  tLocal.trails.clear();
  tLocal.bumperFlash = [0, 0, 0];
  for (const q of coop.running ? coop.players : [world.p]) {
    q.tMagnetCD = 0;
  }
  tState().assault = tAssaultInit(returning);
}
export function tStart() {
  tInit();
  setPhase('combat');
  world.state.phaseT = 0;
  world.state.encounter = null;
  world.state.giftChosen = false;
  const players = coop.running ? coop.players : [world.p];
  players.forEach((q, i) => {
    q.x = AX(480) + (i - 1) * 32;
    q.y = AY(403);
    q.invuln = Math.max(q.invuln, 3);
  });
  const first = tServe(AX(474), AY(390));
  if (first) {
    first.held = players[0].pid ?? 0;
    first.holdT = 7;
  }
  spawnPickup('invulnerability', AX(255), AY(389), 40);
  spawnPickup(dv('room.tilt.gun'), AX(705), AY(389), 40);
  if (dv('tilt.startStage') === 'boss') tSkipBoss();
  else if (dv('tilt.startStage') === 'multiball') {
    tState().targets.fill(true);
    tState().banks.fill(true);
    tMultiball();
  }
  audio.play('go');
  {
    const t = tState();
    if (dev.active && dv('tilt.startStage') === 'multiball') {
      t.assault = tAssaultInit(true);
      tMultiball();
    }
    if (t.stage === 'banks') announce('TILT / COIL RUSH', 'Clear three assaults. Break the target banks.', '', 2);
  }
}
export function tNotice(text, time = 3, pl = world.p) {
  const t = tState();
  if (!t) return;
  t.notice = text;
  t.noticeT = time;
  if (!coop.running || pl.pid === coop.myId) $('a11yStatus').textContent = text;
}
export function tBurst(x, y, color = '#f3b857', power = 1, send = true) {
  const count = Math.round((settings.fx ? 20 : 6) * power * dv('tilt.particles'));
  for (let i = 0; i < count; i++) {
    const a = rnd(0, TAU),
      v = rnd(35, 220) * Math.sqrt(power);
    tLocal.fx.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      t: rnd(0.25, 0.7),
      max: 0.7,
      a: rnd(0, TAU),
      spin: rnd(-9, 9),
      size: rnd(1, 3),
      color,
    });
  }
  if (tLocal.fx.length > 400) tLocal.fx.splice(0, tLocal.fx.length - 400);
  if (send) coopEvent('tBurst', { x, y, color, power });
}
export function tFXStep(dt) {
  for (const f of tLocal.fx) {
    f.t -= dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.vy += 65 * dt;
    f.vx *= 0.985;
    f.a += f.spin * dt;
  }
  tLocal.fx = tLocal.fx.filter((f) => f.t > 0);
  tLocal.bumperFlash = tLocal.bumperFlash.map((v) => Math.max(0, v - dt));
  const t = tState();
  if (!t) return;
  const ids = new Set();
  for (const b of t.balls) {
    ids.add(b.id);
    let trail = tLocal.trails.get(b.id);
    if (!trail) tLocal.trails.set(b.id, (trail = []));
    trail.push([b.x, b.y]);
    if (trail.length > 12) trail.shift();
  }
  for (const id of tLocal.trails.keys()) if (!ids.has(id)) tLocal.trails.delete(id);
}
export function tServe(x = AX(480), y = AY(424), angle = -Math.PI / 2, owner = 0) {
  const t = tState();
  if (!t || t.stage === 'clear' || t.balls.length >= dv('tilt.ballCap')) return null;
  const speed = dv('tilt.launchSpeed'),
    b = {
      id: ++t.serial,
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: 10,
      charge: 0,
      mask: 0,
      owner,
      held: -1,
      holdT: 0,
      hitCD: 0,
      age: 0,
    };
  t.balls.push(b);
  tBurst(x, y, '#b2ede3', 0.6);
  return b;
}
export function tAim(q, b) {
  let a = Number.isFinite(q.aim) ? q.aim : -Math.PI / 2;
  const t = tState();
  if (!dv('tilt.aimAssist') || !t) return a;
  const options = T_TARGETS.filter((s, i) => !t.targets[i]);
  const engine = world.enemies.find((e) => e.type === 'tEngine' && !e.dead);
  if (engine) options.push(engine);
  let best = 0.24;
  for (const s of options) {
    const angle = Math.atan2(s.y - b.y, s.x - b.x),
      off = Math.abs(Math.atan2(Math.sin(angle - a), Math.cos(angle - a)));
    if (off < best) {
      best = off;
      a = angle;
    }
  }
  return a;
}
export function tLaunch(q, b, automatic = false) {
  const t = tState();
  if (!t || !b) return false;
  const a = tAim(q, b),
    speed = dv('tilt.launchSpeed');
  b.held = -1;
  b.holdT = 0;
  b.owner = q.pid ?? 0;
  b.vx = Math.cos(a) * speed;
  b.vy = Math.sin(a) * speed;
  b.charge = Math.max(b.charge, 1);
  b.hitCD = 0.08;
  q.tMagnetCD = 0.28;
  t.flipper = 0.22;
  t.heat = clamp(t.heat + dv('tilt.heatPerLaunch'), 0, 100);
  tBurst(b.x, b.y, '#b4f6e5', 0.65);
  audio.play('laser');
  if (t.heat >= 100) {
    t.lockT = dv('tilt.lockSeconds');
    t.overheats = (t.overheats || 0) + 1;
    tNotice('TILT! / MAGNET COOLING / KEEP SHOOTING', 3.5);
    audio.play('warning');
  } else tNotice(automatic ? 'AUTO LAUNCH / MAGNET READY' : 'BALL LAUNCHED / BANK A SHOT', 1.7);
  return true;
}
export function tMagnet() {
  if (arcadeInputBlocked() || world.p.rollT > 0) return false;
  const t = tState();
  if (!t || world.state.mode !== 'play' || world.state.phase !== 'combat' || world.p.deadT > 0 || world.p.lives <= 0)
    return false;
  if (coop.running && coop.role === 'client') {
    coopAction('tiltMagnet');
    return true;
  }
  if ((world.p.tMagnetCD || 0) > 0) return false;
  const held = t.balls.find((b) => b.held === (world.p.pid ?? 0));
  if (held) return tLaunch(world.p, held);
  if (t.lockT > 0) {
    tNotice('MAGNET COOLING / ' + Math.ceil(t.lockT) + 's', 1);
    return false;
  }
  const range = dv('tilt.magnetRange') * (t.banks[2] ? 1.4 : 1);
  let nearest = null,
    distance = range;
  for (const b of t.balls)
    if (b.held < 0 && dist(b, world.p) < distance) {
      distance = dist(b, world.p);
      nearest = b;
    }
  if (!nearest) {
    tNotice('MOVE CLOSER TO A STEEL BALL', 2);
    world.p.tMagnetCD = 0.2;
    return false;
  }
  nearest.held = world.p.pid ?? 0;
  nearest.holdT = dv('tilt.holdSeconds');
  nearest.vx = nearest.vy = 0;
  world.p.tMagnetCD = 0.25;
  tNotice('BALL HELD / AIM / T: LAUNCH', 4);
  audio.play('power');
  tBurst(nearest.x, nearest.y, '#84eed6', 0.4);
  return true;
}
export function tBankHit(index) {
  const t = tState();
  if (!t || t.targets[index] || t.stage !== 'banks') return;
  t.targets[index] = true;
  const target = T_TARGETS[index];
  t.combo++;
  t.comboT = 3;
  addScore(250 * Math.min(6, t.combo));
  tBurst(target.x, target.y, T_COLORS[target.bank], 1.5);
  floatText('TARGET DOWN', target.x, target.y + 17, T_COLORS[target.bank], 0.8);
  audio.play('cash');
  const bank = target.bank;
  if (!t.banks[bank] && T_TARGETS.every((s, i) => s.bank !== bank || t.targets[i])) {
    t.banks[bank] = true;
    addScore(dv('tilt.bankValue'));
    spawnPickup(bank === 0 ? 'spread' : bank === 1 ? 'shield' : 'invulnerability', AX(480), AY(392), 25);
    tNotice(
      ['POWER BANK / BALL DAMAGE UP', 'CASH BANK / BUMPER PAYOUT DOUBLED', 'AIM BANK / MAGNET RANGE UP'][bank],
      4,
    );
    audio.play('clear');
  }
  if (t.targets.every(Boolean)) tMultiball();
}
export function tMultiball() {
  const t = tState();
  if (t?.assault && !t.assault.done) {
    tNotice('BANKS CLEAR / FINISH THE ASSAULTS', 3);
    return;
  }
  if (!t || t.stage === 'multiball' || t.stage === 'boss' || t.stage === 'clear') return;
  t.stage = 'multiball';
  t.multiT = dv('tilt.multiballSeconds');
  t.lockT = 0;
  t.heat = 0;
  for (let i = 0; i < 3; i++) tServe(AX(380 + i * 100), AY(375), -Math.PI / 2 + (i - 1) * 0.4);
  world.enemyBullets = [];
  tNotice('MULTIBALL / DOUBLE BUMPER PAYOUTS', 5);
  announce(
    'MULTIBALL!',
    'Three target banks are down. Keep the balls alive. The machine is waking up.',
    '',
    2.5,
    'SHOOT / CATCH / BANK / CASH',
  );
  audio.play('nuke');
}
export function tSkipBoss() {
  const t = tState();
  if (t) t.assault = tAssaultInit(true);
  if (!t) return;
  t.targets.fill(true);
  t.banks.fill(true);
  t.stage = 'banks';
  world.enemies = [];
  world.enemyBullets = [];
  world.hazards = [];
  t.balls = [];
  tServe(AX(380), AY(380));
  tServe(AX(580), AY(380));
  tAwaken();
}
export function tAwaken() {
  const t = tState();
  if (!t || t.stage === 'boss' || t.stage === 'clear') return;
  t.stage = 'boss';
  t.multiT = 0;
  t.lockT = 0;
  t.heat = 0;
  world.enemyBullets = [];
  world.hazards = [];
  const e = spawnEnemy('tEngine', 0);
  e.x = AX(480);
  e.y = AY(168);
  e.spawn = 1.6;
  e.tPause = 0.3;
  e.shootT = 3;
  e.tOpen = false;
  if (t.balls.length < 2) tServe();
  for (const q of coopLiving()) q.invuln = Math.max(q.invuln, 2.5);
  announce(
    'THE TILT ENGINE',
    'Launch steel balls into the core when its shutters open. Normal gunfire cannot break its armor.',
    '',
    3,
    'WATCH THE CORE / CHARGE BALLS ON BUMPERS',
  );
  audio.play('warning');
}
export function tFinish(pl = world.p) {
  const t = tState();
  if (!t || t.stage === 'clear') return;
  roomRecord().tSummary = { drains: t.drains, overheats: t.overheats || 0, engineDown: true };
  t.stage = 'clear';
  t.balls = [];
  t.lockT = 0;
  t.heat = 0;
  world.enemies = [];
  world.enemyBullets = [];
  world.hazards = [];
  for (let i = 0; i < 12; i++)
    spawnPickup(i % 3 ? 'cash' : 'gold', AX(280 + (i % 6) * 80), AY(240 + Math.floor(i / 6) * 80), 45);
  addScore(dv('tilt.jackpot'), pl);
  tBurst(AX(480), AY(168), '#f8d980', 3);
  clearWave(pl);
  tNotice('JACKPOT! / TAKE ONE GIFT / USE A DOOR', 8, pl);
  audio.play('clear');
}
export function tDamageFilter(e, damage, kind, owner, pl = world.p) {
  if (!isTilt() || e.type !== 'tEngine') return false;
  if (e.tPause > 0 || !e.tOpen || kind !== 'pinball') {
    if (tLocal.hitHint < world.state.t) {
      tLocal.hitHint = world.state.t + 2.5;
      floatText(!e.tOpen ? 'SHUTTERS CLOSED' : 'USE A STEEL BALL', e.x, e.y + 53, '#e4c785', 0.85);
    }
    return true;
  }
  const before = e.hp,
    bound = e.tPhase < 3 ? (e.maxHp * (3 - e.tPhase)) / 3 : 0;
  e.hp = Math.max(bound + (dv('tilt.holdBoss') && e.tPhase === 3 ? 0.01 : 0), e.hp - damage);
  floatDamage(e, before - e.hp);
  e.hit = 0.13;
  tBurst(e.x, e.y, '#f4c978', 1);
  audio.play('boom');
  if (e.hp <= 0) {
    e.dead = true;
    creditEnemy(e, pl);
    tFinish(pl);
  } else if (e.tPhase < 3 && e.hp <= bound + 0.001) {
    e.tPhase++;
    e.tPause = 1.6;
    e.tAge = 0;
    e.tOpen = false;
    world.enemyBullets = [];
    world.hazards = [];
    for (const q of coopLiving(pl)) q.invuln = Math.max(q.invuln, 2);
    announce(
      'ENGINE / PHASE ' + e.tPhase,
      e.tPhase === 2
        ? 'Watch the red shot fans. Keep a ball ready for the open core.'
        : 'The core pulls steel balls inward. Use its pull to set up a shot.',
      '',
      1.8,
      e.tPhase === 2 ? 'OVERDRIVE' : 'MAGNETIC MELTDOWN',
    );
  }
  return true;
}
export function tEnemyDeath(e, noDrop) {
  tBurst(e.x, e.y, e.type === 'tThief' ? '#d49eec' : '#f5c47a', 1.1);
  if (e.tCarry) tServe(e.x, e.y, -Math.PI / 2, e.tOwner || 0);
  if (!noDrop && simRandom() < 0.2) spawnPickup(simRandom() < 0.65 ? 'cash' : 'gold', e.x, e.y);
}
export function tEnemyUpdate(e, dt, pl = world.p) {
  if (e.type === 'tEngine') return tEngineUpdate(e, dt, pl);
  e.tAge = (e.tAge || 0) + dt;
  if (e.spawn > 0) return;
  const target =
    e.type === 'tThief' && !e.tCarry
      ? tState()
          .balls.filter((b) => b.held < 0)
          .sort((a, b) => dist(a, e) - dist(b, e))[0] || pl
      : pl;
  const d = dist(e, target) || 1,
    dir = norm(target.x - e.x, target.y - e.y);
  let factor = 1;
  if (e.type === 'tSentry') {
    factor = d < 220 ? -0.35 : d < 270 ? 0 : 1;
    e.shootT -= dt;
    if (e.shootT < 0.5 && e.shootT > 0) {
      e.tTell = e.shootT;
      e.aim = Math.atan2(pl.y - e.y, pl.x - e.x);
    }
    if (e.shootT <= 0 && dv('enemy.fire')) {
      const a = e.aim,
        shotSpeed = dv('tilt.enemyShotSpeed') * dv('enemy.bulletSpeed') * dv('enemy.' + e.type + '.bulletSpeed', 1);
      e.tTell = 0;
      if (world.enemyBullets.length < 180)
        world.enemyBullets.push({
          x: e.x + Math.cos(a) * 18,
          y: e.y + Math.sin(a) * 18,
          vx: Math.cos(a) * shotSpeed,
          vy: Math.sin(a) * shotSpeed,
          r: 4,
          t: 5,
          type: 'tiltBank',
          dead: false,
          tBounces: 0,
        });
      e.shootT = dv('tilt.sentryGap') / dv('enemy.frequency') / dv('enemy.' + e.type + '.frequency', 1);
      audio.play('enemyShot');
    }
  }
  if (e.tCarry) {
    factor = -0.65;
    if (e.x < BOUNDS.l + 18 || e.x > BOUNDS.r - 18 || e.y < BOUNDS.t + 18) {
      e.dead = true;
      tNotice('BALL STOLEN / A NEW BALL IS ON ITS WAY', 2, pl);
      return;
    }
  }
  let vx = dir.x,
    vy = dir.y;
  for (const o of nearby(e.x, e.y))
    if (o !== e && !o.dead && o.type !== 'tEngine') {
      const l = dist(o, e);
      if (l > 0 && l < 30) {
        vx += (e.x - o.x) / l;
        vy += (e.y - o.y) / l;
      }
    }
  e.x = clamp(e.x + vx * e.speed * factor * dt, BOUNDS.l, BOUNDS.r);
  e.y = clamp(e.y + vy * e.speed * factor * dt, BOUNDS.t, BOUNDS.b);
  tPushFromBumpers(e);
  if (pl.deadT <= 0 && dist(e, pl) < e.r + pl.r - 2) hitPlayer(undefined, pl);
}
export function tPushFromBumper(q, s) {
  const dx = q.x - s.x,
    dy = q.y - s.y,
    d = Math.hypot(dx, dy),
    r = q.r + s.r;
  if (d < r) {
    const nx = d > 0.001 ? dx / d : 1,
      ny = d > 0.001 ? dy / d : 0;
    q.x = s.x + nx * r;
    q.y = s.y + ny * r;
  }
}
export function tPushFromBumpers(q) {
  if (tLocal.coreStep !== world.simSteps) {
    tLocal.coreStep = world.simSteps;
    tLocal.core = world.enemies.find((e) => e.type === 'tEngine' && !e.dead && e.spawn <= 0) || null;
  }
  for (const s of T_BUMPERS) tPushFromBumper(q, s);
  const core = tLocal.core;
  if (core && !core.dead) tPushFromBumper(q, core);
}
export function tReflect(b, x, y, r, kick = 0) {
  const dx = b.x - x,
    dy = b.y - y,
    d = Math.hypot(dx, dy),
    rr = r + b.r;
  if (d >= rr) return false;
  const nx = d > 0.001 ? dx / d : 0,
    ny = d > 0.001 ? dy / d : 1;
  b.x = x + nx * (rr + 0.1);
  b.y = y + ny * (rr + 0.1);
  const dot = b.vx * nx + b.vy * ny;
  if (dot < 0) {
    b.vx -= 2 * dot * nx;
    b.vy -= 2 * dot * ny;
  }
  b.vx += nx * kick;
  b.vy += ny * kick;
  return true;
}
export function tBulletContact(b) {
  const t = tState();
  if (!t || b.dead) return false;
  for (const ball of t.balls)
    if (ball.held < 0) {
      const dx = b.x - b.px,
        dy = b.y - b.py,
        len = dx * dx + dy * dy,
        u = len ? clamp(((ball.x - b.px) * dx + (ball.y - b.py) * dy) / len, 0, 1) : 0;
      if (Math.hypot(b.px + dx * u - ball.x, b.py + dy * u - ball.y) < ball.r + b.r + 1) {
        const n = norm(b.vx, b.vy);
        ball.vx += n.x * dv('tilt.shotImpulse');
        ball.vy += n.y * dv('tilt.shotImpulse');
        ball.owner = b.owner ?? 0;
        ball.charge = Math.min(3, ball.charge + 0.12);
        b.dead = true;
        spark(ball.x, ball.y, '#94e9dc', 3, 65);
        return true;
      }
    }
  for (const s of T_BUMPERS)
    if (tReflect(b, s.x, s.y, s.r)) {
      b.tBounces = (b.tBounces || 0) + 1;
      b.damage *= 1.2;
      b.angle = Math.atan2(b.vy, b.vx);
      b.hitIds.clear();
      if (b.tBounces > dv('tilt.shotBounces')) b.dead = true;
      spark(b.x, b.y, '#e8d28d', 3, 65);
      return true;
    }
  for (let i = 0; i < T_TARGETS.length; i++) {
    const target = T_TARGETS[i];
    if (!t.targets[i] && Math.hypot(b.x - target.x, b.y - target.y) < 19 + b.r) {
      b.dead = true;
      if (tLocal.hitHint < world.state.t) {
        tLocal.hitHint = world.state.t + 3;
        floatText('STEEL BALLS BREAK TARGETS', target.x, target.y + 24, '#e8d28d', 0.7);
      }
      return true;
    }
  }
  return false;
}
export function tShotWall(b, hostile = false) {
  if (!isTilt()) return;
  let bounced = false;
  if (b.x < BOUNDS.l || b.x > BOUNDS.r) {
    b.x = clamp(b.x, BOUNDS.l, BOUNDS.r);
    b.vx *= -1;
    bounced = true;
  }
  if (b.y < BOUNDS.t || b.y > BOUNDS.b) {
    b.y = clamp(b.y, BOUNDS.t, BOUNDS.b);
    b.vy *= -1;
    bounced = true;
  }
  if (bounced) {
    b.tBounces = (b.tBounces || 0) + 1;
    if (b.tBounces > (hostile ? 1 : dv('tilt.shotBounces'))) b.dead = true;
    else if (!hostile) {
      b.damage *= 1.2;
      b.hitIds.clear();
    }
    b.angle = Math.atan2(b.vy, b.vx);
  }
}
export function tStep(dt) {
  const t = tState();
  if (!t || world.state.phase !== 'combat') return;
  t.time += dt;
  t.noticeT = Math.max(0, t.noticeT - dt);
  t.heat = Math.max(0, t.heat - dv('tilt.heatCool') * dt);
  t.lockT = Math.max(0, t.lockT - dt);
  t.flipper = Math.max(0, t.flipper - dt);
  t.comboT = Math.max(0, t.comboT - dt);
  if (t.comboT === 0) t.combo = 0;
  const players = coop.running ? coop.players : [world.p];
  for (const q of players) q.tMagnetCD = Math.max(0, (q.tMagnetCD || 0) - dt);
  // Balls cannot tunnel through thin targets: use bounded substeps below 4 world units.
  for (const b of t.balls) {
    b.age += dt;
    b.hitCD = Math.max(0, b.hitCD - dt);
    if (b.held >= 0) {
      const q = players.find(
        (q) =>
          (q.pid ?? 0) === b.held &&
          q.deadT <= 0 &&
          (coop.running ? q.lives > 0 : world.p.lives > 0) &&
          q.connected !== false,
      );
      if (!q) {
        b.held = -1;
        b.vy = 140;
      } else {
        b.x = clamp(q.x + Math.cos(q.aim) * 26, BOUNDS.l + 10, BOUNDS.r - 10);
        b.y = clamp(q.y + Math.sin(q.aim) * 26, BOUNDS.t + 10, BOUNDS.b - 10);
        b.holdT -= dt;
        if (b.holdT <= 0) tLaunch(q, b, true);
        continue;
      }
    }
    b.vy += dv('tilt.gravity') * dt;
    let speed = Math.hypot(b.vx, b.vy);
    const cap = dv('tilt.maxSpeed');
    if (speed > cap) {
      b.vx *= cap / speed;
      b.vy *= cap / speed;
      speed = cap;
    }
    const steps = Math.max(1, Math.ceil((speed * dt) / 4)),
      h = dt / steps;
    for (let j = 0; j < steps && !b.dead; j++) {
      b.x += b.vx * h;
      b.y += b.vy * h;
      if (b.x < BOUNDS.l + 8 || b.x > BOUNDS.r - 8) {
        b.x = clamp(b.x, BOUNDS.l + 8, BOUNDS.r - 8);
        b.vx *= -1;
      }
      if (b.y < BOUNDS.t + 8) {
        b.y = BOUNDS.t + 8;
        b.vy = Math.abs(b.vy);
      }
      if (b.y > BOUNDS.b - 8) {
        if (b.x > AX(480) - 52 && b.x < AX(480) + 52) {
          b.dead = true;
          t.drains++;
          t.combo = 0;
          t.comboT = 0;
          tBurst(b.x, BOUNDS.b - 4, '#ed9b94', 0.7);
          tNotice('BALL LOST / FREE REPLACEMENT INCOMING', 2);
          break;
        }
        b.y = BOUNDS.b - 8;
        b.vy = -Math.abs(b.vy) * 0.95;
      }
      for (let i = 0; i < 3; i++) {
        const s = T_BUMPERS[i];
        if (tReflect(b, s.x, s.y, s.r, t.lockT > 0 ? 0 : dv('tilt.bumperKick')) && b.hitCD <= 0) {
          b.hitCD = 0.09;
          b.charge = Math.min(3, b.charge + 1);
          b.mask |= 1 << i;
          tLocal.bumperFlash[i] = 0.2;
          tBurst(s.x, s.y, T_COLORS[i], 0.55);
          addScore((i + 1) * 100 * (t.banks[1] ? 2 : 1) * (t.stage === 'multiball' ? 2 : 1));
          audio.play('cash');
          if (b.mask === 7) {
            b.mask = 0;
            b.circuits = (b.circuits || 0) + 1;
            roomRecord().tCircuits = Math.max(roomRecord().tCircuits || 0, b.circuits);
            if (!roomRecord().tCircuit) {
              roomRecord().tCircuit = true;
              addScore(2500);
            }
            tNotice('BUMPER CIRCUIT ' + b.circuits + '/3 ON THIS BALL / KEEP IT ALIVE', 3);
          }
        }
      }
      // The lower flippers are safe, automatic return paddles; tilt temporarily disables them.
      if (b.vy > 0 && t.lockT <= 0)
        for (const side of [-1, 1]) {
          const pivot = AX(480) + side * 163,
            a = side * (t.flipper > 0 ? 0.5 : -0.1),
            ex = pivot - side * 108 * Math.cos(a),
            ey = BOUNDS.b - 42 - side * 108 * Math.sin(a),
            dx = ex - pivot,
            dy = ey - (BOUNDS.b - 42),
            u = clamp(((b.x - pivot) * dx + (b.y - (BOUNDS.b - 42)) * dy) / (dx * dx + dy * dy), 0, 1),
            cx = pivot + u * dx,
            cy = BOUNDS.b - 42 + u * dy;
          if (Math.hypot(b.x - cx, b.y - cy) < b.r + 8) {
            const launch = -Math.PI / 2 - side * 0.42;
            b.vx = Math.cos(launch) * dv('tilt.launchSpeed');
            b.vy = Math.sin(launch) * dv('tilt.launchSpeed');
            b.y = cy - b.r - 9;
            t.flipper = 0.2;
            tBurst(b.x, b.y, '#b3e7dd', 0.3);
          }
        }
      for (let i = 0; i < T_TARGETS.length; i++) {
        const s = T_TARGETS[i];
        if (!t.targets[i] && tReflect(b, s.x, s.y, 17, 25)) {
          tBankHit(i);
          break;
        }
      }
      for (const e of world.enemies) {
        if (e.dead || e.spawn > 0.34 || Math.hypot(e.x - b.x, e.y - b.y) >= e.r + b.r) continue;
        if (e.type === 'tThief' && !e.tCarry && b.charge < 1) {
          e.tCarry = true;
          e.tOwner = b.owner;
          b.dead = true;
          tNotice('BALL THIEF / SHOOT IT TO RELEASE THE BALL', 3);
          break;
        }
        if (b.hitCD <= 0) {
          tReflect(b, e.x, e.y, e.r, 15);
          b.hitCD = 0.12;
          const d = dv('tilt.ballDamage') + b.charge * 2 + (t.banks[0] ? 3 : 0);
          damageEnemy(e, d, false, 'pinball', b.owner);
          b.charge = Math.max(0, b.charge - 0.4);
        }
      }
      const vNow = Math.hypot(b.vx, b.vy);
      if (vNow > cap) {
        b.vx *= cap / vNow;
        b.vy *= cap / vNow;
      }
    }
    if (!b.dead)
      for (const eb of world.enemyBullets)
        if (!eb.dead && Math.hypot(eb.x - b.x, eb.y - b.y) < b.r + eb.r) {
          eb.dead = true;
          spark(eb.x, eb.y, '#fff0b7', 2, 40);
        }
  }
  t.balls = t.balls.filter((b) => !b.dead);
  if (t.stage === 'clear') return;
  t.serveT -= dt;
  if (t.balls.length < (t.stage === 'banks' ? 1 : 3) && t.serveT <= 0) {
    tServe(AX(480), AY(415), -Math.PI / 2 + rnd(-0.28, 0.28));
    t.serveT = dv('tilt.serveGap');
  }
  tAssaultStep(dt);
  if (t.stage === 'multiball' && !dv('spawn.freezeClock')) {
    t.multiT -= dt;
    if (t.multiT <= 0) tAwaken();
  }
  if (dv('spawn.supplies')) {
    t.supplyT -= dt;
    if (t.supplyT <= 0) {
      spawnPickup(simRandom() < 0.5 ? 'invulnerability' : 'shield', AX(simRandom() < 0.5 ? 245 : 715), AY(380), 20);
      t.supplyT = dv('tilt.supplyGap');
    }
  }
}
// Art. The playfield uses a cached painted surface, not an image or network asset.
export function tPath(points, color, width = 1, close = false, fill = false) {
  ctx.beginPath();
  points.forEach((s, i) => (i ? ctx.lineTo(s[0], s[1]) : ctx.moveTo(s[0], s[1])));
  if (close) ctx.closePath();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  if (fill) {
    ctx.fillStyle = color;
    ctx.fill();
  } else ctx.stroke();
}
export function tText(s, x, y, size = 10, color = '#e8d7ad', align = 'center') {
  ctx.save();
  ctx.font = 'bold ' + size + 'px "Courier New",monospace';
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
  ctx.restore();
}
export function tMetal(x, y, r) {
  const a = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, 1, x, y, r);
  a.addColorStop(0, '#ffffff');
  a.addColorStop(0.18, '#edf8ed');
  a.addColorStop(0.38, '#899a9b');
  a.addColorStop(0.66, '#233c46');
  a.addColorStop(0.83, '#91b3b7');
  a.addColorStop(1, '#18292d');
  ellipse(x, y, r, r, a);
  ctx.strokeStyle = '#b6c7bf';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.stroke();
  ellipse(x - r * 0.3, y - r * 0.34, r * 0.16, r * 0.12, '#ffffff');
}
export function tFloor() {
  if (!tLocal.canvas || tLocal.canvas.width !== Math.ceil(ARENA_W) || tLocal.canvas.height !== Math.ceil(ARENA_H)) {
    const c = document.createElement('canvas');
    c.width = Math.ceil(ARENA_W);
    c.height = Math.ceil(ARENA_H);
    tLocal.canvas = c;
    const g = c.getContext('2d');
    const base = g.createLinearGradient(0, 0, 0, ARENA_H);
    base.addColorStop(0, '#142b31');
    base.addColorStop(0.55, '#153b39');
    base.addColorStop(1, '#0c242e');
    g.fillStyle = base;
    g.fillRect(0, 0, ARENA_W, ARENA_H);
    g.fillStyle = '#311e23';
    g.fillRect(3, 3, ARENA_W - 6, ARENA_H - 6);
    g.strokeStyle = '#bc9360';
    g.lineWidth = 2;
    g.strokeRect(8, 8, ARENA_W - 16, ARENA_H - 16);
    const l = BOUNDS.l,
      r = BOUNDS.r,
      t = BOUNDS.t,
      b = BOUNDS.b;
    g.fillStyle = base;
    g.fillRect(l - 9, t - 9, r - l + 18, b - t + 18);
    g.strokeStyle = '#aebfb2';
    g.lineWidth = 4;
    g.strokeRect(l - 7, t - 7, r - l + 14, b - t + 14);
    g.strokeStyle = '#07141e';
    g.lineWidth = 5;
    g.strokeRect(l, t, r - l, b - t);
    g.save();
    g.beginPath();
    g.rect(l + 4, t + 4, r - l - 8, b - t - 8);
    g.clip();
    for (let i = 0; i < 26; i++) {
      g.strokeStyle = i % 2 ? '#bdd9bb08' : '#ddb2740c';
      g.lineWidth = i % 2 ? 1 : 13;
      g.beginPath();
      g.moveTo(AX(480), AY(181));
      g.lineTo(-ARENA_W * 0.2 + (i * ARENA_W) / 18, ARENA_H + 40);
      g.stroke();
    }
    g.font = '900 ' + Math.min(116, ARENA_W * 0.18) + 'px Impact,sans-serif';
    g.textAlign = 'center';
    g.fillStyle = '#8bc7b60c';
    g.fillText('TILT', ARENA_W / 2, AY(389));
    for (let i = 0; i < 1600; i++) {
      const x = l + ((Math.sin(i * 123.45) + 1) * (r - l)) / 2,
        y = t + ((Math.sin(i * 85.54) + 1) * (b - t)) / 2;
      g.fillStyle = i % 2 ? '#c3d8c405' : '#030d1309';
      g.fillRect(x, y, 2, 1);
    }
    for (const side of [-1, 1]) {
      const x = (v) => AX(480 + side * v);
      g.strokeStyle = '#111923';
      g.lineWidth = 12;
      g.beginPath();
      g.moveTo(x(318), AY(392));
      g.bezierCurveTo(x(290), AY(323), x(204), AY(343), x(214), AY(189));
      g.bezierCurveTo(x(230), AY(83), x(83), AY(123), x(85), AY(219));
      g.stroke();
      g.strokeStyle = '#b9c4b1';
      g.lineWidth = 3;
      g.stroke();
    }
    g.restore();
    for (const x of [AX(213), AX(747)]) {
      g.strokeStyle = '#b1d4bd33';
      g.lineWidth = 2;
      for (let y = AY(332); y < AY(402); y += 24) {
        g.beginPath();
        g.moveTo(x - 9, y);
        g.lineTo(x, y + 7);
        g.lineTo(x + 9, y);
        g.stroke();
      }
    }
  }
  ctx.drawImage(tLocal.canvas, 0, 0);
}
export function tDrawBumper(s, i) {
  const t = tState(),
    lit = tLocal.bumperFlash[i] > 0,
    color = T_COLORS[i];
  ellipse(s.x + 3, s.y + 8, 36, 31, '#020c15aa');
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = settings.fx && lit ? 26 : 0;
  ellipse(s.x, s.y, s.r + 5, s.r + 5, '#a9b6a5');
  ellipse(s.x, s.y, s.r + 2, s.r + 2, '#253e44');
  ellipse(s.x, s.y, s.r - 1, s.r - 1, lit ? '#fff4c7' : t.lockT > 0 ? '#53544d' : color);
  ctx.restore();
  ellipse(s.x, s.y, s.r - 7, s.r - 7, '#19353b');
  ring(s.x, s.y, s.r - 10, color, 1);
  upright(s.x, s.y, () => {
    tText(['100', '200', '300'][i], s.x, s.y + 4, 11, lit ? '#ffffff' : color);
  });
  if (lit) {
    ctx.globalAlpha = tLocal.bumperFlash[i] * 4;
    ring(s.x, s.y, s.r + 8 + (1 - tLocal.bumperFlash[i] / 0.2) * 20, color, 2);
    ctx.globalAlpha = 1;
  }
}
export function tDrawEnemy(e) {
  const x = e.x,
    y = e.y;
  if (e.spawn > 0) ctx.globalAlpha = clamp(1 - e.spawn / 1.1, 0.25, 1);
  if (e.type === 'tEngine') {
    ellipse(x, y + 15, 66, 44, '#020c15aa');
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(e.tPhase === 3 && settings.fx ? Math.sin(world.state.t * 8) * 0.025 : 0);
    for (let i = 0; i < 12; i++) {
      ctx.save();
      ctx.rotate((i * TAU) / 12);
      rect(39, -7, 14, 14, '#97835f');
      rect(45, -6, 8, 2, '#d2bc8a');
      ctx.restore();
    }
    ellipse(0, 0, 47, 47, '#5e6155');
    ellipse(0, 0, 40, 40, '#091e26');
    ring(0, 0, 43, '#d0ba84', 2);
    if (e.tOpen) {
      ctx.save();
      ctx.shadowColor = '#91ead9';
      ctx.shadowBlur = settings.fx ? 22 : 0;
      ellipse(0, 0, 25, 25, '#81f0d1');
      ctx.restore();
      ellipse(0, 0, 15, 15, '#f8f1c6');
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 2 + e.tAge);
        rect(16, -3, 8, 6, '#163f42');
        ctx.restore();
      }
    } else {
      for (let i = -2; i <= 2; i++) {
        rect(-31, i * 10 - 4, 62, 9, '#6f7665');
        rect(-29, i * 10 - 4, 58, 2, '#b6b499');
      }
      rect(-25, -5, 18, 6, '#ed7874');
      rect(7, -5, 18, 6, '#ed7874');
    }
    ctx.restore();
    upright(x, y + 66, () =>
      tText(
        e.tPause > 0 ? 'PHASE BREAK' : e.tOpen ? 'CORE OPEN / HIT WITH BALL' : 'ARMORED / WAIT FOR GREEN',
        x,
        y + 66,
        8,
        e.tOpen ? '#88f2d5' : '#efa593',
      ),
    );
  } else {
    ellipse(x, y + 8, 16, 9, '#03111999');
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(e.tAge * (e.type === 'tMite' ? 1.9 : 0.6));
    const color =
      e.hit > 0 ? '#ffffff' : e.type === 'tThief' ? '#c294e3' : e.type === 'tSentry' ? '#e69686' : '#e3bf78';
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate((i * TAU) / 6);
      rect(9, -2, 8, 4, '#b1b6a0');
      ctx.restore();
    }
    ellipse(0, 0, e.r, e.r, '#3e4e4e');
    ring(0, 0, e.r - 2, color, 2);
    rect(-7, -4, 14, 8, color);
    rect(-5, -2, 3, 3, '#10222a');
    rect(2, -2, 3, 3, '#10222a');
    ctx.restore();
    if (e.tCarry) tMetal(x, y - 20, 7);
    if (e.tTell > 0) {
      ctx.globalAlpha = 0.5;
      ctx.setLineDash([5, 7]);
      line(x, y, x + Math.cos(e.aim) * 200, y + Math.sin(e.aim) * 200, '#f39392', 1);
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
  }
  ctx.globalAlpha = 1;
}
