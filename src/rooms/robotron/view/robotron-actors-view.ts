// Robotron's figures: the wandering humans (with the Brain capture bar), the robots (sprites, code-drawn
// Spheroids, Quarks and electrodes, spawn boxes, STOP, tells, PUSH, factory pips) and the room's own contestant.
import {t} from '../../../lang/lang-api.ts';
import {makeSprite, pxText, rect, type Ctx, type DrawInfo, type Sprite} from '../../../render/render-api.ts';
import type {Enemy, Player} from '../../../sim/sim-api.ts';
import {ROB_ART, ROB_ART_SCALE, ROB_COLORS, ROB_HUMAN_COLORS, ROB_PALETTE} from '../robotron.data.ts';
import type {RobHuman, RobotronEnemy, RobotronState} from '../play/robotron-state.ts';

const sprites: Record<string, Sprite> = {};
const SOLO = '#9efff2';

function sprite(type: string): Sprite {
  const known = sprites[type];
  if (known) return known;
  const made = makeSprite(ROB_ART[type] ?? ROB_ART.rGrunt ?? [], ROB_PALETTE);
  sprites[type] = made;
  return made;
}

function label(g: Ctx, text: string, x: number, y: number, color: string): void {
  pxText(g, text, x, y - 3, 1, color, 'center', false);
}

export function drawRobHuman(g: Ctx, h: RobHuman): void {
  const color = ROB_HUMAN_COLORS[h.style % 3] ?? '#66e6ff', walk = Math.sin(h.walk) > 0 ? 1 : -1;
  const z = h.style === 2 ? 1.7 : 1.9;
  g.save();
  g.translate(Math.round(h.x), Math.round(h.y));
  g.scale(z, z);
  g.globalAlpha = 0.14; rect(g, -9, -11, 18, 26, color); g.globalAlpha = 1;
  rect(g, -2, -9, 5, 4, '#fff0c5'); rect(g, -3, -10, 6, 2, h.style === 1 ? '#f6de83' : '#ab6c3e');
  rect(g, 1, -8, 1, 1, '#142633');
  rect(g, -3, -4, 7, 7, color); rect(g, -5, -3, 2, 5, '#ffecc5'); rect(g, 4, -3, 2, 5, '#ffecc5');
  if (h.style === 1) rect(g, -4, 1, 9, 3, color);
  rect(g, -3, 3, 2, 4 + walk, '#faf1dc'); rect(g, 2, 3, 2, 4 - walk, '#faf1dc');
  rect(g, -4, 7 + walk, 3, 1, '#93dce6'); rect(g, 2, 7 - walk, 3, 1, '#93dce6');
  g.restore();
  const captive = h.progress > 0;
  g.setLineDash(captive ? [] : [2, 4]);
  g.strokeStyle = captive ? '#f19fff' : color;
  g.lineWidth = 1;
  g.strokeRect(Math.round(h.x) - 15.5, Math.round(h.y) - 22.5, 30, 41);
  g.setLineDash([]);
  if (captive) {
    rect(g, h.x - 15, h.y - 29, 30, 4, '#352642');
    rect(g, h.x - 15, h.y - 29, 30 * h.progress, 4, '#e791ff');
    label(g, t('room.robotron.view.help'), h.x, h.y - 34, '#ffc6ff');
  } else {
    g.strokeStyle = color;
    g.beginPath(); g.moveTo(h.x - 4, h.y - 28); g.lineTo(h.x, h.y - 24); g.lineTo(h.x + 4, h.y - 28); g.stroke();
  }
}

// One robot, drawn around its centre (the caller keeps it upright).
export function drawRobRobot(g: Ctx, e: Enemy, r: RobotronState, d: DrawInfo): void {
  const m = e.room as RobotronEnemy | null, color = ROB_COLORS[e.type] ?? '#eeeeee', age = m?.age ?? 0;
  g.save();
  g.translate(Math.round(e.x), Math.round(e.y));
  if (e.spawn > 0) spawnBox(g, e, color, Math.min(1, Math.max(0, e.spawn / (m?.warm ?? 1.2))));
  if (e.type === 'rElectrode') {
    rect(g, -8, -6, 16, 12, '#671d3a'); rect(g, -7, -5, 14, 10, '#fa4b64'); rect(g, -4, -9, 8, 18, '#fa4b64');
    rect(g, -2, -7, 4, 14, '#ffe582'); rect(g, -6, -2, 12, 4, '#ffb468');
  } else if (e.type === 'rSphere') {
    for (let i = 0; i < 4; i++) squareRing(g, 17 - i * 4, i % 2 ? '#ffcdfa' : color);
    rect(g, -4, -4, 8, 8, '#fff0fd'); rect(g, -20, -2 + (d.effects ? Math.sin(age * 5) * 2 : 0), 40, 3, '#ff71ed');
  } else if (e.type === 'rQuark') {
    g.save();
    g.rotate(age * 0.6);
    for (let i = 0; i < 3; i++) { g.rotate(Math.PI / 4); squareRing(g, 14 - i * 3, i % 2 ? '#bdfaff' : color); }
    rect(g, -3, -3, 6, 6, '#e9ffff');
    g.restore();
  } else drawSpriteRobot(g, e, r, d, color);
  g.globalAlpha = 1;
  overlays(g, e, m, r, color);
  g.restore();
}

