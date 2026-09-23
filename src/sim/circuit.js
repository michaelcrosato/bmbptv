import { clamp, money, rnd } from '../core/math.js';
import { simRandom } from '../core/random.js';
import { X_SPECS } from '../rooms/experiment/data.js';
import { X_ENEMY_THEME, X_IDS } from '../rooms/experiment/room.js';
import { GEO_SPECS } from '../rooms/geometry/data.js';
import { chooseGeoEnemy } from '../rooms/geometry/enemies.js';
import { H_SPECS } from '../rooms/halo/data.js';
import { activeRoom, roomPlugins } from '../rooms/registry.js';
import { R_SPECS } from '../rooms/robotron/data.js';
import { T_SPECS } from '../rooms/tilt/data.js';
import { doors } from '../content/doors.js';
import { ENCOUNTERS } from '../content/encounters.js';
import { ENEMY_SPECS } from '../content/enemies.js';
import { audio } from '../audio/audio.js';
import { dev, dv } from '../dev/state.js';
import { devSessionAllowed, devTourEntered } from '../dev/tools.js';
import { endRun, startBoss } from '../dev/wrap.js';
import { ROOM_BLUEPRINTS, roomEditor } from '../editor/blueprints.js';
import { clearInputs } from '../input/keys.js';
import { addScore, checkDoors, placeAtEntry, startGame } from '../net/dispatch.js';
import { coop } from '../net/state.js';
import { recordTeamSet } from '../records/records.js';
import { makeFloor, paintRoomFloor } from '../render/floor.js';
import { updateHUD } from '../render/hud.js';
import { doorReached, portalList, updateExitIdle } from './doors.js';
import { hostileCount } from './encounters.js';
import { spawnEnemy, startWave } from './enemies.js';
import { announce } from './host.js';
import { themePerkTransition } from './perks.js';
import { pickPrize, spawnPickup } from './pickups.js';
import { ROOMS } from './rooms.js';
import { SECRETS, checkSecret } from './secrets.js';
import { clearArena, setPhase, world } from './state.js';
import { TUNING } from './tuning.js';
import { arcadeShowRules } from '../ui/rules-card.js';
import { pres } from '../ui/state.js';
/** @typedef {import('./encounters.js').Encounter} Encounter */
/** @typedef {import('./secrets.js').RoomBlueprint} RoomBlueprint */
/** @typedef {import('./rooms.js').RoomDef} RoomDef */
/** @typedef {import('./rooms.js').RoomRecord} RoomRecord */
/** @typedef {import('./encounters.js').ScheduledBatch} ScheduledBatch */
export const CLEAR_IDLE_SECONDS = 8,
  CLEAR_IDLE_REPEAT_SECONDS = 12;
export const THEMED_ROOMS = new Set([
  'geometry',
  'gauntlet',
  'tilt',
  'robotron',
  'halo',
  'powder',
  'haunted',
  'paint',
  'drift',
  'train',
]);
/**
 * @param {string} to The room behind the door.
 * @param {number} side The door (0-3).
 */
