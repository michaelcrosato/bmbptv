// The keep's fixed props: door arches, teleport pads, spike plates, the warded King behind the gate, walls, gates,
// the outer stonework, torches, floor marks and the King's charge line.
import {t as say} from '../../../lang/lang-api.ts';
import {ellipse, line, pxText, rect, ring, type Ctx, type DrawInfo} from '../../../render/render-api.ts';
import type {World} from '../../../sim/sim-api.ts';
import {
  GNT_ARCHES, GNT_GATES, GNT_STONE_ART, GNT_TELEPORTS, GNT_TORCHES, GNT_TRAPS, GNT_WALLS,
} from '../gauntlet.data.ts';
import type {GntEnemy, GntRoom} from '../gauntlet-state.ts';
import {gntTorchSprite} from './gauntlet-floor-view.ts';
import {gntDrawMonster} from './gauntlet-monster-view.ts';
import {gntFaded, gntPath, gntRune, gntStone} from './gauntlet-shapes-view.ts';

// The four door arches: bars while closed, a green glow while open.
export function gntDrawArches(g: Ctx, w: World): void {
  GNT_ARCHES.forEach(([x, y, a], side) => {
    const open = w.circuit.portals.some(p => p.side === side), sill = open ? '#addca1' : '#796f54';
    g.save();
    g.translate(x, y);
    g.rotate(a);
    rect(g, -37, -18, 74, 38, '#131c1a');
    rect(g, -41, -18, 8, 43, '#646951');
    rect(g, 33, -18, 8, 43, '#646951');
    rect(g, -41, -18, 82, 8, '#939078');
    if (!open) for (let bx = -29; bx <= 29; bx += 10) rect(g, bx, -8, 4, 28, '#565c47');
    line(g, -32, 18, 32, 18, sill, 3);
    if (open) gntFaded(g, 0.2, () => rect(g, -32, -10, 64, 33, '#92f0a5'));
    g.restore();
  });
}

function teleports(g: Ctx, turn: number, d: DrawInfo): void {
  for (const pad of GNT_TELEPORTS) {
    gntFaded(g, 0.12, () => ellipse(g, pad.x, pad.y, 31, 25, '#b9a2ff'));
    gntFaded(g, 0.8, () => gntRune(g, pad.x, pad.y, 23, '#b7a1e2', turn * 0.25));
    d.upright(g, pad.x, pad.y, () => pxText(g, pad.label, pad.x, pad.y - 5, 1, '#e6d2ff', 'center'));
  }
}

function traps(g: Ctx, room: GntRoom, t: number): void {
  GNT_TRAPS.forEach((plate, i) => {
    const state = room.traps[i];
    rect(g, plate.x, plate.y, plate.w, plate.h, '#242b25');
    for (let y = plate.y + 6; y < plate.y + plate.h; y += 10) {
      for (let x = plate.x + 7; x < plate.x + plate.w; x += 12) {
        ellipse(g, x, y, 3, 2, '#090f10');
        if (state?.active) gntPath(g, [[x - 4, y + 2], [x, y - 8], [x + 3, y + 2]], '#c2c3ab', '#ede2c0', 0.6);
      }
    }
    if (!state?.warn) return;
    gntFaded(g, state.active ? 0.25 : 0.16 + 0.1 * Math.sin(t * 12), () =>
      rect(g, plate.x, plate.y, plate.w, plate.h, state.active ? '#f28856' : '#efbe69'));
    g.strokeStyle = '#e4b668';
    g.lineWidth = 1;
    g.strokeRect(plate.x, plate.y, plate.w, plate.h);
  });
}

// While the seals hold, the King waits behind a ward inside the keep.
function ward(g: Ctx, room: GntRoom, turn: number, t: number, d: DrawInfo): void {
  if (room.bossDead || room.stage !== 'seals') return;
  const king = {type: 'gWarden', x: 480, y: 181, r: 27, walk: 0, hit: 0, spawn: 0, tell: 0, hp: 1, maxHp: 1, id: 0,
    phase: 1, pause: 1, kind: '', source: -1};
  gntFaded(g, 0.48, () => d.upright(g, 480, 181, () => gntDrawMonster(g, king, t)));
  gntFaded(g, 0.22, () => gntRune(g, 480, 181, 56, '#bc99d5', turn * 0.12));
  // Under the keep's food (480, 224) and its label, above the gold gate.
  const warded = say('room.gauntlet.view.warded', {count: 4 - room.destroyed});
  d.upright(g, 480, 258, () => pxText(g, warded, 480, 258, 0.8, '#cab5ce', 'center'));
}

