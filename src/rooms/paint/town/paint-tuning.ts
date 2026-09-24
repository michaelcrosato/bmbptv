// Paint the Town's tuning: the kit's standard keys (paint.*, room.paint.gun) and the room's own (Dev Mode tab
// "paint"). Values are the legacy ones except where noted.
import {prizeRoomTuning} from '../../../sim/sim-api.ts';
import {defineTuning, type TuningDecl} from '../../../tuning/tuning-api.ts';
import {kitTuning} from '../../kit/kit-api.ts';
import {BACKLOT_ENTRY} from '../paint.data.ts';

const group = 'Paint the Town';
const g = {tab: 'paint', group};

const KIT = kitTuning('paint', group, 'spread');

const OWN = defineTuning('paint', {
  onInk: {type: 'num', def: 1.35, min: 1, max: 3, step: 0.05, unit: '×', label: 'Speed on your own ink', ...g},
  pinkSpeed: {type: 'num', def: 1.35, min: 1, max: 3, step: 0.05, unit: '×', label: 'Pink team speed on pink ink',
    ...g},
  dashSpeed: {type: 'num', def: 540, min: 100, max: 1500, step: 10, unit: 'px/s', label: 'Squid Roll speed', ...g},
  dashTime: {type: 'num', def: 0.32, min: 0.05, max: 1.5, step: 0.01, unit: 's', label: 'Squid Roll time', ...g},
  dashCooldown: {type: 'num', def: 3.5, min: 0, max: 15, step: 0.1, unit: 's', label: 'Squid Roll cooldown', ...g},
  pressTime: {type: 'num', def: 4, min: 0.5, max: 20, step: 0.5, unit: 's', label: 'Seconds to claim a press', ...g},
  pressReach: {type: 'num', def: 48, min: 10, max: 150, step: 1, unit: 'px', label: 'Press standing reach', ...g},
  pressDecay: {type: 'num', def: 0.15, min: 0, max: 2, step: 0.05, unit: '×', label: 'Press progress lost off it',
    ...g},
  pressValue: {type: 'num', def: 2500, min: 0, max: 50000, step: 100, unit: 'cash', label: 'Press claim bonus', ...g},
  muralValue: {type: 'num', def: 1000, min: 0, max: 50000, step: 100, unit: 'cash', label: 'Mural reveal bonus', ...g},
  // Legacy 0.06, but there every hit inked its own way in (N3); now that shots never ink the floor under the
  // Director, a quarter keeps plain shooting worth something while teal ink under it does four times as much.
  armor: {type: 'num', def: 0.25, min: 0, max: 1, step: 0.01, unit: '×', label: 'Director damage off teal ink', ...g},
});

export const PAINT_KIT_KEYS = KIT.keys;
export const PAINT_KEYS = OWN.keys;
// Its secret prize room's timer (room.backlot.bonus) is declared here too.
export const PAINT_TUNING: readonly TuningDecl[] = [...KIT.decls, ...OWN.decls, ...prizeRoomTuning(BACKLOT_ENTRY)];
