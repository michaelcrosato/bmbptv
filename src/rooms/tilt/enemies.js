import { BOUNDS, TAU } from '../../core/constants.js';
import { ctx } from '../../core/dom.js';
import { T_BUMPERS, T_SPECS } from './data.js';
import { tServe } from './player.js';
import { tBurst, tLocal } from './render.js';
import { T_ASSAULT_NAMES, isTilt, tFinish, tMultiball, tNotice, tPushFromBumpers, tState } from './room.js';
import { clamp, dist, norm, simRandom } from '../../game/010-core.js';
import { world } from '../../game/018-state.js';
import { audio } from '../../game/020-audio.js';
import { line } from '../../game/030-font-sprites-prizes.js';
import { announce, floatDamage, floatText } from '../../game/080-camera-combat-a.js';
import { spawnEnemy } from '../../game/085-camera-combat-b.js';
import { spawnPickup } from '../../game/090-pickups-damage.js';
import { creditEnemy } from '../../game/190-combat-systems.js';
import { nearby } from '../../game/200-player-enemies.js';
import { coopLiving } from '../../game/240-coop-base.js';
import { hitPlayer } from '../../game/290-coop-sim.js';
import { dv } from '../../game/415-dev-tools-b.js';
import { AX, AY } from '../../game/460-adaptive-geometry.js';
/** @typedef {import('./room.js').TiltAssault} TiltAssault */
/** @typedef {import('./room.js').TiltState} TiltState */
/** @returns {TiltAssault} */
export function tAssaultInit(done = false) {
  return {
    wave: 1,
    waveSize: Math.round(dv('tilt.waveSize')),
    left: done ? 0 : Math.round(dv('tilt.waveSize')),
    totalSpawned: 0,
    pulse: 0,
    gap: 1,
    breakT: 0,
    done,
  };
}
// The Tilt Engine boss: shutters open on a cycle; only then can steel balls damage it.
/**
 * @param {Enemy} e
 * @param {number} dt
 */
export function tEngineUpdate(e, dt, pl = world.p) {
  if (e.spawn > 0) return;
  e.tPause = Math.max(0, (e.tPause || 0) - dt);
  if (e.tPause > 0) return;
  e.tAge += dt;
  const phase = e.tPhase;
  const cycle = Math.max(2, dv('tilt.bossCycle') - (phase - 1) * 0.6),
    window = Math.min(cycle - 0.7, dv('tilt.bossOpen') - (phase - 1) * 0.25);
  e.tOpen = e.tAge % cycle >= cycle - window;
  if (!e.tOpen && phase > 1) {
    const targetX = 480 + Math.sin(e.tAge * 0.65) * (phase === 3 ? 145 : 80);
    e.x += clamp(targetX - e.x, -140 * dt, 140 * dt);
  }
  e.shootT -= dt * dv('enemy.frequency') * dv('enemy.tEngine.frequency');
  if (e.shootT <= 0.7 && e.tTell <= 0) {
    e.aim = Math.atan2(pl.y - e.y, pl.x - e.x);
    e.tTell = 0.7;
  }
  e.tTell = Math.max(0, Math.min(e.tTell, e.shootT));
  if (e.shootT <= 0) {
    e.tAttack = (e.tAttack || 0) + 1;
    e.tTell = 0;
    e.shootT = dv('tilt.bossFireGap') / (1 + (phase - 1) * 0.16);
    if (dv('enemy.fire')) {
      /**
       * @param {number} a
       * @param {number} speed
       */
      const shot = (a, speed, bank = false) => {
        if (world.enemyBullets.length >= 180) return;
        world.enemyBullets.push({
          x: e.x + Math.cos(a) * 44,
          y: e.y + Math.sin(a) * 44,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          r: 4,
          t: 6,
          type: bank ? 'tiltBank' : 'tilt',
          tBounces: 0,
          dead: false,
        });
      };
      const speed = (155 + phase * 18) * dv('enemy.bulletSpeed') * dv('enemy.tEngine.bulletSpeed');
      if (phase === 1 || e.tAttack % 2) {
        for (let k = -phase - 2; k <= phase + 2; k++) shot(e.aim + k * 0.16, speed, phase === 1);
      } else {
        const n = phase === 3 ? 22 : 18,
          offset = e.tAttack * 0.31;
        // Two open gaps make each rotating ring avoidable on either screen orientation.
        for (let k = 0; k < n; k++) if (k % Math.floor(n / 2) > 1) shot(offset + (k * TAU) / n, speed * 0.85, true);
      }
      audio.play('enemyShot');
    }
    if (phase >= 2 && dv('spawn.hazards')) {
      for (const q of coopLiving(pl)) {
        const pos = { x: clamp(q.x, BOUNDS.l + 36, BOUNDS.r - 36), y: clamp(q.y, BOUNDS.t + 36, BOUNDS.b - 36) };
        if (world.hazards.length < 24)
          world.hazards.push({ ...pos, r: phase === 3 ? 42 : 34, t: 1.25, max: 1.25, dead: false });
      }
    }
  }
  if (phase === 3 && !e.tOpen)
    for (const b of tState()?.balls || [])
      if (b.held < 0) {
        const d = dist(b, e) || 1;
        b.vx += ((e.x - b.x) / d) * 155 * dt;
        b.vy += ((e.y - b.y) / d) * 155 * dt;
      }
}
/**
 * Spawns up to `count` enemies of assault `wave` along the table edges, away from players and bumpers; returns how many.
 * @param {number} count
 * @param {number} wave
 */
