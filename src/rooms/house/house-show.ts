// The House as a show: the entrance, the intro roll-in, weapon supplies, the death sequence and the $50,000 jackpot.
// Also the HUD, the secret rule and safe spots.
import {clamp, cos, dist, type LineRef, lineRef, minBy, sin, TAU} from '../../core/core-api.ts';
import {
  addScore, announce, explodeFx, finishRoom, flash, floatText, livingPlayers, randPick, randRange,
  resetWeaponInventory, roomRecord, roomState, setPhase, sound, spawnPickup, tune, wipeCapacity,
} from '../../sim/sim-api.ts';
import type {Boss, Player, RoomHud, Side, Sim, Vec} from '../../sim/sim-api.ts';
import {HOUSE_DEATH_SECONDS, HOUSE_DROP_CLEARANCE, HOUSE_ENTRY_DROPS, HOUSE_ENTRY, HOUSE_FIRST_GUN_SPOT,
  HOUSE_GRAND_PRIZE, HOUSE_INTRO_SECONDS, HOUSE_JACKPOT_ITEMS, HOUSE_PHASES, HOUSE_SAFE_SPOTS, HOUSE_SECRET_HURT,
  HOUSE_SUPPLY_GUNS} from './house.data.ts';
import {housePhaseBanner, newHouseBoss, setHousePhase, type HouseRoomState} from './house-boss.ts';
import {stepHouse} from './house-attacks.ts';
import {HOUSE_BOSS, HOUSE_ROOM_TUNING} from './house-tuning.ts';
import {HOUSE_SHARED_KEYS} from './house-tuning.data.ts';

const R = HOUSE_ROOM_TUNING.keys;

export function initHouseRoom(): HouseRoomState { return {supplyT: 9, killer: -1}; }

// First visit: the House waits at the north door; every contestant gets the same fresh start and protection.
// Coming back from the Winner's Lounge, the circuit reopens the won room (the cash-out door); nothing to add here.
export function enterHouse(s: Sim, _entry: Side, returning: boolean): void {
  if (returning) return;
  const w = s.w;
  setPhase(s, 'bossIntro');
  for (const p of w.players) {
    if (!p.connected) continue;
    p.invuln = 5; p.shield = Math.max(p.shield, 5); p.deadT = 0;
    resetWeaponInventory(s, p, 'spread');
    p.wipes = Math.min(p.wipes, wipeCapacity(s, p)); // only the Wipe perk carries stored wipes in, up to its cap
  }
  w.boss = newHouseBoss(s);
  w.doors[0].timer = 4;               // the north door opens: the House rolls in from there
  announce(s, lineRef('room.house.meet.title'), lineRef('room.house.meet.caption'), 'boss', 3.6,
    lineRef('room.house.meet.sub', {prize: HOUSE_GRAND_PRIZE}));
  sound(s, 'warning');
  spawnPickup(s, tune(s, R.gun), HOUSE_FIRST_GUN_SPOT.x, HOUSE_FIRST_GUN_SPOT.y, 30);
  for (const d of HOUSE_ENTRY_DROPS) spawnPickup(s, d.type, d.x, d.y, 30);
  const start = Number(tune(s, HOUSE_BOSS.keys.startPhase));
  if (w.config.skipIntro || start !== 1) setHousePhase(s, start);
}

// The phases The House owns. The jackpot's hand-off to the fans' gift, the gift, the doors and travel run the shared
// way (sim/phases and sim/rewards).
export function housePhaseStep(s: Sim): boolean {
  const w = s.w, b = w.boss;
  switch (w.phase) {
    case 'bossIntro':
      if (b) stepHouse(s, b);
      if (w.phaseT > HOUSE_INTRO_SECONDS) startFight(s);
      return true;
    case 'boss':
      if (b) stepHouse(s, b);
      stepSupplies(s);
      return true;
    case 'bossDeath':
      if (b) stepDeath(s, b);
      return true;
    default:
      return false;
  }
}

function startFight(s: Sim): void {
  setPhase(s, 'boss');
  housePhaseBanner(s, 1, '', 2, false);
}

// A random gun near a random contestant; a shield near the contestant who most needs one (fewest lives).
function stepSupplies(s: Sim): void {
  if (!tune(s, HOUSE_SHARED_KEYS.supplies)) return;
  const room = roomState<HouseRoomState>(s);
  room.supplyT -= s.dt;
  if (room.supplyT > 0) return;
  room.supplyT = tune(s, R.supply);
  const living = livingPlayers(s);
  if (!living.length) return;
  dropNear(s, randPick(s, 'house', living), randPick(s, 'house', HOUSE_SUPPLY_GUNS));
  const needy = minBy(living.filter(p => p.shield < 1), p => p.hp);
  if (needy) dropNear(s, needy, 'shield');
}

// New: a drop never lands under The House (out of reach): too close, it tries the other three quarter turns, then
// moves straight away from The House.
function dropNear(s: Sim, p: Player, type: string): void {
  const a = randRange(s, 'house', 0, TAU), d = randRange(s, 'house', 75, 140), b = s.w.boss;
  const place = (x: number, y: number): Vec => ({x: clamp(x, 150, 815), y: clamp(y, 135, 421)});
  const need = b ? b.r + HOUSE_DROP_CLEARANCE : 0, spot = (t: number) => place(p.x + cos(t) * d, p.y + sin(t) * d);
  let at = spot(a);
  for (const turn of [0.5, 0.25, 0.75]) {
    if (!b || dist(at, b) >= need) break;
    const next = spot(a + turn * TAU);
    if (dist(next, b) > dist(at, b)) at = next;
  }
  const k = b ? need / Math.max(1, dist(at, b)) : 0;
  if (b && k > 1) at = place(b.x + (at.x - b.x) * k, b.y + (at.y - b.y) * k);
  spawnPickup(s, type, at.x, at.y, 17);
}

