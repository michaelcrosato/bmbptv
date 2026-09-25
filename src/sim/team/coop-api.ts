// What sim-api.ts publishes for online co-op (net): a guest's frame moving its player (its prediction, the host's
// catch-up), a guest's prediction of its own steps on its own copy of the World (movement, gun, the flight of player
// shots), whether a shot's path meets a target it would stop at, and the caps snapshots are checked against.
import type {InputFrame} from '../../core/core-api.ts';
import * as bullets from '../bullets/bullets.ts';
import type {SimEvent} from '../events.ts';
import type {Sim, StepContext} from '../sim-types.ts';
import * as stepOrder from '../step/step-order.ts';
import type {Bullet, Player, World} from '../world/world-types.ts';
import * as team from './team.ts';

export const guestMove: (s: Sim, p: Player, frame: InputFrame) => void = team.guestMove;
export const predictStep: (w: World, pid: number, frame: InputFrame, c: StepContext) => SimEvent[] =
  stepOrder.predictStep;
export const shotStops: (s: Sim, b: Bullet) => boolean = bullets.shotStops;
export {LIMITS} from '../world/limits.ts';
