// Enemy arrivals: squads dropped by Phantoms (with a warning), the bonded Hunter pair and Silent Judgment. Each
// enemy gets its shields and tactics part here (legacy hInitEnemy, hSpawn, hSquad, hDrop, hHunterPair).
import {atan2, cos, keepWhere, pushCapped, sin} from '../../../core/core-api.ts';
import {nearestLiving, nextId, randRange, sound, spawnEnemy, tune, type Enemy, type Sim} from '../../../sim/sim-api.ts';
import {RING_SPECS, RING_SQUADS} from '../ringfall.data.ts';
import {RING_CAPS, ringFoe, ringRoom, type RingFoe, type RingFoeType, type RingSquad} from '../ringfall-state.ts';
import {RING_SHARED, RING_TUNE} from '../ringfall-tuning.ts';
import {ringBurst} from '../field/ring-fx.ts';
import {ringSafe} from '../field/ring-geometry.ts';

// The initEnemy hook: shields scale with the team like health does.
export function ringInitFoe(s: Sim, e: Enemy): RingFoe {
  const base = e.type === 'rfElite' ? tune(s, RING_TUNE.eliteShield) : e.type === 'rfStalker' ?
    tune(s, RING_TUNE.stalkerShield) : e.type === 'rfJackal' ? tune(s, RING_TUNE.jackalShield) :
    e.type === 'rfZealot' ? tune(s, RING_TUNE.bossShield) : 0;
  const shield = base * e.hpScale;
  return {shield, shieldMax: shield, regenT: 0, stun: 0, age: 0, fear: 0, reveal: 0, nails: 0, nailT: 0,
    action: 'patrol', timer: 0, recover: 0, aimLock: 0, dashX: 0, dashY: 0, phase: 1, phaseT: 0, enraged: false,
    partner: 0, dodgeCD: 1, leader: 0, burst: 0, burstT: 0, grenadeT: randRange(s, 'ringfall-ai', 5, 8), evade: 0,
    sword: e.type === 'rfStalker'};
}

export const ringAlive = (s: Sim): number => s.w.enemies.filter(e => !e.dead).length;

// One enemy at a safe spot near (x, y), shown as a drop ring for `warmup` seconds. Null at the enemy cap.
export function ringSpawn(s: Sim, type: RingFoeType, x: number, y: number, warmup = 1.4): Enemy | null {
  if (ringAlive(s) >= tune(s, RING_TUNE.enemyCap)) return null;
  const e = spawnEnemy(s, type, 0, {x, y, facing: 0});
  if (!e) return null;
  const at = ringSafe(x, y, e.r);
  e.x = at.x; e.y = at.y; e.spawn = warmup;
  e.shootT = randRange(s, 'ringfall-ai', 1.5, 3);
  // Silent Judgment's health: the per-type editor's value, scaled by the Ringfall boss setting (210 by default).
  if (type === 'rfZealot') e.hp = e.maxHp = e.baseHp * tune(s, RING_TUNE.bossHP) / RING_SPECS.rfZealot[0] * e.hpScale;
  const q = nearestLiving(s, e.x, e.y);
  e.aim = e.heading = q ? atan2(q.y - e.y, q.x - e.x) : Math.PI / 2;
  ringFoe(e).aimLock = e.aim;
  return e;
}

// A squad around (x, y); every member follows the squad's first Elite.
export function ringSquad(s: Sim, x: number, y: number, kind: RingSquad): Enemy[] {
  const made: Enemy[] = [];
  RING_SQUADS[kind].forEach((type, i) => {
    const a = i * 2.4, e = ringSpawn(s, type, x + (i ? cos(a) * 42 : 0), y + (i ? sin(a) * 28 : 0), 1.5);
    if (e) made.push(e);
  });
  const leader = made.find(e => e.type === 'rfElite')?.id ?? 0;
  for (const e of made) ringFoe(e).leader = leader;
  return made;
}

const stopped = (s: Sim): boolean => ringRoom(s).spawnStopped || tune(s, RING_SHARED.spawnStop);

// Call a Phantom: its squad lands after the drop warning.
export function ringDrop(s: Sim, x: number, y: number, kind: RingSquad): void {
  if (stopped(s)) return;
  const t = tune(s, RING_TUNE.dropWarning);
  if (pushCapped(ringRoom(s).drops, {id: nextId(s), x, y, kind, t, max: t, done: false}, RING_CAPS.drops)) {
    sound(s, 'warning');
  }
}

// Landing Phantoms. A drop that would pass the enemy cap keeps hovering until there is room.
export function ringStepDrops(s: Sim): void {
  const r = ringRoom(s);
  if (tune(s, RING_SHARED.freezeAI)) return;
  for (const d of r.drops) {
    d.t -= s.dt * tune(s, RING_SHARED.spawnRate);
    if (d.t > 0 || ringAlive(s) + 5 > tune(s, RING_TUNE.enemyCap)) continue;
    if (!stopped(s)) { ringSquad(s, d.x, d.y, d.kind); ringBurst(s, d.x, d.y, '#a7b8fe'); }
    d.done = true;
  }
  keepWhere(r.drops, d => !d.done);
}

// The bonded pair: partners, with staggered first attacks.
export function ringHunterPair(s: Sim): void {
  const a = ringSpawn(s, 'rfHunter', 310, 145, 2), b = ringSpawn(s, 'rfHunter', 650, 145, 2);
  if (!a || !b) return;
  ringFoe(a).partner = b.id; ringFoe(b).partner = a.id;
  a.shootT = 1.5; b.shootT = 3.2;
}
