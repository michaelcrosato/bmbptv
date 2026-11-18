// The room kit's types: the state every kit room shares, geometry, and KitDef, the definition a room hands the kit.
// A kit room keeps plain data in the three places the room contract gives it: world.room (KitState plus its own
// fields), player.room (KitPlayer plus its own) and enemy.room (KitEnemy plus its own).
import type {InputFrame, LineRef, Vec} from '../../core/core-api.ts';
import type {
  Enemy, Player, RoomMarker, RoomSim, Shot, Sim, SimEvent, StepContext, WeaponId, World,
} from '../../sim/sim-api.ts';
import type {TuningKey} from '../../tuning/tuning-api.ts';

// intro: the get-ready countdown; objective: the room's task; boss: the boss is up; clear: the boss is beaten.
export type KitStage = 'intro' | 'objective' | 'boss' | 'clear';

export interface KitState {
  id: string;
  time: number;             // seconds of combat in this room (stops at clear)
  stage: KitStage;
  ready: number;            // get-ready seconds after the rule card; enemies, arrivals and the action wait
  wave: number;             // arrivals so far
  spawnT: number;           // seconds to the next arrival wave
  spawnStopped: boolean;    // Dev Mode "end arrivals"
  supplyT: number;          // seconds to the next supply drop
  supplies: number;         // supply drops so far (every third is a shield)
  bossId: number;           // the boss's enemy id once summoned, else -1
  nextId: number;           // ids for the room's own things (bombs, rocks, loot...)
  stats: Record<string, number>; // the room's counters; copied into the room record's `extra` on clear
}

export interface KitPlayer { cd: number }                         // room action cooldown
export interface CapturePlayer extends KitPlayer { tether: number; swing: number[] } // held ghost id, ids swung into
export interface CarryPlayer extends KitPlayer { cargo: number }  // pieces carried toward a delivery zone

export interface KitEnemy {
  age: number;              // seconds alive (drives boss drift)
  phase: number;            // boss phase 1..3
  pause: number;            // boss phase-change pause: no moves, attacks or damage
  windup: number;           // seconds until the telegraphed attack fires
  hitCD: number;            // swing-hit grace (captures)
  weak: number;             // ghost types: seconds left weakened (tetherable, harmless)
  held: number;             // ghost types: holder pid, or -1
  capture: number;          // ghost types: seconds held over a ready trap
}

export interface Box { x: number; y: number; w: number; h: number }  // a wall: centre and size
export interface Prop { x: number; y: number; r: number }            // a round thing that blocks shots and sight
// The nearest thing along a ray: distance t, and the wall or prop (both null: nothing within the limit).
export interface Surface { t: number; box: Box | null; prop: Prop | null }
export interface GridSpec { cols: number; rows: number; cell: number; left: number; top: number }
export interface Trap { x: number; y: number; t: number; used: number } // t: recharge seconds left
export interface CarryItem { x: number; y: number; taken: boolean }
export interface CarryTake<T> { item: T; p: Player }            // who took which item (pickUpItems)

// A fuse bomb on a grid (kit-bombs) and what one chain of blasts did: the cells it covered, how many bombs went off,
// whose chain it was (the first player owner found, else -1) and the cells it broke with their old values.
export interface GridBomb extends Prop {
  id: number; cell: number; fuse: number; owner: number; barrel: boolean; dead: boolean;
}
export interface Chain { cells: number[]; count: number; owner: number; broken: {cell: number; was: number}[] }

// Vector art as plain data, drawn by kit-view's drawShapes around a point. Colours are CSS colours.
export type Shape =
  | readonly ['r', number, number, number, number, string]          // rect: x y w h colour
  | readonly ['e', number, number, number, number, string]          // ellipse: cx cy rx ry colour
  | readonly ['l', number, number, number, number, string, number]  // line: x1 y1 x2 y2 colour width
  | readonly ['o', number, number, number, string, number]          // ring: cx cy r colour width
  | readonly ['t', string, number, number, number, string];         // text: s x y size colour

