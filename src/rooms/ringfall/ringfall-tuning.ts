// Ringfall's tuning: the legacy halo.* keys as ringfall.* (declared in ringfall.data.ts), five values per gun
// (ringfall.weapon.<id>.damage/rate/reload/speed/mag, "Armory / <NAME>"), and the shared Dev Mode values it reads.
import {defineTuning, type TuningDecl, type TuningKey} from '../../tuning/tuning-api.ts';
import {RING_GUN_CHOICES, RING_GUNS, RING_SPECS, RING_TUNING} from './ringfall.data.ts';
import type {RingGunId} from './ringfall-state.ts';

const MAIN = defineTuning('ringfall', RING_TUNING);
export const RING_TUNE = MAIN.keys;

export type RingGunField = 'damage' | 'rate' | 'reload' | 'speed' | 'mag';
const FIELDS: readonly [RingGunField, string, number, number, number, string, string][] = [
  ['damage', 'Shot damage', 0.1, 200, 0.1, 'HP', 'Next shot'],
  ['rate', 'Fire interval', 0.04, 4, 0.01, 's', 'Next shot'],
  ['reload', 'Reload time', 0.1, 10, 0.05, 's', 'Next reload'],
  ['speed', 'Projectile speed', 100, 3000, 25, 'units/s', 'Next shot'],
  ['mag', 'Magazine size', 1, 200, 1, 'rounds', 'Next reload'],
];

const gunKeys = {} as Record<RingGunId, Record<RingGunField, TuningKey<number>>>;
const gunDecls: TuningDecl[] = [];
for (const id of Object.keys(RING_GUNS) as RingGunId[]) {
  const gun = RING_GUNS[id], keys = {} as Record<RingGunField, TuningKey<number>>;
  for (const [field, label, min, max, step, unit, when] of FIELDS) {
    const key = `ringfall.weapon.${id}.${field}`, def = gun[field];
    keys[field] = Object.freeze({key, def});
    if (field === 'speed' && !def) continue; // the sword fires no projectile
    gunDecls.push(Object.freeze({type: 'num', key, def, min, max, step, unit, when, label, tab: 'ringfall',
      group: `Armory / ${RING_GUN_CHOICES[id]}`,
      help: field === 'damage' ? 'Changes apply to the next shot or reload.' : ''}));
  }
  gunKeys[id] = keys;
}
export const RING_GUN_KEYS: Readonly<Record<RingGunId, Readonly<Record<RingGunField, TuningKey<number>>>>> = gunKeys;

// Shared Dev Mode values Ringfall reads; their own slices declare them.
const shared = <T extends number | boolean>(key: string, def: T): TuningKey<T> => Object.freeze({key, def});
export const RING_SHARED = {
  damage: shared('player.damage', 1), fireRate: shared('player.fireRate', 1), god: shared('player.god', false),
  infiniteAmmo: shared('player.infiniteWeapon', false), infiniteGrenades: shared('player.infiniteAbility', false),
  enemyFire: shared('enemy.fire', true), frequency: shared('enemy.frequency', 1),
  shotSpeed: shared('enemy.bulletSpeed', 1),
  spawnStop: shared('spawn.stop', false), spawnRate: shared('spawn.rate', 1), supplies: shared('spawn.supplies', true),
  freezeAI: shared('sim.freezeAI', false),
} as const;

// The per-type enemy editor (Dev Mode tab "enemies"): health, speed, radius and score like every enemy type, and
// the attack frequency and shot speed multipliers legacy read for these types but never offered.
const FOE_FIELDS: readonly [string, string, number, number, number, string, string][] = [
  ['hp', 'Base health', 0.1, 5000, 0.1, 'HP', 'New spawn'], ['speed', 'Base movement speed', 0, 600, 1, 'units/s',
    'New spawn'], ['radius', 'Collision radius', 3, 60, 1, 'units', 'New spawn'],
  ['value', 'Score per kill', 0, 100000, 10, 'points', 'New spawn'],
  ['frequency', 'Shot frequency multiplier', 0.1, 8, 0.1, '×', 'Next attack'],
  ['bulletSpeed', 'Shot speed multiplier', 0.1, 4, 0.1, '×', 'New shot'],
];
// Dev Mode's group names for the foes (developer text; players see enemy.<type>.name).
const FOE_GROUPS: Readonly<Record<keyof typeof RING_SPECS, string>> = {
  rfGrunt: 'Grunt / morale', rfElite: 'Elite / shield tactics', rfJackal: 'Jackal / directional shield',
  rfSniper: 'Jackal / beam rifle', rfHunter: 'Hunter / bonded pair', rfStalker: 'Elite / active camouflage',
  rfZealot: 'Zealot / Silent Judgment',
};
const foeDecls: TuningDecl[] = [];
for (const type of Object.keys(RING_SPECS) as (keyof typeof RING_SPECS)[]) {
  FOE_FIELDS.forEach(([field, label, min, max, step, unit, when], i) => {
    const def = i < 4 ? RING_SPECS[type][i] as number : 1;
    foeDecls.push(Object.freeze({type: 'num', key: `enemy.${type}.${field}`, def, min, max, step, unit, when, label,
      tab: 'enemies', group: FOE_GROUPS[type]}));
  });
}
// A Ringfall type's attack frequency and shot speed multipliers.
export function ringFoeKeys(type: string): {frequency: TuningKey<number>; bulletSpeed: TuningKey<number>} {
  return {frequency: {key: `enemy.${type}.frequency`, def: 1}, bulletSpeed: {key: `enemy.${type}.bulletSpeed`, def: 1}};
}

export const RING_TUNING_DECLS: readonly TuningDecl[] = [...MAIN.decls, ...gunDecls, ...foeDecls];
