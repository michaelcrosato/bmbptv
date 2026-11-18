// Props around the fight (legacy hDrawWorld 6210-6230): field weapons, fallen bodies, medkits, attack warnings,
// the Marines, grenade danger zones and throws, and the Phantom dropships with their drop zones.
import {t} from '../../../lang/lang-api.ts';
import type {Ctx, DrawInfo} from '../../../render/render-api.ts';
import type {World} from '../../../sim/sim-api.ts';
import {RING_ART, RING_COLORS} from '../ringfall.data.ts';
import type {RingFoe, RingRoom} from '../ringfall-state.ts';
import {ringRayReach} from '../field/ring-geometry.ts';
import {drawRingMarine} from './ring-actors-view.ts';
import {rfBox, rfCircle, rfDisc, rfGun, rfLine, rfPoly, rfText} from './ring-paint-view.ts';

const WARN = {snipe: ['room.ringfall.view.beam', '#ff9acc', 850], fuel: ['room.ringfall.view.fuel', '#c6ff91', 440],
  lunge: ['room.ringfall.view.dash', '#fac291', 250]} as const;

// Under the actors.
export function drawRingBelow(g: Ctx, w: World, r: RingRoom, d: DrawInfo): void {
  const me = w.players[d.localPid] ?? w.players[0];
  for (const k of r.racks) {
    g.save();
    g.translate(k.x, k.y);
    rfDisc(g, 0, 5, 22, 12, '#09202ac0');
    g.setLineDash([3, 3]);
    rfCircle(g, 0, 0, 22, k.locked || k.cool > 0 ? '#506b65' : '#a3b9a8');
    g.setLineDash([]);
    if (k.cool > 0) g.globalAlpha = 0.45;
    rfGun(g, k.gun, 0, 0, -0.2, 0.72, d.glow);
    g.restore();
    const near = me ? Math.hypot(me.x - k.x, me.y - k.y) < 100 : false;
    const label = k.locked ? t('room.ringfall.view.locked') : k.cool > 0
      ? t('room.ringfall.view.ready_in', {seconds: Math.ceil(k.cool)})
      : t(`room.ringfall.gun_short.${k.gun.toLowerCase()}`);
    if (!k.dropped || near) rfText(g, d, label, k.x, k.y + 28, k.locked || k.cool > 0 ? '#8b9c86' : '#d2dac4');
  }
  for (const c of r.corpses) {
    g.save();
    g.globalAlpha = Math.min(0.32, c.t / 8);
    g.translate(c.x, c.y); g.rotate(c.aim);
    rfPoly(g, RING_ART.corpse, RING_COLORS[c.type] ?? '#94c5d2');
    rfBox(g, -15, -4, 7, 6, '#708582');
    g.restore();
  }
  for (const m of r.meds) {
    d.upright(g, m.x, m.y, () => {
      rfBox(g, m.x - 10, m.y - 8, 20, 17, '#e5ded0');
      rfBox(g, m.x - 2, m.y - 5, 4, 11, '#a76e53'); rfBox(g, m.x - 6, m.y - 1, 12, 3, '#a76e53');
    });
  }
  drawWarnings(g, w, d);
  for (const m of r.marines) drawRingMarine(g, m, d, r.stage !== 'clear');
  for (const gr of r.grenades) {
    const col = gr.hostile ? '#ff9d8b' : gr.sticky ? '#9ad6ff' : '#e7d7a6';
    const zone = gr.hostile && !gr.attach ? {x: gr.tx, y: gr.ty} : gr;
    g.globalAlpha = 0.2 + 0.23 * Math.min(1, gr.age / 2);
    rfDisc(g, zone.x, zone.y, gr.r, gr.r, `${col}20`);
    g.setLineDash([5, 6]); rfCircle(g, zone.x, zone.y, gr.r, col); g.setLineDash([]);
    g.globalAlpha = 1;
  }
}

// Wind-ups of beams, fuel rods and charges: a pulsing line to the first cover block, with its name.
function drawWarnings(g: Ctx, w: World, d: DrawInfo): void {
  for (const e of w.enemies) {
    const f = e.room as RingFoe | null;
    if (e.dead || e.spawn > 0 || !f || f.timer <= 0) continue;
    const warn = f.action === 'snipe' ? WARN.snipe : f.action === 'fuel' ? WARN.fuel : f.action === 'lunge' ?
      WARN.lunge : null;
    if (!warn) continue;
    const [label, color, length] = warn, reach = ringRayReach(e.x, e.y, f.aimLock, length);
    g.globalAlpha = 0.32 + 0.22 * Math.sin(d.t * 14) ** 2;
    g.setLineDash(f.action === 'snipe' ? [] : [9, 6]);
    rfLine(g, e.x, e.y, e.x + Math.cos(f.aimLock) * reach, e.y + Math.sin(f.aimLock) * reach, color,
      f.action === 'lunge' ? e.r * 1.1 : 2);
    g.setLineDash([]);
    g.globalAlpha = 1;
    rfText(g, d, t(label), e.x, e.y - e.r - 13, '#ffd4b5');
  }
}

// Over the actors: grenades in flight (lifted in an arc) and the dropships.
export function drawRingAbove(g: Ctx, r: RingRoom, d: DrawInfo): void {
  for (const gr of r.grenades) {
    const col = gr.hostile ? '#ff9d8b' : gr.sticky ? '#9ad6ff' : '#e7d7a6';
    const lift = gr.attach ? 0 : Math.sin(Math.min(1, gr.age / 0.8) * Math.PI) * 18;
    rfDisc(g, gr.x, gr.y, 7, 4, '#07120ddd');
    rfDisc(g, gr.x, gr.y - lift, 4, 5, col);
    if (gr.hostile) rfText(g, d, t(gr.attach ? 'room.ringfall.view.stuck' : 'room.ringfall.view.grenade'), gr.x,
      gr.y + gr.r + 10, '#ffb39b');
  }
  for (const drop of r.drops) {
    g.globalAlpha = 0.65;
    g.setLineDash([7, 5]); rfCircle(g, drop.x, drop.y, 54, '#b6b5fc', 2); g.setLineDash([]);
    g.save();
    g.translate(drop.x, drop.y - 50 - Math.max(0, drop.t) * 19);
    rfPoly(g, RING_ART.phantom, '#323653', '#9388bb', 1.5);
    rfDisc(g, -38, 7, 9, 3, '#a5c2ee'); rfDisc(g, 43, 7, 9, 3, '#a5c2ee');
    g.restore();
    g.globalAlpha = 1;
    rfText(g, d, t('room.ringfall.view.drop_zone'), drop.x, drop.y + 64, '#d0c5eb');
  }
}
