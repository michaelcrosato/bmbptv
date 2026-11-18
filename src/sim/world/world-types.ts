// The World: one plain-data object holding everything that decides the game. No Maps, Sets, classes or functions,
// so it hashes, snapshots, saves and replays bit for bit. Sparks, floating text, the camera and menus live in
// presentation, not here. Each list has a cap (sim/world/limits.ts). Words are LineRefs: ids in the line list and
// their values, never sentences (decision 0017).
import type {InputFrame, LineRef, RngState} from '../../core/core-api.ts';
import type {RunConfig} from '../run/run-config.ts';

export type RoomId = string;
// The contestant's own guns (no time limit; the blaster is the HANDGUN) and the timed special weapons.
export type BaseGunId = 'blaster' | 'shotgun' | 'smg' | 'rifle';
export type SpecialWeaponId = 'minigun' | 'flame' | 'spread' | 'rocket' | 'laser' | 'rapid';
export type WeaponId = BaseGunId | SpecialWeaponId;
// The perks a contestant can equip (sim/perks/perks.data.ts says what each does).
export type PerkId = 'samus' | 'weaponHog' | 'ripleys' | 'particular' | 'dualWield' | 'pyromaniac' | 'rocketeer' |
  'spreadShot' | 'laserBeam' | 'pilot' | 'magneto' | 'ripAndTear' | 'crowdFavorite' | 'coliseum' | 'speedster' |
  'speedrunner' | 'healthy' | 'retribution' | 'deepPockets' | 'timeWarp' | 'iAmHim' | 'gigantaur' | 'heretic' |
  'tinyTim' | 'itchyFinger' | 'sneaky' | 'aoeFarmer' | 'bankShot' | 'lucky' | 'sevens' | 'penetrator' | 'makeEmCount';
export type VehicleType = 'jeep' | 'helicopter' | 'tank';
export type BoostId = 'damage' | 'rate' | 'ammo' | 'speed' | 'prize' | 'specialization' | 'luck' | 'magnet';
export type Side = 0 | 1 | 2 | 3; // doors: 0 north, 1 east, 2 south, 3 west

// The room's phase machine (sim/phases). Themed rooms run inside 'combat' with their own objectives.
export type Phase = 'intro' | 'combat' | 'intermission' | 'exit' | 'secretExit' | 'victoryExit' | 'bonus' |
  'secretBonus' | 'bonusEnd' | 'transition' | 'bossIntro' | 'boss' | 'bossDeath' | 'jackpot' | 'demo';

export interface WeaponSlot { type: SpecialWeaponId; t: number; max: number; fireT: number; level: number }

// A weapon inventory put aside while a room switches perks off; it comes back on the way out.
export interface SavedInventory {
  weapon: WeaponId; weaponT: number; weaponMax: number; weaponLevel: number; weaponSlots: WeaponSlot[];
}

export interface PlayerVehicle {
  type: VehicleType; hp: number; maxHp: number; vx: number; vy: number; heading: number; aim: number; walk: number;
  hit: number; flash: number; ttl: number; entryInvulnT: number; entryInvulnMax: number; shootT: number;
}

// A vehicle left behind in a room (a player got out, or left the game); it waits there to be boarded again.
export interface Ride {
  id: number; room: RoomId; type: VehicleType; hp: number; maxHp: number; ttl: number; x: number; y: number;
  heading: number;
  ready: boolean;              // boardable again once nobody stands on it (sim/vehicles)
  owner: number;               // -1: anyone; a pid: kept for that contestant (parked for them at a room's door)
}

