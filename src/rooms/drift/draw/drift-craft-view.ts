// Star Drift's craft: scrap drones and salvage saucers as arrow ships turned toward their aim, the Collector as a
// salvage saucer with cargo claws, and the contestant in a space helmet with a thruster flame while drifting fast.
// Legacy xDrawActor/xDrawPlayer (game.js 2320-2362). Drawn inside the renderer's upright frame. Presentation only.
import type {Enemy, Player, World} from '../../../sim/sim-api.ts';
import {drawProtection, drawShapes, fill, hoop, label, oval, stroke, type KitCtx, type KitDrawInfo}
  from '../../kit/kit-view.ts';
import {COLLECTOR_ART, COLLECTOR_HIT, DRIFT_PAINT} from '../drift.data.ts';
import type {DriftPlayer} from '../orbit/drift-state.ts';

const SEATS = ['#6ef1d2', '#ffd766', '#ff678d', '#b7a4ff'];
const THRUST_SHOWN = 35;

export function drawCraft(g: KitCtx, e: Enemy, d: KitDrawInfo): void {
  g.save();
  g.translate(e.x, e.y);
  if (e.spawn > 0) g.globalAlpha = 0.45 + 0.4 * Math.sin(e.spawn * 20) ** 2;
  oval(g, 3, e.r * 0.65, e.r * 0.92, e.r * 0.4, '#07132270');
  if (e.type === 'xCollector') drawShapes(g, COLLECTOR_ART, 0, 0, e.hit > 0 ? COLLECTOR_HIT : null);
  else drawShip(g, e, d);
  g.restore();
}

function drawShip(g: KitCtx, e: Enemy, d: KitDrawInfo): void {
  const r = e.r, [hull, flash, stripe, engine] = DRIFT_PAINT.drone;
  g.rotate(e.aim + d.view.rotation);
  g.fillStyle = e.hit > 0 ? flash : hull;
  g.beginPath();
  g.moveTo(r + 4, 0);
  g.lineTo(-r, -r);
  g.lineTo(-r * 0.5, 0);
  g.lineTo(-r, r);
  g.closePath();
  g.fill();
  fill(g, -r * 0.5, -3, r, 6, stripe);
  fill(g, -r - 7, -4, 8, 8, engine);
}

// The contestant: protection rings, body, helmet ring and air pack, a thruster flame opposite the drift, gun line.
export function drawFlier(g: KitCtx, p: Player, w: World, d: KitDrawInfo, body: string): void {
  const q = p.room as DriftPlayer | null, [leg, skin, visor, helmet, pack, flame, gun] = DRIFT_PAINT.suit;
  drawProtection(g, p, d);
  g.save();
  g.translate(p.x, p.y);
  oval(g, 2, 11, 13, 7, '#09162780');
  if (p.invuln > 0 && Math.floor(d.t * 15) % 2 === 0) g.globalAlpha = 0.6;
  const stride = p.moving && d.effects ? Math.sin(p.walk) * 3 : 0;
  fill(g, -8, 8 + stride, 6, 10, leg);
  fill(g, 2, 8 - stride, 6, 10, leg);
  fill(g, -9, -9, 18, 20, body);
  fill(g, -7, -21, 14, 14, skin);
  fill(g, -5, -18, 10, 5, visor);
  hoop(g, 0, -15, 13, helmet, 3);
  fill(g, -12, -5, 6, 15, pack);
  if (q && Math.hypot(q.vx, q.vy) > THRUST_SHOWN) {
    g.save();
    g.rotate(Math.atan2(q.vy, q.vx) + d.view.rotation);
    g.globalAlpha *= 0.8;
    stroke(g, -11, 0, -23 - (d.effects ? Math.sin(d.t * 40) * 4 : 0), 0, flame, 4);
    g.restore();
  }
  const a = p.aim + d.view.rotation, ex = Math.cos(a) * 21, ey = Math.sin(a) * 21;
  stroke(g, 4, -1, ex, ey, gun, 6);
  stroke(g, 4, -3, ex, ey, body, 2);
  g.restore();
  if (w.players.filter(o => o.connected).length > 1) {
    hoop(g, p.x, p.y + 12, 20, SEATS[p.pid] ?? '#ffffff', 1.5);
    label(g, `P${p.pid + 1}`, p.x, p.y - 42, 9, SEATS[p.pid] ?? '#ffffff');
  }
}
