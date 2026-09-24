// Test helpers for the enemies, bullets, combat, pickups and vehicles slices: a route World in combat with 1-4
// players, enemies placed with their real stats, and stepping the systems. Used only by *.test.ts files.
import {buildTuningTable} from '../../tuning/tuning-api.ts';
import {stepBullets, stepShots} from '../bullets/bullets.ts';
import {stepEnemies, spawnEnemy} from '../enemies/enemies.ts';
import type {SimEvent} from '../events.ts';
import {stepPickups} from '../pickups/pickups.ts';
import type {AnyRoomSim, RoomFlags} from '../rooms/room-contract.ts';
import {makeRoomRegistry} from '../rooms/room-registry.ts';
import {routeConfig, runPlayer} from '../run/run-config.ts';
import {SIM_TUNING} from '../sim-tuning.ts';
import {stepVehicles} from '../vehicles/vehicles.ts';
import {makeSim, type Sim} from '../world/sim-context.ts';
import {createWorld} from '../world/world-new.ts';
import type {Enemy, Phase} from '../world/world-types.ts';
import type {RoomEntry} from '../../content/content-api.ts';
import {stepHazards} from './hazards.ts';

export interface CombatKitOptions {
  players?: number; phase?: Phase; tuning?: Record<string, unknown>; room?: AnyRoomSim; seed?: number;
}

// A route World in the Money Pit, in combat, players unprotected at (480, 420) and spread 60 apart.
export function combatSim(o: CombatKitOptions = {}): Sim {
  const n = o.players ?? 1;
  const players = Array.from({length: n}, (_, i) => runPlayer(`P${i + 1}`));
  const w = createWorld(routeConfig(players), o.seed ?? 11);
  w.phase = o.phase ?? 'combat';
  w.players.forEach((p, i) => { p.invuln = 0; p.x = 480 + i * 60; p.y = 420; });
  if (o.room) w.circuit.current = o.room.id;
  return makeSim(w, buildTuningTable([...SIM_TUNING, ...(o.room?.tuning ?? [])], o.tuning ?? {}),
    makeRoomRegistry(o.room ? [o.room] : []));
}

// An enemy with its real stats standing at (x, y), already faded in (placed enemies have no warm-up).
export function placeEnemy(s: Sim, type: string, x: number, y: number): Enemy {
  const e = spawnEnemy(s, type, 0, {x, y, facing: 0});
  if (!e) throw new Error('enemy list full');
  return e;
}

// Step the combat systems in step order, n times (players do not move).
export function advance(s: Sim, n: number): void {
  for (let i = 0; i < n; i++) {
    s.w.t += s.dt;
    stepEnemies(s); stepBullets(s); stepShots(s); stepPickups(s); stepHazards(s); stepVehicles(s);
  }
}

export function kitEvents<K extends SimEvent['k']>(s: Sim, k: K): Extract<SimEvent, {k: K}>[] {
  return s.events.filter((e): e is Extract<SimEvent, {k: K}> => e.k === k);
}

// A stand-in plug-in room with the given hooks.
export function kitRoom(id: string, hooks: Partial<AnyRoomSim> = {}, flags: Partial<RoomFlags> = {}): AnyRoomSim {
  return {id, entry: {id, name: id, short: id} as RoomEntry, secretRoom: null,
    flags: {perksOff: false, ownsCombat: true, fullScreen: false, solo: false, ...flags},
    enemyTypes: {}, enemyNames: {}, tuning: [], guide: null, ruleCard: null, practice: [], devActions: [], keys: [],
    initRoom: () => null, ...hooks};
}
