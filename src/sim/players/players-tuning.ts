// Player tuning: movement, damage and fire-rate multipliers, protection times, Dev Mode test switches, vehicle drive
// speeds and touch aim assist. Key names and defaults are the legacy Dev Mode ones where the legacy game had them.
import {defineTuning, type TuningDecl} from '../../tuning/tuning-api.ts';

const TAB = 'player';

export const PLAYER_TUNING = defineTuning('player', {
  speed: {type: 'num', def: 205, min: 20, max: 650, step: 5, unit: 'units/s', label: 'Movement speed', tab: TAB,
    group: 'Player settings'},
  damage: {type: 'num', def: 1, min: 0, max: 20, step: 0.1, unit: 'x', label: 'Weapon damage multiplier', tab: TAB,
    group: 'Player settings'},
  fireRate: {type: 'num', def: 1, min: 0.1, max: 8, step: 0.1, unit: 'x', label: 'Weapon fire frequency', tab: TAB,
    group: 'Player settings'},
  respawnInvuln: {type: 'num', def: 3.8, min: 0, max: 30, step: 0.1, unit: 's',
    label: 'Invulnerability after a life is lost', tab: TAB, group: 'Player settings'},
  god: {type: 'check', def: false, label: 'Invulnerable player', tab: 'quick', group: 'Test controls'},
  infiniteWeapon: {type: 'check', def: false, label: 'Weapon timers do not decrease', tab: 'quick',
    group: 'Test controls'},
  infiniteAbility: {type: 'check', def: false, label: 'Unlimited wipes and no pull cooldown', tab: 'quick',
    group: 'Test controls'},
  assistRange: {type: 'num', def: 760, min: 100, max: 2000, step: 10, unit: 'units', label: 'Touch aim assist range',
    tab: TAB, group: 'Touch aim assist', help: 'Auto-aim ignores targets farther than this.'},
  assistCone: {type: 'num', def: 0.23, min: 0.02, max: 1, step: 0.01, unit: 'rad', label: 'Touch aim assist cone',
    tab: TAB, group: 'Touch aim assist', help: 'The aim stick only snaps to targets this close to where it points.'},
  assistPull: {type: 'num', def: 0.65, min: 0, max: 1, step: 0.05, unit: 'x', label: 'Touch aim assist pull',
    tab: TAB, group: 'Touch aim assist', help: 'How far the aim turns toward the target (the minigun always snaps).'},
});
export const PLAYER_KEYS = PLAYER_TUNING.keys;

export const PROTECTION_TUNING = defineTuning('pickup', {
  invulnerabilitySeconds: {type: 'num', def: 6, min: 0, max: 120, step: 0.5, unit: 's',
    label: 'Invulnerability pickup duration', tab: TAB, group: 'Invulnerability pickup', when: 'next pickup'},
});
export const PROTECTION_KEYS = PROTECTION_TUNING.keys;

export const DRIVE_TUNING = defineTuning('vehicle', {
  'jeep.drive': {type: 'num', def: 230, min: 20, max: 650, step: 5, unit: 'units/s', label: 'JEEP drive speed',
    tab: TAB, group: 'Vehicles'},
  'helicopter.drive': {type: 'num', def: 285, min: 20, max: 650, step: 5, unit: 'units/s',
    label: 'HUEY drive speed', tab: TAB, group: 'Vehicles'},
  'tank.drive': {type: 'num', def: 185, min: 20, max: 650, step: 5, unit: 'units/s', label: 'TANK drive speed',
    tab: TAB, group: 'Vehicles'},
});
export const DRIVE_KEYS = {
  jeep: DRIVE_TUNING.keys['jeep.drive'], helicopter: DRIVE_TUNING.keys['helicopter.drive'],
  tank: DRIVE_TUNING.keys['tank.drive'],
};

export const PLAYERS_TUNING: readonly TuningDecl[] = [
  ...PLAYER_TUNING.decls, ...PROTECTION_TUNING.decls, ...DRIVE_TUNING.decls,
];
