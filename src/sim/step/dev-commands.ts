// Dev Mode actions as recorded commands ({c: 'dev', action, arg}), applied at the start of a step in Dev Mode runs
// only, so a saved session replays them exactly. A room's devActions entry with the same id replaces the shared
// action (its own finish, clear, refill or boss phase). Refusals tell the player why with a notice.
// Also here: the Dev Mode run config, the test loadout, the enemy catalogue the panel lists, and turning a solo run
// into a test (the session marks that step, and replays do the same there).
import {DATA_ROOMS} from '../../content/content-api.ts';
import {clamp, lineRef, type LineRef} from '../../core/core-api.ts';
import {enterRoom} from '../circuit/circuit.ts';
import {tourNext} from '../circuit/doors.ts';
import {roomEntry, roomExists, roomName} from '../circuit/room-lookup.ts';
import {roomRecord} from '../circuit/room-records.ts';
import {ENEMY_SPECS} from '../enemies/enemies.data.ts';
import {enemySpec, hostileCount, spawnEnemy} from '../enemies/enemies.ts';
import {ENEMY_KEYS, enemyTypeKeys} from '../enemies/enemies-tuning.ts';
import {rebuildGrid} from '../enemies/grid.ts';
import {blastRadius} from '../perks/perk-wipe.ts';
import {hasPerk, PERK_IDS, wipeCapacity} from '../perks/perks.ts';
import {clearWave} from '../phases/phases.ts';
import {collect} from '../pickups/pickup-collect.ts';
import {pickupRange, spawnPickup} from '../pickups/pickups.ts';
import {isAlive} from '../players/player-queries.ts';
import {grantInvulnerability} from '../players/protection.ts';
import type {RoomRegistry} from '../rooms/room-contract.ts';
import {BOOSTS, chooseGift} from '../rewards/rewards.ts';
import {endRun, skipIntroductions} from '../run/run.ts';
import {routeConfig, runPlayer, type RunConfig} from '../run/run-config.ts';
import {healthScale} from '../team/team.ts';
import {giveVehicle} from '../vehicles/vehicles.ts';
import {isBaseGun, MAX_LEVEL, pickupSpecialWeapon, resetWeaponInventory, weaponSeconds} from '../weapons/weapons.ts';
import {WEAPON_TABLE} from '../weapons/weapons.data.ts';
import type {DevEnemyType, DevLoadout, DevTestSetup} from '../session/recording-types.ts';
import {caption, explodeFx, notice} from '../world/fx.ts';
import {makeSim, tune, type Sim} from '../world/sim-context.ts';
import type {TuningTable} from '../../tuning/tuning-api.ts';
import type {BoostId, Enemy, PerkId, Player, RoomId, SpecialWeaponId, WeaponId, World} from '../world/world-types.ts';

const isWeapon = (v: string): v is WeaponId => Object.hasOwn(WEAPON_TABLE, v);
const special = (v: string | undefined): SpecialWeaponId | null =>
  v && isWeapon(v) && !isBaseGun(v) ? v as SpecialWeaponId : null;
const num = (v: string | undefined, lo: number, hi: number, d: number) => {
  const n = Number(v);
  return v !== undefined && v !== '' && Number.isFinite(n) ? clamp(n, lo, hi) : d;
};

export function packLoadout(l: DevLoadout): string {
  return [l.weapon, l.health, l.shield, l.stored ?? '-', l.third ?? '-', l.level, l.perk ?? '-', l.skipIntro ? 1 : 0]
    .join(',');
}
export function unpackLoadout(arg: string): DevLoadout | null {
  const [weapon = '', health, shield, stored, third, level, perk, skip] = arg.split(',');
  if (!isWeapon(weapon)) return null;
  return {weapon, health: Math.round(num(health, 1, 99, 3)), shield: num(shield, 0, 600, 0), stored: special(stored),
    third: special(third), level: Math.round(num(level, 1, MAX_LEVEL, 1)),
    perk: perk && (PERK_IDS as readonly string[]).includes(perk) ? perk as PerkId : null, skipIntro: skip === '1'};
}

// The run config of a Dev Mode test (a route config underneath, so new config fields keep their defaults).
export function devRunConfig(t: DevTestSetup): RunConfig {
  return {...routeConfig([runPlayer('P1', t.loadout.perk ? [t.loadout.perk] : [])]), kind: 'dev',
    startRoom: t.room, entry: t.entry, health: t.loadout.health, weapon: t.loadout.weapon, loadout: t.practice ?? '',
    tour: t.tour, skipIntro: t.loadout.skipIntro, records: false};
}

