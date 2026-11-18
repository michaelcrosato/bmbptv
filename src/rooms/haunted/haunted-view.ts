// Haunted Hotel's drawing side: the Aster's lobby, floor traps, furniture, the tether (a glowing band with a
// crackling line), wobbling spirits that flicker while weak, the Night Porter in his cap, and the contestant with a
// trap pack. Legacy xFloor/xDrawHaunted/xDrawActor (game.js 2257-2264, 2291-2296, 2320-2348). Wobble, flicker and
// crackle hold still with effects off.
import {t} from '../../lang/lang-api.ts';
import type {Enemy, World} from '../../sim/sim-api.ts';
import {
  actorFrame, cachedLayer, drawContestant, drawReady, drawWindup, exitDoors, fill, hoop, kitEnemyOf, kitWorld, label,
  oval, stroke, type KitCtx, type KitDrawInfo, type KitRoomView,
} from '../kit/kit-view.ts';
import type {CapturePlayer} from '../kit/kit-api.ts';
import {HAUNTED_COLORS, HAUNTED_FLOOR, HAUNTED_FURNITURE} from './haunted.data.ts';
import type {HauntedState} from './hotel/haunted-hotel.ts';
import './haunted.css';

export const HAUNTED_VIEW: KitRoomView = {
  id: 'haunted',
  floor(g) {
    g.drawImage(cachedLayer('haunted-floor', 'v1', 960, 560, 1, paintLobby), 0, 0);
    return true;
  },
  doors: exitDoors,
  below(g, w, d) {
    const st = kitWorld<HauntedState>(w);
    if (st) st.traps.forEach((trap, i) => drawTrap(g, trap, i, d));
    for (const b of HAUNTED_FURNITURE) drawFurniture(g, b);
  },
  enemy(g, e, w, d) { drawSpirit(g, e, w, d); return true; },
  player(g, p, w, d) {
    drawContestant(g, p, w, d, HAUNTED_COLORS.player, 0, gg => {
      fill(gg, -14, -5, 6, 21, '#647e76');
      fill(gg, -12, -1, 3, 8, '#adf3d2');
    });
    return true;
  },
  above(g, w, d) {
    drawTethers(g, w, d);
    for (const e of w.enemies) {
      if (e.dead) continue;
      drawWindup(g, e, '#ffcfad');
      const k = kitEnemyOf(e);
      if (k && k.weak > 0 && k.held < 0) {
        label(g, t('room.haunted.marker.tether'), e.x, e.y + e.r * 1.1 + 12, 9, '#d6ffe8', d);
      }
      if (k && k.held >= 0 && k.capture > 0) hoop(g, e.x, e.y, e.r + 8, '#ecffba', 3);
    }
    drawReady(g, w, d, HAUNTED_COLORS.accent);
  },
};

function paintLobby(g: KitCtx): void {
  const f = HAUNTED_FLOOR;
  fill(g, 0, 0, 960, 560, f.back);
  fill(g, 25, 37, 910, 478, f.wall);
  fill(g, 53, 65, 854, 425, f.carpet);
  for (let y = 75; y < 490; y += 32) {
    for (let x = 60; x < 900; x += 32) {
      g.fillStyle = f.diamond;
      g.beginPath();
      g.moveTo(x + 15, y); g.lineTo(x + 28, y + 14); g.lineTo(x + 15, y + 28); g.lineTo(x + 2, y + 14);
      g.closePath();
      g.fill();
      fill(g, x + 12, y + 11, 6, 6, f.stud);
    }
  }
  frame(g, 73, 82, 814, 389, f.gilt, 3);
  frame(g, 81, 90, 798, 373, f.giltDark, 1);
  for (const x of f.portraits) {
    fill(g, x - 34, 29, 68, 49, f.gilt);
    fill(g, x - 29, 33, 58, 40, f.canvas);
    label(g, '◇', x, 60, 27, f.portrait);
  }
  fill(g, 400, 20, 160, 65, f.sign);
  frame(g, 405, 25, 150, 55, f.signEdge, 2);
  label(g, t(f.name), 480, 49, 18, f.signText, null, 150);
  label(g, t(f.sub), 480, 66, 9, f.signSub, null, 150);
  for (const x of f.lampX) {
    for (const y of f.lampY) { fill(g, x - 4, y - 12, 8, 25, f.lamp); fill(g, x - 9, y - 10, 18, 8, f.shade); }
  }
  label(g, t(f.ruleText), 480, 508, 10, f.rule, null, 360); // clear of the south gate
}

