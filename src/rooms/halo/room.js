import { BOUNDS } from '../../core/constants.js';
import { $ } from '../../core/dom.js';
import { H_GUNS } from './data.js';
import { hBoss, hDamage, hHunters, hSpawn } from './enemies.js';
import {
  hGrenadeStep,
  hGun,
  hGunLevel,
  hHitMarine,
  hMagazine,
  hMove,
  hNearestRack,
  hNewGun,
  hPlayerInit,
  hReload,
  hWeaponValue,
} from './player.js';
import { hBurst, hLocal, hRing, hSound } from './render.js';
import { clamp, coop, dist, norm, settings } from '../../game/010-core.js';
import { setPhase, world } from '../../game/018-state.js';
import { audio } from '../../game/020-audio.js';
import { bonusValue, currentPerk } from '../../game/040-weapons-perks.js';
import { announce } from '../../game/080-camera-combat-a.js';
import { clearWave, usePerkAction } from '../../game/085-camera-combat-b.js';
import { spawnPickup } from '../../game/090-pickups-damage.js';
import { arcadeInputBlocked } from '../../game/110-secrets-arcade-stage.js';
import { roomRecord } from '../../game/165-rooms-blueprints-b.js';
import { checkSecret } from '../../game/170-rooms-blueprints-2.js';
import { coopAction } from '../../game/265-coop-net-b.js';
import { addScore, hitPlayer, leaveVehicle } from '../../game/290-coop-sim.js';
import { dv } from '../../game/415-dev-tools-b.js';
import { AX, AY } from '../../game/460-adaptive-geometry.js';
/** @typedef {import('./player.js').HaloGun} HaloGun */
/** @typedef {import('./player.js').HaloGunId} HaloGunId */
/** @typedef {{ x: number, y: number, r: number }} HaloBody Anything round that moves around the cover: a player, an enemy, a marine, a grenade. */
/** @typedef {{ x: number, y: number, w: number, h: number }} HaloCover A cover block (hCover), centred on x/y. */
/** @typedef {{ x: number, y: number, id: string, name: string, progress: number, captured: boolean, contested?: boolean }} HaloRelay */
/** @typedef {{ id: number, x: number, y: number, saved: boolean, fireT: number, r: number, hp: number, hitT: number, dead: boolean, aim?: number }} HaloMarine */
/** @typedef {{ id: number, x: number, y: number, gun: HaloGunId, t: number, locked?: boolean, dropped?: boolean }} HaloRack A weapon rack or a dropped gun. */
/**
 * @typedef {{ id: number, x: number, y: number, vx: number, vy: number, t: number, age: number, kind: string, hostile: boolean,
 *   owner: number, attach: number, r: number }} HaloGrenade A thrown grenade; `attach` is the enemy id (or player pid + 1) it sticks to.
 */
/** @typedef {{ id: number, x: number, y: number, kind: string, t: number, max: number, done?: boolean }} HaloDrop A Phantom dropship bringing a squad. */
/** @typedef {{ x: number, y: number, type: string, aim: number, t: number }} HaloCorpse */
/**
 * @typedef {object} HaloState The RINGFALL mission (world.state.halo), made by hInit().
 * @property {'relays' | 'hunters' | 'zealot' | 'extract' | 'clear'} stage
 * @property {number} time
 * @property {number} ready Seconds until the stage starts (nothing fights while it counts down).
 * @property {string} notice
 * @property {number} noticeT
 * @property {HaloCover[]} cover
 * @property {HaloRelay[]} relays
 * @property {HaloMarine[]} marines
 * @property {HaloRack[]} racks
 * @property {HaloGrenade[]} grenades
 * @property {HaloDrop[]} drops
 * @property {HaloCorpse[]} corpses
 * @property {number} extraction Seconds held on the landing pad.
 * @property {number} waves
 * @property {number} group
 * @property {number} supplyT
 * @property {boolean} spawnStopped
 * @property {number} bossPhase
 * @property {boolean} bossDead
 * @property {Record<string, number>} stats
 */
export function isHalo() {
  return world.room === 'halo';
}
/** @returns {HaloState | null} The mission, or null outside RINGFALL. */
export function hState() {
  return isHalo() ? world.state.halo : null;
}
export function hLiving(pl = world.p) {
  return coop.running
    ? coop.players.filter((q) => q.connected && q.lives > 0 && q.deadT <= 0)
    : pl.lives > 0 && pl.deadT <= 0
      ? [pl]
      : [];
}
/**
 * @param {string} text
 * @param {number} [seconds]
 */
