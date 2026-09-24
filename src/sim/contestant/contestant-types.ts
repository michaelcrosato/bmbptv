// A contestant's upgrades as a run carries them: levels bought, where the pair sliders sit, and the spawn guns.
import type {BaseGunId} from '../world/world-types.ts';
import type {PairId, SoloId, StatId} from './contestant.data.ts';

export type {PairId, SoloId, StatId} from './contestant.data.ts';
export type {CardId} from './challenge-cards.data.ts';

export interface ContestantBuild {
  levels: Record<StatId, number>;    // 0-3 for each stat
  tiers: Record<PairId, number>;     // 0-3: a pair's 4th, 5th and 6th upgrades (both sides at level 3 first)
  sliders: Record<PairId, number>;   // -tier..tier: below 0 leans to the left stat, above 0 to the right
  solo: Record<SoloId, number>;      // independent upgrade levels
  guns: BaseGunId[];                 // spawn guns, the handgun first
}
