// Wave pacing for combat rooms: the spawn plan (adaptive pressure, timed waves or starting enemies only), which
// enemy comes next from the room's mix, which door it uses, and supply drops. The room editor's test plans use it.
// OWNER: wave-1 agent "circuit-run". The bodies below are the walking skeleton.
import {spawnEnemy, hostileCount} from '../enemies/enemies.ts';
import {randInt, type Sim} from '../world/sim-context.ts';

export function startEncounter(s: Sim): void {
  s.w.encounter = {room: s.w.circuit.current, t: 0, spawned: 0, released: 0, closed: false, spawnT: 0.5, cycle: 44,
    initialCount: 0, door: 0, burst: 0};
}

export function stepEncounter(s: Sim): void {
  const enc = s.w.encounter;
  if (!enc || enc.closed) return;
  enc.t += s.dt;
  enc.spawnT -= s.dt;
  if (enc.spawnT <= 0 && hostileCount(s) < 18) {
    spawnEnemy(s, enc.spawned % 7 === 6 ? 'runner' : 'grunt', randInt(s, 'encounter', 0, 3));
    enc.spawned++;
    enc.spawnT = 0.45;
  }
  if (enc.t >= 75) enc.closed = true;
}
