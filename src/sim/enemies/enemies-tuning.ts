// Tuning for enemies: the legacy Dev Mode keys (enemy.*, sim.freezeAI) with their defaults. Per-type keys
// (enemy.<type>.hp/speed/radius/value, and frequency/bulletSpeed for shooters) are declared for the ordinary types;
// a plug-in room may declare the same names for its own types, and enemyTypeKeys reads them either way.
import {defineTuning, type TuningDecl, type TuningKey} from '../../tuning/tuning-api.ts';
import type {EnemySpec} from '../rooms/room-contract.ts';
import {ENEMY_SHOOTERS, ENEMY_SPECS} from './enemies.data.ts';

const TAB = 'enemies', ALL = 'All enemies';
const ENEMY_ALL = defineTuning('enemy', {
  fire: {type: 'check', def: true, label: 'Enemies can fire', tab: 'quick', group: 'Test controls',
    when: 'New attack', help: 'Shots already in flight remain.'},
  hp: {type: 'num', def: 1, min: 0.1, max: 20, step: 0.1, unit: '×', label: 'Health multiplier', tab: TAB,
    group: ALL, when: 'New spawn'},
  speed: {type: 'num', def: 1, min: 0, max: 5, step: 0.1, unit: '×', label: 'Movement speed multiplier', tab: TAB,
    group: ALL, when: 'New spawn'},
  frequency: {type: 'num', def: 1, min: 0.1, max: 8, step: 0.1, unit: '×', label: 'Shot frequency multiplier',
    tab: TAB, group: ALL, when: 'Next attack'},
  bulletSpeed: {type: 'num', def: 1, min: 0.1, max: 5, step: 0.1, unit: '×', label: 'Enemy shot speed multiplier',
    tab: TAB, group: ALL, when: 'New shot'},
});
const SIM_AI = defineTuning('sim', {
  freezeAI: {type: 'check', def: false, label: 'Freeze enemy and boss behavior', tab: 'quick',
    group: 'Test controls', when: 'Live', help: 'Existing shots and effects continue.'},
});

export const ENEMY_KEYS = {...ENEMY_ALL.keys, freezeAI: SIM_AI.keys.freezeAI};

function typeDecls(type: keyof typeof ENEMY_SPECS): readonly TuningDecl[] {
  // The Dev Mode group enemy:<type> shows the enemy's name (its line).
  const [hp, speed, radius, value] = ENEMY_SPECS[type], group = `enemy:${type}`, when = 'New spawn';
  const base = defineTuning(`enemy.${type}`, {
    hp: {type: 'num', def: hp, min: 0.1, max: 5000, step: 0.1, unit: 'HP', label: 'Base health', tab: TAB, group,
      when},
    speed: {type: 'num', def: speed, min: 0, max: 600, step: 1, unit: 'units/s', label: 'Base movement speed',
      tab: TAB, group, when},
    radius: {type: 'num', def: radius, min: 3, max: 60, step: 1, unit: 'units', label: 'Collision radius', tab: TAB,
      group, when},
    value: {type: 'num', def: value, min: 0, max: 100000, step: 10, unit: 'points', label: 'Score per kill',
      tab: TAB, group, when},
  }).decls;
  if (!(type in ENEMY_SHOOTERS)) return base;
  return [...base, ...defineTuning(`enemy.${type}`, {
    frequency: {type: 'num', def: 1, min: 0.1, max: 8, step: 0.1, unit: '×', label: 'Shot frequency multiplier',
      tab: TAB, group, when: 'Next attack'},
    bulletSpeed: {type: 'num', def: 1, min: 0.1, max: 4, step: 0.1, unit: '×', label: 'Shot speed multiplier',
      tab: TAB, group, when: 'New shot'},
  }).decls];
}

export const ENEMY_TUNING: readonly TuningDecl[] = [...ENEMY_ALL.decls, ...SIM_AI.decls,
  ...(Object.keys(ENEMY_SPECS) as (keyof typeof ENEMY_SPECS)[]).flatMap(typeDecls)];

export interface EnemyTypeKeys {
  hp: TuningKey<number>; speed: TuningKey<number>; radius: TuningKey<number>; value: TuningKey<number>;
  frequency: TuningKey<number>; bulletSpeed: TuningKey<number>;
}

// Typed handles for one enemy type's values, defaulting to its spec. A plain lookup table of handles, not state.
const typeKeyTable: Record<string, EnemyTypeKeys> = {};
export function enemyTypeKeys(type: string, spec: EnemySpec): EnemyTypeKeys {
  const known = typeKeyTable[type];
  if (known) return known;
  const k = (name: string, def: number): TuningKey<number> => Object.freeze({key: `enemy.${type}.${name}`, def});
  const keys: EnemyTypeKeys = {hp: k('hp', spec[0]), speed: k('speed', spec[1]), radius: k('radius', spec[2]),
    value: k('value', spec[3]), frequency: k('frequency', 1), bulletSpeed: k('bulletSpeed', 1)};
  typeKeyTable[type] = keys;
  return keys;
}
