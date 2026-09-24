// High Noon's rules: cars that sway and carry whoever rides them, loot to grab, vaults between roofs (a hop that
// follows its landing car), falls off the roof, enemies that ride their own car and walk around its crates, and the
// Golden Engine on mail car 2, armoured until its boiler opens after each volley.
import {angleDiff, atan2, clamp, cos, distXY, sin, type Vec} from '../../../core/core-api.ts';
import {
  addScore, floatText, hitPlayer, isAlive, notice, tune, type Enemy, type Player, type RoomMarker, type Sim,
} from '../../../sim/sim-api.ts';
import {bump, kitEnemy, kitPlayer, moveBody, pickUpItems, type AnyKitDef} from '../../kit/kit-api.ts';
import {TRAIN_LAYOUT, TRAIN_TEXT} from '../train.data.ts';
import {
  carAt, carX, crates, isMail, onWalkway, trainState, type Car, type TrainEnemy, type TrainPlayer, type TrainState,
} from './train-state.ts';
import {TRAIN_KEYS} from './train-tuning.ts';

const L = TRAIN_LAYOUT;
const rider = (s: Sim, def: AnyKitDef, p: Player) => kitPlayer<TrainPlayer>(s, def, p);
const trainEnemy = (e: Enemy) => kitEnemy<TrainEnemy>(e);

export const trainWalls = (s: Sim) => { const st = trainState(s); return st ? crates(st) : []; };

export function trainStep(s: Sim, st: TrainState, def: AnyKitDef): void {
  for (const car of st.cars) moveCar(s, st, def, car);
  for (const l of st.loot) {
    const car = st.cars[l.car] as Car;
    if (!l.taken) { l.x = car.x + l.offset; l.y = car.y + L.lootY; }
  }
  for (const {item, p} of pickUpItems(s, st.loot, L.grab, q => !rider(s, def, q).leap)) {
    const bag = item.kind === 'bag';
    bump(st, bag ? 'bags' : 'bonds');
    addScore(s, tune(s, bag ? TRAIN_KEYS.bagValue : TRAIN_KEYS.bondValue), p.pid);
    floatText(s, bag ? TRAIN_TEXT.bag : TRAIN_TEXT.bond, item.x, item.y - 24, '#ffdc83', 1);
  }
  for (const e of s.w.enemies) { const k = trainEnemy(e); k.open = Math.max(0, k.open - s.dt); }
}

// A car moves to its place on the track; whoever stands on it (and every enemy riding it) moves with it.
function moveCar(s: Sim, st: TrainState, def: AnyKitDef, car: Car): void {
  const old = car.x;
  car.x = carX(s, car.id, st.time);
  car.dx = car.x - old;
  if (car.dx === 0) return;
  for (const p of s.w.players) {
    if (!isAlive(p) || rider(s, def, p).leap) continue;
    if (Math.abs(p.x - old) < car.w / 2 && Math.abs(p.y - car.y) < car.h / 2) p.x += car.dx;
  }
  for (const e of s.w.enemies) if (!e.dead && trainEnemy(e).car === car.id) e.x += car.dx;
}

// A vault in flight: the landing point rides its car; landing on a mail car that is not the last one counts.
export function trainMove(s: Sim, st: TrainState | null, def: AnyKitDef, p: Player): boolean {
  const q = rider(s, def, p), j = q.leap;
  if (!j || !st || s.w.phase !== 'combat') return false;
  const car = st.cars[j.car];
  if (car) { j.tx = car.x + j.ox; j.ty = car.y + j.oy; }
  j.t = Math.min(1, j.t + s.dt / tune(s, TRAIN_KEYS.vaultTime));
  p.x = j.x + (j.tx - j.x) * j.t;
  p.y = j.y + (j.ty - j.y) * j.t;
  if (j.t < 1) return true;
  const land = carAt(st, p.x, p.y);
  if (land) {
    if (isMail(land) && land.id !== q.landCar) bump(st, 'vaults');
    q.landCar = land.id;
  }
  q.leap = null;
  return true;
}

// Off the roofs and off the walkway: a hit, and back onto the walkway.
export function trainAfterMove(s: Sim, def: AnyKitDef, p: Player): void {
  const st = trainState(s), q = rider(s, def, p);
  if (!st || s.w.phase !== 'combat' || st.stage === 'clear' || q.leap || !isAlive(p)) return;
  if (carAt(st, p.x, p.y) || onWalkway(p)) return;
  p.x = clamp(p.x, L.walkway.l, L.walkway.r);
  p.y = L.fallY;
  hitPlayer(s, p);
  notice(s, TRAIN_TEXT.fell, p.pid);
}

