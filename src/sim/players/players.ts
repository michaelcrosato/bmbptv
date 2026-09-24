// Players: each step's input, movement (one integrator for the host, guests' replays and prediction), firing,
// protection timers, getting hit, death and respawn, and placing players at a room's entry. Every function takes the
// player it acts on: there is no "current player".
// OWNER: wave-1 agent "players-weapons". The bodies below are the walking skeleton.
import {aimAngle, clamp, dist, minBy, moveVector, type InputFrame} from '../../core/core-api.ts';
import {usePerkAction, stepPerkTimers} from '../perks/perks.ts';
import {tickSpecialWeapons, firePlayer, resetWeaponInventory} from '../weapons/weapons.ts';
import {explodeFx, floatText, sound} from '../world/fx.ts';
import type {Sim} from '../world/sim-context.ts';
import {BOUNDS} from '../world/world-new.ts';
import type {Player, Side} from '../world/world-types.ts';

const FIRING_PHASES = ['combat', 'boss', 'intro', 'bossIntro', 'demo'];

export function isAlive(p: Player): boolean { return p.connected && p.lives > 0 && p.deadT <= 0; }
export function livingPlayers(s: Sim): Player[] { return s.w.players.filter(isAlive); }
export function nearestLiving(s: Sim, x: number, y: number): Player | undefined {
  return minBy(livingPlayers(s), p => (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y));
}

// One step for every connected player with lives, reading the input frame given for it.
export function stepPlayers(s: Sim, frames: readonly InputFrame[]): void {
  for (const p of s.w.players) {
    const input = frames[p.pid];
    if (input) p.input = input;
    if (!p.connected || p.lives <= 0) continue;
    stepPlayer(s, p, p.input);
  }
}

function stepPlayer(s: Sim, p: Player, input: InputFrame): void {
  const dt = s.dt;
  p.fireT = Math.max(0, p.fireT - dt);
  p.invuln = Math.max(0, p.invuln - dt);
  p.shield = Math.max(0, p.shield - dt);
  p.invulnerabilityT = Math.max(0, p.invulnerabilityT - dt);
  stepPerkTimers(s, p);
  tickSpecialWeapons(s, p);
  if (p.deadT > 0) {
    p.deadT -= dt;
    if (p.deadT <= 0) respawn(s, p);
    return;
  }
  p.stats.aliveTime += dt;
  p.aim = aimAngle(input.aim);
  s.room?.playerTick?.(s, p, input);
  if (input.action > 0) usePerkAction(s, p);
  if (input.room > 0) s.room?.action?.(s, p);
  p.stats.distance += movePlayer(s, p, input);
  if (input.fire && p.rollT <= 0 && FIRING_PHASES.includes(s.w.phase)) firePlayer(s, p, p.aim);
}

// The one movement integrator. Returns the distance moved.
export function movePlayer(s: Sim, p: Player, input: InputFrame): number {
  const v = moveVector(input), dt = s.dt;
  const speed = p.speed * (s.room?.playerSpeed?.(s, p) ?? 1);
  const custom = s.room?.playerMotion?.(s, p, input, speed);
  const dx = custom ? custom.x : v.x * speed * dt, dy = custom ? custom.y : v.y * speed * dt;
  const x0 = p.x, y0 = p.y;
  if (!s.room?.movePlayer?.(s, p, dx, dy)) { p.x += dx; p.y += dy; }
  clampToRoom(p);
  p.moving = Math.sqrt(dx * dx + dy * dy) > 0.03;
  if (p.moving) p.walk += dt * 13;
  return dist({x: x0, y: y0}, p);
}

export function clampToRoom(p: Player): void {
  p.x = clamp(p.x, BOUNDS.l, BOUNDS.r);
  p.y = clamp(p.y, BOUNDS.t, BOUNDS.b);
}

export function grantInvulnerability(_s: Sim, p: Player, seconds = 6): void {
  p.invulnerabilityT = Math.max(p.invulnerabilityT, seconds);
  p.invulnerabilityMax = Math.max(p.invulnerabilityT, seconds, 0.001);
}

// A hit on a player: shields, vehicles and protection first, then a lost life.
export function hitPlayer(s: Sim, p: Player, amount = 25): void {
  if (!isAlive(p) || p.rollT > 0 || p.invuln > 0 || p.invulnerabilityT > 0 || s.w.config.kind === 'demo') return;
  if (s.room?.hitPlayer?.(s, p, amount)) return;
  p.lives--;
  p.stats.deaths++;
  p.deadT = 0.85;
  p.invuln = 3.8;
  resetWeaponInventory(s, p);
  s.w.team.chain = 0; s.w.team.mult = 1; s.w.team.freeze = 0.12;
  explodeFx(s, p.x, p.y, 45, '#a9f5cf', true);
  sound(s, 'death');
  floatText(s, 'CONTESTANT DOWN', p.x, p.y - 25, '#ff678d', 2);
  s.room?.playerDeath?.(s, p);
  if (p.lives <= 0) p.outSince = s.w.t;
}

export function respawn(s: Sim, p: Player): void {
  p.deadT = 0;
  if (p.lives <= 0) return;
  p.x = 480; p.y = 380;
  s.room?.respawn?.(s, p);
  grantInvulnerability(s, p);
}

const ENTRY_SPOTS = [{x: 480, y: 113}, {x: 851, y: 280}, {x: 480, y: 445}, {x: 109, y: 280}];

// Put every connected player at a room's entry, spread along the wall.
export function placePlayersAtEntry(s: Sim, side: Side): void {
  const spot = s.room?.entryPoint?.(side) ?? ENTRY_SPOTS[side] ?? ENTRY_SPOTS[2];
  const players = s.w.players.filter(p => p.connected);
  players.forEach((p, i) => {
    const off = (i - (players.length - 1) / 2) * 32;
    p.x = spot.x + (side % 2 === 0 ? off : 0);
    p.y = spot.y + (side % 2 === 0 ? 0 : off);
    p.invuln = Math.max(p.invuln, 2.5);
  });
  s.w.circuit.entry = side;
  s.w.circuit.doorLock = 1;
}
