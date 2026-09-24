// Tuning for kill credit: how long the kill chain waits for the next kill, and its cash multiplier.
import {defineTuning} from '../../tuning/tuning-api.ts';

const CHAIN = defineTuning('combat', {
  chainWindow: {type: 'num', def: 2.4, min: 0.2, max: 30, step: 0.1, unit: 's', label: 'Kill chain window',
    tab: 'player', group: 'Score', help: 'Seconds after a kill in which the next kill keeps the chain going.'},
  chainStep: {type: 'num', def: 10, min: 1, max: 100, step: 1, unit: 'kills', label: 'Kills per multiplier step',
    tab: 'player', group: 'Score', help: 'Every this many chained kills raise the cash multiplier by one.'},
  maxMultiplier: {type: 'num', def: 5, min: 1, max: 20, step: 1, unit: '×', label: 'Highest cash multiplier',
    tab: 'player', group: 'Score'},
});

export const COMBAT_KEYS = CHAIN.keys;
export const COMBAT_TUNING = CHAIN.decls;