export function transition(to, side, pl = world.p) {
  // No timed room advance or map teleport. A live portal must be crossed.
  const valid = portalList().find((q) => q.side === side && q.to === to);
  if (!valid || !doorReached(side, pl) || world.state.mode !== 'play') return false;
  world.circuit.travel = { to, entry: SECRETS[world.circuit.current] && to === roomDef().parent ? 3 : (side + 2) % 4 };
  audio.stopVoice();
  world.sponsorGifts = [];
  world.flames = [];
  world.shotLines = [];
  setPhase('transition');
  world.state.phaseT = 0;
  world.state.transitionTo = to;
  world.enemyBullets = [];
  world.bullets = [];
  world.enemies = [];
  world.hazards = [];
  clearInputs();
  audio.play('clear');
  return true;
}
export function startVault() {
  makeFloor('vault');
  paintRoomFloor();
  world.enemies = [];
  world.bullets = [];
  world.enemyBullets = [];
  world.pickups = [];
  world.particles = [];
  world.decals = [];
  world.hazards = [];
  world.boss = null;
  setPhase('bonus');
  world.state.phaseT = 0;
  world.state.bonusT = dv('room.vault.bonus');
  world.state.bonusValue = 0;
  world.state.lastCount = 4;
  world.state.tenSecondCalled = false;
  world.p.invuln = Math.max(world.p.invuln, 2);
  doors.forEach((d) => {
    d.open = 0;
    d.timer = 0;
  });
  // Keep 230 distinct positions, cash, gold, and five gifts; vary merchandise.
  /** @type {string[]} */
  const prizes = [];
  for (let group = 0; group < 5; group++) {
    for (let row = 0; row < 5; row++)
      for (let col = 0; col < 9; col++)
        prizes.push((col + row) % 7 === 0 ? 'tv' : (col + row) % 4 === 0 ? 'gold' : 'cash');
    prizes.push('gift');
  }
  // A fixed shuffle spreads the types without changing the combat random stream.
  let seed = 271828;
  for (let i = prizes.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [prizes[i], prizes[j]] = [prizes[j], prizes[i]];
  }
  // Put the five large gifts in separate parts of the room.
  const giftSpots = [25, 43, 103, 185, 205];
  for (let i = 0; i < prizes.length; i++)
    if (prizes[i] === 'gift' && !giftSpots.includes(i)) {
      const dest = giftSpots.find((k) => prizes[k] !== 'gift');
      if (dest !== undefined) [prizes[i], prizes[dest]] = [prizes[dest], prizes[i]];
    }
  for (let i = 0; i < prizes.length; i++) {
    const row = Math.floor(i / 23),
      col = i % 23;
    const type =
      prizes[i] === 'tv'
        ? pickPrize(() => {
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            return seed / 4294967296;
          })
        : prizes[i];
    spawnPickup(type, 110 + (col + (row % 2) * 0.5) * (740 / 22.5), 112 + row * (338 / 9), 9999);
  }
  announce(
    'PRIZE RUSH / 230 PRIZES',
    'Eighteen seconds. The prizes cover the room. Use a door when time ends.',
    'bonus',
    2.8,
    'SECRET: ALL 230 PRIZES / FINISH WITH 3s LEFT',
  );
  audio.crowd();
}
/**
 * @param {string} [id]
 * @returns {RoomBlueprint | null}
 */
export function roomSpawnPlan(id = world.circuit?.current) {
  return roomEditor.test && id === 'money' && devSessionAllowed() ? roomEditor.test.plan : ROOM_BLUEPRINTS[id] || null;
}
/** @param {string} id */
export function roomSpawnProfile(id) {
  const p = roomSpawnPlan(id);
  return p
    ? { seconds: p.duration, target: p.target, cap: p.cap, burst: p.burst, interval: p.interval }
    : ENCOUNTERS[id] || ENCOUNTERS.money;
}
/**
 * @param {RoomBlueprint} plan
 * @param {number} index
 * @param {number} n
 */
export function roomMixEnemy(plan, index, n) {
  const slot = index % plan.cycle,
    override = plan.overrides.find((r) => slot >= r.at && (r.every ? (slot - r.at) % r.every === 0 : slot === r.at));
  if (override) return override.type;
  const pool = plan.mix.filter((r) => r.weight > 0 && slot >= r.from),
    total = pool.reduce((sum, r) => sum + r.weight, 0);
  let threshold = 0;
  for (const r of pool) {
    threshold += r.weight;
    if (n * total < threshold) return r.type;
  }
  return pool.at(-1)?.type || 'grunt';
}
/**
 * @param {Encounter & { next: (number | null)[], queue: ScheduledBatch[] }} wave
 * @param {RoomBlueprint} plan
 */
export function roomScheduleStep(wave, plan) {
  let live = hostileCount();
  /** @type {ScheduledBatch[]} */
  const due = [];
  for (let i = 0; i < plan.waves.length; i++) {
    const row = plan.waves[i];
    // WHY (casts): wave.next[i] was just checked for null; the checker cannot narrow an element read by a loop index.
    while (wave.next[i] !== null && /** @type {number} */ (wave.next[i]) <= wave.elapsed + 1e-7) {
      due.push({ row: i, at: /** @type {number} */ (wave.next[i]), left: row.count, spawned: 0 });
      const next = /** @type {number} */ (wave.next[i]) + row.every;
      wave.next[i] = row.every > 0 && next <= row.until + 1e-7 ? next : null;
    }
    if (wave.next[i] !== null && /** @type {number} */ (wave.next[i]) - wave.elapsed <= plan.warning)
      for (const side of row.doors) {
        doors[side].warn = Math.max(doors[side].warn, 0.1);
        doors[side].timer = Math.max(doors[side].timer, 0.4);
      }
  }
  due.sort((a, b) => a.at - b.at || a.row - b.row);
  wave.queue.push(...due);
  while (wave.queue.length && live < plan.cap) {
    const batch = wave.queue[0],
      row = plan.waves[batch.row],
      side = row.doors[batch.spawned % row.doors.length];
    spawnEnemy(row.type, side);
    world.state.spawned++;
    live++;
    batch.spawned++;
    batch.left--;
    if (!batch.left) wave.queue.shift();
  }
  if (wave.elapsed >= wave.duration - 1e-7 && !wave.queue.length) {
    wave.closed = true;
    world.state.caption = 'No more arrivals. Clear the remaining enemies.';
    world.state.captionT = 4;
  }
}
/**
 * @param {string} [id]
 * @returns {RoomDef}
 */