function gate(g: Ctx, w: typeof GNT_GATES[number], turn: number, d: DrawInfo): void {
  const color = w.key === 'gate' ? '#d4ae59' : w.key === 'crown' ? '#a4acc0' : '#8c75b2';
  rect(g, w.x + 4, w.y + 5, w.w, w.h, '#081210b0');
  rect(g, w.x, w.y, w.w, w.h, '#212525');
  if (w.w > w.h) {
    for (let x = w.x + 4; x < w.x + w.w; x += 9) {
      rect(g, x, w.y, 3, w.h, color);
      rect(g, x + 1, w.y, 1, w.h, '#e8d7a27d');
    }
    rect(g, w.x, w.y + 7, w.w, 4, '#6f5a39');
    rect(g, w.x, w.y + 23, w.w, 4, '#6f5a39');
  } else {
    for (let y = w.y + 3; y < w.y + w.h; y += 9) rect(g, w.x, y, w.w, 3, color);
    rect(g, w.x + 5, w.y, 3, w.h, color);
    rect(g, w.x + 23, w.y, 3, w.h, color);
  }
  if (w.key === 'gate') {
    d.upright(g, 480, 288, () => { rect(g, 469, 277, 22, 22, '#302719'); ring(g, 480, 284, 4, '#f2d386', 2);
      rect(g, 478, 287, 4, 7, '#f2d386'); });
  } else gntFaded(g, 0.5, () => gntRune(g, w.x + w.w / 2, w.y + w.h / 2, 11, color, turn * 0.35));
}

function torches(g: Ctx, room: GntRoom, d: DrawInfo): void {
  const glow = gntTorchSprite(), t = room.time;
  for (const [x, y] of GNT_TORCHES) {
    g.save();
    g.globalCompositeOperation = 'screen';
    g.globalAlpha *= d.effects ? 0.7 + 0.08 * Math.sin(t * 8 + x) : 0.65;
    g.drawImage(glow, x - 96, y - 93);
    g.restore();
    const flick = d.effects ? Math.sin(t * 15 + x) * 2 : 0;
    d.upright(g, x, y, () => {
      rect(g, x - 3, y - 3, 6, 13, '#211e19');
      rect(g, x - 5, y - 3, 10, 4, '#87795d');
      gntPath(g, [[x - 6, y - 4], [x - 5, y - 12], [x, y - 22 - flick], [x + 2, y - 11], [x + 6, y - 5],
        [x + 1, y - 1]], '#e48e46');
      gntPath(g, [[x - 3, y - 5], [x, y - 15 - flick], [x + 3, y - 5]], '#ffe1a0');
    });
  }
}

// Lobbed bones and the King's runes: a disc, a turning rune and a ring closing in until they strike.
function marks(g: Ctx, w: World, turn: number): void {
  for (const h of w.hazards) {
    if (h.source !== 'gauntlet') continue;
    const f = h.max > 0 ? 1 - h.t / h.max : 1;
    gntFaded(g, 0.15, () => ellipse(g, h.x, h.y, h.r, h.r, '#dbaeef'));
    gntFaded(g, 0.8, () => { gntRune(g, h.x, h.y, h.r, '#d9a6e4', turn); ring(g, h.x, h.y, Math.max(2, h.r * (1 - f)),
      '#fff0c2', 2); });
  }
  for (const e of w.enemies) {
    const ge = e.room as GntEnemy | null;
    if (e.type !== 'gWarden' || ge?.action !== 'charge' || ge.windup <= 0) continue;
    const ex = e.x + ge.vx * 0.65, ey = e.y + ge.vy * 0.65;
    gntFaded(g, 0.25, () => line(g, e.x, e.y, ex, ey, '#f49e83', e.r * 2));
    g.save();
    g.globalAlpha *= 0.8;
    g.setLineDash([8, 8]);
    line(g, e.x, e.y, ex, ey, '#efc991', 2);
    g.restore();
  }
}

export function gntDrawKeep(g: Ctx, w: World, d: DrawInfo): void {
  const room = w.room as GntRoom | null;
  if (!room) return;
  const turn = d.effects ? room.time : 0;
  teleports(g, turn, d);
  traps(g, room, d.t);
  ward(g, room, turn, room.time, d);
  for (const wall of GNT_WALLS) gntStone(g, wall);
  for (const gt of GNT_GATES) if (!room[gt.key]) gate(g, gt, turn, d);
  for (const band of GNT_STONE_ART) gntStone(g, band, true);
  torches(g, room, d);
  marks(g, w, turn);
}
