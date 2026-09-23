import { C } from '../core/constants.js';
import { $, ctx } from '../core/dom.js';
import { clamp, escapeHTML } from '../core/math.js';
import { STARTING_PERKS } from '../content/weapons.js';
import { keyRoute } from '../game/550-menu-input.js';
import { COOP_COLORS, coop } from '../net/state.js';
import { view } from './camera.js';
import { pxText, rect, textWidth } from './font.js';
import { spriteCache } from './sprites.js';
import { CONTESTANT_STAGE, arcadeLocal, arcadeStageSlot } from '../sim/arcade.js';
import { world } from '../sim/state.js';
import { arcadeDismissRules } from '../ui/rules-card.js';
export function arcadeStageLayout() {
  const portrait = view.h > view.w * 1.1,
    w = portrait ? 480 : 960,
    h = portrait ? Math.round(clamp((view.h / view.w) * 480, 620, 1120) / 2) * 2 : 560;
  return {
    w,
    h,
    portrait,
    boothW: portrait ? 84 : 136,
    booths: portrait ? [76, 184, 292, 400] : CONTESTANT_STAGE.booths,
    spawnY: portrait ? Math.round((h * 0.39) / 2) * 2 : 256,
    aisleY: portrait ? Math.round((h * 0.73) / 2) * 2 : 410,
  };
}
/**
 * @param {Player} q
 * @param {ReturnType<typeof arcadeStageLayout>} layout
 */
