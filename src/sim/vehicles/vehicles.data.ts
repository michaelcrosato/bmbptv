// Vehicles: jeeps, Hueys and tanks. Enemy hp, speed, radius and value repeat the enemy specs (enemies.data.ts); a
// boarded vehicle drives at `drive` units/s and fires `gun`. When an enemy vehicle is destroyed it explodes with
// radius `blast` and, 45% of the time, drops `drop`.
export const VEHICLE_STATS = {
  jeep: {label: 'JEEP', hp: 7, speed: 92, r: 18, value: 700, drive: 230, gun: 'rapid', drop: 'minigun', blast: 39},
  helicopter: {label: 'HUEY', hp: 8, speed: 104, r: 18, value: 850, drive: 285, gun: 'minigun', drop: 'minigun',
    blast: 43},
  tank: {label: 'TANK', hp: 9, speed: 37, r: 18, value: 700, drive: 185, gun: 'rocket', drop: 'rocket', blast: 39},
} as const;

export const VEHICLE_RULES = {
  gunDropChance: 0.45,   // a destroyed enemy vehicle drops its gun, else gold
  boardReach: 9,         // boarding distance beyond the two radii
  rideRadius: 18,        // a parked ride's radius (vehicle bodies share one size)
  crashRadius: 46,       // the explosion when a driven vehicle is destroyed or a ride's timer ends
  ramCooldown: 0.25,     // seconds before the same enemy can be rammed again
  footRadius: 10, driveRadius: 18,
  leaveFire: 0.16,       // gun cooldown after getting out
  ejectGrace: 2, leaveGrace: 1.5,
  warnAt: 5,             // seconds left when the driver is warned
} as const;

export const VEHICLE_COLORS = {cyan: '#6ef1d2', gold: '#ffd766', scrap: '#828879'} as const;