// Turn a local solo run into a Dev Mode test between steps. The app calls it; the session marks the step so a replay
// does the same. Returns false for runs that cannot become tests (online, co-op, the demo, a finished run).
export function makeDevRun(w: World): boolean {
  const c = w.config;
  if (c.kind === 'dev') return true;
  if (c.online || c.kind === 'demo' || c.kind === 'editor' || w.players.length !== 1 || w.team.ended) return false;
  w.config = {...c, kind: 'dev', records: false};
  return true;
}

// Dev Mode's own words (developer text, never translated) travel as the line dev.text.
const devText = (text: string): LineRef => lineRef('dev.text', {text: text.slice(0, 80)});
const devNotice = (s: Sim, text: string): void => notice(s, devText(text));

// Every enemy type the panel can spawn: the ordinary ones (named by their lines), then each plug-in room's own.
export function devEnemyCatalog(rooms: RoomRegistry): DevEnemyType[] {
  const out: DevEnemyType[] = Object.keys(ENEMY_SPECS).map(type =>
    ({type, name: lineRef(`enemy.${type.toLowerCase()}.name`), room: null}));
  for (const r of rooms.all()) {
    for (const type of Object.keys(r.enemyTypes)) {
      out.push({type, name: devText(r.enemyNames[type] ?? type), room: r.id});
    }
  }
  return out;
}

// Every room a test can start in: data rooms, plug-in rooms and their secret rooms, as [id, name, parent].
export function devRoomCatalog(rooms: RoomRegistry): [RoomId, LineRef, RoomId | null][] {
  const out: [RoomId, LineRef, RoomId | null][] = DATA_ROOMS.map(r => [r.id, roomName(r), r.parent]);
  for (const r of rooms.all()) {
    if (!out.some(row => row[0] === r.id)) out.push([r.id, roomName(r.entry), r.entry.parent]);
    const sec = r.secretRoom;
    if (sec && !out.some(row => row[0] === sec.id)) out.push([sec.id, roomName(sec), sec.parent ?? r.id]);
  }
  return out;
}

// The ranges Dev Mode's inspection marks draw around the first player: Retribution's blast (0 unless it is worn and
// working) and the prize magnet, exactly as the game computes them now. Reading only: nothing in the World changes.
export function devMarkRanges(w: World, tuning: TuningTable, rooms: RoomRegistry): {blast: number; magnet: number} {
  const s = makeSim(w, tuning, rooms), p = w.players[0];
  if (!p) return {blast: 0, magnet: 0};
  return {blast: hasPerk(s, p, 'retribution') ? blastRadius(s, p) : 0, magnet: pickupRange(s, p)};
}

export function applyDevCommand(s: Sim, action: string, arg: string): void {
  const room = s.room?.devActions.find(a => a.id === action);
  if (room) { room.run(s, arg); return; }
  const p = s.w.players[0];
  if (!p) return;
  if (playerAction(s, p, action, arg)) return;
  if (roomAction(s, p, action, arg)) return;
  worldAction(s, action, arg);
}

// Loadout, HP, protection, weapons and items.
function playerAction(s: Sim, p: Player, action: string, arg: string): boolean {
  switch (action) {
    case 'loadout': { const l = unpackLoadout(arg); if (l) applyLoadout(s, p, l); return true; }
    case 'heal': heal(s, p, unpackLoadout(arg)); return true;
    case 'refill': refill(s, p); return true;
    case 'equip': if (isWeapon(arg)) resetWeaponInventory(s, p, arg); return true;
    case 'invulnerability': invulnerability(s, p); return true;
    case 'clearProtection':
      p.invulnerabilityT = 0; p.invuln = 0;
      if (p.vehicle) p.vehicle.entryInvulnT = 0;
      return true;
    case 'pickup':
      if (/^[\w-]{1,24}$/.test(arg)) spawnPickup(s, arg, clamp(p.x + 70, 115, 840), clamp(p.y - 20, 125, 440), 120);
      return true;
    case 'collect':
      for (const item of [...s.w.pickups]) {
        if (!item.collected && (item.owner < 0 || item.owner === p.pid)) collect(s, p, item);
      }
      return true;
    case 'board': board(s, p, arg); return true;
    case 'boost': boost(s, arg); return true;
    case 'gift': gift(s, p); return true;
    default: return false;
  }
}

