// The rule card's own words around a room's lines (AI Hub Languages v1): its button and foot, and the closing sentence
// screen readers hear (per device).
export const RULE_CARD_LINES = {
  lines: {
    'rule_card.paused.keys': 'Combat is paused. Press {key:confirm}, {key:perk} or {key:room} to start.',
    'rule_card.paused.touch': 'Combat is paused. Tap LET\'S GO to start.',
    'rule_card.go': 'Let\'s go!',
    'rule_card.waiting': 'Waiting for team',
    'rule_card.perks_off': 'Perks off · Earned stats stay',
    'rule_card.foot.keys': 'Combat paused · {key:confirm}, {key:perk} or {key:room} to start · Starts by itself',
    'rule_card.foot.touch': 'Combat paused · Tap Let\'s go to start · Starts by itself',
    'rule_card.region': 'Room instructions. Combat paused.',
  },
  notes: {
    'rule_card.go': 'The rule card\'s button: the player is ready to start the room. Shown in capitals.',
    'rule_card.foot.keys': 'Under the rule card, in capitals: the room starts by itself when its bar runs out.',
  },
  max: {'rule_card.go': 16, 'rule_card.waiting': 20},
} as const;
