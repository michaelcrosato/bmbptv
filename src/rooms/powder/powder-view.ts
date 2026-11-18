// Powder Keg's drawing side: the demolition-yard floor, the brickwork grid, bombs and TNT barrels (lit fuses count
// down, and a fuse under a second shows where its blast will reach), fading blast crosses, the Foreman, fuse runners
// and moles, and the hard-hatted contestant. Legacy xFloor/xDrawPowder/xDrawActor (game.js 2252-2290, 2320-2362).
import {t} from '../../lang/lang-api.ts';
import type {World} from '../../sim/sim-api.ts';
import {cellCenter, isLit, walkCells, type GridBomb} from '../kit/kit-api.ts';
import {
  actorFrame, cachedLayer, drawContestant, drawHuman, drawReady, drawShapes, drawWindup, exitDoors, fill, hoop,
  kitWorld, label, oval, stroke, type KitCtx, type KitDrawInfo, type KitRoomView,
} from '../kit/kit-view.ts';
import {
  FOREMAN_ART, FOREMAN_HIT, POWDER_BLOCKS, POWDER_COLORS, POWDER_EXITS, POWDER_FLOOR, POWDER_HUMAN,
} from './powder.data.ts';
import {POWDER_CELL, POWDER_GRID, type PowderState} from './keg/powder-state.ts';
import './powder.css';

const PREVIEW_FUSE = 1, PREVIEW_REACH = 5;

export const POWDER_VIEW: KitRoomView = {
  id: 'powder',
  exitPoints: POWDER_EXITS,
  floor(g) {
    g.drawImage(cachedLayer('powder-floor', 'v1', 960, 560, 1, paintFloor), 0, 0);
    return true;
  },
  doors: exitDoors,
  below(g, w, d) {
    const st = kitWorld<PowderState>(w);
    if (!st) return;
    g.drawImage(cachedLayer('powder-grid', st.grid.join(''), 960, 560, 1, gg => paintGrid(gg, st.grid)), 0, 0);
    for (const b of st.bombs) if (!b.dead && isLit(b) && b.fuse < PREVIEW_FUSE) drawPreview(g, st, b);
    for (const b of st.bombs) if (!b.dead) drawBomb(g, b, w, d);
    drawBlasts(g, st);
  },
  enemy(g, e, _w, d) {
    if (e.type === 'xForeman') {
      actorFrame(g, e, d, () => drawShapes(g, FOREMAN_ART, 0, 0, e.hit > 0 ? FOREMAN_HIT : null));
      return true;
    }
    drawHuman(g, e, d, {...POWDER_HUMAN, pack: e.type === 'xMole'});
    return true;
  },
  player(g, p, w, d) {
    drawContestant(g, p, w, d, POWDER_COLORS.player, 0, gg => {
      fill(gg, -10, -24, 20, 6, '#f3cb6b');
      fill(gg, -6, -29, 12, 6, '#dfad59');
    });
    return true;
  },
  above(g, w, d) {
    for (const e of w.enemies) if (!e.dead) drawWindup(g, e, '#ffcfad');
    drawReady(g, w, d, POWDER_COLORS.accent);
  },
};

function paintFloor(g: KitCtx): void {
  const f = POWDER_FLOOR;
  fill(g, 0, 0, 960, 560, f.back);
  fill(g, 30, 35, 900, 490, f.frame);
  fill(g, 58, 54, 844, 452, f.pit);
  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 17; col++) {
      fill(g, 72 + col * 48, 64 + row * 48, 47, 47, (row + col) % 2 ? f.cellA : f.cellB);
      fill(g, 75 + col * 48, 67 + row * 48, 4, 4, f.rivet);
    }
  }
  for (let i = 0; i < 30; i++) {
    fill(g, 35 + i * 30, 40, 15, 7, i % 2 ? f.stripeA : f.stripeB);
    fill(g, 35 + i * 30, 515, 15, 7, i % 2 ? f.stripeB : f.stripeA);
  }
  // Clear of the north gate and the practice badge.
  label(g, t(f.titleText), 250, 29, 15, f.title, null, 260);
  label(g, t(f.subText), 710, 28, 10, f.sub, null, 330);
}

