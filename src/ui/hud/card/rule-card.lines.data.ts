// What the rule card says to screen readers around a room's own lines (AI Hub Languages v1): the closing sentence
// (per device), and how a card's "T:" and "{action}" are read.
export const RULE_CARD_LINES = {
  lines: {
    'rule_card.paused.keys': 'Combat is paused. Press {key:confirm}, {key:perk} or {key:room} to start.',
    'rule_card.paused.touch': 'Combat is paused. Tap LET\'S GO to start.',
    'rule_card.room_action': 'Room action:',
    'rule_card.room_action_word': 'the room action',
  },
  notes: {
    'rule_card.room_action': 'Read out in place of a room\'s "T:" (its action key) on a rule card.',
  },
} as const;