// A vehicle waiting outside rooms that don't allow it, for the next room that does (its timer waits too).
export interface ParkedVehicle { type: VehicleType; hp: number; maxHp: number; ttl: number }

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
  hp: number; maxHp: number;   // Health: a hit costs 1 HP; at 0 the contestant is down until revived
  reviveT: number;             // a downed contestant's revive so far (0-1), while a teammate stands over them
  x: number; y: number; r: number; speed: number;
  aim: number;                 // radians, world direction
  moving: boolean; walk: number;
  input: InputFrame;           // the frame applied this step
  deadT: number;               // the fall when going down (drawing only)
  outSince: number;            // run time when this player went down, or -1
  invuln: number;              // short hit protection
  invulnerabilityT: number; invulnerabilityMax: number; // pickup protection
  shield: number;
  fireT: number;
  weapon: WeaponId; weaponT: number; weaponMax: number; weaponLevel: number;
  weaponSlots: WeaponSlot[];   // specials fired together (Ripleys Believe It or Not)
  guns: BaseGunId[];           // own guns: E (on foot) switches between the ones the room allows
  perks: PerkId[];             // equipped perks; themed rooms switch them off
  wipes: number; wipeCD: number; // stored Bingos (Deep Pockets)
  rollT: number; rollCD: number; rollAim: number; // the invincible roll (I am Samus)
  zapCD: number;               // chain lightning's cooldown (Heretic)
  adrenaline: number; adrenalineT: number; // Rip and Tear: the meter, and seconds since this player's last kill
  stillT: number; hidden: boolean; hideGuard: boolean; // Sneaky: seconds still, unseen, the shield while unseen
  savedInventory: SavedInventory | null; // specials put aside in a perks-off room (Ripleys' other slots)
  vehicle: PlayerVehicle | null;
  parked: ParkedVehicle | null;
  bonuses: Record<string, number>; // sponsor gift stats, by BoostId
  base: Record<string, number>; // contestant upgrades and Challenge Cards, by BoostId
  rerolls: number; onPad: boolean; // RRRR: gift re-rolls left; standing on the re-roll pad
  jam: number;                 // Garage Sale Weapons: presses left to clear a jam
  coherence: number;           // Coherency: teammates in range (-1 without the card)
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
  stunT: number;               // seconds it stands stunned (Heretic's chain lightning)
  claimRolled: boolean; claimable: boolean; claimT: number; // a damaged vehicle that can be boarded
  dead: boolean; credited: boolean; killedBy: string; creditPid: number;
  target: number;              // pid this enemy is dealing with (nearest living player)
  room: unknown;               // the active plug-in room's per-enemy part, or null
}

// A player's projectile.
export interface Bullet {
  id: number; owner: number; x: number; y: number; px: number; py: number; vx: number; vy: number;
  angle: number; type: string; weapon: WeaponId; t: number; r: number; damage: number; level: number;
  pierce: number; bounce: number; hitIds: number[]; blastScale: number; dead: boolean;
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
  id: number; owner: number; boost: BoostId; tier: number; x: number; y: number; taken: boolean;
  sponsor: string;             // the sponsor's key (rewards.data.ts SPONSORS); its name is a line
}

export interface RoomRecord {
  visited: boolean; cleared: boolean; gift: boolean; secretUnlocked: boolean; secretVisited: boolean;
  secretChecked: boolean;
  kills: number; vehicles: number; air: number; fire: number; chain: number; wipes: number;
  deaths: number;              // times anyone lost HP here (secrets allow none)
  damageHits: number; continues: number; score: number; prizes: number; time: number;
  extra: Record<string, number>; // room-specific challenge stats (chests, humans saved, circuits...)
}

export interface Travel { to: RoomId; entry: Side }

// An open exit (sim/circuit): route doors lead on, a secret door leads to the secret room, a return door leads back.
export interface Portal { side: Side; to: RoomId; label: LineRef; kind: 'route' | 'secret' | 'return' }

export interface CircuitState {
  current: RoomId;
  entry: Side;
  path: RoomId[];
  route: RoomId[];             // this show's rooms in order (the nine levels, or the themed route once taken)
  south: RoomId[];             // the themed route behind the first room's south door, [] once a door is taken or
                               // when it is not offered (co-op, practice, tests)
  records: Record<RoomId, RoomRecord>;
  travel: Travel | null;
  doorLock: number;
  hazardT: number;
  roomsCleared: number;
  exitIdle: number;            // seconds idle in an exit phase, for reminders
  idleNext: number;            // idle seconds at which the next "use a door" reminder is due
  idlePrizes: number;          // team prize count when the idle clock last reset
  portals: Portal[];           // the open exits, refreshed every step (drawing, HUD and co-op read them)
  started: boolean;            // the current room's start has run (false during the contestants' entrance)
}