export function roomDef(id = world.circuit?.current) {
  const original = ROOMS[id] || SECRETS[id] || ROOMS.money,
    plan = roomSpawnPlan(id);
  /** @type {RoomDef} */
  const base = plan
    ? {
        ...original,
        name: plan.name,
        short: plan.name.replace(/^THE /, '').slice(0, 24),
        theme: plan.arena,
        color: plan.color,
        gun: plan.weapon === 'none' ? null : plan.weapon,
        hazard: plan.hazard === 'none' ? null : plan.hazard,
        pattern: plan.doors,
        count: plan.cycle,
      }
    : original;
  if (roomEditor.test && id === 'money') {
    base.secret = null;
    base.clue = '';
    base.challenge = 'Clear the room.';
  }
  if (!dev.active) return base;
  /** @type {Record<string, number[]>} */
  const patterns = { all: [0, 1, 2, 3], ns: [0, 2], ew: [1, 3], north: [0], east: [1], south: [2], west: [3] };
  return {
    ...base,
    gun: dv('room.' + id + '.gun', base.gun),
    pattern: patterns[dv('room.' + id + '.doors', 'original')] || base.pattern,
  };
}
/**
 * @param {string} [id]
 * @returns {RoomRecord}
 */
export function roomRecord(id = world.circuit.current) {
  return (
    world.circuit.records[id] ||
    (world.circuit.records[id] = {
      visited: false,
      cleared: false,
      gift: false,
      secretUnlocked: false,
      secretVisited: false,
      kills: 0,
      vehicles: 0,
      air: 0,
      fire: 0,
      chain: 0,
      wipes: 0,
      deaths: 0,
      damageHits: 0,
      continues: 0,
      score: 0,
      prizes: 0,
      time: 0,
    })
  );
}
export function initCircuit(demo = false) {
  world.circuit = {
    mode: CIRCUIT_MODE,
    current: 'money',
    records: {},
    path: demo ? [] : ['money'],
    edges: [],
    entry: 2,
    travel: null,
    doorLock: 0.8,
    hazardT: 4,
    roomsCleared: 0,
  };

  world.abandonedRides = [];
  roomRecord('money').visited = !demo;
  pres.mapSelection = 'money';
  if (!demo) {
    makeFloor('pit');
    paintRoomFloor();
  }
}
/**
 * @param {string} id
 * @param {number} index
 * @returns {string}
 */
