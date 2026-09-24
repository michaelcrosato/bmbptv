// Perk tuning: the wipe pocket, the thrown gun, Pull and the Tactical Roll. Legacy Dev Mode key names and defaults;
// the roll's three values were fixed constants in the legacy game and are tunable here.
import {defineTuning} from '../../tuning/tuning-api.ts';

const TAB = 'player';
const A = 'A · Wipe Pocket', B = 'B · Two-Gun Act', C = 'C · Pull', H = 'H · Tactical Roll';

export const PERK_TUNING = defineTuning('ability', {
  wipeCapacity: {type: 'num', def: 1, min: 1, max: 10, step: 1, unit: 'wipes', label: 'Wipe capacity', tab: TAB,
    group: A},
  wipeCooldown: {type: 'num', def: 0.8, min: 0, max: 30, step: 0.1, unit: 's', label: 'Time between wipes', tab: TAB,
    group: A, when: 'next use'},
  wipeDamage: {type: 'num', def: 30, min: 0, max: 10000, step: 1, unit: 'HP', label: 'Wipe damage to enemies',
    tab: TAB, group: A, help: 'Multiplied by the team health scale, so a wipe hits as hard in co-op as in solo.'},
  wipeBossDamage: {type: 'num', def: 95, min: 0, max: 10000, step: 1, unit: 'HP', label: 'Wipe damage to the House',
    tab: TAB, group: A},
  wipeProtection: {type: 'num', def: 1.1, min: 0, max: 30, step: 0.1, unit: 's', label: 'Protection after a wipe',
    tab: TAB, group: A},
  throwDamage: {type: 'num', def: 9, min: 0, max: 1000, step: 0.5, unit: 'HP', label: 'Thrown weapon damage',
    tab: TAB, group: B},
  throwSpeed: {type: 'num', def: 520, min: 20, max: 1600, step: 10, unit: 'units/s', label: 'Thrown weapon speed',
    tab: TAB, group: B},
  throwLife: {type: 'num', def: 0.95, min: 0.1, max: 5, step: 0.05, unit: 's', label: 'Thrown weapon flight time',
    tab: TAB, group: B},
  pullCooldown: {type: 'num', def: 10, min: 0, max: 120, step: 0.5, unit: 's', label: 'Pull cooldown', tab: TAB,
    group: C},
  pullRange: {type: 'num', def: 71.25, min: 5, max: 1200, step: 5, unit: 'units', label: 'Pull range', tab: TAB,
    group: C, help: 'The reach beside the plain 55-unit magnet. It grows with the magnet: PULL RANGE gifts, prize ' +
      'rooms, the jackpot and the attraction multiplier.'},
  pullFlash: {type: 'num', def: 0.16, min: 0.05, max: 1, step: 0.01, unit: 's', label: 'Pull flash time', tab: TAB,
    group: C},
  rollTime: {type: 'num', def: 0.38, min: 0.1, max: 2, step: 0.01, unit: 's', label: 'Roll time', tab: TAB, group: H},
  rollCooldown: {type: 'num', def: 3, min: 0, max: 30, step: 0.1, unit: 's', label: 'Roll cooldown', tab: TAB,
    group: H},
  rollSpeed: {type: 'num', def: 560, min: 100, max: 1600, step: 10, unit: 'units/s', label: 'Roll speed', tab: TAB,
    group: H},
});
export const PERK_KEYS = PERK_TUNING.keys;
