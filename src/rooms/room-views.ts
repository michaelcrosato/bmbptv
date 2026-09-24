// The plug-in rooms' drawing sides, one line each, walked in id order. Git merges this file with its union strategy.
import type {RoomView} from '../render/render-api.ts';
import {DRIFT_VIEW} from './drift/drift-view.ts';
import {GAUNTLET_VIEW} from './gauntlet/gauntlet-view.ts';
import {GEOMETRY_VIEW} from './geometry/geometry-view.ts';
import {HAUNTED_VIEW} from './haunted/haunted-view.ts';
import {HOUSE_VIEW} from './house/house-view.ts';
import {PAINT_VIEW} from './paint/paint-view.ts';
import {POWDER_VIEW} from './powder/powder-view.ts';
import {RINGFALL_VIEW} from './ringfall/ringfall-view.ts';
import {ROBOTRON_VIEW} from './robotron/robotron-view.ts';
import {TILT_VIEW} from './tilt/tilt-view.ts';
import {TRAIN_VIEW} from './train/train-view.ts';

export const ROOM_VIEWS: readonly RoomView[] = [
  DRIFT_VIEW,
  GAUNTLET_VIEW,
  GEOMETRY_VIEW,
  HAUNTED_VIEW,
  HOUSE_VIEW,
  PAINT_VIEW,
  POWDER_VIEW,
  RINGFALL_VIEW,
  ROBOTRON_VIEW,
  TILT_VIEW,
  TRAIN_VIEW,
];
