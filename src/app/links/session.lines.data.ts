// What a 52in1 round tells the hub about this player (the scoreboard's label, the stats beside the results), in the
// player's language. Stat names are at most 16 characters (session protocol, *Scoring*).
export const SESSION_LINES = {
  lines: {
    'session.progress': '{room} · {money}',
    'session.stat.kills': 'Kills',
    'session.stat.rooms': 'Rooms cleared',
    'session.stat.secrets': 'Secrets found',
    'session.stat.chain': 'Best chain',
    'session.stat.prizes': 'Prizes',
  },
  notes: {'session.progress': 'The live scoreboard label: the room the player is in and their winnings so far.'},
  max: {'session.stat.kills': 16, 'session.stat.rooms': 16, 'session.stat.secrets': 16, 'session.stat.chain': 16,
    'session.stat.prizes': 16},
} as const;
