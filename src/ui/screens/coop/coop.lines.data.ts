// Co-op's screens and HUD (AI Hub Languages v1): the team strip, the exit line, the revive panel and a guest's
// waiting screen. Labels in the strip and the panel's title are shown in capitals. P1 to P4 name the players' seats.
export const COOP_LINES = {
  lines: {
    'coop.seat': 'P{seat}',
    'coop.down': 'Down',
    'coop.hp_spoken': 'HP',
    'coop.you_spoken': '(you)',
    'coop.ping': '{ms}ms',
    'coop.team_health': 'Team health',
    'coop.alone': 'Friends disconnected / 1× enemy HP',
    'coop.at_exit.north': '{count}/{total} at the north exit / All survivors use the same door',
    'coop.at_exit.east': '{count}/{total} at the east exit / All survivors use the same door',
    'coop.at_exit.south': '{count}/{total} at the south exit / All survivors use the same door',
    'coop.at_exit.west': '{count}/{total} at the west exit / All survivors use the same door',
    'coop.down_title': 'You are down',
    'coop.reviving': '{seat} is reviving you: {percent}%',
    'coop.fading': 'Revive {percent}% (fading)',
    'coop.waiting': 'Waiting for a teammate to stand over you.',
    'coop.revive_info': 'A teammate who stands over you for {seconds} s revives you. You also come back at the next ' +
      'room\'s door, or when the team reaches {money} for extra HP.',
    'coop.wait.eyebrow': 'Online co-op',
    'coop.wait.rejoin': 'Rejoin now',
    'coop.wait.leave': 'Leave online game',
    'coop.wait.kept': 'Your seat is kept while the host keeps the show open.',
  },
  notes: {
    'coop.seat': 'A player\'s seat on the team strip: P1 to P4.',
    'coop.alone': 'The team strip when every friend has left: the enemies are back to one player\'s health. Capitals.',
    'coop.at_exit.north': 'How many of the standing team wait in the open exit; everyone must use one door. Capitals.',
    'coop.fading': 'A revive that nobody is helping with loses its progress. Capitals.',
  },
  max: {'coop.down': 6},
} as const;
