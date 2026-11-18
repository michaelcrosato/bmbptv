// High Noon's drawing side: a desert sunset, ground and rails rushing past (still with effects off, and once the
// train stops at the clear), walkways, the six cars with their crates, mail bags and gold bonds, the Golden Engine
// with its glowing boiler, bandits in trail hats, and the contestant in a cowboy hat who hops during a vault.
// Legacy xFloor/xDrawTrain/xDrawActor/xDrawPlayer (game.js 2272-2276, 2305-2362).
import {t} from '../../lang/lang-api.ts';
import {
  actorFrame, cachedLayer, drawContestant, drawHuman, drawReady, drawShapes, drawWindup, exitDoors, fill, kitWorld,
  label, oval, stroke, type KitCtx, type KitDrawInfo, type KitRoomView,
} from '../kit/kit-view.ts';
import {
  CAR_PAINT, ENGINE_ART, ENGINE_HIT, ENGINE_OPEN, TRAIN_COLORS, TRAIN_EXITS, TRAIN_HUMAN, TRAIN_LAYOUT, TRAIN_TEXT,
} from './train.data.ts';
import {crates, type Car, type TrainEnemy, type TrainPlayer, type TrainState} from './rails/train-state.ts';
import './train.css';

export const TRAIN_VIEW: KitRoomView = {
  id: 'train',
  exitPoints: TRAIN_EXITS,
  floor(g) {
    g.drawImage(cachedLayer('train-floor', 'v1', 960, 560, 1, paintDesert), 0, 0);
    return true;
  },
  doors: exitDoors,
  below(g, w, d) {
    const st = kitWorld<TrainState>(w);
    if (!st) return;
    drawTrack(g, st, d);
    for (const car of st.cars) drawCar(g, car, d);
    for (const b of crates(st)) drawCrate(g, b);
    drawLoot(g, st, d);
    d.kit.exits(g, TRAIN_EXITS); // over the clear's planks
  },
  enemy(g, e, _w, d) {
    if (e.type !== 'xEngine') {
      drawHuman(g, e, d, {...TRAIN_HUMAN, pack: e.type === 'xGatling'});
      return true;
    }
    const open = ((e.room as TrainEnemy | null)?.open ?? 0) > 0;
    const swap = {...(open ? ENGINE_OPEN : {}), ...(e.hit > 0 ? ENGINE_HIT : {})};
    actorFrame(g, e, d, () => drawShapes(g, ENGINE_ART, 0, 0, swap));
    return true;
  },
  player(g, p, w, d) {
    const leap = (p.room as TrainPlayer | null)?.leap;
    drawContestant(g, p, w, d, TRAIN_COLORS.player, leap ? Math.sin(leap.t * Math.PI) * 32 : 0, gg => {
      fill(gg, -15, -24, 30, 5, '#684b3d');
      fill(gg, -9, -30, 18, 7, '#9c754e');
      fill(gg, -9, -8, 18, 4, '#e1c681');
    });
    return true;
  },
  above(g, w, d) {
    for (const e of w.enemies) if (!e.dead) drawWindup(g, e, '#ffcfad');
    drawReady(g, w, d, TRAIN_COLORS.accent);
  },
};

function paintDesert(g: KitCtx): void {
  const sky = g.createLinearGradient(0, 0, 0, 560);
  sky.addColorStop(0, '#59465e');
  sky.addColorStop(0.35, '#df9368');
  sky.addColorStop(1, '#a2533d');
  g.fillStyle = sky;
  g.fillRect(0, 0, 960, 560);
  oval(g, 755, 92, 58, 58, '#ffd992');
  for (let i = 0; i < 9; i++) {
    g.fillStyle = i % 2 ? '#845064' : '#a35b5c';
    g.beginPath();
    g.moveTo(i * 145 - 60, 240); g.lineTo(i * 145 + 20, 130 - (i % 3) * 19); g.lineTo(i * 145 + 75, 152);
    g.lineTo(i * 145 + 130, 240);
    g.fill();
  }
  label(g, 'HIGH NOON', 480, 39, 24, '#ffe3a5'); // lines-ok the sky's painted title
  label(g, 'THE MILLION DOLLAR MAIL RUN', 480, 58, 10, '#fce3bc'); // lines-ok painted under it
}

