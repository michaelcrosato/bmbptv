// A vehicle's name is a line (decision 0017): vehicle.<type>.name (vehicles.lines.data.ts).
import {lineRef, type LineRef} from '../../core/core-api.ts';
import type {VehicleType} from '../world/world-types.ts';

export function vehicleName(type: VehicleType): LineRef { return lineRef(`vehicle.${type.toLowerCase()}.name`); }
