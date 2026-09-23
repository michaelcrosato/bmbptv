import { ARENA_H, ARENA_W } from '../../core/constants.js';
import { geo } from './room.js';
export function geometryCanvasSetup() {
  geo.light.width = ARENA_W;
  geo.light.height = ARENA_H;
  geo.bloom.width = 320;
  geo.bloom.height = 187;
}