export function chooseRoomEnemy(id, index) {
  const forced = dv('spawn.override') === 'room' ? dv('room.' + id + '.mix', 'room') : dv('spawn.override');
  if (
    forced !== 'room' &&
    ENEMY_SPECS[forced] &&
    (!X_SPECS[forced] || X_ENEMY_THEME[forced] === id) &&
    (!GEO_SPECS[forced] || id === 'geometry') &&
    (!T_SPECS[forced] || id === 'tilt') &&
    (!R_SPECS[forced] || id === 'robotron') &&
    (!H_SPECS[forced] || id === 'halo')
  )
    return forced;
  const n = simRandom(),
    plan = roomSpawnPlan(id);
  if (plan) return roomMixEnemy(plan, index, n);
  return id === 'geometry' ? chooseGeoEnemy(index) : 'grunt';
}
/** @param {string} id */
export function enterCircuitRoom(id, entrySide = 2) {
  if (id === 'finish') {
    endRun(true);
    return;
  }
  world.state.roomBriefing = null;
  if (world.state.entrance) world.state.entrance.active = false;
  const from = world.circuit.current,
    cfg = roomDef(id),
    record = roomRecord(id),
    returning = record.cleared;
  activeRoom()?.leave?.(id);
  if (!X_IDS.includes(id)) world.state.experiment = null;
  world.circuit.current = id;
  themePerkTransition(from, id);
  for (const q of coop.running ? coop.players : [world.p]) {
    q.hPickupSpot = null;
  }
  for (const r of roomPlugins()) r.circuitEnter?.(cfg);
  world.state.encounter = null;
  world.circuit.entry = entrySide;
  world.circuit.hazardT = 4;
  world.circuit.path.push(id);
  world.circuit.edges.push([from, id]);
  if (SECRETS[id]) {
    roomRecord(cfg.parent).secretVisited = true;
    recordTeamSet('secrets', id);
  }
  record.visited = true;
  world.state.phaseT = 0;
  world.state.round = (cfg.tier || ROOMS[/** @type {string} */ (cfg.parent)]?.tier || 1) - 1;
  clearArena();
  clearInputs();
  makeFloor(cfg.theme);
  paintRoomFloor();
  placeAtEntry(entrySide);
  if (returning) activeRoom()?.reenter?.();
  doors.forEach((d) => {
    d.timer = 0;
    d.warn = 0;
    d.open = 0;
  });
  if (returning) {
    world.state.giftChosen = record.gift;
    setPhase(id === 'house' ? 'victoryExit' : id === 'vault' ? 'bonusEnd' : SECRETS[id] ? 'secretExit' : 'exit');
    announce('BACK TO ' + cfg.short, 'Use the north door to continue.', '', 2, 'NORTH TO CONTINUE / Q FOR MAP');
  } else if (activeRoom()?.start) activeRoom()?.start?.();
  else if (cfg.kind === 'bonus') startVault();
  else if (cfg.kind === 'boss') startBoss();
  else if (cfg.kind === 'secretBonus' || cfg.kind === 'lounge') startSecretPrizes();
  else startWave(world.state.round);
  if (!returning) arcadeShowRules(id);
  if (dev.active && dev.tour?.active) devTourEntered(id);
  updateHUD(true);
}
export function finishRoom(pl = world.p) {
  const rec = roomRecord();
  if (rec.cleared) return;
  rec.cleared = true;
  world.circuit.roomsCleared++;
  recordTeamSet('rooms', world.circuit.current, pl);
  checkSecret(pl);
}
export function finishPrizeRoom() {
  if (world.state.phase !== 'bonus' && world.state.phase !== 'secretBonus') return;
  const isMain = world.circuit.current === 'vault',
    perfect = world.pickups.length === 0;
  if (isMain) {
    roomRecord().vaultPerfect = perfect;
    roomRecord().vaultSecondsLeft = world.state.bonusT;
  }
  audio.stopVoice();
  world.state.bonusPerfect = perfect;
  setPhase(isMain ? 'bonusEnd' : 'secretExit');
  world.state.phaseT = 0;
  world.circuit.doorLock = 0.6;
  if (perfect) {
    addScore(10000);
    world.state.bonusValue += 10000;
  }
  world.pickups = [];
  finishRoom();
  announce(
    perfect ? 'CLEAN SWEEP!' : 'TIME IS MONEY',
    money(world.state.bonusValue) + ' collected. Leave through a door.',
    'prize',
    2.6,
    'THE TIMER DOES NOT MOVE YOU / USE A DOOR',
  );
}
export function startSecretPrizes() {
  const cfg = roomDef();
  setPhase(cfg.kind === 'lounge' ? 'secretExit' : 'secretBonus');
  world.state.phaseT = 0;
  world.state.bonusT = dv(
    'room.' + world.circuit.current + '.bonus',
    /** @type {Record<string, number | boolean | string>} */ (TUNING)['room.' + world.circuit.current + '.bonus'] ??
      TUNING['room.goldroom.bonus'],
  );
  world.state.bonusValue = 0;
  world.state.lastCount = 4;
  world.state.tenSecondCalled = false;
  const count = cfg.kind === 'lounge' ? 18 : 40;
  for (let i = 0; i < count; i++) {
    const cols = cfg.kind === 'lounge' ? 6 : 10;
    spawnPickup(
      cfg.kind === 'lounge' ? 'gift' : 'gold',
      170 + (i % cols) * (620 / (cols - 1)),
      153 + Math.floor(i / cols) * 77,
      9999,
    );
  }
  if (world.circuit.current === 'sanctuary' || world.circuit.current === 'reclaimer') {
    spawnPickup('heart', 380, 410, 9999);
    spawnPickup('invulnerability', 480, 410, 9999);
    spawnPickup('shield', 580, 410, 9999);
  }
  if (cfg.kind === 'lounge') finishRoom();
  announce(
    cfg.name,
    cfg.challenge,
    'prize',
    2.8,
    cfg.kind === 'lounge' ? 'YOUR PRIZES / LEAVE WHEN READY' : '12 SECONDS / HIDDEN GOLD RESERVE',
  );
}
/** @param {number} dt */
export function updateCircuit(dt) {
  if (!world.circuit || world.state.mode !== 'play') return;
  const cfg = roomDef(),
    rec = roomRecord();
  if (!rec.cleared && ['combat', 'boss'].includes(world.state.phase) && (activeRoom()?.roomClockRuns?.() ?? true))
    rec.time += dt;
  if (world.state.phase === 'combat' && cfg.hazard && dv('spawn.hazards')) {
    world.circuit.hazardT -= dt;
    if (world.circuit.hazardT <= 0) {
      const heat = cfg.hazard === 'heat';
      for (let i = 0; i < (heat ? 3 : 2); i++)
        world.hazards.push({
          x: heat ? [240, 480, 720][i] : clamp(world.p.x + rnd(-95, 95), 150, 810),
          y: heat ? (Math.floor(rec.time / 5) % 2 ? 185 : 375) : clamp(world.p.y + rnd(-65, 65), 135, 421),
          r: heat ? 48 : 35,
          t: 1.65,
          max: 1.65,
          dead: false,
        });
      audio.play('warning');
      world.circuit.hazardT = dv(
        'room.' + world.circuit.current + '.hazard',
        roomSpawnPlan()?.hazardInterval ?? (heat ? 5.2 : 6.8),
      );
    }
  }
  activeRoom()?.step?.(dt);
  checkSecret();
  checkDoors(dt);
  updateExitIdle(dt);
}
// Walking through a door: the next room starts after the walk-out.
export function travelStep() {
  if (world.state.phaseT > 1.25 && world.circuit.travel) {
    const next = world.circuit.travel;
    world.circuit.travel = null;
    enterCircuitRoom(next.to, next.entry);
  }
}
// The Vault's and the secret rooms' timed prize grab.
/** @param {number} dt */
export function prizeGrabStep(dt) {
  if (world.state.phaseT > 1.8) {
    const previousBonusT = world.state.bonusT;
    world.state.bonusT = Math.max(0, world.state.bonusT - dt);
    if (!world.state.tenSecondCalled && previousBonusT > 10 && world.state.bonusT <= 10) {
      world.state.tenSecondCalled = true;
      audio.say('tenSeconds', true);
    }
    if (world.state.bonusT < 6 && Math.floor(world.state.bonusT) !== world.state.lastCount) {
      world.state.lastCount = Math.floor(world.state.bonusT);
      audio.play('count');
    }
  }
  if (world.pickups.length === 0 || world.state.bonusT <= 0) finishPrizeRoom();
}
// Playtest circuit: themes stay in practice; secrets are earned side trips.
export const CIRCUIT_MODE = 'circuit';
export const CIRCUIT_ROUTE = Object.freeze([
  'money',
  'motor',
  'dead',
  'rotor',
  'cross',
  'furnace',
  'last',
  'vault',
  'house',
]);
/**
 * The main-route room a room belongs to: itself, or a secret room's parent (null for anything else).
 * @param {string} id
 * @returns {string | null}
 */
export function circuitMain(id) {
  return CIRCUIT_ROUTE.includes(id) ? id : CIRCUIT_ROUTE.includes(SECRETS[id]?.parent) ? SECRETS[id].parent : null;
}
export function circuitNext(id = world.circuit?.current) {
  const i = CIRCUIT_ROUTE.indexOf(id);
  return SECRETS[id]?.parent || (i < 0 ? null : CIRCUIT_ROUTE[i + 1] || 'finish');
}
export function startRoute() {
  if (coop.role !== 'solo' || coop.running) return;
  startGame();
}
