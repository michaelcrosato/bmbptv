// The House: the final boss as a plug-in room. It owns its phases (bossIntro, boss, bossDeath), its damage rule (one
// hit never skips a phase), its supplies and reinforcements and the $50,000 jackpot; the shared phase machine then
// offers the fans' gift. Its secret room, the Winner's Lounge, is a data room that the shared prize-room code runs.
import type {RoomSim} from '../../sim/sim-api.ts';
import {HOUSE_ENTRY, WINNERS_ENTRY} from './house.data.ts';
import {damageHouse, HOUSE_DEV_ACTIONS, type HouseRoomState} from './house-boss.ts';
import {
  enterHouse, houseHud, housePhaseStep, houseSafeSpot, houseSecretMet, houseSecretProgress, initHouseRoom,
} from './house-show.ts';
import {HOUSE_TUNING} from './house-tuning.ts';

export const HOUSE_ROOM: RoomSim<HouseRoomState, null, null> = {
  id: HOUSE_ENTRY.id,
  entry: HOUSE_ENTRY,
  secretRoom: WINNERS_ENTRY,
  secretSupplies: [],   // no fight follows the lounge, so it holds prizes only (and nothing sits on its return door)
  flags: {perksOff: false, ownsCombat: true, fullScreen: false, solo: false},
  enemyTypes: {},
  enemyNames: {},
  tuning: HOUSE_TUNING,
  guide: null,
  ruleCard: null,
  practice: [],
  devActions: HOUSE_DEV_ACTIONS,
  keys: [],

  initRoom: () => initHouseRoom(),
  enter: enterHouse,
  phaseStep: housePhaseStep,
  damageBoss: damageHouse,
  safeSpot: houseSafeSpot,
  hud: houseHud,
  secretMet: houseSecretMet,
  secretProgress: houseSecretProgress,
};