export function arcadeStageScreenPosition(q, layout) {
  const s = CONTESTANT_STAGE,
    slot = arcadeStageSlot(q),
    x0 = layout.booths[slot];
  return q.y < s.aisleY
    ? { x: x0, y: layout.spawnY + ((q.y - s.spawnY) / (s.aisleY - s.spawnY)) * (layout.aisleY - layout.spawnY) }
    : { x: x0 + ((q.x - s.booths[slot]) / (s.exitX - s.booths[slot])) * (layout.w + 32 - x0), y: layout.aisleY };
}
export function arcadeDrawEntrance() {
  // Draw at the same two-world-unit pixel scale as the game's 16x18 player sprite.
  // Nearest-neighbour compositing keeps the room crisp in portrait and landscape.
  const layout = arcadeStageLayout(),
    { w, h, booths, spawnY, aisleY, boothW, portrait } = layout,
    team = coop.running ? coop.players.filter((q) => q.connected) : [world.p];
  if (!arcadeLocal.stage) arcadeLocal.stage = document.createElement('canvas');
  const stage = arcadeLocal.stage;
  if (stage.width !== w / 2 || stage.height !== h / 2) {
    stage.width = w / 2;
    stage.height = h / 2;
  }
  const g = /** @type {CanvasRenderingContext2D} */ (stage.getContext('2d'));
  g.setTransform(0.5, 0, 0, 0.5, 0, 0);
  g.imageSmoothingEnabled = false;
  const r =
      /**
       * @param {number} x
       * @param {number} y
       * @param {number} width
       * @param {number} height
       * @param {string} color
       */
      (x, y, width, height, color) => rect(x, y, width, height, color, g),
    text =
      /**
       * @param {string} label
       * @param {number} x
       * @param {number} y
       * @param {number} size
       * @param {string} color
       */
      (label, x, y, size, color, align = 'center') => {
        const left =
          x - (align === 'center' ? textWidth(label, size) / 2 : align === 'right' ? textWidth(label, size) : 0);
        pxText(label, Math.round(left / 2) * 2, Math.round(y / 2) * 2, size, color, 'left', true, g);
      };
  const ink = '#07121b',
    blue = '#163bc8',
    bright = '#4168f0',
    pink = '#ed2998',
    gold = '#ffdb37',
    cream = '#fff0bd';
  r(0, 0, w, h, '#070f29');
  r(12, 12, w - 24, h - 24, ink);
  r(18, 18, w - 36, h - 36, blue);
  r(30, 124, w - 60, h - 158, '#162967');
  for (let y = 132; y < h - 36; y += 32)
    for (let x = 36; x < w - 36; x += 32) {
      r(x, y, 30, 30, (((x + y) / 32) | 0) % 2 ? '#192f77' : '#1c3480');
      r(x, y, 30, 2, '#294695');
    }
  // Raised perimeter, squared curtain folds, and a bulb-lit pixel marquee.
  for (const x of [18, w - 30]) {
    r(x, 24, 12, h - 50, pink);
    r(x + 4, 24, 4, h - 50, '#a91877');
  }
  r(30, h - 42, w - 60, 12, ink);
  r(30, h - 42, w - 60, 4, gold);
  r(30, 122, w - 60, 10, ink);
  r(30, 122, w - 60, 4, gold);
  const signW = portrait ? 392 : 550,
    signX = (w - signW) / 2;
  r(signX + 8, 28, signW, 96, ink);
  r(signX, 20, signW, 96, ink);
  r(signX + 4, 24, signW - 8, 88, gold);
  r(signX + 10, 30, signW - 20, 76, pink);
  r(signX + 16, 36, signW - 32, 64, blue);
  for (let x = signX + 14; x < signX + signW - 12; x += 24) {
    const lit = (Math.floor(world.state.phaseT * 6) + Math.round(x / 24)) % 4 !== 0;
    r(x, 24, 6, 6, lit ? cream : '#b98c27');
    r(x, 106, 6, 6, lit ? cream : '#b98c27');
  }
  text('BIG MONEY', w / 2, 36, 4, gold);
  text('BIG PRIZES TV', w / 2, 68, 4, gold);
  text('CONTESTANT STAGE', w / 2, portrait ? 162 : 140, 2, cream);
  // Four open-front booths; empty seats remain visible in solo and smaller parties.
  booths.forEach((x, i) => {
    const occupied = team.some((q) => arcadeStageSlot(q) === i),
      accent = occupied ? (coop.running ? COOP_COLORS[i] : C.cyan) : '#7088c9',
      left = x - boothW / 2,
      top = spawnY - 62;
    r(left + 6, top + 10, boothW, 108, '#080f30');
    r(left, top, boothW, 102, ink);
    r(left + 6, top + 6, boothW - 12, 94, bright);
    r(left + 12, top + 24, boothW - 24, 78, '#263f91');
    r(left, top, boothW, 10, pink);
    r(left + 6, top, boothW - 12, 4, gold);
    r(left, top + 10, 8, 96, blue);
    r(left + boothW - 8, top + 10, 8, 96, blue);
    r(left + 8, top + 20, boothW - 16, 12, ink);
    r(left + 12, top + 22, boothW - 24, 4, '#778eec');
    r(x - 24, top - 32, 48, 26, ink);
    r(x - 22, top - 30, 44, 22, occupied ? pink : '#253c81');
    text('P' + (i + 1), x, top - 26, 2, occupied ? gold : '#9caedc');
    // Side consoles leave a clear opening straight down to the common aisle.
    r(left + 8, top + 46, 12, 24, ink);
    r(left + 10, top + 48, 8, 6, accent);
    r(left + 10, top + 60, 4, 4, gold);
    r(left + boothW - 20, top + 46, 12, 24, ink);
    r(left + boothW - 18, top + 48, 8, 6, pink);
    r(left + boothW - 18, top + 60, 4, 4, cream);
    r(x - 18, top + 94, 36, 16, '#263f91');
    r(left + 14, top + 102, (boothW - 64) / 2, 4, occupied ? gold : '#4760a0');
    r(x + 18, top + 102, (boothW - 64) / 2, 4, occupied ? gold : '#4760a0');
    if (!occupied) text('OPEN', x, spawnY, 2, '#9babd7');
    for (let y = spawnY + 68; y < aisleY - 28; y += 32) {
      r(x - 2, y, 4, 10, '#9a8144');
      r(x - 8, y + 8, 16, 4, gold);
      r(x - 4, y + 12, 8, 4, gold);
    }
  });
  // Shared pink aisle turns toward a real opening in the right-hand room wall.
  r(44, aisleY - 24, w - 62, 50, ink);
  r(44, aisleY - 20, w - 62, 42, '#7d246a');
  r(44, aisleY - 20, w - 62, 4, pink);
  r(44, aisleY + 18, w - 62, 4, gold);
  for (let x = 64; x < w - 90; x += 80) {
    r(x, aisleY - 2, 18, 4, gold);
    r(x + 14, aisleY - 8, 4, 16, gold);
    r(x + 18, aisleY - 4, 4, 8, gold);
  }
  const doorX = w - 42;
  r(doorX - 12, aisleY - 54, 54, 108, ink);
  r(doorX - 4, aisleY - 44, 46, 88, '#020814');
  r(doorX - 4, aisleY + 16, 46, 8, '#332341');
  r(doorX - 4, aisleY - 48, 46, 4, gold);
  r(doorX - 4, aisleY + 46, 46, 4, gold);
  r(doorX - 8, aisleY - 44, 4, 88, pink);
  for (let y = aisleY - 40; y < aisleY + 40; y += 16) r(doorX + 4, y, 6, 8, '#a17c36');
  r(w - 150, aisleY - 88, 126, 24, ink);
  text('ARENA >', w - 88, aisleY - 83, 2, gold);
  // These are the exact ordinary-game sprites, not the Paint room's ink characters.
  for (const q of team) {
    if (q.x >= CONTESTANT_STAGE.exitX) continue;
    const pos = arcadeStageScreenPosition(q, layout),
      x = Math.round(pos.x / 2) * 2,
      y = Math.round(pos.y / 2) * 2,
      frame = q.moving ? Math.floor(q.walk) % 2 : 0,
      color = coop.running ? COOP_COLORS[/** @type {number} */ (q.pid)] : C.cyan;
    r(x - 14, y + 10, 28, 6, '#090f3588');
    g.drawImage(spriteCache.player[frame], x - 16, y - 22, 32, 36);
    r(x - 2, y - 32, 4, 4, color);
    text('P' + (arcadeStageSlot(q) + 1), x, y - 50, 2, color);
  }
  // The front edge occludes the feet at the door threshold, as in the arena.
  r(doorX - 12, aisleY + 48, 54, 8, ink);
  r(doorX - 12, aisleY + 48, 54, 4, pink);
  text(
    world.state.phaseT < CONTESTANT_STAGE.hold ? 'CONTESTANTS, GET READY!' : 'LET THE SHOW BEGIN!',
    w / 2,
    h - 96,
    portrait ? 2 : 4,
    gold,
  );
  text('NEXT: THE MONEY PIT', w / 2, h - 62, 2, cream);
  const scale = Math.min(view.w / w, view.h / h);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  rect(0, 0, view.w, view.h, '#070f29');
  ctx.drawImage(
    stage,
    Math.round((view.w - w * scale) / 2),
    Math.round((view.h - h * scale) / 2),
    w * scale,
    h * scale,
  );
  ctx.restore();
}
export function arcadeSetupPresentation() {
  $('coopPerk').innerHTML = Object.entries(STARTING_PERKS)
    .map(([id, perk]) => '<option value="' + id + '">' + id + ' · ' + escapeHTML(perk.name) + '</option>')
    .join('');
  const wrap = $('screenWrap');
  arcadeLocal.card = document.createElement('div');
  arcadeLocal.card.className = 'arcade-rule-screen';
  arcadeLocal.card.id = 'arcadeRules';
  arcadeLocal.card.hidden = true;
  arcadeLocal.card.setAttribute('role', 'region');
  arcadeLocal.card.setAttribute('aria-label', 'Room instructions. Combat paused.');
  arcadeLocal.card.innerHTML =
    '<div class="arcade-rule-card"><div class="arcade-rule-icon" id="arcadeRuleIcon"></div><p id="arcadeRuleRoom"></p><h2 id="arcadeRuleTitle"></h2><div class="arcade-rule-steps" id="arcadeRuleSteps"></div><div id="arcadePerkRule" class="arcade-rule-foot"></div><button id="arcadeRuleGo" type="button">LET\'S GO!</button><div class="arcade-rule-foot">COMBAT PAUSED · ENTER / A TO START · AUTO STARTS</div><div class="arcade-rule-progress"><i id="arcadeRuleBar"></i></div></div>';
  wrap.append(arcadeLocal.card);
  $('arcadeRuleGo').addEventListener('click', arcadeDismissRules);
  arcadeLocal.prompt = document.createElement('div');
  arcadeLocal.prompt.className = 'arcade-prompt';
  arcadeLocal.prompt.id = 'arcadePrompt';
  arcadeLocal.prompt.hidden = true;
  wrap.append(arcadeLocal.prompt);
  keyRoute((/** @type {KeyboardEvent} */ e) => {
    if (world.state.mode === 'play' && world.state.roomBriefing && e.code === 'Tab') {
      e.preventDefault();
      e.stopImmediatePropagation();
      $('arcadeRuleGo').focus();
      return;
    }
    if (world.state.mode === 'play' && world.state.roomBriefing && ['Enter', 'Space', 'KeyT'].includes(e.code)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) arcadeDismissRules();
    }
  });
}
