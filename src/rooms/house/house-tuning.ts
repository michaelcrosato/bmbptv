// The House's tuning keys (declarations in house-tuning.data.ts, with the keys it reads that other slices declare).
import {defineTuning, type TuningDecl} from '../../tuning/tuning-api.ts';
import {HOUSE_BOSS_SPECS, HOUSE_ROOM_SPECS} from './house-tuning.data.ts';

export const HOUSE_BOSS = defineTuning('boss', HOUSE_BOSS_SPECS);
export const HOUSE_ROOM_TUNING = defineTuning('room.house', HOUSE_ROOM_SPECS);

export const HOUSE_TUNING: readonly TuningDecl[] = [...HOUSE_BOSS.decls, ...HOUSE_ROOM_TUNING.decls];
