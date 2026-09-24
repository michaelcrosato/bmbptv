// Test helpers for the player, weapon, perk and team slices: a small World in a fighting phase, enemies placed by
// hand, a stand-in plug-in room, and input frames. Used only by *.test.ts files.
import {NEUTRAL_INPUT, quantizeAim, type InputFrame} from '../../core/core-api.ts';
import type {RoomEntry} from '../../content/content-api.ts';
import {buildTuningTable} from '../../tuning/tuning-api.ts';
import type {CardId} from '../contestant/challenge-cards.data.ts';
import type {AnyRoomSim, RoomFlags} from '../rooms/room-contract.ts';
import {makeRoomRegistry} from '../rooms/room-registry.ts';
import {routeConfig, runPlayer} from '../run/run-config.ts';
import type {SimEvent} from '../events.ts';
import {SIM_TUNING} from '../sim-tuning.ts';
import {makeSim, type Sim} from '../world/sim-context.ts';
import {createWorld, newEnemyBase} from '../world/world-new.ts';
import type {Enemy, PerkId, Phase} from '../world/world-types.ts';
import {stepPlayers} from './players.ts';

export interface KitOptions {
  perks?: (PerkId | null)[]; phase?: Phase; tuning?: Record<string, unknown>; rooms?: AnyRoomSim[]; room?: string;
  cards?: CardId[];
}

// A route World with 1-4 players (one per perk entry), in combat, with no enemies and no spawn protection.
export function testSim(o: KitOptions = {}): Sim {
  const perks = o.perks ?? [null];
  const players = perks.map((perk, i) => runPlayer(`P${i + 1}`, perk ? [perk] : []));
  const w = createWorld(routeConfig(players, false, o.cards ?? []), 7);
  w.phase = o.phase ?? 'combat';
  if (o.room) w.circuit.current = o.room;
  for (const p of w.players) { p.invuln = 0; p.x = 480; p.y = 280; }
  return makeSim(w, buildTuningTable(SIM_TUNING, o.tuning ?? {}), makeRoomRegistry(o.rooms ?? []));
}

// An enemy standing still at (x, y), ready to be hit.
export function testEnemy(s: Sim, x: number, y: number, hp = 10, type = 'grunt'): Enemy {
  const e = newEnemyBase(++s.w.nextId, type, x, y);
  Object.assign(e, {hp, maxHp: hp, baseHp: hp, spawn: 0, r: 11});
  s.w.enemies.push(e);
  s.cache.grid = null;
  return e;
}

// An input frame: movement -1..1, aim in radians.
export function frame(o: {mx?: number; my?: number; aim?: number; fire?: boolean; action?: number; exit?: number;
  auto?: boolean} = {}): InputFrame {
  return {...NEUTRAL_INPUT, mx: Math.round((o.mx ?? 0) * 127), my: Math.round((o.my ?? 0) * 127),
    aim: quantizeAim(o.aim ?? 0), fire: o.fire ?? false, action: o.action ?? 0, exit: o.exit ?? 0,
    auto: o.auto ?? false};
}

// Step only the players n times with the same frames (presses only on the first step).
export function stepN(s: Sim, n: number, frames: InputFrame[]): void {
  for (let i = 0; i < n; i++) {
    s.w.t += s.dt;
    stepPlayers(s, i === 0 ? frames : frames.map(f => ({...f, action: 0, exit: 0, room: 0})));
  }
}

export function eventsOf<K extends SimEvent['k']>(s: Sim, k: K): Extract<SimEvent, {k: K}>[] {
  return s.events.filter((e): e is Extract<SimEvent, {k: K}> => e.k === k);
}

// A stand-in plug-in room with the given flags and hooks.
export function fakeRoom(id: string, flags: Partial<RoomFlags>, hooks: Partial<AnyRoomSim> = {}): AnyRoomSim {
  return {id, entry: {id, name: id, short: id} as RoomEntry, secretRoom: null,
    flags: {perksOff: false, ownsCombat: false, fullScreen: false, solo: false, ...flags},
    enemyTypes: {}, enemyNames: {}, tuning: [], guide: null, ruleCard: null, practice: [], devActions: [], keys: [],
    initRoom: () => null, ...hooks};
}
