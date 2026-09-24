// The World: one plain-data object holding everything that decides the game. No Maps, Sets, classes or functions,
// so it hashes, snapshots, saves and replays bit for bit. Sparks, floating text, the camera and menus live in
// presentation, not here. Each list has a cap (sim/world/limits.ts).
import type {InputFrame, RngState} from '../../core/core-api.ts';
import type {RunConfig} from '../run/run-config.ts';

export type RoomId = string;
export type WeaponId = 'blaster' | 'minigun' | 'flame' | 'spread' | 'rocket' | 'laser' | 'rapid';
export type SpecialWeaponId = Exclude<WeaponId, 'blaster'>;
export type PerkId = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H';
export type VehicleType = 'jeep' | 'helicopter' | 'tank';
export type BoostId = 'damage' | 'rate' | 'ammo' | 'speed' | 'prize' | 'specialization' | 'luck' | 'magnet';
export type Side = 0 | 1 | 2 | 3; // doors: 0 north, 1 east, 2 south, 3 west

// The room's phase machine (sim/phases). Themed rooms run inside 'combat' with their own objectives.
export type Phase = 'intro' | 'combat' | 'intermission' | 'exit' | 'secretExit' | 'victoryExit' | 'bonus' |
  'secretBonus' | 'bonusEnd' | 'transition' | 'bossIntro' | 'boss' | 'bossDeath' | 'jackpot' | 'demo';

export interface WeaponSlot { type: SpecialWeaponId; t: number; max: number; fireT: number }

export interface PlayerVehicle {
  type: VehicleType; hp: number; maxHp: number; vx: number; vy: number; heading: number; aim: number; walk: number;
  hit: number; flash: number; ttl: number; entryInvulnT: number; entryInvulnMax: number; shootT: number;
}

// A vehicle left behind in a room (a player got out, or left the game); it waits there to be boarded again.
export interface Ride {
  id: number; room: RoomId; type: VehicleType; hp: number; maxHp: number; ttl: number; x: number; y: number;
  heading: number;
}

// Counters for one run, per player: records and awards read them at the end.
export interface PlayerRunStats {
  kills: number; shots: number; hits: number; deaths: number; wipes: number; pickups: number; prizeValue: number;
  cash: number; distance: number; aliveTime: number; vehicles: number; bestChain: number;
  prizes: Record<string, number>;
}

export interface Player {
  pid: number;                 // slot 0..3; also the colour
  name: string;
  connected: boolean;
  lives: number;
  x: number; y: number; r: number; speed: number;
  aim: number;                 // radians, world direction
  moving: boolean; walk: number;
  input: InputFrame;           // the frame applied this step
  deadT: number;               // death animation left; the player respawns when it ends and a life remains
  outSince: number;            // run time when this player ran out of lives, or -1
  invuln: number;              // short hit protection
  invulnerabilityT: number; invulnerabilityMax: number; // pickup protection
  shield: number;
  fireT: number;
  weapon: WeaponId; weaponT: number; weaponMax: number; weaponLevel: number;
  weaponSlots: WeaponSlot[];   // Triple Threat (perk E)
  storedWeapon: SpecialWeaponId | null; storedWeaponT: number; storedWeaponMax: number; // Two-Gun Act (perk B)
  perk: PerkId | null;         // chosen starting perk; themed rooms switch starting perks off
  wipes: number; wipeCD: number; // stored screen wipes (perk A)
  pullCD: number; pullT: number; // Pull (perk C)
  rollT: number; rollCD: number; rollAim: number; // Tactical Roll (perk H)
  vehicle: PlayerVehicle | null;
  bonuses: Record<string, number>; // sponsor gift stats, by BoostId
  bonusCount: number;
  stats: PlayerRunStats;
  room: unknown;               // the active plug-in room's per-player part, or null
}

export interface Enemy {
  id: number; type: string;
  x: number; y: number; r: number; speed: number;
  hp: number; maxHp: number; baseHp: number; hpScale: number; value: number;
  walk: number; hit: number; spawn: number; seed: number; heading: number; aim: number;
  shootT: number; tell: number; lock: boolean;
  mineT: number; ramT: number;
  burnT: number; burnTick: number; burnDmg: number; burnOwner: number;
  claimRolled: boolean; claimable: boolean; claimT: number; // a damaged vehicle that can be boarded
  dead: boolean; credited: boolean; killedBy: string; creditPid: number;
  target: number;              // pid this enemy is dealing with (nearest living player)
  room: unknown;               // the active plug-in room's per-enemy part, or null
}

// A player's projectile.
export interface Bullet {
  id: number; owner: number; x: number; y: number; px: number; py: number; vx: number; vy: number;
  angle: number; type: string; weapon: WeaponId; t: number; r: number; damage: number; level: number;
  pierce: number; hitIds: number[]; blastScale: number; dead: boolean;
}

