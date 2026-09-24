// Tunable show timing: the contestants' walk-on, rule cards, the entry grace after them, and the host's pacing.
// The legacy game had these as fixed numbers, so the keys are new ("show.*"); the defaults are the legacy values.
import {defineTuning} from '../../tuning/tuning-api.ts';

const TAB = 'quick', GROUP = 'show';

export const BROADCAST_TUNING = defineTuning('show', {
  entranceTime: {type: 'num', def: 4.6, min: 3, max: 10, step: 0.1, unit: 's', tab: TAB, group: GROUP,
    label: 'Contestant walk-on length', when: 'New run'},
  cardTime: {type: 'num', def: 4.5, min: 1, max: 30, step: 0.5, unit: 's', tab: TAB, group: GROUP,
    label: 'Rule card auto-start', when: 'Next room'},
  entryGrace: {type: 'num', def: 0.15, min: 0, max: 2, step: 0.01, unit: 's', tab: TAB, group: GROUP,
    label: 'Entry grace after the walk-on', help: 'No firing, actions, pickups or damage for this long.'},
  cardGrace: {type: 'num', def: 0.18, min: 0, max: 2, step: 0.01, unit: 's', tab: TAB, group: GROUP,
    label: 'Entry grace after a rule card', help: 'No firing, actions, pickups or damage for this long.'},
  hostGap: {type: 'num', def: 7, min: 0, max: 60, step: 0.5, unit: 's', tab: TAB, group: GROUP,
    label: 'Least time between host quips', help: 'Forced lines (vehicles, gifts, boss phases) ignore it.'},
});
