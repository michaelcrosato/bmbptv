// Prize rooms: The Vault's 230-prize floor, the secret gold sweeps and the prize lounges.

// The Vault: 5 groups of a 5 x 9 block plus one mystery gift, shuffled from the run seed, with the five gifts moved
// to fixed spots; then 10 rows of 23 slots, odd rows shifted half a column. `tv` slots become merchandise.
export const VAULT_LAYOUT = {
  groups: 5, rows: 5, cols: 9,
  merchEvery: 7,            // (col + row) % 7 === 0: merchandise
  goldEvery: 4,             // else (col + row) % 4 === 0: gold, otherwise cash
  giftSpots: [25, 43, 103, 185, 205],
  gridCols: 23, x0: 110, xSpan: 740 / 22.5, y0: 112, ySpan: 338 / 9,
  ttl: 9999,
} as const;

// Timers in seconds, by room kind (each room also has its own Dev Mode key, room.<id>.bonus).
export const PRIZE_TIMERS: Readonly<Record<string, number>> = {bonus: 18, secretBonus: 12};

// Seconds before a prize room's timer starts counting.
export const PRIZE_GRACE_SECONDS = 1.8;

// Clean sweep bonus when every prize is taken before time runs out.
export const CLEAN_SWEEP_BONUS = 10000;

// Grids of prizes in secret rooms, by kind: `count` items in `cols` columns from (x0, y0), `xSpan` wide, `dy` apart.
export const PRIZE_GRIDS: Readonly<Record<string, {type: string; count: number; cols: number; x0: number;
  xSpan: number; y0: number; dy: number}>> = {
  secretBonus: {type: 'gold', count: 40, cols: 10, x0: 170, xSpan: 620, y0: 153, dy: 77},
  lounge: {type: 'gift', count: 18, cols: 6, x0: 170, xSpan: 620, y0: 153, dy: 77},
};

// Every lounge also holds these supplies (the legacy only gave them in the Sanctuary, though the Reclaimer promised
// them too).
export const LOUNGE_SUPPLIES: readonly (readonly [string, number, number])[] = [
  ['heart', 380, 372], ['invulnerability', 480, 372], ['shield', 580, 372], // above the return door's label
];
