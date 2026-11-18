// Player records data: the counter keys (their order is the saved order), the prize shelf, the rooms and secrets a
// record can hold, the 12 awards and the fixed limits. Their words are lines (records.lines.data.ts). Verbatim from legacy
// game.js 4232-4251 (records), 283-290 (PRIZES), 2420-2462 and 5784-5785 (ROOMS, SECRETS), 8375-8389 (quips).

// Counters that add up across runs and streams, then bests that keep the highest value.
export const RECORD_SUM_KEYS = ['runs', 'wins', 'aliveMs', 'deaths', 'kills', 'shots', 'pickups', 'wipes', 'vehicles',
  'gifts', 'continues', 'prizeValue', 'winnings', 'distance'] as const;
export const RECORD_MAX_KEYS = ['bestSolo', 'bestCoop', 'longestLifeMs', 'bestChain'] as const;

// The prize shelf, in table order. Must match the game's prize table (sim pickups); a record key never changes.
export const RECORD_PRIZES = [
  {key: 'toaster', value: 1000, rare: false},
  {key: 'tv', value: 2500, rare: false},
  {key: 'dvd', value: 1250, rare: false},
  {key: 'phone', value: 1800, rare: false},
  {key: 'dishwasher', value: 2200, rare: false},
  {key: 'fridge', value: 3000, rare: false},
  {key: 'hotTub', value: 7500, rare: false},
  {key: 'mower', value: 2000, rare: false},
  {key: 'couch', value: 2800, rare: false},
  {key: 'knives', value: 750, rare: false},
  {key: 'car', value: 20000, rare: true},
  {key: 'gift', value: 5000, rare: false},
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

// The 12 awards, in order (their names, details and quips are records.award.<id> lines). How each value is
// measured is in awards.ts.
export const AWARDS = [
  {id: 'firstPrize', goal: 1},
  {id: 'toast', goal: 10},
  {id: 'car', goal: 1},
  {id: 'home', goal: 3},
  {id: 'collector', goal: 12},
  {id: 'kills', goal: 1000},
  {id: 'deaths', goal: 25},
  {id: 'airtime', goal: 1800000},
  {id: 'survivor', goal: 180000},
  {id: 'secret', goal: 3},
  {id: 'driver', goal: 10},
  {id: 'winner', goal: 1},
] as const;


export const RECORD_LIMITS = {
  number: 9e12,            // the largest counter value
  teams: 40,               // team shows kept
  openRuns: 8,             // run baselines kept (co-op rejoin and reload protection)
  checkpointMs: 5000,      // how often a running show saves its progress
  toastMs: 4500,           // how long the ACHIEVEMENT UNLOCKED toast shows
  spotlightPool: 3,        // the pass rotates through the top lines
  meterMin: 3,             // the pass meter's smallest width, in percent
} as const;
