// Dev Mode's words that travel through the game's notices and captions: developer text, which translation skips
// (AI Hub Languages v1, ids under dev.).
export const DEV_LINES = {
  lines: {
    'dev.text': '{text}',
    'dev.spawned': 'Spawned {count} {name}. Limit: 200 active enemies.',
    'dev.requires': '{name} requires {room}.',
    'dev.enter_first': 'Enter {room} first.',
  },
  notes: {
    'dev.text': 'Developer text from Dev Mode, shown as written.',
    'dev.spawned': 'Dev Mode, after spawning enemies: {count} is how many came, {name} the enemy\'s name.',
    'dev.requires': 'Dev Mode: this enemy ({name}) spawns only in its own themed room ({room}).',
    'dev.enter_first': 'Dev Mode: this test action works only inside its themed room ({room}).',
  },
} as const;
