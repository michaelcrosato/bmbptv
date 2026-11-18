// Robotron's tuning: the legacy rob.* keys (declared in robotron.data.ts), the room's first supply gun, per-type
// enemy values for its robots, and handles to shared Dev Mode keys the room reads.
import {defineTuning, type TuningDecl, type TuningKey} from '../../tuning/tuning-api.ts';
import {ROB_GUN_SPEC, ROB_SPECS, ROB_TUNING_SPECS} from './robotron.data.ts';

const ROB = defineTuning('rob', ROB_TUNING_SPECS);
const ROOM = defineTuning('room.robotron', ROB_GUN_SPEC);

// Dev Mode's group names for the robots (developer text; players see enemy.<type>.name).
const GROUPS: Readonly<Record<keyof typeof ROB_SPECS, string>> = {
  rGrunt: 'Robotron / Grunt', rHulk: 'Robotron / Indestructible Hulk', rSphere: 'Robotron / Spheroid',
  rEnforcer: 'Robotron / Enforcer', rBrain: 'Robotron / Brain', rProg: 'Robotron / Converted human',
  rQuark: 'Robotron / Quark', rTank: 'Robotron / Tank', rElectrode: 'Robotron / Electrode',
};

// Per-type values in Dev Mode's Enemies tab (enemy.<type>.hp/speed/radius/value; fire multipliers for shooters).
export interface RobTypeKeys {
  hp: TuningKey<number>; speed: TuningKey<number>; radius: TuningKey<number>; value: TuningKey<number>;
  frequency: TuningKey<number>; bulletSpeed: TuningKey<number>;
}
const SHOOTERS: readonly string[] = ['rEnforcer', 'rBrain', 'rTank'];
const typeKeys: Record<string, RobTypeKeys> = {};
const typeDecls: TuningDecl[] = [];
for (const type of Object.keys(ROB_SPECS) as (keyof typeof ROB_SPECS)[]) {
  const [hp, speed, radius, value] = ROB_SPECS[type], group = GROUPS[type], when = 'New spawn', t = 'enemies';
  const base = defineTuning(`enemy.${type}`, {
    hp: {type: 'num', def: hp, min: 0.1, max: 5000, step: 0.1, unit: 'HP', label: 'Base health', tab: t, group, when},
    speed: {type: 'num', def: speed, min: 0, max: 600, step: 1, unit: 'units/s', label: 'Base movement speed', tab: t,
      group, when},
    radius: {type: 'num', def: radius, min: 3, max: 60, step: 1, unit: 'units', label: 'Collision radius', tab: t,
      group, when},
    value: {type: 'num', def: value, min: 0, max: 100000, step: 10, unit: 'points', label: 'Score per kill', tab: t,
      group, when},
  });
  const fire = defineTuning(`enemy.${type}`, {
    frequency: {type: 'num', def: 1, min: 0.1, max: 8, step: 0.1, unit: '×', label: 'Shot frequency multiplier',
      tab: t, group, when: 'Next attack'},
    bulletSpeed: {type: 'num', def: 1, min: 0.1, max: 4, step: 0.1, unit: '×', label: 'Shot speed multiplier', tab: t,
      group, when: 'New shot'},
  });
  typeKeys[type] = {...base.keys, ...fire.keys};
  typeDecls.push(...base.decls, ...(SHOOTERS.includes(type) ? fire.decls : []));
}
export const ROB_TYPE_KEYS: Readonly<Record<string, RobTypeKeys>> = typeKeys;

export const ROB_KEYS = ROB.keys;
export const ROB_GUN_KEY = ROOM.keys.gun;
export const ROB_TUNING_DECLS: readonly TuningDecl[] = [...ROB.decls, ...ROOM.decls, ...typeDecls];

// Shared Dev Mode values this room also reads. They are declared by their own slices; these handles only read them.
const flag = (key: string, def: boolean): TuningKey<boolean> => ({key, def});
const num = (key: string, def: number): TuningKey<number> => ({key, def});
export const ROB_SHARED = {
  enemyFire: flag('enemy.fire', true),
  enemyFrequency: num('enemy.frequency', 1),
  enemyBulletSpeed: num('enemy.bulletSpeed', 1),
  enemyHp: num('enemy.hp', 1),
  enemySpeed: num('enemy.speed', 1),
  freezeAI: flag('sim.freezeAI', false),
  spawnRate: num('spawn.rate', 1),
  spawnStop: flag('spawn.stop', false),
  supplies: flag('spawn.supplies', true),
  playerFireRate: num('player.fireRate', 1),
  infiniteAbility: flag('player.infiniteAbility', false),
  rocketBlast: num('weapon.rocket.blast', 61),
} as const;
