// The flow of a kit room: entering it, its step (get-ready countdown, arrivals, supplies, the room's own step, the
// summons), the room action's guards, player movement and resets, the HUD and the secret-room scaffold.
import {clamp, type InputFrame, type LineRef, lineRef, type Vec} from '../../../core/core-api.ts';
import {
  announce, grantInvulnerability, inputBlocked, isAlive, roomChallenge, roomEntry, roomName, roomRecord, setPhase,
    sound,
  spawnPickup, tune,
  type Enemy, type Player, type RoomHud, type Sim,
} from '../../../sim/sim-api.ts';
import type {AnyKitDef, KitState} from '../kit-types.ts';
import {adoptBoss, kitAwaken, kitHint} from './kit-boss.ts';
import {stepSupplies, stepWaves} from './kit-enemies.ts';
import {moveBody, nearestSafe, positionSafe, spotClear} from './kit-geom.ts';
import {bossOf, kitEnemy, kitPlayer, kitState, newKitEnemy, newKitState} from './kit-state.ts';

const ENTRY_GUARD = 3, GUN_TTL = 45;
// Where items may lie (the shared pickup clamp) and the room an item needs around it.
const ITEM_AREA = {l: 100, r: 861, t: 103, b: 454}, ITEM_ROOM = 12;

export function kitInitRoom(s: Sim, def: AnyKitDef, returning: boolean): KitState {
  return def.newState(s, newKitState(s, def, returning), returning);
}

export function kitInitEnemy(s: Sim, def: AnyKitDef, e: Enemy): unknown {
  const base = newKitEnemy();
  return def.newEnemy ? def.newEnemy(s, e, base) : base;
}

// Entering: everyone moves to the room's safe spots with a moment's protection. A first visit starts combat, names
// the room and puts its gun on the floor; a return (the shared code reopens the exits) only checks footing.
export function kitEnter(s: Sim, def: AnyKitDef, returning: boolean): void {
  const st = kitState(s);
  for (const p of s.w.players) {
    if (!p.connected) continue;
    if (!returning || !positionSafe(s, def, p.x, p.y, p.r)) placeAt(s, def, p);
    p.invuln = Math.max(p.invuln, ENTRY_GUARD);
    p.shield = Math.max(p.shield, ENTRY_GUARD);
  }
  if (returning || !st) return;
  setPhase(s, 'combat');
  const entry = roomEntry(s, def.id);
  // The banner's second line is the room's show tagline (the guide's kind); the HUD prompt shows the controls.
  announce(s, roomName(entry), roomChallenge(entry), '', 2.5, lineRef(`room.${def.id}.tagline`));
  spawnPickup(s, tune(s, def.keys.gun), def.gunSpot.x, def.gunSpot.y, GUN_TTL);
  def.onEnter?.(s, st);
}

function placeAt(s: Sim, def: AnyKitDef, p: Player): void {
  const spot = def.rescue(s, p);
  p.x = spot.x;
  p.y = spot.y;
  def.resetPlayer?.(s, p, false);
}

// The room's step (the step hook): combat only, and nothing more once the room is clear.
export function kitStep(s: Sim, def: AnyKitDef): void {
  const st = kitState(s);
  if (!st || s.w.phase !== 'combat' || st.stage === 'clear') return;
  st.time += s.dt;
  st.ready = Math.max(0, st.ready - s.dt);
  for (const p of s.w.players) if (p.connected) { const q = kitPlayer(s, def, p); q.cd = Math.max(0, q.cd - s.dt); }
  if (st.ready > 0) return;
  if (st.stage === 'intro') st.stage = 'objective';
  if (st.bossId < 0) adoptBoss(s, def, st); // a boss that arrived another way (Dev Mode's spawn) takes the stage
  stepWaves(s, def, st);
  stepSupplies(s, def, st);
  def.step?.(s, st);
  if (st.stage === 'objective' && def.objectiveMet(s, st)) kitAwaken(s, def);
}

// The room action (T): only for a living player in combat after the countdown. A success clicks and starts the
// cooldown the room returned.
export function kitAction(s: Sim, def: AnyKitDef, p: Player): void {
  const st = kitState(s);
  if (!st || s.w.phase !== 'combat' || st.stage === 'clear' || st.ready > 0 || !isAlive(p) || p.rollT > 0) return;
  if (inputBlocked(s)) return;
  const q = kitPlayer(s, def, p), cd = def.action(s, p, q.cd <= 0);
  if (cd === null) return;
  q.cd = cd;
  sound(s, 'click', p.pid);
}

