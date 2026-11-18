// Words every plug-in room may use (AI Hub Languages v1): the guide screen's start button and the HUD's plain values
// (counts, "2/3", seconds, percentages, money) beside a room's own field labels.
export const ROOMS_SHARED_LINES = {
  lines: {
    'rooms.guide.start': 'START PRACTICE',
    'rooms.hud.count': '{n}',
    'rooms.hud.of': '{n}/{max}',
    'rooms.hud.seconds': '{seconds}s',
    'rooms.hud.percent': '{percent}%',
    'rooms.hud.money': '${money}',
    'rooms.hud.times': 'x{n}',
    'rooms.hud.symbols': '{symbols}',
  },
  notes: {
    'rooms.guide.start': 'The guide screen\'s button that starts a solo practice run of the room (an arrow is added).',
    'rooms.hud.of': 'A HUD value: how many of how many ("2/3").',
    'rooms.hud.times': 'A HUD value: a multiplier ("x3").',
    'rooms.hud.symbols': 'A HUD value drawn with symbols, not words ("● · ●": which traps are ready).',
  },
  max: {'rooms.guide.start': 20},
} as const;