function spawnBox(g: Ctx, e: Enemy, color: string, f: number): void {
  g.globalAlpha = 0.25;
  rect(g, -e.r - 6, -e.r - 6, (e.r + 6) * 2, (e.r + 6) * 2, color);
  g.globalAlpha = 0.8;
  g.strokeStyle = color;
  g.lineWidth = 1;
  const half = e.r + 5 + f * 10;
  g.strokeRect(-half, -half, half * 2, half * 2);
  g.globalAlpha = 0.35;
}

function squareRing(g: Ctx, half: number, color: string): void {
  g.strokeStyle = color;
  g.lineWidth = 2;
  g.strokeRect(-half, -half, half * 2, half * 2);
}

function drawSpriteRobot(g: Ctx, e: Enemy, r: RobotronState, d: DrawInfo, color: string): void {
  const art = sprite(e.type), z = ROB_ART_SCALE[e.type] ?? 1.9;
  const bob = e.type === 'rEnforcer' ? Math.sin(e.walk) * 2 :
    e.type === 'rGrunt' || e.type === 'rProg' ? Math.floor(Math.sin(e.walk) * 1.2) : 0;
  if (r.look.glow && d.glow && d.effects) {
    const a = g.globalAlpha;
    g.globalAlpha = a * 0.13;
    rect(g, -e.r - 5, -e.r - 7, (e.r + 5) * 2, (e.r + 7) * 2, color);
    g.globalAlpha = a;
  }
  g.drawImage(art, -art.width * z / 2, -art.height * z / 2 + bob, art.width * z, art.height * z);
  if (e.type === 'rTank') {
    g.save();
    g.rotate(e.aim + d.view.rotation);
    rect(g, 0, -3, 24, 6, '#aacaff'); rect(g, 18, -3, 6, 6, '#e4f9ff');
    g.restore();
  }
}

function overlays(g: Ctx, e: Enemy, m: RobotronEnemy | null, r: RobotronState, color: string): void {
  if (e.hit > 0) { g.globalAlpha = 0.5; rect(g, -e.r, -e.r, 2 * e.r, 2 * e.r, '#eaffff'); g.globalAlpha = 1; }
  if (m && m.stun > 0) {
    label(g, t('room.robotron.view.stop'), 0, -e.r - 10, '#a9ffff');
    g.strokeStyle = '#a9ffff';
    g.lineWidth = 1;
    g.strokeRect(-e.r - 3, -e.r - 3, (e.r + 3) * 2, (e.r + 3) * 2);
  }
  if (e.tell > 0) { rect(g, -2, -e.r - 10, 4, 6, '#fff5ad'); rect(g, -2, -e.r - 2, 4, 2, '#fff5ad'); }
  if (e.type === 'rHulk') label(g, t('room.robotron.view.push'), 0, e.r + 14, '#9af5ad');
  if ((e.type === 'rSphere' || e.type === 'rQuark') && m) {
    for (let i = 0; i < Math.min(8, r.look.factoryLimit); i++) {
      rect(g, -13 + i * 7, 24, 4, 3, i < m.made ? '#523859' : color);
    }
  }
}

// The room's contestant: a little rescuer with a pulse rifle (seat colours tell players apart in co-op), with the
// shared roll and timed-protection rings.
export function drawRobPlayer(g: Ctx, p: Player, d: DrawInfo): void {
  const color = d.coop ? d.kit.seatColor(p.pid) : SOLO;
  if (d.kit.roll(g, p, color)) return;
  const walk = p.moving ? (Math.sin(p.walk) > 0 ? 3 : -3) : 0;
  g.save();
  g.translate(Math.round(p.x), Math.round(p.y));
  if (p.invuln > 0 || p.shield > 0) {
    g.strokeStyle = p.shield > 0 ? '#6ffff0' : '#c4fff8';
    g.lineWidth = 1;
    g.strokeRect(-21, -25, 42, 48);
  }
  rect(g, -5, -18, 10, 8, '#fff9df'); rect(g, -6, -19, 12, 3, color); rect(g, 1, -15, 4, 2, '#10262e');
  rect(g, -8, -8, 16, 15, '#f8fbec'); rect(g, -5, -5, 10, 7, color); rect(g, -2, -5, 4, 7, '#114250');
  rect(g, -12, -6, 4, 13, '#fff9df'); rect(g, 8, -6, 4, 13, '#fff9df');
  rect(g, -11, 3, 3, 7, '#f1676c'); rect(g, 8, 3, 3, 7, '#f1676c');
  rect(g, -7, 7, 5, 11 + walk, '#97f4e8'); rect(g, 2, 7, 5, 11 - walk, '#97f4e8');
  rect(g, -9, 17 + walk, 7, 3, '#f7f8db'); rect(g, 2, 17 - walk, 7, 3, '#f7f8db');
  g.rotate(p.aim + d.view.rotation);
  rect(g, 6, -3, 17, 6, '#ffdf97'); rect(g, 20, -2, 5, 4, '#fafff5');
  if (p.fireT > 0.055) rect(g, 26, -2, 8, 4, '#e5fff9');
  g.restore();
  d.kit.protection(g, p, true);
  if (d.coop) label(g, `P${p.pid + 1}`, p.x, p.y + 31, color);
}
