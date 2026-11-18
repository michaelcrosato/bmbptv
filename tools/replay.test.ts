// A recorded route run replays exactly in Node, with the real rooms: the simulation is deterministic end to end.
import {describe, expect, it} from 'vitest';
import {NEUTRAL_INPUT, type InputFrame} from '../src/core/core-api.ts';
import {ROOM_SIMS} from '../src/rooms/room-sims.ts';
import {buildTuningTable} from '../src/tuning/tuning-api.ts';
import {checkSession, makeRoomRegistry, newRunWorld, replaySession, routeConfig, runPlayer, SessionRecorder,
  SIM_TUNING, step} from '../src/sim/sim-api.ts';

const decls = [...SIM_TUNING, ...ROOM_SIMS.flatMap(r => r.tuning)];
const rooms = makeRoomRegistry(ROOM_SIMS);
const frame = (i: number): InputFrame => ({...NEUTRAL_INPUT, mx: ((i >> 5) % 3 - 1) * 127, my: ((i >> 6) % 3 - 1) * 90,
  aim: (i * 53) % 4096, fire: i % 4 !== 0, action: i % 400 === 0 ? 1 : 0});

// Simulated time: a busy machine may take longer, so the guard against hangs is generous (plan 0.4).
const SLOW = {timeout: 60_000};

describe('sessions', SLOW, () => {
  it('replay a recorded run exactly, and notice a changed input', () => {
    const tuning = buildTuningTable(decls), config = routeConfig([runPlayer('P1', ['samus'])]);
    const w = newRunWorld(config, 99), rec = new SessionRecorder({build: 'test', seed: 99, config, tuning});
    const ctx = {tuning, rooms};
    for (let i = 0; i < 3600; i++) {
      const frames = [frame(i)];
      step(w, frames, [], ctx);
      rec.record(frames, [], w);
    }
    const session = rec.session();
    const checked = checkSession(JSON.parse(JSON.stringify(session)));
    expect(checked.ok).toBe(true);
    if (!checked.ok) return;
    expect(replaySession(checked.session, decls, rooms).ok).toBe(true);
    const bent = JSON.parse(JSON.stringify(checked.session));
    for (const entry of bent.steps.slice(400, 1200)) { // while the contestant is still in play
      const parts = String(entry.f[0]).split(',');
      parts[1] = parts[1] === '127' ? '-127' : '127'; // push the stick the other way
      entry.f[0] = parts.join(',');
    }
    expect(replaySession(bent, decls, rooms).ok).toBe(false);
  });
});