export function hSetNotice(text, seconds = 4) {
  const h = hState();
  if (!h) return;
  h.notice = text;
  h.noticeT = seconds;
  $('a11yStatus').textContent = text;
}
/**
 * @param {string} key
 * @param {number} [n]
 */
export function hStat(key, n = 1) {
  const h = hState();
  if (h) h.stats[key] = (h.stats[key] || 0) + n;
}
export function hLeave() {
  for (const q of coop.running ? coop.players : [world.p]) {
    if (q.hOriginal) {
      Object.assign(q, q.hOriginal);
      delete q.hOriginal;
    }
    q.hGuns = null;
  }
  hLocal.paths.clear();
  world.state.halo = null;
}
export function hCover() {
  return [
    { x: AX(270), y: AY(207), w: 82, h: 28 },
    { x: AX(690), y: AY(207), w: 82, h: 28 },
    { x: AX(270), y: AY(350), w: 66, h: 26 },
    { x: AX(690), y: AY(350), w: 66, h: 26 },
    { x: AX(438), y: AY(270), w: 30, h: 72 },
    { x: AX(522), y: AY(270), w: 30, h: 72 },
  ];
}
export const H_MARINE_HEALTH = 100;
export function hInit(returning = false) {
  const saved = roomRecord().hSummary;
  world.state.halo = {
    stage: returning ? 'clear' : 'relays',
    time: 0,
    ready: returning ? 0 : 2.2,
    notice: 'BREAK THEIR SHIELDS. BREAK THEIR FORMATION.',
    noticeT: 5,
    cover: hCover(),
    relays: [
      { x: AX(157), y: AY(145), id: 'comms', name: 'COMMS', progress: 0, captured: returning },
      { x: AX(480), y: AY(135), id: 'armory', name: 'ARMORY', progress: 0, captured: returning },
      { x: AX(803), y: AY(145), id: 'shield', name: 'SHIELD', progress: 0, captured: returning },
    ],
    marines: [
      { id: 0, x: AX(134), y: AY(304), saved: returning, fireT: 1, r: 9, hp: H_MARINE_HEALTH, hitT: 0, dead: false },
      { id: 1, x: AX(480), y: AY(324), saved: returning, fireT: 1.4, r: 9, hp: H_MARINE_HEALTH, hitT: 0, dead: false },
      { id: 2, x: AX(826), y: AY(304), saved: returning, fireT: 1.8, r: 9, hp: H_MARINE_HEALTH, hitT: 0, dead: false },
    ],
    racks: [
      { id: ++world.uid, x: AX(174), y: AY(413), gun: 'shotgun', t: 0 },
      { id: ++world.uid, x: AX(334), y: BOUNDS.b - 42, gun: 'battle', t: 0 },
      { id: ++world.uid, x: AX(626), y: BOUNDS.b - 42, gun: 'sniper', t: 0 },
      { id: ++world.uid, x: AX(786), y: AY(413), gun: 'needler', t: 0 },
      { id: ++world.uid, x: AX(480), y: AY(393), gun: 'assault', t: 0 },
      { id: ++world.uid, x: AX(480), y: AY(187), gun: 'rocket', locked: !returning, t: 0 },
    ],
    grenades: [],
    drops: [],
    corpses: [],
    extraction: 0,
    waves: 0,
    group: 0,
    supplyT: 14,
    spawnStopped: false,
    bossPhase: 0,
    bossDead: returning,
    stats: {
      kills: 0,
      shieldBreaks: 0,
      flanks: 0,
      supercombines: 0,
      marines: 0,
      grenades: 0,
      ...(returning ? saved?.stats : {}),
    },
  };
  hLocal.fx = [];
  hLocal.rings = [];
  hLocal.paths.clear();
  for (const q of coop.running ? coop.players : [world.p]) {
    if (q.vehicle) {
      if (coop.running) leaveVehicle(false, q);
      else leaveVehicle(false);
    }
    hPlayerInit(q, !returning);
    Object.assign(q, hSafe(q.x, q.y, q.r));
  }
  if (returning) {
    if (saved?.marines) world.state.halo.marines = saved.marines.map(/** @param {HaloMarine} m */ (m) => ({ ...m }));
    world.state.halo.notice = 'MISSION COMPLETE / CHOOSE A DOOR';
    world.state.halo.noticeT = 99;
  }
}
export function hStart() {
  hInit();
  setPhase('combat');
  world.state.phaseT = 0;
  world.state.spawned = 0;
  world.state.encounter = null;
  world.state.giftChosen = false;
  world.state.banner = null;
  const start = dv('halo.startStage');
  if (start === 'relays') {
    hSquad(AX(155), AY(140), 'patrol', 0);
    hSquad(AX(480), AY(120), 'shield', 1);
    hSquad(AX(805), AY(140), 'sniper', 2);
  } else {
    for (const r of /** @type {HaloState} */ (hState()).relays) r.captured = true;
    /** @type {HaloRack} */ (/** @type {HaloState} */ (hState()).racks.find((r) => r.gun === 'rocket')).locked = false;
    if (start === 'hunters') hHunters();
    else if (start === 'zealot') hBoss();
    else hExtract();
  }
  if (start === 'relays') hSetNotice('RINGFALL / CAPTURE THE THREE RELAYS IN ANY ORDER', 5);
  audio.play('power');
  announce('RINGFALL', 'Capture three relays.', '', 2);
}
/**
 * @param {number} x
 * @param {number} y
 * @param {HaloCover} box
 * @param {number} [r]
 */
