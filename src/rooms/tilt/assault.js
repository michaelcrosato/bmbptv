import { BOUNDS, TAU } from '../../core/constants.js';
import { ctx } from '../../core/dom.js';
import { isGauntlet } from '../gauntlet/gauntlet-1.js';
import { isGeoRoom } from '../geometry/geometry-1.js';
import { isHalo } from '../halo/halo-1.js';
import { isRobotron } from '../robotron/robotron-1.js';
import { T_BUMPERS } from './data.js';
import { isTilt, tMultiball, tNotice, tState } from './tilt-1.js';
import { doors } from '../../content/doors.js';
import { clamp, dist } from '../../game/010-core.js';
import { world } from '../../game/018-state.js';
import { audio } from '../../game/020-audio.js';
import { line } from '../../game/030-font-sprites-prizes.js';
import { announce } from '../../game/080-camera-combat-a.js';
import { spawnEnemy } from '../../game/085-camera-combat-b.js';
import { hasOpenDoor } from '../../game/170-rooms-blueprints-2.js';
import { coopLiving } from '../../game/240-coop-base.js';
import { dv } from '../../game/415-dev-tools-b.js';
// ARENA REFINEMENT / 13. The simulation is identical on every device.
export function drawExtendedFloor() {
  const palette = isTilt()
    ? ['#153b39', '#73baad']
    : isRobotron()
      ? ['#000208', '#ff524c']
      : isHalo()
        ? ['#273c35', '#728e7b']
        : isGauntlet()
          ? ['#272b29', '#8c8970']
          : isGeoRoom()
            ? ['#020815', '#17657c']
            : world.room === 'vault'
              ? ['#343a32', '#aa9958']
              : ['#2c3e43', '#557b7b'];
  ctx.save();
  ctx.beginPath();
  ctx.rect(-960, -560, 2880, 1680);
  ctx.rect(72, 82, 816, 395);
  ctx.clip('evenodd');
  ctx.fillStyle = palette[0];
  ctx.fillRect(-960, -560, 2880, 1680);
  if (!isRobotron()) {
    ctx.globalAlpha = isGeoRoom() ? 0.5 : 0.18;
    ctx.strokeStyle = palette[1];
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    const cell = isGauntlet() ? 32 : 40;
    for (let x = 0; x <= 960; x += cell) {
      ctx.moveTo(x, 10);
      ctx.lineTo(x, 550);
    }
    for (let y = 10; y <= 550; y += cell) {
      ctx.moveTo(0, y);
      ctx.lineTo(960, y);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = palette[1];
  ctx.lineWidth = 3;
  ctx.strokeRect(3, 13, 954, 534);
  // A narrow rail, not unused cabinet space. Gate centers match collision checks.
  for (let i = 0; i < 4; i++) {
    const d = doors[i],
      open = hasOpenDoor(i);
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(d.a);
    ctx.fillStyle = palette[0];
    ctx.fillRect(-32, -7, 64, 15);
    ctx.fillStyle = open ? '#7cf4c5' : palette[1];
    ctx.fillRect(-28, -2, 56, 4);
    if (open) {
      ctx.globalAlpha = 0.2;
      ctx.fillRect(-30, 2, 60, 14);
    }
    ctx.restore();
  }
  ctx.restore();
}

export const T_ASSAULT_NAMES = ['COIL RUSH', 'HOUSE RAID', 'JACKPOT RIOT'];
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

export function tSpawnAssaultGroup(count, wave, bossGroup = false) {
  let made = 0;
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
export function tAssaultStep(dt) {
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