export function tSpawnAssaultGroup(count, wave, bossGroup = false) {
  let made = 0;
  /** @type {TiltState | null} */
  const t = tState();
  if (!t) return 0;
  const a = t.assault,
    group = a.pulse++,
    players = coopLiving();
  for (let i = 0; i < count; i++) {
    let pos = null;
    for (let attempt = 0; attempt < 24; attempt++) {
      const side = (group + i + attempt) % 4,
        u = 0.09 + ((i * 37 + group * 17 + attempt * 23) % 83) / 100;
      const v =
        side === 0
          ? { x: BOUNDS.l + u * (BOUNDS.r - BOUNDS.l), y: BOUNDS.t + 30 }
          : side === 1
            ? { x: BOUNDS.r - 30, y: BOUNDS.t + u * (BOUNDS.b - BOUNDS.t) }
            : side === 2
              ? { x: BOUNDS.l + u * (BOUNDS.r - BOUNDS.l), y: BOUNDS.b - 30 }
              : { x: BOUNDS.l + 30, y: BOUNDS.t + u * (BOUNDS.b - BOUNDS.t) };
      if (players.every((q) => dist(q, v) > 130) && T_BUMPERS.every((q) => dist(q, v) > q.r + 22)) {
        pos = v;
        break;
      }
    }
    if (!pos) continue;
    const n = (a.totalSpawned + i) % 20,
      pin = dv('tilt.waveMix') === 'pinball' || wave === 1 || bossGroup;
    const type = pin
      ? n < 14
        ? 'tMite'
        : n < 18
          ? 'tSentry'
          : 'tThief'
      : wave === 2
        ? n < 11
          ? 'grunt'
          : n < 17
            ? 'runner'
            : 'gunner'
        : n < 8
          ? 'tMite'
          : n < 12
            ? 'runner'
            : n < 16
              ? 'tSentry'
              : n < 18
                ? 'gunner'
                : 'tThief';
    const e = spawnEnemy(type, (group + i) % 4);
    e.x = pos.x;
    e.y = pos.y;
    e.spawn = 1.2;
    e.shootT = 1.5 + (i % 7) * 0.18;
    made++;
  }
  a.totalSpawned += made;
  return made;
}
/** @param {number} dt */
export function tAssaultStep(dt) {
  /** @type {TiltState | null} */
  const t = tState();
  if (!t || dv('spawn.stop') || dv('sim.freezeAI') || t.spawnStopped) return;
  const a = t.assault || (t.assault = tAssaultInit(t.stage !== 'banks'));
  const cap = Math.min(140, Math.max(0, dv('tilt.enemyCap'))),
    live = world.enemies.filter((e) => !e.dead && e.type !== 'tEngine').length;
  if (t.stage === 'boss') {
    const e = world.enemies.find((e) => !e.dead && e.type === 'tEngine');
    if (!e || e.spawn > 0 || e.tPause > 0) return;
    if (!t.bossAssault || t.bossAssault.phase !== e.tPhase)
      t.bossAssault = { phase: e.tPhase, left: dv('tilt.bossAdds'), gap: 3 };
    const b = t.bossAssault;
    b.gap -= dt * dv('spawn.rate');
    if (b.left > 0 && b.gap <= 0 && live < Math.min(cap, 72)) {
      const made = tSpawnAssaultGroup(Math.min(6, b.left, Math.min(cap, 72) - live), e.tPhase, true);
      b.left -= made;
      b.gap = made ? 4.8 : 0.25;
    }
    return;
  }
  if (a.done || t.stage !== 'banks') return;
  if (a.left <= 0 && live === 0) {
    if (a.wave === 3) {
      a.done = true;
      tNotice('ASSAULTS CLEAR / FINISH THE TARGET BANKS', 3);
      if (t.targets.every(Boolean)) tMultiball();
      return;
    }
    a.wave++;
    a.left = a.waveSize;
    a.breakT = dv('tilt.waveBreak');
    a.gap = 0;
    announce('TILT / ' + a.wave + ' OF 3', T_ASSAULT_NAMES[a.wave - 1], '', 1.6);
    world.enemyBullets = [];
  }
  if (a.breakT > 0) {
    a.breakT = Math.max(0, a.breakT - dt);
    return;
  }
  a.gap -= dt * dv('spawn.rate');
  if (a.left > 0 && a.gap <= 0 && live < cap) {
    const made = tSpawnAssaultGroup(Math.min(Math.round(dv('tilt.groupSize')), a.left, cap - live), a.wave);
    a.left -= made;
    a.gap = made ? dv('tilt.spawnGap') : 0.25;
  }
}
// Standard shots and steel balls retain their old rules. Boss shutters still gate damage.

