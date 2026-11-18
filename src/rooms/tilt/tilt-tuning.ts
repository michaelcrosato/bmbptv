// TILT tuning: the room's own declarations (tilt.*), the shared-name keys it declares so Dev Mode can set them
// (room.tilt.gun, room.coinreturn.bonus, enemy.<table type>.*), and handles to shared keys other slices declare.
import {defineTuning, type TuningDecl, type TuningKey} from '../../tuning/tuning-api.ts';
import {
  COIN_RETURN_SPEC, TILT_GUN_SPEC, TILT_SHOOTERS, TILT_SPECS, TILT_TUNING_SPECS,
} from './tilt.data.ts';

const OWN = defineTuning('tilt', TILT_TUNING_SPECS);
const GUN = defineTuning('room.tilt', TILT_GUN_SPEC);
const COIN_RETURN = defineTuning('room.coinreturn', COIN_RETURN_SPEC);

// Dev Mode's group names for the table's enemies (developer text; players see enemy.<type>.name).
const GROUPS = {tMite: 'Coil mite', tSentry: 'Bank-shot sentry', tThief: 'Ball thief', tEngine: 'The Tilt Engine'};

// Per-type values in Dev Mode's Enemies tab (enemy.<type>.hp/speed/radius/value, and fire multipliers for shooters).
// The shared enemy code reads them by these names.
function typeDecls(type: keyof typeof TILT_SPECS): readonly TuningDecl[] {
  const [hp, speed, radius, value] = TILT_SPECS[type], group = GROUPS[type], tab = 'enemies', when = 'New spawn';
  const base = defineTuning(`enemy.${type}`, {
    hp: {type: 'num', def: hp, min: 0.1, max: 5000, step: 0.1, unit: 'HP', label: 'Base health', tab, group, when},
    speed: {type: 'num', def: speed, min: 0, max: 600, step: 1, unit: 'units/s', label: 'Base movement speed', tab,
      group, when},
    radius: {type: 'num', def: radius, min: 3, max: 60, step: 1, unit: 'units', label: 'Collision radius', tab, group,
      when},
    value: {type: 'num', def: value, min: 0, max: 100000, step: 10, unit: 'points', label: 'Score per kill', tab, group,
      when},
  }).decls;
  if (!(TILT_SHOOTERS as readonly string[]).includes(type)) return base;
  return [...base, ...defineTuning(`enemy.${type}`, {
    frequency: {type: 'num', def: 1, min: 0.1, max: 8, step: 0.1, unit: '×', label: 'Shot frequency multiplier', tab,
      group, when: 'Next attack'},
    bulletSpeed: {type: 'num', def: 1, min: 0.1, max: 4, step: 0.1, unit: '×', label: 'Shot speed multiplier', tab,
      group, when: 'New shot'},
  }).decls];
}

export const TILT_KEYS = OWN.keys;
export const TILT_TUNING_DECLS: readonly TuningDecl[] = [...OWN.decls, ...GUN.decls, ...COIN_RETURN.decls,
  ...(Object.keys(TILT_SPECS) as (keyof typeof TILT_SPECS)[]).flatMap(typeDecls)];

const num = (key: string, def = 1): TuningKey<number> => ({key, def});
const flag = (key: string, def: boolean): TuningKey<boolean> => ({key, def});
// Shared keys (Dev Mode helpers, arrival pacing, enemy fire); read here, declared by their owners.
export const TILT_SHARED = {
  gun: GUN.keys.gun,
  stop: flag('spawn.stop', false), freezeAI: flag('sim.freezeAI', false), rate: num('spawn.rate'),
  freezeClock: flag('spawn.freezeClock', false), supplies: flag('spawn.supplies', true),
  hazards: flag('spawn.hazards', true), fire: flag('enemy.fire', true),
  frequency: num('enemy.frequency'), bulletSpeed: num('enemy.bulletSpeed'),
  sentryFrequency: num('enemy.tSentry.frequency'), sentryBulletSpeed: num('enemy.tSentry.bulletSpeed'),
  engineFrequency: num('enemy.tEngine.frequency'), engineBulletSpeed: num('enemy.tEngine.bulletSpeed'),
};
