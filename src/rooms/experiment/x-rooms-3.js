import { ARENA_H, ARENA_W, BOUNDS, TAU } from '../../core/constants.js';
import { ctx } from '../../core/dom.js';
import { X_NAMES } from './data.js';
import {
  INK_DROPS,
  X_BOSSES,
  X_COLORS,
  X_GHOSTS,
  X_IDS,
  inkDrawEnemy,
  inkDrawPlayer,
  inkDrawWorld,
  inkEnemyAttack,
  inkFloor,
  isPaint,
  isX,
  xBoss,
  xData,
  xLocal,
  xPlayers,
  xSpawn,
} from './x-rooms-1.js';
import {
  xAction,
  xAwaken,
  xBoxes,
  xCapture,
  xCellAt,
  xCellCenter,
  xControls,
  xDetonate,
  xMove,
  xPaintDisk,
  xPaintShare,
  xPositionSafe,
} from './x-rooms-2.js';
import { doors } from '../../content/doors.js';
import { COOP_COLORS, clamp, coop, dist, settings } from '../../game/010-core.js';
import { world } from '../../game/018-state.js';
import { audio } from '../../game/020-audio.js';
import { ellipse, line, mouse, rect, ring, touch } from '../../game/030-font-sprites-prizes.js';
import { floatText, spark, upright, view } from '../../game/080-camera-combat-a.js';
import { drawTacticalRoll } from '../../game/085-camera-combat-b.js';
import { damageEnemy, drawTimedProtection, spawnPickup } from '../../game/090-pickups-damage.js';
import { roomDef } from '../../game/165-rooms-blueprints-b.js';
import { portalList } from '../../game/170-rooms-blueprints-2.js';
import { drawCircuitWorld } from '../../game/180-circuit-travel.js';
import { emitBullet } from '../../game/190-combat-systems.js';
import { drawDoor } from '../../game/210-update.js';
import {
  drawEffects,
  drawExpansionEffects,
  drawPerkEffects,
  drawPickup,
  drawShots,
  drawSponsorGift,
} from '../../game/220-draw.js';
import { addScore, hitPlayer } from '../../game/290-coop-sim.js';
import { dv } from '../../game/415-dev-tools-b.js';
import { keyRoute } from '../../game/550-menu-input.js';
export function xEnemyUpdate(e, dt, pl = world.p) {
  const x = xData();
  if (!x || !isX()) return;
  e.xAge = (e.xAge || 0) + dt;
  e.xPause = Math.max(0, (e.xPause || 0) - dt);
  e.xHitCD = Math.max(0, (e.xHitCD || 0) - dt);
  e.xOpen = Math.max(0, (e.xOpen || 0) - dt);
  if (e.spawn > 0 || x.ready > 0 || world.state.phase !== 'combat' || e.xPause > 0) return;
  const chief = X_BOSSES.includes(e.type),
    ghost = X_GHOSTS.includes(e.type);
  if (ghost && e.xHeld >= 0) return;
  if (ghost && e.xWeak > 0) {
    e.xWeak = Math.max(0, e.xWeak - dt);
    if (!e.xWeak) e.hp = Math.max(e.hp, e.maxHp * 0.5);
    return;
  }
  const target = xPlayers(pl).reduce((a, b) => (!a || dist(e, b) < dist(e, a) ? b : a), null);
  if (!target) return;
  const a = Math.atan2(target.y - e.y, target.x - e.x),
    d = dist(target, e);
  e.aim = a;
  let speed = e.speed,
    dx = Math.cos(a),
    dy = Math.sin(a);
  if (chief) {
    if (e.type === 'xForeman') {
      dx = Math.cos(e.xAge * 0.6);
      dy = Math.sin(e.xAge * 0.8) * 0.3;
    } else if (e.type === 'xPorter') {
      dx = Math.cos(e.xAge * 0.9);
      dy = Math.sin(e.xAge * 0.65);
    } else if (e.type === 'xDirector') {
      dx = Math.cos(e.xAge * 0.45);
      dy = Math.sin(e.xAge * 0.8);
    } else if (e.type === 'xCollector') {
      dx = Math.cos(e.xAge * 0.55);
      dy = Math.sin(e.xAge * 0.7);
    } else if (e.type === 'xEngine') {
      const car = x.cars.find((c) => c.id === 4);
      e.x = car.x;
      e.y = car.y;
      speed = 0;
    }
  } else if (['xBellhop', 'xMole', 'xRoller', 'xSaucer', 'xGatling'].includes(e.type) && d < 220) {
    dx = -Math.sin(a);
    dy = Math.cos(a);
    speed *= 0.55;
  }
  if (x.id === 'paint' && !chief) {
    xPaintDisk(e.x, e.y, e.type === 'xRoller' ? 35 : 20, 2);
    if (x.paint[xCellAt(e.x, e.y)] === 2) speed *= 1.35;
  }
  if (x.id === 'powder' && !chief) {
    const dirs = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ],
      choices = dirs
        .map(([nx, ny]) => ({ nx, ny, score: Math.hypot(target.x - (e.x + nx * 38), target.y - (e.y + ny * 38)) }))
        .filter((v) => xPositionSafe(e.x + v.nx * 22, e.y + v.ny * 22, e.r))
        .sort((a, b) => a.score - b.score);
    if (choices.length) {
      dx = choices[0].nx;
      dy = choices[0].ny;
    } else speed = 0;
  }
  if (x.id === 'train' && !chief) {
    const car = x.cars.find((c) => c.id === e.xCar) || x.cars[0];
    e.x = clamp(e.x + dx * speed * dt, car.x - car.w / 2 + 22, car.x + car.w / 2 - 22);
    e.y = clamp(e.y + dy * speed * dt, car.y - car.h / 2 + 22, car.y + car.h / 2 - 22);
  } else if (ghost) {
    e.x = clamp(e.x + dx * speed * dt, 65, 895);
    e.y = clamp(e.y + dy * speed * dt, 80, 470);
  } else if (e.type !== 'xEngine') {
    xMove(e, dx * speed * dt, dy * speed * dt, dt, undefined, pl);
    e.x = clamp(e.x, 50 + e.r, 910 - e.r);
    e.y = clamp(e.y, 66 + e.r, 494 - e.r);
  }
  e.shootT -= dt * dv('enemy.frequency') * dv('enemy.' + e.type + '.frequency', 1);
  if (e.xWindup > 0) {
    e.xWindup = Math.max(0, e.xWindup - dt);
    if (!e.xWindup) xEnemyAttack(e, target, pl);
  } else if (e.shootT <= 0) {
    e.xWindup = chief ? 0.8 : 0.55;
    e.heading = a;
    e.shootT = chief ? 3.4 - 0.55 * e.xPhase : e.type === 'xFuse' ? 3.3 : 2.8;
  }
  if (d < e.r + target.r && !target.xLeap) {
    if (coop.running) hitPlayer(undefined, target);
    else hitPlayer(undefined, pl);
  }
}
export function xEnemyAttack(e, target, pl = world.p) {
  if (isPaint()) {
    inkEnemyAttack(e, pl);
    return;
  }
  const x = xData(),
    phase = e.xPhase || 1;
  if (!dv('enemy.fire') || x.stage === 'clear') return;
  if (e.type === 'xForeman' || e.type === 'xFuse') {
    const q = e.type === 'xForeman' ? target : e,
      cell = xCellAt(q.x, q.y);
    if (cell >= 0 && !x.grid[cell] && x.bombs.length < 24 && !x.bombs.some((b) => b.cell === cell)) {
      const pos = xCellCenter(cell);
      x.bombs.push({ id: ++x.nextId, cell, ...pos, fuse: 1.7, owner: -1, barrel: false });
    }
    if (e.type === 'xFuse') return;
  }
  if (e.type === 'xPorter' && phase >= 2 && world.enemies.filter((e) => !e.dead).length < 14) {
    xSpawn('xWisp', 180 + (Math.sin(e.xAge) > 0 ? 600 : 0), 120, pl);
  }
  if (e.type === 'xDirector') {
    for (let i = 0; i < phase + 1; i++)
      xPaintDisk(130 + ((e.xAge * 63 + i * 251) % 700), 110 + ((i * 121 + e.xAge * 17) % 330), 55, 2);
  }
  if (e.type === 'xEngine') e.xOpen = 1.4;
  const count = X_BOSSES.includes(e.type)
    ? 3 + phase * 2
    : ['xBellhop', 'xRoller', 'xSaucer', 'xGatling'].includes(e.type)
      ? 3
      : 1;
  for (let i = 0; i < count; i++) {
    const a = e.heading + (i - (count - 1) / 2) * 0.14;
    emitBullet(e.x, e.y, a, X_BOSSES.includes(e.type) ? 155 + phase * 12 : 155, 'normal', e.type);
  }
  if (e.type === 'xCollector' && phase === 3)
    for (let i = 0; i < 12; i++) emitBullet(e.x, e.y, e.xAge * 0.2 + (i * TAU) / 12, 110, 'normal', e.type);
}
export function xWave() {
  const x = xData(),
    index = X_IDS.indexOf(x.id),
    types = [
      ['xFuse', 'xMole'],
      ['xWisp', 'xBellhop'],
      ['xDauber', 'xRoller'],
      ['xDrone', 'xSaucer'],
      ['xBandit', 'xGatling'],
    ][index];
  x.wave++;
  const count = x.stage === 'boss' ? 2 : x.id === 'haunted' ? 3 : 4;
  for (let i = 0; i < count; i++) {
    let px = 90 + ((x.wave * 197 + i * 227) % 770),
      py = i % 2 ? 100 : 450;
    if (x.id === 'powder') {
      const players = xPlayers(),
        cells = x.grid
          .map((v, i) => (v ? null : i))
          .filter((i) => i !== null && players.every((q) => dist(xCellCenter(i), q) > 130));
      if (!cells.length) continue;
      const q = xCellCenter(cells[(x.wave * 7 + i * 11) % cells.length]);
      px = q.x;
      py = q.y;
    }
    const e = xSpawn(types[i === count - 1 ? 1 : 0], px, py);
    if (x.id === 'train') {
      e.xCar = (x.wave + i) % 6;
      const car = x.cars.find((c) => c.id === e.xCar);
      e.x = car.x;
      e.y = car.y - 28;
    }
  }
}
export function xStep(dt) {
  const x = xData();
  if (!x || !isX() || world.state.phase !== 'combat') return;
  x.time += dt;
  x.ready = Math.max(0, x.ready - dt);
  for (const q of coop.running ? coop.players : [world.p]) q.xCD = Math.max(0, (q.xCD || 0) - dt);
  if (x.ready > 0) return;
  if (x.stage === 'intro') x.stage = 'objective';
  const living = xPlayers();
  if (!living.length) return;
  for (const q of living)
    if (q.xTether >= 0 && !world.enemies.some((e) => !e.dead && e.id === q.xTether && e.xHeld === (q.pid ?? 0)))
      q.xTether = -1;
  if (!x.spawnStopped && !dv('spawn.stop') && !dv('sim.freezeAI')) {
    x.spawnT -= dt;
    const cap = x.id === 'haunted' ? 12 : 26;
    if (x.spawnT <= 0 && world.enemies.filter((e) => !e.dead).length < cap) {
      xWave();
      x.spawnT = x.id === 'haunted' ? 8 : x.stage === 'boss' ? 9 : 7.5;
    }
  }
  if (dv('spawn.supplies')) {
    x.supplyT -= dt;
    if (x.supplyT <= 0) {
      const q = living[Math.floor(x.time / 10) % living.length];
      let spot = { x: clamp(q.x + 54, 80, 880), y: clamp(q.y, 100, 460) };
      if (!xPositionSafe(spot.x, spot.y, 12)) spot = { x: q.x, y: q.y };
      spawnPickup(
        Math.floor(x.time / 10) % 3 === 0
          ? 'shield'
          : x.id === 'paint'
            ? INK_DROPS[Math.floor(x.time / 10) % INK_DROPS.length]
            : roomDef().gun,
        spot.x,
        spot.y,
        25,
      );
      x.supplyT = 10;
    }
  }
  if (x.id === 'powder') {
    for (const b of x.bombs) if (!b.barrel || b.fuse < 20) b.fuse -= dt;
    for (const b of [...x.bombs]) if (!b.dead && b.fuse <= 0) xDetonate(b);
    for (const blast of x.blasts) blast.t -= dt;
    x.blasts = x.blasts.filter((b) => b.t > 0);
    if (x.stats.caches === 3) xAwaken();
  } else if (x.id === 'haunted') {
    for (const t of x.traps) t.t = Math.max(0, t.t - dt);
    for (const e of world.enemies) {
      if (e.dead || e.xHeld < 0) continue;
      const q = living.find((q) => (q.pid ?? 0) === e.xHeld);
      if (!q || q.xTether !== e.id) {
        const owner = coop.players.find((q) => q.pid === e.xHeld);
        if (owner?.xTether === e.id) owner.xTether = -1;
        e.xHeld = -1;
        e.xCapture = 0;
        continue;
      }
      const tx = q.x + Math.cos(q.aim) * 68,
        ty = q.y + Math.sin(q.aim) * 68,
        old = { x: e.x, y: e.y };
      e.x += (tx - e.x) * Math.min(1, dt * 7);
      e.y += (ty - e.y) * Math.min(1, dt * 7);
      e.xWeak = 7;
      if (dist(q, e) > 210) {
        q.xTether = -1;
        e.xHeld = -1;
        continue;
      }
      if (dist(old, e) > dt * 22)
        for (const other of world.enemies)
          if (
            other !== e &&
            !other.dead &&
            other.xHeld < 0 &&
            other.xHitCD <= 0 &&
            dist(e, other) < e.r + other.r + 8
          ) {
            other.xHitCD = 0.75;
            damageEnemy(other, 4, false, 'swing', q.pid ?? 0);
            if (!q.xSwingIds.includes(other.id)) q.xSwingIds.push(other.id);
            x.stats.swingBest = Math.max(x.stats.swingBest, q.xSwingIds.length);
            spark(other.x, other.y, '#bdffdf', 8, 120);
          }
      const ti = x.traps.findIndex((t) => t.t <= 0 && dist(t, e) < 33);
      e.xCapture = ti >= 0 ? (e.xCapture || 0) + dt : 0;
      if (e.xCapture > 0.5) xCapture(e, ti);
    }
    if (x.stats.captures >= 9) xAwaken();
  } else if (x.id === 'paint') {
    for (const pad of x.pads) {
      if (pad.done) continue;
      const covered = x.paint[xCellAt(pad.x, pad.y)] === 1;
      pad.progress = clamp(pad.progress + (covered && living.some((q) => dist(q, pad) < 48) ? dt : -dt * 0.15), 0, 4);
      if (pad.progress >= 4) {
        pad.done = true;
        floatText('PRESS CLAIMED', pad.x, pad.y - 30, '#9affed', 1.1);
        addScore(2500);
      }
    }
    if (x.pads.every((p) => p.done)) xAwaken();
  } else if (x.id === 'drift') {
    for (const rock of [...x.rocks]) {
      rock.hitT = Math.max(0, rock.hitT - dt);
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      if (rock.x < BOUNDS.l + rock.r || rock.x > BOUNDS.r - rock.r) {
        rock.vx *= -1;
        rock.x = clamp(rock.x, BOUNDS.l + rock.r, BOUNDS.r - rock.r);
      }
      if (rock.y < BOUNDS.t + rock.r || rock.y > BOUNDS.b - rock.r) {
        rock.vy *= -1;
        rock.y = clamp(rock.y, BOUNDS.t + rock.r, BOUNDS.b - rock.r);
      }
      if (rock.owner >= 0 && Math.hypot(rock.vx, rock.vy) > 55 && rock.hitT <= 0)
        for (const e of world.enemies)
          if (!e.dead && dist(e, rock) < e.r + rock.r) {
            damageEnemy(e, 9, false, 'wreckage', rock.owner);
            rock.hitT = 0.5;
            rock.vx *= -0.7;
            rock.vy *= -0.7;
            break;
          }
    }
    const chief = xBoss();
    for (const sat of x.satellites) {
      if (!chief) break;
      sat.angle += dt * 0.65;
      sat.x = chief.x + Math.cos(sat.angle) * 78;
      sat.y = chief.y + Math.sin(sat.angle) * 65;
    }
    x.satellites = x.satellites.filter((q) => !q.dead);
    for (const s of x.salvage) {
      s.x = clamp(s.x + s.vx * dt, 35, 925);
      s.y = clamp(s.y + s.vy * dt, 45, 515);
      s.vx *= Math.exp(-dt * 0.5);
      s.vy *= Math.exp(-dt * 0.5);
      const q = living.find((q) => (q.xCargo || 0) < 3 && dist(q, s) < 26);
      if (q) {
        q.xCargo = (q.xCargo || 0) + 1;
        s.taken = true;
        audio.play('cash');
      }
    }
    x.salvage = x.salvage.filter((q) => !q.taken);
    for (const q of living)
      if (q.xCargo > 0 && Math.hypot(q.x - 480, q.y - 280) < 64) {
        x.stats.delivered += q.xCargo;
        addScore(q.xCargo * 1500);
        floatText('SALVAGE +' + q.xCargo, 480, 250, '#ffd5a1', 1);
        q.xCargo = 0;
      }
    if (x.stats.delivered >= 12) xAwaken();
  } else if (x.id === 'train') {
    for (const car of x.cars) {
      const old = car.x;
      car.x = 220 + (car.id % 3) * 260 + (car.id >= 3 ? Math.sin(x.time * 0.42 + car.id * 0.8) * 57 : 0);
      car.dx = car.x - old;
      for (const q of living)
        if (!q.xLeap && Math.abs(q.x - old) < car.w / 2 && Math.abs(q.y - car.y) < car.h / 2) q.x += car.dx;
      for (const e of world.enemies) if (e.xCar === car.id) e.x += car.dx;
    }
    for (const b of x.bags)
      if (!b.taken) {
        const car = x.cars.find((c) => c.id === b.car);
        b.x = car.x + b.offset;
        b.y = car.y + 27;
        const q = living.find((q) => !q.xLeap && dist(q, b) < 25);
        if (q) {
          b.taken = true;
          x.stats[b.kind === 'bag' ? 'bags' : 'bonds']++;
          addScore(b.kind === 'bag' ? 5000 : 1500);
          floatText(b.kind === 'bag' ? 'MAIL SECURED' : 'GOLD BOND', b.x, b.y - 24, '#ffdc83', 1);
        }
      }
    if (x.stats.bags === 3) xAwaken();
  }
}
export function xObjective() {
  const x = xData();
  if (!x) return '';
  if (x.stage === 'boss') return X_NAMES[xBoss()?.type] || 'FINAL ACT';
  return (
    {
      powder: 'MAGAZINES ' + x.stats.caches + '/3 / CHAIN ' + x.stats.chain,
      haunted: 'SPIRITS ' + Math.min(9, x.stats.captures) + '/9 / WEAKEN → TETHER → TRAP',
      paint:
        'PRESSES ' + x.pads.filter((p) => p.done).length + '/3 / ' + Math.round(xPaintShareSafe() * 100) + '% PAINTED',
      drift: 'SALVAGE ' + x.stats.delivered + '/12 / CARRY ' + (world.p.xCargo || 0) + '/3',
      train: 'MAIL ' + x.stats.bags + '/3 / BONDS ' + x.stats.bonds + '/6',
    }[x.id] || ''
  );
}
export function xPaintShareSafe() {
  return xData()?.id === 'paint' ? xPaintShare() : 0;
}
export function xActionLabel() {
  if (world.circuit.current === 'haunted' && world.p.xTether >= 0) return 'RELEASE';
  return world.p.xCD > 0
    ? 'READY ' + world.p.xCD.toFixed(1) + 's'
    : { powder: 'BOMB', haunted: 'TETHER', paint: 'SQUID ROLL', drift: 'BRAKE', train: 'VAULT' }[world.circuit.current];
}
export function xPollPad() {
  if (!isX() || world.state.mode !== 'play') {
    xLocal.pad = false;
    return;
  }
  let pad;
  try {
    pad = [...(navigator.getGamepads?.() || [])].find((q) => q?.connected);
  } catch {}
  const down = !!pad?.buttons[3]?.pressed;
  if (down && !xLocal.pad) xAction();
  xLocal.pad = down;
}
export function xSetup() {
  keyRoute((e) => {
    if (
      isX() &&
      world.state.mode === 'play' &&
      e.code === 'KeyT' &&
      !e.repeat &&
      !e.target.closest?.('input,select,textarea')
    ) {
      e.preventDefault();
      e.stopImmediatePropagation();
      xAction();
    }
  });
}
export function xFloor() {
  const id = xData().id,
    key = id + ':' + ARENA_W + ':' + ARENA_H;
  if (xLocal.key === key) return xLocal.floor;
  const c = document.createElement('canvas'),
    scale = id === 'paint' ? 2 : 1;
  c.width = ARENA_W * scale;
  c.height = ARENA_H * scale;
  const g = c.getContext('2d');
  g.scale(scale, scale);
  const box = (x, y, w, h, col) => {
    g.fillStyle = col;
    g.fillRect(x, y, w, h);
  };
  const stroke = (x, y, w, h, col, width = 1) => {
    g.strokeStyle = col;
    g.lineWidth = width;
    g.strokeRect(x, y, w, h);
  };
  const word = (s, x, y, size, col) => {
    g.font = 'bold ' + size + 'px Courier New';
    g.textAlign = 'center';
    g.fillStyle = col;
    g.fillText(s, x, y);
  };
  if (id === 'powder') {
    box(0, 0, 960, 560, '#242438');
    box(30, 35, 900, 490, '#714149');
    box(58, 54, 844, 452, '#2d3444');
    for (let row = 0; row < 9; row++)
      for (let col = 0; col < 17; col++) {
        box(72 + col * 48, 64 + row * 48, 47, 47, (row + col) % 2 ? '#434557' : '#3b3d4d');
        box(75 + col * 48, 67 + row * 48, 4, 4, '#535363');
      }
    for (let i = 0; i < 30; i++) {
      box(35 + i * 30, 40, 15, 7, i % 2 ? '#f5b65e' : '#382634');
      box(35 + i * 30, 515, 15, 7, i % 2 ? '#382634' : '#f5b65e');
    }
    word('POWDER KEG', 480, 29, 15, '#ffd996');
    word('BMBP DEMOLITION COMPANY  /  MIND THE FUSE', 480, 549, 10, '#dfb09d');
  } else if (id === 'haunted') {
    box(0, 0, 960, 560, '#101626');
    box(25, 37, 910, 478, '#394449');
    box(53, 65, 854, 425, '#4e303e');
    for (let y = 75; y < 490; y += 32)
      for (let x = 60; x < 900; x += 32) {
        g.fillStyle = '#6e4554';
        g.beginPath();
        g.moveTo(x + 15, y);
        g.lineTo(x + 28, y + 14);
        g.lineTo(x + 15, y + 28);
        g.lineTo(x + 2, y + 14);
        g.closePath();
        g.fill();
        box(x + 12, y + 11, 6, 6, '#ab8562');
      }
    stroke(73, 82, 814, 389, '#bb9a64', 3);
    stroke(81, 90, 798, 373, '#806250');
    for (const x of [145, 345, 615, 815]) {
      box(x - 34, 29, 68, 49, '#bb9a64');
      box(x - 29, 33, 58, 40, '#1a2632');
      word('◇', x, 60, 27, '#9eb9a6');
    }
    box(400, 20, 160, 65, '#162735');
    stroke(405, 25, 150, 55, '#d6b681', 2);
    word('THE ASTER', 480, 49, 18, '#ffe1a8');
    word('HOTEL & SPIRITS', 480, 66, 9, '#90c9ba');
    for (const x of [35, 925])
      for (const y of [120, 240, 360, 475]) {
        box(x - 4, y - 12, 8, 25, '#c29865');
        box(x - 9, y - 10, 18, 8, '#eace9a');
      }
    word('PLEASE DO NOT DISTURB THE DEAD', 480, 539, 10, '#adbbad');
  } else if (id === 'paint') {
    inkFloor(g);
  } else if (id === 'drift') {
    box(0, 0, 960, 560, '#070f23');
    for (let i = 0; i < 200; i++) {
      const x = (i * 197 + 31) % 960,
        y = (i * 113 + 53) % 560;
      box(x, y, i % 9 === 0 ? 2 : 1, i % 9 === 0 ? 2 : 1, ['#7186a6', '#e4d3ae', '#3d557a'][i % 3]);
    }
    for (let i = 0; i < 6; i++) {
      const x = i * 181 - 100,
        y = 25 + ((i * 119) % 360);
      g.save();
      g.translate(x, y);
      g.rotate(-0.3);
      box(0, 0, 210, 64, '#12253a');
      box(18, 8, 150, 42, '#193048');
      for (let k = 0; k < 6; k++) box(k * 31, 15, 16, 29, '#0b1b2e');
      box(174, 6, 28, 52, '#594a47');
      g.restore();
    }
    stroke(14, 24, 932, 512, '#42647b', 2);
    word('STAR DRIFT / ORBITAL SALVAGE', 480, 18, 12, '#ddc4a3');
  } else {
    box(0, 0, 960, 560, '#bc6454');
    const sky = g.createLinearGradient(0, 0, 0, 560);
    sky.addColorStop(0, '#59465e');
    sky.addColorStop(0.35, '#df9368');
    sky.addColorStop(1, '#a2533d');
    g.fillStyle = sky;
    g.fillRect(0, 0, 960, 560);
    g.fillStyle = '#ffd992';
    g.beginPath();
    g.arc(755, 92, 58, 0, TAU);
    g.fill();
    for (let i = 0; i < 9; i++) {
      g.fillStyle = i % 2 ? '#845064' : '#a35b5c';
      g.beginPath();
      g.moveTo(i * 145 - 60, 240);
      g.lineTo(i * 145 + 20, 130 - (i % 3) * 19);
      g.lineTo(i * 145 + 75, 152);
      g.lineTo(i * 145 + 130, 240);
      g.fill();
    }
    word('HIGH NOON', 480, 39, 24, '#ffe3a5');
    word('THE MILLION DOLLAR MAIL RUN', 480, 58, 10, '#fce3bc');
  }
  xLocal.floor = c;
  xLocal.key = key;
  xLocal.paint = null;
  return c;
}
export function xText(s, x, y, size = 10, color = '#eee3c3') {
  upright(x, y, () => {
    ctx.save();
    ctx.font = isPaint()
      ? size < 15
        ? '800 ' + size + 'px system-ui'
        : size + 'px Showtime,Impact,sans-serif'
      : 'bold ' + size + 'px Courier New';
    ctx.textAlign = 'center';
    if (!isPaint() || size >= 15) {
      ctx.fillStyle = '#081320';
      ctx.fillText(s, x + 1, y + 1);
    }
    if (isPaint() && /^P[1-4]$/.test(s)) {
      ctx.strokeStyle = '#11182d';
      ctx.lineWidth = 2.5;
      ctx.strokeText(s, x, y);
    }
    ctx.fillStyle = color;
    ctx.fillText(s, x, y);
    ctx.restore();
  });
}
export function xDrawPowder() {
  const x = xData();
  for (let i = 0; i < x.grid.length; i++) {
    const v = x.grid[i];
    if (!v) continue;
    const q = xCellCenter(i),
      px = q.x - 22,
      py = q.y - 22;
    rect(px + 3, py + 7, 44, 43, '#131e2bb0');
    rect(px, py, 44, 42, v === 1 ? '#858d9f' : v === 3 ? '#b36b34' : '#b75d54');
    rect(px, py, 44, 5, v === 1 ? '#bec1c5' : '#e18c68');
    rect(px, py + 37, 44, 5, '#302936');
    if (v === 1) {
      rect(px + 5, py + 8, 34, 26, '#626e83');
      for (const ox of [6, 35]) for (const oy of [8, 31]) rect(px + ox, py + oy, 3, 3, '#d3ccc2');
    } else {
      line(px, py + 20, px + 44, py + 20, '#693f45', 3);
      line(px + 22, py + 5, px + 22, py + 19, '#713e46', 2);
      line(px + 12, py + 21, px + 12, py + 36, '#713e46', 2);
      if (v === 3) {
        rect(px + 10, py + 7, 24, 26, '#f7cb73');
        xText('TNT', q.x, q.y + 4, 11, '#5a3439');
      }
    }
  }
  for (const b of x.bombs) {
    const lit = b.fuse < 20;
    ellipse(b.x + 3, b.y + 8, 16, 9, '#15202bb0');
    ellipse(b.x, b.y, 14, 15, b.barrel ? '#93533d' : '#18243d');
    ring(b.x, b.y, 14, b.owner < 0 && lit ? '#f58c89' : '#ffd48c', 2);
    rect(b.x - 3, b.y - 18, 6, 8, '#a98b73');
    line(b.x, b.y - 17, b.x + 6, b.y - 23, '#e5bc78', 2);
    if (lit) {
      ellipse(b.x + 6, b.y - 23, 3 + Math.sin(x.time * 25) ** 2 * 3, 3, '#fff1ae');
      xText(Math.max(0, b.fuse).toFixed(1), b.x, b.y + 5, 10, '#ffe3ad');
    } else {
      xText('TNT', b.x, b.y + 4, 8, '#f8dcab');
    }
  }
  for (const b of x.blasts) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, b.t / 0.12);
    for (const cell of b.cells) {
      const q = xCellCenter(cell);
      rect(q.x - 23, q.y - 17, 46, 34, '#fb995a');
      rect(q.x - 15, q.y - 23, 30, 46, '#ffc976');
      rect(q.x - 9, q.y - 17, 18, 34, '#fff1bd');
    }
    ctx.restore();
  }
}
export function xDrawHaunted() {
  const x = xData();
  for (const [i, t] of x.traps.entries()) {
    ellipse(t.x, t.y, 38, 19, '#102b2e');
    ring(t.x, t.y, 34, t.t > 0 ? '#597e7b' : '#91f9d3', 2);
    ring(t.x, t.y, 24, t.t > 0 ? '#426264' : '#d9ffe7', 1);
    rect(t.x - 13, t.y - 6, 26, 14, '#ad9670');
    rect(t.x - 9, t.y - 3, 18, 7, t.t > 0 ? '#384c50' : '#cdfde2');
    xText(t.t > 0 ? 'RECHARGING' : 'TRAP ' + (i + 1), t.x, t.y + 49, 9, '#b8e8cb');
  }
  for (const b of xBoxes()) {
    ellipse(b.x + 3, b.y + 18, b.w * 0.58, 12, '#171721a0');
    rect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, '#b19a70');
    rect(b.x - b.w / 2 + 3, b.y - b.h / 2 + 3, b.w - 6, b.h - 6, '#735d62');
    rect(b.x - 5, b.y - 11, 10, 22, '#acccd0');
    ellipse(b.x, b.y - 12, 9, 4, '#ddded0');
  }
  for (const q of xPlayers())
    if (q.xTether >= 0) {
      const e = world.enemies.find((e) => e.id === q.xTether);
      if (e) {
        ctx.save();
        ctx.globalAlpha = 0.25;
        line(q.x, q.y, e.x, e.y, '#93edda', 9);
        ctx.globalAlpha = 1;
        const mx = (q.x + e.x) / 2 + Math.sin(x.time * 32) * 5,
          my = (q.y + e.y) / 2 + Math.cos(x.time * 27) * 5;
        line(q.x, q.y, mx, my, '#e4ffc6', 2);
        line(mx, my, e.x, e.y, '#9ffff0', 2);
        ctx.restore();
      }
    }
}
export function xDrawDrift() {
  const x = xData();
  ring(480, 280, 64, '#335b78', 2);
  ring(480, 280, 53, '#f3bf7e', 3);
  rect(453, 260, 54, 41, '#1c354a');
  rect(459, 267, 42, 26, '#7cafb7');
  for (let i = 0; i < 12; i++) rect(444 + i * 6, 319, 4, 7, i < x.stats.delivered ? '#ffd398' : '#25475c');
  xText('SALVAGE RECEIVER', 480, 246, 9, '#ebd5b2');
  xText(x.stats.delivered + '/12', 480, 285, 13, '#101c2b');
  for (const r of x.rocks) {
    ctx.save();
    ctx.translate(r.x, r.y);
    ctx.rotate(x.time * 0.1 + r.id);
    ctx.fillStyle = '#738092';
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = (i * TAU) / 7,
        rr = r.r * (i % 2 ? 0.82 : 1);
      if (i) ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    rect(-r.r * 0.65, -5, r.r * 1.3, 9, '#afa48f');
    rect(-6, -r.r * 0.6, 12, r.r * 1.2, '#4d6279');
    rect(-4, -r.r * 0.5, 8, 7, '#c6c2b0');
    ctx.restore();
  }
  for (const s of x.salvage) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(x.time * 1.2 + s.id);
    rect(-7, -7, 14, 14, '#cf9a58');
    rect(-4, -4, 8, 8, '#ffdf98');
    ctx.restore();
  }
  for (const s of x.satellites) {
    ring(s.x, s.y, 18, '#8abbf0', 2);
    rect(s.x - 10, s.y - 10, 20, 20, '#416885');
    rect(s.x - 5, s.y - 5, 10, 10, '#e1d2a4');
  }
  for (const q of xPlayers())
    for (let i = 0; i < (q.xCargo || 0); i++) {
      const a = x.time * 0.7 + (i * TAU) / 3;
      rect(q.x + Math.cos(a) * 25 - 4, q.y + Math.sin(a) * 25 - 4, 8, 8, '#ffcc7d');
    }
}
export function xDrawTrain() {
  const x = xData(),
    scroll = settings.fx ? x.time * 130 : 0;
  for (let i = 0; i < 20; i++) {
    const px = ((((i * 71 - scroll) % 1420) + 1420) % 1420) - 210;
    rect(px, 458 + (i % 3) * 25, 12, 3, '#d8905e');
    rect(px + 33, 66, 8, 2, '#e9b481');
  }
  for (const y of [144, 344]) {
    rect(0, y + 38, 960, 30, '#533d3b');
    for (let i = 0; i < 32; i++) {
      const px = ((((i * 40 - scroll) % 1280) + 1280) % 1280) - 160;
      rect(px, y + 31, 8, 42, '#6c4c3c');
    }
    line(0, y + 40, 960, y + 40, '#a69584', 3);
    line(0, y + 60, 960, y + 60, '#a69584', 3);
  }
  if (x.stage === 'clear') {
    for (const [y, h] of [
      [27, 61],
      [194, 122],
      [420, 112],
    ]) {
      rect(13, y, 934, h, '#896145');
      for (let i = 0; i < 50; i++) line(i * 20, y, i * 20, y + h, '#b5885a', 1);
    }
    for (const y of [88, 194, 316, 416]) line(13, y, 947, y, '#f2c986', 4);
  }
  for (let i = 0; i < 2; i++) {
    rect(330 + i * 260, 322, 40, 43, '#664839');
    for (let y = 325; y < 365; y += 8) rect(331 + i * 260, y, 40, 4, '#d4a46a');
  }
  for (const car of x.cars) {
    const px = car.x - car.w / 2,
      py = car.y - car.h / 2;
    rect(px + 5, py + 12, car.w, car.h, '#342f3da0');
    rect(px - 4, py - 4, car.w + 8, car.h + 8, car.id >= 3 ? '#344553' : '#5a313a');
    rect(px, py, car.w, car.h, car.id >= 3 ? '#63808a' : '#b56b45');
    rect(px + 8, py + 8, car.w - 16, car.h - 16, car.id >= 3 ? '#45616e' : '#94583f');
    for (let y = py + 14; y < py + car.h - 8; y += 12)
      line(px + 10, y, px + car.w - 10, y, car.id >= 3 ? '#6f9093' : '#c48154', 2);
    for (const ox of [9, car.w - 12]) for (const oy of [9, car.h - 12]) rect(px + ox, py + oy, 3, 3, '#e9bc87');
    xText(car.id < 3 ? 'BMBP EXPRESS' : 'MAIL ' + (car.id - 2), car.x, py + 24, 10, car.id < 3 ? '#edbd81' : '#d1d9ba');
  }
  if (x.stage !== 'clear')
    for (const b of xBoxes()) {
      ellipse(b.x, b.y + 16, 19, 9, '#293340a0');
      rect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, '#4b3b35');
      rect(b.x - b.w / 2 + 3, b.y - b.h / 2 + 3, b.w - 6, b.h - 6, '#b69a69');
      line(b.x - b.w / 2, b.y, b.x + b.w / 2, b.y, '#534338', 3);
    }
  for (const b of x.bags)
    if (!b.taken && Number.isFinite(b.x)) {
      if (b.kind === 'bag') {
        ellipse(b.x, b.y, 13, 15, '#e7c17d');
        rect(b.x - 8, b.y - 17, 16, 5, '#6b5342');
        xText('$', b.x, b.y + 5, 15, '#655044');
      } else {
        rect(b.x - 9, b.y - 6, 18, 12, '#ffd880');
        rect(b.x - 5, b.y - 3, 10, 6, '#fff1b0');
      }
    }
}
export function xDrawActor(e) {
  if (isPaint()) {
    inkDrawEnemy(e);
    return;
  }
  const x = xData(),
    chief = X_BOSSES.includes(e.type),
    ghost = X_GHOSTS.includes(e.type),
    r = e.r;
  upright(e.x, e.y, () => {
    ctx.save();
    ctx.translate(e.x, e.y);
    if (e.spawn > 0) ctx.globalAlpha = 0.45 + 0.4 * Math.sin(e.spawn * 20) ** 2;
    ellipse(3, r * 0.65, r * 0.92, r * 0.4, '#07132270');
    if (ghost) {
      ctx.globalAlpha *= e.xWeak > 0 ? 0.55 + 0.3 * Math.sin(x.time * 9) ** 2 : 0.9;
      const color = e.hit > 0 ? '#fff8d5' : chief ? '#ccaaec' : e.type === 'xBellhop' ? '#abf0d2' : '#c8f9e6';
      ellipse(0, -r * 0.2, r, r * 1.15, color);
      for (let i = 0; i < 4; i++)
        ellipse(-r * 0.72 + i * r * 0.48, r * 0.68 + Math.sin(x.time * 5 + i) * 3, r * 0.27, r * 0.38, color);
      rect(-r * 0.55, -r * 0.3, r * 0.28, r * 0.3, '#263f50');
      rect(r * 0.23, -r * 0.3, r * 0.28, r * 0.3, '#263f50');
      ellipse(0, r * 0.18, r * 0.23, r * 0.13, '#3b6570');
      if (e.type !== 'xWisp') {
        rect(-r * 0.9, -r * 1.15, r * 1.8, r * 0.23, '#604a77');
        rect(-r * 0.6, -r * 1.5, r * 1.2, r * 0.4, chief ? '#392d59' : '#a6637e');
        rect(-3, -r * 1.25, 6, 5, '#f6d48f');
      }
    } else if (e.type === 'xForeman') {
      rect(-33, -23, 66, 52, e.hit > 0 ? '#fff1b1' : '#687380');
      rect(-39, -28, 78, 13, '#eab769');
      rect(-25, -47, 50, 23, '#ec9c4e');
      rect(-14, -17, 28, 15, '#2a384e');
      rect(-10, -13, 7, 6, '#ffcd78');
      rect(4, -13, 7, 6, '#ffcd78');
      for (const s of [-1, 1]) {
        rect(s * 34 - 9, -5, 18, 37, '#b76749');
        rect(s * 20 - 12, 28, 24, 13, '#29394a');
      }
      rect(-13, 7, 26, 18, '#f3c67a');
      ctx.font = 'bold 10px Courier New';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#221c33';
      ctx.fillText('TNT', 0, 20);
    } else if (e.type === 'xDirector') {
      ellipse(0, 0, 37, 38, e.hit > 0 ? '#fff0dc' : '#333f62');
      ellipse(0, 0, 27, 29, '#ed719b');
      rect(-37, -8, 74, 16, '#f3c881');
      for (const s of [-1, 1]) {
        rect(s * 40 - 9, -26, 18, 53, '#323a54');
        rect(s * 40 - 6, -22, 12, 45, '#8cdace');
      }
      rect(-17, -13, 13, 8, '#26374e');
      rect(5, -13, 13, 8, '#26374e');
      rect(-10, 9, 20, 6, '#fff1b8');
    } else if (e.type === 'xCollector') {
      ellipse(0, 0, 43, 27, '#31465e');
      ellipse(0, -3, 28, 23, e.hit > 0 ? '#fff1c1' : '#ac9f8b');
      ellipse(0, -9, 20, 14, '#8cbcc4');
      for (const s of [-1, 1]) {
        rect(s * 40 - 7, -15, 14, 40, '#ad794f');
        rect(s * 40 - 3, 11, 6, 22, '#eac48c');
      }
      ellipse(0, 10, 13, 9, '#f6cf84');
    } else if (e.type === 'xEngine') {
      rect(-65, -33, 130, 70, '#3b3741');
      rect(-57, -27, 114, 56, e.hit > 0 ? '#fff0b7' : '#b8894d');
      rect(-36, -35, 72, 10, '#efd598');
      rect(-23, -44, 46, 15, '#51484a');
      ellipse(0, 2, 29, 28, e.xOpen > 0 ? '#efbe70' : '#403d45');
      ellipse(0, 2, 18, 18, e.xOpen > 0 ? '#fff2af' : '#ad8155');
      for (const side of [-1, 1]) for (let i = 0; i < 3; i++) ellipse(side * 57, -19 + i * 21, 7, 8, '#272f3d');
    } else if (x.id === 'drift') {
      ctx.rotate(e.aim + view.rotation);
      ctx.fillStyle = e.hit > 0 ? '#fff0c5' : '#9aafb8';
      ctx.beginPath();
      ctx.moveTo(r + 4, 0);
      ctx.lineTo(-r, -r);
      ctx.lineTo(-r * 0.5, 0);
      ctx.lineTo(-r, r);
      ctx.closePath();
      ctx.fill();
      rect(-r * 0.5, -3, r, 6, '#d99073');
      rect(-r - 7, -4, 8, 8, '#83dce1');
    } else {
      const suit = x.id === 'train' ? '#506579' : '#65778b';
      rect(-7, -9, 14, 21, e.hit > 0 ? '#ffe7b0' : suit);
      rect(-6, -20, 12, 12, '#ddab7c');
      rect(-10, -24, 20, 5, x.id === 'train' ? '#52363f' : '#f3b857');
      rect(-7, -29, 14, 7, x.id === 'train' ? '#815744' : '#d88c45');
      rect(-8, 12, 6, 8, '#29364b');
      rect(2, 12, 6, 8, '#29364b');
      line(6, 0, Math.cos(e.aim + view.rotation) * 23, Math.sin(e.aim + view.rotation) * 23, '#273647', 5);
      if (e.type === 'xMole' || e.type === 'xGatling') {
        rect(-r, -5, r * 2, r, '#93806c');
        rect(-4, -9, 8, 18, '#edc177');
      }
    }
    ctx.restore();
  });
  if (e.xWeak > 0 && e.xHeld < 0) xText('TETHER', e.x, e.y - e.r - 17, 9, '#d6ffe8');
  if (e.xHeld >= 0 && e.xCapture > 0) ring(e.x, e.y, e.r + 8, '#ecffba', 3);
  if (e.xWindup > 0) {
    const end = { x: e.x + Math.cos(e.heading) * 100, y: e.y + Math.sin(e.heading) * 100 };
    ctx.save();
    ctx.globalAlpha = 0.4;
    line(e.x, e.y, end.x, end.y, '#ffcfad', 2);
    ctx.restore();
  }
}
export function xDrawPlayer(q) {
  if (drawTacticalRoll(ctx, q)) return;
  if (isPaint()) {
    inkDrawPlayer(q);
    return;
  }
  if (q.deadT > 0) return;
  const x = xData(),
    col = coop.running
      ? COOP_COLORS[q.pid]
      : { powder: '#82d1bf', haunted: '#d7c695', drift: '#e69658', train: '#c99460' }[x.id];
  drawTimedProtection(ctx, q);
  upright(q.x, q.y, () => {
    ctx.save();
    ctx.translate(q.x, q.y);
    const jump = q.xLeap ? Math.sin(q.xLeap.t * Math.PI) * 32 : 0;
    ellipse(2, 11, 13, 7, '#09162780');
    ctx.translate(0, -jump);
    if (q.invuln > 0 && Math.floor(x.time * 15) % 2 === 0) ctx.globalAlpha = 0.6;
    const stride = q.moving ? Math.sin(q.walk) * 3 : 0;
    rect(-8, 8 + stride, 6, 10, '#243c4e');
    rect(2, 8 - stride, 6, 10, '#243c4e');
    rect(-9, -9, 18, 20, col);
    rect(-7, -21, 14, 14, '#edc294');
    rect(-5, -18, 10, 5, '#23394c');
    if (x.id === 'drift') {
      ring(0, -15, 13, '#e7e5d6', 3);
      rect(-12, -5, 6, 15, '#57677b');
      if (Math.hypot(q.xVX || 0, q.xVY || 0) > 35) {
        ctx.save();
        ctx.rotate(Math.atan2(q.xVY, q.xVX));
        ctx.globalAlpha = 0.8;
        line(-11, 0, -23 - Math.sin(x.time * 40) * 4, 0, '#90e5f2', 4);
        ctx.restore();
      }
    } else if (x.id === 'train') {
      rect(-15, -24, 30, 5, '#684b3d');
      rect(-9, -30, 18, 7, '#9c754e');
      rect(-9, -8, 18, 4, '#e1c681');
    } else if (x.id === 'powder') {
      rect(-10, -24, 20, 6, '#f3cb6b');
      rect(-6, -29, 12, 6, '#dfad59');
    } else if (x.id === 'haunted') {
      rect(-14, -5, 6, 21, '#647e76');
      rect(-12, -1, 3, 8, '#adf3d2');
    }
    line(4, -1, Math.cos(q.aim + view.rotation) * 21, Math.sin(q.aim + view.rotation) * 21, '#25384f', 6);
    line(4, -3, Math.cos(q.aim + view.rotation) * 21, Math.sin(q.aim + view.rotation) * 21, col, 2);
    ctx.restore();
  });
  if (coop.running) {
    ring(q.x, q.y + 12, 20, COOP_COLORS[q.pid], 1.5);
    xText('P' + (q.pid + 1), q.x, q.y - 42, 9, COOP_COLORS[q.pid]);
  }
}
export function xDrawWorld() {
  const x = xData();
  if (!x) return;
  if (isPaint()) {
    inkDrawWorld();
    return;
  }
  ctx.drawImage(xFloor(), 0, 0);
  if (x.id === 'powder') xDrawPowder();
  else if (x.id === 'haunted') xDrawHaunted();
  else if (x.id === 'drift') xDrawDrift();
  else xDrawTrain();
  drawCircuitWorld();
  drawPerkEffects();
  for (const item of world.pickups) upright(item.x, item.y, () => drawPickup(item));
  for (const gift of world.sponsorGifts) upright(gift.x, gift.y, () => drawSponsorGift(gift));
  for (const e of world.enemies) if (!e.dead) xDrawActor(e);
  for (const q of xPlayers()) xDrawPlayer(q);
  drawShots();
  drawExpansionEffects();
  drawEffects();
  const xPorts = portalList();
  for (let i = 0; i < doors.length; i++) if (xPorts.some((p) => p.side === i)) drawDoor(doors[i], i);
  if (x.ready > 0) xText(xControls(), 480, 475, 11, X_COLORS[x.id]);
  if (mouse.active && world.state.mode === 'play' && !touch.used) {
    ring(mouse.x, mouse.y, 7, X_COLORS[x.id], 1);
    line(mouse.x - 11, mouse.y, mouse.x + 11, mouse.y, X_COLORS[x.id], 1);
    line(mouse.x, mouse.y - 11, mouse.x, mouse.y + 11, X_COLORS[x.id], 1);
  }
}
