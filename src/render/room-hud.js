import { C } from '../core/constants.js';
import { $, ctx } from '../core/dom.js';
import { clamp, dist, escapeHTML } from '../core/math.js';
import { settings } from '../core/storage.js';
import { hState } from '../rooms/halo/room.js';
import { activeRoom, enemyHome } from '../rooms/registry.js';
import { doors } from '../content/doors.js';
import { roomEditor } from '../editor/blueprints.js';
import { CIRCUIT_ROUTE } from '../game/480-view-route.js';
import { menuIcon } from '../game/520-menu.js';
import { touch } from '../input/keys.js';
import { leaveVehicle } from '../net/dispatch.js';
import { COOP_COLORS, coop } from '../net/state.js';
import { view, worldToScreen } from './camera.js';
import { fittedText, rect, textWidth } from './font.js';
import { hudHidden, hudText } from './hud.js';
import { arcadeLocal } from '../sim/arcade.js';
import { THEMED_ROOMS, roomDef } from '../sim/circuit.js';
import { portalList } from '../sim/doors.js';
import { hostileCount, incomingSeconds } from '../sim/encounters.js';
import { personalGifts } from '../sim/gifts.js';
import { startingPerksEnabled } from '../sim/perks.js';
import { timedProtection } from '../sim/player.js';
import { PRIZE_PHASES, world } from '../sim/state.js';
import { coopLiving } from '../sim/team.js';
import { ARCADE_RULES } from '../ui/rules-card.js';
/** @typedef {import('../ui/rules-card.js').RoomBriefing} RoomBriefing */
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
// No room-specific dashboard is mounted into the visible play surface.
/** @param {string} theme */
export function arcadeHideRoomHUD(theme) {
  const active = world.room === theme;
  document.body.classList.toggle(
    theme === 'gauntlet'
      ? 'gauntlet-room'
      : theme === 'halo'
        ? 'halo-room'
        : theme === 'robotron'
          ? 'robotron-room'
          : 'tilt-room',
    active,
  );
}
export function hHUD() {
  arcadeHideRoomHUD('halo');
}
export function rHUD() {
  arcadeHideRoomHUD('robotron');
}
export function tHUD() {
  arcadeHideRoomHUD('tilt');
}
export function gHUD() {
  arcadeHideRoomHUD('gauntlet');
}
export function arcadeAction(hold = false) {
  if (world.state.mode !== 'play' || world.p.deadT > 0 || world.p.lives <= 0) return false;
  if (world.p.vehicle) return leaveVehicle(false);
  const room = activeRoom();
  return room?.action ? room.action(hold) : false;
}
// A short objective uses the same existing circuit status line in every room.
// The shared action button (exit / room action) and the Halo gun label.
export function arcadeActionHUD() {
  const action = $('exitVehicle'),
    gunLabel = $('compactWeapon');
  const room = activeRoom();
  let label = 'EXIT',
    aria = 'Leave vehicle',
    usable = !!world.p.vehicle;
  if (!world.p.vehicle) {
    const button = room?.actionButton?.();
    if (button) {
      ({ label, aria } = button);
      usable = true;
    }
  }
  action.hidden = !usable;
  action.disabled = world.state.mode !== 'play' || world.p.deadT > 0 || world.p.lives <= 0;
  const count = room?.actionCount?.() ?? null;
  hudText(action, !world.p.vehicle && Number.isFinite(count) ? label + ' ' + count : label);
  action.setAttribute('aria-label', aria);
  if (!room?.weaponLabel?.(gunLabel)) {
    gunLabel.removeAttribute('role');
    gunLabel.removeAttribute('tabindex');
    gunLabel.removeAttribute('aria-label');
  }
  $('openMap').hidden = portalList().length === 0;
}
export function arcadeObjective() {
  const room = activeRoom();
  const urgent = room?.urgentObjective?.();
  if (urgent !== undefined) return urgent;
  if (world.state.phase === 'intermission' && world.sponsorGifts.length)
    return (
      (personalGifts().length ? 'PICK YOUR BONUS' : 'WAITING FOR TEAM') +
      ' / ' +
      Math.ceil(world.state.giftChoiceLeft ?? 10) +
      's'
    );
  const clearPorts = portalList();
  if (clearPorts.length) return 'CLEAR / ' + clearPorts[0].label;
  const own = room?.objective?.();
  if (own !== undefined) return own;
  if (world.state.phase === 'combat') {
    const e = world.state.encounter;
    return e && !e.closed ? 'INCOMING ' + incomingSeconds() + 's' : hostileCount() + ' LEFT';
  }
  if (PRIZE_PHASES.includes(world.state.phase)) return Math.ceil(world.state.bonusT) + 's';
  return '';
}
export const ARCADE_BOSS_TYPES = new Set(['hZealot', 'tEngine', 'gWarden']),
  ARCADE_MARKER_TYPES = new Set(['hZealot', 'hHunter', 'tEngine', 'gWarden']),
  ARCADE_PASSIVE_TYPES = new Set(['rHulk', 'rElectrode']);
