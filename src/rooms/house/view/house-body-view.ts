// The House's body, drawn in code as in the legacy drawBoss: treads, hull, a face that breaks up by phase, cannons
// that become broken mounts, cracks, a hot core and smoke. Fixed shapes are in house-art.data.ts. It turns with the
// arena (only its labels stay upright), so cannons and warnings line up with the world. It animates on b.t.
import {t} from '../../../lang/lang-api.ts';
import {ellipse, INK, line, pxText, rect, ring, type Ctx, type DrawInfo} from '../../../render/render-api.ts';
import type {Boss, World} from '../../../sim/sim-api.ts';
import {HOUSE_CORE_BACK, HOUSE_CORE_FRONT, HOUSE_FACE, HOUSE_HULL, HOUSE_RAGE_DAMAGE, type HouseShape}
  from '../house-art.data.ts';
import {houseAttacks} from '../house-boss.ts';
import {HOUSE_PHASES} from '../house.data.ts';

const TAU = Math.PI * 2;
type Paint = Readonly<Record<string, string>>;

export function drawHouseBody(g: Ctx, b: Boss, w: World, d: DrawInfo): void {
  const x = Math.round(b.x), y = Math.round(b.y), rage = b.phase >= 2, wreck = b.phase === 3;
  const info = HOUSE_PHASES[b.phase - 1] ?? HOUSE_PHASES[0];
  const edge = wreck ? '#ac8270' : rage ? '#df9e75' : '#efcf88';
  const paint: Paint = {body: b.hit > 0 ? '#dcc597' : wreck ? '#584b4a' : rage ? '#976954' : '#af9862', edge,
    eye: rage ? INK.pink : '#baf2b1', screen: rage ? '#402936' : '#253d3a', screen2: rage ? '#623742' : '#355047'};
  ellipse(g, x, y + 48, 81, 22, '#030c1499');
  if (b.dead && Math.floor(d.t * 16) % 3 === 0) return;   // the death flicker
  drawTreads(g, x, y, b.t, wreck);
  drawShapes(g, x, y, HOUSE_HULL, paint);
  if (!wreck) drawShapes(g, x, y, HOUSE_FACE, paint);
  rect(g, x - 30, y + 22, 60, 13, wreck ? '#281f27' : '#283a3d');
  const name = t(wreck ? 'room.house.view.core' : rage ? 'room.house.view.breach' : 'room.house.view.house');
  d.upright(g, x, y + 25, () => pxText(g, name, x, y + 25, 1, edge, 'center'));
  for (const side of [-1, 1]) drawCannon(g, b, w, x, y, side, edge);
  for (const xx of [-48, 45]) {
    for (const yy of [-42, 35]) {
      if (wreck && xx > 0 && yy < 0) continue;
      rect(g, x + xx, y + yy, 4, 4, '#f2dbaa'); rect(g, x + xx + 1, y + yy + 1, 2, 2, '#6e715e');
    }
  }
  if (rage) drawShapes(g, x, y, HOUSE_RAGE_DAMAGE, paint);
  if (wreck) drawCore(g, x, y, b.t, paint);
  if (rage) drawSmoke(g, x, y, b.t, wreck);
  if (b.transitionT > 0) {
    g.globalAlpha = 0.55;
    ring(g, x, y, 84 + Math.sin(b.t * 20) * 3, info.color, 2);
    g.globalAlpha = 1;
    d.upright(g, x, y + 68, () => pxText(g, t('room.house.view.phase', {phase: b.phase}), x, y + 68, 1, info.color,
      'center'));
  }
}

function drawShapes(g: Ctx, x: number, y: number, shapes: readonly HouseShape[], paint: Paint): void {
  for (const s of shapes) {
    if (s[0] === 'r') rect(g, x + s[1], y + s[2], s[3], s[4], paint[s[5]] ?? s[5]);
    else line(g, x + s[1], y + s[2], x + s[3], y + s[4], paint[s[5]] ?? s[5], s[6]);
  }
}

function drawTreads(g: Ctx, x: number, y: number, t: number, wreck: boolean): void {
  for (const side of [-1, 1]) {
    const tx = x + side * 58 - 13;
    rect(g, tx - 3, y - 48, 30, 106, '#08121c'); rect(g, tx, y - 48, 24, 103, wreck ? '#3b464b' : '#5b6869');
    for (let n = 0; n < 13; n++) {
      const yy = y - 44 + n * 7 + Math.floor(t * (wreck ? 31 : 24)) % 7;
      if (wreck && side === 1 && n > 5 && n < 10) { rect(g, tx + 8, yy, 8, 4, '#141c25'); continue; }
      rect(g, tx + 1, yy, 22, 3, wreck ? '#877969' : '#a7ada0'); rect(g, tx + 2, yy + 3, 20, 2, '#293a40');
    }
    rect(g, tx + 5, y - 46, 3, 98, '#22373c'); rect(g, tx + 18, y - 46, 2, 98, '#d6c9a055');
  }
}

