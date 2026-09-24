// Haunted Hotel's tuning: the kit's standard keys (haunted.*, room.haunted.gun) with the hotel's slower, smaller
// waves, and the room's own. Values are the legacy ones.
import {defineTuning, type TuningDecl} from '../../../tuning/tuning-api.ts';
import {kitTuning} from '../../kit/kit-api.ts';

const group = 'Haunted Hotel';
const g = {tab: 'haunted', group};

const KIT = kitTuning('haunted', group, 'spread', {waveEvery: 8, bossWaveEvery: 8, waveSize: 3, cap: 12});

const OWN = defineTuning('haunted', {
  captures: {type: 'num', def: 9, min: 1, max: 30, step: 1, unit: 'spirits', label: 'Captures to wake the Porter',
    ...g},
  tetherCooldown: {type: 'num', def: 0.2, min: 0, max: 5, step: 0.05, unit: 's', label: 'Tether cooldown', ...g},
  tetherSlow: {type: 'num', def: 0.83, min: 0.3, max: 1, step: 0.01, unit: '× speed', label: 'Speed while tethering',
    ...g},
  porterSummons: {type: 'num', def: 14, min: 0, max: 40, step: 1, unit: 'enemies',
    label: 'Porter calls wisps below this many enemies', ...g},
});

export const HAUNTED_KIT_KEYS = KIT.keys;
export const HAUNTED_KEYS = OWN.keys;
export const HAUNTED_TUNING: readonly TuningDecl[] = [...KIT.decls, ...OWN.decls];
