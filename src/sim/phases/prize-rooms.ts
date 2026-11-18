// Prize rooms: The Vault's timed 230-prize sweep, the secret gold sweeps and the prize lounges. After a short grace
// the timer counts down, calls "Ten seconds!" and beeps each of the last seconds; the room ends when time runs out
// or every prize is taken (a clean sweep pays a bonus). Lounges have no timer and count as cleared at once.
import {LOUNGE_SUPPLIES, PRIZE_GRACE_SECONDS, PRIZE_GRIDS, PRIZE_TIMERS,
  VAULT_LAYOUT} from '../../content/content-api.ts';
import {lineRef} from '../../core/core-api.ts';
import {announce, say, stopVoice} from '../broadcast/broadcast.ts';
import {CIRCUIT_TIMES} from '../circuit/circuit.data.ts';
import {finishRoom} from '../circuit/circuit.ts';
import {roomChallenge, roomEntry, roomName} from '../circuit/room-lookup.ts';
import {peekRecord, roomRecord} from '../circuit/room-records.ts';
import {roomTune} from '../circuit/room-tuning.ts';
import {secretDoorLine} from '../circuit/secrets.ts';
import {addScore} from '../combat/combat.ts';
import {spawnPickup} from '../pickups/pickups.ts';
import {REWARD_TUNING} from '../rewards/rewards-tuning.ts';
import type {Sim} from '../sim-types.ts';
import {emit, tune} from '../world/sim-context.ts';
import {sound} from '../world/fx.ts';
import type {RoomId} from '../world/world-types.ts';
import {setPhase} from './phases.ts';
import {vaultLayout} from './vault-layout.ts';

const PERMANENT = VAULT_LAYOUT.ttl;

// The room's timer in seconds (each prize room has its own Dev Mode key, room.<id>.bonus).
export function prizeSeconds(s: Sim, id: RoomId): number {
  const kind = roomEntry(s, id).kind;
  return roomTune(s, id, 'bonus', PRIZE_TIMERS[kind] ?? PRIZE_TIMERS.secretBonus ?? 12);
}

function resetPrizeClock(s: Sim, seconds: number): void {
  const t = s.w.team;
  t.bonusT = seconds; t.bonusValue = 0; t.lastCount = 4; t.tenSecondCalled = false; t.bonusPerfect = false;
}

function clearFloor(s: Sim): void {
  const w = s.w;
  w.enemies.length = 0; w.bullets.length = 0; w.shots.length = 0; w.pickups.length = 0; w.hazards.length = 0;
  w.boss = null;
  s.cache.grid = null;
}

// The Vault: every prize spot filled, the team briefly protected, the doors shut until time is up.
export function startVault(s: Sim): void {
  const w = s.w, id = w.circuit.current, rule = roomEntry(s, id).rule;
  clearFloor(s);
  setPhase(s, 'bonus');
  const seconds = prizeSeconds(s, id);
  resetPrizeClock(s, seconds);
  for (const p of w.players) p.invuln = Math.max(p.invuln, 2);
  for (const d of w.doors) { d.open = 0; d.timer = 0; }
  const spots = vaultLayout(s);
  for (const spot of spots) spawnPickup(s, spot.type, spot.x, spot.y, PERMANENT);
  const sub = rule?.timeLeft !== undefined ?
    lineRef('prize_room.vault.sub', {prizes: spots.length, seconds: rule.timeLeft}) : null;
  announce(s, lineRef('prize_room.vault.title', {count: spots.length}),
    lineRef('prize_room.vault.caption', {count: seconds}), 'bonus', 2.8, sub);
  emit(s, {k: 'crowd'});
}

// A secret gold sweep (timed) or a lounge (no timer; prizes and supplies; the room counts as cleared at once).
export function startSecretPrizes(s: Sim): void {
  const w = s.w, id = w.circuit.current, e = roomEntry(s, id), lounge = e.kind === 'lounge';
  setPhase(s, lounge ? 'secretExit' : 'secretBonus');
  const seconds = lounge ? 0 : prizeSeconds(s, id);
  resetPrizeClock(s, seconds);
  const grid = PRIZE_GRIDS[e.kind] ?? PRIZE_GRIDS.secretBonus;
  if (grid) {
    for (let i = 0; i < grid.count; i++) {
      const col = i % grid.cols, row = Math.floor(i / grid.cols);
      spawnPickup(s, grid.type, grid.x0 + col * grid.xSpan / (grid.cols - 1), grid.y0 + row * grid.dy, PERMANENT);
    }
  }
  if (lounge) {
    for (const [type, x, y] of loungeSupplies(s, e.parent)) spawnPickup(s, type, x, y, PERMANENT);
    finishRoom(s);
  }
  announce(s, roomName(e), roomChallenge(e), 'prize', 2.8,
    lounge ? lineRef('prize_room.lounge_sub') : lineRef('prize_room.gold_sub', {count: seconds}));
}

// A lounge's supplies: its parent plug-in room's own list when it gives one, else the shared heart, protection and
// shield (every lounge promises supplies; the legacy game gave them only in the Sanctuary).
function loungeSupplies(s: Sim, parent: RoomId | null): readonly (readonly [string, number, number])[] {
  const own = parent ? s.rooms.get(parent)?.secretSupplies : undefined;
  return own ? own.map(o => [o.type, o.x, o.y] as const) : LOUNGE_SUPPLIES;
}

// Each step of a timed prize room.
export function stepPrizeTimer(s: Sim): void {
  const w = s.w, t = w.team;
  t.bonusValue = Math.max(t.bonusValue, peekRecord(w).score);
  if (w.phaseT > PRIZE_GRACE_SECONDS) {
    const before = t.bonusT;
    t.bonusT = Math.max(0, t.bonusT - s.dt);
    if (!t.tenSecondCalled && before > 10 && t.bonusT <= 10) { t.tenSecondCalled = true; say(s, 'tenSeconds', true); }
    if (t.bonusT < 6 && Math.floor(t.bonusT) !== t.lastCount) { t.lastCount = Math.floor(t.bonusT); sound(s, 'count'); }
  }
  if (w.pickups.length === 0 || t.bonusT <= 0) finishPrizeRoom(s);
}

// Time is up, or the floor is bare: leftovers vanish, a clean sweep pays, and the exits open.
export function finishPrizeRoom(s: Sim): void {
  const w = s.w, t = w.team, phase = w.phase;
  if (phase !== 'bonus' && phase !== 'secretBonus') return;
  const perfect = w.pickups.length === 0, rec = roomRecord(s);
  rec.extra.timeLeft = t.bonusT;
  rec.extra.perfect = perfect ? 1 : 0;
  stopVoice(s);
  t.bonusPerfect = perfect;
  setPhase(s, phase === 'bonus' ? 'bonusEnd' : 'secretExit');
  w.circuit.doorLock = CIRCUIT_TIMES.doorsAfterChoice;
  if (perfect) {
    const bonus = tune(s, REWARD_TUNING.keys.cleanSweep);
    addScore(s, bonus, -1);
    t.bonusValue += bonus;
  }
  t.bonusValue = Math.max(t.bonusValue, rec.score);
  w.pickups.length = 0;
  finishRoom(s);
  announce(s, lineRef(perfect ? 'prize_room.sweep' : 'prize_room.time_up'),
    lineRef('prize_room.collected', {value: Math.floor(t.bonusValue)}), 'prize', 2.6,
    secretDoorLine(s) ?? lineRef('prize_room.end_sub'));
}
