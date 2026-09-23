import { BOUNDS, TAU } from '../../core/constants.js';
import { $, ctx } from '../../core/dom.js';
import { clamp, rnd } from '../../core/math.js';
import { simRandom } from '../../core/random.js';
import { T_BUMPERS, T_TARGETS } from './data.js';
import { tAssaultInit, tAssaultStep, tAwaken, tSkipBoss } from './enemies.js';
import { tBankHit, tLaunch, tServe } from './player.js';
import { T_COLORS, tBurst, tLocal } from './render.js';
import { audio } from '../../audio/audio.js';
import { dev, dv } from '../../game/415-dev-tools-b.js';
import { addScore } from '../../net/dispatch.js';
import { coop } from '../../net/state.js';
import { ellipse } from '../../render/font.js';
import { AX, AY } from '../../sim/adaptive.js';
import { roomRecord } from '../../sim/circuit.js';
import { spark } from '../../sim/effects.js';
import { clearWave, damageEnemy } from '../../sim/enemies.js';
import { spawnPickup } from '../../sim/pickups.js';
import { setPhase, world } from '../../sim/state.js';
import { announce } from '../../ui/overlays.js';
/**
 * A steel ball on the table (tServe in player.js). `held` is the holding player's pid, or -1 while the ball is free.
 * @typedef {object} TiltBall
 * @property {number} id
 * @property {number} x
 * @property {number} y
 * @property {number} vx
 * @property {number} vy
 * @property {number} r
 * @property {number} charge
 * @property {number} mask Bumpers hit since the last bumper circuit (one bit per bumper).
 * @property {number} owner
 * @property {number} held
 * @property {number} holdT
 * @property {number} hitCD
 * @property {number} age
 * @property {boolean} [dead]
 * @property {number} [circuits]
 */
/**
 * The three enemy assaults of the target-bank stage (tAssaultInit in enemies.js).
 * @typedef {object} TiltAssault
 * @property {number} wave
 * @property {number} waveSize
 * @property {number} left
 * @property {number} totalSpawned
 * @property {number} pulse
 * @property {number} gap
 * @property {number} breakT
 * @property {boolean} done
 */
/** @typedef {'banks' | 'multiball' | 'boss' | 'clear'} TiltStage */
/**
 * The TILT room's run state (world.state.tilt, made by tInit; a co-op guest gets it in the host's snapshot).
 * @typedef {object} TiltState
 * @property {number} time
 * @property {TiltStage} stage
 * @property {boolean[]} targets
 * @property {boolean[]} banks
 * @property {TiltBall[]} balls
 * @property {number} serial
 * @property {number} spawnT
 * @property {number} serveT
 * @property {number} supplyT
 * @property {number} multiT
 * @property {number} heat
 * @property {number} lockT
 * @property {number} flipper
 * @property {number} drains
 * @property {number} combo
 * @property {number} comboT
 * @property {string} notice
 * @property {number} noticeT
 * @property {TiltAssault} assault
 * @property {number} [overheats]
 * @property {boolean} [spawnStopped]
 * @property {{ phase: number, left: number, gap: number }} [bossAssault]
 */
/**
 * A round thing on the table: a bumper, the Engine's core, a player or an enemy.
 * @typedef {{ x: number, y: number, r: number }} TiltCircle
 */
export const T_ASSAULT_NAMES = ['COIL RUSH', 'HOUSE RAID', 'JACKPOT RIOT'];
export function isTilt() {
  return world.room === 'tilt';
}
export function tState() {
  return isTilt() ? world.state.tilt : null;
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
    /** @type {TiltState} */
    const t = tState();
    if (dev.active && dv('tilt.startStage') === 'multiball') {
      t.assault = tAssaultInit(true);
      tMultiball();
    }
    if (t.stage === 'banks') announce('TILT / COIL RUSH', 'Clear three assaults. Break the target banks.', '', 2);
  }
}
/** @param {string} text */
export function tNotice(text, time = 3, pl = world.p) {
  /** @type {TiltState | null} */
  const t = tState();
  if (!t) return;
  t.notice = text;
  t.noticeT = time;
  if (!coop.running || pl.pid === coop.myId) $('a11yStatus').textContent = text;
}
export function tMultiball() {
  /** @type {TiltState | null} */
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
export function tFinish(pl = world.p) {
  /** @type {TiltState | null} */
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
/**
 * @param {TiltCircle} q
 * @param {TiltCircle} s
 */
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
/** @param {Player | Enemy} q */
export function tPushFromBumpers(q) {
  if (tLocal.coreStep !== world.simSteps) {
    tLocal.coreStep = world.simSteps;
    tLocal.core = world.enemies.find((e) => e.type === 'tEngine' && !e.dead && e.spawn <= 0) || null;
  }
  for (const s of T_BUMPERS) tPushFromBumper(q, s);
  const core = tLocal.core;
  if (core && !core.dead) tPushFromBumper(q, core);
}
/**
 * Bounces a steel ball or a shot `b` off the circle at x, y (radius r); true if they touched.
 * @param {Thing} b
 * @param {number} x
 * @param {number} y
 * @param {number} r
 */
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
/** @param {number} dt */
export function tStep(dt) {
  /** @type {TiltState | null} */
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
/**
 * @param {number} x
 * @param {number} y
 * @param {number} r
 */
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
