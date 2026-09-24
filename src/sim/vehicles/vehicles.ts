// Vehicles: jeeps, Hueys and tanks. Damaged enemy vehicles can become boardable; players drive them, leave them, and
// may find them again later in the same room.
// OWNER: wave-1 agent "enemies-combat". The bodies below are the walking skeleton.
import type {Sim} from '../world/sim-context.ts';
import type {Enemy, Player} from '../world/world-types.ts';

export const VEHICLE_STATS = {
  jeep: {label: 'JEEP', hp: 7, speed: 92, r: 18, value: 700, drive: 230, gun: 'rapid'},
  helicopter: {label: 'HUEY', hp: 8, speed: 104, r: 18, value: 850, drive: 285, gun: 'minigun'},
  tank: {label: 'TANK', hp: 9, speed: 37, r: 18, value: 700, drive: 185, gun: 'rocket'},
} as const;

export function boardVehicle(_s: Sim, _p: Player, _e: Enemy): void { /* skeleton */ }
export function leaveVehicle(_s: Sim, _p: Player, _destroyed: boolean): void { /* skeleton */ }
export function stepVehicles(_s: Sim): void { /* skeleton */ }
