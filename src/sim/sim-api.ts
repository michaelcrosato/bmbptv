// The simulation contract. Other folders use the simulation only through this file. Functions are listed with their
// signatures, so a caller never needs to open the bodies. Plug-in rooms use the "room kit" section.
import * as broadcast from './broadcast/broadcast.ts';
import * as bullets from './bullets/bullets.ts';
import * as circuit from './circuit/circuit.ts';
import * as combat from './combat/combat.ts';
import * as commands from './commands.ts';
import * as enemies from './enemies/enemies.ts';
import * as grid from './enemies/grid.ts';
import * as fx from './world/fx.ts';
import * as perks from './perks/perks.ts';
import * as phases from './phases/phases.ts';
import * as pickups from './pickups/pickups.ts';
import * as players from './players/players.ts';
import * as rewards from './rewards/rewards.ts';
import * as rooms from './rooms/room-registry.ts';
import * as run from './run/run.ts';
import * as runConfig from './run/run-config.ts';
import * as ctx from './world/sim-context.ts';
import * as stepOrder from './step/step-order.ts';
import * as team from './team/team.ts';
import * as weapons from './weapons/weapons.ts';
import * as world from './world/world-new.ts';
import type {InputFrame, RngState, Vec} from '../core/core-api.ts';
import type {TuningKey, TuningTable, TuningValue} from '../tuning/tuning-api.ts';
import type {Command} from './commands.ts';
import type {SimEvent} from './events.ts';
import type {AnyRoomSim, RoomRegistry} from './rooms/room-contract.ts';
import type {BulletSpec, DamageOpts, Placement, Sim, StepContext} from './sim-types.ts';
import type {RunConfig, RunPlayer} from './run/run-config.ts';
import type {
  Bullet, Enemy, Phase, Pickup, Player, RoomId, RoomRecord, Side, SpecialWeaponId, WeaponId, World,
} from './world/world-types.ts';

export type * from './world/world-types.ts';
export type * from './events.ts';
export type * from './rooms/room-contract.ts';
export type {Command} from './commands.ts';
export type {RunConfig, RunKind, RunPlayer} from './run/run-config.ts';
export type * from './sim-types.ts';

// --- Running the game (app, net, testing) ---
export const step: (w: World, frames: readonly InputFrame[], commands: readonly Command[],
  c: StepContext) => SimEvent[] = stepOrder.step;
export const newRunWorld: (config: RunConfig, seed: number) => World = run.newRunWorld;
export const routeConfig: (players: RunPlayer[], online?: boolean) => RunConfig = runConfig.routeConfig;
export const practiceConfig: (room: RoomId, name: string, lives?: number, weapon?: WeaponId,
  loadout?: string) => RunConfig = runConfig.practiceConfig;
export const demoConfig: () => RunConfig = runConfig.demoConfig;
export const makeRoomRegistry: (all: readonly AnyRoomSim[]) => RoomRegistry = rooms.makeRoomRegistry;
export const makeSim: (w: World, tuning: TuningTable, reg: RoomRegistry, events?: SimEvent[]) => Sim = ctx.makeSim;
export const checkCommand: (value: unknown) => Command | null = commands.checkCommand;
export const STEP: number = ctx.STEP;
export const ARENA = world.ARENA;
export const BOUNDS = world.BOUNDS;
export const DOOR_SPOTS = world.DOOR_SPOTS;

// --- Reading the World (render, ui, records) ---
export const isAlive: (p: Player) => boolean = players.isAlive;
export const roomEntry = circuit.roomEntry;
export const roomRecord: (s: Sim, id?: RoomId) => RoomRecord = circuit.roomRecord;
export const circuitNext: (s: Sim, id: RoomId) => RoomId | null = circuit.circuitNext;
export const weaponLabel: (s: Sim, p: Player) => string = weapons.weaponLabel;
export const weaponName: (id: WeaponId) => string = weapons.weaponName;
export const weaponColor: (id: WeaponId) => string = weapons.weaponColor;
export const bonusValue = rewards.bonusValue;
export const BOOSTS = rewards.BOOSTS;
export const STARTING_PERKS = perks.STARTING_PERKS;
export const perksEnabled: (s: Sim) => boolean = perks.perksEnabled;
export const hostileCount: (s: Sim) => number = enemies.hostileCount;

