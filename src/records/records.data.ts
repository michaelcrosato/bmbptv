// Player records data: the counter keys (their order is the saved and online order), the prize shelf, the rooms and
// secrets a record can hold, the 12 awards, the contestant pass quips, and the fixed limits. Verbatim from legacy
// game.js 4232-4251 (records), 283-290 (PRIZES), 2420-2462 and 5784-5785 (ROOMS, SECRETS), 8375-8389 (quips).

// Counters that add up across runs and streams, then bests that keep the highest value.
export const RECORD_SUM_KEYS = ['runs', 'wins', 'aliveMs', 'deaths', 'kills', 'shots', 'pickups', 'wipes', 'vehicles',
  'gifts', 'continues', 'prizeValue', 'winnings', 'distance'] as const;
export const RECORD_MAX_KEYS = ['bestSolo', 'bestCoop', 'longestLifeMs', 'bestChain'] as const;

// The prize shelf, in table order. Must match the game's prize table (sim pickups); a record key never changes.
export const RECORD_PRIZES = [
  {key: 'toaster', name: 'Toaster', value: 1000, rare: false},
  {key: 'tv', name: 'Color TV', value: 2500, rare: false},
  {key: 'dvd', name: 'DVD player', value: 1250, rare: false},
  {key: 'phone', name: 'Smart phone', value: 1800, rare: false},
  {key: 'dishwasher', name: 'Dishwasher', value: 2200, rare: false},
  {key: 'fridge', name: 'Fridge', value: 3000, rare: false},
  {key: 'hotTub', name: 'Hot tub', value: 7500, rare: false},
  {key: 'mower', name: 'Lawn mower', value: 2000, rare: false},
  {key: 'couch', name: 'Couch', value: 2800, rare: false},
  {key: 'knives', name: 'Steak knives', value: 750, rare: false},
  {key: 'car', name: 'Car', value: 20000, rare: true},
  {key: 'gift', name: 'Mystery prize', value: 5000, rare: false},
] as const;

// Every room a record can mark cleared (the legacy ROOMS order, then SECRETS), and every secret room it can mark
// entered. Room ids in the game must match these; a room missing here is simply not recorded.
export const RECORD_ROOM_KEYS = ['powder', 'haunted', 'paint', 'drift', 'train', 'robotron', 'tilt', 'money', 'motor',
  'dead', 'rotor', 'cross', 'furnace', 'gauntlet', 'geometry', 'last', 'vault', 'house', 'halo'] as const;
export const RECORD_SECRET_KEYS = ['fusebox', 'lostfound', 'backlot', 'observatory', 'mailcar', 'sanctuary',
  'coinreturn', 'relicvault', 'fanclub', 'garage', 'coldstore', 'hangar', 'offcamera', 'coldfeed', 'sponsors',
  'goldroom', 'winners', 'reclaimer'] as const;

// The secret room behind each level of the route (the House's is the Winners' Lounge).
export const ROUTE_SECRETS: Readonly<Record<string, string>> = {
  money: 'fanclub', motor: 'garage', dead: 'coldstore', rotor: 'hangar', cross: 'offcamera', furnace: 'coldfeed',
  last: 'sponsors', vault: 'goldroom', house: 'winners',
};

// The 12 awards, in order. How each value is measured is in awards.ts.
export const AWARDS = [
  {id: 'firstPrize', name: 'A fabulous prize!', detail: 'Pick up your first merchandise prize.', goal: 1},
  {id: 'toast', name: 'Breakfast club', detail: 'Take home 10 toasters.', goal: 10},
  {id: 'car', name: 'A brand new car!', detail: 'Find the rare car prize.', goal: 1},
  {id: 'home', name: 'House furnished', detail: 'Collect a dishwasher, fridge, and couch.', goal: 3},
  {id: 'collector', name: 'Everything must go', detail: 'Find all 12 merchandise prizes.', goal: 12},
  {id: 'kills', name: 'Ratings through the roof', detail: 'Kill 1,000 enemies.', goal: 1000},
  {id: 'deaths', name: 'Still under warranty', detail: 'Go down 25 times. Keep coming back.', goal: 25},
  {id: 'airtime', name: 'Regular programming', detail: 'Spend 30 minutes alive on air.', goal: 1800000},
  {id: 'survivor', name: 'Uninterrupted broadcast', detail: 'Stay on your feet for 3 minutes without going down.', goal: 180000},
  {id: 'secret', name: 'Backstage pass', detail: 'Discover 3 different secret rooms.', goal: 3},
  {id: 'driver', name: 'Company car', detail: 'Board 10 enemy vehicles.', goal: 10},
  {id: 'winner', name: 'You broke the bank', detail: 'Cash out after beating the House.', goal: 1},
] as const;

// One line of host patter per award, used when that award is the closest one left.
export const PASS_QUIPS: Readonly<Record<string, string>> = {
  firstPrize: 'One prize. Any prize. That shelf is embarrassingly empty.',
  toast: 'The bread aisle has noticed you, and it is not comfortable.',
  car: 'One car exists out there. One. Accounting still weeps about it.',
  home: 'Furnish the place. Your guests are sitting on the floor.',
  collector: 'Twelve prizes, one shelf. The warehouse wants its floor back.',
  kills: 'The ratings adore this. Our insurer has stopped returning calls.',
  deaths: 'Wardrobe has given up learning your measurements.',
  airtime: 'Screen time sells sponsorships. Stay on the air.',
  survivor: 'Three untouched minutes. The medics get bored, and that is the dream.',
  secret: 'Some of these doors are only pretending to be walls.',
  driver: 'Board them, do not just wreck them. Motor pool keeps receipts.',
  winner: 'Beat the House once and the whole circuit was worth it.',
};

export const RECORD_LIMITS = {
  number: 9e12,            // the largest counter value
  teams: 40,               // team shows kept (entries not yet sent online are never dropped for this)
  openRuns: 8,             // run baselines kept (co-op rejoin and reload protection)
  checkpointMs: 5000,      // how often a running show saves its progress
  syncMs: 30000,           // how often a signed-in record syncs online
  toastMs: 4500,           // how long the ACHIEVEMENT UNLOCKED toast shows
  configTimeoutMs: 8000,   // cloud-config.json
  requestTimeoutMs: 12000, // each online request
  devicePage: 500,         // device rows read per request
  refreshEarlyS: 60,       // refresh the sign-in token this long before it expires
  spotlightPool: 3,        // the pass rotates through the top lines
  meterMin: 3,             // the pass meter's smallest width, in percent
  nameMin: 2, nameMax: 20, // arcade name length
} as const;
