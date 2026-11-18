// The ring itself: the space backdrop with the Halo band (legacy hSurround), the landing platform's floor inside the
// rail, the central walkway, the landing pad, the cover blocks and the three relays (legacy hDrawWorld 6196-6209).
import {t} from '../../../lang/lang-api.ts';
import type {Ctx, DrawInfo} from '../../../render/render-api.ts';
import {RING_ART, RING_COVER, RING_PAD, RING_RACKS} from '../ringfall.data.ts';
import type {RingRoom} from '../ringfall-state.ts';
import {rfArc, rfBox, rfCircle, rfDisc, rfLine, rfPoly, rfText} from './ring-paint-view.ts';

const TAU = Math.PI * 2;
const lcg = (seed: number): number => (Math.imul(seed, 1664525) + 1013904223) >>> 0;

// Screen space: a dark gradient, 110 fixed stars and the ring's band arcing across the sky.
export function drawRingSurround(g: Ctx, d: DrawInfo): boolean {
  const w = d.view.w, h = d.view.h, bg = g.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#071c20'); bg.addColorStop(0.55, '#071319'); bg.addColorStop(1, '#12231e');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  let seed = 913;
  for (let i = 0; i < 110; i++) {
    seed = lcg(seed); const x = (seed % 10000) / 10000 * w;
    seed = lcg(seed); const y = (seed % 10000) / 10000 * h;
    g.globalAlpha = 0.15 + (i % 4) * 0.1;
    rfBox(g, x, y, i % 13 === 0 ? 2 : 1, 1, '#cee9d9');
  }
  g.globalAlpha = 1;
  g.save();
  g.translate(w * 0.58, h * 0.3); g.rotate(-0.52); g.scale(1, 0.3);
  const radius = Math.max(w, h) * 0.65;
  rfCircle(g, 0, 0, radius, '#84938916', 58);
  rfCircle(g, 0, 0, radius - 25, '#b2d1b92c', 2);
  for (let i = 0; i < 65; i++) {
    const a = i * TAU / 65, c = Math.cos(a), s = Math.sin(a);
    rfLine(g, c * (radius - 27), s * (radius - 27), c * (radius + 28), s * (radius + 28), '#456c6c55');
  }
  g.restore();
  return true;
}

// The whole landing platform, rail to rail (the room is full-screen): its chamfered edge, plating, specks and grid,
// then the room's fixtures. Legacy painted the plating only inside 72..888 x 82..477 in the end (its extended floor
// covered the rest), which left a darker box floating in the middle of the walkable deck.
export function drawRingFloor(g: Ctx, r: RingRoom, d: DrawInfo): void {
  rfPoly(g, RING_ART.platform, '#182d29', '#435b4d', 2);
  const grad = g.createLinearGradient(24, 24, 936, 536);
  grad.addColorStop(0, '#263831'); grad.addColorStop(0.5, '#30433a'); grad.addColorStop(1, '#182f32');
  g.fillStyle = grad; g.fillRect(28, 28, 904, 504);
  let seed = 3221;
  for (let i = 0; i < 450; i++) {
    seed = lcg(seed); const x = 32 + (seed % 10000) / 10000 * 896;
    seed = lcg(seed); const y = 32 + (seed % 10000) / 10000 * 496;
    rfBox(g, x, y, seed % 5 + 1, seed % 3 + 1, '#62715825');
  }
  for (let x = 34; x < 932; x += 52) rfLine(g, x, 28, x, 532, '#94a99710');
  for (let y = 34; y < 532; y += 42) rfLine(g, 28, y, 932, y, '#bed2b50d');
  rfPoly(g, RING_ART.walkway, '#41534c44', '#7b928240');
  for (const sx of [-1, 1]) {
    rfLine(g, 480 + sx * 134, 83, 480 + sx * 94, 455, '#7b999052', 2);
    rfLine(g, 480 + sx * 123, 87, 480 + sx * 86, 452, '#1d32328a', 5);
  }
  drawPad(g, r, d);
  for (const b of RING_COVER) drawCover(g, b);
  drawRelays(g, r, d);
}