// Ground streaks, ties and rails scroll by while the train runs; the clear lays planks over everything.
function drawTrack(g: KitCtx, st: TrainState, d: KitDrawInfo): void {
  const scroll = d.effects ? st.time * 130 : 0, wrap = (v: number, span: number) => ((v % span) + span) % span;
  for (let i = 0; i < 20; i++) {
    const px = wrap(i * 71 - scroll, 1420) - 210;
    fill(g, px, 458 + (i % 3) * 25, 12, 3, '#d8905e');
    fill(g, px + 33, 66, 8, 2, '#e9b481');
  }
  for (const y of [TRAIN_LAYOUT.mailY, TRAIN_LAYOUT.mainY]) {
    fill(g, 0, y + 38, 960, 30, '#533d3b');
    for (let i = 0; i < 32; i++) fill(g, wrap(i * 40 - scroll, 1280) - 160, y + 31, 8, 42, '#6c4c3c');
    stroke(g, 0, y + 40, 960, y + 40, '#a69584', 3);
    stroke(g, 0, y + 60, 960, y + 60, '#a69584', 3);
  }
  if (st.stage === 'clear') {
    for (const [y, h] of [[27, 61], [194, 122], [420, 112]] as const) {
      fill(g, 13, y, 934, h, '#896145');
      for (let i = 0; i < 50; i++) stroke(g, i * 20, y, i * 20, y + h, '#b5885a', 1);
    }
    for (const y of [88, 194, 316, 416]) stroke(g, 13, y, 947, y, '#f2c986', 4);
  }
  for (let i = 0; i < 2; i++) {
    fill(g, 330 + i * 260, 322, 40, 43, '#664839');
    for (let y = 325; y < 365; y += 8) fill(g, 331 + i * 260, y, 40, 4, '#d4a46a');
  }
}

function drawCar(g: KitCtx, car: Car, d: KitDrawInfo): void {
  const [face, inner, rim, slat, text] = car.id >= 3 ? CAR_PAINT.mail : CAR_PAINT.main;
  const px = car.x - car.w / 2, py = car.y - car.h / 2;
  fill(g, px + 5, py + 12, car.w, car.h, '#342f3da0');
  fill(g, px - 4, py - 4, car.w + 8, car.h + 8, rim);
  fill(g, px, py, car.w, car.h, face);
  fill(g, px + 8, py + 8, car.w - 16, car.h - 16, inner);
  for (let y = py + 14; y < py + car.h - 8; y += 12) stroke(g, px + 10, y, px + car.w - 10, y, slat, 2);
  for (const ox of [9, car.w - 12]) for (const oy of [9, car.h - 12]) fill(g, px + ox, py + oy, 3, 3, '#e9bc87');
  label(g, car.id < 3 ? TRAIN_TEXT.express : t('room.train.view.mail_car', {n: car.id - 2}), car.x, py + 24, 10, text,
    d);
}

function drawCrate(g: KitCtx, b: {x: number; y: number; w: number; h: number}): void {
  oval(g, b.x, b.y + 16, 19, 9, '#293340a0');
  fill(g, b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, '#4b3b35');
  fill(g, b.x - b.w / 2 + 3, b.y - b.h / 2 + 3, b.w - 6, b.h - 6, '#b69a69');
  stroke(g, b.x - b.w / 2, b.y, b.x + b.w / 2, b.y, '#534338', 3);
}

function drawLoot(g: KitCtx, st: TrainState, d: KitDrawInfo): void {
  for (const l of st.loot) {
    if (l.taken) continue;
    if (l.kind === 'bond') {
      fill(g, l.x - 9, l.y - 6, 18, 12, '#ffd880');
      fill(g, l.x - 5, l.y - 3, 10, 6, '#fff1b0');
      continue;
    }
    oval(g, l.x, l.y, 13, 15, '#e7c17d');
    fill(g, l.x - 8, l.y - 17, 16, 5, '#6b5342');
    label(g, '$', l.x, l.y + 5, 15, '#655044', d);
  }
}
