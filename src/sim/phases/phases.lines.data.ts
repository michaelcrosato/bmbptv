// The room phases' words (AI Hub Languages v1): a room's start and clear, the last arrivals, and the prize rooms
// (The Vault's prize rush, the secret gold sweeps and lounges). Banner titles and lower thirds are shown in capitals.
export const PHASE_LINES = {
  lines: {
    'wave.sub.secret': 'SECRET ROOM / {spawn}',
    'wave.sub.clue': 'SECRET: {clue}',
    'wave.clear.title': 'ROOM CLEAR / ${bonus}',
    'wave.clear.caption': 'Choose one floating gift. Then leave through an open door.',
    'wave.clear.sub': 'PICK ONE / WALK TO AN EXIT',
    'wave.last_enemies': 'LAST ENEMIES',
    'wave.no_more': 'No more arrivals. Clear the remaining enemies, then use a door.',
    'wave.no_more_scheduled': 'No more arrivals. Clear the remaining enemies.',
    'prize_room.vault.title': {one: 'PRIZE RUSH / {count} PRIZE', other: 'PRIZE RUSH / {count} PRIZES'},
    'prize_room.vault.caption': {
      one: '{count} second. The prizes cover the room. Use a door when time ends.',
      other: '{count} seconds. The prizes cover the room. Use a door when time ends.',
    },
    'prize_room.vault.sub': 'SECRET: ALL {prizes} PRIZES / FINISH WITH {seconds}s LEFT',
    'prize_room.sweep': 'CLEAN SWEEP!',
    'prize_room.time_up': 'TIME IS MONEY',
    'prize_room.collected': '${value} collected. Leave through a door.',
    'prize_room.end_sub': 'THE TIMER DOES NOT MOVE YOU / USE A DOOR',
    'prize_room.gold_sub': {one: '{count} SECOND / HIDDEN GOLD RESERVE', other: '{count} SECONDS / HIDDEN GOLD RESERVE'},
    'prize_room.lounge_sub': 'YOUR PRIZES / LEAVE WHEN READY',
  },
  notes: {
    'wave.sub.secret': 'A banner\'s lower third in a secret room. {spawn} says who attacks.',
    'wave.sub.clue': 'A banner\'s lower third: {clue} is the rule that opens the room\'s secret door.',
    'wave.clear.title': 'Banner when a room is cleared: {bonus} is the clear bonus in dollars.',
    'prize_room.collected': '{value} is the money collected in dollars.',
  },
} as const;
