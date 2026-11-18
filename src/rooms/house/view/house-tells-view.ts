// The House's attack warnings on the floor, as in the legacy drawWarnings: the gold "!" on its marked strikes, the
// cannons' locked lines, the spiral's sweep bars, the ram lane and the pulse arcs with their safe gaps.
import {t} from '../../../lang/lang-api.ts';
import {INK, line, pxText, type Ctx, type DrawInfo} from '../../../render/render-api.ts';
import type {Boss, World} from '../../../sim/sim-api.ts';
import {houseAttacks, type HouseAttacks} from '../house-boss.ts';

const TAU = Math.PI * 2;

export function drawHouseFloor(g: Ctx, w: World, d: DrawInfo): void {
  drawMarkLabels(g, w, d);
  const b = w.boss;
  if (b && !b.dead && w.phase === 'boss' && b.transitionT <= 0) drawHouseWarnings(g, b, d);
}

// Its marked strikes are ordinary hazards of type 'bossMark': the shared renderer draws the ring, this the gold "!".
function drawMarkLabels(g: Ctx, w: World, d: DrawInfo): void {
  for (const h of w.hazards) {
    if (h.type === 'bossMark') d.upright(g, h.x, h.y, () => pxText(g, '!', h.x, h.y - 5, 1, INK.gold, 'center'));
  }
}

function drawHouseWarnings(g: Ctx, b: Boss, d: DrawInfo): void {
  const a = houseAttacks(b);
  if (b.phase === 1 && a.volleyTell > 0) drawVolleyTell(g, b);
  if (b.phase === 2) drawSweepBars(g, b, a);
  if (a.tell > 0) drawRamLane(g, b, a, d);
  if (a.coreTell > 0) drawPulseTell(g, b, a, d);
}

// Each cannon's locked line; new: the outer shots of its three-shot fan are drawn faintly too.
function drawVolleyTell(g: Ctx, b: Boss): void {
  g.setLineDash([5, 8]);
  for (const lock of b.aimLocks) {
    for (const off of [-0.14, 0, 0.14]) {
      g.globalAlpha = off === 0 ? 0.48 : 0.18;
      const a = lock.t + off;
      line(g, lock.x, lock.y, lock.x + Math.cos(a) * 430, lock.y + Math.sin(a) * 430, '#edba73', 2);
    }
  }
  g.setLineDash([]);
  g.globalAlpha = 1;
}

function drawSweepBars(g: Ctx, b: Boss, a: HouseAttacks): void {
  g.globalAlpha = 0.42;
  for (const off of [0, Math.PI]) {
    const t = a.sweepAngle + off;
    line(g, b.x + Math.cos(t) * 68, b.y + Math.sin(t) * 68, b.x + Math.cos(t) * 105, b.y + Math.sin(t) * 105,
      '#f69b8b', 3);
  }
  g.globalAlpha = 1;
}

function drawRamLane(g: Ctx, b: Boss, a: HouseAttacks, d: DrawInfo): void {
  const ex = a.endX, ey = a.endY;
  g.globalAlpha = 0.18;
  line(g, b.x, b.y, ex, ey, INK.pink, 104);
  g.globalAlpha = 0.85;
  g.setLineDash([12, 9]);
  line(g, b.x, b.y, ex, ey, INK.pink, 2);
  g.setLineDash([]);
  g.globalAlpha = 1;
  d.upright(g, ex, ey, () => pxText(g, t('room.house.view.ram'), ex, ey - 5, 1, INK.pink, 'center'));
}

// Two pink arcs with a gap either side (the safe lanes), cyan markers in the gaps, and PULSE below.
function drawPulseTell(g: Ctx, b: Boss, a: HouseAttacks, d: DrawInfo): void {
  const radius = 83 + (d.effects ? Math.sin(d.t * 13) * 3 : 0), halfGap = TAU / 18 * 1.5;
  g.globalAlpha = 0.8;
  for (const off of [0, Math.PI]) {
    const t = a.gapAngle + off;
    g.strokeStyle = '#ff819f';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(b.x, b.y, radius, t + halfGap, t + Math.PI - halfGap);
    g.stroke();
    line(g, b.x + Math.cos(t) * (radius - 6), b.y + Math.sin(t) * (radius - 6), b.x + Math.cos(t) * (radius + 35),
      b.y + Math.sin(t) * (radius + 35), INK.cyan, 3);
  }
  g.globalAlpha = 1;
  d.upright(g, b.x, b.y, () => pxText(g, t('room.house.view.pulse'), b.x, b.y + 76, 1, INK.pink, 'center'));
}
