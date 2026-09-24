// Star Drift's tuning: the kit's standard keys (drift.*, room.drift.gun) and the room's own (Dev Mode tab "drift").
// Values are the legacy ones; the wreck refill is new.
import {prizeRoomTuning} from '../../../sim/sim-api.ts';
import {defineTuning, type TuningDecl} from '../../../tuning/tuning-api.ts';
import {kitTuning} from '../../kit/kit-api.ts';
import {OBSERVATORY_ENTRY} from '../drift.data.ts';

const group = 'Star Drift';
const g = {tab: 'drift', group};

const KIT = kitTuning('drift', group, 'laser');

const OWN = defineTuning('drift', {
  thrust: {type: 'num', def: 510, min: 50, max: 2000, step: 10, unit: 'px/s²', label: 'Thrust', ...g},
  damping: {type: 'num', def: 0.18, min: 0, max: 5, step: 0.01, unit: '/s', label: 'Drift damping', ...g},
  speedCap: {type: 'num', def: 1.55, min: 0.5, max: 4, step: 0.05, unit: '× walk', label: 'Top drift speed', ...g},
  bounce: {type: 'num', def: 0.7, min: 0, max: 1.2, step: 0.05, unit: '×', label: 'Bounce off the arena edge', ...g},
  recoil: {type: 'num', def: 1, min: 0, max: 5, step: 0.1, unit: '×', label: 'Weapon recoil', ...g},
  brakeCooldown: {type: 'num', def: 3.5, min: 0, max: 15, step: 0.1, unit: 's', label: 'Brake cooldown', ...g},
  brakeReach: {type: 'num', def: 150, min: 0, max: 600, step: 5, unit: 'px', label: 'Brake salvage pull reach', ...g},
  brakePull: {type: 'num', def: 240, min: 0, max: 800, step: 10, unit: 'px/s', label: 'Brake salvage pull speed',
    ...g},
  salvageValue: {type: 'num', def: 1500, min: 0, max: 50000, step: 100, unit: 'cash', label: 'Salvage value', ...g},
  receiverReach: {type: 'num', def: 64, min: 10, max: 200, step: 2, unit: 'px', label: 'Receiver reach', ...g},
  goal: {type: 'num', def: 12, min: 1, max: 40, step: 1, unit: 'pieces', label: 'Salvage to wake the Collector',
    ...g},
  rockDamage: {type: 'num', def: 9, min: 0, max: 100, step: 1, unit: 'hp', label: 'Wreckage ram damage', ...g},
  rockSpeed: {type: 'num', def: 55, min: 0, max: 400, step: 5, unit: 'px/s', label: 'Wreckage speed that hurts', ...g},
  armor: {type: 'num', def: 0.035, min: 0, max: 1, step: 0.005, unit: '×', label: 'Collector damage behind shields',
    ...g},
  pull: {type: 'num', def: 75, min: 0, max: 400, step: 5, unit: 'px/s²', label: 'Collector gravity pull (phase 3)',
    ...g},
  refill: {type: 'num', def: 12, min: 0, max: 120, step: 1, unit: 's', label: 'New wreck when few are left (0: never)',
    ...g},
});

export const DRIFT_KIT_KEYS = KIT.keys;
export const DRIFT_KEYS = OWN.keys;
// Its secret prize room's timer (room.observatory.bonus) is declared here too.
export const DRIFT_TUNING: readonly TuningDecl[] = [...KIT.decls, ...OWN.decls, ...prizeRoomTuning(OBSERVATORY_ENTRY)];
