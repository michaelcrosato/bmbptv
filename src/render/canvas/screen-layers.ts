// The screen layers of one frame, in CSS pixels: off-screen markers, the room's overlay, the "NEXT ON BMBP" card,
// the touch sticks, the room-test note and the flash. The boss bar and banner are the page HUD's; the canvas draws
// them only when asked (RenderOptions.arenaHud), for a screen without the page HUD.
import {lineRef} from '../../core/core-api.ts';
import {t, upper} from '../../lang/lang-api.ts';
import type {BossBar, World} from '../../sim/sim-api.ts';
import {drawBanner, drawBossBar, drawFlash, drawTestNote, drawTouchSticks, testNoteLine, testNoteShown,
  drawTransitionCard} from '../hud/arena-hud.ts';
import {drawMarkers, markerTargets, placeMarkers} from '../hud/offscreen-markers.ts';
import {protectionLeft} from '../entities/player-art.ts';
import type {Ctx} from '../sprites/pixel-kit.ts';
import type {DrawInfo, RenderOptions, RoomView} from '../render-api.ts';
import type {Scene} from './scene.ts';

const PINK = '#ff678d';

// The boss bar's source: the room's own HUD, else the House while it stands.
export function bossBarOf(w: World, opts: RenderOptions): BossBar | null {
  if (opts.roomHud?.boss) return opts.roomHud.boss;
  const b = w.boss;
  if (!b || b.dead) return null;
  return {name: lineRef('room.house.name'), hp: b.hp, max: b.maxHp, phase: Math.max(1, b.phase), phases: 3,
    color: PINK};
}

function drawShowHud(g: Ctx, w: World, opts: RenderOptions, sc: Scene): void {
  const v = sc.camera.view, me = w.players[sc.localPid];
  const top = v.safe.t + 89 + (me && protectionLeft(me) > 0 ? 16 : 0);
  const bar = bossBarOf(w, opts);
  if (bar && opts.showHud !== false) drawBossBar(g, bar, v, top, sc.text);
  const hint = !!opts.roomHud?.bossHint;
  drawBanner(g, w, v, top + (hint ? 52 : bar ? 17 : 0), sc.text);
}

export function drawScreenLayers(g: Ctx, w: World, view: RoomView | undefined, d: DrawInfo, sc: Scene,
  opts: RenderOptions, live: boolean): void {
  const v = sc.camera.view, playing = !sc.demo;
  if (playing && w.phase !== 'transition') {
    const room = [...(opts.roomHud?.markers ?? []), ...(view?.markers?.(w, sc.localPid) ?? [])];
    const targets = markerTargets(w, sc.localPid, sc.portals, room, sc.seats, view?.unmarked,
      view?.exitPoints ?? null);
    drawMarkers(g, placeMarkers(targets, (x, y) => sc.camera.worldToScreen(x, y), v), sc.text);
  }
  if (playing && opts.arenaHud === true) drawShowHud(g, w, opts, sc);
  view?.overlay?.(g, w, d);
  if (playing && testNoteShown(w.config.records, opts)) {
    drawTestNote(g, v, sc.text, opts.touch === true, testNoteLine(w.config.kind));
  }
  if (playing && w.phase === 'transition' && w.circuit.travel) {
    const to = w.circuit.travel.to;
    drawTransitionCard(g, v, to === 'finish' ? upper(t('arena.cash_out')) : sc.rooms.short(to), sc.text);
  }
  if (playing && (opts.touchSticks.move || opts.touchSticks.aim)) drawTouchSticks(g, opts.touchSticks);
  if (sc.effects && live) drawFlash(g, v, sc.fx.flash * (opts.fxScale?.flash ?? 1));
}
