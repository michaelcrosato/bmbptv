// The pickups' words (AI Hub Languages v1): the labels floating over an item as it is taken (money, a prize and what
// it paid, the shield, a Bingo, the gold star) and the gold star's caption. Prize names are the shared prize lines.
export const PICKUP_LINES = {
  lines: {
    'pickup.money': '${value}',
    'pickup.prize': '{prize}  ${value}',
    'pickup.shield_up': 'SHIELD UP',
    'pickup.bingo': 'BINGO!',
    'pickup.invulnerable': 'INVULNERABLE / {seconds}s',
    'pickup.invulnerability_off': 'INVULNERABILITY OFF',
    'pickup.invulnerable_caption': 'Invulnerable for {seconds} seconds. Keep moving.',
  },
  notes: {
    'pickup.money': 'Money picked up, in dollars; floats over the item.',
    'pickup.prize': 'A prize taken and what it paid in dollars, floating over it.',
    'pickup.bingo': 'A Bingo is a pickup that wipes every enemy off the screen.',
  },
} as const;
