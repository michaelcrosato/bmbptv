// Tuning for pickups: the gold star's drop chance, shields and the magnet (legacy Dev Mode keys and defaults). The
// star's duration (pickup.invulnerabilitySeconds) is declared with player protection (sim/players).
import {defineTuning} from '../../tuning/tuning-api.ts';

const STAR = 'Invulnerability pickup';
const PICKUP = defineTuning('pickup', {
  invulnerabilityDrop: {type: 'num', def: 0.015, min: 0, max: 1, step: 0.005, unit: '0–1',
    label: 'Invulnerability drop chance', tab: 'player', group: STAR, when: 'Next defeat',
    help: '0.015 means a 1.5% chance per defeated enemy. This is separate from other drops. Wipes and chain ' +
      'reactions do not drop this item.'},
  pullSpeed: {type: 'num', def: 285, min: 20, max: 2000, step: 5, unit: 'units/s', label: 'Item pull speed',
    tab: 'player', group: 'Player settings',
    help: 'How fast items in magnet range fly to you (the jackpot is faster).'},
  pushSpeed: {type: 'num', def: 40, min: 0, max: 400, step: 5, unit: 'units/s', label: 'Negative pull push speed',
    tab: 'player', group: 'Player settings',
    help: 'With a Pull Range penalty of -25% or more, items near you drift away this fast (less for smaller ones).'},
});
const PLAYER = defineTuning('player', {
  magnet: {type: 'num', def: 1, min: 0, max: 10, step: 0.1, unit: '×', label: 'Prize attraction range multiplier',
    tab: 'player', group: 'Player settings'},
  shieldSeconds: {type: 'num', def: 12, min: 0, max: 600, step: 0.5, unit: 's', label: 'Shield pickup duration',
    tab: 'player', group: 'Player settings', when: 'Next pickup'},
});

export const PICKUP_KEYS = {...PICKUP.keys, ...PLAYER.keys};
export const PICKUP_TUNING = [...PICKUP.decls, ...PLAYER.decls];