// The landing pad: three hexagons; during extraction it glows and fills clockwise from the top.
function drawPad(g: Ctx, r: RingRoom, d: DrawInfo): void {
  const live = r.stage === 'extract', rad = live ? r.padRadius : RING_PAD.drawn, {x, y} = RING_PAD;
  for (let n = 0; n < 3; n++) {
    const k = rad + n * 7, pts: [number, number][] = [];
    for (let i = 0; i < 6; i++) pts.push([x + Math.cos(i * TAU / 6) * k, y + Math.sin(i * TAU / 6) * k]);
    rfPoly(g, pts, n === 0 ? '#1b3031aa' : null, live ? (r.contested ? '#e6bc84' : '#a9de99') : '#607b6e', n ? 1 : 2);
  }
  if (!live) {
    rfLine(g, x - 15, y, x + 15, y, '#748c7666'); rfLine(g, x, y - 15, x, y + 15, '#748c7666');
    return;
  }
  g.globalAlpha = 0.16; rfDisc(g, x, y, rad, rad, '#b8f09d'); g.globalAlpha = 1;
  const part = Math.max(0, Math.min(1, r.extraction / Math.max(0.01, r.padSeconds)));
  rfArc(g, x, y, rad + 2, -Math.PI / 2, -Math.PI / 2 + TAU * part, '#d4fac5', 5);
  rfText(g, d, t(r.contested ? 'room.ringfall.view.contested' : 'room.ringfall.view.extraction'), x, y,
    r.contested ? '#ffd0a0' : '#d3f4b8');
}

function drawCover(g: Ctx, b: {x: number; y: number; w: number; h: number}): void {
  const l = b.x - b.w / 2, t = b.y - b.h / 2, rr = b.x + b.w / 2, bb = b.y + b.h / 2;
  rfBox(g, l - 3, t + 8, b.w + 6, b.h + 5, '#081d2480');
  rfPoly(g, [[l, t], [rr - 7, t], [rr, t + 7], [rr, bb], [l + 7, bb], [l, bb - 7]], '#435856', '#95a9a0', 1.2);
  rfBox(g, l + 5, t + 4, b.w - 10, 3, '#c1ccc155');
  rfBox(g, l + 6, bb - 6, b.w - 12, 3, '#142e33');
  rfLine(g, b.x - 5, b.y - 6, b.x + 5, b.y + 6, '#84dfdc', 1.5);
  rfLine(g, b.x - 5, b.y + 6, b.x + 5, b.y - 6, '#84dfdc', 1.5);
}

function drawRelays(g: Ctx, r: RingRoom, d: DrawInfo): void {
  for (const relay of r.relays) {
    const col = relay.captured ? '#b1e28c' : relay.contested ? '#e6bc84' : '#80d4ea';
    g.globalAlpha = relay.captured ? 0.16 : 0.08;
    rfDisc(g, relay.x, relay.y, 43, 43, col);
    g.globalAlpha = 1;
    rfCircle(g, relay.x, relay.y, 43, col);
    rfCircle(g, relay.x, relay.y, 34, `${col}55`);
    const top = -Math.PI / 2;
    if (relay.progress > 0) rfArc(g, relay.x, relay.y, 43, top, top + relay.progress * TAU, col, 4);
    g.save();
    g.translate(relay.x, relay.y);
    rfPoly(g, RING_ART.console, '#172d36', '#9dafaa');
    rfBox(g, -7, -7, 13, 5, col);
    rfLine(g, -7, 3, 6, 3, '#577c80', 2); rfLine(g, -4, 7, 4, 7, '#577c80');
    g.restore();
    // Once the mission is over the names step aside for the exit markers (the north one sits on ARMORY's label).
    const name = t(`room.ringfall.relay.${relay.id}`);
    const title = relay.captured ? t('room.ringfall.view.relay_online', {relay: name}) : name;
    if (r.stage !== 'clear') rfText(g, d, title, relay.x, relay.y - 52, col);
    const hint = t(relay.contested ? 'room.ringfall.view.clear_guards' : 'room.ringfall.view.stand_here');
    // ARMORY's rocket rack stands just below it, so its hint goes above the name instead of onto the rack.
    const below = !RING_RACKS.some(k => Math.abs(k.x - relay.x) < 40 && k.y > relay.y && k.y - relay.y < 80);
    if (!relay.captured) rfText(g, d, hint, relay.x, below ? relay.y + 61 : relay.y - 66, '#bfc5ad');
  }
}