// Moving between rooms and finishing them.
function roomAction(s: Sim, p: Player, action: string, arg: string): boolean {
  const w = s.w;
  switch (action) {
    case 'restart': enterClean(s, w.circuit.current); loadoutFrom(s, p, arg); return true;
    case 'jump':
      if (roomExists(s, arg)) enterClean(s, arg); else devNotice(s, `Unknown room: ${arg.slice(0, 24)}.`);
      return true;
    case 'tourNext': {
      const next = tourNext(s, w.circuit.current);
      if (next === 'finish') endRun(s, true); else { enterClean(s, next); loadoutFrom(s, p, arg); }
      return true;
    }
    case 'finishRoom': finish(s); return true;
    case 'unlock': {
      if (!roomEntry(s, w.circuit.current).secret) { devNotice(s, 'This room has no secret door.'); return true; }
      roomRecord(s).secretUnlocked = true;
      caption(s, devText('DEV: secret door unlocked.'));
      return true;
    }
    case 'endArrivals':
      if (w.encounter) w.encounter.closed = true; else devNotice(s, 'This room has no timed arrivals.');
      return true;
    default: return false;
  }
}

// Enemies, attacks, the boss and effects.
function worldAction(s: Sim, action: string, arg: string): void {
  const w = s.w;
  switch (action) {
    case 'clearEnemies': w.enemies.length = 0; rebuildGrid(s); return;
    case 'clearAttacks': w.shots.length = 0; w.hazards.length = 0; return;
    case 'spawn': spawn(s, arg); return;
    case 'applyEnemies': for (const e of w.enemies) retune(s, e); rebuildGrid(s); return;
    case 'applyBoss': applyBoss(s); return;
    case 'phase': devNotice(s, 'Boss phases work in The House.'); return;
    case 'burst': explodeFx(s, 480, 280, 40, '#58dfff'); return;
    case 'bigBurst': explodeFx(s, 480, 280, 80, '#ff653b'); return;
    case 'clearEffects': return; // effects are presentation: the app clears them; rooms may add their own
    default: {
      // Another room's own action: say where it works.
      const home = s.rooms.all().find(r => r.devActions.some(a => a.id === action));
      if (home) notice(s, lineRef('dev.enter_first', {room: roomName(home.entry)}));
      else devNotice(s, `Unknown test action: ${action.slice(0, 40)}.`);
    }
  }
}

// Enter a room as if never visited (a secret room's parent counts as cleared with its gift taken).
function enterClean(s: Sim, id: RoomId): void {
  const w = s.w;
  delete w.circuit.records[id];
  const parent = roomEntry(s, id).parent;
  if (parent) {
    const r = roomRecord(s, parent);
    r.cleared = true; r.gift = true; r.secretUnlocked = true;
  }
  w.circuit.travel = null; w.circuit.exitIdle = 0;
  w.team.win = false; w.team.deathWait = 0; w.team.freeze = 0;
  enterRoom(s, id, w.config.entry);
  if (w.config.skipIntro) skipIntroductions(s);
}

function loadoutFrom(s: Sim, p: Player, arg: string): void {
  const l = unpackLoadout(arg);
  if (l) applyLoadout(s, p, l);
}

function applyLoadout(s: Sim, p: Player, l: DevLoadout): void {
  p.vehicle = null; p.r = 10; p.deadT = 0; p.outSince = -1;
  s.w.team.deathWait = 0;
  p.hp = p.maxHp = l.health; p.reviveT = 0; p.shield = l.shield; p.invulnerabilityT = 0;
  p.invuln = l.skipIntro ? 0 : 2.5;
  p.perks = l.perk ? [l.perk] : [];
  p.wipes = wipeCapacity(s, p); p.wipeCD = 0; p.zapCD = 0; p.adrenaline = 0;
  resetWeaponInventory(s, p, l.weapon);
  if (hasPerk(s, p, 'ripleys')) for (const extra of [l.stored, l.third]) if (extra) pickupSpecialWeapon(s, p, extra);
  if (hasPerk(s, p, 'particular') && !isBaseGun(p.weapon)) {
    p.weaponLevel = l.level;
    for (const slot of p.weaponSlots) if (slot.type === p.weapon) slot.level = l.level;
  }
}

function heal(s: Sim, p: Player, l: DevLoadout | null): void {
  p.hp = Math.max(1, l?.health ?? p.maxHp); p.maxHp = Math.max(p.maxHp, p.hp); p.reviveT = 0;
  p.deadT = 0; p.outSince = -1; p.invuln = 2.5; p.shield = l?.shield ?? 0;
  s.w.team.deathWait = 0;
}

// Refill every weapon timer and the perk abilities. Bingos are only topped up where Deep Pockets works.
function refill(s: Sim, p: Player): void {
  for (const slot of p.weaponSlots) { slot.max = weaponSeconds(s, p, slot.type); slot.t = slot.max; }
  if (!isBaseGun(p.weapon)) { p.weaponMax = weaponSeconds(s, p, p.weapon); p.weaponT = p.weaponMax; }
  if (hasPerk(s, p, 'deepPockets')) p.wipes = wipeCapacity(s, p);
  p.wipeCD = 0; p.zapCD = 0; p.rollCD = 0;
}

