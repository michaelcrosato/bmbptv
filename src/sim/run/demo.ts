// The title-screen demo: a simple seeded bot wanders a Lissajous path and shoots the nearest enemy, among up to 24
// enemies. It is silent (the simulation drops sounds and voices in demo runs) and never takes damage.
import {atan2, dist2, minBy, NEUTRAL_INPUT, PI, quantizeAim, sin, type InputFrame} from '../../core/core-api.ts';
import {spawnEnemy} from '../enemies/enemies.ts';
import {spawnPickup} from '../pickups/pickups.ts';
import type {Sim} from '../sim-types.ts';
import {rand, randInt, randRange} from '../world/sim-context.ts';
import {DEMO_FLOOR as D} from './run.data.ts';

// The demo's opening floor: enemies scattered (already faded in, no door flashes) and a few prizes.
export function beginDemo(s: Sim): void {
  const p = s.w.players[0];
  for (let i = 0; i < D.enemies; i++) {
    const type = i % 7 === 0 ? 'gunner' : i % 5 === 0 ? 'runner' : 'grunt';
    const x = randRange(s, 'demo', D.minX, D.maxX);
    let y = randRange(s, 'demo', D.minY, D.maxY);
    if (p && dist2({x, y}, p) < D.keepAway * D.keepAway) y = D.safeY;
    spawnEnemy(s, type, i % 4, {x, y, facing: atan2(280 - y, 480 - x) * 180 / PI});
  }
  for (let i = 0; i < D.prizes; i++) {
    spawnPickup(s, i % 3 ? 'cash' : 'gold', randRange(s, 'demo', D.prizeMinX, D.prizeMaxX),
      randRange(s, 'demo', D.prizeMinY, D.prizeMaxY), D.prizeTtl);
  }
  for (const [type, x, y] of D.extras) spawnPickup(s, type, x, y, D.prizeTtl);
}

// The bot's input for this step (and the demo's trickle of new enemies).
export function demoInput(s: Sim): InputFrame {
  const w = s.w, p = w.players[0];
  if (!p) return NEUTRAL_INPUT;
  if (w.enemies.length < D.enemies && rand(s, 'demo') < s.dt * D.refillRate) {
    spawnEnemy(s, rand(s, 'demo') < D.runnerShare ? 'runner' : 'grunt', randInt(s, 'demo', 0, 3));
  }
  const target = minBy(w.enemies.filter(e => !e.dead), e => dist2(e, p));
  const path = D.path;
  const tx = path.x + sin(w.t * path.fx) * path.ax, ty = path.y + sin(w.t * path.fy) * path.ay;
  const axis = (d: number) => Math.max(-127, Math.min(127, Math.round(d * 3)));
  const aim = target ? quantizeAim(atan2(target.y - p.y, target.x - p.x)) : 0;
  return {...NEUTRAL_INPUT, mx: axis(tx - p.x), my: axis(ty - p.y), aim, fire: !!target};
}
