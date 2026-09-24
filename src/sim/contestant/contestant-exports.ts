// What sim-api.ts publishes for contestants: the upgrade tables and Challenge Cards (ui's contestant screens),
// building, checking and reading a contestant build (ui, net, app), the cards in play (rooms) and the RRRR pad
// (render).
export {ACTION_PERKS, MAX_TIER, PERK_POINTS, PRICES, SOLO_TABLE, STAT_PAIRS, STAT_TABLE} from './contestant.data.ts';
export {CARD_RULES, CARDS} from './challenge-cards.data.ts';
export {cardOn, enemyHealthFactor} from './challenge-cards.ts';
export {rerollPadOpen} from '../rewards/reroll-pad.ts';
export {REROLL_PAD} from '../rewards/rewards.data.ts';
export {canSwitchGun} from '../weapons/weapon-carry.ts';
export {bonusFactor} from '../rewards/rewards.ts';
export {allowedPerks, buildBonuses, checkBuild, checkCards, newBuild, pairOf, sliderRange, soloValue, statValue,
  veteranBuild} from './contestant-build.ts';
export type {CardId, ContestantBuild, PairId, SoloId, StatId} from './contestant-types.ts';
