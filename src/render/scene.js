import { ARENA_H, ARENA_W, BOUNDS, C } from '../core/constants.js';
import { ctx } from '../core/dom.js';
import { fxRnd } from '../core/random.js';
import { settings } from '../core/storage.js';
import { activeRoom } from '../rooms/registry.js';
import { doors } from '../content/doors.js';
import { dv } from '../game/415-dev-tools-b.js';
import { renderFrame } from '../game/450-dev-wrap.js';
import { cameraDepth } from '../game/480-view-route.js';
import { drawTouch } from '../game/550-menu-input.js';
import { mouse, touch } from '../input/keys.js';
import { coopRenderPosition } from '../net/motion.js';
import { coop } from '../net/state.js';
import { upright, view } from './camera.js';
import {
  drawDamageNumbers,
  drawEffects,
  drawExpansionEffects,
  drawPerkEffects,
  drawPickup,
  drawShots,
  drawSponsorGift,
  drawWarnings,
} from './effects.js';
import { drawCircuitWorld, drawExtendedFloor, drawSurround, floorCanvas } from './floor.js';
import { ellipse, line, rect } from './font.js';
import { adaptiveMarkers, arcadeHUD, drawArenaHUD, drawCircuitHUD, drawExpansionHUD } from './room-hud.js';
import { arcadeDrawEntrance } from './stage.js';
import { coopDrawPlayer, drawBoss, drawDoor, drawUnit } from './units.js';
import { adaptive, adaptiveLayout } from '../sim/adaptive.js';
import { world } from '../sim/state.js';
import { coopLocal } from '../sim/team.js';
export function renderScene() {
  adaptiveLayout();
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.globalAlpha = 1;
  drawSurround();
  if (world.state.entrance?.active) {
    arcadeDrawEntrance();
    arcadeHUD();
    return;
  }
  ctx.save();
  if (adaptive.kind && adaptive.frame) {
    const f = adaptive.frame;
    ctx.beginPath();
    ctx.rect(f.x, f.y, f.w, f.h);
    ctx.clip();
  }
  ctx.translate(view.cx, view.cy);
  ctx.rotate(view.rotation);
  ctx.scale(view.scale, view.scale);
  ctx.translate(-ARENA_W / 2, -ARENA_H / 2);
  if (settings.fx && world.state.shake > 0)
    ctx.translate(
      Math.round(fxRnd(-world.state.shake, world.state.shake) * dv('fx.shake')),
      Math.round(fxRnd(-world.state.shake, world.state.shake) * dv('fx.shake')),
    );
  const room = activeRoom();
  if (room?.drawWorld) {
    room.drawWorld();
  } else {
    ctx.drawImage(floorCanvas, 0, 0);
    drawExtendedFloor();
    for (let i = 0; i < doors.length; i++) drawDoor(doors[i], i);
    for (const d of world.decals) {
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(d.rot);
      ellipse(0, 0, d.size, d.size * 0.55, d.type ? '#14232bbc' : '#1c302e90');
      rect(-6, -1, 4, 3, '#374d46');
      rect(4, 3, 3, 3, '#697665');
      rect(1, -7, 2, 3, '#738779');
      ctx.restore();
    }
    drawCircuitWorld();
    drawPerkEffects();
    drawWarnings();
    for (const item of world.pickups) upright(item.x, item.y, () => drawPickup(item));
    for (const gift of world.sponsorGifts) upright(gift.x, gift.y, () => drawSponsorGift(gift));
    /** @type {{ kind: string, unit: Enemy | Player | Boss }[]} */
    const drawables = world.enemies.filter((e) => !e.dead).map((e) => ({ kind: e.type, unit: e }));
    if (world.boss) drawables.push({ kind: 'boss', unit: world.boss });
    if (coop.running) {
      for (const q of coop.players)
        if (q.connected && q.lives > 0 && q.deadT <= 0) drawables.push({ kind: 'player', unit: q });
    } else if (world.p.deadT <= 0 || world.state.mode === 'title') drawables.push({ kind: 'player', unit: world.p });
    drawables.sort((a, b) => cameraDepth(a.unit) - cameraDepth(b.unit));
    for (const d of drawables) {
      if (d.kind === 'boss') {
        drawBoss(/** @type {Boss} */ (d.unit));
        continue;
      }
      upright(d.unit.x, d.unit.y, () => {
        if (d.kind === 'player' && coop.running) coopDrawPlayer(/** @type {Player} */ (d.unit));
        else drawUnit(d.unit, d.kind);
      });
    }
    drawShots();
    drawExpansionEffects();
    drawEffects();
    if (mouse.active && world.state.mode === 'play' && !touch.used && world.p.deadT <= 0) {
      const x = mouse.x,
        y = mouse.y;
      if (x > BOUNDS.l && x < BOUNDS.r && y > BOUNDS.t && y < BOUNDS.b) {
        ctx.globalAlpha = 0.75;
        line(x - 8, y, x - 3, y, C.cyan, 1);
        line(x + 3, y, x + 8, y, C.cyan, 1);
        line(x, y - 8, x, y - 3, C.cyan, 1);
        line(x, y + 3, x, y + 8, C.cyan, 1);
        rect(x - 1, y - 1, 2, 2, '#e8ffe6');
        ctx.globalAlpha = 1;
      }
    }
  }
  drawDamageNumbers();
  ctx.restore();
  adaptiveMarkers();
  drawArenaHUD();
  drawExpansionHUD();
  drawCircuitHUD();
  drawTouch();
  arcadeHUD();
  if (world.geoPractice && world.state.mode === 'play') {
    ctx.save();
    ctx.fillStyle = '#83a6c0';
    ctx.font = 'bold 9px "Courier New",monospace';
    ctx.textAlign = 'center';
    ctx.fillText('ROOM TEST / SCORES NOT SAVED', view.cx, view.h - view.safe.b - 14);
    ctx.restore();
  }
  if (settings.fx && world.state.flash > 0) {
    ctx.globalAlpha = Math.min(0.28, world.state.flash * 1.4) * dv('fx.flash');
    rect(0, 0, view.w, view.h, '#dfffe6');
    ctx.globalAlpha = 1;
  }
}
// Every themed renderer and the near camera see the same presentation pose.
// Restore simulation coordinates immediately; drawing cannot affect host reconciliation.

export function render() {
  if (coop.role !== 'client' || !coop.running) return renderFrame();
  const q = coopLocal(),
    shown = coopRenderPosition(q),
    saved = { x: q.x, y: q.y, vehicle: q.vehicle };
  q.x = shown.x;
  q.y = shown.y;
  if (q.vehicle) q.vehicle = { ...q.vehicle, x: q.x, y: q.y };
  coop.rendering = true;
  try {
    return renderFrame();
  } finally {
    q.x = saved.x;
    q.y = saved.y;
    q.vehicle = saved.vehicle;
    coop.rendering = false;
  }
}