export function hInside(x, y, box, r = 0) {
  return Math.abs(x - box.x) < box.w / 2 + r && Math.abs(y - box.y) < box.h / 2 + r;
}
export const H_SHIELD_TYPES = new Set(['hElite', 'hStalker', 'hZealot']);
/** @param {Enemy} e */
export function hRecentThreat(e) {
  for (let i = Math.max(0, world.bullets.length - 55); i < world.bullets.length; i++) {
    const b = world.bullets[i];
    if (b.dead || b.hKind === 'marine') continue;
    const d = dist(b, e);
    if (
      d < 130 &&
      d > 15 &&
      (e.x - b.x) * b.vx + (e.y - b.y) * b.vy > 0 &&
      Math.abs((e.x - b.x) * b.vy - (e.y - b.y) * b.vx) / (Math.hypot(b.vx, b.vy) || 1) < e.r + 6
    )
      return b;
  }
}
export function hLivingCached(pl = world.p) {
  if (hLocal.livingStep !== world.simSteps) {
    hLocal.livingStep = world.simSteps;
    hLocal.living = hLiving(pl);
  }
  return /** @type {Player[]} */ (hLocal.living);
}
/**
 * @param {number} x
 * @param {number} y
 * @param {number} dx
 * @param {number} dy
 * @param {HaloCover} box
 * @param {number} [expand]
 */
export function hRectRay(x, y, dx, dy, box, expand = 0) {
  let near = -Infinity,
    far = Infinity,
    lo = box.x - box.w / 2 - expand,
    hi = box.x + box.w / 2 + expand;
  if (Math.abs(dx) < 1e-8) {
    if (x < lo || x > hi) return null;
  } else {
    const a = (lo - x) / dx,
      b = (hi - x) / dx;
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
  }
  lo = box.y - box.h / 2 - expand;
  hi = box.y + box.h / 2 + expand;
  if (Math.abs(dy) < 1e-8) {
    if (y < lo || y > hi) return null;
  } else {
    const a = (lo - y) / dy,
      b = (hi - y) / dy;
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
  }
  return far >= Math.max(near, 0) ? Math.max(0, near) : null;
}
/**
 * @param {Point} a
 * @param {Point} b
 * @param {number} [r]
 */
export function hBlock(a, b, r = 0) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  return (hState()?.cover || []).some((box) => {
    const t = hRectRay(a.x, a.y, dx, dy, box, r);
    return t !== null && t < 0.999;
  });
}
/**
 * @param {number} x
 * @param {number} y
 * @param {number} [r]
 */
export function hSafe(x, y, r = 12) {
  x = clamp(x, BOUNDS.l + r, BOUNDS.r - r);
  y = clamp(y, BOUNDS.t + r, BOUNDS.b - r);
  for (let k = 0; k < 5; k++)
    for (const box of hState()?.cover || []) {
      if (!hInside(x, y, box, r + 1)) continue;
      const moves = [
        { x: box.x - box.w / 2 - r - 2, y },
        { x: box.x + box.w / 2 + r + 2, y },
        { x, y: box.y - box.h / 2 - r - 2 },
        { x, y: box.y + box.h / 2 + r + 2 },
      ];
      moves.sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
      x = moves[0].x;
      y = moves[0].y;
    }
  return { x, y };
}
/**
 * @param {HaloBody & { id: number }} e
 * @param {Point} target
 */
