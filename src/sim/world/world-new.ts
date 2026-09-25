// Creating a World and its parts. Every field starts here, so the shapes in world-types.ts are always complete.
import {CIRCUIT_ROUTE} from '../../content/content-api.ts';
import {NEUTRAL_INPUT} from '../../core/core-api.ts';
import {cardBonuses} from '../contestant/challenge-cards.ts';
import {allowedPerks, buildBonuses, statValue} from '../contestant/contestant-build.ts';
import {PERKS} from '../perks/perks.data.ts';
import type {RunConfig} from '../run/run-config.ts';
import type {
  BaseGunId, BroadcastState, CircuitState, Door, Enemy, Player, PlayerRunStats, RoomRecord, TeamState, World,
} from './world-types.ts';

export const ARENA = {w: 960, h: 560} as const;
export const BOUNDS = {l: 12, r: 948, t: 22, b: 538} as const;
export const EXTRA_LIFE_SCORE = 250000;
export const INVULNERABILITY_SECONDS = 6;
// Door centres and the spots just inside them where enemies appear (N, E, S, W).
export const DOOR_SPOTS = [
  {x: 480, y: 16, sx: 480, sy: 34}, {x: 954, y: 280, sx: 936, sy: 280},
  {x: 480, y: 544, sx: 480, sy: 526}, {x: 6, y: 280, sx: 24, sy: 280},
] as const;

export function newStats(): PlayerRunStats {
  return {kills: 0, shots: 0, hits: 0, deaths: 0, wipes: 0, pickups: 0, prizeValue: 0, cash: 0, distance: 0,
    aliveTime: 0, vehicles: 0, bestChain: 0, prizes: {}};
}

// Dev Mode and editor tests start with Deep Pockets holding a Bingo, ready to clear the room being tested.
const testRun = (config: RunConfig): boolean => config.kind === 'dev' || config.kind === 'editor';

// A contestant at the start of a run: Health, bonuses, re-rolls and guns from their build (the starting
// contestant's without one) plus the team's Challenge Cards and their perks' Health; perks limited to what the build
// can equip. The perks' other stats count while perks work (sim/rewards bonusValue).
export function newPlayer(pid: number, name: string, config: RunConfig): Player {
  const seat = config.players[pid], build = seat?.build ?? null, cards = cardBonuses(config.cards);
  const perks = build ? allowedPerks(build, seat?.perks ?? []) : [...(seat?.perks ?? [])];
  const perkHp = perks.reduce((n, id) => n + (PERKS[id]?.hp ?? 0), 0);
  const hp = Math.max(1, (build ? statValue(build, 'health') : config.health) + cards.hp + perkHp);
  const base: Record<string, number> = {...cards.stats};
  const own: Record<string, number> = build ? buildBonuses(build) : {};
  for (const [k, v] of Object.entries(own)) base[k] = Math.round(((base[k] ?? 0) + v) * 1e4) / 1e4;
  const guns: BaseGunId[] = build ? [...build.guns] : ['blaster'];
  const weapon = config.weapon === 'blaster' ? guns[0] ?? 'blaster' : config.weapon;
  return {
    pid, name, connected: true, hp, maxHp: hp, reviveT: 0,
    x: 480, y: 350, r: 10, speed: 205, aim: -Math.PI / 2, moving: false, walk: 0, input: {...NEUTRAL_INPUT},
    deadT: 0, outSince: -1, invuln: config.kind === 'demo' ? 999 : 3.5, invulnerabilityT: 0,
    invulnerabilityMax: INVULNERABILITY_SECONDS, shield: 0, fireT: 0,
    weapon, weaponT: 0, weaponMax: 7, weaponLevel: 1, weaponSlots: [],
    guns, perks, wipes: testRun(config) && perks.includes('deepPockets') ? 1 : 0, wipeCD: 0,
    rollT: 0, rollCD: 0, rollAim: 0, zapCD: 0, adrenaline: 0, adrenalineT: 0, stillT: 0, hidden: false,
    hideGuard: false, savedInventory: null, vehicle: null, parked: null,
    bonuses: {}, base, rerolls: build ? statValue(build, 'rrrr') : 0, onPad: false, jam: 0,
    coherence: config.cards.includes('coherency') ? 0 : -1, bonusCount: 0, stats: newStats(), room: null,
  };
}

