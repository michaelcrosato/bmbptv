// Tuning for vehicles: boarding odds, life, armor, entry protection, the claim window and ramming. Keys and defaults
// match the legacy Dev Mode (vehicle.*); claimTime and ramDamage are new names for old constants. Drive speeds
// (vehicle.<type>.drive) are declared with player movement (sim/players).
import {defineTuning} from '../../tuning/tuning-api.ts';

const TAB = 'player', GROUP = 'Vehicles';
const V = defineTuning('vehicle', {
  chance: {type: 'num', def: 0.10, min: 0, max: 1, step: 0.05, unit: '0–1', label: 'Boarding chance', tab: TAB,
    group: GROUP, when: 'Next roll'},
  band: {type: 'num', def: 2, min: 1, max: 20, step: 1, unit: 'HP', label: 'Boarding health threshold', tab: TAB,
    group: GROUP, when: 'Next hit'},
  time: {type: 'num', def: 20, min: 1, max: 600, step: 1, unit: 's', label: 'Vehicle life', tab: TAB, group: GROUP,
    when: 'Next board', help: 'How long a boarded vehicle lasts (20 s by default).'},
  armor: {type: 'num', def: 3, min: 1, max: 20, step: 1, unit: 'hits', label: 'Vehicle armor hits', tab: TAB,
    group: GROUP, when: 'Next board'},
  entryProtection: {type: 'num', def: 1.5, min: 0, max: 30, step: 0.1, unit: 's',
    label: 'Vehicle entry invulnerability', tab: TAB, group: GROUP, when: 'Next board',
    help: 'Damage cannot use armor during this time. The vehicle life timer continues.'},
  freezeTimer: {type: 'check', def: false, label: 'Vehicle timer does not decrease', tab: TAB, group: GROUP},
  claimTime: {type: 'num', def: 14, min: 1, max: 120, step: 1, unit: 's', label: 'Boarding window', tab: TAB,
    group: GROUP, when: 'Next vehicle', help: 'How long a vehicle with the keys inside waits to be boarded.'},
  ramDamage: {type: 'num', def: 2.5, min: 0, max: 100, step: 0.5, unit: 'HP', label: 'Ram damage', tab: TAB,
    group: GROUP, help: 'Damage a driven jeep or tank deals to an enemy it runs into (times the damage bonus).'},
});

export const VEHICLE_KEYS = V.keys;
export const VEHICLE_TUNING = V.decls;
