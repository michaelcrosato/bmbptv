// Every tuning declaration of the shared simulation, gathered for the app. Each slice declares its own values
// next to its code (<slice>-tuning.ts) and adds its list here.
import type {TuningDecl} from '../tuning/tuning-api.ts';
import {BROADCAST_TUNING} from './broadcast/broadcast-tuning.ts';
import {PERK_TUNING} from './perks/perks-tuning.ts';
import {PLAYERS_TUNING} from './players/players-tuning.ts';
import {TEAM_TUNING} from './team/team-tuning.ts';
import {WEAPON_TUNING} from './weapons/weapons-tuning.ts';
import {COMBAT_TUNING} from './combat/combat-tuning.ts';
import {ENEMY_TUNING} from './enemies/enemies-tuning.ts';
import {PICKUP_TUNING} from './pickups/pickups-tuning.ts';
import {VEHICLE_TUNING} from './vehicles/vehicles-tuning.ts';
import {ROOM_TUNING} from './circuit/room-tuning.ts';
import {SPAWN_TUNING} from './encounter/encounter-tuning.ts';
import {REWARD_TUNING} from './rewards/rewards-tuning.ts';

export const SIM_TUNING: readonly TuningDecl[] = [
  ...BROADCAST_TUNING.decls,
  ...PLAYERS_TUNING, ...WEAPON_TUNING, ...PERK_TUNING.decls, ...TEAM_TUNING,
  ...ENEMY_TUNING, ...COMBAT_TUNING, ...PICKUP_TUNING, ...VEHICLE_TUNING,
  ...SPAWN_TUNING.decls, ...ROOM_TUNING, ...REWARD_TUNING.decls,
];
