// The contestants' walk-on (legacy arcadeDrawEntrance 1594-1646): a studio stage with a bulb-lit marquee, four
// numbered booths, an aisle and the ARENA door. Each contestant walks down from their booth and out through the door
// while the show holds play. It replaces the whole frame. The stage is painted at two stage units per pixel, the
// scale of the arena's contestant sprites; the still parts are painted once per layout and team.
import {t, upper} from '../../lang/lang-api.ts';
import {contestantPose, type Player, type World} from '../../sim/sim-api.ts';
import {context2d, makeCanvas, pxText, rect, textWidth, type Ctx, type Sprite} from '../sprites/pixel-kit.ts';
import type {Scene} from '../canvas/scene.ts';
import type {ViewState} from '../render-api.ts';
import {bulbLit, stageLayout, stagePoint, stageZoom, type StageLayout} from './walk-on-layout.ts';
import {STAGE_INK as K, STAGE_MARQUEE} from './walk-on.data.ts';

type Paint = (x: number, y: number, w: number, h: number, color: string) => void;
type Write = (label: string, x: number, y: number, size: number, color: string) => void;

// Booth seats taken this run, and each seat's colour (the team colour in co-op, cyan solo).
interface Cast { taken: readonly boolean[]; colors: readonly string[] }

function writer(g: Ctx): Write {
  return (label, x, y, size, color) => {
    const left = Math.round((x - textWidth(label, size) / 2) / 2) * 2;
    pxText(g, label, left, Math.round(y / 2) * 2, size, color, 'left', true);
  };
}

function paintShell(r: Paint, text: Write, L: StageLayout): void {
  const {w, h} = L, signX = (w - L.signW) / 2;
  r(0, 0, w, h, K.outer); r(12, 12, w - 24, h - 24, K.ink); r(18, 18, w - 36, h - 36, K.blue);
  r(30, 124, w - 60, h - 158, K.floor);
  for (let y = 132; y < h - 36; y += 32) {
    for (let x = 36; x < w - 36; x += 32) {
      r(x, y, 30, 30, Math.floor((x + y) / 32) % 2 ? K.tileA : K.tileB); r(x, y, 30, 2, K.tileTop);
    }
  }
  for (const x of [18, w - 30]) { r(x, 24, 12, h - 50, K.pink); r(x + 4, 24, 4, h - 50, K.fold); }
  r(30, h - 42, w - 60, 12, K.ink); r(30, h - 42, w - 60, 4, K.gold); r(30, 122, w - 60, 10, K.ink);
  r(30, 122, w - 60, 4, K.gold);
  r(signX + 8, 28, L.signW, 96, K.ink); r(signX, 20, L.signW, 96, K.ink); r(signX + 4, 24, L.signW - 8, 88, K.gold);
  r(signX + 10, 30, L.signW - 20, 76, K.pink); r(signX + 16, 36, L.signW - 32, 64, K.blue);
  text(STAGE_MARQUEE[0], w / 2, 36, 4, K.gold); text(STAGE_MARQUEE[1], w / 2, 68, 4, K.gold);
}

function paintBooth(r: Paint, text: Write, L: StageLayout, i: number, cast: Cast): void {
  const x = L.booths[i] as number, bw = L.boothW, left = x - bw / 2, top = L.spawnY - 62;
  const taken = cast.taken[i] === true, accent = taken ? cast.colors[i] as string : K.emptyAccent;
  r(left + 6, top + 10, bw, 108, K.boothShadow); r(left, top, bw, 102, K.ink);
  r(left + 6, top + 6, bw - 12, 94, K.bright);
  r(left + 12, top + 24, bw - 24, 78, K.boothInner);
  r(left, top, bw, 10, K.pink); r(left + 6, top, bw - 12, 4, K.gold);
  r(left, top + 10, 8, 96, K.blue); r(left + bw - 8, top + 10, 8, 96, K.blue);
  r(left + 8, top + 20, bw - 16, 12, K.ink); r(left + 12, top + 22, bw - 24, 4, K.boothRail);
  r(x - 24, top - 32, 48, 26, K.ink); r(x - 22, top - 30, 44, 22, taken ? K.pink : K.emptyPlate);
  text(`P${i + 1}`, x, top - 26, 2, taken ? K.gold : K.emptyPlateText);
  r(left + 8, top + 46, 12, 24, K.ink); r(left + 10, top + 48, 8, 6, accent); r(left + 10, top + 60, 4, 4, K.gold);
  r(left + bw - 20, top + 46, 12, 24, K.ink); r(left + bw - 18, top + 48, 8, 6, K.pink);
  r(left + bw - 18, top + 60, 4, 4, K.cream);
  const lamp = taken ? K.gold : K.emptyLamp;
  r(x - 18, top + 94, 36, 16, K.boothInner); r(left + 14, top + 102, (bw - 64) / 2, 4, lamp);
  r(x + 18, top + 102, (bw - 64) / 2, 4, lamp);
  if (!taken) text(upper(t('stage.open')), x, L.spawnY, 2, K.openText);
  for (let y = L.spawnY + 68; y < L.aisleY - 28; y += 32) {
    r(x - 2, y, 4, 10, K.stepStem); r(x - 8, y + 8, 16, 4, K.gold); r(x - 4, y + 12, 8, 4, K.gold);
  }
}