export function arcadeBoss() {
  const room = activeRoom();
  if (room?.boss) return room.boss();
  if (world.boss && !world.boss.dead) return { q: world.boss, name: 'THE HOUSE' };
  const q = world.enemies.find((e) => !e.dead && ARCADE_BOSS_TYPES.has(e.type));
  return q
    ? { q, name: q.type === 'hZealot' ? 'SILENT JUDGMENT' : q.type === 'tEngine' ? 'TILT ENGINE' : 'THE HOLLOW KING' }
    : null;
}
export function arcadeBossHint() {
  if (!THEMED_ROOMS.has(world.circuit.current)) return '';
  const chief = arcadeBoss();
  if (!chief) return activeRoom()?.idleBossHint?.() ?? '';
  const q = chief.q;
  // WHY: only a room's own enemy has a home plugin, so the House boss never reaches bossHint.
  const own = enemyHome(q.type)?.bossHint?.(/** @type {Enemy} */ (q));
  if (own !== undefined) return own;
  if (q.type === 'tEngine')
    return q.spawn > 0 || q.tPause > 0 || !q.tOpen
      ? 'CATCH A BALL / WAIT FOR OPEN CORE'
      : 'CORE OPEN / LAUNCH A STEEL BALL';
  if (
    q.spawn > 0 ||
    q.gPause > 0 ||
    q.hPhaseT > 0 ||
    q.transitionT > 0 ||
    world.state.phase === 'bossIntro' ||
    activeRoom()?.bossPhasePause?.()
  )
    return 'PHASE CHANGE / WAIT TO ATTACK';
  if (q.type === 'hZealot') return q.hShield > 0 ? 'BREAK THE SHIELD WITH PLASMA' : 'SHIELD DOWN / FIRE NOW';
  if (q.type === 'gWarden') return 'SHOOT THE KING / DODGE THE SPELLS';
  return '';
}
export function syncBossHint() {
  const el = $('bossHint');
  if (!el) return;
  const hint = ['play', 'devStep'].includes(world.state.mode) ? arcadeBossHint() : '';
  hudText(el, hint);
  hudHidden(el, !hint);
  el.classList.toggle('protected', timedProtection(world.p) > 0);
}
export function drawCircuitHUD() {
  if (world.state.mode !== 'play') return;
  const x = view.safe.l + 12,
    y = view.safe.t + 65 + (timedProtection(world.p) > 0 ? 16 : 0),
    max = view.w - view.safe.l - view.safe.r - 78;
  const objective = arcadeObjective();
  const stage = roomEditor.test ? -1 : CIRCUIT_ROUTE.indexOf(world.circuit.current),
    title = (stage >= 0 ? stage + 1 + '/' + CIRCUIT_ROUTE.length + ' ' : '') + roomDef().short + ' / ' + objective;
  if (settings.showHud && objective)
    fittedText(title, x, y, max, Math.min(1, max / Math.max(1, textWidth(title, 1))), C.cyan, 'left');
  // Health is attached to the character, not an extra screen panel.
  const players = coop.running ? coopLiving() : world.p.deadT <= 0 && world.p.lives > 0 ? [world.p] : [];
  const room = activeRoom();
  for (const q of players) {
    const bar = room?.healthBar?.(q);
    if (!bar) continue;
    const v = worldToScreen(q.x, q.y),
      hp = bar.hp,
      maxHP = bar.max;
    if (v.x < 20 || v.x > view.w - 20 || v.y < 90 || v.y > view.h - 18) continue;
    const w = 28,
      x = v.x - w / 2,
      y = v.y + 23 * view.scale;
    rect(x - 1, y - 1, w + 2, 5, '#07121dc9');
    rect(x, y, w * clamp(hp / (maxHP || 1), 0, 1), 3, C.cyan);
    // WHY: shield and shieldMax come together (Ringfall) or not at all (undefined > 0 is false).
    if (/** @type {number} */ (bar.shield) > 0) {
      rect(x - 1, y + 5, w + 2, 4, '#07121dc9');
      rect(
        x,
        y + 6,
        w * clamp(/** @type {number} */ (bar.shield) / /** @type {number} */ (bar.shieldMax), 0, 1),
        2,
        '#a0dfff',
      );
    }
  }
}
export function drawExpansionHUD() {}
export function drawArenaHUD() {
  if (!['play', 'devStep'].includes(world.state.mode)) return;
  const cx = view.w / 2,
    top = view.safe.t + 89 + (timedProtection(world.p) > 0 ? 16 : 0),
    max = view.w - view.safe.l - view.safe.r - 24;
  const chief = arcadeBoss();
  if (chief && settings.showHud) {
    const width = Math.min(300, max),
      x = cx - width / 2,
      q = chief.q;
    rect(x, top, width, 4, '#26363c');
    rect(x, top, width * clamp(q.hp / q.maxHp, 0, 1), 4, C.pink);
    for (const f of [1 / 3, 2 / 3]) rect(x + width * f, top, 2, 4, '#07121d');
    fittedText(
      'PHASE ' + (q.xPhase || q.tPhase || q.gPhase || q.hPhase || q.phase || 1) + '/3',
      x + width,
      top - 12,
      90,
      0.7,
      C.pink,
      'right',
    );
  }
  if (world.state.banner && world.state.banner.time > 0) {
    const b = world.state.banner,
      y = arcadeBossHint() ? top + 52 : chief ? top + 17 : top,
      available = Math.min(440, max),
      size = Math.min(2, available / Math.max(1, textWidth(b.text, 1)));
    ctx.globalAlpha = clamp(b.time / 0.25, 0, 1);
    fittedText(b.text, cx, y, available, size, C.gold);
    if (b.sub) {
      // The subtitle wraps under the title at the small pixel size, up to three lines.
      const lines = [''];
      for (const word of String(b.sub).split(' ')) {
        const line = lines.at(-1) ? lines.at(-1) + ' ' + word : word;
        if (lines.at(-1) && textWidth(line, 1) > available) lines.push(word);
        else lines[lines.length - 1] = line;
      }
      lines.slice(0, 3).forEach((line, i) => fittedText(line, cx, y + 7 * size + 6 + i * 10, available, 1, C.white));
    }
    ctx.globalAlpha = 1;
  }
  if (world.state.phase === 'transition') {
    rect(0, 0, view.w, view.h, '#07101bed');
    fittedText('NEXT ON BMBP', cx, view.h / 2 - 22, max, 1, C.cyan);
    fittedText(
      world.state.transitionTo === 'finish' ? 'CASH OUT' : roomDef(world.state.transitionTo).short,
      cx,
      view.h / 2,
      max,
      3,
      C.gold,
    );
  }
}
// Reuse the existing off-screen markers. No map panel is required to find an exit.
export function adaptiveMarkers() {
  if (world.state.mode !== 'play') return;
  const targets = /** @type {Marker[]} */ ([]),
    ports = portalList();
  // WHY: every co-op player has a pid.
  for (const q of /** @type {(Player & { pid: number })[]} */ (coop.running ? coopLiving() : []))
    if (q.pid !== coop.myId)
      targets.push({ x: q.x, y: q.y, label: 'P' + (q.pid + 1), color: COOP_COLORS[q.pid], priority: 0 });
  for (const port of ports)
    targets.push({
      x: doors[port.side].x,
      y: doors[port.side].y,
      label: port.kind === 'secret' ? 'SECRET' : 'EXIT',
      color: port.kind === 'secret' ? C.pink : C.cyan,
      priority: 1,
    });
  if (world.state.phase === 'intermission')
    for (const g of personalGifts()) targets.push({ x: g.x, y: g.y, label: 'GIFT', priority: 1 });
  activeRoom()?.markers?.(targets);
  const remaining = world.enemies.filter((e) => !e.dead && !e.claimable && !ARCADE_PASSIVE_TYPES.has(e.type));
  for (const e of remaining)
    if (ARCADE_MARKER_TYPES.has(e.type) || remaining.length <= 3)
      targets.push({ x: e.x, y: e.y, label: '!', priority: 3, color: C.pink });
  targets.sort((a, b) => a.priority - b.priority || dist(a, world.p) - dist(b, world.p));
  const l = view.safe.l + 27,
    r = view.w - view.safe.r - 27,
    t = view.safe.t + 122,
    b = view.h - view.safe.b - 90,
    used = /** @type {Point[]} */ ([]);
  ctx.save();
  ctx.font = 'bold 8px "Courier New",monospace';
  ctx.textAlign = 'center';
  for (const q of targets) {
    const v = worldToScreen(q.x, q.y);
    if (
      v.x >= view.safe.l + 10 &&
      v.x <= view.w - view.safe.r - 10 &&
      v.y >= view.safe.t + 10 &&
      v.y <= view.h - view.safe.b - 10
    )
      continue;
    const x = clamp(v.x, l, r),
      y = clamp(v.y, t, b);
    if (used.some((a) => Math.hypot(a.x - x, a.y - y) < 37)) continue;
    used.push({ x, y });
    if (used.length > 6) break;
    const a = Math.atan2(v.y - y, v.x - x);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.strokeStyle = q.color || C.cyan;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-4, -4);
    ctx.lineTo(2, 0);
    ctx.lineTo(-4, 4);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = q.color || C.cyan;
    ctx.fillText(q.label, x, y + 14);
  }
  ctx.restore();
}
// Position gifts with world coordinates only. A resize cannot move a shared prize.
export function layoutSponsorGifts() {
  const room = activeRoom(),
    cy = room?.giftRow ?? 280;
  world.sponsorGifts.forEach((gift) => {
    gift.x = 329 + gift.index * 151;
    gift.y = cy;
    gift.lock = 0.75;
    room?.giftSpot?.(gift);
  });
}
