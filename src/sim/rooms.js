import { money } from '../core/math.js';
import { H_MARINE_HEALTH } from '../rooms/halo/data.js';
import { roomById } from '../rooms/registry.js';
import { coop } from '../net/state.js';
import { world } from './state.js';
import { coopLife } from './team.js';
/**
 * One room's record for this run (roomRecord() in 165-rooms-blueprints-b.js): the shared counters, plus the fields the
 * themed rooms and the Vault add (xSummary, gChests, rSaved, tCircuits, hBoss, vaultPerfect...).
 * @typedef {{ visited: boolean, cleared: boolean, gift: boolean, secretUnlocked: boolean, secretVisited: boolean,
 *   kills: number, vehicles: number, air: number, fire: number, chain: number, wipes: number, deaths: number,
 *   damageHits: number, continues: number, score: number, prizes: number, time: number, [field: string]: any }} RoomRecord
 */
/**
 * A secret room's requirement: judged once, when its parent room clears (conditionMet, clueStatus).
 * @typedef {object} SecretRule
 * @property {number} maxHits
 * @property {number} [seconds]
 * @property {string} clue
 * @property {(r: RoomRecord) => boolean} met
 * @property {(r: RoomRecord) => string} progress
 */
/**
 * A room on the circuit or a secret room (ROOMS, SECRETS).
 * @typedef {object} RoomInfo
 * @property {string} name
 * @property {string} short
 * @property {number} [tier]
 * @property {string} theme
 * @property {string} [kind]
 * @property {[number, string][]} [ports]
 * @property {string} [secret]
 * @property {string} [clue]
 * @property {string} challenge
 * @property {string} [spawn]
 * @property {string} [gun]
 * @property {string} color
 * @property {number[]} [pos]
 * @property {number} [count]
 * @property {number[]} [pattern]
 * @property {Record<string, string>} [vehicles]
 * @property {string} [hazard]
 * @property {string} [parent]
 */
/**
 * roomDef()'s view of a room, after the room editor and the dev panel have had their say: a room editor room may have
 * no secret, starting gun or hazard (null).
 * @typedef {Omit<RoomInfo, 'secret' | 'gun' | 'hazard'> & { secret?: string | null, gun?: string | null, hazard?: string | null }} RoomDef
 */
