// Numbers of the room phases: clear drops, wave timers and drop zones (their words are lines: phases.lines.data.ts).

// Prizes dropped near the team when a room is cleared.
export const CLEAR_DROPS: readonly string[] = ['tv', 'cash', 'gold', 'cash'];

export const WAVE_TIMES = {
  firstSupply: 2.5,        // seconds to the first timed weapon supply
  doorWarning: 1.5,        // arrival doors light up at the start
  gunTtl: 45, dropTtl: 45, supplyTtl: 17,
  lastEnemiesAt: {x: 480, y: 210},
} as const;

// Where the room gun lands (beside the team) and where clear drops scatter, as [dx, dy] and clamps.
export const DROP_ZONES = {
  gun: {dx: 65, dy: -45, minX: 140, maxX: 820, minY: 125, maxY: 430},
  clear: {dx: 100, dy: 70, minX: 140, maxX: 820, minY: 125, maxY: 425},
  supply: {min: 75, max: 140, minX: 150, maxX: 815, minY: 135, maxY: 421},
} as const;

// Seconds the jackpot lasts before the fans' gift (when the boss room leaves the jackpot to the shared machine).
export const JACKPOT_SECONDS = 3.8;
