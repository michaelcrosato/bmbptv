import { BOUNDS, TAU } from '../../core/constants.js';
import { $, canvas, ctx } from '../../core/dom.js';
import { clamp, dist, rnd } from '../../core/math.js';
import { G_HEROES } from './data.js';
import { gAwaken, gSkipToBoss, gSpawn } from './enemies.js';
import { gSetHero } from './player.js';
import { gBurst, gPath } from './render.js';
import { audio } from '../../audio/audio.js';
import { dev, dv } from '../../game/415-dev-tools-b.js';
import { clearInputs } from '../../input/keys.js';
import { hitPlayer } from '../../net/dispatch.js';
import { coopBroadcast, coopSend } from '../../net/link.js';
import { coopSnapshot } from '../../net/snapshot.js';
import { coop } from '../../net/state.js';
import { line, rect } from '../../render/font.js';
import { updateHUD } from '../../render/hud.js';
import { floatText, spark } from '../../sim/effects.js';
import { damageEnemy } from '../../sim/enemies.js';
import { announce } from '../../sim/host.js';
import { spawnPickup } from '../../sim/pickups.js';
import { timedProtection } from '../../sim/player.js';
import { setMode, setPhase, world } from '../../sim/state.js';
import { coopLife, coopLiving, coopLocal } from '../../sim/team.js';
import { emitBullet, randomGun } from '../../sim/weapons.js';
import { setOverlay } from '../../ui/overlays.js';
import { pres } from '../../ui/state.js';
/** @typedef {{ x: number, y: number, w: number, h: number, key?: string }} GWall A wall block (or a closed gate) of the keep. */
// A host-owned, bounded entry choice. No combat, cooldown, food or protection timer runs here.
/**
 * @param {Player} [pl]
 * @returns {Player[]}
 */
export function gChoicePeople(pl = world.p) {
  return coop.running ? coop.players.filter((q) => q.connected && coopLife(q) > 0) : [pl];
}
/** @param {Player} q */
export function gChoiceDefault(q) {
  return G_HEROES[q.gHero] ? q.gHero : 'warrior';
}
export function gChoiceBegin() {
  if (!isGauntlet() || gState()?.stage === 'clear' || (dev.active && dv('gnt.skipClassChoice'))) return;
  if (coop.running && coop.role === 'client') return;
  world.state.gClassChoice = {
    active: true,
    token: String(coop.runEpoch) + ':' + ++world.gChoiceSerial + ':' + world.circuit.path.length,
    left: 10,
    chosen: {},
  };
  for (const q of gChoicePeople()) q.gChosen = false;
  setMode('classChoice');
  clearInputs();
  audio.stopVoice();
  setOverlay('gClassOverlay');
  gChoiceUI();
  try {
    pres.gClassPad.confirm = !!Array.from(navigator.getGamepads?.() || []).find(Boolean)?.buttons[0]?.pressed;
  } catch {
    pres.gClassPad.confirm = false;
  }
  pres.gClassPad.index = 0;
  pres.gClassPad.axis = 0;
  $('gClass-warrior')?.focus({ preventScroll: true });
  if (coop.running) {
    coopBroadcast(coopSnapshot());
  }
}
/**
 * @param {Player | undefined} q
 * @param {string} hero
 * @param {string} token
 */
