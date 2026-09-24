// The keep's rules each step: the room clock, spike plates, vitality drain, teleport pads, the gold gate, the King's
// awakening, Death's arrivals, weapon supplies and, after the King falls, the room-clear sequence.
import {dist} from '../../../core/core-api.ts';
import {
  announce, floatText, hitPlayer, livingPlayers, randRange, say, sound, tune, type Player, type Sim,
} from '../../../sim/sim-api.ts';
import {
  GNT_COLORS, GNT_GATE_SPOT, GNT_GUNS, GNT_TELEPORTS, GNT_TEXT, GNT_TRAP_TIMING, GNT_TRAPS,
} from '../gauntlet.data.ts';
import {gPlayer, gRoom, type GntRoom} from '../gauntlet-state.ts';
import {GNT, GNT_SHARED} from '../gauntlet-tuning.ts';
import {gntAwaken, gntSummonDeath} from '../foes/gauntlet-foes-api.ts';
import {gntBurst, gntClearWave, gntDrop, gntInPlay, gntSafe} from '../keep/gauntlet-keep-api.ts';

const SUPPLY = 'gauntlet-supply';

// Plates warn for 1.8 s and strike for the last 0.8 s of each cycle, staggered 1.75 s apart.
function stepTraps(s: Sim, room: GntRoom): void {
  const cycle = tune(s, GNT.keys.trapCycle);
  const on = tune(s, GNT.keys.traps) && s.w.phase === 'combat' && room.stage !== 'clear';
  room.traps.forEach((trap, i) => {
    const clock = room.time + i * GNT_TRAP_TIMING.stagger, t = clock % cycle;
    trap.warn = on && t > cycle - GNT_TRAP_TIMING.warn;
    trap.active = on && t > cycle - GNT_TRAP_TIMING.active;
    trap.round = Math.floor(clock / cycle);
  });
}

function drain(s: Sim, p: Player): void {
  const rate = tune(s, GNT.keys.drain), gp = gPlayer(p);
  if (rate <= 0 || p.invuln > 0 || p.rollT > 0 || p.invulnerabilityT > 0 || p.vehicle) return;
  if (tune(s, GNT_SHARED.god)) return;
  gp.hp = Math.max(0.1, gp.hp - rate * s.dt);
}

// Pads I and II link to each other. A player must step off the pad they arrived on before it works again.
function teleport(s: Sim, p: Player): void {
  const gp = gPlayer(p), on = GNT_TELEPORTS.findIndex(pad => dist(p, pad) < 18);
  if (gp.pad >= 0 && on !== gp.pad) gp.pad = -1;
  if (!tune(s, GNT.keys.teleports) || on < 0 || on === gp.pad || gp.teleCD > 0) return;
  const to = GNT_TELEPORTS[GNT_TELEPORTS[on]?.to ?? 0];
  if (!to) return;
  gntBurst(s, p.x, p.y, GNT_COLORS.teleport, 0.65);
  p.x = to.x;
  p.y = to.y;
  gp.teleCD = 2.4;
  gp.pad = GNT_TELEPORTS.indexOf(to);
  p.invuln = Math.max(p.invuln, 0.6);
  gntBurst(s, p.x, p.y, GNT_COLORS.teleport, 0.65);
}

function goldGate(s: Sim, room: GntRoom, p: Player): void {
  if (room.gate || dist(p, GNT_GATE_SPOT) >= GNT_GATE_SPOT.reach) return;
  if (room.keys < 2) {
    if (room.gateTipT <= 0) { room.gateTipT = 3; floatText(s, 'GATE NEEDS 2 KEYS', 480, 321, GNT_COLORS.gateTip, 1); }
    return;
  }
  room.keys -= 2;
  room.gate = true;
  gntBurst(s, 480, 288, GNT_COLORS.gold, 2);
  sound(s, 'clear');
  // With every seal already broken the King wakes this same step and his banner takes the screen.
  if (room.destroyed >= 4) { say(s, 'powerup', true); return; }
  announce(s, GNT_TEXT.gate[0], GNT_TEXT.gate[1], 'powerup', 2, GNT_TEXT.gate[2]);
}

// Each plate hits a player at most once per activation.
function traps(s: Sim, room: GntRoom, p: Player): void {
  if (p.vehicle || p.invuln > 0 || p.invulnerabilityT > 0) return;
  const gp = gPlayer(p);
  GNT_TRAPS.forEach((plate, i) => {
    const trap = room.traps[i];
    if (!trap?.active || gp.trapHit[i] === trap.round) return;
    const inside = p.x > plate.x - p.r && p.x < plate.x + plate.w + p.r && p.y > plate.y - p.r &&
      p.y < plate.y + plate.h + p.r;
    if (!inside) return;
    gp.trapHit[i] = trap.round;
    hitPlayer(s, p, 28);
  });
}

function playerRules(s: Sim, room: GntRoom, p: Player): void {
  const gp = gPlayer(p);
  gp.potionCD = Math.max(0, gp.potionCD - s.dt);
  gp.teleCD = Math.max(0, gp.teleCD - s.dt);
  gp.tipT = Math.max(0, gp.tipT - s.dt);
  if (p.deadT > 0) return;
  drain(s, p);
  teleport(s, p);
  goldGate(s, room, p);
  traps(s, room, p);
}

// Death's timer runs only while no Death walks, so killing one never calls the next at once.
function reaper(s: Sim, room: GntRoom): void {
  if (tune(s, GNT_SHARED.spawnStop) || room.stage !== 'seals') return;
  if (s.w.enemies.some(e => e.type === 'gDeath' && !e.dead)) return;
  room.reaperT -= s.dt;
  if (room.reaperT > 0 || room.destroyed < 2 || !tune(s, GNT.keys.reaper)) return;
  room.reaperT = tune(s, GNT.keys.reaperGap);
  gntSummonDeath(s, livingPlayers(s)[0], true);
}

function supplies(s: Sim, room: GntRoom): void {
  if (!tune(s, GNT_SHARED.supplies)) return;
  room.supplyT -= s.dt;
  if (room.supplyT > 0) return;
  room.supplyT = tune(s, GNT.keys.supply);
  const p = livingPlayers(s)[0];
  if (!p) return;
  const spot = gntSafe(s, p.x + randRange(s, SUPPLY, -80, 80), p.y + randRange(s, SUPPLY, -65, 65));
  const gun = GNT_GUNS[Math.floor(randRange(s, SUPPLY, 0, GNT_GUNS.length))] ?? 'spread';
  gntDrop(s, gun, spot.x, spot.y, 30);
}

export function gntStep(s: Sim): void {
  const room = gRoom(s);
  room.time += s.dt;
  room.gateTipT = Math.max(0, room.gateTipT - s.dt);
  room.deathTipT = Math.max(0, room.deathTipT - s.dt);
  stepTraps(s, room);
  if (s.w.phase !== 'combat') return;
  if (room.stage === 'clear') {
    if (room.crownT <= 0) return;
    room.crownT -= s.dt;
    if (room.crownT <= 0) gntClearWave(s);
    return;
  }
  for (const p of gntInPlay(s)) playerRules(s, room, p);
  gntAwaken(s);
  reaper(s, room);
  supplies(s, room);
}
