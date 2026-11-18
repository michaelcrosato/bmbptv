// The table's rules: serving balls, the magnet (catch, aim assist, launch, heat and tilt), target banks and the
// combo, multiball, waking the Tilt Engine, and the jackpot that clears the room.
import {angleDiff, atan2, clamp, cos, dist, HALF_PI, lineRef, sin, type Vec} from '../../../core/core-api.ts';
import {
  addScore, announce, clearWave, floatText, isAlive, livingPlayers, roomRecord, say, sound, spawnEnemy, spawnPickup,
  tune, type Player, type Sim,
} from '../../../sim/sim-api.ts';
import {TILT_BANK_PRIZES, TILT_COLORS, TILT_TARGETS} from '../tilt.data.ts';
import {
  TILT_ENGINE, liveEngine, newAssault, pinOf, tBurst, tenemy, tiltOf, tNotice, type TiltBall, type TiltState,
} from '../tilt-state.ts';
import {TILT_KEYS as K} from '../tilt-tuning.ts';

// A new ball fired from (x, y) at launch speed. Null when the table is cleared or holds the maximum.
export function serve(s: Sim, t: TiltState, x = 480, y = 424, angle = -HALF_PI, owner = 0): TiltBall | null {
  if (t.stage === 'clear' || t.balls.length >= tune(s, K.ballCap)) return null;
  const v = tune(s, K.launchSpeed);
  const b: TiltBall = {id: ++t.serial, x, y, vx: cos(angle) * v, vy: sin(angle) * v, charge: 0, mask: 0, circuits: 0,
    owner, held: -1, holdT: 0, holdMax: 1, aim: angle, bumpCD: 0, hitCD: 0, lastHit: 0, dead: false};
  t.balls.push(b);
  tBurst(s, x, y, '#b2ede3', 0.6);
  return b;
}

// Aim assist: snap to an unbroken target, or the core while it is open or about to open, within 0.24 rad.
export function aimFor(s: Sim, t: TiltState, q: Player, b: Vec): number {
  const aim = Number.isFinite(q.aim) ? q.aim : -HALF_PI;
  if (!tune(s, K.aimAssist)) return aim;
  const options: Vec[] = TILT_TARGETS.filter((_, i) => !t.targets[i]);
  const core = liveEngine(s), cr = core && tenemy(core);
  if (core && cr && (cr.open || cr.warm) && cr.pause <= 0) options.push(core);
  let best = 0.24, a = aim;
  for (const o of options) {
    const to = atan2(o.y - b.y, o.x - b.x), off = Math.abs(angleDiff(aim, to));
    if (off < best) { best = off; a = to; }
  }
  return a;
}

export function launch(s: Sim, t: TiltState, q: Player, b: TiltBall, auto = false): void {
  const a = aimFor(s, t, q, b), v = tune(s, K.launchSpeed);
  Object.assign(b, {held: -1, holdT: 0, owner: q.pid, vx: cos(a) * v, vy: sin(a) * v, charge: Math.max(b.charge, 1),
    hitCD: 0, lastHit: 0});
  pinOf(q).magnetCD = 0.28;
  t.flipper = 0.22;
  tBurst(s, b.x, b.y, '#b4f6e5', 0.65);
  sound(s, 'laser');
  // Automatic launches and launches during a tilt add no heat: holding a ball never tilts the machine.
  if (auto || t.lockT > 0) { tNotice(s, t, lineRef(auto ? 'room.tilt.auto' : 'room.tilt.launched'), 1.7,
    q.pid); return; }
  t.heat = clamp(t.heat + tune(s, K.heatPerLaunch), 0, 100);
  if (t.heat >= 100) overheat(s, t);
  else tNotice(s, t, lineRef('room.tilt.launched'), 1.7, q.pid);
}

export function overheat(s: Sim, t: TiltState): void {
  t.heat = 100;
  t.lockT = tune(s, K.lockSeconds);
  t.overheats++;
  tNotice(s, t, lineRef('room.tilt.tilt'), 3.5);
  sound(s, 'warning');
}

// The room action (T): launch the held ball, or catch the nearest free ball in range.
export function magnet(s: Sim, p: Player): void {
  const t = tiltOf(s);
  if (!t || s.w.phase !== 'combat' || !isAlive(p) || p.rollT > 0) return;
  const pr = pinOf(p);
  if (pr.magnetCD > 0) return;
  const held = t.balls.find(b => b.held === p.pid);
  if (held) { launch(s, t, p, held); return; }
  if (t.lockT > 0) { tNotice(s, t, lineRef('room.tilt.cooling', {seconds: Math.ceil(t.lockT)}), 1, p.pid); return; }
  let best: TiltBall | null = null, range = tune(s, K.magnetRange) * (t.banks[2] ? 1.4 : 1);
  for (const b of t.balls) {
    const d = dist(b, p);
    if (b.held < 0 && d < range) { range = d; best = b; }
  }
  if (!best) { tNotice(s, t, lineRef('room.tilt.closer'), 2, p.pid); pr.magnetCD = 0.2; return; }
  const hold = tune(s, K.holdSeconds);
  Object.assign(best, {held: p.pid, holdT: hold, holdMax: hold, vx: 0, vy: 0});
  pr.magnetCD = 0.25;
  tNotice(s, t, lineRef('room.tilt.held'), 4, p.pid);
  sound(s, 'power');
  tBurst(s, best.x, best.y, '#84eed6', 0.4);
}

