// Shared game types for the type checker (npm run typecheck). The objects here are plain JavaScript objects; rooms
// add their own fields (h*, g*, t*, r*, x*...), which the index signatures allow. The room plugin contract is
// src/rooms/contract.d.ts.

type Mode = import('./game/018-state.js').Mode;
type Phase = import('./game/018-state.js').Phase;

type Point = { x: number; y: number };

/** Anything in the arena with a position: bullets, pickups, particles, hazards, decals... */
interface Thing {
  x: number;
  y: number;
  [field: string]: any;
}

/** A player (world.p, or a co-op teammate). makePlayer() in 018-state.js. */
interface Player {
  pid?: number;
  x: number;
  y: number;
  r: number;
  aim: number;
  speed: number;
  vehicle: any;
  weapon: string;
  weaponT: number;
  weaponMax: number;
  weaponLevel: number;
  weaponSlots: any[];
  invuln: number;
  shield: number;
  deadT: number;
  lives: number;
  nukes: number;
  nukeCD: number;
  perk: string | null;
  bonuses: Record<string, any>;
  giftBonus: Record<string, any>;
  [field: string]: any;
}

/** An enemy (or any hittable thing in world.enemies). spawnEnemy() in 085-camera-combat-b.js. */
interface Enemy {
  id: number;
  type: string;
  x: number;
  y: number;
  r: number;
  hp: number;
  maxHp: number;
  speed: number;
  value: number;
  dead: boolean;
  spawn: number;
  [field: string]: any;
}

/** The room boss (world.boss): the House finale's or a themed room's. */
interface Boss extends Thing {
  r: number;
  hp: number;
  maxHp: number;
}

/** The run (world.state): makeState() in 018-state.js; a co-op guest's snapshot replaces it. */
interface RunState {
  mode: Mode;
  phase: Phase;
  phaseT: number;
  t: number;
  round: number;
  score: number;
  kills: number;
  mult: number;
  chain: number;
  chainT: number;
  continues: number;
  shake: number;
  flash: number;
  freeze: number;
  win: boolean;
  boosts: { damage: number; rate: number; speed: number; ammo: number; magnet: number };
  [field: string]: any;
}

/** The route through the rooms (world.circuit): initCircuit() in 165-rooms-blueprints-b.js. */
interface Circuit {
  mode: string;
  current: string;
  records: Record<string, any>;
  path: string[];
  edges: any[];
  entry: number;
  travel: any;
  doorLock: number;
  hazardT: number;
  roomsCleared: number;
  [field: string]: any;
}

/** The simulation (018-state.js). state, p and circuit exist from boot (resetRun) on. */
interface World {
  simSteps: number;
  room: string;
  uid: number;
  state: RunState;
  p: Player;
  enemies: Enemy[];
  bullets: Thing[];
  enemyBullets: Thing[];
  pickups: Thing[];
  particles: Thing[];
  floaters: Thing[];
  hazards: Thing[];
  explosions: Thing[];
  decals: Thing[];
  boss: Boss | null;
  geoPractice: boolean;
  flames: Thing[];
  shotLines: any[];
  sponsorGifts: Thing[];
  hostDeck: Record<string, any>;
  circuit: Circuit;
  abandonedRides: any[];
  gChoiceSerial: number;
}
