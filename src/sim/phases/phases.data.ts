// Words and numbers of the room phases: wave starts and clears, prize rooms and their timers.

export const WAVE_TEXT = {
  secretSub: 'SECRET ROOM / ', clueSub: 'SECRET: ',
  clearTitle: 'ROOM CLEAR / ', clearCaption: 'Choose one floating gift. Then leave through an open door.',
  clearSub: 'PICK ONE / WALK TO AN EXIT',
  lastEnemies: 'LAST ENEMIES',
  noMore: 'No more arrivals. Clear the remaining enemies, then use a door.',
  noMoreScheduled: 'No more arrivals. Clear the remaining enemies.',
} as const;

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

export const PRIZE_TEXT = {
  vaultTitle: 'PRIZE RUSH / ', prizes: ' PRIZES',
  vaultCaption: ' seconds. The prizes cover the room. Use a door when time ends.',
  vaultSub: 'SECRET: ALL ', vaultSubEnd: 's LEFT', vaultSubMid: ' PRIZES / FINISH WITH ',
  sweep: 'CLEAN SWEEP!', timeUp: 'TIME IS MONEY', collected: ' collected. Leave through a door.',
  endSub: 'THE TIMER DOES NOT MOVE YOU / USE A DOOR',
  goldSub: ' SECONDS / HIDDEN GOLD RESERVE', loungeSub: 'YOUR PRIZES / LEAVE WHEN READY',
} as const;

// Seconds the jackpot lasts before the fans' gift (when the boss room leaves the jackpot to the shared machine).
export const JACKPOT_SECONDS = 3.8;
