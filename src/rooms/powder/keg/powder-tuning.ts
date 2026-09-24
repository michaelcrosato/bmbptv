// Powder Keg's tuning: the kit's standard keys (powder.*, room.powder.gun) and the room's own (Dev Mode tab
// "powder"). Values are the legacy ones.
import {prizeRoomTuning} from '../../../sim/sim-api.ts';
import {defineTuning, type TuningDecl} from '../../../tuning/tuning-api.ts';
import {kitTuning} from '../../kit/kit-api.ts';
import {FUSEBOX_ENTRY} from '../powder.data.ts';

const group = 'Powder Keg';
const g = {tab: 'powder', group};

const KIT = kitTuning('powder', group, 'rapid');

const OWN = defineTuning('powder', {
  fuse: {type: 'num', def: 2.2, min: 0.3, max: 8, step: 0.1, unit: 's', label: 'Player bomb fuse', ...g},
  enemyFuse: {type: 'num', def: 1.7, min: 0.3, max: 8, step: 0.1, unit: 's', label: 'Enemy bomb fuse', ...g},
  ownBombs: {type: 'num', def: 3, min: 1, max: 8, step: 1, unit: 'bombs', label: 'Bombs each player may have lit',
    ...g},
  reach: {type: 'num', def: 5, min: 1, max: 16, step: 1, unit: 'cells', label: 'Blast reach', ...g},
  blastDamage: {type: 'num', def: 24, min: 1, max: 200, step: 1, unit: 'HP', label: 'Blast damage', ...g},
  armor: {type: 'num', def: 0.025, min: 0, max: 1, step: 0.005, unit: '×', label: 'Foreman damage from non-bombs',
    ...g},
  cooldown: {type: 'num', def: 0.45, min: 0, max: 5, step: 0.05, unit: 's', label: 'Bomb placing cooldown', ...g},
  chainBonus: {type: 'num', def: 750, min: 0, max: 10000, step: 50, unit: 'cash',
    label: 'Chain bonus per bomb (3 or more)', ...g},
});

export const POWDER_KIT_KEYS = KIT.keys;
export const POWDER_KEYS = OWN.keys;
// Its secret prize room's timer (room.fusebox.bonus) is declared here too.
export const POWDER_TUNING: readonly TuningDecl[] = [...KIT.decls, ...OWN.decls, ...prizeRoomTuning(FUSEBOX_ENTRY)];
