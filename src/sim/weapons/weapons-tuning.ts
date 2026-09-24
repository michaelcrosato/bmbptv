// Weapon tuning: every gun's cadence and damage, special-weapon time, shot speed and life, and the per-gun extras.
// Key names and defaults are the legacy Dev Mode ones (weapon.<id>.interval, weapon.flame.range...).
import {defineTuning, type TuningDecl} from '../../tuning/tuning-api.ts';
import type {SpecialWeaponId, WeaponId} from '../world/world-types.ts';
import {BASE_WEAPON_SECONDS, FLAME_EXTRA, type PROJECTILE_GUNS, WEAPON_TABLE} from './weapons.data.ts';

const TAB = 'weapons';

function gunGroup(id: WeaponId) {
  const w = WEAPON_TABLE[id], group = w.group;
  return defineTuning(`weapon.${id}`, {
    interval: {type: 'num', def: w.rate, min: 0.02, max: 3, step: 0.001, unit: 's', label: 'Time between shots',
      tab: TAB, group},
    baseDamage: {type: 'num', def: w.damage, min: 0, max: 200, step: 0.01, unit: 'HP', label: 'Base damage',
      tab: TAB, group},
    damage: {type: 'num', def: 1, min: 0, max: 20, step: 0.1, unit: 'x', label: 'Damage multiplier', tab: TAB, group},
  });
}

function timeGroup(id: SpecialWeaponId) {
  return defineTuning(`weapon.${id}`, {
    seconds: {type: 'num', def: BASE_WEAPON_SECONDS, min: 0.1, max: 600, step: 0.5, unit: 's',
      label: 'Time per pickup', tab: TAB, group: WEAPON_TABLE[id].group},
  });
}

function shotGroup(id: (typeof PROJECTILE_GUNS)[number]) {
  const w = WEAPON_TABLE[id], group = w.group;
  return defineTuning(`weapon.${id}`, {
    speed: {type: 'num', def: w.speed, min: 40, max: 1800, step: 10, unit: 'units/s', label: 'Shot speed',
      tab: TAB, group},
    life: {type: 'num', def: w.life, min: 0.1, max: 8, step: 0.1, unit: 's', label: 'Shot flight time', tab: TAB,
      group},
  });
}

export const GUN_TUNING = {
  blaster: gunGroup('blaster'), shotgun: gunGroup('shotgun'), smg: gunGroup('smg'), rifle: gunGroup('rifle'),
  minigun: gunGroup('minigun'), flame: gunGroup('flame'), spread: gunGroup('spread'), rocket: gunGroup('rocket'),
  laser: gunGroup('laser'), rapid: gunGroup('rapid'),
};
export const GUN_TIME_TUNING = {
  minigun: timeGroup('minigun'), flame: timeGroup('flame'), spread: timeGroup('spread'), rocket: timeGroup('rocket'),
  laser: timeGroup('laser'), rapid: timeGroup('rapid'),
};
export const SHOT_TUNING = {
  blaster: shotGroup('blaster'), shotgun: shotGroup('shotgun'), smg: shotGroup('smg'), rifle: shotGroup('rifle'),
  spread: shotGroup('spread'), rocket: shotGroup('rocket'), laser: shotGroup('laser'), rapid: shotGroup('rapid'),
};

export const WEAPON_EXTRA_TUNING = defineTuning('weapon', {
  durationScale: {type: 'num', def: 1, min: 0.1, max: 20, step: 0.1, unit: 'x', label: 'Special weapon duration',
    tab: TAB, group: 'All weapons'},
  'spread.pellets': {type: 'num', def: 5, min: 1, max: 15, step: 1, label: 'Shots per burst', tab: TAB,
    group: 'Spread shot'},
  'spread.angle': {type: 'num', def: 0.26, min: 0, max: 1.5, step: 0.01, unit: 'rad', label: 'Half spread angle',
    tab: TAB, group: 'Spread shot'},
  'rocket.blast': {type: 'num', def: 61, min: 5, max: 240, step: 1, unit: 'units', label: 'Explosion damage radius',
    tab: TAB, group: 'Rockets'},
  'laser.pierce': {type: 'check', def: true, label: 'Shots pass through enemies', tab: TAB, group: 'Laser'},
  'minigun.range': {type: 'num', def: 0, min: 0, max: 3000, step: 10, unit: 'units',
    label: 'Ray length (0 = full arena)', tab: TAB, group: 'Minigun'},
  'flame.range': {type: 'num', def: FLAME_EXTRA.range, min: 20, max: 500, step: 5, unit: 'units',
    label: 'Flame range', tab: TAB, group: 'Flame thrower'},
  'flame.angle': {type: 'num', def: FLAME_EXTRA.angle, min: 0.05, max: 1.4, step: 0.01, unit: 'rad',
    label: 'Half cone angle', tab: TAB, group: 'Flame thrower'},
  'flame.burn': {type: 'num', def: FLAME_EXTRA.burn, min: 0, max: 15, step: 0.05, unit: 's', label: 'Burn duration',
    tab: TAB, group: 'Flame thrower'},
  'flame.burnDamage': {type: 'num', def: FLAME_EXTRA.burnDamage, min: 0, max: 200, step: 0.1, unit: 'HP/s',
    label: 'Base burn damage', tab: TAB, group: 'Flame thrower'},
  'flame.burnPower': {type: 'num', def: 1, min: 0, max: 10, step: 0.1, unit: 'x', label: 'Burn damage multiplier',
    tab: TAB, group: 'Flame thrower'},
  'flame.bossDamage': {type: 'num', def: FLAME_EXTRA.bossDamage, min: 0, max: 200, step: 0.01, unit: 'HP',
    label: 'Base damage to the House', tab: TAB, group: 'Flame thrower'},
});
export const WEAPON_KEYS = WEAPON_EXTRA_TUNING.keys;

export const WEAPON_TUNING: readonly TuningDecl[] = [
  ...WEAPON_EXTRA_TUNING.decls,
  ...Object.values(GUN_TUNING).flatMap(g => g.decls),
  ...Object.values(GUN_TIME_TUNING).flatMap(g => g.decls),
  ...Object.values(SHOT_TUNING).flatMap(g => g.decls),
];
