// The table's flow: entry (players, the first held ball, start pickups, a Dev or practice start stage), the opening
// banner once the rule card is gone, and each step: timers, balls, serves, assaults, the multiball clock, supplies.
import {HALF_PI, lineRef} from '../../core/core-api.ts';
import {
  announce, livingPlayers, rand, randRange, setPhase, sound, spawnPickup, tune, type Sim,
} from '../../sim/sim-api.ts';
import {stepBalls} from './table/tilt-ball.ts';
import {stepAssault} from './table/tilt-enemies.ts';
import {pruneBounces} from './table/tilt-shots.ts';
import {awaken, multiball, serve, skipToEngine} from './table/tilt-table.ts';
import {liveEngine, newAssault, tiltOf, tNotice, type TiltPlayer, type TiltState} from './tilt-state.ts';
import {TILT_KEYS as K, TILT_SHARED as SK} from './tilt-tuning.ts';

export function tiltEnter(s: Sim, returning: boolean): void {
  const t = tiltOf(s);
  if (!t || returning) return; // a cleared table (initRoom): the shared return reopens the exits
  setPhase(s, 'combat');
  const players = s.w.players.filter(p => p.connected);
  players.forEach((p, i) => {
    p.x = 480 + (i - (players.length - 1) / 2) * 32; p.y = 403;
    p.invuln = Math.max(p.invuln, 3);
  });
  const first = serve(s, t, 480, 390), holder = livingPlayers(s)[0];
  if (first && holder) Object.assign(first, {held: holder.pid, holdT: 7, holdMax: 7});
  spawnPickup(s, 'invulnerability', 255, 389, 40);
  spawnPickup(s, tune(s, SK.gun), 705, 389, 40);
  tNotice(s, t, lineRef('room.tilt.start'), 7);
  const stage = s.w.config.loadout === 'engine' ? 'boss' : tune(s, K.startStage);
  if (stage === 'boss') skipToEngine(s, t);
  else if (stage === 'multiball') {
    t.assault = newAssault(s, true);
    t.targets.fill(true); t.banks.fill(true);
    multiball(s, t);
  }
  sound(s, 'go');
}

// The stage's banner once play starts: the rule card clears banners, so one announced on entry would never show.
function opening(s: Sim, t: TiltState): void {
  t.opened = true;
  if (s.w.broadcast.banner) return;
  const say = (part: string, seconds: number, sub = false) => announce(s, lineRef(`room.tilt.${part}_title`),
    lineRef(`room.tilt.${part}_text`), '', seconds, sub ? lineRef(`room.tilt.${part}_sub`) : null);
  if (t.stage === 'banks') say('open', 2);
  else if (t.stage === 'multiball') say('multi', 2.5, true);
  else if (t.stage === 'boss') say('engine', 3, true);
}

function timers(s: Sim, t: TiltState): void {
  const dt = s.dt;
  t.heat = Math.max(0, t.heat - tune(s, K.heatCool) * dt);
  t.lockT = Math.max(0, t.lockT - dt);
  t.flipper = Math.max(0, t.flipper - dt);
  t.comboT = Math.max(0, t.comboT - dt);
  if (t.comboT === 0) t.combo = 0;
  t.perLaunch = tune(s, K.heatPerLaunch);
  t.trails = tune(s, K.trails);
  for (const p of s.w.players) {
    const pr = (p.room ??= {magnetCD: 0}) as TiltPlayer; // a player who joined mid-room gets their part here
    pr.magnetCD = Math.max(0, pr.magnetCD - dt);
  }
}

export function tiltStep(s: Sim): void {
  const t = tiltOf(s), dt = s.dt;
  if (!t) return;
  // The marquee and the display's notices keep running after the clear (the jackpot notice then gives way).
  t.time += dt;
  t.noticeT = Math.max(0, t.noticeT - dt);
  if (s.w.phase !== 'combat') return;
  if (!t.opened) opening(s, t);
  // Safety net: should the Engine vanish without dying (a shared Dev action), wake a fresh one.
  if (t.stage === 'boss' && !liveEngine(s)) { t.stage = 'multiball'; awaken(s, t); }
  timers(s, t);
  pruneBounces(s, t);
  stepBalls(s, t);
  if (t.stage === 'clear') return;
  t.serveT -= dt;
  if (t.balls.length < (t.stage === 'banks' ? 1 : 3) && t.serveT <= 0) {
    serve(s, t, 480, 415, -HALF_PI + randRange(s, 'tilt', -0.28, 0.28));
    t.serveT = tune(s, K.serveGap);
  }
  stepAssault(s, t);
  if (t.stage === 'multiball' && !tune(s, SK.freezeClock)) {
    t.multiT -= dt;
    if (t.multiT <= 0) awaken(s, t);
  }
  if (!tune(s, SK.supplies)) return;
  t.supplyT -= dt;
  if (t.supplyT > 0) return;
  spawnPickup(s, rand(s, 'tilt') < 0.5 ? 'invulnerability' : 'shield', rand(s, 'tilt') < 0.5 ? 245 : 715, 380, 20);
  t.supplyT = tune(s, K.supplyGap);
}
