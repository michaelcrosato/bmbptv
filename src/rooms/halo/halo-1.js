import { BOUNDS } from '../../core/constants.js';
import { $ } from '../../core/dom.js';
import { H_GUNS, H_SPECS } from './data.js';
import { hBurst } from './halo-4.js';
import { clamp, coop, dist, rnd } from '../../game/010-core.js';
import { setPhase, world } from '../../game/018-state.js';
import { audio } from '../../game/020-audio.js';
import { BASE_WEAPON_SECONDS, bonusValue, currentPerk } from '../../game/040-weapons-perks.js';
import { announce, floatText } from '../../game/080-camera-combat-a.js';
import { clearWave, spawnEnemy } from '../../game/085-camera-combat-b.js';
import { roomRecord } from '../../game/165-rooms-blueprints-b.js';
import { checkSecret } from '../../game/170-rooms-blueprints-2.js';
import { leaveVehicle } from '../../game/290-coop-sim.js';
import { dv } from '../../game/415-dev-tools-b.js';
import { AX, AY } from '../../game/460-adaptive-geometry.js';
export const H_COLORS = {
  hGrunt: '#d89757',
  hElite: '#658df2',
  hJackal: '#a4c99e',
  hSniper: '#de97f7',
  hHunter: '#4e85d9',
  hStalker: '#a8bdce',
  hZealot: '#e7bc69',
};
export const hLocal = { fx: [], rings: [], paths: new Map(), pad: {} };
export function isHalo() {
  return world.room === 'halo';
}
export function isHEnemy(e) {
  return !!H_SPECS[e.type];
}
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
export function hSetNotice(text, seconds = 4) {
  const h = hState();
  if (!h) return;
  h.notice = text;
  h.noticeT = seconds;
  $('a11yStatus').textContent = text;
}
export function hStat(key, n = 1) {
  const h = hState();
  if (h) h.stats[key] = (h.stats[key] || 0) + n;
}
export function hGunLevel(gun, q = world.p) {
  return currentPerk(q) === 'F' ? clamp(gun.level || 1, 1, 3) : 1;
}
export function hMagazine(gun, q = world.p, seconds = bonusValue('ammo', q)) {
  return Math.max(
    1,
    Math.round(H_GUNS[gun.id].mag * (currentPerk(q) === 'E' ? 0.5 : 1) * (1 + seconds / BASE_WEAPON_SECONDS)),
  );
}
export function hFireInterval(seconds, q = world.p) {
  return seconds / (1 + bonusValue('rate', q)) / dv('player.fireRate');
}
export function hInfiniteAmmo(q = world.p) {
  return currentPerk(q) === 'D' || dv('player.infiniteWeapon');
}
export function hChargeTime(gun, q = world.p) {
  return dv('halo.overchargeTime') / (1 + 0.25 * (hGunLevel(gun, q) - 1));
}
export function hNewGun(id, q = world.p) {
  const gun = {
    id: H_GUNS[id] ? id : 'assault',
    level: 1,
    fireT: 0,
    ammo: 0,
    reload: 0,
    heat: 0,
    lock: 0,
    charge: 0,
    burst: 0,
    burstT: 0,
  };
  gun.ammo = hMagazine(gun, q);
  return gun;
}
export function hSyncFire(q = world.p) {
  if (currentPerk(q) === 'E' && q.hGuns?.length) q.fireT = Math.min(...q.hGuns.map((gun) => gun.fireT || 0));
}
export function hPlayerInit(q, reset = false) {
  if (!q.hOriginal)
    q.hOriginal = {
      weapon: q.weapon,
      weaponT: q.weaponT,
      weaponMax: q.weaponMax,
      weaponLevel: q.weaponLevel || 1,
      weaponSlots: (q.weaponSlots || []).map((slot) => ({ ...slot })),
      storedWeapon: q.storedWeapon,
      storedWeaponT: q.storedWeaponT,
      storedWeaponMax: q.storedWeaponMax,
    };
  q.weapon = 'blaster';
  q.weaponT = 0;
  q.weaponLevel = 1;
  q.weaponSlots = [];
  q.storedWeapon = null;
  q.storedWeaponT = 0;
  q.storedWeaponMax = 0;
  if (reset || !q.hGuns) {
    q.hGuns = [hNewGun(dv('halo.primary'), q), hNewGun(dv('halo.secondary'), q)];
    if (currentPerk(q) === 'E')
      q.hGuns = q.hGuns.filter((gun, i, all) => all.findIndex((other) => other.id === gun.id) === i);
    q.hSlot = 0;
    q.hHP = dv('halo.health');
    q.hShield = dv('halo.shield');
    q.hGrenades = [dv('halo.frags'), dv('halo.stickies')];
    q.hGrenadeKind = 0;
    q.hHitT = 0;
    q.hGrenadeCD = 0;
    q.hMeleeCD = 0;
    q.hSwapCD = 0;
    q.hSwing = 0;
    q.hSwingAim = 0;
    q.hFireHeld = false;
    q.hFlash = 0;
  }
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
export function hHitMarine(m) {
  if (m.dead || m.hp <= 0 || world.state.mode !== 'play' || world.state.phase !== 'combat' || hState().ready > 0)
    return false;
  m.hp = Math.max(0, m.hp - 1);
  m.hitT = 0.2;
  hBurst(m.x, m.y, '#e6c897', 0.3);
  if (m.hp === 0) {
    m.dead = true;
    m.fireT = 0;
    hStat('marineDeaths');
    hSetNotice('MARINE ' + (m.id + 1) + ' DOWN / ' + hState().marines.filter((q) => !q.dead).length + ' SURVIVORS', 4);
    floatText('MARINE DOWN', m.x, m.y - 25, '#ffa8a0', 2);
  }
  return true;
}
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
    if (saved?.marines) world.state.halo.marines = saved.marines.map((m) => ({ ...m }));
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
    for (const r of hState().relays) r.captured = true;
    hState().racks.find((r) => r.gun === 'rocket').locked = false;
    if (start === 'hunters') hHunters();
    else if (start === 'zealot') hBoss();
    else hExtract();
  }
  if (start === 'relays') hSetNotice('RINGFALL / CAPTURE THE THREE RELAYS IN ANY ORDER', 5);
  audio.play('power');
  announce('RINGFALL', 'Capture three relays.', '', 2);
}
export function hInside(x, y, box, r = 0) {
  return Math.abs(x - box.x) < box.w / 2 + r && Math.abs(y - box.y) < box.h / 2 + r;
}
export const H_SHIELD_TYPES = new Set(['hElite', 'hStalker', 'hZealot']);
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
  return hLocal.living;
}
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
export function hBlock(a, b, r = 0) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  return (hState()?.cover || []).some((box) => {
    const t = hRectRay(a.x, a.y, dx, dy, box, r);
    return t !== null && t < 0.999;
  });
}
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
export function hMove(q, dx, dy, clamped = true) {
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 7));
  const cover = hState()?.cover || [];
  for (let i = 0; i < steps; i++) {
    const nx = q.x + dx / steps,
      ny = q.y + dy / steps;
    if (!cover.some((b) => hInside(nx, q.y, b, q.r))) q.x = nx;
    if (!cover.some((b) => hInside(q.x, ny, b, q.r))) q.y = ny;
  }
  if (clamped) {
    q.x = clamp(q.x, BOUNDS.l + q.r, BOUNDS.r - q.r);
    q.y = clamp(q.y, BOUNDS.t + q.r, BOUNDS.b - q.r);
  }
}
export function hRoute(e, target) {
  if (!hBlock(e, target, e.r + 3)) return target;
  let old = hLocal.paths.get(e.id);
  if (old && old.until > hState().time && dist(old.target, target) < 35) {
    while (old.path.length && dist(e, old.path[0]) < 12) old.path.shift();
    if (old.path.length) return old.path[0];
  }
  const nodes = [{ x: e.x, y: e.y }, hSafe(target.x, target.y, e.r + 4)];
  for (const b of hState().cover)
    for (const sx of [-1, 1])
      for (const sy of [-1, 1]) {
        const q = { x: b.x + sx * (b.w / 2 + e.r + 5), y: b.y + sy * (b.h / 2 + e.r + 5) };
        if (
          q.x > AX(75) &&
          q.x < AX(885) &&
          q.y > AY(85) &&
          q.y < AY(475) &&
          !hState().cover.some((c) => hInside(q.x, q.y, c, e.r + 1))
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
  hLocal.paths.set(e.id, { target: { x: target.x, y: target.y }, path, until: hState().time + 0.65 });
  return path[0] || target;
}
export function hInitEnemy(e) {
  e.hShieldMax =
    (e.type === 'hElite'
      ? dv('halo.eliteShield')
      : e.type === 'hStalker'
        ? 12
        : e.type === 'hJackal'
          ? dv('halo.jackalShield')
          : e.type === 'hZealot'
            ? dv('halo.bossShield')
            : 0) * e.hpScale;
  e.hShield = e.hShieldMax;
  e.hRegenT = 0;
  e.hStun = 0;
  e.hAge = 0;
  e.hFear = 0;
  e.hReveal = 0;
  e.hNails = 0;
  e.hNailT = 0;
  e.hAction = 'patrol';
  e.hTimer = 0;
  e.hRecover = 0;
  e.hAim = 0;
  e.hDashX = 0;
  e.hDashY = 0;
  e.hPhase = 1;
  e.hPhaseT = 0;
  e.hEnraged = false;
  e.hPartner = 0;
  e.hDodgeCD = 1;
  e.hLeader = 0;
  e.hBurst = 0;
  e.hBurstT = 0;
  e.hGrenadeT = rnd(5, 8);
  e.shootT = rnd(1.5, 3);
}
export function hSpawn(type, x, y, group = 0, warmup = 1.4) {
  if (!hState() || !H_SPECS[type] || world.enemies.filter((e) => !e.dead).length >= dv('halo.enemyCap')) return null;
  const e = spawnEnemy(type, 0);
  Object.assign(e, hSafe(x, y, e.r));
  e.spawn = warmup;
  e.aim = Math.atan2(world.p.y - e.y, world.p.x - e.x);
  e.hAim = e.aim;
  return e;
}
export function hSquad(x, y, kind = 'patrol', group = ++hState().group) {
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
export function hDrop(x, y, kind) {
  const h = hState();
  if (!h || h.spawnStopped || dv('spawn.stop')) return;
  h.drops.push({ id: ++world.uid, x, y, kind, t: dv('halo.dropWarning'), max: dv('halo.dropWarning') });
  audio.play('warning');
}
export function hHunterPair() {
  const a = hSpawn('hHunter', AX(310), AY(145), 99, 2),
    b = hSpawn('hHunter', AX(650), AY(145), 99, 2);
  if (a && b) {
    a.hPartner = b.id;
    b.hPartner = a.id;
    a.shootT = 1.5;
    b.shootT = 3.2;
  }
  return [a, b];
}
export function hHunters() {
  const h = hState();
  h.stage = 'hunters';
  h.ready = 2;
  h.drops = [];
  world.enemyBullets = [];
  hHunterPair();
  hSetNotice('BONDED HUNTERS / BAIT THE CHARGE. HIT THE ORANGE BACK.', 6);
}
export function hBoss() {
  const h = hState();
  h.stage = 'zealot';
  h.ready = 2;
  h.drops = [];
  world.enemyBullets = [];
  hSpawn('hZealot', AX(480), AY(126), 100, 2);
  h.bossPhase = 1;
  hSetNotice('SILENT JUDGMENT / PLASMA BREAKS HIS SHIELD. MOVE OFF THE DASH LINE.', 6);
  audio.play('warning');
}
export function hExtract() {
  const h = hState();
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
