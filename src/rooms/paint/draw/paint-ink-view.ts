// Paint the Town's drawing side, in smooth cel shading instead of pixel art: the cream show floor under a living ink
// layer, the sign, crates, presses and murals, ink weapon pickups, the pink team and the teal contestant with their
// ink weapons (the Director twice as large with a crown and its phase's weapon), Squid Roll as a squid, the brella's
// guard and the charger's ring, ink blobs for every shot, bursts and charger lines. The Director shows a teal ring
// while it is exposed. Legacy inkDrawWorld and friends (game.js 1753-1874).
import {t} from '../../../lang/lang-api.ts';
import type {RailStyle} from '../../../render/render-api.ts';
import type {Enemy, Player} from '../../../sim/sim-api.ts';
import {
  exitDoors, kitEnemyOf, kitWorld, type KitCtx, type KitDrawInfo, type KitRoomView,
} from '../../kit/kit-view.ts';
import {INK_CROWN, INK_GUARD, INK_SQUID, PAINT_COLORS} from '../paint.data.ts';
import {teamAt, TEAM, type InkPlayer, type PaintState} from '../town/paint-state.ts';
import {chargerFx, drawInkEffects, drawInkPickup, drawInkShots, inkBurstFx} from './ink-fx-view.ts';
import {drawInkArena, drawInkFloor, drawInkLayer} from './ink-floor-view.ts';
import {drawInk, inkContestant, inkEllipse, inkText} from './ink-shapes-view.ts';

const TAU = Math.PI * 2;
const RAIL: RailStyle = {fill: '#141b32', line: '#2d3b6b', gridAlpha: 0, cell: 40};
const SEATS = ['#6ef1d2', '#ffd766', '#ff678d', '#b7a4ff'];
const CHARGE_FULL = 0.72;
const READY_SPOT = [335, 461] as const;

export const PAINT_INK_VIEW: KitRoomView = {
  id: 'paint',
  rail: RAIL,
  floor(g) { drawInkFloor(g); return true; },
  doors: exitDoors, // only once exits open
  below(g, w, d) {
    const st = kitWorld<PaintState>(w);
    if (!st || !Array.isArray(st.paint)) return;
    drawInkLayer(g, st);
    drawInkArena(g, st, d);
    d.kit.exits(g); // again over the ink, which hid the rings and their labels
  },
  pickup(g, item, _w, d) { drawInkPickup(g, item, d); return true; },
  enemy(g, e, _w, d) { drawPink(g, e, d); return true; },
  player(g, p, w, d) { drawTeal(g, p, d, w.players.filter(q => q.connected).length > 1); return true; },
  shots(g, w) { drawInkShots(g, w); return true; },
  above(g, w, d) {
    const st = kitWorld<PaintState>(w);
    for (const e of w.enemies) if (!e.dead) drawTells(g, e, st);
    for (const p of w.players) if (p.connected && p.deadT <= 0) drawGuard(g, p);
    drawInkEffects(g, d);
    if (st && st.ready > 0 && w.phase === 'combat' && !w.broadcast.briefing) {
      // Beside the start pool (every seat starts there): press 3's number is above it, and below it the page's prompt
      // box covers the arena's bottom edge on wide screens.
      const [x, y] = READY_SPOT;
      const ready = t('room.kit.get_ready', {seconds: Math.ceil(st.ready)});
      d.upright(g, x, y, () => inkText(g, ready, x, y, 18, '#1c2740'));
    }
  },
  fx(e) {
    if (e.name === 'burst') inkBurstFx(e.x, e.y, e.color, e.seed);
    else if (e.name === 'charger') chargerFx(e.x, e.y, e.a, e.b);
  },
};

