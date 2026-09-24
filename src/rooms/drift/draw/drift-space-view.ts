// Star Drift's drawing side: deep space with stars and six derelict hulls, the salvage receiver with its progress
// pips, tumbling wrecks, spinning salvage, the Collector's shields, cargo circling whoever carries it, the craft and
// the helmeted contestant. Decorative spin holds still with effects off. Legacy xFloor/xDrawDrift (game.js
// 2267-2271, 2297-2304).
import type {RailStyle} from '../../../render/render-api.ts';
import type {World} from '../../../sim/sim-api.ts';
import {
  cachedLayer, drawReady, drawWindup, fill, hoop, kitWorld, label, type KitCtx, type KitDrawInfo, type KitRoomView,
} from '../../kit/kit-view.ts';
import {DRIFT_COLORS, DRIFT_PAINT, DRIFT_TEXT} from '../drift.data.ts';
import type {DriftPlayer, DriftState, Rock} from '../orbit/drift-state.ts';
import {drawCraft, drawFlier} from './drift-craft-view.ts';

const TAU = Math.PI * 2;
const RAIL: RailStyle = {fill: DRIFT_PAINT.space, line: DRIFT_PAINT.border, gridAlpha: 0, cell: 40};
const SEATS = ['#6ef1d2', '#ffd766', '#ff678d', '#b7a4ff'];

export const DRIFT_SPACE_VIEW: KitRoomView = {
  id: 'drift',
  rail: RAIL,
  floor(g) {
    g.drawImage(cachedLayer('drift-floor', 'v2', 960, 560, 1, paintSpace), 0, 0);
    return true;
  },
  doors(g, w, d) { if (w.circuit.portals.length) d.kit.doors(g, w); return true; }, // only once exits open
  below(g, w, d) {
    const st = kitWorld<DriftState>(w);
    if (!st || !Array.isArray(st.rocks)) return;
    const spin = d.effects ? st.time : 0;
    drawReceiver(g, st, d);
    for (const r of st.rocks) if (!r.dead) drawRock(g, r, spin);
    const [outer, inner] = DRIFT_PAINT.salvage;
    for (const q of st.salvage) {
      g.save();
      g.translate(q.x, q.y);
      g.rotate(spin * 1.2 + q.id);
      fill(g, -7, -7, 14, 14, outer);
      fill(g, -4, -4, 8, 8, inner);
      g.restore();
    }
    const [ring, body, core] = DRIFT_PAINT.satellite;
    for (const q of st.shields) {
      if (q.dead) continue;
      hoop(g, q.x, q.y, 18, ring, 2);
      fill(g, q.x - 10, q.y - 10, 20, 20, body);
      fill(g, q.x - 5, q.y - 5, 10, 10, core);
    }
    drawCargo(g, w, st.time);
  },
  enemy(g, e, _w, d) { drawCraft(g, e, d); return true; },
  player(g, p, w, d) {
    const coop = w.players.filter(q => q.connected).length > 1;
    drawFlier(g, p, w, d, coop ? SEATS[p.pid] ?? DRIFT_COLORS.player : DRIFT_COLORS.player);
    return true;
  },
  above(g, w, d) {
    for (const e of w.enemies) if (!e.dead) drawWindup(g, e, '#ffcfad');
    drawReady(g, w, d, DRIFT_TEXT.controls, DRIFT_COLORS.accent);
  },
};

function paintSpace(g: KitCtx): void {
  fill(g, 0, 0, 960, 560, DRIFT_PAINT.space);
  for (let i = 0; i < 200; i++) {
    const x = (i * 197 + 31) % 960, y = (i * 113 + 53) % 560, size = i % 9 === 0 ? 2 : 1;
    fill(g, x, y, size, size, DRIFT_PAINT.stars[i % 3] as string);
  }
  const [hull, deck, port, rust] = DRIFT_PAINT.wreck;
  for (let i = 0; i < 6; i++) {
    g.save();
    g.translate(i * 181 - 100, 25 + (i * 119) % 360);
    g.rotate(-0.3);
    fill(g, 0, 0, 210, 64, hull);
    fill(g, 18, 8, 150, 42, deck);
    for (let k = 0; k < 6; k++) fill(g, k * 31, 15, 16, 29, port);
    fill(g, 174, 6, 28, 52, rust);
    g.restore();
  }
  g.strokeStyle = DRIFT_PAINT.border;
  g.lineWidth = 2;
  g.strokeRect(14, 24, 932, 512);
  label(g, DRIFT_TEXT.title, 250, 18, 12, DRIFT_PAINT.title); // clear of the north door's gate
}

function drawReceiver(g: KitCtx, st: DriftState, d: KitDrawInfo): void {
  const [outer, inner, frame, glass, lit, dark, text, count] = DRIFT_PAINT.receiver, n = st.stats.delivered ?? 0;
  hoop(g, 480, 280, 64, outer, 2);
  hoop(g, 480, 280, 53, inner, 3);
  fill(g, 453, 260, 54, 41, frame);
  fill(g, 459, 267, 42, 26, glass);
  const goal = st.goal || 12, gap = Math.min(6, 72 / goal);
  for (let i = 0; i < goal; i++) fill(g, 480 - goal * gap / 2 + i * gap, 319, gap * 0.66, 7, i < n ? lit : dark);
  label(g, DRIFT_TEXT.receiver, 480, 246, 9, text, d);
  label(g, `${n}/${goal}`, 480, 285, 13, count, d);
}

// A wreck: a tumbling seven-sided hull with plating.
function drawRock(g: KitCtx, r: Rock, spin: number): void {
  const [hull, plate, rib, light] = DRIFT_PAINT.rock;
  g.save();
  g.translate(r.x, r.y);
  g.rotate(spin * 0.1 + r.id);
  g.fillStyle = hull;
  g.beginPath();
  for (let i = 0; i < 7; i++) {
    const a = i * TAU / 7, rr = r.r * (i % 2 ? 0.82 : 1);
    if (i) g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  g.closePath();
  g.fill();
  fill(g, -r.r * 0.65, -5, r.r * 1.3, 9, plate);
  fill(g, -6, -r.r * 0.6, 12, r.r * 1.2, rib);
  fill(g, -4, -r.r * 0.5, 8, 7, light);
  g.restore();
}

function drawCargo(g: KitCtx, w: World, time: number): void {
  for (const p of w.players) {
    const cargo = (p.room as DriftPlayer | null)?.cargo ?? 0;
    if (!p.connected || p.deadT > 0) continue;
    for (let i = 0; i < cargo; i++) {
      const a = time * 0.7 + i * TAU / 3;
      fill(g, p.x + Math.cos(a) * 25 - 4, p.y + Math.sin(a) * 25 - 4, 8, 8, DRIFT_PAINT.cargo);
    }
  }
}
