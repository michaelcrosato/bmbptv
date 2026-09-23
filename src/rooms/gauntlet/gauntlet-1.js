import { BOUNDS, TAU } from '../../core/constants.js';
import { gChoiceBegin } from './class-choice.js';
import { G_HEROES, G_SPECS } from './data.js';
import { clamp, coop, dist, money, rnd, settings, simRandom } from '../../game/010-core.js';
import { setPhase, world } from '../../game/018-state.js';
import { audio } from '../../game/020-audio.js';
import { bonusValue, prizePayout } from '../../game/040-weapons-perks.js';
import { randomGun } from '../../game/070-vehicles-sponsors-host.js';
import { announce, floatText, spark } from '../../game/080-camera-combat-a.js';
import { clearWave, spawnEnemy } from '../../game/085-camera-combat-b.js';
import { damageEnemy, spawnPickup, timedProtection } from '../../game/090-pickups-damage.js';
import { arcadeInputBlocked } from '../../game/110-secrets-arcade-stage.js';
import { roomRecord } from '../../game/165-rooms-blueprints-b.js';
import { checkSecret, clampPlayerToRoom } from '../../game/170-rooms-blueprints-2.js';
import { emitBullet } from '../../game/190-combat-systems.js';
import { G_RANGED, nearby, rocketBlast, splash } from '../../game/200-player-enemies.js';
import { updateHUD } from '../../game/230-render-hud.js';
import { coopLiving } from '../../game/240-coop-base.js';
import { coopEvent } from '../../game/250-coop-net-1.js';
import { coopAction } from '../../game/265-coop-net-b.js';
import { recordBump } from '../../game/280-records.js';
import { addScore, hitPlayer } from '../../game/290-coop-sim.js';
import { dev, dv } from '../../game/415-dev-tools-b.js';
export const G_WALLS = [
  { x: 288, y: 144, w: 32, h: 96 },
  { x: 288, y: 320, w: 32, h: 80 },
  { x: 640, y: 144, w: 32, h: 96 },
  { x: 640, y: 320, w: 32, h: 80 },
  { x: 336, y: 80, w: 112, h: 32 },
  { x: 512, y: 80, w: 112, h: 32 },
  { x: 336, y: 112, w: 32, h: 64 },
  { x: 336, y: 240, w: 32, h: 64 },
  { x: 592, y: 112, w: 32, h: 64 },
  { x: 592, y: 240, w: 32, h: 64 },
  { x: 368, y: 272, w: 80, h: 32 },
  { x: 512, y: 272, w: 80, h: 32 },
  { x: 112, y: 272, w: 112, h: 24 },
  { x: 736, y: 272, w: 112, h: 24 },
];
export const G_GATES = [
  { x: 448, y: 272, w: 64, h: 32, key: 'gate' },
  { x: 336, y: 176, w: 32, h: 64, key: 'flanks' },
  { x: 592, y: 176, w: 32, h: 64, key: 'flanks' },
  { x: 448, y: 80, w: 64, h: 32, key: 'crown' },
];
export const G_SOURCES = [
  { x: 176, y: 176, type: 'gGhost', key: false },
  { x: 176, y: 384, type: 'gGrunt', key: true },
  { x: 784, y: 176, type: 'gDemon', key: false },
  { x: 784, y: 384, type: 'gLobber', key: true },
];
export const G_TORCHES = [
  [80, 96],
  [272, 128],
  [320, 256],
  [688, 128],
  [880, 96],
  [272, 416],
  [688, 416],
  [400, 116],
  [560, 116],
  [80, 458],
  [880, 458],
];
export const G_TELEPORTS = [
  { x: 112, y: 128, to: 1 },
  { x: 848, y: 432, to: 0 },
];
export const gRuntime = { fields: new Map(), fieldT: 0, walls: null, wallKey: '', fx: [], potionPad: false };
export function isGauntlet() {
  return world.room === 'gauntlet';
}
export function gState() {
  return isGauntlet() ? world.state.gauntlet : null;
}
export function isGEnemy(e) {
  return !!G_SPECS[e.type];
}
export function gHero(q = world.p) {
  return G_HEROES[q.gHero] || G_HEROES.warrior;
}
export function gWalls() {
  const g = gState(),
    key = g ? [g.gate, g.flanks, g.crown].join(',') : 'closed';
  if (gRuntime.wallKey !== key || !gRuntime.walls) {
    gRuntime.wallKey = key;
    gRuntime.walls = [...G_WALLS, ...G_GATES.filter((w) => !g?.[w.key])];
    gRuntime.fields.clear();
  }
  return gRuntime.walls;
}
export function gIntersects(x, y, r, w) {
  const nx = clamp(x, w.x, w.x + w.w),
    ny = clamp(y, w.y, w.y + w.h);
  return (x - nx) ** 2 + (y - ny) ** 2 < r * r;
}
export function gBlocked(x, y, r = 10) {
  return x < BOUNDS.l || x > BOUNDS.r || y < BOUNDS.t || y > BOUNDS.b || gWalls().some((w) => gIntersects(x, y, r, w));
}
export function gSafe(x, y, r = 10) {
  x = clamp(x, BOUNDS.l + r / 4, BOUNDS.r - r / 4);
  y = clamp(y, BOUNDS.t + r / 4, BOUNDS.b - r / 4);
  if (!gBlocked(x, y, r)) return { x, y };
  for (let rad = 8; rad < 900; rad += 8)
    for (let k = 0; k < 20; k++) {
      const a = (k * TAU) / 20,
        nx = x + Math.cos(a) * rad,
        ny = y + Math.sin(a) * rad;
      if (!gBlocked(nx, ny, r)) return { x: nx, y: ny };
    }
  return { x: 480, y: 420 };
}
export function gMove(q, dx, dy, ghost = false, pl = world.p) {
  if (ghost) {
    q.x = clamp(q.x + dx, BOUNDS.l, BOUNDS.r);
    q.y = clamp(q.y + dy, BOUNDS.t, BOUNDS.b);
    return;
  }
  const r = q.r || 10,
    steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 7));
  dx /= steps;
  dy /= steps;
  for (let i = 0; i < steps; i++) {
    if (!gWalls().some((w) => gIntersects(q.x + dx, q.y, r, w))) q.x += dx;
    if (!gWalls().some((w) => gIntersects(q.x, q.y + dy, r, w))) q.y += dy;
  }
  if (q === pl) clampPlayerToRoom(pl);
  else {
    q.x = clamp(q.x, BOUNDS.l, BOUNDS.r);
    q.y = clamp(q.y, BOUNDS.t, BOUNDS.b);
  }
  // Spawn, resize and test jumps can place a unit inside a wall. Recover once, without crossing it during normal movement.
  if (gWalls().some((w) => gIntersects(q.x, q.y, r, w))) Object.assign(q, gSafe(q.x, q.y, r));
}
export function gRay(x, y, dx, dy, limit = 2000, pad = 0) {
  let nearest = limit;
  for (const w of gWalls()) {
    let lo = 0,
      hi = nearest;
    if (Math.abs(dx) < 0.00001) {
      if (x < w.x - pad || x > w.x + w.w + pad) lo = Infinity;
    } else {
      let t1 = (w.x - pad - x) / dx,
        t2 = (w.x + w.w + pad - x) / dx;
      if (t1 > t2) {
        const t = t1;
        t1 = t2;
        t2 = t;
      }
      lo = Math.max(lo, t1);
      hi = Math.min(hi, t2);
    }
    if (lo !== Infinity) {
      if (Math.abs(dy) < 0.00001) {
        if (y < w.y - pad || y > w.y + w.h + pad) lo = Infinity;
      } else {
        let t1 = (w.y - pad - y) / dy,
          t2 = (w.y + w.h + pad - y) / dy;
        if (t1 > t2) {
          const t = t1;
          t1 = t2;
          t2 = t;
        }
        lo = Math.max(lo, t1);
        hi = Math.min(hi, t2);
      }
    }
    if (lo <= hi && hi >= 0) nearest = Math.min(nearest, Math.max(0, lo));
  }
  return nearest;
}
export function gVisible(a, b, pad = 0) {
  const d = dist(a, b);
  return d < 0.01 || gRay(a.x, a.y, (b.x - a.x) / d, (b.y - a.y) / d, d, pad) >= d - 0.1;
}
export function gFlow(q, target) {
  if (gVisible(q, target, q.r + 1)) return Math.atan2(target.y - q.y, target.x - q.x);
  const cell = 16,
    nx = 60,
    ny = 34,
    ox = 0,
    oy = 10,
    tx = clamp(Math.floor((target.x - ox) / cell), 0, nx - 1),
    ty = clamp(Math.floor((target.y - oy) / cell), 0, ny - 1),
    key = tx + ',' + ty + ',' + (q.r > 18 ? 1 : 0);
  let f = gRuntime.fields.get(key);
  if (!f) {
    const size = nx * ny,
      d = new Int16Array(size);
    d.fill(-1);
    const todo = new Int16Array(size);
    let start = tx + ty * nx;
    const radius = q.r > 18 ? 28 : 13;
    const pass = (i) => !gBlocked(ox + (i % nx) * cell + 8, oy + Math.floor(i / nx) * cell + 8, radius);
    if (!pass(start)) {
      let best = Infinity;
      for (let i = 0; i < size; i++)
        if (pass(i)) {
          const dd = ((i % nx) - tx) ** 2 + (Math.floor(i / nx) - ty) ** 2;
          if (dd < best) {
            best = dd;
            start = i;
          }
        }
    }
    let head = 0,
      tail = 0;
    todo[tail++] = start;
    d[start] = 0;
    while (head < tail) {
      const i = todo[head++],
        cx = i % nx,
        cy = Math.floor(i / nx);
      for (const [xx, yy] of [
        [cx - 1, cy],
        [cx + 1, cy],
        [cx, cy - 1],
        [cx, cy + 1],
      ]) {
        if (xx < 0 || xx >= nx || yy < 0 || yy >= ny) continue;
        const k = xx + yy * nx;
        if (d[k] < 0 && pass(k)) {
          d[k] = d[i] + 1;
          todo[tail++] = k;
        }
      }
    }
    f = d;
    gRuntime.fields.set(key, f);
  }
  const x = clamp(Math.floor((q.x - ox) / cell), 0, nx - 1),
    y = clamp(Math.floor((q.y - oy) / cell), 0, ny - 1);
  let best = Infinity,
    result = null;
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const xx = x + i,
        yy = y + j;
      if (xx < 0 || xx >= nx || yy < 0 || yy >= ny || f[xx + yy * nx] < 0) continue;
      const to = { x: ox + xx * cell + 8, y: oy + yy * cell + 8 };
      if (!gVisible(q, to, q.r + 1)) continue;
      const cost = f[xx + yy * nx] * cell + dist(q, to);
      if (cost < best) {
        best = cost;
        result = to;
      }
    }
  return result ? Math.atan2(result.y - q.y, result.x - q.x) : Math.atan2(target.y - q.y, target.x - q.x);
}
export function gSetHero(q, id, refill = false) {
  if (!G_HEROES[id]) id = 'warrior';
  const ratio = q.gHPMax ? clamp(q.gHP / q.gHPMax, 0, 1) : 1;
  q.gHero = id;
  q.gHPMax = G_HEROES[id].hp * dv('gnt.vitalityScale');
  q.gHP = refill ? q.gHPMax : q.gHPMax * ratio;
  q.gChosen = true;
}
export function gInitEnemy(e) {
  e.gAge = 0;
  e.gPhase = 1;
  e.gAction = '';
  e.gWindup = 0;
  e.gVX = 0;
  e.gVY = 0;
  e.gSummon = 5;
  e.gPause = 0;
  if (e.type === 'gGenerator') {
    e.speed = 0;
    e.gKind = 'gGrunt';
    e.shootT = 2;
  }
  if (e.type === 'gWarden') {
    e.shootT = 1.7;
    e.gSummon = 7;
  }
}
export function gSpawn(type, x, y, extra = {}, pl = world.p) {
  const e = spawnEnemy(type, 2, undefined, undefined, pl);
  Object.assign(e, gSafe(x, y, e.r), extra);
  e.spawn = 0.8;
  return e;
}
export function gDrop(type, x, y, ttl = 9999) {
  const item = spawnPickup(type, x, y, ttl);
  Object.assign(item, gSafe(x, y, 12));
  return item;
}
export function gInit(returning = false) {
  world.state.gauntlet = {
    time: 0,
    stage: returning ? 'clear' : 'seals',
    destroyed: 0,
    keys: 0,
    gate: returning,
    flanks: returning,
    crown: returning,
    chests: 0,
    foodLost: 0,
    kills: 0,
    reaperT: 28,
    supplyT: 11,
    bossDead: returning,
    teleports: 0,
    trapT: 0,
    tipT: 0,
    rev: 0,
  };
  gRuntime.fields.clear();
  gRuntime.wallKey = '';
  gRuntime.fx = [];
  if (returning) {
    world.state.gauntlet.destroyed = 4;
    return;
  }
  for (const q of coop.running ? coop.players : [world.p]) {
    gSetHero(q, dv('gnt.hero'), true);
    q.gChosen = dev.active;
    q.gChoiceLeft = 10;
    q.gPotions = dv('gnt.startPotions');
    q.gPotionCD = 0;
    q.gTeleCD = 0;
  }
}
export function gStart() {
  gInit();
  setPhase('combat');
  world.state.phaseT = 0;
  world.state.encounter = null;
  world.state.giftChosen = false;
  world.state.chain = 0;
  world.state.chainT = 0;
  world.state.mult = 1;
  for (let i = 0; i < G_SOURCES.length; i++) {
    const s = G_SOURCES[i];
    gSpawn('gGenerator', s.x, s.y, { gKind: s.type, gKey: s.key, gSource: i, shootT: 1.8 + i * 0.45 });
  }
  for (const [x, y] of [
    [240, 176],
    [720, 176],
    [240, 368],
    [720, 368],
  ])
    gDrop('gFood', x, y);
  for (const [x, y] of [
    [112, 224],
    [240, 432],
    [720, 432],
    [848, 224],
  ])
    gDrop('gChest', x, y);
  gDrop('gPotion', 432, 360);
  gDrop('gPotion', 528, 360);
  gDrop('invulnerability', 480, 136);
  gDrop('gFood', 480, 224);
  gDrop('spread', 480, 392, 40);
  const players = coop.running ? coop.players : [world.p];
  players.forEach((q, i) => {
    q.x = 480 + (i - (players.length - 1) / 2) * 26;
    q.y = 454;
    q.invuln = Math.max(q.invuln, 2.5);
  });
  for (const [i, s] of G_SOURCES.entries())
    for (let j = 0; j < 2; j++) gSpawn(i === 2 ? 'gSorcerer' : s.type, s.x + (j ? 40 : -40), s.y + 44);
  if (dv('gnt.startStage') === 'boss') gSkipToBoss();
  announce(
    'THE GAUNTLET',
    'Destroy four generators. Take two keys to the gold gate. Defeat the Hollow King.',
    '',
    3.4,
    '4 GENERATORS / 2 KEYS / 1 KING',
  );
  audio.play('go');
  gChoiceBegin();
}
export function gSkipToBoss() {
  const g = gState();
  if (!g) return;
  world.enemies = [];
  world.enemyBullets = [];
  world.hazards = [];
  world.pickups = world.pickups.filter((i) => !['gKey', 'gFood', 'gChest', 'gPotion'].includes(i.type));
  g.destroyed = 4;
  g.keys = 0;
  g.gate = true;
  g.flanks = true;
  g.crown = false;
  g.stage = 'seals';
  g.bossDead = false;
  gDrop('gFood', 240, 368);
  gDrop('gFood', 720, 368);
  gDrop('gPotion', 432, 360);
  gDrop('gPotion', 528, 360);
  world.p.x = 480;
  world.p.y = 376;
  world.p.invuln = 2.5;
  gAwaken();
}
export function gAwaken() {
  const g = gState();
  if (!g || g.stage === 'king' || g.bossDead || g.destroyed < 4 || !g.gate) return;
  g.stage = 'king';
  g.flanks = true;
  g.rev++;
  gRuntime.fields.clear();
  const king = gSpawn('gWarden', 480, 180);
  king.spawn = 2;
  king.gPause = 2;
  gBurst(480, 180, '#c8a4ff', 2);
  announce(
    'THE HOLLOW KING',
    'The side gates are open. Move away from the marked attacks.',
    '',
    3,
    'PHASE 1 / THE CROWN AWAKES',
  );
  audio.play('warning');
}
export function gBurst(x, y, color = '#d5b06b', power = 1, send = true) {
  const count = Math.round((settings.fx ? 24 : 8) * power * dv('gnt.particles'));
  for (let i = 0; i < count; i++) {
    const a = simRandom() * TAU,
      v = rnd(30, 180) * Math.sqrt(power);
    gRuntime.fx.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: rnd(0.3, 0.85),
      max: 0.85,
      color,
      spin: rnd(-8, 8),
      angle: rnd(0, TAU),
      size: rnd(1.5, 4.5),
      kind: i % 4,
    });
  }
  gRuntime.fx.push({ x, y, life: 0.5, max: 0.5, color, kind: 4, size: 36 * power });
  if (gRuntime.fx.length > dv('gnt.particleCap')) gRuntime.fx.splice(0, gRuntime.fx.length - dv('gnt.particleCap'));
  if (send && coop.running && coop.role === 'host') coopEvent('gBurst', { x, y, color, power });
}
export function gUpdateFX(dt) {
  for (const q of gRuntime.fx) {
    q.life -= dt;
    if (q.kind === 4) continue;
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    q.vx *= Math.exp(-3 * dt);
    q.vy *= Math.exp(-3 * dt);
    q.angle += q.spin * dt;
  }
  gRuntime.fx = gRuntime.fx.filter((q) => q.life > 0);
}
export function gDamageFilter(e, damage, kind, owner) {
  if (!isGauntlet() || !isGEnemy(e)) return false;
  if (e.type === 'gDeath' && !['magic', 'nuke', 'gauntletFinish'].includes(kind)) {
    if (e.hit <= 0) {
      e.hit = 0.12;
      spark(e.x, e.y, '#bca4e9', 3, 50);
      if ((gState().tipT || 0) <= 0) {
        floatText('USE A POTION / T', e.x, e.y - 27, '#d8b6ff', 1);
        gState().tipT = 3;
      }
    }
    return true;
  }
  if (e.type === 'gWarden' && e.gPause > 0 && kind !== 'gauntletFinish') {
    spark(e.x, e.y, '#e8d2ff', 2, 40);
    return true;
  }
  return false;
}
export function gDeath(e, noDrop, kind, owner, pl = world.p) {
  const g = gState();
  if (!g) return;
  g.kills++;
  const color =
    e.type === 'gGhost'
      ? '#a2e6d5'
      : e.type === 'gDemon'
        ? '#ffac68'
        : e.type === 'gSorcerer' || e.type === 'gDeath'
          ? '#b996ff'
          : e.type === 'gGenerator'
            ? '#82ddbb'
            : '#d0b592';
  gBurst(e.x, e.y, color, e.type === 'gGenerator' ? 1.8 : e.type === 'gWarden' ? 4 : 1);
  if (e.type === 'gGenerator') {
    if (e.gSource !== undefined) {
      g.destroyed = Math.min(4, g.destroyed + 1);
      if (e.gKey) gDrop('gKey', e.x, e.y);
    }
    gDrop('gPotion', e.x + 25, e.y);
    gDrop('gold', e.x - 22, e.y, 60);
    floatText('GENERATOR DOWN', e.x, e.y - 30, '#bcf2c3', 1);
    audio.play('boom');
    g.rev++;
    if (g.destroyed >= 4) {
      world.state.caption = 'All generators destroyed. Take two keys to the gold gate.';
      world.state.captionT = 5;
    }
    return;
  }
  if (e.type === 'gWarden') {
    g.bossDead = true;
    g.stage = 'clear';
    g.crown = true;
    g.flanks = true;
    g.gate = true;
    g.rev++;
    roomRecord().gChests = g.chests;
    roomRecord().gSummary = { bossDead: true, foodLost: g.foodLost, potionsUsed: g.potionsUsed || 0 };
    for (const a of [...world.enemies])
      if (!a.dead && a !== e) damageEnemy(a, 100000, true, 'gauntletFinish', owner, pl);
    world.enemies = world.enemies.filter((a) => !a.dead);
    world.enemyBullets = [];
    world.hazards = [];
    audio.play('clear');
    world.state.shake = settings.fx ? 9 : 0;
    clearWave(pl);
    announce(
      'THE CROWN IS BROKEN',
      'The dungeon is clear. Take a sponsor gift, then choose your exit.',
      '',
      3.2,
      'THE GAUNTLET / CONQUERED',
    );
    return;
  }
  if (noDrop || kind === 'gauntletFinish') return;
  const n = simRandom();
  if (n < dv('gnt.foodDrop')) gDrop('gFood', e.x, e.y, 45);
  else if (n < dv('gnt.foodDrop') + dv('gnt.potionDrop')) gDrop('gPotion', e.x, e.y, 50);
  else if (n < 0.32) gDrop(simRandom() < 0.25 ? 'gold' : 'cash', e.x, e.y, 25);
  if (simRandom() < 0.025) gDrop(randomGun(), e.x, e.y, 30);
}
export function gCollect(item, pl = world.p) {
  if (!isGauntlet() || !['gKey', 'gPotion', 'gFood', 'gChest'].includes(item.type)) return false;
  if (
    item.collected ||
    world.state.mode !== 'play' ||
    pl.deadT > 0 ||
    pl.lives <= 0 ||
    world.state.phase === 'transition'
  )
    return true;
  const g = gState();
  if (!g) return true;
  if (item.type === 'gPotion' && (pl.gPotions || 0) >= dv('gnt.potionCap')) return true;
  if (item.type === 'gFood' && pl.gHP >= pl.gHPMax) return true;
  item.collected = true;
  world.state.prizes++;
  roomRecord().prizes++;
  recordBump('pickups', undefined, pl);
  let text = '',
    color = '#e8c778';
  if (item.type === 'gKey') {
    g.keys++;
    text = 'KEY ' + g.keys + '/2';
    audio.play('cash');
  }
  if (item.type === 'gPotion') {
    pl.gPotions = Math.min(dv('gnt.potionCap'), (pl.gPotions || 0) + 1);
    text = 'POTION / T';
    color = '#b69cff';
    audio.play('power');
  }
  if (item.type === 'gFood') {
    const heal = Math.min(dv('gnt.foodHeal'), pl.gHPMax - pl.gHP);
    pl.gHP += heal;
    text = 'FOOD +' + Math.ceil(heal);
    color = '#bbdf93';
    audio.play('power');
  }
  if (item.type === 'gChest') {
    g.chests++;
    roomRecord().gChests = g.chests;
    addScore(prizePayout(dv('gnt.chestValue'), pl), pl);
    text = 'TREASURE +' + money(prizePayout(dv('gnt.chestValue'), pl));
    audio.play('cash');
    gBurst(item.x, item.y, '#f5cd6e', 1.4);
    if (g.chests === 4) checkSecret(pl);
  }
  floatText(text, item.x, item.y - 24, color, 1);
  spark(item.x, item.y, color, 9, 70);
  updateHUD(true);
  return true;
}
export function gPotion() {
  if (arcadeInputBlocked() || world.p.rollT > 0) return false;
  if (
    !isGauntlet() ||
    world.state.mode !== 'play' ||
    world.state.phase !== 'combat' ||
    world.p.deadT > 0 ||
    world.p.lives <= 0
  )
    return false;
  if (coopAction('gauntletPotion')) return true;
  if ((world.p.gPotions || 0) <= 0) {
    floatText('FIND A POTION', world.p.x, world.p.y - 34, '#b7a1df', 1);
    return false;
  }
  if (world.p.gPotionCD > 0) return false;
  if (!dv('player.infiniteAbility')) world.p.gPotions--;
  world.p.gPotionCD = 0.6;
  gState().potionsUsed = (gState().potionsUsed || 0) + 1;
  const radius = dv('gnt.potionRadius'),
    damage = dv('gnt.potionDamage'),
    owner = world.p.pid ?? 0;
  for (const e of [...world.enemies])
    if (!e.dead && dist(e, world.p) <= radius + e.r)
      damageEnemy(e, e.type === 'gDeath' ? 100000 : damage, false, 'magic', owner);
  world.enemyBullets = world.enemyBullets.filter((b) => dist(b, world.p) > radius);
  world.hazards = world.hazards.filter((h) => dist(h, world.p) > radius);
  gBurst(world.p.x, world.p.y, '#c6a3ff', 2);
  world.explosions.push({ x: world.p.x, y: world.p.y, r: radius, t: 0, max: 0.6, color: '#c6a3ff', shock: true });
  world.p.invuln = Math.max(world.p.invuln, 0.45);
  floatText('ARCANE PURGE', world.p.x, world.p.y - 32, '#d5c3ff', 1.4);
  audio.play('nuke');
  updateHUD(true);
  return true;
}
export function gAbsorbHit(amount = 25, pl = world.p) {
  if (
    !gState() ||
    !['combat', 'intro'].includes(world.state.phase) ||
    world.state.mode !== 'play' ||
    pl.deadT > 0 ||
    pl.lives <= 0 ||
    pl.invuln > 0 ||
    timedProtection(pl) > 0 ||
    pl.shield > 0 ||
    pl.vehicle ||
    dv('player.god')
  )
    return false;
  if (!Number.isFinite(pl.gHP)) gSetHero(pl, dv('gnt.hero'), true);
  pl.gHP = Math.max(0, pl.gHP - amount * dv('gnt.damageTaken'));
  if (pl.gHP <= 0) {
    pl.gHP = pl.gHPMax;
    return false;
  }
  pl.invuln = dv('gnt.hitGrace');
  world.state.shake = settings.fx ? 3 : 0;
  gBurst(pl.x, pl.y, '#f2b883', 0.35);
  audio.play('hit');
  floatText('-' + Math.round(amount * dv('gnt.damageTaken')), pl.x, pl.y - 24, '#ffaaa0', 1);
  return true;
}
export function gFire(a, demo = false, pl = world.p) {
  const h = gHero(pl),
    power = (1 + bonusValue('damage', pl)) * dv('player.damage') * dv('gnt.' + pl.gHero + '.damage', h.damage);
  pl.fireT = dv('gnt.' + pl.gHero + '.interval', h.rate) / (1 + bonusValue('rate', pl)) / dv('player.fireRate');
  pl.aim = a;
  for (const off of pl.gHero === 'elf' ? [-0.045, 0.045] : [0]) {
    const angle = a + off,
      v = dv('gnt.' + pl.gHero + '.shotSpeed', h.shotSpeed),
      start = Math.min(17, gRay(pl.x, pl.y, Math.cos(angle), Math.sin(angle), 17, 3));
    world.bullets.push({
      owner: pl.pid ?? 0,
      x: pl.x + Math.cos(angle) * start,
      y: pl.y + Math.sin(angle) * start,
      px: pl.x,
      py: pl.y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v,
      angle,
      type: pl.gHero === 'valkyrie' ? 'laser' : 'blaster',
      gHero: pl.gHero,
      t: 2,
      r: pl.gHero === 'warrior' ? 6 : 4,
      damage: power,
      hitIds: new Set(),
      dead: false,
    });
  }
  if (!demo) {
    world.state.shots++;
    recordBump('shots', undefined, pl);
  }
  audio.play(pl.gHero === 'wizard' ? 'laser' : 'shot');
}
export function gBulletWall(b) {
  if (!isGauntlet()) return false;
  const ox = b.px ?? b.x,
    oy = b.py ?? b.y,
    d = Math.hypot(b.x - ox, b.y - oy);
  if (!d) return false;
  const t = gRay(ox, oy, (b.x - ox) / d, (b.y - oy) / d, d, b.r || 2);
  if (t < d - 0.001) {
    b.x = ox + ((b.x - ox) / d) * Math.max(0, t - 0.3);
    b.y = oy + ((b.y - oy) / d) * Math.max(0, t - 0.3);
    b.dead = true;
    if (b.type === 'rocket') splash(b.x, b.y, rocketBlast(b), b.damage * 0.8, b.owner ?? 0);
    else spark(b.x, b.y, b.gHero ? G_HEROES[b.gHero].color : '#e9c584', 3, 60);
    return true;
  }
  return false;
}
export function gBreakFood(item) {
  if (!gState() || item.collected || !dv('gnt.breakableFood')) return;
  item.collected = true;
  gState().foodLost++;
  gBurst(item.x, item.y, '#cd9a59', 0.5);
  floatText('FOOD DESTROYED', item.x, item.y - 20, '#ecb784', 0.9);
  audio.play('hit');
}
export function gFoodHit(b) {
  if (!gState() || !dv('gnt.breakableFood')) return false;
  for (const i of world.pickups)
    if (i.type === 'gFood' && !i.collected) {
      const ox = b.px ?? b.x,
        oy = b.py ?? b.y,
        dx = b.x - ox,
        dy = b.y - oy,
        t = clamp(((i.x - ox) * dx + (i.y - oy) * dy) / (dx * dx + dy * dy || 1), 0, 1);
      if (Math.hypot(i.x - ox - t * dx, i.y - oy - t * dy) < (b.r || 3) + 10) {
        gBreakFood(i);
        b.dead = true;
        return true;
      }
    }
  return false;
}
export function gMagicImpact(b, hit) {
  if (b.gHero !== 'wizard' || !gState()) return;
  for (const e of world.enemies)
    if (e !== hit && !e.dead && dist(e, b) < 42 + e.r && gVisible(b, e))
      damageEnemy(e, b.damage * 0.55, false, 'normal', b.owner ?? 0);
  gBurst(b.x, b.y, '#b59dff', 0.45);
}
export function gAttack(e, type, pl = world.p) {
  const a = e.aim;
  if (type === 'gDemon') {
    for (const da of [-0.14, 0, 0.14]) emitBullet(e.x, e.y, a + da, 156, 'ember', type);
  } else if (type === 'gSorcerer') {
    for (const da of [-0.25, 0.25]) emitBullet(e.x, e.y, a + da, 177, 'arcane', type);
  } else if (type === 'gLobber') {
    const pos = gSafe(clamp(pl.x + rnd(-18, 18), 110, 850), clamp(pl.y + rnd(-18, 18), 110, 450), 10);
    if (world.hazards.length < 30)
      world.hazards.push({
        ...pos,
        r: dv('gnt.lobRadius'),
        t: dv('gnt.lobWarning'),
        max: dv('gnt.lobWarning'),
        dead: false,
        gnt: true,
      });
  }
  spark(e.x, e.y, '#ffc28a', 4, 60);
}
export function gEnemyUpdate(e, dt, pl = world.p) {
  const g = gState();
  if (!g) return;
  e.gAge = (e.gAge || 0) + dt;
  e.gPause = Math.max(0, (e.gPause || 0) - dt);
  if (e.spawn > 0) return;
  const target = pl,
    range = dist(e, target),
    aim = Math.atan2(target.y - e.y, target.x - e.x),
    freq = dv('enemy.frequency') * dv('enemy.' + e.type + '.frequency', 1);
  if (e.type === 'gGenerator') {
    if (dv('spawn.stop') || !dv('gnt.generators') || g.stage !== 'seals') return;
    e.shootT -= dt * dv('spawn.rate');
    if (e.shootT <= 0) {
      e.shootT = dv('gnt.genInterval');
      const cap = Math.min(coop.running ? 70 : 120, dv('gnt.cap'));
      for (let i = 0; i < dv('gnt.genBurst') && world.enemies.filter((x) => !x.dead).length < cap; i++) {
        const a = rnd(0, TAU),
          s = gSafe(e.x + Math.cos(a) * 35, e.y + Math.sin(a) * 35, 13);
        if ((coop.running ? coopLiving(pl) : [pl]).some((q) => dist(q, s) < 58)) continue;
        const override = dv('gnt.mix'),
          type = override !== 'original' ? override : simRandom() < 0.13 ? 'gSorcerer' : e.gKind || 'gGrunt';
        gSpawn(type, s.x, s.y, undefined, pl);
        gBurst(s.x, s.y, '#93cdb0', 0.18);
      }
    }
    return;
  }
  if (e.type === 'gWarden') {
    gKing(e, dt, pl);
    return;
  }
  const canSee = e.type === 'gLobber' || gVisible(e, target, 2);
  let a = e.type === 'gGhost' || e.type === 'gDeath' ? aim : gFlow(e, target),
    speed = e.speed;
  const ranged = G_RANGED.has(e.type);
  if (ranged && range < 245 && range > 110 && canSee) speed *= 0.12;
  if (e.type === 'gSorcerer') {
    e.gSummon = (e.gSummon || 0) - dt;
    if (e.gSummon <= 0) {
      e.gSummon = dv('gnt.teleportGap');
      if (range < 175) {
        for (let n = 0; n < 10; n++) {
          const angle = rnd(0, TAU),
            pos = gSafe(e.x + Math.cos(angle) * 105, e.y + Math.sin(angle) * 105, e.r);
          if (dist(pos, target) > 110 && dist(pos, e) > 45) {
            gBurst(e.x, e.y, '#b8a2ff', 0.4);
            e.x = pos.x;
            e.y = pos.y;
            e.spawn = 0.6;
            gBurst(e.x, e.y, '#b8a2ff', 0.4);
            break;
          }
        }
      }
    }
  }
  if (ranged) {
    e.shootT -= dt * freq;
    if (e.shootT <= 0.65 && !e.lock && canSee && dv('enemy.fire')) {
      e.lock = true;
      e.tell = 0.65;
      e.aim = aim;
    }
    if (e.lock) {
      e.tell = Math.max(0, e.tell - dt);
      speed *= 0.25;
    }
    if (e.shootT <= 0) {
      if (canSee && dv('enemy.fire')) gAttack(e, e.type, pl);
      e.shootT = e.type === 'gLobber' ? 3.6 : e.type === 'gDemon' ? 2.4 : 3;
      e.lock = false;
      e.tell = 0;
    }
  } else e.aim = aim;
  let sx = 0,
    sy = 0;
  for (const other of nearby(e.x, e.y)) {
    if (other === e || other.dead || other.type === 'gGenerator') continue;
    const d = dist(e, other),
      min = e.r + other.r + 2;
    if (d > 0 && d < min) {
      sx += ((e.x - other.x) / d) * (min - d) * 2;
      sy += ((e.y - other.y) / d) * (min - d) * 2;
    }
  }
  gMove(
    e,
    (Math.cos(a) * speed + sx) * dt,
    (Math.sin(a) * speed + sy) * dt,
    e.type === 'gGhost' || e.type === 'gDeath',
    pl,
  );
  if (dist(e, target) < e.r + target.r && target.deadT <= 0) {
    if (pl.vehicle && e.ramT <= 0) {
      e.ramT = 0.3;
      damageEnemy(e, 3, undefined, undefined, undefined, pl);
      if (!e.dead) hitPlayer(undefined, pl);
    } else if (!pl.vehicle) hitPlayer(e.type === 'gDeath' ? 45 : 25, pl);
    if (e.type === 'gGhost' && !e.dead) damageEnemy(e, 100, true, undefined, undefined, pl);
  }
}
export function gKing(e, dt, pl = world.p) {
  if (e.gPause > 0) return;
  const phase = e.hp > (e.maxHp * 2) / 3 + 0.001 ? 1 : e.hp > e.maxHp / 3 + 0.001 ? 2 : 3;
  if (phase > e.gPhase) {
    e.gPhase = phase;
    e.gPause = 1.4;
    e.gAction = '';
    e.tell = 0;
    e.shootT = 1.7;
    e.gSummon = 5;
    world.enemyBullets = [];
    world.hazards = [];
    gBurst(e.x, e.y, '#d6b5ff', 2);
    announce(
      'THE HOLLOW KING / ' + phase,
      ['', '', 'THE CURSE SPREADS', 'THE LAST CROWN'][phase],
      '',
      2.3,
      phase === 2 ? 'DODGE THE RUNE MARKS' : 'DODGE THE CHARGE',
    );
    return;
  }
  if (dv('gnt.holdKing') && e.hp < e.maxHp * 0.04) e.hp = e.maxHp * 0.04;
  const aim = Math.atan2(pl.y - e.y, pl.x - e.x),
    d = dist(e, pl);
  e.aim = aim;
  if (e.gAction === 'charge') {
    e.gWindup -= dt;
    if (e.gWindup > 0) {
      e.tell = e.gWindup;
      return;
    }
    const before = { x: e.x, y: e.y };
    gMove(e, e.gVX * dt, e.gVY * dt, undefined, pl);
    e.gPause = 0;
    e.gChargeT = Math.max(0, (e.gChargeT || 0) - dt);
    if (dist(before, e) < 1 || e.gChargeT <= 0) {
      e.gAction = '';
      e.gPause = 0.75;
      e.tell = 0;
      e.shootT = 2;
      gBurst(e.x, e.y, '#f0b46f', 1.2);
    }
    if (dist(e, pl) < e.r + pl.r) hitPlayer(38, pl);
    return;
  }
  if (d > 120) {
    const move = gFlow(e, pl);
    gMove(e, Math.cos(move) * e.speed * dt, Math.sin(move) * e.speed * dt, undefined, pl);
  }
  e.shootT -= dt * dv('enemy.frequency') * dv('enemy.gWarden.frequency');
  e.tell = e.shootT < 0.7 ? Math.max(0, e.shootT) : 0;
  if (e.shootT <= 0) {
    e.shootT = dv('gnt.kingAttack') / (1 + (phase - 1) * 0.18);
    e.tell = 0;
    if (dv('enemy.fire')) {
      if (phase === 1) {
        for (let k = -3; k <= 3; k++) emitBullet(e.x, e.y, aim + k * 0.19, 195, 'royal', 'gWarden');
      } else {
        const n = phase === 3 ? 24 : 20;
        for (let i = 0; i < n; i++) {
          const a = (i * TAU) / n + (e.gAge || 0) * 0.25;
          emitBullet(e.x, e.y, a, phase === 3 ? 205 : 165, 'arcane', 'gWarden');
        }
        if (world.hazards.length < 25)
          for (let i = 0; i < 3; i++) {
            const pos = gSafe(pl.x + rnd(-90, 90), pl.y + rnd(-75, 75), 10);
            world.hazards.push({ ...pos, r: 32, t: 1.4, max: 1.4, dead: false, gnt: true });
          }
      }
    }
    if (phase === 3 && dv('gnt.kingCharge') && d > 85 && gVisible(e, pl, e.r)) {
      e.gAction = 'charge';
      e.gWindup = 0.95;
      e.gVX = Math.cos(aim) * 385;
      e.gVY = Math.sin(aim) * 385;
      e.gChargeT = 0.65;
      e.aim = aim;
      e.tell = 0.95;
    }
  }
  if (e.gAction !== 'charge') e.gSummon -= dt;
  if (e.gSummon <= 0 && dv('gnt.kingAdds')) {
    e.gSummon = dv('gnt.kingSummonGap');
    for (
      let i = 0;
      i < phase * 2 + 2 && world.enemies.filter((q) => !q.dead).length < Math.min(100, dv('gnt.cap'));
      i++
    )
      gSpawn(
        phase === 3 ? (i % 3 ? 'gGhost' : 'gSorcerer') : phase === 2 ? (i % 2 ? 'gDemon' : 'gGrunt') : 'gGrunt',
        e.x + rnd(-70, 70),
        e.y + rnd(-70, 70),
        undefined,
        pl,
      );
  }
  if (dist(e, pl) < e.r + pl.r) hitPlayer(35, pl);
}
