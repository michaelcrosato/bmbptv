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
  pending: 64,      // a warned arrival group (sim/encounter)
  waveQueue: 128,   // scheduled groups waiting for room under the cap (sim/encounter)
  portals: 4,       // open exits, at most one per door
  voiceQueue: 8,    // waiting voice lines (sim/broadcast keeps it to 3 optional plus one per repeatable cue)
  rides: 16,        // parked vehicles waiting in their rooms (sim/vehicles)
} as const;