export function tBossWarning() {
  const e = world.enemies.find((q) => q.type === 'tEngine' && !q.dead);
  if (!e || e.tTell <= 0 || e.spawn > 0) return;
  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.setLineDash([9, 9]);
  line(e.x, e.y, e.x + Math.cos(e.aim) * 600, e.y + Math.sin(e.aim) * 600, '#ffd998', 2);
  ctx.restore();
}
/** @param {{ type: string }} e */
export function isTEnemy(e) {
  return !!T_SPECS[e.type];
}
/** @param {Enemy} e */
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
export function tSkipBoss() {
  /** @type {TiltState | null} */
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
  /** @type {TiltState | null} */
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
/**
 * The Tilt Engine takes damage only from steel balls while its shutters are open; true if the hit was handled here.
 * @param {Enemy} e
 * @param {number} damage
 * @param {string} kind
 * @param {number} owner
 */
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
/**
 * @param {Enemy} e
 * @param {boolean} noDrop
 */
export function tEnemyDeath(e, noDrop) {
  tBurst(e.x, e.y, e.type === 'tThief' ? '#d49eec' : '#f5c47a', 1.1);
  if (e.tCarry) tServe(e.x, e.y, -Math.PI / 2, e.tOwner || 0);
  if (!noDrop && simRandom() < 0.2) spawnPickup(simRandom() < 0.65 ? 'cash' : 'gold', e.x, e.y);
}
/**
 * @param {Enemy} e
 * @param {number} dt
 */
export function tEnemyUpdate(e, dt, pl = world.p) {
  if (e.type === 'tEngine') return tEngineUpdate(e, dt, pl);
  e.tAge = (e.tAge || 0) + dt;
  if (e.spawn > 0) return;
  const target =
    e.type === 'tThief' && !e.tCarry
      ? /** @type {TiltState} */ (tState()).balls
          .filter((b) => b.held < 0)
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
