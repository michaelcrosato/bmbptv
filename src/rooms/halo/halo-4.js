import { BOUNDS, TAU } from '../../core/constants.js';
import { ctx } from '../../core/dom.js';
import { H_GUNS } from './data.js';
import {
  H_COLORS,
  hBlock,
  hBoss,
  hDrop,
  hExtract,
  hFinish,
  hHitMarine,
  hHunters,
  hLiving,
  hLocal,
  hMagazine,
  hMove,
  hRectRay,
  hRoute,
  hSafe,
  hSetNotice,
  hSquad,
  hStat,
  hState,
  isHalo,
} from './halo-1.js';
import { hDamage, hGun } from './halo-2.js';
import { hBlast, hGrenadeStep, hTrack } from './halo-3.js';
import { COOP_COLORS, clamp, coop, dist, norm, rnd, settings, simRandom } from '../../game/010-core.js';
import { pres, world } from '../../game/018-state.js';
import { audio } from '../../game/020-audio.js';
import { ellipse, line, rect } from '../../game/030-font-sprites-prizes.js';
import { floatText, upright, view } from '../../game/080-camera-combat-a.js';
import { drawTacticalRoll } from '../../game/085-camera-combat-b.js';
import { drawTimedProtection, spawnPickup } from '../../game/090-pickups-damage.js';
import { roomRecord } from '../../game/165-rooms-blueprints-b.js';
import { checkSecret } from '../../game/170-rooms-blueprints-2.js';
import { rayCircle } from '../../game/190-combat-systems.js';
import { coopEvent } from '../../game/250-coop-net-1.js';
import { addScore, hitPlayer } from '../../game/290-coop-sim.js';
import { dv } from '../../game/415-dev-tools-b.js';
import { AX, AY } from '../../game/460-adaptive-geometry.js';
export function hTravel(b, dt) {
  b.px = b.x;
  b.py = b.y;
  const dx = b.vx * dt,
    dy = b.vy * dt;
  let stop = 1;
  for (const box of hState().cover) {
    const t = hRectRay(b.x, b.y, dx, dy, box, b.r);
    if (t !== null && t >= 0 && t < stop) stop = t;
  }
  for (const [pos, d, lo, hi] of [
    [b.x, dx, BOUNDS.l, BOUNDS.r],
    [b.y, dy, BOUNDS.t, BOUNDS.b],
  ]) {
    if (d > 0) stop = Math.min(stop, (hi - pos) / d);
    else if (d < 0) stop = Math.min(stop, (lo - pos) / d);
  }
  stop = clamp(stop, 0, 1);
  b.x += dx * stop;
  b.y += dy * stop;
  b.t -= dt;
  return stop < 0.999;
}
export function hSegmentHit(b, e, r = e.r) {
  const dx = b.x - b.px,
    dy = b.y - b.py,
    len = Math.hypot(dx, dy);
  if (len < 0.001) return dist(b, e) < r + b.r ? 0 : null;
  const t = rayCircle(b.px, b.py, dx / len, dy / len, e.x, e.y, r + b.r);
  return t !== null && t <= len ? t : null;
}
export function hUpdateShots(dt) {
  const marines = hState().marines;
  for (const b of world.bullets) {
    if (b.dead) continue;
    if (!b.hitIds) b.hitIds = new Set();
    if (b.hKind === 'needle' || b.hKind === 'overcharge')
      hTrack(b, world.enemies, dt, b.hKind === 'needle' ? dv('halo.needleTurn') : 1.5);
    const wall = hTravel(b, dt),
      hits = [];
    for (const e of world.enemies) {
      if (e.dead || e.spawn > 0 || b.hitIds.has(e.id)) continue;
      const t = hSegmentHit(b, e);
      if (t !== null) hits.push({ e, t, marine: false });
    }
    // Marines do not shoot each other. Player shots stop at the first recruit,
    // including sniper rounds; cover truncates the segment before this search.
    if (b.hKind !== 'marine')
      for (const e of marines) {
        if (e.dead) continue;
        const t = hSegmentHit(b, e);
        if (t !== null) hits.push({ e, t, marine: true });
      }
    hits.sort((a, b) => a.t - b.t);
    for (const { e, t, marine } of hits) {
      if (b.dead) break;
      if (!marine) world.state.hits++;
      if (b.hKind === 'rocket') {
        const n = norm(b.x - b.px, b.y - b.py);
        b.x = b.px + n.x * t;
        b.y = b.py + n.y * t;
        hBlast(b.x, b.y, 96 * (1 + 0.3 * ((b.weaponLevel || 1) - 1)), b.damage, 'rocket', b.owner, true);
        b.dead = true;
      } else if (marine) {
        hHitMarine(e);
        b.dead = true;
      } else {
        b.hitIds.add(e.id);
        hDamage(e, b.damage, b.hKind === 'marine' ? 'kinetic' : b.hKind || 'kinetic', b.owner, { x: b.px, y: b.py });
        if (b.hWeapon !== 'sniper' || b.hitIds.size >= 2 + (b.weaponLevel || 1)) b.dead = true;
      }
    }
    if (!b.dead && (wall || b.t <= 0)) {
      b.dead = true;
      if (b.hKind === 'rocket')
        hBlast(b.x, b.y, 96 * (1 + 0.3 * ((b.weaponLevel || 1) - 1)), b.damage, 'rocket', b.owner, true);
      else if (wall)
        hBurst(b.x, b.y, b.hKind === 'needle' ? '#e6a9f8' : b.hKind === 'plasma' ? '#80e4ff' : '#dccaa0', 0.22, false);
    }
  }
  world.bullets = world.bullets.filter((b) => !b.dead);
  const living = hLiving();
  for (const b of world.enemyBullets) {
    if (b.dead) continue;
    if (b.hKind === 'needle') hTrack(b, living, dt, 0.95);
    const wall = hTravel(b, dt);
    let hit = null,
      marine = false,
      first = Infinity;
    for (const q of living) {
      const d = hSegmentHit(b, q, q.r - 1);
      if (d !== null && d < first) {
        first = d;
        hit = q;
      }
    }
    for (const m of marines) {
      if (m.dead) continue;
      const d = hSegmentHit(b, m);
      if (d !== null && d < first) {
        first = d;
        hit = m;
        marine = true;
      }
    }
    if (hit) {
      b.dead = true;
      if (b.hKind === 'fuel') {
        const n = norm(b.x - b.px, b.y - b.py);
        b.x = b.px + n.x * first;
        b.y = b.py + n.y * first;
        hBlast(b.x, b.y, 62, b.damage || 30, 'fuel', -1, false, true);
      } else if (marine) hHitMarine(hit);
      else if (coop.running) hitPlayer(b.damage || 17, hit);
      else hitPlayer(b.damage || 17);
    } else if (wall || b.t <= 0) {
      b.dead = true;
      if (b.hKind === 'fuel' && wall) hBlast(b.x, b.y, 62, b.damage || 30, 'fuel', -1, false, true);
      else if (wall) hBurst(b.x, b.y, '#84d8ed', 0.18, false);
    }
  }
  world.enemyBullets = world.enemyBullets.filter((b) => !b.dead);
}
export function hCollect(item, pl = world.p) {
  if (!isHalo()) return false;
  if (item.type === 'hMed') {
    item.collected = true;
    pl.hHP = Math.min(dv('halo.health'), pl.hHP + 40);
    pl.hGrenades = pl.hGrenades.map((n) => Math.min(4, n + 1));
    floatText('MEDKIT + GRENADES', pl.x, pl.y - 24, '#b9e7a9', 1);
    audio.play('power');
    return true;
  }
  return false;
}
export function hStep(dt) {
  const h = hState();
  if (!h || world.state.phase === 'transition') return;
  h.time += dt;
  h.noticeT = Math.max(0, h.noticeT - dt);
  h.ready = Math.max(0, h.ready - dt);
  for (const c of h.corpses) c.t -= dt;
  h.corpses = h.corpses.filter((c) => c.t > 0);
  for (const r of h.racks) if (r.dropped) r.t -= dt;
  h.racks = h.racks.filter((r) => !r.dropped || r.t > 0);
  if (world.state.phase !== 'combat') return;
  hGrenadeStep(dt);
  const living = hLiving();
  if (!living.length || h.ready > 0) return;
  if (!dv('sim.freezeAI'))
    for (const drop of h.drops) {
      drop.t -= dt * dv('spawn.rate');
      if (drop.t <= 0 && world.enemies.filter((e) => !e.dead).length + 5 <= dv('halo.enemyCap')) {
        if (!dv('spawn.stop') && !h.spawnStopped) {
          hSquad(drop.x, drop.y, drop.kind);
          h.waves++;
          hBurst(drop.x, drop.y, '#a7b8fe', 1);
        }
        drop.done = true;
      }
    }
  h.drops = h.drops.filter((d) => !d.done);
  for (const m of h.marines) {
    m.hitT = Math.max(0, m.hitT - dt);
    if (m.dead) continue;
    const nearest = living.reduce((a, b) => (dist(m, a) < dist(m, b) ? a : b), living[0]);
    if (!m.saved && dist(m, nearest) < 30) {
      m.saved = true;
      hStat('marines');
      roomRecord().hMarines = h.stats.marines;
      nearest.hHP = Math.min(dv('halo.health'), nearest.hHP + 25);
      hBurst(m.x, m.y, '#cadf99', 0.8);
      hSetNotice('MARINE RALLIED / ' + h.stats.marines + ' OF 3 / SQUAD SUPPORT ACTIVE', 3);
      checkSecret();
    }
    if (!m.saved || dv('sim.freezeAI')) continue;
    const offset = (m.id - 1) * 30,
      goal = hSafe(nearest.x + offset, nearest.y + 37, 9),
      tmp = { x: m.x, y: m.y, r: 9 };
    if (dist(m, goal) > 38) {
      tmp.id = -100 - m.id;
      const next = hRoute(tmp, goal),
        n = norm(next.x - m.x, next.y - m.y);
      hMove(tmp, n.x * 145 * dt, n.y * 145 * dt);
      m.x = tmp.x;
      m.y = tmp.y;
    }
    m.fireT -= dt;
    if (m.fireT <= 0 && dv('halo.marineFire')) {
      const target = world.enemies
        .filter((e) => !e.dead && e.spawn <= 0 && !hBlock(m, e) && dist(m, e) < 430)
        .sort((a, b) => dist(m, a) - dist(m, b))[0];
      if (target) {
        const a = Math.atan2(target.y - m.y, target.x - m.x);
        m.aim = a;
        world.bullets.push({
          x: m.x,
          y: m.y,
          px: m.x,
          py: m.y,
          vx: Math.cos(a) * 800,
          vy: Math.sin(a) * 800,
          angle: a,
          type: 'hShot',
          hKind: 'marine',
          hWeapon: 'assault',
          t: 0.7,
          r: 2,
          damage: dv('halo.marineDamage'),
          owner: nearest.pid ?? 0,
          hitIds: new Set(),
          dead: false,
        });
      }
      m.fireT = 0.65;
    }
  }
  if (h.stage === 'relays') {
    for (const relay of h.relays) {
      if (relay.captured) continue;
      const allies = hLiving().filter((q) => dist(q, relay) < dv('halo.captureRadius'));
      relay.contested = world.enemies.some((e) => !e.dead && e.spawn <= 0 && dist(e, relay) < dv('halo.contestRadius'));
      if (allies.length && !relay.contested) {
        relay.progress = Math.min(1, relay.progress + dt / dv('halo.captureSeconds'));
        if (relay.progress >= 1) {
          relay.captured = true;
          hStat('relays');
          addScore(2000);
          hRing(relay.x, relay.y, '#c0f5a7', 100, 0.6);
          hBurst(relay.x, relay.y, '#c0f5a7', 1.5);
          for (const q of hLiving()) {
            q.hShield = dv('halo.shield');
            q.hGrenades = q.hGrenades.map((n) => Math.min(4, n + 1));
          }
          if (relay.id === 'armory') {
            for (const r of h.racks) r.locked = false;
            for (const q of hLiving())
              for (const gun of q.hGuns) {
                gun.ammo = hMagazine(gun, q);
                gun.reload = 0;
              }
          }
          hSetNotice(
            relay.id === 'comms'
              ? 'COMMS SECURED / CAMOUFLAGED ELITES ARE NOW VISIBLE'
              : relay.id === 'armory'
                ? 'ARMORY SECURED / ROCKET RACK UNLOCKED. WEAPONS REFILLED.'
                : 'SHIELD RELAY SECURED / FASTER RECHARGE. RETURN HERE FOR HEALTH.',
            5,
          );
          hDrop(relay.x, AY(125), relay.id === 'comms' ? 'sword' : relay.id === 'armory' ? 'shield' : 'sniper');
        }
      }
    }
    if (h.relays.every((r) => r.captured) && world.enemies.every((e) => e.dead) && h.drops.length === 0) hHunters();
  }
  const field = h.relays.find((r) => r.id === 'shield' && r.captured);
  if (field)
    for (const q of hLiving())
      if (dist(q, field) < 65 && q.hHitT <= 0) q.hHP = Math.min(dv('halo.health'), q.hHP + 12 * dt);
  if (h.stage === 'hunters' && world.enemies.every((e) => e.dead) && !h.drops.length) hBoss();
  if (h.stage === 'zealot' && h.bossDead && world.enemies.every((e) => e.dead) && !h.drops.length) hExtract();
  if (h.stage === 'extract') {
    const inPad = hLiving().some((q) => dist(q, { x: AX(480), y: AY(300) }) < dv('halo.evacRadius'));
    if (inPad) h.extraction += dt;
    if (h.extraction >= dv('halo.evacSeconds')) hFinish();
  }
  if (dv('spawn.supplies')) {
    h.supplyT -= dt;
    if (h.supplyT <= 0) {
      const q = hLiving()[0],
        pos = hSafe(q.x + 35, q.y + 20, 10);
      spawnPickup('hMed', pos.x, pos.y, 30);
      h.supplyT = dv('halo.supplyGap');
    }
  }
}
export function hRing(x, y, color, r = 50, life = 0.4) {
  hLocal.rings.push({ x, y, color, r, t: life, max: life });
  if (hLocal.rings.length > 28) hLocal.rings.shift();
}
export function hBurst(x, y, color, power = 1, send = true) {
  const count = Math.round((settings.fx ? 19 : 5) * power * dv('halo.particles') * dv('fx.particles'));
  for (let i = 0; i < count; i++) {
    const a = simRandom() * TAU,
      s = rnd(40, 180) * Math.sqrt(power),
      t = rnd(0.18, 0.6);
    hLocal.fx.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      t,
      max: t,
      color,
      size: rnd(0.8, 2.5),
      a,
      spin: rnd(-8, 8),
    });
  }
  const cap = Math.min(900, dv('halo.particleCap'));
  if (hLocal.fx.length > cap) hLocal.fx.splice(0, hLocal.fx.length - cap);
  if (send && power >= 0.7) coopEvent('hBurst', { x, y, color, power });
}
export function hFX(dt) {
  for (const f of hLocal.fx) {
    f.t -= dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.vx *= Math.exp(-3 * dt);
    f.vy *= Math.exp(-3 * dt);
    f.a += f.spin * dt;
  }
  hLocal.fx = hLocal.fx.filter((f) => f.t > 0);
  for (const r of hLocal.rings) r.t -= dt;
  hLocal.rings = hLocal.rings.filter((r) => r.t > 0);
}
export function hText(text, x, y, size = 10, color = '#cde4cc', align = 'center') {
  upright(x, y, () => {
    ctx.save();
    ctx.font = 'bold ' + Math.max(size, 8 / Math.max(0.25, view.scale)) + 'px "Courier New",monospace';
    ctx.textAlign = align;
    ctx.fillStyle = '#030b0a';
    ctx.fillText(text, x + 1, y + 2);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    ctx.restore();
  });
}
export function hPoly(points, fill, stroke = null, width = 1) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}
export function hCircle(x, y, r, color, width = 1) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}
export function hIsCloaked(e) {
  const h = hState(),
    comms = h?.relays.find((r) => r.id === 'comms')?.captured;
  return (
    (e.type === 'hStalker' || (e.type === 'hZealot' && e.hPhase >= 2)) &&
    e.hReveal <= 0 &&
    (!comms || e.type === 'hZealot') &&
    h?.time % 2.8 > (comms ? 0.9 : 0.45) &&
    e.hAction !== 'dash'
  );
}
export function hDrawGun(id, x, y, a = 0, scale = 1) {
  const w = H_GUNS[id] || H_GUNS.assault;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.scale(scale, scale);
  if (id === 'sword') {
    ctx.shadowColor = '#83dfff';
    ctx.shadowBlur = settings.fx ? 8 : 0;
    hPoly(
      [
        [2, 0],
        [11, -4],
        [42, -5],
        [22, 0],
        [42, 5],
        [11, 4],
      ],
      '#bcefff',
      '#4cc9ff',
    );
    rect(-4, -3, 11, 6, '#364e5d');
  } else if (id === 'needler') {
    hPoly(
      [
        [-12, 4],
        [-9, -6],
        [4, -7],
        [13, -2],
        [9, 5],
      ],
      '#593c79',
      '#d29bf0',
    );
    for (let i = 0; i < 5; i++)
      hPoly(
        [
          [-8 + i * 4, -5],
          [-10 + i * 4, -15 + Math.abs(i - 2) * 2],
          [-4 + i * 4, -6],
        ],
        '#f4a8ec',
      );
  } else if (id === 'plasmaPistol' || id === 'plasmaRifle') {
    hPoly(
      [
        [-9, 4],
        [-12, -3],
        [-5, -8],
        [9, -5],
        [16, 0],
        [10, 5],
      ],
      id === 'plasmaRifle' ? '#5793b5' : '#5b658f',
      '#a3dae5',
    );
    rect(8, -2, 10, 4, w.color);
  } else if (id === 'rocket') {
    rect(-13, -8, 31, 15, '#576b48');
    rect(-13, -8, 31, 3, '#a4b787');
    rect(8, -9, 14, 4, '#343e3f');
    rect(8, 6, 14, 4, '#343e3f');
    rect(-5, -2, 15, 4, '#1c2929');
  } else {
    const long = id === 'sniper' ? 43 : id === 'shotgun' ? 32 : 25;
    hPoly(
      [
        [-12, -4],
        [12, -4],
        [12, -2],
        [long, -2],
        [long, 2],
        [10, 2],
        [7, 6],
        [-12, 5],
      ],
      '#718075',
      '#c3cec0',
    );
    rect(-4, -3, 11, 5, '#293534');
    if (id === 'sniper' || id === 'battle') {
      rect(-2, -7, 13, 4, '#172e30');
      rect(6, -7, 4, 2, '#85dcd2');
    }
    if (id === 'magnum') {
      rect(-8, 4, 6, 6, '#47534d');
    }
  }
  ctx.restore();
}
export function hDrawActor(e, player = false, marine = false) {
  if (player && drawTacticalRoll(ctx, e)) return;
  const type = player ? 'player' : marine ? 'marine' : e.type,
    a = e.aim || 0,
    cloak = !player && !marine && hIsCloaked(e);
  ctx.save();
  ctx.translate(e.x, e.y);
  ellipse(0, 5, e.r || 12, (e.r || 12) * 0.45, '#01060695');
  if (cloak) ctx.globalAlpha = 0.18 + 0.07 * Math.sin(pres.clock * 19 + e.id);
  if (!player && !marine && e.spawn > 0) {
    ctx.globalAlpha = 0.4;
    hCircle(0, 0, e.r + 9, '#aaceed', 1.5);
    ctx.restore();
    hText('DROP', e.x, e.y - 24, 8, '#a2bbd5');
    return;
  }
  if (player && e.invuln > 0 && Math.floor(pres.clock * 10) % 2) ctx.globalAlpha = 0.55;
  ctx.rotate(a);
  const c = player ? '#809661' : marine ? '#a6ae82' : H_COLORS[type] || '#9abda1',
    dark = player ? '#344c35' : marine ? '#424c35' : type === 'hGrunt' ? '#695337' : '#293f58',
    size = player ? 1 : marine ? 0.78 : type === 'hHunter' ? 1.7 : type === 'hZealot' ? 1.35 : 1;
  ctx.scale(size, size);
  if (type === 'hGrunt') {
    ellipse(-4, 0, 10, 12, '#1d3032');
    hPoly(
      [
        [-11, -5],
        [-12, -11],
        [2, -9],
        [7, -5],
        [7, 6],
        [-3, 10],
        [-10, 5],
      ],
      '#cd8b4c',
      '#ecc18a',
    );
    rect(-17, -4, 9, 8, '#75939b');
    rect(-16, -2, 3, 4, '#8adee8');
    ellipse(5, 0, 6, 6, '#657878');
    rect(6, -3, 4, 6, '#d1d8c2');
    rect(10, -2, 3, 4, '#15272c');
    rect(-6, -15, 10, 4, dark);
    rect(-6, 11, 10, 4, dark);
    hDrawGun('plasmaPistol', 7, 10, 0, 0.6);
  } else {
    // Feet, articulated shoulder plates, chest, helmet, and visor.
    const stride = Math.sin(e.walk ?? pres.clock * 5) * 2;
    hPoly(
      [
        [-12, -9],
        [-18 - stride, -10],
        [-18, -4],
        [-7, -3],
      ],
      dark,
    );
    hPoly(
      [
        [-12, 9],
        [-18 + stride, 10],
        [-18, 4],
        [-7, 3],
      ],
      dark,
    );
    hPoly(
      [
        [-11, -8],
        [-2, -11],
        [8, -7],
        [10, 0],
        [7, 8],
        [-2, 11],
        [-12, 7],
      ],
      c,
      '#c7d7bb',
      0.8,
    );
    hPoly(
      [
        [-6, -15],
        [3, -16],
        [8, -10],
        [-2, -7],
        [-8, -10],
      ],
      c,
    );
    hPoly(
      [
        [-6, 15],
        [3, 16],
        [8, 10],
        [-2, 7],
        [-8, 10],
      ],
      c,
    );
    hPoly(
      [
        [0, -5],
        [7, -6],
        [13, -3],
        [13, 3],
        [7, 6],
        [0, 5],
      ],
      dark,
    );
    hPoly(
      [
        [7, -4],
        [14, -3],
        [14, 3],
        [7, 4],
      ],
      player ? '#ecc773' : type === 'hZealot' ? '#f8dfba' : '#abe4f0',
    );
    rect(-7, -4, 5, 8, dark);
    if (type === 'hHunter') {
      for (let i = -2; i <= 2; i++) ellipse(-12, i * 3.3, 2.6, 2.2, '#ffb164');
      hPoly(
        [
          [5, -20],
          [18, -17],
          [23, -6],
          [18, 4],
          [8, 0],
        ],
        '#456db1',
        '#9fc5ec',
        1.2,
      );
      hPoly(
        [
          [3, 13],
          [20, 11],
          [25, 17],
          [18, 23],
          [2, 20],
        ],
        '#344f73',
        '#80a7c6',
      );
      ellipse(23, 16, 5, 5, '#a0f884');
      for (let i = 0; i < 3; i++)
        hPoly(
          [
            [-9, -6 + i * 6],
            [-20, -7 + i * 6],
            [-12, -3 + i * 6],
          ],
          '#6e86a9',
        );
    } else if (type === 'hJackal') {
      hDrawGun('plasmaPistol', 8, 9, 0, 0.7);
      if (e.hShield > 0) {
        ctx.save();
        ctx.globalAlpha *= 0.65;
        ctx.fillStyle = '#3abbdd35';
        ctx.beginPath();
        ctx.arc(9, 0, 23, -Math.PI * 0.46, Math.PI * 0.46);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = e.hit > 0 ? '#efffff' : '#7de8ff';
        ctx.lineWidth = 3;
        ctx.stroke();
        for (let i = -2; i <= 2; i++) line(20, -15 + i * 7, 28, -10 + i * 5, '#a4f9ff44', 1);
        ctx.restore();
      }
    } else if (type === 'hStalker' || (type === 'hZealot' && e.hPhase >= 2)) hDrawGun('sword', 5, 12, -0.04, 0.95);
    else
      hDrawGun(
        player ? hGun(e)?.id || 'assault' : marine ? 'assault' : type === 'hSniper' ? 'sniper' : 'plasmaRifle',
        7,
        10,
        0,
        0.67,
      );
  }
  ctx.restore();
  if (!player && !marine) {
    if (e.hShield > 0 && e.type !== 'hJackal' && !cloak) {
      ctx.save();
      ctx.globalAlpha = e.hit > 0 ? 0.9 : 0.22;
      hCircle(e.x, e.y, e.r + 6, '#95c8ff', e.hit > 0 ? 2.5 : 1);
      ctx.restore();
    }
    if (e.hNails > 0) {
      for (let i = 0; i < e.hNails; i++) {
        const n = (i * TAU) / 7;
        line(
          e.x + Math.cos(n) * (e.r + 2),
          e.y + Math.sin(n) * (e.r + 2),
          e.x + Math.cos(n) * (e.r + 9),
          e.y + Math.sin(n) * (e.r + 9),
          '#ff99e7',
          2,
        );
      }
    }
    if ((e.hit > 0 || e.hAction === 'retreat' || e.hFear > 0 || dv('halo.enemyBars')) && !cloak) {
      upright(e.x, e.y, () => {
        rect(e.x - 16, e.y - e.r - 14, 32, 3, '#102c2e');
        rect(e.x - 16, e.y - e.r - 14, (32 * e.hp) / e.maxHp, 3, e.hFear > 0 ? '#e9c279' : '#b1bf80');
        if (e.hShieldMax) {
          rect(e.x - 16, e.y - e.r - 19, 32, 2, '#1d344c');
          rect(e.x - 16, e.y - e.r - 19, (32 * e.hShield) / e.hShieldMax, 2, '#91d4f5');
        }
      });
    }
  } else if (player) {
    if (coop.running) {
      hCircle(e.x, e.y, 24, COOP_COLORS[e.pid] || '#bbdf9c', 1.5);
      hText(
        'P' + (e.pid + 1) + (e.pid === coop.myId ? ' / YOU' : ''),
        e.x,
        e.y + 34,
        8,
        COOP_COLORS[e.pid] || '#bbdf9c',
      );
    }
    drawTimedProtection(ctx, e);
    if (e.hShield > 0) {
      ctx.save();
      ctx.globalAlpha = e.hFlash > 0.1 ? 0.8 : 0.17;
      hCircle(e.x, e.y, 21, '#91deec', e.hFlash > 0.1 ? 3 : 1);
      ctx.restore();
    }
    if (e.hSwing > 0) {
      ctx.save();
      ctx.strokeStyle = hGun(e)?.id === 'sword' ? '#c6f2ff' : '#dfe4b4';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(e.x, e.y, 46, e.hSwingAim - 0.8, e.hSwingAim + 0.8);
      ctx.stroke();
      ctx.restore();
    }
  }
}
export function hSurround() {
  const w = view.w,
    h = view.h;
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#071c20');
  bg.addColorStop(0.55, '#071319');
  bg.addColorStop(1, '#12231e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  let seed = 913;
  for (let i = 0; i < 110; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const x = ((seed % 10000) / 10000) * w;
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const y = ((seed % 10000) / 10000) * h;
    ctx.globalAlpha = 0.15 + (i % 4) * 0.1;
    rect(x, y, i % 13 === 0 ? 2 : 1, 1, '#cee9d9');
  }
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.translate(w * 0.58, h * 0.3);
  ctx.rotate(-0.52);
  ctx.scale(1, 0.3);
  const radius = Math.max(w, h) * 0.65;
  ctx.strokeStyle = '#84938916';
  ctx.lineWidth = 58;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = '#b2d1b92c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, radius - 25, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = '#456c6c55';
  ctx.lineWidth = 1;
  for (let i = 0; i < 65; i++) {
    const a = (i * TAU) / 65;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (radius - 27), Math.sin(a) * (radius - 27));
    ctx.lineTo(Math.cos(a) * (radius + 28), Math.sin(a) * (radius + 28));
    ctx.stroke();
  }
  ctx.restore();
}