function invulnerability(s: Sim, p: Player): void {
  if (!isAlive(p) || s.w.phase === 'transition') {
    devNotice(s, 'Restore the player or finish the transition first.');
    return;
  }
  const item = spawnPickup(s, 'invulnerability', p.x, p.y, 1);
  if (item) collect(s, p, item);
  if (p.invulnerabilityT <= 0) grantInvulnerability(s, p);
}

function board(s: Sim, p: Player, type: string): void {
  if (s.room?.flags.ownsCombat) {
    devNotice(s, 'These theme rooms use their own movement and room actions.');
    return;
  }
  if (type !== 'jeep' && type !== 'helicopter' && type !== 'tank') return;
  if (!giveVehicle(s, p, type)) devNotice(s, 'Leave the current vehicle, or restore the player first.');
}

function boost(s: Sim, arg: string): void {
  const [id = '', n = ''] = arg.split(':');
  if (!Object.hasOwn(BOOSTS, id)) return;
  const stacks = Math.round(num(n, 0, 30, 0)), boosts = s.w.team.boosts;
  if (stacks > 0) boosts[id as BoostId] = stacks; else delete boosts[id];
}

function gift(s: Sim, p: Player): void {
  const index = s.w.team.gifts.findIndex(g => !g.taken && (g.owner < 0 || g.owner === p.pid));
  if (index < 0) devNotice(s, 'No sponsor gift is on offer right now.'); else chooseGift(s, p, index);
}

function finish(s: Sim): void {
  const w = s.w;
  if (w.phase === 'bonus' || w.phase === 'secretBonus') { w.team.bonusT = 0; return; }
  if (w.phase !== 'combat' && w.phase !== 'intro') { devNotice(s, 'Nothing to complete in this phase.'); return; }
  w.enemies.length = 0;
  if (w.encounter) w.encounter.closed = true;
  rebuildGrid(s);
  clearWave(s);
}

// arg: type:count:door (door -1 takes turns round the four doors). At most 200 live hostiles.
function spawn(s: Sim, arg: string): void {
  const [type = '', count, door] = arg.split(':');
  const here = s.room ? Object.hasOwn(s.room.enemyTypes, type) : false;
  const home = s.rooms.all().find(r => Object.hasOwn(r.enemyTypes, type));
  const name: LineRef | string = home?.enemyNames[type]?.slice(0, 40)
    ?? (Object.hasOwn(ENEMY_SPECS, type) ? lineRef(`enemy.${type.toLowerCase()}.name`) : type.slice(0, 24));
  if (!here && !Object.hasOwn(ENEMY_SPECS, type)) {
    if (home) notice(s, lineRef('dev.requires', {name, room: roomName(home.entry)}));
    else devNotice(s, `Unknown enemy type: ${type.slice(0, 24)}.`);
    return;
  }
  const n = Math.round(num(count, 1, 50, 1)), side = Math.round(num(door, -1, 3, -1));
  let made = 0;
  for (let i = 0; i < n && hostileCount(s) < 200; i++) if (spawnEnemy(s, type, side >= 0 ? side : i % 4)) made++;
  notice(s, lineRef('dev.spawned', {count: made, name}));
}

// Re-read an enemy's tuned health, speed, radius and score, keeping its health fraction. Speed gets a small difference
// of its own (±6, taken from the enemy's seed) in the same shape as spawning uses, so a crowd keeps its variety instead
// of all moving at exactly the tuned speed (legacy bug 2). Spawning draws its own ±6, so the difference can change.
function retune(s: Sim, e: Enemy): void {
  if (e.dead) return;
  const spec = enemySpec(s, e.type), k = enemyTypeKeys(e.type, spec);
  const fraction = e.maxHp > 0 ? e.hp / e.maxHp : 1;
  e.baseHp = tune(s, k.hp) * tune(s, ENEMY_KEYS.hp);
  e.hpScale = healthScale(s);
  e.maxHp = e.baseHp * e.hpScale;
  e.hp = Math.max(0.001, e.maxHp * fraction);
  e.speed = (tune(s, k.speed) + (e.seed / 6.283185307179586) * 12 - 6) * tune(s, ENEMY_KEYS.speed);
  e.r = tune(s, k.radius);
  e.value = tune(s, k.value);
}

function applyBoss(s: Sim): void {
  const b = s.w.boss;
  if (!b) { devNotice(s, 'There is no boss in this room.'); return; }
  const fraction = b.maxHp > 0 ? b.hp / b.maxHp : 1;
  b.hpScale = healthScale(s);
  b.maxHp = b.baseHp * b.hpScale;
  b.hp = Math.max(0.001, b.maxHp * fraction);
}