// Explosions ripple over the wreck, then the final blast pays out.
function stepDeath(s: Sim, b: Boss): void {
  b.deathT += s.dt; b.deathBoom -= s.dt; b.hit = Math.max(0, b.hit - s.dt); // the last hit's flash fades
  if (b.deathBoom <= 0) {
    explodeFx(s, b.x + randRange(s, 'house-fx', -55, 55), b.y + randRange(s, 'house-fx', -44, 44),
      randRange(s, 'house-fx', 24, 55));
    b.deathBoom = 0.15;
  }
  if (s.w.phaseT > HOUSE_DEATH_SECONDS) payJackpot(s, b);
}

function payJackpot(s: Sim, b: Boss): void {
  const w = s.w;
  explodeFx(s, b.x, b.y, 135);
  flash(s, 0.2);
  shareGrandPrize(s);
  creditHouseKill(s);
  for (let i = 0; i < HOUSE_JACKPOT_ITEMS; i++) {
    spawnPickup(s, i % 3 === 0 ? 'gift' : 'gold', b.x + randRange(s, 'house', -135, 135),
      b.y + randRange(s, 'house', -70, 140), 9999);
  }
  floatText(s, lineRef('room.house.prize.float', {prize: HOUSE_GRAND_PRIZE}), b.x, Math.max(b.y + 30, 240),
    '#ffd766', 3); // in the blast, under the banner
  w.boss = null;
  finishRoom(s);
  setPhase(s, 'jackpot');
  announce(s, lineRef('room.house.prize.title', {prize: HOUSE_GRAND_PRIZE}), lineRef('room.house.prize.caption'),
    'win', 3.5,
    lineRef('room.house.prize.sub'));
  sound(s, 'clear');
}

// $50,000 for the team, shared evenly between connected contestants; any odd dollars go to whoever finished it.
function shareGrandPrize(s: Sim): void {
  const players = s.w.players.filter(p => p.connected);
  if (!players.length) { addScore(s, HOUSE_GRAND_PRIZE); return; }
  const share = Math.floor(HOUSE_GRAND_PRIZE / players.length);
  const killer = roomState<HouseRoomState>(s).killer;
  const finisher = players.find(p => p.pid === killer) ?? players[0] as Player;
  const odd = HOUSE_GRAND_PRIZE - share * players.length;
  for (const p of players) addScore(s, share + (p === finisher ? odd : 0), p.pid);
}

// The House counts as a kill for the team, the room record and whoever landed the last hit.
function creditHouseKill(s: Sim): void {
  s.w.team.kills++;
  roomRecord(s).kills++;
  const p = s.w.players[roomState<HouseRoomState>(s).killer];
  if (p) p.stats.kills++;
}

// The HUD while in The House: the boss bar, the current phase's hint, and the objective during the fight.
// No objective leaves the shared one (the gift choice, the doors).
export function houseHud(s: Sim, _p: Player): RoomHud {
  const w = s.w, b = w.boss;
  const hud: RoomHud = {objective: null, action: null, bossHint: null, boss: null, markers: [], fields: [],
    prompt: null};
  if (w.phase === 'bossDeath') hud.objective = lineRef('room.house.objective_down');
  if (w.phase === 'jackpot') hud.objective = lineRef('room.house.objective_jackpot');
  if (!b || b.dead) return hud;
  const phase = Math.max(1, Math.min(3, b.phase)), info = HOUSE_PHASES[phase - 1] ?? HOUSE_PHASES[0];
  hud.boss = {name: lineRef('room.house.name'), hp: b.hp, max: b.maxHp, phase: b.phase, phases: 3, color: info.color};
  // Shown only while The House is off screen.
  hud.markers.push({x: b.x, y: b.y, label: lineRef('rooms.hud.symbols', {symbols: '!'}), color: info.color});
  if (w.phase === 'bossIntro') {
    hud.objective = lineRef('room.house.objective_ready');
    hud.bossHint = lineRef('room.house.hint_ready');
  }
  if (w.phase === 'boss') {
    const title = lineRef(`room.house.phase_${phase}.title`);
    hud.objective = lineRef('room.house.objective', {phase: b.phase, title});
    hud.bossHint = lineRef(b.transitionT > 0 ? 'room.house.hint_break' : `room.house.phase_${phase}.hint`);
  }
  return hud;
}

// The secret: every player at full Health when The House fell. The shared judge applies the entry's rule first (90 s
// of fighting; no hits, wipes or continues).
export function houseSecretMet(s: Sim): boolean {
  const hurt = s.w.circuit.records[HOUSE_ENTRY.id]?.extra.hurtAtDefeat;
  return hurt !== undefined && hurt <= HOUSE_SECRET_HURT;
}

export function houseSecretProgress(s: Sim): LineRef {
  let hurt = s.w.circuit.records[HOUSE_ENTRY.id]?.extra.hurtAtDefeat ?? 0;
  if (s.w.circuit.records[HOUSE_ENTRY.id]?.extra.hurtAtDefeat === undefined) {
    for (const p of s.w.players) if (p.connected) hurt = Math.max(hurt, p.maxHp - Math.max(0, p.hp));
  }
  return lineRef('room.house.secret_progress', {hurt});
}

// A respawn or continue spot too close to The House moves to the listed spot farthest from it.
export function houseSafeSpot(s: Sim, p: Player, spot: Vec): Vec {
  const b = s.w.boss;
  if (!b || b.dead || dist(spot, b) >= b.r + p.r + 60) return spot;
  const best = minBy(HOUSE_SAFE_SPOTS, c => -dist(c, b));
  return best ? {x: best.x, y: best.y} : spot;
}
