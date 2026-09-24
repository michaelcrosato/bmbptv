// The plug-in rooms' simulation sides, one line each, walked in id order. Git merges this file with its union
// strategy, so parallel additions don't conflict. Add a line with its room; remove it only with its folder.
import type {AnyRoomSim} from '../sim/sim-api.ts';
import {DRIFT_ROOM} from './drift/drift-room.ts';
import {GAUNTLET_ROOM} from './gauntlet/gauntlet-room.ts';
import {GEOMETRY_ROOM} from './geometry/geometry-room.ts';
import {HAUNTED_ROOM} from './haunted/haunted-room.ts';
import {HOUSE_ROOM} from './house/house-room.ts';
import {PAINT_ROOM} from './paint/paint-room.ts';
import {POWDER_ROOM} from './powder/powder-room.ts';
import {RINGFALL_ROOM} from './ringfall/ringfall-room.ts';
import {ROBOTRON_ROOM} from './robotron/robotron-room.ts';
import {TILT_ROOM} from './tilt/tilt-room.ts';
import {TRAIN_ROOM} from './train/train-room.ts';

export const ROOM_SIMS: readonly AnyRoomSim[] = [
  DRIFT_ROOM,
  GAUNTLET_ROOM,
  GEOMETRY_ROOM,
  HAUNTED_ROOM,
  HOUSE_ROOM,
  PAINT_ROOM,
  POWDER_ROOM,
  RINGFALL_ROOM,
  ROBOTRON_ROOM,
  TILT_ROOM,
  TRAIN_ROOM,
];