// Wave pacing for data rooms (sim/encounter).
export interface Encounter {
  room: RoomId; t: number; spawned: number; released: number; closed: boolean; spawnT: number; cycle: number;
  initialCount: number; door: number; burst: number;
  duration: number;            // seconds of arrivals (0 in layout plans)
  warningT: number;            // a warned group waits this long before it appears
  surge: boolean; target: number; // adaptive pacing: surge window and live-enemy target this step
  pending: Side[];             // the warned group: one door per arrival
  next: (number | null)[];     // schedule plans: each wave row's next start time, or null when done
  queue: WaveBatch[];          // schedule plans: groups due but not yet spawned (the cap was reached)
}

// A scheduled group waiting to spawn (schedule plans).
export interface WaveBatch { row: number; at: number; left: number; spawned: number }

export interface Boss {
  kind: 'house';
  x: number; y: number; r: number; hp: number; maxHp: number; baseHp: number; hpScale: number;
  t: number; phase: number; phaseT: number; transitionT: number; hit: number; dead: boolean; deathT: number;
  deathBoom: number;
  attacks: Record<string, number>; // attack timers and tells, by name
  aimLocks: {x: number; y: number; t: number}[];
  chargeDir: {x: number; y: number};
}

// A voice line waiting or playing (sim/broadcast). Times are air steps (World.tick), which count while the show is
// on air, including while the walk-on or a rule card holds play.
export interface VoiceJob {
  name: string;                // cue or host line
  clips: string[];             // clip ids, played in order with a short gap
  priority: number; repeatable: boolean;
  room: RoomId;                // a room change drops it (or cuts it while playing)
  phase: Phase | '';           // set: a waiting job is dropped when the phase changes
  requested: number; expires: number; // expires -1: never
  steps: number; rate: number; // played length in steps; playback rate
  caption: LineRef | null;     // a caption shown instead of the spoken words (the exit reminder's prompt), or null
  captionFor: number;          // seconds the caption stays
  quiet: boolean;              // an announcement already told screen readers what matters
}

export interface VoiceState {
  queue: VoiceJob[];           // waiting, highest priority first, then oldest
  playing: VoiceJob | null;
  ends: number;                // air step the playing line ends
  nextAt: number;              // earliest air step for the next line
  lastStart: number; lastEnd: number;
  variants: Record<string, number>; // each line's next variant (they rotate through a run)
  recent: Record<string, number>;   // clip sequence -> air step it last started
  lastHost: number;            // air step of the last host line
  hostQuiet: number;           // unforced host lines wait until this air step (after an announcement)
}

// A hold on play: the contestants' walk-on or a rule card. `n` counts its steps (t = n / 60). Players who pressed
// ready are in `ready`; when every connected player is ready the hold ends early.
export interface ShowHold { n: number; t: number; duration: number; ready: number[] }

// What the show is doing: host lines, the announcer, banners that hold play, captions.
export interface BroadcastState {
  voice: VoiceState;
  decks: Record<string, string[]>; // shuffled host line pools
  introduced: Record<string, boolean>;
  caption: LineRef | null; captionT: number;
  banner: {text: LineRef; sub: LineRef | null; t: number; max: number} | null;
  briefing: (ShowHold & {room: RoomId}) | null; // a themed room's rule card holds the step
  entrance: ShowHold | null;                     // the contestants' walk-on holds the step
  lock: number;                // entry grace: steps left in which players can't act or be hurt, after a hold ends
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
  hurtAtDefeat: number;        // HP the most-hurt contestant was missing when The House fell (-1 before)
  healthScale: number;         // enemy health scale in effect; sim/team rescales enemies when the team size changes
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