// Every kit room's standard tuning, declared under the room's prefix by kitTuning (for example powder.waveEvery).
export interface KitKeys {
  ready: TuningKey<number>; waveEvery: TuningKey<number>; bossWaveEvery: TuningKey<number>;
  waveSize: TuningKey<number>; bossWaveSize: TuningKey<number>; cap: TuningKey<number>;
  supplyEvery: TuningKey<number>; phasePause: TuningKey<number>; bossReload: TuningKey<number>;
  weakAt: TuningKey<number>; weakTime: TuningKey<number>; gun: TuningKey<string>;
}

// A room's secret-room rule on its own stats. `sum` is the stats (live in the room, else the saved summary).
export interface KitSecret { met(sum: Readonly<Record<string, number>>): boolean; progress(sum: Readonly<Record<string,
  number>>): LineRef }

// What a room tells the kit. Plain values first, then hooks (all optional unless marked). The kit runs the shared
// engine: waves, supplies, the get-ready countdown, enemy AI, swept bullets that stop at walls and props, splash,
// boss phases, summoning and clearing, player collision, the room action's guards, HUD and secret scaffolds.
export interface KitDef<R extends KitState = KitState, P extends KitPlayer = KitPlayer, E extends KitEnemy = KitEnemy> {
  readonly id: string;
  readonly color: string;                  // accent: kill sparks, boss bar, controls line
  readonly boss: string;                   // the boss type, summoned once objectiveMet is true
  readonly bossName: string;
  readonly bossSpot: Vec;
  readonly bossPath: readonly [number, number, number]; // boss drift: (cos(age*a), c*sin(age*b)) at its speed
  readonly waves: readonly [string, string];            // [regular, heavy]: each wave ends with one heavy
  readonly ghosts: readonly string[];      // types that never die from damage: weaken, tether, capture (kit-capture)
  readonly strafers: readonly string[];    // circle the player inside 220 units at 55% speed
  readonly volley: Readonly<Record<string, number>>; // bullets per attack (default 1; the boss fires 3 + 2 x phase)
  readonly reload: Readonly<Record<string, number>>; // seconds between attacks (default 2.8)
  readonly gun: WeaponId;                  // the room's supply gun (Dev Mode may change it: keys.gun)
  readonly gunSpot: Vec;                   // where it waits on first entry
  readonly keys: KitKeys;
  readonly stats: Readonly<Record<string, number>>; // starting counters
  readonly secret: KitSecret;
  readonly text: {controls: string; action: string; prompt: string}; // controls line, action label, default prompt

  newState(s: Sim, base: KitState, returning: boolean): R;         // required: base plus the room's fields
  newPlayer(s: Sim, p: Player, base: KitPlayer): P;                // required
  newEnemy?(s: Sim, e: Enemy, base: KitEnemy): E;
  rescue(s: Sim, p: Player): Vec;                                  // required: entry, respawn and continue spot
  objectiveMet(s: Sim, st: R): boolean;                            // required: true summons the boss
  objective(s: Sim, st: R, p: Player): string;                     // required: the HUD objective line
  onEnter?(s: Sim, st: R): void;                                   // first entry, after the gun is placed
  step?(s: Sim, st: R): void;                                      // the room's own step (combat, after ready)
  onAwaken?(s: Sim, st: R, boss: Enemy): void;
  onFinish?(s: Sim, st: R): void;                                  // just before the stats are saved
  hint?(s: Sim, st: R, boss: Enemy): LineRef;                      // the boss hint when it is not pausing

  // Walls and props. walls(l, t, r, b) returns at least every wall overlapping that area.
  walls?(s: Sim, l: number, t: number, r: number, b: number): readonly Box[];
  props?(s: Sim): readonly Prop[];
  hitProp?(s: Sim, prop: Prop, dmg: number, owner: number, dx: number, dy: number): void; // a shot or flame hit it
  onSplash?(s: Sim, x: number, y: number, r: number, dmg: number, owner: number): void;    // a player blast here
  trail?(s: Sim, x0: number, y0: number, x1: number, y1: number, hostile: boolean, hit: boolean): void; // shot paths

