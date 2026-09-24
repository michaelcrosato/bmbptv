// Caps for every list in the World (AGENTS.md rule 7). Adding past a cap drops the addition, never the game.
export const LIMITS = {
  players: 4,
  enemies: 400,
  bullets: 500,
  shots: 220,
  pickups: 320,
  hazards: 64,
  blasts: 48,
  gifts: 16,
  hitIds: 32,
  path: 64,
  aimLocks: 12,
} as const;