// Nothing lands inside a wall or a prop, where it could never be collected (legacy V1): such an item moves to the
// nearest clear spot (the spawnPickup hook; true: placed here).
export function kitSpawnPickup(s: Sim, def: AnyKitDef, type: string, x: number, y: number, ttl: number): boolean {
  const cx = clamp(x, ITEM_AREA.l, ITEM_AREA.r), cy = clamp(y, ITEM_AREA.t, ITEM_AREA.b);
  if (spotClear(s, def, cx, cy, ITEM_ROOM, true)) return false;
  const spot = nearestSafe(s, def, cx, cy, ITEM_ROOM, ITEM_AREA, true);
  if (!spotClear(s, def, spot.x, spot.y, ITEM_ROOM, true)) return false;
  spawnPickup(s, type, spot.x, spot.y, ttl);
  return true;
}

// Player collision (the movePlayer hook): the room's own move first, else slide along the walls.
export function kitMovePlayer(s: Sim, def: AnyKitDef, p: Player, dx: number, dy: number): boolean {
  if (!def.move?.(s, p, dx, dy)) moveBody(s, def, p, dx, dy);
  return true;
}

export function kitMotion(s: Sim, def: AnyKitDef, p: Player, input: InputFrame, speed: number): Vec | null {
  return s.w.phase === 'combat' ? def.motion?.(s, p, input, speed) ?? null : null;
}

// Death, respawn and continue all end the player's room abilities; respawn and continue use the room's safe spot.
export function kitPlayerDeath(s: Sim, def: AnyKitDef, p: Player): void {
  kitPlayer(s, def, p).cd = 0;
  def.resetPlayer?.(s, p, true);
}


export function kitContinue(s: Sim, def: AnyKitDef, p: Player): void {
  placeAt(s, def, p);
  grantInvulnerability(s, p, ENTRY_GUARD);
}

// The HUD (the hud hook). Before the countdown ends the prompt shows the controls; with the boss up, its hint.
export function kitHud(s: Sim, def: AnyKitDef, p: Player): RoomHud {
  const st = kitState(s), boss = bossOf(s);
  const hud: RoomHud = {objective: null, action: null, bossHint: null, boss: null, markers: [], fields: [],
    prompt: null};
  if (!st || st.stage === 'clear') return hud;
  const combat = s.w.phase === 'combat';
  hud.objective = st.stage === 'boss' ? def.bossName : def.objective(s, st, p);
  hud.action = combat ? actionLabel(s, def, p) : null;
  if (boss) {
    hud.bossHint = kitHint(s, def, st, boss);
    hud.boss = {name: def.bossName, hp: boss.hp, max: boss.maxHp, phase: kitEnemy(boss).phase, phases: 3,
      color: def.color};
  }
  hud.markers = def.markers?.(s, st) ?? [];
  hud.fields = def.fields?.(s, st, p) ?? [];
  hud.prompt = !combat || !isAlive(p) ? null : st.ready > 0 ? def.text.controls : boss ? hud.bossHint
    : def.prompt?.(s, st, p) ?? def.text.prompt;
  return hud;
}

// The room's own label, else the cooldown in tenths ("READY 2.4s"), else the action's name.
function actionLabel(s: Sim, def: AnyKitDef, p: Player): LineRef {
  const own = def.actionLabel?.(s, p);
  if (own) return own;
  const cd = kitPlayer(s, def, p).cd;
  return cd > 0 ? lineRef('room.kit.ready', {seconds: Math.ceil(cd * 10 - 1e-9) / 10}) : def.text.action;
}

// The room's own secret condition (the shared code checks hits, time, HP lost, wipes and continues first).
export function kitSecretMet(s: Sim, def: AnyKitDef): boolean {
  const rec = roomRecord(s, def.id);
  return rec.cleared && rec.extra.bossDead === 1 && def.secret.met(rec.extra);
}

// Progress toward it: live stats while the room is being played, the saved summary afterwards.
export function kitSecretProgress(s: Sim, def: AnyKitDef): LineRef {
  const st = kitState(s);
  return def.secret.progress(st && st.stage !== 'clear' ? st.stats : roomRecord(s, def.id).extra);
}