export function gChoiceAccept(q, hero, token) {
  const c = world.state.gClassChoice;
  if (
    !c?.active ||
    !isGauntlet() ||
    token !== c.token ||
    !Object.hasOwn(G_HEROES, hero) ||
    !q ||
    q.connected === false ||
    !gChoicePeople().includes(q) ||
    c.chosen[q.pid ?? 0]
  )
    return false;
  c.chosen[q.pid ?? 0] = hero;
  gSetHero(q, hero, false);
  q.gChosen = true;
  if (gChoicePeople().every((q) => c.chosen[q.pid ?? 0])) gChoiceFinish();
  else {
    gChoiceUI();
    if (coop.running) {
      coopBroadcast(coopSnapshot());
    }
  }
  return true;
}
export function gChoiceFinish() {
  const c = world.state.gClassChoice;
  if (!c?.active) return;
  for (const q of gChoicePeople()) {
    const hero = c.chosen[q.pid ?? 0] || gChoiceDefault(q);
    c.chosen[q.pid ?? 0] = hero;
    gSetHero(q, hero, false);
    q.gChosen = true;
    q.gChoiceLeft = 0;
    q.invuln = Math.max(q.invuln || 0, 2.5);
  }
  c.active = false;
  c.left = 0;
  setMode('play');
  world.state.banner = null;
  clearInputs();
  setOverlay(null);
  $('gClassOverlay')?.classList.add('hidden');
  announce('THE GAUNTLET', 'Destroy the generators. Open the gold gate.', '', 1.8);
  canvas.focus({ preventScroll: true });
  updateHUD(true);
  if (coop.running) {
    coopBroadcast(coopSnapshot());
  }
}
/** @param {string} hero */
export function gChoiceSelect(hero) {
  if (!world.state.gClassChoice?.active || !Object.hasOwn(G_HEROES, hero)) return;
  if (coop.running && coop.role === 'client') {
    coopSend(coop.hostLink, { t: 'gclass', token: world.state.gClassChoice.token, hero });
    return;
  }
  gChoiceAccept(coop.running ? coopLocal() : world.p, hero, world.state.gClassChoice.token);
}
export function gChoiceUI() {
  const el = $('gClassOverlay');
  if (!el) return;
  const c = world.state?.gClassChoice,
    active = isGauntlet() && c?.active && ['classChoice', 'play'].includes(world.state.mode);
  el.classList.toggle('hidden', !active);
  if (!active) return;
  const q = coop.running ? coopLocal() : world.p,
    chosen = c.chosen[q.pid ?? 0],
    eligible = gChoicePeople(world.p).includes(q),
    n = gChoicePeople(world.p).length,
    ready = gChoicePeople(world.p).filter((q) => c.chosen[q.pid ?? 0]).length;
  $('gClassTimer').textContent =
    (chosen ? 'START IN ' : 'AUTO: ' + G_HEROES[gChoiceDefault(q)].name + ' IN ') +
    Math.max(0, c.left).toFixed(1) +
    's';
  $('gClassStatus').textContent = !eligible
    ? 'WAITING FOR THE TEAM'
    : chosen
      ? G_HEROES[chosen].name + ' SELECTED' + (n > 1 ? ' / ' + ready + '/' + n + ' READY' : '')
      : 'Choose one class. Combat is paused.';
  for (const b of el.querySelectorAll('[data-gclass]')) {
    b.disabled = !!chosen || !eligible;
    b.setAttribute('aria-pressed', String(b.dataset.gclass === chosen));
  }
  $('coopWait').hidden = true;
}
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
export const gRuntime = {
  fields: /** @type {Map<string, Int16Array>} */ (new Map()),
  fieldT: 0,
  walls: /** @type {GWall[] | null} */ (null),
  wallKey: '',
  fx: /** @type {Thing[]} */ ([]),
  potionPad: false,
};
export function isGauntlet() {
  return world.room === 'gauntlet';
}
export function gState() {
  return isGauntlet() ? world.state.gauntlet : null;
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
/**
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @param {GWall} w
 */
export function gIntersects(x, y, r, w) {
  const nx = clamp(x, w.x, w.x + w.w),
    ny = clamp(y, w.y, w.y + w.h);
  return (x - nx) ** 2 + (y - ny) ** 2 < r * r;
}
/**
 * @param {number} x
 * @param {number} y
 */
export function gBlocked(x, y, r = 10) {
  return x < BOUNDS.l || x > BOUNDS.r || y < BOUNDS.t || y > BOUNDS.b || gWalls().some((w) => gIntersects(x, y, r, w));
}
/**
 * @param {number} x
 * @param {number} y
 * @returns {Point}
 */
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
/**
 * @param {number} x
 * @param {number} y
 * @param {number} dx
 * @param {number} dy
 */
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
/**
 * @param {Point} a
 * @param {Point} b
 */
export function gVisible(a, b, pad = 0) {
  const d = dist(a, b);
  return d < 0.01 || gRay(a.x, a.y, (b.x - a.x) / d, (b.y - a.y) / d, d, pad) >= d - 0.1;
}
/**
 * @param {Enemy} q
 * @param {Point} target
 */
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
    /** @param {number} i */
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
/**
 * @param {string} type
 * @param {number} x
 * @param {number} y
 */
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
/** @param {Thing} item */
export function gBreakFood(item) {
  if (!gState() || item.collected || !dv('gnt.breakableFood')) return;
  item.collected = true;
  gState().foodLost++;
  gBurst(item.x, item.y, '#cd9a59', 0.5);
  floatText('FOOD DESTROYED', item.x, item.y - 20, '#ecb784', 0.9);
  audio.play('hit');
}
/**
 * @param {Thing} b
 * @param {Enemy} hit
 */
export function gMagicImpact(b, hit) {
  if (b.gHero !== 'wizard' || !gState()) return;
  for (const e of world.enemies)
    if (e !== hit && !e.dead && dist(e, b) < 42 + e.r && gVisible(b, e))
      damageEnemy(e, b.damage * 0.55, false, 'normal', b.owner ?? 0);
  gBurst(b.x, b.y, '#b59dff', 0.45);
}
/**
 * @param {Enemy} e
 * @param {string} type
 * @param {Player} [pl]
 */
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
/** @param {number} dt */
export function gStep(dt) {
  const g = gState();
  if (!g) return;
  if (world.state.mode !== 'play') return;
  g.time += dt;
  g.tipT = Math.max(0, g.tipT - dt);
  gRuntime.fieldT -= dt;
  if (gRuntime.fieldT <= 0) {
    gRuntime.fieldT = 0.25;
    gRuntime.fields.clear();
  }
  if (world.state.phase !== 'combat') return;
  const players = coop.running ? coopLiving() : [world.p];
  for (const q of players) {
    q.gPotionCD = Math.max(0, (q.gPotionCD || 0) - dt);
    q.gTeleCD = Math.max(0, (q.gTeleCD || 0) - dt);
    if (q.deadT > 0) continue;
    if (!Number.isFinite(q.gHP)) gSetHero(q, dv('gnt.hero'), true);
    if (
      dv('gnt.drain') > 0 &&
      q.invuln <= 0 &&
      !(q.rollT > 0) &&
      timedProtection(q) <= 0 &&
      !q.vehicle &&
      !dv('player.god')
    ) {
      q.gHP = Math.max(0.1, q.gHP - dv('gnt.drain') * dt);
    }
    if (!q.gChosen && g.time > 0.35 && q.moving && !q.vehicle) {
      let i = 0;
      for (const [id, h] of Object.entries(G_HEROES)) {
        const sx = 384 + i++ * 64;
        if (Math.hypot(q.x - sx, q.y - 440) < 20) {
          gSetHero(q, id, true);
          floatText(h.name, q.x, q.y - 30, h.color, 1.3);
          gBurst(q.x, q.y, h.color, 1);
          audio.play('power');
          break;
        }
      }
    }
    if (q.gTeleCD <= 0 && dv('gnt.teleports'))
      for (const portal of G_TELEPORTS)
        if (dist(q, portal) < 18) {
          const to = G_TELEPORTS[portal.to];
          gBurst(q.x, q.y, '#b99cf5', 0.65);
          Object.assign(q, { x: to.x, y: to.y, gTeleCD: 2.4 });
          q.invuln = Math.max(q.invuln, 0.6);
          gBurst(q.x, q.y, '#b99cf5', 0.65);
          g.teleports++;
          break;
        }
    if (!g.gate && Math.hypot(q.x - 480, q.y - 323) < 42) {
      if (g.keys >= 2) {
        g.keys -= 2;
        g.gate = true;
        g.rev++;
        gBurst(480, 288, '#efce87', 2);
        audio.play('clear');
        announce(
          'THE GOLD GATE IS OPEN',
          'Destroy all four generators to break the royal ward.',
          '',
          2,
          'ENTER THE INNER KEEP',
        );
      } else if (g.tipT <= 0) {
        g.tipT = 3;
        floatText('GATE NEEDS 2 KEYS', 480, 321, '#f2cf7e', 1);
      }
    }
    if (dv('gnt.traps') && !q.vehicle && q.invuln <= 0 && timedProtection(q) <= 0)
      for (let i = 0; i < 3; i++) {
        const t = gTrap(i);
        if (t.active && q.x > t.x - q.r && q.x < t.x + t.w + q.r && q.y > t.y - q.r && q.y < t.y + t.h + q.r) {
          if (coop.running) hitPlayer(28, q);
          else hitPlayer(28);
        }
      }
  }
  if (g.destroyed >= 4 && g.gate) gAwaken();
  if (!dv('spawn.stop') && g.stage === 'seals') {
    g.reaperT -= dt;
    if (
      g.reaperT <= 0 &&
      g.destroyed >= 2 &&
      dv('gnt.reaper') &&
      !world.enemies.some((e) => e.type === 'gDeath' && !e.dead)
    ) {
      g.reaperT = dv('gnt.reaperGap');
      gSpawn('gDeath', world.p.x < 480 ? 840 : 120, world.p.y < 280 ? 440 : 120);
      gDrop('gPotion', 480, 360, 60);
      announce(
        'DEATH WALKS THE KEEP',
        'Normal shots do not harm Death. Use a potion or a screen wipe.',
        '',
        2.5,
        'T / POTION',
      );
    }
  }
  if (dv('spawn.supplies')) {
    g.supplyT -= dt;
    if (g.supplyT <= 0) {
      g.supplyT = dv('gnt.supply');
      const pos = gSafe(world.p.x + rnd(-80, 80), world.p.y + rnd(-65, 65));
      gDrop(randomGun(), pos.x, pos.y, 30);
    }
  }
}
export const G_TRAPS = [
  { x: 232, y: 264, w: 48, h: 32 },
  { x: 680, y: 264, w: 48, h: 32 },
  { x: 440, y: 336, w: 80, h: 24 },
];
/** @param {number} i */
export function gTrap(i) {
  const g = gState(),
    cycle = dv('gnt.trapCycle'),
    t = ((g?.time || 0) + i * 1.75) % cycle;
  return {
    ...G_TRAPS[i],
    active: world.state.phase === 'combat' && dv('gnt.traps') && t > cycle - 0.8,
    warn: world.state.phase === 'combat' && dv('gnt.traps') && t > cycle - 1.8,
  };
}
/**
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @param {string} color
 * @param {number} [t]
 * @param {CanvasRenderingContext2D} [c]
 */
export function gRune(x, y, r, color, t = 0, c = ctx) {
  c.save();
  c.translate(x, y);
  c.rotate(t);
  c.strokeStyle = color;
  c.lineWidth = 1.4;
  c.beginPath();
  c.arc(0, 0, r, 0, TAU);
  c.stroke();
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6;
    c.beginPath();
    c.moveTo(Math.cos(a) * r * 0.65, Math.sin(a) * r * 0.65);
    c.lineTo(Math.cos(a) * r * 0.91, Math.sin(a) * r * 0.91);
    c.stroke();
  }
  gPath(
    [
      [0, -r * 0.59],
      [r * 0.5, r * 0.25],
      [-r * 0.5, r * 0.25],
    ],
    null,
    color,
    1.3,
    c,
  );
  gPath(
    [
      [0, r * 0.59],
      [r * 0.5, -r * 0.25],
      [-r * 0.5, -r * 0.25],
    ],
    null,
    color,
    1.3,
    c,
  );
  c.restore();
}
/** @param {GWall} w */
export function gStone(w, outer = false) {
  const { x, y, w: width, h: height } = w;
  rect(x + 6, y + 8, width, height, '#060d0bc9');
  rect(x, y, width, height, '#202727');
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, width, height);
  ctx.clip();
  for (let row = 0; row < Math.ceil(height / 16); row++)
    for (let xx = x - (row % 2 ? 16 : 0); xx < x + width; xx += 32) {
      const top = y + row * 16;
      rect(xx + 1, top + 1, 30, 14, outer ? '#4b5045' : '#596050');
      rect(xx + 2, top + 2, 28, 2, outer ? '#767765' : '#8a8c70');
      rect(xx + 2, top + 13, 28, 2, '#303a32');
      line(xx + 30, top + 2, xx + 30, top + 13, '#363e33', 1);
    }
  ctx.restore();
  line(x, y, x + width, y, '#adb19788', 1);
  rect(x, y + height - 5, width, 5, '#2a352e');
}
