// High Noon's tuning: the kit's standard keys (train.*, room.train.gun) and the room's own (Dev Mode tab "train").
// Values are the legacy ones.
import {prizeRoomTuning} from '../../../sim/sim-api.ts';
import {defineTuning, type TuningDecl} from '../../../tuning/tuning-api.ts';
import {kitTuning} from '../../kit/kit-api.ts';
import {MAILCAR_ENTRY} from '../train.data.ts';

const group = 'High Noon';
const g = {tab: 'train', group};

const KIT = kitTuning('train', group, 'spread');

const OWN = defineTuning('train', {
  sway: {type: 'num', def: 57, min: 0, max: 120, step: 1, unit: 'px', label: 'Mail car sway', ...g},
  swayRate: {type: 'num', def: 0.42, min: 0, max: 2, step: 0.01, unit: 'rad/s', label: 'Mail car sway speed', ...g},
  vaultReach: {type: 'num', def: 210, min: 60, max: 400, step: 5, unit: 'px', label: 'Vault aim reach', ...g},
  vaultTime: {type: 'num', def: 0.38, min: 0.1, max: 1.5, step: 0.02, unit: 's', label: 'Vault flight time', ...g},
  vaultCooldown: {type: 'num', def: 1.1, min: 0, max: 5, step: 0.05, unit: 's', label: 'Vault cooldown', ...g},
  armor: {type: 'num', def: 0.04, min: 0, max: 1, step: 0.01, unit: '×', label: 'Engine damage with the boiler shut',
    ...g},
  boilerOpen: {type: 'num', def: 1.4, min: 0.2, max: 6, step: 0.1, unit: 's', label: 'Boiler open after a volley',
    ...g},
  bagValue: {type: 'num', def: 5000, min: 0, max: 50000, step: 100, unit: 'cash', label: 'Mail bag value', ...g},
  bondValue: {type: 'num', def: 1500, min: 0, max: 50000, step: 100, unit: 'cash', label: 'Gold bond value', ...g},
});

export const TRAIN_KIT_KEYS = KIT.keys;
export const TRAIN_KEYS = OWN.keys;
// Its secret prize room's timer (room.mailcar.bonus) is declared here too.
export const TRAIN_TUNING: readonly TuningDecl[] = [...KIT.decls, ...OWN.decls, ...prizeRoomTuning(MAILCAR_ENTRY)];
