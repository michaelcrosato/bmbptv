// The dungeon enemies' contract: their step, damage rules, deaths, Death's arrival and the King.
// Signatures only; the bodies live beside this file.
import type {Enemy, Player, Sim} from '../../../sim/sim-api.ts';
import * as foes from './gauntlet-foes.ts';
import * as king from './gauntlet-king.ts';

// One dungeon enemy's step; false for enemies that are not the dungeon's own.
export const gntEnemyUpdate: (s: Sim, e: Enemy) => boolean = foes.gntEnemyUpdate;
// The damage an enemy actually takes, or null when it ignores the hit.
export const gntDamage: (s: Sim, e: Enemy, dmg: number, kind: string) => number | null = foes.gntDamage;
// Bursts, drops, seals, keys and the King's fall. False for enemies that are not the dungeon's own.
export const gntEnemyDeath: (s: Sim, e: Enemy, noDrop: boolean, kind: string, owner: number) => boolean =
  foes.gntEnemyDeath;
export const gntSummonDeath: (s: Sim, p: Player | undefined, banner: boolean) => Enemy | null = foes.gntSummonDeath;
export const gntSkipToBoss: (s: Sim) => void = foes.gntSkipToBoss;
export const gntKeepOnContinue: (e: Enemy) => boolean = foes.gntKeepOnContinue;
// Wake the King when the seals are broken and the gold gate is open (does nothing otherwise).
export const gntAwaken: (s: Sim) => void = king.gntAwaken;
// 1..3 from the King's health.
export const gntKingPhase: (e: Enemy) => number = king.gntKingPhase;