function frame(g: KitCtx, x: number, y: number, w: number, h: number, color: string, width: number): void {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.strokeRect(x, y, w, h);
}

function drawTrap(g: KitCtx, trap: HauntedState['traps'][number], i: number, d: KitDrawInfo): void {
  const off = trap.t > 0;
  oval(g, trap.x, trap.y, 38, 19, '#102b2e');
  hoop(g, trap.x, trap.y, 34, off ? '#597e7b' : '#91f9d3', 2);
  hoop(g, trap.x, trap.y, 24, off ? '#426264' : '#d9ffe7', 1);
  fill(g, trap.x - 13, trap.y - 6, 26, 14, '#ad9670');
  fill(g, trap.x - 9, trap.y - 3, 18, 7, off ? '#384c50' : '#cdfde2');
  const name = off ? t('room.haunted.view.recharging') : t('room.haunted.view.trap', {n: i + 1});
  label(g, name, trap.x, trap.y + 49, 9, '#b8e8cb', d);
}

function drawFurniture(g: KitCtx, b: {x: number; y: number; w: number; h: number}): void {
  oval(g, b.x + 3, b.y + 18, b.w * 0.58, 12, '#171721a0');
  fill(g, b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, '#b19a70');
  fill(g, b.x - b.w / 2 + 3, b.y - b.h / 2 + 3, b.w - 6, b.h - 6, '#735d62');
  fill(g, b.x - 5, b.y - 11, 10, 22, '#acccd0');
  oval(g, b.x, b.y - 12, 9, 4, '#ddded0');
}

// Each tether: a wide faint band and a two-part line that crackles around the midpoint.
function drawTethers(g: KitCtx, w: World, d: KitDrawInfo): void {
  for (const p of w.players) {
    const q = p.room as CapturePlayer | null;
    const e = q && q.tether >= 0 ? w.enemies.find(en => en.id === q.tether && !en.dead) : undefined;
    if (!e || p.deadT > 0) continue;
    g.save();
    g.globalAlpha = 0.25;
    stroke(g, p.x, p.y, e.x, e.y, '#93edda', 9);
    g.globalAlpha = 1;
    const jx = d.effects ? Math.sin(w.t * 32) * 5 : 0, jy = d.effects ? Math.cos(w.t * 27) * 5 : 0;
    const mx = (p.x + e.x) / 2 + jx, my = (p.y + e.y) / 2 + jy;
    stroke(g, p.x, p.y, mx, my, '#e4ffc6', 2);
    stroke(g, mx, my, e.x, e.y, '#9ffff0', 2);
    g.restore();
  }
}

// A spirit: body, four skirt lobes, eyes and mouth; bellhops and the Porter wear caps. Weak ones flicker.
function drawSpirit(g: KitCtx, e: Enemy, w: World, d: KitDrawInfo): void {
  const k = kitEnemyOf(e), r = e.r, boss = e.type === 'xPorter', move = d.effects ? w.t : 0;
  const color = e.hit > 0 ? HAUNTED_COLORS.hit : boss ? HAUNTED_COLORS.porter
    : e.type === 'xBellhop' ? HAUNTED_COLORS.bellhop : HAUNTED_COLORS.wisp;
  actorFrame(g, e, d, () => {
    g.globalAlpha *= k && k.weak > 0 ? 0.55 + 0.3 * Math.sin(move * 9) ** 2 : 0.9;
    oval(g, 0, -r * 0.2, r, r * 1.15, color);
    for (let i = 0; i < 4; i++) {
      oval(g, -r * 0.72 + i * r * 0.48, r * 0.68 + Math.sin(move * 5 + i) * 3, r * 0.27, r * 0.38, color);
    }
    fill(g, -r * 0.55, -r * 0.3, r * 0.28, r * 0.3, '#263f50');
    fill(g, r * 0.23, -r * 0.3, r * 0.28, r * 0.3, '#263f50');
    oval(g, 0, r * 0.18, r * 0.23, r * 0.13, '#3b6570');
    if (e.type === 'xWisp') return;
    fill(g, -r * 0.9, -r * 1.15, r * 1.8, r * 0.23, '#604a77');
    fill(g, -r * 0.6, -r * 1.5, r * 1.2, r * 0.4, boss ? '#392d59' : '#a6637e');
    fill(g, -3, -r * 1.25, 6, 5, '#f6d48f');
  });
}