/** A secret room (SECRETS): always reached from its parent room. @typedef {RoomInfo & { parent: string }} SecretRoomInfo */
/** @typedef {{ saved: boolean, dead: boolean, hp: number }} HaloMarineSummary */
// A running experiment room's live numbers for its secret's progress line (null unless that room is running).
/** @param {string} id */
export function liveSecretStats(id) {
  return roomById(id)?.secretLive?.(id) ?? null;
}
/** @type {Record<string, SecretRule>} */
export const X_SECRET_RULES = {
  powder: {
    maxHits: 0,
    seconds: 180,
    clue: 'Clear in 180s, chain 8 bombs in one blast, and open all 3 magazines. No hits, lives lost or wipes.',
    met: (r) => r.xSummary?.bossDead && r.xSummary.chain >= 8 && r.xSummary.caches === 3,
    progress: (r) => {
      const live = liveSecretStats('powder');
      return 'CHAIN ' + (live ? live.chain : r.xSummary?.chain || 0) + '/8';
    },
  },
  haunted: {
    maxHits: 0,
    seconds: 210,
    clue: 'Clear in 210s, use all 3 traps, and swing one tethered spirit through 4 enemies. No hits, lives lost or wipes.',
    met: (r) =>
      r.xSummary?.bossDead && r.xSummary.captures >= 10 && r.xSummary.trapMask === 7 && r.xSummary.swingBest >= 4,
    progress: (r) => {
      const live = liveSecretStats('haunted');
      return 'SWING ' + (live ? live.swingBest : r.xSummary?.swingBest || 0) + '/4';
    },
  },
  paint: {
    maxHits: 0,
    seconds: 180,
    clue: 'Clear in 180s with 90% of the floor painted and all 5 murals revealed. No hits, lives lost or wipes.',
    met: (r) => r.xSummary?.bossDead && r.xSummary.paintBest >= 0.9 && r.xSummary.murals === 5,
    progress: (r) => {
      const live = liveSecretStats('paint');
      return 'PAINT ' + Math.round((live ? live.paintBest : r.xSummary?.paintBest || 0) * 100) + '/90%';
    },
  },
  drift: {
    maxHits: 0,
    seconds: 180,
    clue: 'Clear in 180s, deliver 20 salvage, defeat 4 enemies with wreckage, and brake at most 3 times. No hits, lives lost or wipes.',
    met: (r) =>
      r.xSummary?.bossDead && r.xSummary.delivered >= 20 && r.xSummary.rockKills >= 4 && r.xSummary.brakes <= 3,
    progress: (r) => {
      const live = liveSecretStats('drift');
      return 'SALVAGE ' + (live ? live.delivered : r.xSummary?.delivered || 0) + '/20';
    },
  },
  train: {
    maxHits: 0,
    seconds: 150,
    clue: 'Clear in 150s, recover all 3 mail bags and 6 bonds, and land 6 vaults on moving mail cars. No hits, lives lost or wipes.',
    met: (r) => r.xSummary?.bossDead && r.xSummary.bags === 3 && r.xSummary.bonds === 6 && r.xSummary.vaults >= 6,
    progress: (r) => {
      const live = liveSecretStats('train');
      return 'BONDS ' + (live ? live.bonds : r.xSummary?.bonds || 0) + '/6';
    },
  },
}; // EXPERIMENTAL THEME ROOMS END
/** @type {Record<string, SecretRule>} */
export const SECRET_RULES = {
  ...X_SECRET_RULES,
  money: {
    maxHits: 0,
    seconds: 60,
    clue: 'Clear in 60s: 160 kills, an 80-kill chain, no hits or wipes.',
    met: (r) => r.kills >= 160 && r.chain >= 80,
    progress: (r) => r.kills + '/160 KILLS / ' + r.chain + '/80 CHAIN',
  },
  motor: {
    maxHits: 0,
    seconds: 75,
    clue: 'Clear in 75s: destroy or board 16 vehicles, an 80-kill chain, no hits or wipes.',
    met: (r) => r.vehicles >= 16 && r.chain >= 80,
    progress: (r) => r.vehicles + '/16 VEHICLES / ' + r.chain + '/80 CHAIN',
  },
  dead: {
    maxHits: 0,
    seconds: 75,
    clue: 'Clear in 75s: 200 fire kills, a 120-kill chain, no hits or wipes.',
    met: (r) => r.fire >= 200 && r.chain >= 120,
    progress: (r) => r.fire + '/200 FIRE KILLS / ' + r.chain + '/120 CHAIN',
  },
  rotor: {
    maxHits: 0,
    seconds: 90,
    clue: 'Clear in 90s: destroy or board 18 helicopters, a 100-kill chain, no hits or wipes.',
    met: (r) => r.air >= 18 && r.chain >= 100,
    progress: (r) => r.air + '/18 HELICOPTERS / ' + r.chain + '/100 CHAIN',
  },
  cross: {
    maxHits: 0,
    seconds: 90,
    clue: 'Clear in 90s: 240 kills, a 120-kill chain, no hits or wipes.',
    met: (r) => r.kills >= 240 && r.chain >= 120,
    progress: (r) => r.kills + '/240 KILLS / ' + r.chain + '/120 CHAIN',
  },
  furnace: {
    maxHits: 0,
    seconds: 95,
    clue: 'Clear in 95s: 220 fire kills, a 120-kill chain, no hits or wipes.',
    met: (r) => r.fire >= 220 && r.chain >= 120,
    progress: (r) => r.fire + '/220 FIRE KILLS / ' + r.chain + '/120 CHAIN',
  },
  last: {
    maxHits: 0,
    seconds: 105,
    clue: 'Clear in 105s: earn $150,000, destroy or board 24 vehicles, a 120-kill chain, no hits or wipes.',
    met: (r) => r.score >= 150000 && r.vehicles >= 24 && r.chain >= 120,
    progress: (r) => money(r.score) + '/ $150,000 / ' + r.vehicles + '/24 VEHICLES / ' + r.chain + '/120 CHAIN',
  },
  gauntlet: {
    maxHits: 0,
    seconds: 150,
    clue: 'Defeat the King in 150s with all 4 chests, no hits, wipes, potions or destroyed food.',
    met: (r) => r.gChests === 4 && r.gSummary?.bossDead && r.gSummary.foodLost === 0 && r.gSummary.potionsUsed === 0,
    progress: (r) => (r.gChests || 0) + '/4 CHESTS / PROTECT FOOD / NO POTIONS',
  },
  robotron: {
    maxHits: 0,
    clue: 'Rescue all 37 humans across five waves: none lost, missed or converted; no hits, wipes or EMP.',
    met: (r) =>
      r.rSaved === 37 &&
      r.rSummary?.history.length === 5 &&
      r.rSummary.total === 37 &&
      r.rSummary.lost === 0 &&
      r.rSummary.missed === 0 &&
      r.rSummary.converted === 0 &&
      r.rSummary.empUsed === 0,
    progress: (r) => (r.rSaved || 0) + '/37 HUMANS / PERFECT RESCUE / NO EMP',
  },
  tilt: {
    maxHits: 3,
    clue: 'Finish with 3 complete bumper circuits on one ball, no drains or overheats, at most 3 hits, no lives lost or wipes.',
    met: (r) =>
      (r.tCircuits || 0) >= 3 && r.tSummary?.drains === 0 && r.tSummary.overheats === 0 && r.tSummary.engineDown,
    progress: (r) => (r.tCircuits || 0) + '/3 CIRCUITS ON ONE BALL / NO DRAINS OR OVERHEATS',
  },
  halo: {
    maxHits: 3,
    seconds: 180,
    clue: 'Extract in 180s with all 3 Marines rallied and each at 80/100 health or better; at most 3 player hits, no lives lost or wipes.',
    met: (r) =>
      r.hBoss &&
      r.hSummary?.marines.length === 3 &&
      r.hSummary.marines.every(
        (/** @type {HaloMarineSummary} */ m) => m.saved && !m.dead && m.hp >= H_MARINE_HEALTH * 0.8,
      ),
    progress: (r) => (r.hMarines || 0) + '/3 RALLIED / KEEP EACH AT 80/100 HP',
  },
  vault: {
    maxHits: 0,
    clue: 'Collect all 230 prizes with at least 3 seconds left on the Vault timer.',
    met: (r) => r.prizes === 230 && r.vaultPerfect && r.vaultSecondsLeft >= 3,
    progress: (r) => r.prizes + '/230 PRIZES / FINISH WITH 3s LEFT',
  },
  house: {
    maxHits: 0,
    seconds: 90,
    clue: 'Defeat all three phases in 90s, no hits or wipes, with every player on at least 3 lives before the jackpot.',
    met: (r) => r.livesAtDefeat >= 3,
    progress: (r) =>
      (r.livesAtDefeat ??
        (coop.running ? Math.min(...coop.players.filter((q) => q.connected).map(coopLife)) : world.p.lives)) +
      ' MIN. LIVES / NEED 3 AT DEFEAT',
  },
};
/** @type {Record<string, RoomInfo>} */
export const ROOMS = {
  powder: {
    name: 'POWDER KEG',
    short: 'POWDER KEG',
    tier: 2,
    theme: 'powder',
    kind: 'experiment',
    ports: [
      [0, 'haunted'],
      [1, 'train'],
      [2, 'cross'],
    ],
    secret: 'fusebox',
    clue: SECRET_RULES.powder.clue,
    challenge:
      'Blast open three powder magazines. Chain bombs through the brickwork. Defeat the Foreman with explosions.',
    spawn: 'Fuse runners, powder moles and the Foreman',
    gun: 'rapid',
    color: '#ecad75',
    pos: [570, 135],
  },
  haunted: {
    name: 'HAUNTED HOTEL',
    short: 'HAUNTED HOTEL',
    tier: 3,
    theme: 'haunted',
    kind: 'experiment',
    ports: [
      [0, 'paint'],
      [1, 'gauntlet'],
    ],
    secret: 'lostfound',
    clue: SECRET_RULES.haunted.clue,
    challenge:
      'Weaken spirits, tether them, and drag them onto a glowing trap. Capture nine, then capture the Night Porter.',
    spawn: 'Lobby wisps, possessed bellhops and the Night Porter',
    gun: 'spread',
    color: '#b1d9bd',
    pos: [570, 315],
  },
  paint: {
    name: 'PAINT THE TOWN',
    short: 'PAINT THE TOWN',
    tier: 3,
    theme: 'paint',
    kind: 'experiment',
    ports: [
      [0, 'drift'],
      [1, 'tilt'],
    ],
    secret: 'backlot',
    clue: SECRET_RULES.paint.clue,
    challenge:
      'Paint your routes. Stand on painted presses to claim all three. Paint beneath the Colour Director to expose its armor.',
    spawn: 'Splattershot crew, Splat Rollers and the Colour Director',
    gun: 'spread',
    color: '#f184b1',
    pos: [570, 405],
  },
  drift: {
    name: 'STAR DRIFT',
    short: 'STAR DRIFT',
    tier: 4,
    theme: 'drift',
    kind: 'experiment',
    ports: [
      [0, 'train'],
      [1, 'halo'],
    ],
    secret: 'observatory',
    clue: SECRET_RULES.drift.clue,
    challenge:
      'Thrust, coast and brake. Break wreckage for salvage; deliver twelve pieces to the centre. Defeat the Collector.',
    spawn: 'Scrap drones, salvage saucers and the Collector',
    gun: 'laser',
    color: '#91bedc',
    pos: [350, 495],
  },
  train: {
    name: 'HIGH NOON',
    short: 'HIGH NOON',
    tier: 4,
    theme: 'train',
    kind: 'experiment',
    ports: [
      [0, 'last'],
      [1, 'vault'],
    ],
    secret: 'mailcar',
    clue: SECRET_RULES.train.clue,
    challenge:
      'Aim at a roof and vault across. Recover three mail bags from the moving cars, then crack the Golden Engine.',
    spawn: 'Rail bandits, Gatling carriages and the Golden Engine',
    gun: 'spread',
    color: '#deb679',
    pos: [570, 495],
  },

  robotron: {
    name: 'ROBOTRON / LAST HUMAN',
    short: 'ROBOTRON',
    tier: 3,
    theme: 'robotron',
    kind: 'robotron',
    count: 5,
    ports: [
      [0, 'last'],
      [1, 'geometry'],
      [2, 'tilt'],
    ],
    secret: 'sanctuary',
    clue: SECRET_RULES.robotron.clue,
    challenge:
      'Five full-screen robot waves. Touch humans to rescue them. Push indestructible Hulks away. Destroy factories and Brains. Shoot down enemy shots. T uses a rescue-powered EMP. Clear killable robots, then use the safe rescue window.',
    spawn: 'Grunts, Hulks, Spheroids, Enforcers, Brains, Progs, Quarks, Tanks, and electrodes',
    gun: 'rapid',
    color: '#ffac88',
    pos: [135, 425],
    pattern: [0, 1, 2, 3],
  },
  tilt: {
    name: 'TILT / THE MILLION-DOLLAR MACHINE',
    short: 'TILT',
    tier: 3,
    theme: 'tilt',
    kind: 'tilt',
    count: 9,
    ports: [[0, 'last']],
    secret: 'coinreturn',
    clue: SECRET_RULES.tilt.clue,
    challenge:
      'Use steel balls to break three target banks. T catches a nearby ball; T again launches it. All nine targets start multiball. Defeat the Tilt Engine with steel balls when its core is green. Rapid launches overheat the magnet.',
    spawn: 'Coil mites, bank-shot sentries, ball thieves, and the Tilt Engine',
    color: '#edc48b',
    gun: 'rapid',
    pos: [350, 334],
    pattern: [1, 3],
  },
  money: {
    name: 'THE MONEY PIT',
    short: 'MONEY PIT',
    tier: 1,
    theme: 'pit',
    count: 44,
    ports: [[0, 'motor']],
    secret: 'fanclub',
    clue: SECRET_RULES.money.clue,
    challenge: 'An infantry rush from doors that open in sequence.',
    spawn: 'Grunts and runners · rotating doors',
    gun: 'minigun',
    color: '#69e3d1',
    pos: [350, 45],
    pattern: [0, 1, 2, 3],
  },
  motor: {
    name: 'MOTOR POOL',
    short: 'MOTOR POOL',
    tier: 2,
    theme: 'motor',
    count: 66,
    ports: [[0, 'dead']],
    secret: 'garage',
    clue: SECRET_RULES.motor.clue,
    challenge: 'Jeeps and tanks cover a fast infantry push.',
    spawn: 'Jeeps, tanks, runners · east and west',
    gun: 'rapid',
    color: '#d6b46a',
    pos: [165, 137],
    pattern: [1, 3],
    vehicles: { 9: 'jeep', 20: 'tank', 31: 'jeep', 42: 'tank', 53: 'jeep', 64: 'tank' },
  },
  dead: {
    name: 'DEAD AIR',
    short: 'DEAD AIR',
    tier: 2,
    theme: 'zombie',
    count: 88,
    ports: [[0, 'rotor']],
    secret: 'coldstore',
    clue: SECRET_RULES.dead.clue,
    challenge: 'A zombie crowd. Fast hunters rush between heavy zombies.',
    spawn: 'Zombies, hunters, brutes · all doors',
    gun: 'flame',
    color: '#b8d983',
    pos: [535, 137],
    pattern: [0, 2, 1, 3],
  },
  rotor: {
    name: 'ROTOR DOME',
    short: 'ROTOR DOME',
    tier: 3,
    theme: 'rotor',
    count: 78,
    ports: [[0, 'cross']],
    secret: 'hangar',
    clue: SECRET_RULES.rotor.clue,
    challenge: 'Gunships circle the floor. Air-strike marks force you to move.',
    spawn: 'Hueys, gunners, runners · north and south',
    gun: 'minigun',
    color: '#8dcad7',
    pos: [135, 245],
    pattern: [0, 2],
    vehicles: {
      8: 'helicopter',
      19: 'helicopter',
      30: 'helicopter',
      41: 'helicopter',
      52: 'helicopter',
      63: 'helicopter',
      74: 'helicopter',
    },
    hazard: 'air',
  },
  cross: {
    name: 'CROSSFIRE',
    short: 'CROSSFIRE',
    tier: 3,
    theme: 'cross',
    count: 80,
    ports: [[0, 'furnace']],
    secret: 'offcamera',
    clue: SECRET_RULES.cross.clue,
    challenge: 'Opposite doors launch gun crews. Do not stay between them.',
    spawn: 'Gunners, mines, grunts · paired doors',
    gun: 'laser',
    color: '#c3a0e1',
    pos: [350, 245],
    pattern: [1, 3, 0, 2],
  },
  furnace: {
    name: 'THE FURNACE',
    short: 'FURNACE',
    tier: 3,
    theme: 'furnace',
    count: 84,
    ports: [[0, 'last']],
    secret: 'coldfeed',
    clue: SECRET_RULES.furnace.clue,
    challenge: 'Heavy zombies cross a floor with timed furnace blasts.',
    spawn: 'Brutes, zombies, runners · east and south',
    gun: 'flame',
    color: '#ffa16b',
    pos: [565, 245],
    pattern: [1, 2],
    hazard: 'heat',
  },
  gauntlet: {
    name: 'THE GAUNTLET',
    short: 'GAUNTLET',
    tier: 3,
    theme: 'gauntlet',
    kind: 'gauntlet',
    count: 4,
    ports: [
      [0, 'last'],
      [1, 'geometry'],
    ],
    secret: 'relicvault',
    clue: SECRET_RULES.gauntlet.clue,
    challenge:
      'Destroy four monster generators. Collect two keys and open the gold gate. Defeat the Hollow King. Food restores vitality; shots can destroy food. T uses a magic potion.',
    spawn: 'Ghosts, grunts, demons, lobbers, sorcerers, Death, and the Hollow King',
    gun: 'spread',
    color: '#d3c58c',
    pos: [135, 334],
    pattern: [0, 1, 2, 3],
  },
  geometry: {
    name: 'WARS OF GEOMETRY',
    short: 'WARS OF GEO',
    tier: 3,
    theme: 'geometry',
    count: 100,
    ports: [
      [0, 'last'],
      [1, 'tilt'],
    ],
    challenge:
      'A neon vector arena. Dodge green squares. Pink squares split into three. Hit snake heads. Flank red shields. Shoot a black hole to start its pull; destroy it for a chain blast.',
    spawn: 'Diamonds, wanderers, weavers, splitters, snakes, repulsors, black holes',
    gun: 'spread',
    color: '#72dcff',
    pos: [565, 334],
    pattern: [0, 1, 2, 3],
  },
  last: {
    name: 'LAST STAND',
    short: 'LAST STAND',
    tier: 4,
    theme: 'last',
    count: 96,
    ports: [[0, 'vault']],
    secret: 'sponsors',
    clue: SECRET_RULES.last.clue,
    challenge: 'Vehicles, gun crews, and zombies attack together.',
    spawn: 'Jeeps, Hueys, tanks, and infantry · all doors',
    gun: 'rocket',
    color: '#f2a0ba',
    pos: [350, 425],
    pattern: [0, 1, 2, 3],
    vehicles: {
      7: 'jeep',
      18: 'helicopter',
      29: 'tank',
      40: 'jeep',
      51: 'helicopter',
      62: 'tank',
      73: 'jeep',
      84: 'helicopter',
      95: 'tank',
    },
    hazard: 'air',
  },
  vault: {
    name: 'THE VAULT',
    short: 'THE VAULT',
    tier: 5,
    theme: 'vault',
    kind: 'bonus',
    ports: [[0, 'house']],
    secret: 'goldroom',
    clue: SECRET_RULES.vault.clue,
    challenge: '18 seconds. 230 prizes spread across the room. Sweep the floor, then use a door.',
    spawn: 'No enemies · 230 separate prize positions',
    color: '#f4cf61',
    pos: [350, 514],
  },
  house: {
    name: 'THE HOUSE',
    short: 'THE HOUSE',
    tier: 6,
    theme: 'boss',
    kind: 'boss',
    ports: [[0, 'finish']],
    secret: 'winners',
    clue: SECRET_RULES.house.clue,
    challenge:
      'Three phases: twin cannons; spiral fire and marked strikes; core pulses and rams. Armor breaks at two-thirds and one-third health.',
    spawn: 'The House plus infantry reinforcements',
    gun: 'rocket',
    color: '#f26a8e',
    pos: [350, 603],
  },
  halo: {
    name: 'HALO / RINGFALL',
    short: 'RINGFALL',
    tier: 3,
    theme: 'halo',
    kind: 'halo',
    count: 3,
    ports: [
      [0, 'last'],
      [1, 'robotron'],
    ],
    secret: 'reclaimer',
    clue: SECRET_RULES.halo.clue,
    challenge:
      'Capture three relays in any order. Break shields with plasma. Flank Jackals and Hunters. Defeat the bonded pair and the cloaked Zealot, then hold the extraction pad. R reloads, X swaps weapons, T throws a grenade, G changes grenade type, F strikes, and E takes a field weapon.',
    spawn: 'Grunt squads, shielded Elites, Jackals, snipers, Hunters, camouflaged sword Elites, and the Zealot',
    gun: 'rapid',
    color: '#aaca8b',
    pos: [565, 425],
    pattern: [0, 1, 2, 3],
  },
};
