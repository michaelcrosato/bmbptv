import {NEUTRAL_INPUT, quantizeAim, type InputFrame} from './src/core/core-api.ts';
import {kitEnemy, kitPracticeRun, kitSim, kitSteps} from './src/rooms/kit/kit-api.ts';
import {PAINT_ROOM} from './src/rooms/paint/paint-room.ts';
import {teamAt, TEAM, type PaintState, type InkPlayer} from './src/rooms/paint/town/paint-state.ts';
import {PAINT_DEF} from './src/rooms/paint/paint-room.ts';

function fight(seed: number, rollEvery: number) {
  const run = kitPracticeRun(PAINT_ROOM, seed);
  const s0 = kitSim(run);
  PAINT_ROOM.devActions.find(a => a.id === 'endArrivals')?.run(s0);
  for (let i = 0; i < 1200 && (run.w.broadcast.briefing || (run.w.room as PaintState).ready > 0); i++) kitSteps(run, 1, () => NEUTRAL_INPUT);
  const p = run.w.players[0]!;
  p.invuln = 1e9;
  PAINT_ROOM.devActions.find(a => a.id === 'paint.presses')?.run(kitSim(run));
  kitSteps(run, 2, () => NEUTRAL_INPUT);
  const boss = run.w.enemies.find(e => e.type === 'xDirector')!;
  let exposedT = 0, t = 0, i = 0;
  while (!boss.dead && t < 300) {
    const st = run.w.room as PaintState;
    if (teamAt(st, boss.x, boss.y) === TEAM.teal) exposedT += 1 / 60;
    // circle at 200 px from the boss
    const a = i * 0.01, tx = boss.x + Math.cos(a) * 220, ty = boss.y + Math.sin(a) * 180;
    const mx = Math.max(-127, Math.min(127, Math.round((tx - p.x) * 2))), my = Math.max(-127, Math.min(127, Math.round((ty - p.y) * 2)));
    const aim = quantizeAim(Math.atan2(boss.y - p.y, boss.x - p.x));
    const room = rollEvery && i % rollEvery === 0 ? 1 : 0;
    kitSteps(run, 1, () => ({...NEUTRAL_INPUT, mx, my, aim, fire: true, room} as InputFrame));
    t += 1 / 60; i++;
  }
  return {seed, rollEvery, t: t.toFixed(1), exposed: (exposedT / t * 100).toFixed(0) + '%', dead: boss.dead, hp: boss.hp.toFixed(1)};
}
for (const seed of [1, 2, 3]) for (const r of [0, 240]) console.log(JSON.stringify(fight(seed, r)));
