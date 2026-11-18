// A gun's names are lines (decision 0017): weapon.<id>.name, and weapon.<id>.short for the HUD's list of Ripley's
// specials (weapons.lines.data.ts).
import {lineRef, type LineRef} from '../../core/core-api.ts';
import type {WeaponId} from '../world/world-types.ts';

export function weaponName(id: WeaponId): LineRef { return lineRef(`weapon.${id.toLowerCase()}.name`); }
export function weaponShort(id: WeaponId): LineRef { return lineRef(`weapon.${id.toLowerCase()}.short`); }
