import { C } from '../core/constants.js';
import { $, canvas, ctx } from '../core/dom.js';
import { hState } from '../rooms/halo/room.js';
import { activeRoom } from '../rooms/registry.js';
import { STARTING_PERKS } from '../content/weapons.js';
import { COOP_COLORS, clamp, coop } from './010-core.js';
import { pres, setPhase, world } from './018-state.js';
import { pxText, rect, spriteCache, textWidth, touch } from './030-font-sprites-prizes.js';
import { THEMED_ROOMS, startingPerksEnabled } from './040-weapons-perks.js';
import { clearInputs, view } from './080-camera-combat-a.js';
import { startWave } from './085-camera-combat-b.js';
import { SECRETS, roomDef } from './165-rooms-blueprints-b.js';
import { escapeHTML } from './180-circuit-travel.js';
import { hudText } from './230-render-hud.js';
import { coopAction } from './265-coop-net-b.js';
import { placeAtEntry } from './290-coop-sim.js';
import { menuIcon } from './520-menu.js';
import { keyRoute } from './550-menu-input.js';
// Secret challenges are deterministic and judged once, when the parent room clears.
// Room totals belong to the team; deaths, wipes and continues always fail the attempt.
// Arcade presentation uses simulation time: opening cards freeze combat and all
// personal cooldowns. The host owns their timing and the contestant entrance.
/** A themed room's rules card: its action and three steps (touchSteps replaces steps on touch controls). */
/** @typedef {{ action: string, steps: string[], touchSteps?: string[] }} ArcadeRule */
/** The rules card being shown (world.state.roomBriefing, set by arcadeShowRules). */
/** @typedef {{ id: string, t: number, duration: number, action: string, steps: string[] }} RoomBriefing */
/** @type {Record<string, ArcadeRule>} */
export const ARCADE_RULES = {
  powder: {
    action: 'PLANT A BOMB',
    steps: ['T: plant. Shoot the fuse.', 'Chain blasts open 3 magazines.', 'Bomb the Foreman. Leave an escape route.'],
  },
  haunted: {
    action: 'TETHER A SPIRIT',
    steps: ['Shoot until a spirit glows.', 'T: tether. Aim to swing it.', 'Drag it onto a trap. Capture 9.'],
  },
  paint: {
    action: 'MAKE YOUR MARK',
    steps: [
      'Ink weapons paint teal escape routes.',
      'Hold each painted press for 4 seconds.',
      'T: Squid Roll. Ink beneath the boss.',
    ],
  },
  drift: {
    action: 'THRUST. COAST. BRAKE.',
    steps: [
      'Shoot wreckage to release salvage.',
      'Carry 3. Deliver 12 to the centre.',
      'T: brake and pull salvage closer.',
    ],
  },
  train: {
    action: 'JUMP THE CARRIAGES',
    steps: ['Aim at the next train roof.', 'T: vault onto that carriage.', 'Recover 3 mail bags. Stay on the roofs.'],
  },
  gauntlet: {
    action: 'BREAK THE DUNGEON',
    steps: ['Destroy 4 monster generators.', 'Take 2 keys to the gold gate.', 'T: potion. Save food for healing.'],
  },
  tilt: {
    action: 'CATCH. AIM. LAUNCH.',
    steps: ['T: catch a nearby steel ball.', 'Aim. T: launch the ball.', 'Balls break targets and the open core.'],
  },
  robotron: {
    action: 'SAVE THE HUMANS',
    steps: [
      'Touch humans before robots reach them.',
      'Rescues charge your T: EMP.',
      'Clear 5 waves. Hulks cannot be killed.',
    ],
  },
  halo: {
    action: 'CAPTURE THE RELAYS',
    steps: [
      'Stand at 3 relays to capture them.',
      'T / LB: grenade. X / Y: swap. R / X: reload.',
      'Break shields, then fire. Use cover.',
    ],
    // Shown instead of steps when the player uses touch controls.
    touchSteps: [
      'Stand at 3 relays to capture them.',
      'ROOM ACTION: grenade. Tap your gun to swap.',
      'Break shields, then fire. Use cover.',
    ],
  },
  geometry: {
    action: 'READ THE SHAPES',
    steps: [
      'Shoot snake heads. Flank red shields.',
      'Black holes pull enemies into chains.',
      'Survive 75 seconds, then clear the grid.',
    ],
  },
};
/** @type {{ card: HTMLDivElement | null, lastCard: string, prompt: HTMLDivElement | null, stage: HTMLCanvasElement | null }} */
export const arcadeLocal = { card: null, lastCard: '', prompt: null, stage: null };
export const CONTESTANT_STAGE = Object.freeze({
  booths: Object.freeze([156, 372, 588, 804]),
  spawnY: 256,
  aisleY: 410,
  exitX: 1016,
  hold: 0.9,
  speed: 300,
  stagger: 0.09,
  duration: 4.6,
});
export function arcadeInputBlocked() {
  return !!world.state.roomBriefing || world.state.entrance?.active === true || (world.state.arcadeInputLock || 0) > 0;
}
export function arcadeBeginEntrance() {
  world.state.entrance = { active: true, t: 0 };
  setPhase('intro');
  world.state.phaseT = 0;
  world.state.banner = null;
  world.state.caption = 'CONTESTANT STAGE / Four booths. Down the aisle, then through the right door to the Money Pit.';
  world.state.captionT = 8;
  $('a11yStatus').textContent =
    'Contestant stage. Four numbered booths. The contestants will run down from their booths and through the door on the right to begin.';
  clearInputs();
  arcadePositionContestants(0);
}
/** @param {Player} q */
export function arcadeStageSlot(q) {
  return Number.isInteger(q.pid) ? clamp(/** @type {number} */ (q.pid), 0, 3) : 0;
}
/** @param {number} t */
export function arcadePositionContestants(t) {
  const team = coop.running ? coop.players.filter((q) => q.connected) : [world.p];
  const s = CONTESTANT_STAGE,
    down = s.aisleY - s.spawnY;
  for (const q of team) {
    const slot = arcadeStageSlot(q),
      elapsed = Math.max(0, t - s.hold - slot * s.stagger),
      distance = elapsed * s.speed;
    q.x = Math.min(s.exitX, s.booths[slot] + Math.max(0, distance - down));
    q.y = s.spawnY + Math.min(down, distance);
    q.aim = distance < down ? Math.PI / 2 : 0;
    q.moving = distance > 0 && q.x < s.exitX;
    q.walk = elapsed * 13;
    q.rollT = 0;
  }
}
/** @param {number} dt */
export function arcadeEntranceStep(dt) {
  const a = world.state.entrance;
  a.t += dt;
  world.state.phaseT = a.t;
  arcadePositionContestants(a.t);
  if (a.t >= CONTESTANT_STAGE.duration) {
    a.active = false;
    clearInputs();
    placeAtEntry(3);
    world.state.banner = null;
    startWave(0);
    pres.touchHintUntil = pres.clock + 6;
    world.state.arcadeInputLock = 0.15;
  }
}
/** @param {string} id */
export function arcadeShowRules(id) {
  // Ordinary circuit rooms and their secrets start without an instruction pause.
  if (!THEMED_ROOMS.has(id) && !THEMED_ROOMS.has(SECRETS[id]?.parent)) return;
  const cfg = roomDef(id);
  let rule = ARCADE_RULES[id];
  if (!rule && cfg.kind === 'secretBonus')
    rule = {
      action: 'BONUS ROOM!',
      steps: ['Collect as many prizes as you can.', 'Watch the bonus timer.', 'When it ends, use the return door.'],
    };
  if (!rule && cfg.kind === 'lounge')
    rule = {
      action: 'TAKE YOUR PRIZES',
      steps: [
        'This room is safe. Take the prizes.',
        'There is no timer. Collect the supplies.',
        'Leave through the marked return door.',
      ],
    };
  if (!rule) return;
  world.state.roomBriefing = { id, t: 0, duration: 4.5, action: rule.action, steps: rule.steps };
  world.state.banner = null;
  clearInputs();
  $('a11yStatus').textContent =
    cfg.name + '. ' + rule.action + '. ' + rule.steps.join(' ') + ". Combat is paused. Enter or Let's go to start.";
}
export function arcadeDismissRules() {
  if (!world.state.roomBriefing) return false;
  if (coop.running && coop.role === 'client') return coopAction('briefing-skip');
  world.state.roomBriefing = null;
  world.state.arcadeInputLock = 0.18;
  activeRoom()?.dismissRules?.();
  clearInputs();
  canvas.focus({ preventScroll: true });
  arcadeHUD();
  return true;
}
export function arcadeContextPrompt() {
  if (
    world.state.mode !== 'play' ||
    world.state.roomBriefing ||
    world.state.entrance?.active ||
    world.p.deadT > 0 ||
    world.p.lives <= 0
  )
    return '';
  const key = touch.used ? 'ROOM ACTION' : 'T / Y';
  // WHY (cast): a missing noticeT compares as false below, which is what the prompt wants.
  const room = activeRoom(),
    notices = /** @type {{ notice?: string, noticeT: number }} */ (room?.notices?.());
  if (world.state.phase === 'combat' && notices?.noticeT > 0 && notices.notice)
    return notices.notice.replaceAll('T:', key + ':');
  if (world.state.phase === 'combat') {
    const own = room?.contextPrompt?.(key);
    if (own !== undefined) return own;
  }
  if (world.state.phase === 'combat')
    return (
      {
        tilt: key + ': CATCH BALL → AIM → ' + key + ': LAUNCH',
        gauntlet: key + ': POTION · 4 GENERATORS → 2 KEYS → KING',
        robotron: key + ': EMP · TOUCH HUMANS TO RESCUE',
        // WHY (cast): the other stages, and no mission, find no entry and fall through to the relay prompt.
        halo:
          key +
          ': GRENADE · ' +
          ({ hunters: 'FLANK THE HUNTERS', zealot: 'PLASMA BREAKS HIS SHIELD', extract: 'HOLD THE LANDING PAD' }[
            /** @type {'hunters' | 'zealot' | 'extract'} */ (hState()?.stage)
          ] || 'CAPTURE THE 3 RELAYS'),
        geometry: 'HIT SNAKE HEADS · FLANK RED SHIELDS',
      }[world.circuit.current] || ''
    );
  return '';
}
export function arcadeHUD() {
  if (!arcadeLocal.card) return;
  const b = /** @type {RoomBriefing | null} */ (world.state.roomBriefing),
    visible = !!b && world.state.mode === 'play';
  arcadeLocal.card.hidden = !visible;
  if (visible) {
    const signature = JSON.stringify([b.id, b.action, b.steps, touch.used]);
    if (arcadeLocal.lastCard !== signature) {
      arcadeLocal.lastCard = signature;
      $('arcadeRuleRoom').textContent = roomDef(b.id).name;
      $('arcadeRuleTitle').textContent = b.action;
      $('arcadeRuleSteps').innerHTML = ((touch.used && ARCADE_RULES[b.id]?.touchSteps) || b.steps)
        .map(
          (s, i) =>
            '<div class="arcade-rule-step"><b>' +
            String(i + 1).padStart(2, '0') +
            '</b><span>' +
            escapeHTML(s.replaceAll('T:', touch.used ? 'ROOM ACTION:' : 'T / Y:')) +
            '</span></div>',
        )
        .join('');
      $('arcadeRuleIcon').innerHTML = menuIcon(b.id);
      $('arcadePerkRule').textContent = startingPerksEnabled(b.id) ? '' : 'STARTING PERKS OFF · EARNED STATS STAY';
    }
    $('arcadeRuleBar').style.transform = 'scaleX(' + clamp(1 - b.t / b.duration, 0, 1) + ')';
  }
  // WHY (casts): arcadeSetupPresentation makes the prompt together with the card checked above.
  const prompt = arcadeContextPrompt();
  /** @type {HTMLDivElement} */ (arcadeLocal.prompt).hidden = !prompt;
  hudText(/** @type {HTMLDivElement} */ (arcadeLocal.prompt), prompt);
  document.body.classList.toggle('arcade-entrance', !!world.state.entrance?.active && world.state.mode !== 'title');
}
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