// --- Room kit: what plug-in rooms call ---
export const tune: <T extends TuningValue>(s: Sim, key: TuningKey<T>) => T = ctx.tune;
export const emit: (s: Sim, event: SimEvent) => void = ctx.emit;
export const stream: (s: Sim, name: string) => RngState = ctx.stream;
export const rand: (s: Sim, name: string) => number = ctx.rand;
export const randRange: (s: Sim, name: string, lo: number, hi: number) => number = ctx.randRange;
export const randInt: (s: Sim, name: string, lo: number, hi: number) => number = ctx.randInt;
export const randPick: <T>(s: Sim, name: string, items: readonly T[]) => T = ctx.randPick;
export const nextId: (s: Sim) => number = ctx.nextId;
export const COLORS = fx.COLORS;
export const sound: (s: Sim, id: string, pid?: number) => void = fx.sound;
export const spark: (s: Sim, x: number, y: number, color: string, count?: number, speed?: number) => void = fx.spark;
export const floatText: (s: Sim, text: string, x: number, y: number, color?: string, size?: number) => void =
  fx.floatText;
export const decal: (s: Sim, x: number, y: number, kind?: number) => void = fx.decal;
export const shake: (s: Sim, amount: number) => void = fx.shake;
export const flash: (s: Sim, amount: number) => void = fx.flash;
export const explodeFx: (s: Sim, x: number, y: number, r?: number, color?: string, quiet?: boolean) => void =
  fx.explodeFx;
export const caption: (s: Sim, text: string, duration?: number) => void = fx.caption;
export const a11y: (s: Sim, text: string, pid?: number) => void = fx.a11y;
export const notice: (s: Sim, text: string, pid?: number) => void = fx.notice;
export const announce: (s: Sim, title: string, text: string, voice?: string, duration?: number, sub?: string) => void =
  broadcast.announce;
export const hostLine: (s: Sim, key: string, force?: boolean) => boolean = broadcast.hostLine;
export const say: (s: Sim, cue: string, force?: boolean) => boolean = broadcast.say;
export const livingPlayers: (s: Sim) => Player[] = players.livingPlayers;
export const nearestLiving: (s: Sim, x: number, y: number) => Player | undefined = players.nearestLiving;
export const hitPlayer: (s: Sim, p: Player, amount?: number) => void = players.hitPlayer;
export const grantInvulnerability: (s: Sim, p: Player, seconds?: number) => void = players.grantInvulnerability;
export const placePlayersAtEntry: (s: Sim, side: Side) => void = players.placePlayersAtEntry;
export const clampToRoom: (p: Player) => void = players.clampToRoom;
export const resetWeaponInventory: (s: Sim, p: Player, type?: WeaponId) => void = weapons.resetWeaponInventory;
export const pickupSpecialWeapon: (s: Sim, p: Player, type: SpecialWeaponId) => string = weapons.pickupSpecialWeapon;
export const firePlayer: (s: Sim, p: Player, angle: number) => void = weapons.firePlayer;
export const spawnEnemy: (s: Sim, type: string, door?: number, placement?: Placement | null) => Enemy | null =
  enemies.spawnEnemy;
export const nearbyEnemies: (s: Sim, x: number, y: number) => Enemy[] = grid.nearbyEnemies;
export const rebuildGrid: (s: Sim) => void = grid.rebuildGrid;
export const damageEnemy: (s: Sim, e: Enemy, dmg: number, opts?: DamageOpts) => void = combat.damageEnemy;
export const damageBoss: (s: Sim, dmg: number, owner: number) => void = combat.damageBoss;
export const creditEnemy: (s: Sim, e: Enemy) => void = combat.creditEnemy;
export const addScore: (s: Sim, n: number, pid?: number) => void = combat.addScore;
export const splash: (s: Sim, x: number, y: number, r: number, dmg: number, owner: number) => void = combat.splash;
export const addBullet: (s: Sim, spec: BulletSpec) => Bullet | null = bullets.addBullet;
export const emitShot: (s: Sim, x: number, y: number, vx: number, vy: number, type?: string, source?: string) => void =
  bullets.emitShot;
export const spawnPickup: (s: Sim, type: string, x: number, y: number, ttl?: number, owner?: number) => Pickup | null =
  pickups.spawnPickup;
export const collect: (s: Sim, p: Player, item: Pickup) => void = pickups.collect;
export const setPhase: (s: Sim, phase: Phase) => void = phases.setPhase;
export const clearWave: (s: Sim) => void = phases.clearWave;
export const finishRoom: (s: Sim) => void = circuit.finishRoom;
export const endRun: (s: Sim, won: boolean) => void = run.endRun;
export const healthScale: (s: Sim) => number = team.healthScale;
export const roomState: <R>(s: Sim) => R = rooms.roomState;
export const playerRoom: <P>(p: Player) => P = rooms.playerRoom;
export const enemyRoom: <E>(e: Enemy) => E = rooms.enemyRoom;
export type {Vec};
export {SIM_TUNING} from './sim-tuning.ts';
