// Schedule plans (room editor): timed wave rows. Each row starts at `at`, repeats every `every` seconds until `until`,
// and sends `count` enemies of one type through its doors in turn. Doors light up `warning` seconds before a row is
// due. Groups that would pass the cap wait in a queue; arrivals end when time is up and the queue is empty.
import {pushCapped} from '../../core/core-api.ts';
import type {DoorSide, SpawnPlan} from '../../content/content-api.ts';
import {showCaption} from '../broadcast/broadcast.ts';
import {hostileCount, spawnEnemy} from '../enemies/enemies.ts';
import {WAVE_TEXT} from '../phases/phases.data.ts';
import type {Sim} from '../sim-types.ts';
import {LIMITS} from '../world/limits.ts';
import type {Encounter, WaveBatch} from '../world/world-types.ts';
import {crowdFactor, liveProfile} from './plan-builder.ts';

const MAX_DUE_PER_ROW = 200;   // a guard against a row that repeats faster than a step

export function stepSchedule(s: Sim, enc: Encounter, plan: SpawnPlan): void {
  queueDue(s, enc, plan);
  const cap = liveProfile(s, enc.room, plan).cap;
  let live = hostileCount(s);
  while (enc.queue.length && live < cap) {
    const batch = enc.queue[0] as WaveBatch, row = plan.waves[batch.row];
    if (!row || !row.doors.length || batch.left <= 0) { enc.queue.shift(); continue; }
    spawnEnemy(s, row.type, row.doors[batch.spawned % row.doors.length] as DoorSide);
    enc.spawned++; enc.released++; live++; batch.spawned++; batch.left--;
    if (batch.left <= 0) enc.queue.shift();
  }
  if (enc.t >= enc.duration - 1e-7 && !enc.queue.length) {
    enc.closed = true;
    showCaption(s, WAVE_TEXT.noMoreScheduled, 4);
  }
}

// Queue every row that is due, oldest first (then by row), and warn the doors of rows due soon.
function queueDue(s: Sim, enc: Encounter, plan: SpawnPlan): void {
  const due: WaveBatch[] = [];
  plan.waves.forEach((row, i) => {
    let next = enc.next[i] ?? null, guard = 0;
    while (next !== null && next <= enc.t + 1e-7 && guard++ < MAX_DUE_PER_ROW) {
      due.push({row: i, at: next, left: row.count * crowdFactor(s), spawned: 0});
      const after = next + row.every;
      next = row.every > 0 && after <= row.until + 1e-7 ? after : null;
    }
    enc.next[i] = next;
    if (next !== null && next - enc.t <= plan.warning) {
      for (const side of row.doors) {
        const d = s.w.doors[side];
        d.warn = Math.max(d.warn, 0.1);
        d.timer = Math.max(d.timer, 0.4);
      }
    }
  });
  due.sort((a, b) => a.at - b.at || a.row - b.row);
  for (const b of due) pushCapped(enc.queue, b, LIMITS.waveQueue);
}
