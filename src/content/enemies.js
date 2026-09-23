import { X_NAMES, X_SPECS } from '../rooms/experiment/data.js';
import { G_NAMES, G_SPECS } from '../rooms/gauntlet/data.js';
import { GEO_SPECS } from '../rooms/geometry/data.js';
import { H_NAMES, H_SPECS } from '../rooms/halo/data.js';
import { R_NAMES, R_SPECS } from '../rooms/robotron/data.js';
import { T_NAMES, T_SPECS } from '../rooms/tilt/data.js';
/** @type {Record<string, number[]>} */
export const ENEMY_SPECS = {
  ...X_SPECS,
  ...H_SPECS,
  ...R_SPECS,
  ...T_SPECS,
  ...G_SPECS,
  ...GEO_SPECS,
  grunt: [1, 67, 11, 100],
  runner: [1, 114, 9, 150],
  gunner: [3, 53, 12, 300],
  tank: [9, 37, 18, 700],
  mine: [2, 37, 10, 200],
  jeep: [7, 92, 18, 700],
  helicopter: [8, 104, 18, 850],
  zombie: [2, 44, 11, 170],
  zrunner: [2, 96, 10, 240],
  zbrute: [6, 34, 14, 500],
};
/** @type {Record<string, string>} */
export const DEV_NAMES = {
  ...X_NAMES,
  ...H_NAMES,
  ...R_NAMES,
  ...T_NAMES,
  ...G_NAMES,
  grunt: 'Grunt',
  runner: 'Runner',
  gunner: 'Gunner',
  tank: 'Tank',
  mine: 'Mine',
  jeep: 'Jeep',
  helicopter: 'Helicopter',
  zombie: 'Zombie',
  zrunner: 'Zombie hunter',
  zbrute: 'Zombie brute',
  geoDiamond: 'Cyan diamond',
  geoWander: 'Purple wanderer',
  geoWeaver: 'Green weaver',
  geoSpinner: 'Pink splitter',
  geoShard: 'Pink shard',
  geoSnake: 'Yellow snake',
  geoRepulsor: 'Red repulsor',
  geoBlackhole: 'Black hole',
};
