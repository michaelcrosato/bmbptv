// Prizes and pickup values. `weight` is the percent chance among random prize drops (the weights sum to 100);
// the Mystery prize is never rolled: the Vault, the House jackpot and the lounges place it.
export const PRIZES = {
  toaster: {name: 'Toaster', value: 1000, weight: 22, rare: false},
  tv: {name: 'Color TV', value: 2500, weight: 12, rare: false},
  dvd: {name: 'DVD player', value: 1250, weight: 12, rare: false},
  phone: {name: 'Smart phone', value: 1800, weight: 8, rare: false},
  dishwasher: {name: 'Dishwasher', value: 2200, weight: 7, rare: false},
  fridge: {name: 'Fridge', value: 3000, weight: 6, rare: false},
  hotTub: {name: 'Hot tub', value: 7500, weight: 3, rare: false},
  mower: {name: 'Lawn mower', value: 2000, weight: 7, rare: false},
  couch: {name: 'Couch', value: 2800, weight: 9, rare: false},
  knives: {name: 'Steak knives', value: 750, weight: 13, rare: false},
  car: {name: 'Car', value: 20000, weight: 1, rare: true},
  gift: {name: 'Mystery prize', value: 5000, weight: 0, rare: false},
} as const;

// Money pickups (before the PRIZES bonus).
export const MONEY_VALUES = {cash: 500, gold: 1500, geom: 65} as const;

// An ordinary enemy's drop: one roll, the first row whose cutoff is above it (69% of kills drop nothing).
export const ENEMY_DROPS = [
  [0.035, 'gun'], [0.056, 'shield'], [0.071, 'nuke'], [0.105, 'prize'], [0.15, 'gold'], [0.31, 'cash'],
] as const;

// Where items may lie, where supply drops land relative to a player, and their lifetimes in seconds.
export const PICKUP_AREA = {
  x: [100, 861], y: [103, 454], supplyX: [150, 815], supplyY: [135, 421], supplyDistance: [75, 140],
  ttl: 14, supplyTtl: 17,
} as const;

// Magnet reach by phase, pull speeds and touch radii.
export const PICKUP_REACH = {
  base: 55, bonusRoom: 69, jackpot: 210, pullSpeed: 285, jackpotPullSpeed: 420, touch: 22, vehicleTouch: 28,
} as const;

export const PICKUP_COLORS = {gold: '#ffd766', cyan: '#6ef1d2', pink: '#ff678d', geom: '#a5ff75'} as const;

// Pickups that are money or prizes (they count toward the PRIZES total on the end screen).
export const MONEY_TYPES = ['cash', 'gold', 'geom'] as const;