function paintAisle(r: Paint, text: Write, L: StageLayout): void {
  const {w, aisleY: a} = L, doorX = w - 42;
  r(44, a - 24, w - 62, 50, K.ink); r(44, a - 20, w - 62, 42, K.carpet); r(44, a - 20, w - 62, 4, K.pink);
  r(44, a + 18, w - 62, 4, K.gold);
  for (let x = 64; x < w - 90; x += 80) {
    r(x, a - 2, 18, 4, K.gold); r(x + 14, a - 8, 4, 16, K.gold); r(x + 18, a - 4, 4, 8, K.gold);
  }
  r(doorX - 12, a - 54, 54, 108, K.ink); r(doorX - 4, a - 44, 46, 88, K.doorVoid);
  r(doorX - 4, a + 16, 46, 8, K.doorSill);
  r(doorX - 4, a - 48, 46, 4, K.gold); r(doorX - 4, a + 46, 46, 4, K.gold); r(doorX - 8, a - 44, 4, 88, K.pink);
  for (let y = a - 40; y < a + 40; y += 16) r(doorX + 4, y, 6, 8, K.doorStud);
  r(w - 150, a - 88, 126, 24, K.ink); text(upper(t('stage.door')), w - 88, a - 83, 2, K.gold);
}

// The still stage: shell, marquee, booths, aisle and door. Drawn at half size, like the live layer.
function paintStill(L: StageLayout, cast: Cast): Sprite {
  const c = makeCanvas(L.w / 2, L.h / 2), g = context2d(c);
  g.setTransform(0.5, 0, 0, 0.5, 0, 0);
  const r: Paint = (x, y, w, h, color) => rect(g, x, y, w, h, color), text = writer(g);
  paintShell(r, text, L);
  for (let i = 0; i < L.booths.length; i++) paintBooth(r, text, L, i, cast);
  text(upper(t('stage.title')), L.w / 2, L.titleY, 2, K.cream);
  paintAisle(r, text, L);
  return c;
}

export class WalkOnStage {
  private still: Sprite | null = null;
  private stillKey = '';
  private live: Sprite | null = null;

  // Draw the whole frame: the stage centred on the screen, letterboxed in the stage's own dark blue.
  draw(g: Ctx, w: World, sc: Scene, v: ViewState, t: number): void {
    const L = stageLayout(v.w, v.h), team = w.players.filter(p => p.connected);
    const cast: Cast = {taken: [0, 1, 2, 3].map(i => team.some(p => seat(p.pid) === i)),
      colors: [0, 1, 2, 3].map(i => sc.seatColor(i))};
    const key = `${L.w}x${L.h}:${cast.taken.join()}:${cast.colors.join()}`;
    if (!this.still || key !== this.stillKey) { this.still = paintStill(L, cast); this.stillKey = key; }
    const stage = this.frame(this.still);
    const lg = context2d(stage);
    lg.setTransform(0.5, 0, 0, 0.5, 0, 0);
    this.paintLive(lg, L, w, team, sc, t);
    const zoom = stageZoom(v.w * v.dpr, v.h * v.dpr, L), dw = L.w / 2 * zoom, dh = L.h / 2 * zoom;
    g.setTransform(1, 0, 0, 1, 0, 0);
    rect(g, 0, 0, v.w * v.dpr, v.h * v.dpr, K.outer);
    g.imageSmoothingEnabled = false;
    g.drawImage(stage, Math.round((v.w * v.dpr - dw) / 2), Math.round((v.h * v.dpr - dh) / 2), dw, dh);
    g.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
  }

  private frame(still: Sprite): Sprite {
    if (!this.live || this.live.width !== still.width || this.live.height !== still.height) {
      this.live = makeCanvas(still.width, still.height);
    }
    const g = context2d(this.live);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(still, 0, 0);
    return this.live;
  }

  // Chase bulbs, the contestants, the door's front edge over their feet, and the headline.
  private paintLive(g: Ctx, L: StageLayout, w: World, team: readonly Player[], sc: Scene,
    time: number): void {
    const signX = (L.w - L.signW) / 2, text = (label: string, x: number, y: number, size: number, color: string) => {
      const left = Math.round((x - textWidth(label, size) / 2) / 2) * 2;
      sc.text.draw(g, label, left, Math.round(y / 2) * 2, size, color, 'left');
    };
    for (let x = signX + 14; x < signX + L.signW - 12; x += 24) {
      const color = bulbLit(time, x, sc.effects) ? K.cream : K.bulbOff;
      rect(g, x, 24, 6, 6, color); rect(g, x, 106, 6, 6, color);
    }
    for (const p of team) {
      const slot = seat(p.pid), pose = contestantPose(time, slot);
      if (pose.gone) continue;
      const at = stagePoint(L, slot, pose), x = Math.round(at.x / 2) * 2, y = Math.round(at.y / 2) * 2;
      const color = sc.seatColor(p.pid), sprite = sc.sprites.unit('player', pose.moving ? Math.floor(pose.walk) % 2 : 0,
        false, p.pid);
      rect(g, x - 14, y + 10, 28, 6, K.shadow);
      if (sprite) g.drawImage(sprite, x - 16, y - 22, 32, 36);
      rect(g, x - 2, y - 32, 4, 4, color);
      text(upper(t('arena.marker.player', {seat: String(slot + 1)})), x, y - 50, 2, color);
    }
    const doorX = L.w - 42;
    rect(g, doorX - 12, L.aisleY + 48, 54, 8, K.ink); rect(g, doorX - 12, L.aisleY + 48, 54, 4, K.pink);
    const begun = contestantPose(time, 0).walk > 0;
    const next = upper(t('stage.next', {room: sc.rooms.name(w.circuit.current)}));
    text(upper(t(begun ? 'stage.go' : 'stage.ready')), L.w / 2, L.h - 96, L.headline, K.gold);
    text(next, L.w / 2, L.h - 62, Math.min(2, (L.w - 80) / Math.max(1, textWidth(next, 1))), K.cream);
  }
}

// A player's booth: their seat number.
function seat(pid: number): number { return Math.max(0, Math.min(3, Math.floor(pid))); }
