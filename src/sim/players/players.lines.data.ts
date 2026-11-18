// The contestants' words in play (AI Hub Languages v1): Health gained and lost over a contestant, going down and
// coming back (revives in co-op), protection ending, the kill-chain multiplier and extra Health from the score.
// {player} and {helper} are seat tags such as P2.
export const PLAYER_LINES = {
  lines: {
    'player.gain_hp': '+{hp} HP',
    'player.lose_hp': '-{hp} HP',
    'player.hit_a11y': {one: 'Hit. {count} HP left.', other: 'Hit. {count} HP left.'},
    'player.shield_broken': 'SHIELD BROKEN',
    'player.down': 'CONTESTANT DOWN',
    'player.down_notice': '{player} DOWN / STAND OVER THEM TO REVIVE',
    'player.down_caption': 'A brief pause for a new contestant.',
    'player.invulnerability_ended': 'INVULNERABILITY ENDED',
    'player.invulnerability_ended_a11y': 'Invulnerability ended.',
    'team.revived': 'REVIVED!',
    'team.revived_by': '{helper} REVIVED {player}',
    'team.back': '{player} IS BACK',
    'combat.multiplier': 'x{mult} CASH',
    'combat.extra_health': 'Extra health. The show must go on.',
  },
  notes: {
    'player.hit_a11y': 'Read to screen readers when the contestant is hit: {count} is the Health left.',
    'player.down_caption': 'The host, when the solo contestant goes down.',
    'combat.multiplier': 'Floats over the contestant when the kill chain raises the cash multiplier ({mult}).',
  },
} as const;
