// Arrival controls shared by every room that uses the shared waves (Dev Mode, rooms tab, "Arrival controls").
import {DEV_MIX_CHOICES} from '../../content/content-api.ts';
import {defineTuning} from '../../tuning/tuning-api.ts';

const g = {tab: 'rooms', group: 'Arrival controls'} as const;

export const SPAWN_TUNING = defineTuning('spawn', {
  rate: {type: 'num', def: 1, min: 0.1, max: 8, step: 0.1, unit: '×', label: 'Arrival frequency multiplier',
    when: 'Next group', ...g},
  freezeClock: {type: 'check', def: false, label: 'Wave timer does not advance', when: 'Live',
    help: 'Enemy arrivals continue. Useful for a long test.', ...g},
  surge: {type: 'check', def: true, label: 'Enable timed enemy surges', ...g},
  warning: {type: 'num', def: 0.5, min: 0.1, max: 3, step: 0.05, unit: 's', label: 'Group warning time',
    when: 'Next group', ...g},
  supplies: {type: 'check', def: true, label: 'Enable automatic weapon supplies', when: 'Next supply', ...g},
  hazards: {type: 'check', def: true, label: 'Enable room floor attacks', when: 'Next attack',
    help: 'Existing marks remain until they expire.', ...g},
  override: {type: 'select', def: 'room', options: DEV_MIX_CHOICES, label: 'Enemy mix override', when: 'Next spawn',
    help: 'Every shared-wave room uses this type instead of its own mix.', ...g},
  stop: {type: 'check', def: false, label: 'Pause enemy arrivals and wave timer', tab: 'quick',
    group: 'Test controls'},
});
