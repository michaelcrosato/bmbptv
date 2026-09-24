// The House: its catalogue row, its secret room (the Winner's Lounge), its three phases and the show's lines for
// the final fight. Plain values only. Text is verbatim from the legacy game unless a comment says otherwise.
import type {RoomEntry} from '../../content/content-api.ts';

export const HOUSE_ENTRY: RoomEntry = {
  id: 'house',
  name: 'THE HOUSE',
  short: 'THE HOUSE',
  tier: 6,
  theme: 'boss',
  kind: 'boss',
  color: '#f26a8e',
  map: [350, 603],
  links: [[0, 'finish']],
  parent: null,
  secret: 'winners',
  challenge: 'Three phases: twin cannons; spiral fire and marked strikes; core pulses and rams. ' +
    'Armor breaks at two-thirds and one-third health.',
  spawn: 'The House plus infantry reinforcements',
  gun: 'rocket',
  doors: [0, 1, 2, 3],
  count: 0,
  vehicles: {},
  hazard: null,
  rule: {
    maxHits: 0,
    seconds: 90,
    clue: 'Defeat all three phases in 90s, no hits or wipes, with every player at full Health before the jackpot.',
  },
};

// The lounge itself is a data room: the shared prize-room code lays out its gifts.
export const WINNERS_ENTRY: RoomEntry = {
  id: 'winners',
  name: "WINNER'S LOUNGE",
  short: 'WINNER LOUNGE',
  tier: 0,
  theme: 'fan',
  kind: 'lounge',
  color: '#b8ffe0',
  map: [0, 0],
  links: [],
  parent: 'house',
  secret: null,
  challenge: 'The private prize shelf. Take every gift, then leave by the door.',
  spawn: 'No enemies · final fan gifts',
  gun: null,
  doors: [],
  count: 0,
  vehicles: {},
  hazard: null,
  rule: null,
};

// Every player must be missing at most this much Health when The House falls (plus the entry's rule: 90 s, no hits
// or wipes).
export const HOUSE_SECRET_HURT = 0;
export const HOUSE_GRAND_PRIZE = 50000;
export const HOUSE_JACKPOT_ITEMS = 15;
export const HOUSE_INTRO_SECONDS = 3.8;   // the roll-in before the fight
export const HOUSE_DEATH_SECONDS = 2.9;   // the explosions before the jackpot

// The attack timers and tells when The House arrives, in seconds unless named otherwise (legacy startBoss).
// endX/endY: where the current ram stops.
export const HOUSE_START_ATTACKS = {shotT: 1.8, ringT: 5, addsT: 9, chargeT: 8, charge: 0, tell: 0, volleyTell: 0,
  sweepAngle: 0, mortarT: 2.5, coreTell: 0, gapAngle: 0, recovery: 0, damageFxT: 0, combatT: 0, endX: 480, endY: 164};

// Attack constants. Later phases halve warnings and double shot cadence (the tempo); enemy and boss fire runs a quarter
// slower than its timers say; the box is where The House's centre may go; the ram lasts at most HOUSE_RAM_SECONDS.
export const HOUSE_TEMPO = [1, 2, 4] as const;
export const HOUSE_FIRE_SCALE = 0.75;
export const HOUSE_BOX = {l: 137, r: 823, t: 135, b: 397} as const;
export const HOUSE_RAM_SECONDS = 0.62;
export const HOUSE_MARK_CAP = 30;       // marked strikes on the floor at once
export const HOUSE_PULSE_SLOTS = 18;    // shot slots around the core (two gaps of three are skipped)

// Phase boundaries are fractions of health, so only health scales with the team size. `blast` colours the first
// of the two break-up explosions; `voice` is the cue spoken with the phase banner.
export const HOUSE_PHASES = [
  {name: 'ARMORED', title: 'HOUSE SECURITY', hint: 'DODGE THE TWIN CANNONS', color: '#f4cf61', blast: '#f2b071',
    caption: 'Dodge the twin cannons. Take the weapon drops. Break through all three phases.', voice: ''},
  {name: 'BREACHED', title: 'ARMOR BREACH', hint: 'MOVE BETWEEN THE SPIRAL SHOTS / AVOID THE MARKS',
    color: '#f29c79', blast: '#f2b071', caption: 'Armor is off. Watch the rotating shots and marked strikes.',
    voice: 'phase2'},
  {name: 'MELTDOWN', title: 'CORE MELTDOWN', hint: 'DODGE THE RAM / USE THE GAPS IN THE PULSE', color: '#ff7188',
    blast: '#ff8268', caption: 'The core is exposed. Step out of the ram path. Use the gaps in the pulse.',
    voice: 'warranty'},
] as const;

export const HOUSE_TEXT = {
  meetTitle: 'MEET THE HOUSE',
  meetCaption: 'The grand prize has a very large security system.',
  meetSub: 'THREE PHASES / GRAND PRIZE $50,000',
  secretSub: 'SECRET: 90s / NO HITS OR WIPES / ALL PLAYERS 3+ LIVES',
  downTitle: 'THE HOUSE IS DOWN!',
  downCaption: 'You broke the bank! The lawyers are on their way.',
  prizeTitle: 'GRAND PRIZE: $50,000',
  prizeCaption: 'The House is down. Take your winnings. Then use the cash-out door.',
  prizeSub: 'ONE LAST GIFT / ONE LAST DOOR',
  prizeFloat: '$50,000',
  introHint: 'GET READY / GRAB THE WEAPON DROPS',
  breakHint: 'PHASE CHANGE / WAIT TO ATTACK',
  introObjective: 'GET READY',
  deathObjective: 'THE HOUSE IS DOWN',
  jackpotObjective: 'TAKE YOUR WINNINGS',
  progress: ' HP MISSING / NEED FULL HEALTH AT DEFEAT',
  bossName: 'THE HOUSE',
} as const;

// The guns a timed supply can drop (uniform), and the entry drops: the tuned first gun on the left, then these.
export const HOUSE_SUPPLY_GUNS = ['spread', 'rapid', 'rocket', 'laser', 'minigun', 'flame'] as const;
export const HOUSE_ENTRY_DROPS = [
  {type: 'laser', x: 735, y: 326},
  {type: 'shield', x: 480, y: 446},
] as const;
export const HOUSE_FIRST_GUN_SPOT = {x: 225, y: 326} as const;
export const HOUSE_DROP_CLEARANCE = 24;   // a timed supply lands at least this far outside The House's body

// Where a player may come back in, farthest from The House first (the legacy respawn spots).
export const HOUSE_SAFE_SPOTS = [
  {x: 480, y: 380}, {x: 220, y: 290}, {x: 740, y: 290}, {x: 480, y: 170}, {x: 480, y: 435},
] as const;
