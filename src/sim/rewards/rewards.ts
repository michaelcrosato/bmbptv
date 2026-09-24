// Rewards: sponsor gifts after a room clear (tiers, luck, the 10-second choice), stat bonuses and Dev Mode boosts,
// and the fans' gift after The House.
// OWNER: wave-1 agent "circuit-run". The bodies below are the walking skeleton.
import type {Sim} from '../world/sim-context.ts';
import type {BoostId, Player} from '../world/world-types.ts';

export const BOOSTS: Readonly<Record<BoostId, {name: string; icon: string; stat: string; tiers: readonly number[]}>> = {
  damage: {name: 'DAMAGE', icon: '+', stat: 'Damage', tiers: [0.10, 0.15, 0.25, 0.40, 0.60]},
  rate: {name: 'FIRE RATE', icon: '>', stat: 'Fire rate', tiers: [0.10, 0.15, 0.25, 0.40, 0.60]},
  ammo: {name: 'GUN TIME', icon: 'T', stat: 'Weapon duration', tiers: [1, 1.5, 2.5, 4, 6]},
  speed: {name: 'MOVE SPEED', icon: '>>', stat: 'Movement speed', tiers: [0.10, 0.15, 0.25, 0.40, 0.60]},
  prize: {name: 'PRIZES', icon: '$', stat: 'Prize value', tiers: [0.20, 0.30, 0.50, 0.80, 1.20]},
  specialization: {name: 'SPECIALIST', icon: 'W', stat: 'Weapon specialization', tiers: [0.10, 0.15, 0.25, 0.40, 0.60]},
  luck: {name: 'LUCK', icon: '?', stat: 'Luck', tiers: [5, 10, 15, 25, 40]},
  magnet: {name: 'PULL RANGE', icon: 'O', stat: 'Item pull range', tiers: [0.20, 0.30, 0.50, 0.75, 1]},
};

// A player's total bonus for one stat (gifts collected plus Dev Mode stacks).
export function bonusValue(s: Sim, p: Player, id: BoostId): number {
  const personal = Math.max(0, p.bonuses[id] ?? 0), stacks = s.w.team.boosts[id] ?? 0;
  const value = personal + (BOOSTS[id].tiers[0] ?? 0) * stacks;
  return id === 'luck' ? Math.min(100, value) : value;
}

export function offerSponsorGifts(_s: Sim): void { /* skeleton */ }
export function chooseGift(_s: Sim, _p: Player, _index: number): void { /* skeleton */ }
export function stepGifts(_s: Sim): void { /* skeleton */ }
