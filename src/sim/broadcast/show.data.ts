// The contestants' walk-on and the rule cards: the stage path, the fallback cards of themed rooms' secret rooms, and
// the words said around them. Ported from the legacy CONTESTANT_STAGE, arcadeShowRules and arcadeBeginEntrance.
import type {RuleCard} from '../rooms/room-contract.ts';

// The walk-on path in stage units (the 960 x 560 landscape stage): down from a booth to the aisle, then right and
// out through the door. Each contestant waits `hold` seconds plus `stagger` per booth before walking.
export const CONTESTANT_STAGE = {
  booths: [156, 372, 588, 804],   // booth centres, P1..P4
  spawnY: 256,                    // where contestants stand in their booths
  aisleY: 410,
  exitX: 1016,                    // past the door: this contestant has left
  hold: 0.9,                      // seconds before anyone moves; the walk-on can be skipped after it
  speed: 300,                     // stage units a second
  stagger: 0.09,                  // extra wait per booth
  walkRate: 13,                   // walk animation cycles a second
} as const;

// Cards for the secret rooms of themed rooms, by the secret room's kind. Themed rooms bring their own (ruleCard).
export const FALLBACK_CARDS: Readonly<Record<string, RuleCard>> = {
  secretBonus: {title: 'BONUS ROOM!', tip: '', lines: ['Collect as many prizes as you can.', 'Watch the bonus timer.',
    'When it ends, use the return door.']},
  lounge: {title: 'TAKE YOUR PRIZES', tip: '', lines: ['This room is safe. Take the prizes.',
    'There is no timer. Collect the supplies.', 'Leave through the marked return door.']},
};

export const SHOW_TEXT = {
  stageCaption: 'CONTESTANT STAGE / Four booths. Down the aisle, then through the right door to {next}.',
  stageA11y: 'Contestant stage. Four numbered booths. The contestants will run down from their booths and through ' +
    'the door on the right to begin.',
  stageNext: 'the Money Pit',
  stageCaptionSeconds: 8,
  cardPaused: 'Combat is paused. Press Enter, Space or the room action to start.',
  roomAction: 'Room action:',     // what a card's "T:" reads as for screen readers
  roomActionWord: 'the room action', // and its "{action}"
} as const;
