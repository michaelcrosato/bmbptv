// Robotron's arena and screen overlays: the black floor with its red frame and chase lights, the purple capture
// links, the rescue-window panel and the notice strip.
import {pxText, rect, textWidth, type Ctx, type DrawInfo} from '../../../render/render-api.ts';
import {lineText, t} from '../../../lang/lang-api.ts';
import type {World} from '../../../sim/sim-api.ts';
import type {RobotronState} from '../play/robotron-state.ts';

const B = {l: 12, r: 948, t: 22, b: 538};

// Behind the arena (screen space): the legacy deep blue-black.
export function drawRobSurround(g: Ctx, d: DrawInfo): boolean {
  g.fillStyle = '#070b15';
  g.fillRect(0, 0, d.view.w, d.view.h);
  return true;
}

// The legacy arena inside the red rail: a black floor, a red frame with chase lights running along its top and
// bottom edges, side ticks and corner crosses.
export function drawRobArena(g: Ctx, r: RobotronState, d: DrawInfo): void {
  rect(g, B.l - 6, B.t - 6, B.r - B.l + 12, B.b - B.t + 12, '#000208');
  g.lineWidth = 2;
  g.strokeStyle = '#562d4a';
  g.strokeRect(B.l - 3, B.t - 3, B.r - B.l + 6, B.b - B.t + 6);
  const step = d.effects ? Math.floor(r.time * 4) : 0;
  for (const y of [B.t - 4, B.b + 2]) {
    for (let x = 24; x < 936; x += 18) rect(g, x, y, 9, 2, (x / 18 + step) % 9 < 3 ? '#ff7261' : '#54223f');
  }
  for (const x of [B.l - 4, B.r + 2]) for (let y = 30; y < 536; y += 20) rect(g, x, y, 2, 9, '#652c54');
  g.lineWidth = 1;
  g.strokeStyle = '#783044';
  for (const [x, y] of [[B.l, B.t], [B.r, B.t], [B.l, B.b], [B.r, B.b]] as const) {
    g.beginPath(); g.moveTo(x - 6, y); g.lineTo(x + 6, y); g.moveTo(x, y - 6); g.lineTo(x, y + 6); g.stroke();
  }
}

// The purple link between a Brain and the human it is converting.
export function drawRobLinks(g: Ctx, w: World, r: RobotronState): void {
  g.setLineDash([4, 7]);
  g.lineWidth = 2;
  g.strokeStyle = '#db84ff';
  for (const h of r.humans) {
    if (h.status !== 'alive' || !h.captor) continue;
    const e = w.enemies.find(x => x.id === h.captor && !x.dead);
    if (!e) continue;
    g.globalAlpha = 0.45 + h.progress * 0.4;
    g.beginPath(); g.moveTo(e.x, e.y); g.lineTo(h.x, h.y); g.stroke();
  }
  g.globalAlpha = 1;
  g.setLineDash([]);
}

// The rescue panel's top above the screen's bottom edge: clear of a notice strip (80 up, up to about 52 tall).
// Screens shorter than SHORT_SCREEN have no room there, so the panel goes to the top edge instead.
const RESCUE_PANEL_LIFT = 184, SHORT_SCREEN = 600;

// Between waves: the countdown and how this wave went so far. It keeps out of the middle of the screen (just above
// the notice strip, or at the top of a short screen): there it hid the contestant (always, in the close view) just
// when there were humans to reach.
export function drawRobRescuePanel(g: Ctx, r: RobotronState, d: DrawInfo): void {
  const v = d.view, cx = v.w / 2, top = v.h < SHORT_SCREEN ? v.safe.t + 10 : v.h - v.safe.b - RESCUE_PANEL_LIFT;
  const left = r.humans.filter(h => h.status === 'alive').length;
  g.fillStyle = '#041915dc';
  g.fillRect(Math.round(cx - 115), Math.round(top), 230, 50);
  rect(g, cx - 115, top, 230, 2, '#7edaac');
  pxText(g, t('room.robotron.view.window'), cx, top + 7, 2, '#b0fff0', 'center');
  pxText(g, t('room.robotron.view.window_time', {seconds: Math.ceil(r.breakT)}), cx, top + 26, 1, '#7edaac', 'center');
  pxText(g, t('room.robotron.view.window_tally', {saved: r.waveSaved, lost: r.waveLost + r.waveConverted, left}), cx,
    top + 38, 1, '#d9fff4', 'center');
}

// The notice strip: the headline large, the rest beneath it (one part per line when it would not fit).
export function drawRobNotice(g: Ctx, r: RobotronState, d: DrawInfo): void {
  const [head = '', ...rest] = (r.notice ? lineText(r.notice) : '').split(' / '), room = d.view.w - 32,
    joined = rest.join(' - ');
  const subs = !rest.length ? [] : textWidth(joined, 1) > room ? rest : [joined];
  const z = textWidth(head, 2) > room ? 1 : 2, cx = d.view.w / 2;
  const height = 7 * z + 12 + subs.length * 10, y = d.view.h - d.view.safe.b - 80 - height;
  const width = Math.min(room + 16, Math.max(textWidth(head, z), ...subs.map(s => textWidth(s, 1))) + 24);
  g.globalAlpha = Math.min(1, r.noticeT * 3);
  g.fillStyle = '#041915cc';
  g.fillRect(Math.round(cx - width / 2), Math.round(y - 6), Math.round(width), height);
  rect(g, cx - width / 2, y - 6, width, 2, '#ff524c');
  pxText(g, head, cx, y, z, '#b0fff0', 'center');
  subs.forEach((s, i) => pxText(g, s, cx, y + 7 * z + 5 + i * 10, 1, '#ffe3b0', 'center'));
  g.globalAlpha = 1;
}