export function hRoute(e, target) {
  if (!hBlock(e, target, e.r + 3)) return target;
  let old = hLocal.paths.get(e.id);
  if (old && old.until > /** @type {HaloState} */ (hState()).time && dist(old.target, target) < 35) {
    while (old.path.length && dist(e, old.path[0]) < 12) old.path.shift();
    if (old.path.length) return old.path[0];
  }
  const nodes = [{ x: e.x, y: e.y }, hSafe(target.x, target.y, e.r + 4)];
  for (const b of /** @type {HaloState} */ (hState()).cover)
    for (const sx of [-1, 1])
      for (const sy of [-1, 1]) {
        const q = { x: b.x + sx * (b.w / 2 + e.r + 5), y: b.y + sy * (b.h / 2 + e.r + 5) };
        if (
          q.x > AX(75) &&
          q.x < AX(885) &&
          q.y > AY(85) &&
          q.y < AY(475) &&
          !(/** @type {HaloState} */ (hState()).cover.some((c) => hInside(q.x, q.y, c, e.r + 1)))
        )
          nodes.push(q);
      }
  const costs = nodes.map(() => Infinity),
    parent = [],
    used = new Set();
  costs[0] = 0;
  for (let pass = 0; pass < nodes.length; pass++) {
    let u = -1;
    for (let i = 0; i < nodes.length; i++) if (!used.has(i) && (u < 0 || costs[i] < costs[u])) u = i;
    if (u < 0 || costs[u] === Infinity) break;
    if (u === 1) break;
    used.add(u);
    for (let v = 1; v < nodes.length; v++)
      if (!used.has(v) && !hBlock(nodes[u], nodes[v], e.r + 2)) {
        const d = costs[u] + dist(nodes[u], nodes[v]);
        if (d < costs[v]) {
          costs[v] = d;
          parent[v] = u;
        }
      }
  }
  const path = [];
  let n = 1;
  while (parent[n] !== undefined) {
    path.unshift(nodes[n]);
    n = parent[n];
  }
  hLocal.paths.set(e.id, {
    target: { x: target.x, y: target.y },
    path,
    until: /** @type {HaloState} */ (hState()).time + 0.65,
  });
  return path[0] || target;
}
/**
 * @param {number} x
 * @param {number} y
 * @param {string} [kind]
 * @param {number} [group]
 */
export function hSquad(x, y, kind = 'patrol', group = ++/** @type {HaloState} */ (hState()).group) {
  const made = [],
    types =
      kind === 'sniper'
        ? ['hElite', 'hSniper', 'hJackal', 'hGrunt', 'hGrunt']
        : kind === 'shield'
          ? ['hElite', 'hJackal', 'hJackal', 'hGrunt', 'hGrunt']
          : kind === 'sword'
            ? ['hStalker', 'hJackal', 'hGrunt', 'hGrunt']
            : ['hElite', 'hGrunt', 'hGrunt', 'hGrunt'];
  for (let i = 0; i < types.length; i++) {
    const a = i * 2.4,
      e = hSpawn(types[i], x + Math.cos(a) * (i ? 42 : 0), y + Math.sin(a) * (i ? 28 : 0), group, 1.5);
    if (e) made.push(e);
  }
  const leader = made.find((e) => e.type === 'hElite');
  for (const e of made) e.hLeader = leader?.id || 0;
  return made;
}
/**
 * @param {number} x
 * @param {number} y
 * @param {string} kind
 */
