// The circuit map's words (AI Hub Languages v1): headings, the key under the board, each level's status, the detail
// panel and the line under the map. Status words and headings are shown in capitals.
export const MAP_LINES = {
  lines: {
    'map.eyebrow': 'BMBP / Studio route',
    'map.title': 'The Broadcast Circuit',
    'map.note': 'One route through every normal level. Earn optional secret rooms.',
    'map.picker': 'Inspect a room',
    'map.picker_hint': 'Inspect a level and its secret requirement. Follow the arrows from 1 to 9.',
    'map.option': '{level}. {room}',
    'map.key.arrows': 'Arrows: level order',
    'map.key.green': 'Green: your progress',
    'map.key.diamond': 'Diamond: optional secret',
    'map.board': 'One route through nine normal levels. Select a level for its rules and optional secret requirement.',
    'map.node_spoken': '{level}. {room}. {status}.',
    'map.node_spoken_secret': '{level}. {room}. {status}. {secret}.',
    'map.secret_tip': '{room} / {secret}',
    'map.instruction.title': 'Select a room to read its rules and secret clues. Start a run to travel through the ' +
      'circuit.',
    'map.instruction.guest': 'Combat continues while this map is open. Return to the arena to move. All survivors ' +
      'must use the same exit.',
    'map.instruction.host': 'The whole team is paused. All survivors must use the same door to travel. {key:map} or ' +
      '{key:back} closes the map.',
    'map.instruction.run': 'Select a room to read its rules. Return to the game and use a door to travel. The game is ' +
      'paused.',
    'map.instruction.practice': 'A practice run stays in its room. Start the show from the main menu to travel the ' +
      'circuit. The game is paused.',
    'map.secret.visited': 'Secret visited',
    'map.secret.open': 'Secret open',
    'map.secret.missed': 'Secret missed',
    'map.secret.locked': 'Secret locked',
    'map.status.inside_secret': 'In secret room',
    'map.status.here': 'You are here',
    'map.status.cleared': 'Cleared',
    'map.status.visited': 'Visited',
    'map.status.level': 'Level {level}',
    'map.trail.start': 'One route · 9 normal levels · 9 optional secrets',
    'map.trail.level': 'Level {level} of 9 · {cleared}/9 cleared',
    'map.trail.secrets': {one: '{trail} · {count} secret visited', other: '{trail} · {count} secrets visited'},
    'map.detail.title': '{level}. {room}',
    'map.detail.secret': 'Optional secret: {room}',
    'map.detail.rules': 'Finish without going down, using a wipe or continuing. Meet the room requirement to open its ' +
      'west purple door.',
    'map.detail.return': 'Return here after the secret, then take the north door to continue the circuit.',
    'map.detail.visited': 'Visited',
    'map.detail.unlocked': 'Unlocked · West purple door',
    'map.detail.locked': 'Locked · Meet the requirement',
    'map.detail.next_level': 'Next level · North door',
    'map.detail.next': 'Next {room} →',
    'map.detail.finish': 'Clear the House, then use the north door to cash out and finish the show.',
  },
  notes: {
    'map.trail.secrets': '{trail} is the line before it (map.trail.level); {count} counts secret rooms visited.',
    'map.detail.next': 'A button that shows the next level\'s rules. The arrow points forward (right in English).',
    'map.node_spoken': 'What screen readers say for a level on the map: its number, name and status.',
  },
} as const;
