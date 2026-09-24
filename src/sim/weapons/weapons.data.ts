// The guns. rate: seconds between shots; damage: per hit before bonuses. Special weapons last BASE_SECONDS
// (plus the Gun Time bonus) and then fall back to the blaster.
export const WEAPON_TABLE = {
  blaster: {name: 'BLASTER', color: '#6ef1d2', rate: 0.105, damage: 1},
  minigun: {name: 'MINIGUN', color: '#f5eca0', rate: 0.042, damage: 1.12},
  flame: {name: 'FLAME THROWER', color: '#ff9956', rate: 0.075, damage: 0.62},
  spread: {name: 'SPREAD SHOT', color: '#ffd766', rate: 0.18, damage: 1},
  rocket: {name: 'ROCKETS', color: '#ff9d62', rate: 0.24, damage: 5.5},
  laser: {name: 'LASER', color: '#90e7fa', rate: 0.073, damage: 1.6},
  rapid: {name: 'RAPID FIRE', color: '#ff678d', rate: 0.052, damage: 1},
} as const;

export const FLAME_EXTRA = {bossDamage: 0.95, burnDamage: 2.4};
export const BASE_WEAPON_SECONDS = 7;
export const GUN_DROPS = ['spread', 'rapid', 'rocket', 'laser', 'minigun', 'flame'] as const;
