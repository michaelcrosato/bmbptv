import {expect, it} from 'vitest';
import {angleDiff, atan2} from '../../core/core-api.ts';
import {buildTuningTable as table} from '../../tuning/tuning-api.ts';
import {makeRoomRegistry as reg, makeSim, newRunWorld, placePlayersAtEntry, routeConfig, SIM_TUNING, type Player}
  from '../../sim/sim-api.ts';
import {HOUSE_ROOM as H} from './house-room.ts';
import {HOUSE_TUNING} from './house-tuning.ts';

it('The House aims at the nearest player it can hit: never one out, getting up or away', () => {
  for (const skip of [{lives: 0}, {deadT: 99}, {connected: false}]) {
    const w = newRunWorld({...routeConfig([0, 1, 2].map(() => ({name: 'P', perk: null}))), startRoom: 'house'}, 1);
    const sim = () => makeSim(w, table([...SIM_TUNING, ...HOUSE_TUNING]), reg([H]));
    w.circuit.current = 'house';
    w.room = H.initRoom(sim(), false);
    placePlayersAtEntry(sim(), 2);
    H.enter?.(sim(), 2, false);
    const [near, far, last] = w.players as [Player, Player, Player];
    Object.assign(near, {x: 480, y: 330}, skip);
    Object.assign(far, {x: 700, y: 330});
    Object.assign(last, {x: 100, y: 540});
    for (let i = 0; i < 384; i++) { w.t += 1 / 60; w.phaseT += 1 / 60; H.phaseStep?.(sim()); }
    const lock = w.boss?.aimLocks[0] ?? {x: 0, y: 0, t: 9};
    expect(Math.abs(angleDiff(lock.t, atan2(far.y - lock.y, far.x - lock.x)))).toBeLessThan(1e-9);
    expect(w.boss?.hpScale).toBe(near.connected ? 3 : 2);   // health follows the team
  }
});