// A pink enemy inside its upright frame: fading in, scaled (roller 1.22, Director 2.05), holding its weapon.
function drawPink(g: KitCtx, e: Enemy, d: KitDrawInfo): void {
  const chief = e.type === 'xDirector', phase = kitEnemyOf(e)?.phase ?? 1;
  const scale = chief ? 2.05 : e.type === 'xRoller' ? 1.22 : 1;
  const weapon = chief ? (phase === 1 ? 'spread' : phase === 2 ? 'rocket' : 'flame')
    : e.type === 'xRoller' ? 'rocket' : 'blaster';
  g.save();
  g.translate(e.x, e.y);
  if (e.spawn > 0) g.globalAlpha = 0.45 + 0.4 * Math.sin(e.spawn * 20) ** 2;
  g.scale(scale, scale);
  const stride = d.effects && e.spawn <= 0 ? Math.sin(d.t * 12 + e.id) * 4 : 0;
  inkContestant(g, e.hit > 0 ? PAINT_COLORS.enemyHit : PAINT_COLORS.pink, true, weapon, e.aim + d.view.rotation,
    stride);
  if (chief) drawInk(g, INK_CROWN);
  g.restore();
}

// Windup lines, and the exposed Director's teal ring (world space).
function drawTells(g: KitCtx, e: Enemy, st: PaintState | null): void {
  const k = kitEnemyOf(e);
  if (k && k.windup > 0) {
    g.save();
    g.strokeStyle = '#ff73c0';
    g.lineWidth = 3;
    g.setLineDash([6, 5]);
    g.beginPath();
    g.moveTo(e.x, e.y);
    g.lineTo(e.x + Math.cos(e.heading) * 115, e.y + Math.sin(e.heading) * 115);
    g.stroke();
    g.restore();
  }
  if (e.type === 'xDirector' && st && Array.isArray(st.paint) && teamAt(st, e.x, e.y) === TEAM.teal) {
    g.save();
    g.strokeStyle = '#2ee3d0';
    g.lineWidth = 4;
    g.setLineDash([10, 6]);
    g.beginPath();
    g.arc(e.x, e.y, e.r + 14, 0, TAU);
    g.stroke();
    g.restore();
  }
}

// The teal contestant inside its upright frame: protection bubble, a squid while rolling, the charge ring.
function drawTeal(g: KitCtx, p: Player, d: KitDrawInfo, coop: boolean): void {
  const q = p.room as InkPlayer | null, rot = d.view.rotation;
  g.save();
  g.translate(p.x, p.y);
  if (p.invulnerabilityT > 0 || p.shield > 0) {
    inkEllipse(g, 0, -9, 30, 39, '#31e7ce26', '#73ffe2', 3);
    g.strokeStyle = '#ecfff4';
    g.lineWidth = 3;
    g.beginPath();
    g.ellipse(-5, -17, 16, 24, -0.3, 3.4, 4.6);
    g.stroke();
  }
  if (q && q.dash > 0) {
    g.rotate(q.dashAim + rot);
    drawInk(g, INK_SQUID);
  } else {
    if (p.invuln > 0 && Math.floor(d.t * 14) % 2 === 0) g.globalAlpha = 0.68;
    inkContestant(g, PAINT_COLORS.teal, false, p.weapon, p.aim + rot, p.moving && d.effects ? Math.sin(p.walk) * 4 : 0);
  }
  g.restore();
  if (q && q.charge > 0) {
    g.save();
    g.strokeStyle = '#23f7d0';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(p.x, p.y, 25, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, q.charge / CHARGE_FULL));
    g.stroke();
    g.restore();
  }
  if (coop) inkText(g, `P${p.pid + 1}`, p.x, p.y - 48, 12, SEATS[p.pid] ?? '#ffffff');
}

// The brella's guard arc along the aim (world space).
function drawGuard(g: KitCtx, p: Player): void {
  const q = p.room as InkPlayer | null;
  if (!q || q.guard <= 0) return;
  g.save();
  g.translate(p.x, p.y);
  g.rotate(p.aim);
  for (const [color, width] of [['#bcffed', 8], ['#16c8b5', 4]] as const) {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    g.arc(0, 0, 39, -0.9 * INK_GUARD.cone, 0.9 * INK_GUARD.cone);
    g.stroke();
  }
  g.restore();
}
