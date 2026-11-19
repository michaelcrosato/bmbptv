// TILT's painted surfaces: the cached playfield, the marquee and the dot-matrix display, and the steel-ball metal the
// other TILT drawing files share.
import {context2d, ellipse, fittedText, inPixelFont, makeCanvas, rect, textWidth, type Ctx,
  type DrawInfo} from '../../../render/render-api.ts';
import {hasLine, lineText, t as say, upper} from '../../../lang/lang-api.ts';
import type {World} from '../../../sim/sim-api.ts';
import {TILT_ENGINE, type TiltEnemy, type TiltState} from '../tilt-state.ts';

const TAU = Math.PI * 2, B = {l: 12, r: 948, t: 22, b: 538};

export const tiltOfWorld = (w: World): TiltState | null =>
  (w.circuit.current === 'tilt' ? w.room as TiltState | null : null);

export function tiltMetal(g: Ctx, x: number, y: number, r: number): void {
  const grad = g.createRadialGradient(x - r * 0.35, y - r * 0.4, 1, x, y, r);
  [[0, '#ffffff'], [0.18, '#edf8ed'], [0.38, '#899a9b'], [0.66, '#233c46'], [0.83, '#91b3b7'], [1, '#18292d']]
    .forEach(([at, c]) => grad.addColorStop(at as number, c as string));
  g.fillStyle = grad;
  g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  g.strokeStyle = '#b6c7bf'; g.lineWidth = 1; g.stroke();
  ellipse(g, x - r * 0.3, y - r * 0.34, r * 0.16, r * 0.12, '#ffffff');
}


// The playfield, painted once at twice world resolution.
export function paintTiltFloor(): HTMLCanvasElement {
  const c = makeCanvas(1920, 1120), g = context2d(c);
  g.scale(2, 2);
  const base = g.createLinearGradient(0, 0, 0, 560);
  base.addColorStop(0, '#142b31'); base.addColorStop(0.55, '#153b39'); base.addColorStop(1, '#0c242e');
  g.fillStyle = base; g.fillRect(0, 0, 960, 560);
  rect(g, 3, 3, 954, 554, '#311e23');
  g.strokeStyle = '#bc9360'; g.lineWidth = 2; g.strokeRect(8, 8, 944, 544);
  g.fillStyle = base; g.fillRect(B.l - 9, B.t - 9, B.r - B.l + 18, B.b - B.t + 18);
  g.strokeStyle = '#aebfb2'; g.lineWidth = 4; g.strokeRect(B.l - 7, B.t - 7, B.r - B.l + 14, B.b - B.t + 14);
  g.strokeStyle = '#07141e'; g.lineWidth = 5; g.strokeRect(B.l, B.t, B.r - B.l, B.b - B.t);
  g.save();
  g.beginPath(); g.rect(B.l + 4, B.t + 4, B.r - B.l - 8, B.b - B.t - 8); g.clip();
  for (let i = 0; i < 26; i++) {
    g.strokeStyle = i % 2 ? '#bdd9bb08' : '#ddb2740c'; g.lineWidth = i % 2 ? 1 : 13;
    g.beginPath(); g.moveTo(480, 181); g.lineTo(-192 + i * 53.3, 600); g.stroke();
  }
  g.font = '900 116px Impact,sans-serif'; g.textAlign = 'center'; g.fillStyle = '#8bc7b60c';
  g.fillText(upper(say('room.tilt.sign.table')), 480, 389, 220);
  for (let i = 0; i < 1600; i++) {
    const x = B.l + (Math.sin(i * 123.45) + 1) * (B.r - B.l) / 2, y = B.t + (Math.sin(i * 85.54) + 1) * (B.b - B.t) / 2;
    rect(g, x, y, 2, 1, i % 2 ? '#c3d8c405' : '#030d1309');
  }
  for (const side of [-1, 1]) {
    const x = (v: number) => 480 + side * v;
    g.beginPath(); g.moveTo(x(318), 392);
    g.bezierCurveTo(x(290), 323, x(204), 343, x(214), 189); g.bezierCurveTo(x(230), 83, x(83), 123, x(85), 219);
    g.strokeStyle = '#111923'; g.lineWidth = 12; g.stroke(); g.strokeStyle = '#b9c4b1'; g.lineWidth = 3; g.stroke();
  }
  g.restore();
  for (const x of [213, 747]) for (let y = 332; y < 402; y += 24) {
    g.strokeStyle = '#b1d4bd33'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(x - 9, y); g.lineTo(x, y + 7); g.lineTo(x + 9, y); g.stroke();
  }
  return c;
}

// Marquee bulbs chase along the top and bottom; the header names the table.
export function drawTiltMarquee(g: Ctx, t: TiltState, d: DrawInfo): void {
  for (let x = 24, i = 0; x < 940; x += 21, i++) {
    const lit = !d.effects || (Math.floor(t.time * 5) + i) % 5 < 3;
    for (const y of [14, 546]) ellipse(g, x, y, 3.2, 3.2, lit ? '#f2d39b' : '#684333');
  }
  if (d.view.rotation) return; // turned arena: the header titles would stand across the play area (legacy hid them)
  fittedText(g, say('room.tilt.sign.marquee'), 221, 25, 230, 2, '#e6c28d', 'center');
  fittedText(g, say('room.tilt.sign.number'), 749, 27, 230, 1.2, '#d6b885', 'center');
}

