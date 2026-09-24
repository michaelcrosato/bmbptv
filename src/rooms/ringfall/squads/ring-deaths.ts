// When an enemy falls (legacy hDeath): leaders' Grunts panic, a Hunter's partner goes berserk, Silent Judgment's
// fall opens extraction, and the fallen may leave a field weapon, cash or a medkit.
import {dist, pushRolling} from '../../../core/core-api.ts';
import {announce, floatText, nextId, rand, spawnPickup, tune, type Enemy, type Sim} from '../../../sim/sim-api.ts';
import {RING_COLORS, RING_FLOATS, RING_LOOT, RING_TEXT} from '../ringfall.data.ts';
import {RING_CAPS, isRingFoe, ringFoe, ringRoom, type RingGunId} from '../ringfall-state.ts';
import {RING_TUNE} from '../ringfall-tuning.ts';
import {ringBurst, ringPulse, ringSay} from '../field/ring-fx.ts';
import {ringForgetRoute} from '../field/ring-route.ts';
import {ringAddMed} from '../mission/ring-supply.ts';

// The enemyDeath hook (the shared game has already credited the kill).
export function ringFoeDeath(s: Sim, e: Enemy, noDrop: boolean): void {
  if (!isRingFoe(e)) return;
  const r = ringRoom(s);
  r.stats.kills++;
  ringBurst(s, e.x, e.y, RING_COLORS[e.type] ?? '#94c5d2', e.type === 'rfHunter' ? 2 : 1);
  pushRolling(r.corpses, {x: e.x, y: e.y, type: e.type, aim: e.aim, t: 18}, RING_CAPS.corpses);
  ringForgetRoute(r, e.id);
  if (e.type === 'rfElite' || e.type === 'rfZealot') leaderDown(s, e);
  if (e.type === 'rfHunter') bondBroken(s, e);
  if (e.type === 'rfZealot') {
    r.bossDead = true;
    announce(s, RING_TEXT.zealotDown[0], RING_TEXT.zealotDown[1], '', 2.2, RING_TEXT.zealotDown[2]);
  }
  if (!noDrop) loot(s, e);
}

function leaderDown(s: Sim, e: Enemy): void {
  for (const q of s.w.enemies) {
    if (q.dead || q.type !== 'rfGrunt' || (ringFoe(q).leader !== e.id && dist(e, q) >= 210)) continue;
    const g = ringFoe(q);
    g.fear = tune(s, RING_TUNE.gruntPanic); g.action = 'panic'; g.burst = 0; g.reveal = 1;
    floatText(s, RING_FLOATS.panic[0], q.x, q.y - 18, RING_FLOATS.panic[1], 1);
  }
  ringSay(s, RING_TEXT.leaderDown);
}

function bondBroken(s: Sim, e: Enemy): void {
  const mate = s.w.enemies.find(q => q.id === ringFoe(e).partner && !q.dead);
  if (!mate) return;
  const m = ringFoe(mate);
  m.enraged = true; m.reveal = 3; m.recover = 0.7; mate.shootT = 1;
  announce(s, RING_TEXT.bondBroken[0], RING_TEXT.bondBroken[1], '', 2.2, RING_TEXT.bondBroken[2]);
  ringPulse(s, mate.x, mate.y, '#ffc47b', 60, 0.6);
}

function loot(s: Sim, e: Enemy): void {
  const r = ringRoom(s), gun = RING_LOOT[e.type] as RingGunId | undefined;
  if (gun && rand(s, 'ringfall-loot') < 0.45 && r.racks.length < RING_CAPS.racks) {
    r.racks.push({id: nextId(s), x: e.x, y: e.y, gun, ammo: -1, t: 35, cool: 0, locked: false, dropped: true});
  }
  if (rand(s, 'ringfall-loot') < 0.35) spawnPickup(s, 'cash', e.x, e.y);
  if (rand(s, 'ringfall-loot') < 0.09) ringAddMed(s, e.x, e.y, 25);
}