// Phase 1: working long guns. They follow their locks while warning (so the gun and its warning line agree),
// otherwise the nearest contestant. Later phases: broken mounts, with a spinner in phase 2.
function drawCannon(g: Ctx, b: Boss, w: World, x: number, y: number, side: number, edge: string): void {
  const a = houseAttacks(b), cx = x + side * 51;
  rect(g, x + side * 39 - 4, y + 20, 8, 14, '#57483c');
  rect(g, x + side * 39 - 3, y + 22, 6, 3, b.phase >= 2 ? INK.pink : INK.gold);
  if (b.phase === 1) {
    drawLongGun(g, cx, y + 14, cannonAngle(b, w, side), edge, a.volleyTell > 0.01 && a.volleyTell < 0.15);
    return;
  }
  rect(g, cx - 10, y + 9, 20, 13, '#14212a'); rect(g, cx - 8, y + 10, 16, 5, '#887666');
  line(g, x + side * 58, y + 17, x + side * 65, y + 30, '#40282b', 3);
  if (b.phase === 3) return;
  ring(g, x + side * 48, y + 14, 10, '#e89070', 3);
  for (let i = 0; i < 3; i++) {
    const t = a.sweepAngle + i * TAU / 3;
    rect(g, x + side * 48 + Math.cos(t) * 8 - 2, y + 14 + Math.sin(t) * 8 - 2, 4, 4, '#ffd1a0');
  }
}

function cannonAngle(b: Boss, w: World, side: number): number {
  const lock = b.aimLocks[side < 0 ? 0 : 1];
  if (lock && houseAttacks(b).volleyTell > 0) return lock.t;
  let tx = b.x, ty = b.y + 200, best = Infinity;
  for (const p of w.players) {
    const dd = (p.x - b.x) * (p.x - b.x) + (p.y - b.y) * (p.y - b.y);
    if (p.connected && p.hp > 0 && p.deadT <= 0 && dd < best) { best = dd; tx = p.x; ty = p.y; }
  }
  return Math.atan2(ty - b.y - 14, tx - b.x - side * 51);
}

// The legacy long gun (drawGun with long=true), rotated to its aim.
function drawLongGun(g: Ctx, x: number, y: number, a: number, color: string, muzzle: boolean): void {
  g.save();
  g.translate(Math.round(x), Math.round(y));
  g.rotate(a);
  rect(g, -5, -5, 34, 10, '#08131c'); rect(g, 0, -4, 24, 7, '#798e8d'); rect(g, 2, -4, 22, 2, '#ced8be');
  rect(g, 1, 1, 10, 3, '#405760'); rect(g, 3, -3, 6, 4, color); rect(g, 23, -3, 5, 6, '#1a2a35');
  rect(g, -1, 3, 5, 6, '#182a35');
  if (muzzle) { rect(g, 28, -4, 6, 8, INK.gold); rect(g, 34, -2, 5, 4, '#fff6ca'); }
  g.restore();
}

// The hot core pulses; flames lick the top corners.
function drawCore(g: Ctx, x: number, y: number, t: number, paint: Paint): void {
  drawShapes(g, x, y, HOUSE_CORE_BACK, paint);
  const pulse = (Math.sin(t * 9) + 1) / 2, coreY = y - 10;
  ring(g, x, coreY, 21, '#963d45', 5); ring(g, x, coreY, 15, '#f47961', 4);
  ellipse(g, x, coreY, 10 + pulse * 2, 10 + pulse * 2, '#ffbe75');
  drawShapes(g, x, y, HOUSE_CORE_FRONT, paint);
  for (const side of [-1, 1]) {
    const h = 9 + Math.round((Math.sin(t * 15 + side) + 1) * 5), fx = x + side * 40;
    rect(g, fx - 4, y - 48 - h, 8, h, '#cc5743'); rect(g, fx - 2, y - 47 - h * 0.72, 4, h * 0.72, '#ffb966');
    rect(g, fx - 1, y - 49 - h * 0.45, 2, h * 0.45, '#fff0a7');
  }
}

// Visual smoke only: drawing never creates objects or changes the simulation.
function drawSmoke(g: Ctx, x: number, y: number, t: number, wreck: boolean): void {
  for (let i = 0; i < (wreck ? 5 : 3); i++) {
    const f = (t * (wreck ? 0.72 : 0.4) + i * 0.23) % 1;
    const sx = x + (wreck ? 37 : -39) + Math.sin(i * 2 + f * 4) * 8, sy = y - 45 - f * 38;
    g.globalAlpha = (1 - f) * (wreck ? 0.32 : 0.2);
    ellipse(g, sx, sy, 5 + f * 8, 5 + f * 6, wreck ? '#8d7b77' : '#8c8d86');
  }
  g.globalAlpha = 1;
}