// What the dot-matrix display says: a notice first, else the stage. In the Engine fight it also carries the boss
// bar (engine: health left, 0..1) and the core hint, because the page's boss bar would sit on top of it (tilt.css
// hides the page's in the full-table view).
export function tiltDisplayText(w: World, t: TiltState, blink: boolean): {head: string; sub: string; engine: number} {
  const core = w.enemies.find(e => e.type === TILT_ENGINE && !e.dead), cr = core?.room as TiltEnemy | undefined;
  const a = t.assault, down = t.targets.filter(Boolean).length;
  const engine = t.stage === 'boss' && core ? Math.max(0, Math.min(1, core.hp / Math.max(1, core.maxHp))) : -1;
  if (t.lockT > 0) {
    return {head: blink ? say('room.tilt.display.tilt') : '',
      sub: say('room.tilt.display.cooling', {seconds: Math.ceil(t.lockT)}), engine};
  }
  if (t.noticeT > 0 && t.notice) {          // a headline, and its second row when the notice has one
    const sub = `${t.notice.id}.sub`;
    return {head: lineText(t.notice), sub: hasLine(sub) ? lineText({id: sub, values: t.notice.values}) : '', engine};
  }
  if (t.stage === 'banks') {
    return {head: say('room.tilt.display.targets', {targets: down}),
      sub: a.done ? say('room.tilt.display.assaults_clear') : say('room.tilt.display.assault', {wave: a.wave}), engine};
  }
  if (t.stage === 'multiball') {
    return {head: say('room.tilt.display.multiball'),
      sub: say('room.tilt.display.multiball_sub', {seconds: Math.ceil(t.multiT)}), engine};
  }
  if (t.stage === 'boss') {
    const open = !!core && !!cr && cr.open && cr.pause <= 0 && core.spawn <= 0;
    return {head: say('room.tilt.display.engine', {phase: cr?.phase ?? 1}),
      sub: say(open ? 'room.tilt.hint_open' : 'room.tilt.hint_closed'), engine};
  }
  return {head: say('room.tilt.display.clear'), sub: say('room.tilt.display.clear_sub'), engine};
}

// Where the headline goes and how big. The pixel font stands 7 px tall a size step; words in the device's own font
// (Arabic, Chinese...) are 10 px a step (Chinese at least 12) and reach about 0.85 of that over the line and 0.3
// under it, so a headline in it is drawn smaller and a pixel higher: clear of the second row (y 47, size 1) and inside
// the screen (y 30-71) in any language (measured in the test).
export function tiltDisplayHead(head: string): {y: number; z: number} {
  return inPixelFont(head) ? {y: 33, z: 1.5} : {y: 32, z: 1.2};
}

// The Engine's health on a strip under the display, with ticks at the phase breaks.
function drawEngineStrip(g: Ctx, left: number): void {
  rect(g, 328, 73, 304, 10, '#5a3a1e'); rect(g, 330, 74, 300, 7, '#170b05');
  rect(g, 332, 75, 296 * left, 5, '#ff678d');
  for (const k of [1, 2]) rect(g, 332 + 296 * k / 3 - 0.5, 75, 1, 5, '#170b05');
}

// Where the heat gauge's 20 lamps go: after its label, however long the label is in the player's language, and
// before the combo tag's corner of the screen (x 548-626), closer together when the label is long.
export function heatLamps(labelWidth: number): {x: number; pitch: number} {
  const x = Math.max(364, 336 + labelWidth + 5);
  return {x, pitch: Math.min(9, (548 - x) / 20)};
}

// The dot-matrix display: notices, the stage, the heat gauge (DANGER when one more launch tilts) and the combo.
// Every line fits its screen in any language (it shrinks rather than run past the frame), and nothing is drawn
// outside the screen.
export function drawTiltDisplay(g: Ctx, w: World, t: TiltState, d: DrawInfo): void {
  const blink = Math.floor(d.t * 4) % 2 === 0, {head, sub, engine} = tiltDisplayText(w, t, blink);
  // In the header strip; on a turned arena (portrait) it stands upright in the free lane by the left wall.
  const at = d.view.rotation ? {x: 60, y: 280} : {x: 480, y: 50};
  d.upright(g, at.x, at.y, () => {
    g.save(); g.translate(at.x - 480, at.y - 50);
    rect(g, 328, 28, 304, 45, '#5a3a1e'); rect(g, 330, 30, 300, 41, '#170b05');
    if (engine >= 0) drawEngineStrip(g, engine);
    g.save(); g.beginPath(); g.rect(330, 30, 300, 41); g.clip();
    const top = tiltDisplayHead(head);
    fittedText(g, head, 480, top.y, 292, top.z, '#ffb347', 'center', false);
    fittedText(g, sub, 480, 47, 292, 1, '#e89a3c', 'center', false);
    const danger = t.heat + t.perLaunch >= 100 && t.lockT <= 0;
    const heat = say('room.tilt.display.heat');
    fittedText(g, heat, 336, 60, 120, 1, '#c77a2c', 'left', false);
    const heatWidth = textWidth(upper(heat), 1), lamps = heatLamps(Math.min(heatWidth, 120));
    for (let i = 0; i < 20; i++) {
      const on = i < Math.round(t.heat / 5);
      rect(g, lamps.x + i * lamps.pitch, 60, Math.max(2, lamps.pitch - 2), 7,
        on ? (danger || t.lockT > 0 ? '#ff5b3a' : '#ffb347') : '#3a200e');
    }
    const tag = danger ? (blink ? say('room.tilt.display.danger') : '')
      : t.combo > 1 ? say('room.tilt.display.combo', {n: Math.min(6, t.combo)}) : '';
    fittedText(g, tag, 624, 60, 74, 1, danger ? '#ff5b3a' : '#ffd27a', 'right', false);
    g.restore();
    g.globalAlpha = 0.28; g.strokeStyle = '#000000'; g.lineWidth = 0.6; g.beginPath();
    for (let y = 31; y < 71; y += 1.5) { g.moveTo(330, y); g.lineTo(630, y); }
    g.stroke(); g.globalAlpha = 1;
    g.restore();
  });
}