export function hDrop(x, y, kind) {
  const h = hState();
  if (!h || h.spawnStopped || dv('spawn.stop')) return;
  h.drops.push({ id: ++world.uid, x, y, kind, t: dv('halo.dropWarning'), max: dv('halo.dropWarning') });
  audio.play('warning');
}
export function hExtract() {
  const h = /** @type {HaloState} */ (hState());
  h.stage = 'extract';
  h.ready = 1.4;
  h.extraction = 0;
  h.drops = [];
  h.bossDead = true;
  world.enemyBullets = [];
  hDrop(AX(170), AY(140), 'sword');
  hDrop(AX(790), AY(140), 'sniper');
  hSetNotice('PELICAN INBOUND / HOLD THE CENTRAL LANDING PAD', 6);
  for (const q of hLiving()) q.hShield = dv('halo.shield');
  checkSecret();
}
export function hFinish() {
  const h = hState();
  if (!h || h.stage === 'clear') return;
  h.stage = 'clear';
  h.ready = 0;
  h.drops = [];
  h.grenades = [];
  world.enemies = [];
  world.enemyBullets = [];
  world.hazards = [];
  h.bossDead = true;
  roomRecord().hMarines = h.stats.marines;
  roomRecord().hBoss = true;
  roomRecord().hSummary = { stats: { ...h.stats }, time: h.time, marines: h.marines.map((m) => ({ ...m })) };
  checkSecret();
  clearWave();
  for (const gift of world.sponsorGifts) Object.assign(gift, hSafe(gift.x, gift.y, 23));
  world.state.banner = null;
  hSetNotice('EXTRACTION COMPLETE / TAKE ONE GIFT, THEN CHOOSE A DOOR', 99);
  hBurst(AX(480), AY(280), '#b1ebaa', 3);
}
/**
 * @param {Enemy} e
 * @param {string} action
 * @param {number} seconds
 * @param {number} angle
 */
export function hAttackStart(e, action, seconds, angle) {
  e.hAction = action;
  e.hTimer = seconds;
  e.hAim = angle;
  e.aim = angle;
  e.hReveal = Math.max(e.hReveal, seconds + 0.5);
  if (['snipe', 'fuel', 'lunge'].includes(action)) audio.play('warning');
}
/**
 * @param {Enemy} e
 * @param {number} angle
 * @param {number} rate
 * @param {number} dt
 */
export function hTurn(e, angle, rate, dt) {
  const diff = Math.atan2(Math.sin(angle - e.aim), Math.cos(angle - e.aim));
  e.aim += clamp(diff, -rate * dt, rate * dt);
}
/**
 * @param {Enemy} e
 * @param {Player} q
 */