  // Players.
  action(s: Sim, p: Player, ready: boolean): number | null; // required: the T action. ready: cooldown over. Return
                                                            // the new cooldown when something happened, else null
  tick?(s: Sim, p: Player, input: InputFrame): void;
  speed?(s: Sim, p: Player): number;                        // a multiplier
  motion?(s: Sim, p: Player, input: InputFrame, speed: number): Vec | null; // custom motion (combat only)
  move?(s: Sim, p: Player, dx: number, dy: number): boolean; // true: moved by the room (skips wall collision)
  afterMove?(s: Sim, p: Player): void;
  dodges?(s: Sim, p: Player): boolean;                      // true: shots and contact pass this player now
  guard?(s: Sim, p: Player, shot: Shot, fromX: number, fromY: number): boolean; // true: the player blocked it
  resetPlayer?(s: Sim, p: Player, died: boolean): void;     // death, respawn, continue and room clear
  actionLabel?(s: Sim, p: Player): string | null;           // overrides the action label ('RELEASE')
  prompt?(s: Sim, st: R, p: Player): string | null;         // overrides text.prompt
  fields?(s: Sim, st: R, p: Player): [string, string][];
  markers?(s: Sim, st: R): RoomMarker[];

  // Enemies.
  enemyTick?(s: Sim, e: Enemy, target: Player): number;    // active enemies each step: a speed multiplier
  steer?(s: Sim, e: Enemy, target: Player, dir: Vec): Vec | null; // non-boss direction; null stands still
  moveEnemy?(s: Sim, e: Enemy, dx: number, dy: number): boolean;  // true: moved by the room
  attack?(s: Sim, e: Enemy, target: Player): boolean;       // before the bullet fan; true skips the fan
  armor?(s: Sim, e: Enemy, kind: string): number;           // damage multiplier
  onDefeat?(s: Sim, e: Enemy, kind: string, owner: number): void;
  waveSpot?(s: Sim, wave: number, i: number): Vec | null;   // null skips this arrival
  afterSpawn?(s: Sim, e: Enemy, wave: number, i: number): void;
  supply?(s: Sim, n: number): string | null;                // the supply drop type (null: the room gun)
  giftSpot?(s: Sim, x: number, y: number): Vec;
}

export type AnyKitDef = KitDef<KitState, KitPlayer, KitEnemy>;

// What blocks shots, sight and movement: a KitDef, or just its walls and props (room code that needs geometry).
export type KitSurfaces = Pick<AnyKitDef, 'walls' | 'props'>;

// The contract hooks kitHooks builds (every RoomSim member except the room's data).
type KitDataFields = 'id' | 'entry' | 'secretRoom' | 'secretSupplies' | 'flags' | 'enemyTypes' | 'enemyNames' |
  'tuning' | 'guide' | 'ruleCard' | 'practice' | 'devActions' | 'keys';
export type KitHooks<R, P, E> = Omit<RoomSim<R, P, E>, KitDataFields>;

// Defaults a room may change for its standard tuning (legacy: waves every 7.5 s in fours, at most 26 enemies).
export interface KitTuningDefaults {
  waveEvery?: number; bossWaveEvery?: number; waveSize?: number; bossWaveSize?: number; cap?: number;
}

// The guide screen from the legacy menu text: three rules, the action and a controls paragraph.
export interface KitGuideText {
  title: string; kind: string; intro: string; rules: readonly (readonly [string, string])[]; action: string;
  actionText: string; controls: string;
}

// A practice run of one room for tests (kitPracticeRun): the World, its step context and the events so far.
export interface KitRun { w: World; ctx: StepContext; events: SimEvent[] }