// Pillars (riveted steel), bricks (mortar lines) and magazines (a TNT crate in the brick).
function paintGrid(g: KitCtx, grid: readonly number[]): void {
  grid.forEach((v, i) => {
    if (!v) return;
    const [face, top] = POWDER_BLOCKS[v as 1 | 2 | 3], c = cellCenter(POWDER_GRID, i), px = c.x - 22, py = c.y - 22;
    fill(g, px + 3, py + 7, 44, 43, '#131e2bb0');
    fill(g, px, py, 44, 42, face);
    fill(g, px, py, 44, 5, top);
    fill(g, px, py + 37, 44, 5, '#302936');
    if (v === POWDER_CELL.pillar) {
      fill(g, px + 5, py + 8, 34, 26, '#626e83');
      for (const ox of [6, 35]) for (const oy of [8, 31]) fill(g, px + ox, py + oy, 3, 3, '#d3ccc2');
      return;
    }
    stroke(g, px, py + 20, px + 44, py + 20, '#693f45', 3);
    stroke(g, px + 22, py + 5, px + 22, py + 19, '#713e46', 2);
    stroke(g, px + 12, py + 21, px + 12, py + 36, '#713e46', 2);
    if (v !== POWDER_CELL.magazine) return;
    fill(g, px + 10, py + 7, 24, 26, '#f7cb73');
    label(g, t('room.powder.sign.tnt'), c.x, c.y + 4, 11, '#5a3439', null, 34);
  });
}

function drawBomb(g: KitCtx, b: GridBomb, w: World, d: KitDrawInfo): void {
  const lit = isLit(b);
  oval(g, b.x + 3, b.y + 8, 16, 9, '#15202bb0');
  oval(g, b.x, b.y, 14, 15, b.barrel ? '#93533d' : '#18243d');
  hoop(g, b.x, b.y, 14, b.owner < 0 && lit ? POWDER_COLORS.blastEnemy : POWDER_COLORS.blastOwn, 2);
  fill(g, b.x - 3, b.y - 18, 6, 8, '#a98b73');
  stroke(g, b.x, b.y - 17, b.x + 6, b.y - 23, '#e5bc78', 2);
  if (!lit) { label(g, t('room.powder.sign.tnt'), b.x, b.y + 4, 8, '#f8dcab', d, 26); return; }
  const flicker = d.effects ? Math.sin(w.t * 25) ** 2 * 3 : 1.5;
  oval(g, b.x + 6, b.y - 23, 3 + flicker, 3, '#fff1ae');
  label(g, Math.max(0, b.fuse).toFixed(1), b.x, b.y + 5, 10, '#ffe3ad', d);
}

// Where a bomb about to go off will reach: its cross, stopping at pillars and at the first brick.
function drawPreview(g: KitCtx, st: PowderState, b: GridBomb): void {
  g.save();
  g.globalAlpha = 0.22 * (1 - b.fuse / PREVIEW_FUSE) + 0.08;
  const cells = [b.cell];
  for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    cells.push(...walkCells(POWDER_GRID, b.cell, dc, dr, PREVIEW_REACH, i => {
      const v = st.grid[i] ?? 0;
      return v === POWDER_CELL.pillar ? null : v === POWDER_CELL.floor;
    }));
  }
  for (const i of cells) { const c = cellCenter(POWDER_GRID, i); fill(g, c.x - 22, c.y - 22, 44, 44, '#ff7a4d'); }
  g.restore();
}

function drawBlasts(g: KitCtx, st: PowderState): void {
  for (const blast of st.blasts) {
    g.save();
    g.globalAlpha = Math.min(1, blast.t / 0.12);
    for (const cell of blast.cells) {
      const c = cellCenter(POWDER_GRID, cell);
      fill(g, c.x - 23, c.y - 17, 46, 34, '#fb995a');
      fill(g, c.x - 15, c.y - 23, 30, 46, '#ffc976');
      fill(g, c.x - 9, c.y - 17, 18, 34, '#fff1bd');
    }
    g.restore();
  }
}