export function hRetreat(e, q) {
  let best = null,
    cost = Infinity;
  for (const b of /** @type {HaloState} */ (hState()).cover) {
    const n = norm(b.x - q.x, b.y - q.y),
      v = hSafe(b.x + n.x * (b.w / 2 + e.r + 21), b.y + n.y * (b.h / 2 + e.r + 21), e.r);
    const c = dist(e, v) + (hBlock(q, v) ? 0 : 300);
    if (c < cost) {
      cost = c;
      best = v;
    }
  }
  return best || hSafe(e.x + (e.x - q.x) * 0.5, e.y + (e.y - q.y) * 0.5, e.r);
}
/** @param {string} action */
export function hAction(action, pl = world.p) {
  if (arcadeInputBlocked() || pl.rollT > 0) return false;
  const h = hState();
  if (!h || world.state.mode !== 'play' || pl.lives <= 0 || pl.deadT > 0 || world.state.phase === 'transition')
    return false;
  if (coop.running && coop.role === 'client') {
    coopAction('halo-' + action);
    return true;
  }
  if (!pl.hGuns) hPlayerInit(pl);
  if (action === 'perk') {
    return usePerkAction(pl);
  }
  if (action === 'swap' || /^slot-[0-2]$/.test(action)) {
    const next = action === 'swap' ? (pl.hSlot + 1) % pl.hGuns.length : Number(action.slice(-1));
    if (next >= pl.hGuns.length || next === pl.hSlot || pl.hSwapCD > 0) return false;
    if (currentPerk(pl) !== 'E') {
      hGun(pl).charge = 0;
      hGun(pl).burst = 0;
    }
    pl.hSlot = next;
    pl.hSwapCD = 0.2;
    pl.fireT = Math.max(pl.fireT, 0.2);
    audio.play('power');
    return true;
  }
  if (action === 'reload') {
    let reloaded = false;
    for (const gun of currentPerk(pl) === 'E' ? pl.hGuns : [hGun(pl)]) if (hReload(pl, gun)) reloaded = true;
    return reloaded;
  }
  if (action === 'type') {
    pl.hGrenadeKind = 1 - pl.hGrenadeKind;
    audio.play('power');
    return true;
  }
  if (action === 'take') {
    const rack = hNearestRack(pl);
    if (!rack) return false;
    const current =
      currentPerk(pl) === 'E' ? pl.hGuns.find(/** @param {HaloGun} gun */ (gun) => gun.id === rack.gun) : hGun(pl);
    /** @type {HaloGun} */
    let equipped;
    if (current?.id === rack.gun) {
      if (currentPerk(pl) === 'F') current.level = Math.min(3, (current.level || 1) + 1);
      current.ammo = hMagazine(current, pl);
      current.reload = current.heat = current.lock = current.burst = current.charge = current.fireT = 0;
      equipped = current;
      if (currentPerk(pl) === 'E' || currentPerk(pl) === 'F') h.racks = h.racks.filter((item) => item !== rack);
    } else if (currentPerk(pl) === 'E') {
      equipped = hNewGun(rack.gun, pl);
      const removed = pl.hGuns.length === 3 ? pl.hGuns.shift() : null;
      pl.hGuns.push(equipped);
      pl.hSlot = pl.hGuns.length - 1;
      if (removed) rack.gun = removed.id;
      else h.racks = h.racks.filter((item) => item !== rack);
    } else {
      equipped = hNewGun(rack.gun, pl);
      rack.gun = current.id;
      pl.hGuns[pl.hSlot] = equipped;
    }
    pl.hSwapCD = 0.3;
    pl.fireT = 0.3;
    hSetNotice(
      'EQUIPPED / ' +
        H_GUNS[equipped.id].name +
        (currentPerk(pl) === 'F'
          ? ' / LV ' + hGunLevel(equipped, pl)
          : currentPerk(pl) === 'E'
            ? ' / ' + pl.hGuns.length + ' GUNS FIRING'
            : ''),
      2.3,
    );
    audio.play('power');
    return true;
  }
  if (h.ready > 0 || world.state.phase !== 'combat') return false;
  if (action === 'melee') {
    if (pl.hMeleeCD > 0) return false;
    hStrike(false, pl);
    return true;
  }
  if (action === 'grenade') {
    if (pl.hGrenades[pl.hGrenadeKind] <= 0 && pl.hGrenades[1 - pl.hGrenadeKind] > 0)
      pl.hGrenadeKind = 1 - pl.hGrenadeKind;
    if (pl.hGrenadeCD > 0 || (pl.hGrenades[pl.hGrenadeKind] <= 0 && !dv('player.infiniteAbility'))) return false;
    if (!dv('player.infiniteAbility')) pl.hGrenades[pl.hGrenadeKind]--;
    pl.hGrenadeCD = 0.65;
    hStat('grenades');
    const a = pl.aim,
      speed = 310;
    h.grenades.push({
      id: ++world.uid,
      x: pl.x + Math.cos(a) * 20,
      y: pl.y + Math.sin(a) * 20,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      t: dv('halo.grenadeFuse'),
      age: 0,
      kind: pl.hGrenadeKind ? 'sticky' : 'frag',
      hostile: false,
      owner: pl.pid ?? 0,
      attach: 0,
      r: dv('halo.grenadeRadius'),
    });
    audio.play('rocket');
    return true;
  }
  return false;
}
export function hStrike(sword = false, pl = world.p) {
  pl.hMeleeCD = sword ? 0.6 : dv('halo.meleeCooldown');
  pl.hSwing = 0.22;
  pl.hSwingAim = pl.aim;
  const reach = sword ? dv('halo.swordReach') * (1 + 0.2 * (hGunLevel(hGun(pl), pl) - 1)) : dv('halo.meleeReach'),
    power =
      (sword ? hWeaponValue(hGun(pl), 'damage', pl) : dv('halo.meleeDamage')) *
      (1 + bonusValue('damage', pl)) *
      dv('player.damage'),
    targets = [];
  for (const e of world.enemies) {
    if (e.dead || e.spawn > 0) continue;
    const a = Math.atan2(e.y - pl.y, e.x - pl.x),
      delta = Math.abs(Math.atan2(Math.sin(a - pl.aim), Math.cos(a - pl.aim)));
    if (dist(pl, e) < reach + e.r && delta < (sword ? 0.7 : 0.95) && !hBlock(pl, e, 3)) targets.push(e);
  }
  if (sword && targets.length) {
    targets.sort((a, b) => dist(a, pl) - dist(b, pl));
    const e = targets[0],
      n = norm(e.x - pl.x, e.y - pl.y),
      move = Math.min(32, Math.max(0, dist(e, pl) - e.r - pl.r - 5));
    hMove(pl, n.x * move, n.y * move);
  }
  for (const e of targets) hDamage(e, power, sword ? 'sword' : 'melee', pl.pid ?? 0, pl, undefined, pl);
  hBurst(pl.x + Math.cos(pl.aim) * 35, pl.y + Math.sin(pl.aim) * 35, sword ? '#bbf1ff' : '#e4eecf', 0.3);
  hSound(sword ? 'sword' : 'melee');
}
/**
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @param {number} damage
 * @param {string} kind
 * @param {number} [owner]
 * @param {boolean} [selfDamage]
 * @param {boolean} [hostile]
 * @param {Player} [pl]
 */
