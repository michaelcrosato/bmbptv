// Show rewards: the room-clear bonus per tier, the sponsor-gift choice window and the prize rooms' clean sweep.
import {CLEAN_SWEEP_BONUS} from '../../content/content-api.ts';
import {defineTuning} from '../../tuning/tuning-api.ts';

const g = {tab: 'player', group: 'Show rewards'} as const;

export const REWARD_TUNING = defineTuning('reward', {
  clearBonus: {type: 'num', def: 2500, min: 0, max: 100000, step: 100, unit: '$ per tier', label: 'Room clear bonus',
    when: 'Next clear', ...g},
  giftChoice: {type: 'num', def: 10, min: 1, max: 120, step: 1, unit: 's', label: 'Sponsor gift choice time',
    when: 'Next gifts', help: 'When it runs out, each contestant takes their leftmost gift.', ...g},
  giftLock: {type: 'num', def: 0.75, min: 0, max: 5, step: 0.05, unit: 's', label: 'Gift pickup delay',
    when: 'Next gifts', ...g},
  cleanSweep: {type: 'num', def: CLEAN_SWEEP_BONUS, min: 0, max: 100000, step: 500, unit: '$',
    label: 'Prize room clean sweep bonus', when: 'Next prize room', ...g},
});
