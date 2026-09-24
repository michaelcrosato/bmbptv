// The Hollow King: wakes when all four seals are broken and the gold gate is open, then fights in three phases
// (fans of royal bolts; rings of arcane bolts with rune marks; the same plus a telegraphed charge) and summons help.
import {atan2, cos, dist, sin, TAU} from '../../../core/core-api.ts';
import {
  announce, hitPlayer, livingPlayers, randRange, sound, tune, type Enemy, type Player, type Sim,
} from '../../../sim/sim-api.ts';
import {GNT_COLORS, GNT_KING_SPOT, GNT_TEXT} from '../gauntlet.data.ts';
import {gEnemy, gRoom} from '../gauntlet-state.ts';
import {GNT, GNT_SHARED} from '../gauntlet-tuning.ts';
import {
  gntBurst, gntFlow, gntLiveCount, gntMark, gntMove, gntSafe, gntSpawn, gntVisible,
} from '../keep/gauntlet-keep-api.ts';
import {GNT_AI, gntFrequency, gntShot} from './gauntlet-monsters.ts';

export function gntKingPhase(e: Enemy): number {
  return e.hp > e.maxHp * 2 / 3 + 0.001 ? 1 : e.hp > e.maxHp / 3 + 0.001 ? 2 : 3;
}

// Wake the King once every seal is broken and the gold gate is open. The side gates open with him.
export function gntAwaken(s: Sim): void {
  const room = gRoom(s);
  if (room.stage !== 'seals' || room.bossDead || room.destroyed < 4 || !room.gate) return;
  room.stage = 'king';
  room.flanks = true;
  const king = gntSpawn(s, 'gWarden', GNT_KING_SPOT.x, GNT_KING_SPOT.y);
  if (king) { king.spawn = 2; gEnemy(king).pause = 2; }
  gntBurst(s, GNT_KING_SPOT.x, GNT_KING_SPOT.y, GNT_COLORS.king, 2);
  announce(s, GNT_TEXT.king[0], GNT_TEXT.king[1], '', 3, GNT_TEXT.king[2]);
  sound(s, 'warning');
}

function changePhase(s: Sim, e: Enemy, phase: number): void {
  const ge = gEnemy(e), text = phase === 2 ? GNT_TEXT.phase2 : GNT_TEXT.phase3;
  Object.assign(ge, {phase, pause: 1.4, action: '', summon: 5});
  e.tell = 0;
  e.shootT = 1.7;
  s.w.shots.length = 0;
  s.w.hazards.length = 0;
  gntBurst(s, e.x, e.y, GNT_COLORS.kingPhase, 2);
  announce(s, text[0], text[1], '', 2.3, text[2]);
}

function touch(s: Sim, e: Enemy, amount: number): void {
  for (const p of livingPlayers(s)) if (dist(e, p) < e.r + p.r) hitPlayer(s, p, amount);
}

function chargeStep(s: Sim, e: Enemy): void {
  const ge = gEnemy(e);
  ge.windup -= s.dt;
  if (ge.windup > 0) { e.tell = ge.windup; return; }
  const bx = e.x, by = e.y;
  gntMove(s, e, ge.vx * s.dt, ge.vy * s.dt);
  ge.pause = 0;
  ge.chargeT = Math.max(0, ge.chargeT - s.dt);
  if (dist({x: bx, y: by}, e) < 1 || ge.chargeT <= 0) {
    Object.assign(ge, {action: '', pause: 0.75});
    e.tell = 0;
    e.shootT = 2;
    gntBurst(s, e.x, e.y, GNT_COLORS.kingCharge, 1.2);
  }
  touch(s, e, 38);
}

function volley(s: Sim, e: Enemy, t: Player, phase: number, aim: number): void {
  if (phase === 1) {
    for (let k = -3; k <= 3; k++) gntShot(s, e, aim + k * 0.19, 195, 'royal');
    return;
  }
  const n = phase === 3 ? 24 : 20, age = gEnemy(e).age;
  for (let i = 0; i < n; i++) gntShot(s, e, i * TAU / n + age * 0.25, phase === 3 ? 205 : 165, 'arcane');
  if (s.w.hazards.length >= 25) return;
  for (let i = 0; i < 3; i++) {
    const x = t.x + randRange(s, GNT_AI, -90, 90), y = t.y + randRange(s, GNT_AI, -75, 75);
    gntMark(s, 'gauntlet-rune', gntSafe(s, x, y, 10), 32, 1.4, 40);
  }
}

// Returns whether a charge began.
function attack(s: Sim, e: Enemy, t: Player, phase: number, aim: number, d: number): boolean {
  const ge = gEnemy(e);
  e.shootT = tune(s, GNT.keys.kingAttack) / (1 + (phase - 1) * 0.18);
  e.tell = 0;
  if (tune(s, GNT_SHARED.enemyFire)) volley(s, e, t, phase, aim);
  if (phase === 3 && tune(s, GNT.keys.kingCharge) && d > 85 && gntVisible(s, e, t, e.r)) {
    Object.assign(ge, {action: 'charge', windup: 0.95, vx: cos(aim) * 385, vy: sin(aim) * 385, chargeT: 0.65});
    e.aim = aim;
    e.tell = 0.95;
    return true;
  }
  return false;
}

function summon(s: Sim, e: Enemy, phase: number): void {
  gEnemy(e).summon = tune(s, GNT.keys.kingSummonGap);
  const cap = Math.min(100, tune(s, GNT.keys.cap));
  let live = gntLiveCount(s);
  for (let i = 0; i < phase * 2 + 2 && live < cap; i++) {
    const type = phase === 3 ? (i % 3 ? 'gGhost' : 'gSorcerer')
      : phase === 2 ? (i % 2 ? 'gDemon' : 'gGrunt') : 'gGrunt';
    const x = e.x + randRange(s, GNT_AI, -70, 70), y = e.y + randRange(s, GNT_AI, -70, 70);
    if (gntSpawn(s, type, x, y)) live++;
  }
}

export function gntKingStep(s: Sim, e: Enemy, t: Player): void {
  const ge = gEnemy(e);
  if (ge.pause > 0) return;
  const phase = gntKingPhase(e);
  if (phase > ge.phase) { changePhase(s, e, phase); return; }
  if (tune(s, GNT.keys.holdKing) && e.hp < e.maxHp * 0.04) e.hp = e.maxHp * 0.04;
  const aim = atan2(t.y - e.y, t.x - e.x), d = dist(e, t);
  e.aim = aim;
  if (ge.action === 'charge') { chargeStep(s, e); return; }
  if (d > 120) {
    const h = gntFlow(s, e, t);
    gntMove(s, e, cos(h) * e.speed * s.dt, sin(h) * e.speed * s.dt);
    e.heading = h;
  }
  e.shootT -= s.dt * gntFrequency(s, 'gWarden');
  e.tell = e.shootT < 0.7 ? Math.max(0, e.shootT) : 0;
  const charging = e.shootT <= 0 && attack(s, e, t, phase, aim, d);
  if (!charging) ge.summon -= s.dt;
  if (ge.summon <= 0 && tune(s, GNT.keys.kingAdds)) summon(s, e, phase);
  touch(s, e, 35);
}