export function hBlast(x, y, r, damage, kind, owner = 0, selfDamage = true, hostile = false, pl = world.p) {
  const color =
    kind === 'supercombine' ? '#f8a1e4' : kind === 'sticky' ? '#8ccfff' : kind === 'fuel' ? '#b7f886' : '#ffd49b';
  hBurst(x, y, color, 2);
  hRing(x, y, color, r, 0.45);
  if (settings.fx) world.state.shake = Math.max(world.state.shake, 4);
  audio.play('boom');
  if (!hostile) {
    for (const e of world.enemies.slice())
      if (!e.dead && dist({ x, y }, e) < r + e.r && !hBlock({ x, y }, e, 1))
        hDamage(e, damage * (1 - 0.35 * Math.min(1, dist({ x, y }, e) / r)), kind, owner, { x, y }, undefined, pl);
  }
  for (const m of /** @type {HaloState} */ (hState()).marines)
    if (!m.dead && dist({ x, y }, m) < r + m.r && !hBlock({ x, y }, m, 1)) hHitMarine(m);
  for (const q of hLiving(pl)) {
    if (!hostile && (!selfDamage || (q.pid ?? 0) !== owner)) continue;
    if (dist({ x, y }, q) < r + q.r && !hBlock({ x, y }, q, 1)) {
      const hit = hostile ? damage : Math.min(40, damage);
      if (coop.running) hitPlayer(hit, q);
      else hitPlayer(hit, pl);
    }
  }
}
/**
 * @param {Thing} b
 * @param {(Enemy | Player)[]} targets
 * @param {number} dt
 * @param {number} turn
 */
export function hTrack(b, targets, dt, turn) {
  const a = Math.atan2(b.vy, b.vx);
  let target = null,
    score = Infinity;
  for (const e of targets) {
    if (e.dead || e.spawn > 0) continue;
    const d = dist(b, e),
      off = Math.atan2(Math.sin(Math.atan2(e.y - b.y, e.x - b.x) - a), Math.cos(Math.atan2(e.y - b.y, e.x - b.x) - a));
    if (d < 400 && Math.abs(off) < 1.15 && !hBlock(b, e) && d + Math.abs(off) * 70 < score) {
      target = e;
      score = d + Math.abs(off) * 70;
    }
  }
  if (!target) return;
  const want = Math.atan2(target.y - b.y, target.x - b.x),
    delta = Math.atan2(Math.sin(want - a), Math.cos(want - a)),
    heading = a + clamp(delta, -turn * dt, turn * dt),
    s = Math.hypot(b.vx, b.vy);
  b.vx = Math.cos(heading) * s;
  b.vy = Math.sin(heading) * s;
  b.angle = heading;
}
/**
 * @param {Thing} b
 * @param {number} dt
 */
export function hTravel(b, dt) {
  b.px = b.x;
  b.py = b.y;
  const dx = b.vx * dt,
    dy = b.vy * dt;
  let stop = 1;
  for (const box of /** @type {HaloState} */ (hState()).cover) {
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
/** @param {number} dt */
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
      tmp = /** @type {HaloBody & { id: number }} */ ({ x: m.x, y: m.y, r: 9 });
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
            q.hGrenades = q.hGrenades.map(/** @param {number} n */ (n) => Math.min(4, n + 1));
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
/** @param {Enemy} e */
export function hIsCloaked(e) {
  const h = hState(),
    comms = h?.relays.find((r) => r.id === 'comms')?.captured;
  return (
    (e.type === 'hStalker' || (e.type === 'hZealot' && e.hPhase >= 2)) &&
    e.hReveal <= 0 &&
    (!comms || e.type === 'hZealot') &&
    // WHY: outside RINGFALL h is null and NaN % 2.8 compares false, so nothing is cloaked.
    /** @type {number} */ (h?.time) % 2.8 > (comms ? 0.9 : 0.45) &&
    e.hAction !== 'dash'
  );
}