export function bankHit(s: Sim, t: TiltState, i: number, owner: number): void {
  const g = TILT_TARGETS[i];
  if (!g || t.targets[i] || t.stage !== 'banks') return;
  const color = TILT_COLORS[g.bank];
  t.targets[i] = true;
  t.combo++; t.comboT = 3;
  addScore(s, 250 * Math.min(6, t.combo), owner);
  tBurst(s, g.x, g.y, color, 1.5);
  floatText(s, lineRef('room.tilt.target_down'), g.x, g.y + 17, color, 1);
  sound(s, 'cash');
  if (!t.banks[g.bank] && TILT_TARGETS.every((o, j) => o.bank !== g.bank || t.targets[j])) {
    t.banks[g.bank] = true;
    addScore(s, tune(s, K.bankValue), owner);
    spawnPickup(s, TILT_BANK_PRIZES[g.bank], 480, 392, 25);
    tNotice(s, t, lineRef(`room.tilt.bank_${g.bank}`), 4);
    sound(s, 'clear');
  }
  if (t.targets.every(Boolean)) multiball(s, t);
}

// Multiball needs all nine targets down and the three assaults done; whichever finishes second starts it.
export function multiball(s: Sim, t: TiltState): void {
  if (!t.assault.done) { tNotice(s, t, lineRef('room.tilt.finish_assaults'), 3); return; }
  if (t.stage !== 'banks') return;
  Object.assign(t, {stage: 'multiball', multiT: tune(s, K.multiballSeconds), lockT: 0, heat: 0});
  for (let i = 0; i < 3; i++) serve(s, t, 380 + i * 100, 375, -HALF_PI + (i - 1) * 0.4);
  s.w.shots.length = 0;
  tNotice(s, t, lineRef('room.tilt.multiball'), 5);
  announce(s, lineRef('room.tilt.multi_title'), lineRef('room.tilt.multi_text'), 'nuke', 2.5,
    lineRef('room.tilt.multi_sub'));
  sound(s, 'nuke');
}

export function awaken(s: Sim, t: TiltState): void {
  if (t.stage === 'boss' || t.stage === 'clear') return;
  Object.assign(t, {stage: 'boss', multiT: 0, lockT: 0, heat: 0});
  s.w.shots.length = 0; s.w.hazards.length = 0;
  const e = spawnEnemy(s, TILT_ENGINE, 0, {x: 480, y: 168, facing: 90}); // facing in degrees
  if (e) { e.spawn = 1.6; e.shootT = 3; tenemy(e).pause = 0.3; }
  if (t.balls.length < 2) serve(s, t);
  for (const q of livingPlayers(s)) q.invuln = Math.max(q.invuln, 2.5);
  announce(s, lineRef('room.tilt.engine_title'), lineRef('room.tilt.engine_text'), 'boss', 3,
    lineRef('room.tilt.engine_sub'));
  sound(s, 'warning');
}

// Straight to the Engine (practice "TILT ENGINE", Dev Mode): banks and assaults done, two fresh balls.
export function skipToEngine(s: Sim, t: TiltState): void {
  Object.assign(t, {assault: newAssault(s, true), stage: 'banks'});
  t.targets.fill(true); t.banks.fill(true); t.balls.length = 0;
  s.w.enemies.length = 0; s.w.shots.length = 0; s.w.hazards.length = 0;
  serve(s, t, 380, 380);
  serve(s, t, 580, 380);
  awaken(s, t);
}

// The Engine is down: jackpot, then the shared room clear (bonus, gifts, exits).
export function finish(s: Sim, t: TiltState, owner = 0): void {
  if (t.stage === 'clear') return;
  const extra = roomRecord(s).extra;
  Object.assign(extra, {drains: t.drains, overheats: t.overheats, engineDown: 1});
  Object.assign(t, {stage: 'clear', lockT: 0, heat: 0});
  t.balls.length = 0; s.w.enemies.length = 0; s.w.shots.length = 0; s.w.hazards.length = 0;
  for (let i = 0; i < 12; i++) {
    spawnPickup(s, i % 3 ? 'cash' : 'gold', 280 + (i % 6) * 80, 240 + Math.floor(i / 6) * 80, 45);
  }
  addScore(s, tune(s, K.jackpot), owner);
  tBurst(s, 480, 168, '#f8d980', 3);
  clearWave(s);
  tNotice(s, t, lineRef('room.tilt.jackpot'), 8);
  say(s, 'bigMoney');
}