export function newEnemyBase(id: number, type: string, x: number, y: number): Enemy {
  return {
    id, type, x, y, r: 11, speed: 60, hp: 1, maxHp: 1, baseHp: 1, hpScale: 1, value: 100, walk: 0, hit: 0,
    spawn: 0.55, seed: 0, heading: 0, aim: 0, shootT: 1.5, tell: 0, lock: false, mineT: -1, ramT: 0,
    burnT: 0, burnTick: 0, burnDmg: 0, burnOwner: 0, stunT: 0, claimRolled: false, claimable: false, claimT: 0,
    dead: false, credited: false, killedBy: '', creditPid: 0, target: 0, room: null,
  };
}

export function newRoomRecord(): RoomRecord {
  return {visited: false, cleared: false, gift: false, secretUnlocked: false, secretVisited: false,
    secretChecked: false, kills: 0, vehicles: 0, air: 0, fire: 0, chain: 0, wipes: 0, deaths: 0, damageHits: 0,
    continues: 0, score: 0, prizes: 0, time: 0, extra: {}};
}

function newTeam(): TeamState {
  return {score: 0, extraAt: EXTRA_LIFE_SCORE, kills: 0, prizes: 0, shots: 0, hits: 0, chain: 0, chainT: 0, mult: 1,
    continues: 2, usedContinues: 0, deathTotal: 0, deathWait: 0, bonusT: 18, bonusValue: 0, supplyT: 0,
    waveDrop: false, round: 0, giftChosen: false, gifts: [], giftT: 0, lastCount: 4, tenSecondCalled: false,
    bonusPerfect: false, boosts: {}, freeze: 0, flash: 0, shake: 0, win: false, ended: false, hurtAtDefeat: -1,
    healthScale: 0};
}

function newBroadcast(): BroadcastState {
  // Voice times are air steps; "long ago" starts every gap and cooldown open.
  const voice = {queue: [], playing: null, ends: 0, nextAt: 0, lastStart: -100000, lastEnd: -100000, variants: {},
    recent: {}, lastHost: -100000, hostQuiet: 0};
  return {voice, decks: {}, introduced: {},
    caption: 'The cameras are rolling. Make it worth watching.', captionT: 8, banner: null, briefing: null,
    entrance: null, lock: 0, countdown: 4};
}

function newCircuit(config: RunConfig): CircuitState {
  return {current: config.startRoom, entry: config.entry, path: [config.startRoom], route: [...CIRCUIT_ROUTE],
    south: [], records: {}, travel: null,
    doorLock: 0.8, hazardT: 4, roomsCleared: 0, exitIdle: 0, idleNext: 8, idlePrizes: 0, portals: [],
    started: false};
}

const door = (): Door => ({open: 0, timer: 0, warn: 0});

export function createWorld(config: RunConfig, seed: number): World {
  const team = newTeam();
  if (config.cards.includes('toughCrowd')) team.extraAt = EXTRA_LIFE_SCORE * 2;
  return {
    format: 1, seed: seed >>> 0, tick: 0, t: 0, phase: config.kind === 'demo' ? 'demo' : 'intro', phaseT: 0,
    config, rng: {}, nextId: 0, team,
    players: config.players.map((pl, pid) => newPlayer(pid, pl.name, config)),
    enemies: [], bullets: [], shots: [], pickups: [], hazards: [], blasts: [],
    doors: [door(), door(), door(), door()], circuit: newCircuit(config), rides: [], encounter: null, boss: null,
    broadcast: newBroadcast(), room: null,
  };
}
