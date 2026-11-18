// The plug-in room contract. Each themed room and The House implements RoomSim in rooms/<room>/<room>-room.ts.
// Shared code never asks which room is active: it calls the active room's hooks, all optional. A hook that returns
// true has handled the case and the shared behaviour is skipped.
import type {InputFrame, LineRef, Vec} from '../../core/core-api.ts';
import type {RoomEntry} from '../../content/content-api.ts';
import type {TuningDecl} from '../../tuning/tuning-api.ts';
import type {Sim} from '../sim-types.ts';
import type {Bullet, Enemy, Pickup, Player, RoomId, Shot, Side, VehicleType, WeaponId} from '../world/world-types.ts';

// [hp, speed, radius, score value], as in the legacy ENEMY_SPECS.
export type EnemySpec = readonly [number, number, number, number];

// A room's words are lines (decision 0017): the simulation hands LineRefs, the HUD and screens put them in the
// player's language.
export interface RoomMarker { x: number; y: number; label: LineRef; color: string }
export interface BossBar { name: LineRef; hp: number; max: number; phase: number; phases: number; color: string }

export interface RoomHud {
  objective: LineRef | null;  // the objective line
  action: LineRef | null;     // the room action button's label (null hides it)
  bossHint: LineRef | null;   // shown near a boss
  boss: BossBar | null;
  markers: RoomMarker[];      // off-screen markers (relays, humans, balls...)
  fields: [LineRef, LineRef][]; // extra label/value pairs for the HUD (hit points, ammo, counts)
  prompt: LineRef | null;     // a context prompt; it names keys with {key:action} tags
}

// A key the room reads while it is active, delivered as a bit in the input frame's `extra` presses. label: its touch
// button's name.
export interface RoomKey { code: string; bit: number; label: LineRef; pad?: number }

export interface RoomGuide {
  title: LineRef; subtitle: LineRef; intro: LineRef;
  sections: {heading: LineRef; lines: LineRef[]}[];
  controls: [LineRef, LineRef][];
  practiceLabel: LineRef;
}

export interface PracticeLoadout { id: string; label: LineRef; detail: LineRef; health: number; weapon: WeaponId }

// The shared guns and vehicles a room allows (no arms: all). Other guns become the blaster, the room's own gun, at
// its door; other vehicles wait for the next room that allows them.
export interface RoomArms { guns: readonly WeaponId[]; vehicles: readonly VehicleType[] }

// A rule card's words are lines (decision 0017): the title, up to three steps and an optional tip.
export interface RuleCard { title: LineRef; lines: readonly LineRef[]; tip: LineRef | null }

// A Dev Mode test action (a recorded command). An id equal to a shared action (finishRoom, clearEnemies, refill,
// phase...) replaces it in this room; arg carries the panel's choice (a boss phase, an enemy type), or ''. Its label
// is developer text.
export interface RoomDevAction { id: string; label: string; run(s: Sim, arg?: string): void }

// A room's choice screen (the Gauntlet's class choice), shown to one player while the room holds the step.
// stats: label and a 0..1 bar each. key: the digit that picks the option.
export interface RoomChoiceOption {
  id: string; name: LineRef; detail: LineRef; text: LineRef; color: string; key: string; stats: [LineRef, number][];
}
export interface RoomChoice {
  eyebrow: LineRef; title: LineRef; options: RoomChoiceOption[];
  left: number; total: number;   // seconds left of the countdown
  chosen: string;                // this player's pick ('' before choosing)
  timer: LineRef; status: LineRef; // the countdown line and the status line
}

// An extra pickup the room's lounge secret room places beside its gifts (the Sanctuary's heart, shield...).
export interface SecretSupply { type: string; x: number; y: number }

export interface RoomFlags {
  perksOff: boolean;          // perks are switched off here (themed rooms)
  ownsCombat: boolean;        // the room runs its own objectives; the shared waves and supply drops stay off
  fullScreen: boolean;        // entry points sit 35 units inside the walls (Tilt, Robotron, Ringfall)
  solo: boolean;              // practice and tests only (themed rooms are solo-only today)
}

export interface RoomSim<R = unknown, P = unknown, E = unknown> {
  readonly id: RoomId;
  readonly entry: RoomEntry;
  readonly secretRoom: RoomEntry | null;       // its secret room, when it is a data room
  readonly secretSupplies?: readonly SecretSupply[]; // extra pickups placed when its lounge secret room starts
  readonly flags: RoomFlags;
  readonly arms?: RoomArms;
  readonly enemyTypes: Readonly<Record<string, EnemySpec>>;
  readonly enemyNames: Readonly<Record<string, LineRef>>; // Dev Mode's spawn list
  readonly tuning: readonly TuningDecl[];
  readonly guide: RoomGuide | null;
  readonly ruleCard: RuleCard | null;
  readonly practice: readonly PracticeLoadout[];
  readonly devActions: readonly RoomDevAction[];
  readonly keys: readonly RoomKey[];