// VAULT: the car whose roof lies closest to the aim (within reach and 0.8 rad); the flight takes 0.38 s.
export function trainAction(s: Sim, def: AnyKitDef, p: Player, ready: boolean): number | null {
  const st = trainState(s), q = rider(s, def, p);
  if (!st || !ready || q.leap) return null;
  const from = carAt(st, p.x, p.y), reach = tune(s, TRAIN_KEYS.vaultReach);
  const ax = p.x + cos(p.aim) * reach, ay = p.y + sin(p.aim) * reach;
  let best: {c: Car; tx: number; ty: number; d: number; diff: number} | null = null;
  for (const c of st.cars) {
    if (c.id === from?.id) continue;
    const tx = clamp(ax, c.x - c.w / 2 + L.vaultInset, c.x + c.w / 2 - L.vaultInset);
    const ty = clamp(ay, c.y - c.h / 2 + L.vaultInset, c.y + c.h / 2 - L.vaultInset);
    const d = distXY(p.x, p.y, tx, ty), diff = Math.abs(angleDiff(p.aim, atan2(ty - p.y, tx - p.x)));
    if (d <= 40 || d >= 260 || diff >= 0.8) continue;
    if (!best || diff < best.diff || (diff === best.diff && d < best.d)) best = {c, tx, ty, d, diff};
  }
  if (!best) { notice(s, TRAIN_TEXT.noRoof, p.pid); return null; }
  q.leap = {x: p.x, y: p.y, tx: best.tx, ty: best.ty, car: best.c.id, ox: best.tx - best.c.x, oy: best.ty - best.c.y,
    t: 0};
  p.invuln = Math.max(p.invuln, tune(s, TRAIN_KEYS.vaultTime) + 0.04);
  return tune(s, TRAIN_KEYS.vaultCooldown);
}

export const trainDodges = (s: Sim, def: AnyKitDef, p: Player) => !!rider(s, def, p).leap;

export function trainReset(s: Sim, def: AnyKitDef, p: Player): void {
  const q = rider(s, def, p);
  q.leap = null;
  q.landCar = -1;
}

// Enemies ride their car: the Engine sits on mail car 2; the rest walk its roof around the crates.
export function trainMoveEnemy(s: Sim, e: Enemy, dx: number, dy: number): boolean {
  const st = trainState(s), k = trainEnemy(e);
  const car = st?.cars[k.car] ?? st?.cars[0];
  if (!st || !car) return false;
  if (e.type === 'xEngine') { e.x = car.x; e.y = car.y; return true; }
  moveBody(s, {walls: () => crates(st, car)}, e, dx, dy);
  const m = L.enemyMargin;
  e.x = clamp(e.x, car.x - car.w / 2 + m, car.x + car.w / 2 - m);
  e.y = clamp(e.y, car.y - car.h / 2 + m, car.y + car.h / 2 - m);
  return true;
}

export function trainWaveSpot(s: Sim, wave: number, i: number): Vec | null {
  const car = trainState(s)?.cars[(wave + i) % 6];
  return car ? {x: car.x, y: car.y - 28} : null;
}

export const trainAfterSpawn = (_s: Sim, e: Enemy, wave: number, i: number) => { trainEnemy(e).car = (wave + i) % 6; };

export function trainAwaken(_s: Sim, st: TrainState, boss: Enemy): void {
  const car = st.cars[L.engineCar] as Car;
  boss.x = car.x; boss.y = car.y;
  trainEnemy(boss).car = car.id;
}

// The Engine opens its boiler as it fires; it is armoured while the boiler is shut.
export function trainAttack(s: Sim, e: Enemy): boolean {
  if (e.type === 'xEngine') trainEnemy(e).open = tune(s, TRAIN_KEYS.boilerOpen);
  return false;
}

export function trainArmor(s: Sim, e: Enemy): number {
  return e.type === 'xEngine' && trainEnemy(e).open <= 0 ? tune(s, TRAIN_KEYS.armor) : 1;
}

export const trainHint = (e: Enemy) => (trainEnemy(e).open > 0 ? TRAIN_TEXT.hintOpen : TRAIN_TEXT.hint);

export function trainMarkers(_s: Sim, st: TrainState): RoomMarker[] {
  return st.loot.filter(l => !l.taken).map(l => ({x: l.x, y: l.y, label: l.kind === 'bag' ? 'MAIL' : 'BOND',
    color: '#ffdc83'}));
}

// Sponsor gifts wait on the main cars' roofs.
export function trainGiftSpot(_s: Sim, x: number): Vec {
  const i = clamp(Math.round((x - L.baseX) / L.gapX), 0, 2);
  return {x: L.baseX + i * L.gapX, y: 364};
}