// An enemy or boss projectile.
export interface Shot {
  id: number; x: number; y: number; vx: number; vy: number; t: number; r: number; type: string; source: string;
  dead: boolean;
}

export interface Pickup {
  id: number; type: string; x: number; y: number; t: number; max: number; bob: number; collected: boolean;
  owner: number;               // -1 for anyone; a pid for personal items such as sponsor gifts
}

// Anything on the floor that hurts: strike marks, furnace blasts, boss marks, burning patches.
export interface Hazard {
  id: number; type: string; x: number; y: number; r: number; t: number; max: number; warn: number;
  damage: number; hit: boolean; source: string;
}

// A blast that deals damage over its short life (rockets, mines, wipes are instant and are not stored).
export interface Blast { id: number; x: number; y: number; r: number; t: number; max: number; owner: number }

export interface Door { open: number; timer: number; warn: number }

export interface SponsorGift {
  id: number; owner: number; boost: BoostId; tier: number; x: number; y: number; sponsor: string; taken: boolean;
}

export interface RoomRecord {
  visited: boolean; cleared: boolean; gift: boolean; secretUnlocked: boolean; secretVisited: boolean;
  secretChecked: boolean;
  kills: number; vehicles: number; air: number; fire: number; chain: number; wipes: number; deaths: number;
  damageHits: number; continues: number; score: number; prizes: number; time: number;
  extra: Record<string, number>; // room-specific challenge stats (chests, humans saved, circuits...)
}

export interface Travel { to: RoomId; entry: Side }

export interface CircuitState {
  current: RoomId;
  entry: Side;
  path: RoomId[];
  records: Record<RoomId, RoomRecord>;
  travel: Travel | null;
  doorLock: number;
  hazardT: number;
  roomsCleared: number;
  exitIdle: number;            // seconds idle in an exit phase, for reminders
}

// Wave pacing for data rooms (sim/encounter).
export interface Encounter {
  room: RoomId; t: number; spawned: number; released: number; closed: boolean; spawnT: number; cycle: number;
  initialCount: number; door: number; burst: number;
}

export interface Boss {
  kind: 'house';
  x: number; y: number; r: number; hp: number; maxHp: number; baseHp: number; hpScale: number;
  t: number; phase: number; phaseT: number; transitionT: number; hit: number; dead: boolean; deathT: number;
  deathBoom: number;
  attacks: Record<string, number>; // attack timers and tells, by name
  aimLocks: {x: number; y: number; t: number}[];
  chargeDir: {x: number; y: number};
}

// What the show is doing: host lines, the announcer, banners that hold play, captions.
export interface BroadcastState {
  voiceUntil: number;          // run time when the current voice clip ends
  hostCooldownUntil: number;
  hostQuietUntil: number;
  lastHost: number;
  decks: Record<string, string[]>; // shuffled host line pools
  introduced: Record<string, boolean>;
  caption: string; captionT: number;
  banner: {text: string; sub: string; t: number; max: number} | null;
  briefing: {room: RoomId; t: number; duration: number} | null; // a themed room's rule card holds the step
  entrance: {t: number; duration: number} | null;               // the contestants' walk-on holds the step
  countdown: number;
}

export interface TeamState {
  score: number; extraAt: number; kills: number; prizes: number; shots: number; hits: number;
  chain: number; chainT: number; mult: number;
  continues: number; usedContinues: number; deathTotal: number; deathWait: number;
  bonusT: number; bonusValue: number; supplyT: number; waveDrop: boolean; round: number;
  giftChosen: boolean; gifts: SponsorGift[]; giftT: number; lastCount: number; tenSecondCalled: boolean;
  bonusPerfect: boolean;
  boosts: Record<string, number>; // Dev Mode stat stacks
  freeze: number; flash: number; shake: number; win: boolean; ended: boolean;
  livesAtDefeat: number;
}

export interface World {
  format: 1;
  seed: number;
  tick: number;                // steps since the run began
  t: number;                   // run time in seconds (advances only while the run plays)
  phase: Phase; phaseT: number;
  config: RunConfig;
  rng: Record<string, RngState>;
  nextId: number;
  team: TeamState;
  players: Player[];
  enemies: Enemy[];
  bullets: Bullet[];
  shots: Shot[];
  pickups: Pickup[];
  hazards: Hazard[];
  blasts: Blast[];
  doors: [Door, Door, Door, Door];
  circuit: CircuitState;
  rides: Ride[];
  encounter: Encounter | null;
  boss: Boss | null;
  broadcast: BroadcastState;
  room: unknown;               // the active plug-in room's state, or null
}
