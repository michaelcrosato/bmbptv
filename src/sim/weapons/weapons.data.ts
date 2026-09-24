// The guns. rate: seconds between shots; damage: per hit before bonuses. The contestant's own guns (the blaster,
// named HANDGUN, the shotgun, SMG and rifle) never run out; special weapons last BASE_WEAPON_SECONDS (plus the Gun
// Time bonus) and then fall back to the contestant's gun. short: the HUD name when Triple Threat lists slots.
// speed and life: projectile guns only (the minigun is a ray, the flame thrower a cone).
export const WEAPON_TABLE = {
  blaster: {name: 'HANDGUN', short: 'HANDGUN', color: '#6ef1d2', rate: 0.105, damage: 1, speed: 680, life: 1.7,
    sound: 'shot', group: 'Handgun'},
  shotgun: {name: 'SHOTGUN', short: 'SHOTGUN', color: '#ffc36b', rate: 0.42, damage: 0.9, speed: 620, life: 0.45,
    sound: 'shot', group: 'Shotgun'},
  smg: {name: 'SMG', short: 'SMG', color: '#b6f36b', rate: 0.06, damage: 0.55, speed: 700, life: 1,
    sound: 'shot', group: 'SMG'},
  rifle: {name: 'RIFLE', short: 'RIFLE', color: '#c9b6ff', rate: 0.32, damage: 3.2, speed: 1100, life: 1.7,
    sound: 'laser', group: 'Rifle'},
  minigun: {name: 'MINIGUN', short: 'MINIGUN', color: '#f5eca0', rate: 0.042, damage: 1.12, speed: 0, life: 0,
    sound: 'minigun', group: 'Minigun'},
  flame: {name: 'FLAME THROWER', short: 'FLAME', color: '#ff9956', rate: 0.075, damage: 0.62, speed: 0, life: 0,
    sound: 'flame', group: 'Flame thrower'},
  spread: {name: 'SPREAD SHOT', short: 'SPREAD', color: '#ffd766', rate: 0.18, damage: 1, speed: 680, life: 1.7,
    sound: 'shot', group: 'Spread shot'},
  rocket: {name: 'ROCKETS', short: 'ROCKETS', color: '#ff9d62', rate: 0.24, damage: 5.5, speed: 410, life: 1.7,
    sound: 'rocket', group: 'Rockets'},
  laser: {name: 'LASER', short: 'LASER', color: '#90e7fa', rate: 0.073, damage: 1.6, speed: 880, life: 1.7,
    sound: 'laser', group: 'Laser'},
  rapid: {name: 'RAPID FIRE', short: 'RAPID', color: '#ff678d', rate: 0.052, damage: 1, speed: 680, life: 1.7,
    sound: 'shot', group: 'Rapid fire'},
} as const;

export const FLAME_EXTRA = {bossDamage: 0.95, burnDamage: 2.4, range: 172, angle: 0.34, burn: 1.65};
export const BASE_WEAPON_SECONDS = 7;
export const GUN_DROPS = ['spread', 'rapid', 'rocket', 'laser', 'minigun', 'flame'] as const;
export const BASE_GUNS = ['blaster', 'shotgun', 'smg', 'rifle'] as const;
export const PROJECTILE_GUNS = ['blaster', 'shotgun', 'smg', 'rifle', 'spread', 'rocket', 'laser', 'rapid'] as const;
// The base guns' patterns: shotgun pellets and their half angle; SMG jitter; rifle shots pass through one enemy.
export const BASE_GUN_PATTERN = {pellets: 6, halfAngle: 0.3, smgJitter: 0.07, riflePierce: 1} as const;

// Where shots leave the gun, in units along the aim from the player's centre.
export const MUZZLE = {bullet: 19, flame: 22, flash: 26, tracer: 19};
export const BULLET_RADIUS = {rocket: 5, laser: 3, other: 3};

// Spark and tracer colours of the minigun ray.
export const RAY_COLORS = {hit: '#fff2b0', miss: '#e6cc80', tracer: '#f6e3a0'};

// HUD and floating-text words.
export const WEAPON_TEXT = {
  refreshed: ' REFRESHED', added: ' ADDED', stored: ' STORED', level: ' / LV ',
  tripleCaption: ' of 3 specials. Each lasts ', seconds: ' seconds.', noLimit: ' / No time limit.',
  maxLevel: 'Maximum upgrade.', upgrade: 'Collect it again to upgrade.',
  storedCaption: ' stored. Press Space to throw your equipped special and swap.',
  reserve: ' RESTOCKED', reserveCaption: ' in reserve is back to full time. Press Space to throw and swap.',
  movedIn: ' moved from inventory.', infinite: ' ∞', jammed: ' JAMMED / PRESS ANY BUTTON ×',
  switched: 'E: NEXT GUN', jamCaption: 'Your gun jammed! Press any button three times.', unjammed: 'UNJAMMED',
};