  // State: created on entry; the room keeps its own shapes in world.room, player.room and enemy.room.
  initRoom(s: Sim, returning: boolean): R;
  initPlayer?(s: Sim, p: Player): P;
  initEnemy?(s: Sim, e: Enemy): E;

  // Lifecycle.
  enter?(s: Sim, entry: Side, returning: boolean): void;
  step?(s: Sim): void;                                   // the circuit step's room part
  leave?(s: Sim): void;
  phaseStep?(s: Sim): boolean;                           // own a phase (The House: bossIntro, boss, bossDeath, jackpot)
  holdStep?(s: Sim): boolean;                            // hold the whole step (a choice screen); true = held
  choice?(s: Sim, p: Player): RoomChoice | null;        // the choice screen this player sees now, or null
  choose?(s: Sim, p: Player, id: string): void;         // a {c: 'choice'} command from this player
  clockRunning?(s: Sim): boolean;                        // whether the room timer counts now
  chooseEnemy?(s: Sim, index: number): string;           // the next arrival's type, for rooms using shared waves
  entryPoint?(side: Side): Vec;
  giftSpot?(s: Sim, x: number, y: number): Vec;

  // Players.
  playerTick?(s: Sim, p: Player, input: InputFrame): void;       // before movement: the room's abilities
  playerSpeed?(s: Sim, p: Player): number;                       // a multiplier
  playerMotion?(s: Sim, p: Player, input: InputFrame, speed: number): Vec | null; // custom motion (drift, ice)
  movePlayer?(s: Sim, p: Player, dx: number, dy: number): boolean; // custom collision
  afterMove?(s: Sim, p: Player): void;                           // push out of bumpers and cores
  fire?(s: Sim, p: Player, angle: number): boolean;
  action?(s: Sim, p: Player): void;                              // the room action (T)
  hitPlayer?(s: Sim, p: Player, amount: number): boolean;         // absorb a hit (armour, hit points)
  playerDeath?(s: Sim, p: Player): void;                          // HP lost (the room's armour refills...)
  safeSpot?(s: Sim, p: Player, spot: Vec): Vec;
  weaponLabel?(s: Sim, p: Player): LineRef | null;          // the room's own name for the gun in hand

  // Enemies and the boss.
  enemyUpdate?(s: Sim, e: Enemy): boolean;
  moveEnemy?(s: Sim, e: Enemy, dx: number, dy: number): boolean;
  damageEnemy?(s: Sim, e: Enemy, dmg: number, kind: string, owner: number): number | null; // new dmg, null: absorbed
  hitFx?(s: Sim, e: Enemy): boolean;                // a landed hit on e: true = the room drew it (no shared sparks)
  enemyDeath?(s: Sim, e: Enemy, noDrop: boolean, kind: string, owner: number): boolean;
  damageBoss?(s: Sim, dmg: number, owner: number): void;
  canTarget?(s: Sim, p: Player, target: Enemy): boolean;          // auto-aim may choose this target
  shootable?(s: Sim, e: Enemy): boolean;                         // false: player bullets pass through e this step

  // Shots, blasts and items.
  bulletStep?(s: Sim, b: Bullet): boolean;                        // a player bullet's whole step (before it moves)
  shotStep?(s: Sim, shot: Shot): boolean;                         // an enemy shot's whole step (before it moves)
  bulletContact?(s: Sim, b: Bullet): boolean;  // after the shared move, before expiry and hits: walls, bounces, props
  shotContact?(s: Sim, shot: Shot): boolean;   // the same for an enemy shot; true = the room handled the rest
  rayWall?(s: Sim, x: number, y: number, angle: number, reach: number): number; // distance to the first wall
  rayTargets?(s: Sim, owner: number, x: number, y: number, angle: number, reach: number, dmg: number): void;
  coneTargets?(s: Sim, owner: number, x: number, y: number, angle: number, half: number, reach: number,
    dmg: number): void;
  splash?(s: Sim, x: number, y: number, r: number, dmg: number, owner: number): boolean;
  spawnPickup?(s: Sim, type: string, x: number, y: number, ttl: number): boolean;
  collect?(s: Sim, p: Player, item: Pickup): boolean;
  canCollect?(s: Sim, p: Player, item: Pickup): boolean;         // line of sight for the magnet and pickups
  wipe?(s: Sim, p: Player): void;

  // Show and records.
  hud?(s: Sim, p: Player): RoomHud;
  secretMet?(s: Sim): boolean;
  secretProgress?(s: Sim): LineRef;               // live progress toward the room's secret, as a line
  continueRun?(s: Sim, p: Player): void;
  keepOnContinue?(s: Sim, e: Enemy): boolean;
}

export type AnyRoomSim = RoomSim<unknown, unknown, unknown>;

// The registry main.ts builds from rooms/room-sims.ts, walked in id order.
export interface RoomRegistry {
  get(id: RoomId): AnyRoomSim | undefined;
  all(): readonly AnyRoomSim[];
}

