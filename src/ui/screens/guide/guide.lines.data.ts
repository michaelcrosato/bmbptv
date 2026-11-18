// The words around the themed rooms' own (AI Hub Languages v1): Featured maps, a room's guide screen and a room's
// choice screen. Each room's guide and choices are its own lines; these are the screens' frames.
export const GUIDE_LINES = {
  lines: {
    'featured.eyebrow': 'The Broadcast Circuit',
    'featured.title': 'Featured maps',
    'featured.view_spoken': 'View {room} guide',
    'featured.index': 'Map {number}',
    'featured.open': 'View guide →',
    'featured.note': 'Pick a room, learn the rules, then take a practice run. Practice winnings and records are not ' +
      'saved.',
    'featured.none': 'No featured maps are on this copy of the show yet.',
    'guide.eyebrow': 'Featured theme map / {room}',
    'guide.status.practice': 'Solo practice. Scores and records are not saved.',
    'guide.status.pause': 'Room guide. Return to your current run when ready.',
    'guide.status.help': 'Room guide. Open a practice run from the main menu.',
    'guide.loadout': 'Practice loadout',
    'guide.loadout_detail': '{detail} · {hp} HP',
    'guide.controls': 'Controls + room rules',
    'guide.start': 'Start practice',
    'guide.start_arrow': '{label} →',
    'choice.title': 'Choose',
    'choice.press': 'Press {key}',
  },
  notes: {
    'featured.index': 'A themed room\'s number on its card, such as "Map 03". Capitals.',
    'guide.start_arrow': 'The guide\'s main button: {label} is the room\'s own (such as "Start practice"); the arrow ' +
      'points forward.',
    'choice.press': 'On a choice card: the number key that picks it, such as "Press 2". Capitals.',
  },
  max: {'choice.press': 12},
} as const;
