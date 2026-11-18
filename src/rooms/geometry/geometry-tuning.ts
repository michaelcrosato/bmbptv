// Wars of Geometry's tuning: enemy behaviour (geo.*), the neon effects (fx.*, read by the view through the room
// state) and the room's arrivals (room.geometry.*). Legacy key names, so Dev Mode values carry over.
import {DEV_DOOR_CHOICES, DEV_MIX_CHOICES} from '../../content/content-api.ts';
import type {WeaponId} from '../../sim/sim-api.ts';
import {defineTuning, type TuningDecl, type TuningKey} from '../../tuning/tuning-api.ts';
import {GEO_FX_SPECS, GEO_GUNS, GEO_ROOM_SPECS, GEO_TUNING_SPECS} from './geometry.data.ts';

export const GEO_TUNE = defineTuning('geo', GEO_TUNING_SPECS);
export const GEO_FX_TUNE = defineTuning('fx', GEO_FX_SPECS);
export const GEO_ROOM_TUNE = defineTuning('room.geometry', GEO_ROOM_SPECS);

// The room's choice lists (Dev Mode rooms tab, developer text): its own shapes join the shared mix choices; the first
// supply gun.
const GROUP = {tab: 'rooms', group: 'WARS OF GEOMETRY'} as const;
const SHAPES = {
  geoDiamond: 'Cyan diamond', geoWander: 'Purple wanderer', geoWeaver: 'Green weaver', geoSpinner: 'Pink splitter',
  geoShard: 'Pink shard', geoSnake: 'Yellow snake', geoRepulsor: 'Red repulsor', geoBlackhole: 'Black hole',
};
const GUN_CHOICES: Record<string, string> = Object.fromEntries((['blaster', ...GEO_GUNS] as WeaponId[])
  .map(id => [id, id.toUpperCase()]));
export const GEO_CHOICE_TUNE = defineTuning('room.geometry', {
  mix: {type: 'select', def: 'room', options: {...DEV_MIX_CHOICES, ...SHAPES}, label: 'Enemy mix',
    when: 'Next spawn', help: 'One enemy type instead of the room\'s own mix.', ...GROUP},
  doors: {type: 'select', def: 'original', options: DEV_DOOR_CHOICES, label: 'Arrival doors', when: 'Next group',
    help: 'Which walls arrivals form along.', ...GROUP},
  gun: {type: 'select', def: 'spread', options: GUN_CHOICES, label: 'First weapon supply', when: 'Restart room',
    ...GROUP},
});

// Shared arrival and effect switches, declared by the shared code; the room reads them when they exist.
const num = (key: string, def: number): TuningKey<number> => ({key, def});
const check = (key: string, def: boolean): TuningKey<boolean> => ({key, def});
export const GEO_SHARED_TUNE = {
  rate: num('spawn.rate', 1),                 // arrival pace multiplier
  stop: check('spawn.stop', false),           // no more arrivals
  freeze: check('spawn.freezeClock', false),  // the arrival clock stands still
  surge: check('spawn.surge', true),          // surge windows raise the target
  supplies: check('spawn.supplies', true),    // weapon supply drops
  warning: num('spawn.warning', 0.5),         // seconds a group is marked before it appears
  override: {key: 'spawn.override', def: 'room'} as TuningKey<string>, // a Dev Mode type instead of the room's mix
  enemySpeed: num('enemy.speed', 1),          // every enemy's speed multiplier (the repulsor's charge too)
};

export const GEO_TUNING: readonly TuningDecl[] = [...GEO_TUNE.decls, ...GEO_FX_TUNE.decls, ...GEO_ROOM_TUNE.decls,
  ...GEO_CHOICE_TUNE.decls];
