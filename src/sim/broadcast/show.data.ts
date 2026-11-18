// The contestants' walk-on and the rule cards: the stage path and the fallback cards of themed rooms' secret rooms
// (their words are in broadcast.lines.data.ts). Ported from the legacy CONTESTANT_STAGE, arcadeShowRules and
// arcadeBeginEntrance.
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

// Cards for the secret rooms of themed rooms, by the secret room's kind; their words are lines. Themed rooms bring
// their own (ruleCard).
export const FALLBACK_CARDS: Readonly<Record<string, RuleCard>> = {
  secretBonus: {title: {id: 'show.fallback.secret_bonus.title'}, tip: null,
    lines: [{id: 'show.fallback.secret_bonus.step_1'}, {id: 'show.fallback.secret_bonus.step_2'},
      {id: 'show.fallback.secret_bonus.step_3'}]},
  lounge: {title: {id: 'show.fallback.lounge.title'}, tip: null,
    lines: [{id: 'show.fallback.lounge.step_1'}, {id: 'show.fallback.lounge.step_2'},
      {id: 'show.fallback.lounge.step_3'}]},
};

// Seconds the stage caption shows at the start of a show.
export const STAGE_CAPTION_SECONDS = 8;
