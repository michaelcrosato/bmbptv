import { C } from '../core/constants.js';
import { $, canvas, ctx } from '../core/dom.js';
import { X_NAMES } from '../rooms/experiment/data.js';
import { isX, isXEnemy, xBoss } from '../rooms/experiment/x-rooms-1.js';
import { xAction, xBossHint, xControls } from '../rooms/experiment/x-rooms-2.js';
import { xActionLabel, xObjective } from '../rooms/experiment/x-rooms-3.js';
import { gPotion, gSafe, gSetHero, gState, isGauntlet } from '../rooms/gauntlet/gauntlet-1.js';
import { H_GUNS } from '../rooms/halo/data.js';
import { hGunLevel, hInfiniteAmmo, hSafe, hState, isHalo } from '../rooms/halo/halo-1.js';
import { hGun } from '../rooms/halo/halo-2.js';
import { hAction } from '../rooms/halo/halo-3.js';
import { isRobotron, rEMP, rState } from '../rooms/robotron/robotron-1.js';
import { T_TARGETS } from '../rooms/tilt/data.js';
import { isTilt, tMagnet, tState } from '../rooms/tilt/tilt-1.js';
import { doors } from '../content/doors.js';
import { COOP_COLORS, clamp, coop, dist, settings } from './010-core.js';
import { PRIZE_PHASES, world } from './018-state.js';
import { rect, textWidth } from './030-font-sprites-prizes.js';
import { THEMED_ROOMS, currentPerk } from './040-weapons-perks.js';
import { personalGifts } from './070-vehicles-sponsors-host.js';
import { enterImmersive, view, worldToScreen } from './080-camera-combat-a.js';
import { usePerkAction } from './085-camera-combat-b.js';
import { timedProtection } from './090-pickups-damage.js';
import { hostileCount, incomingSeconds } from './100-circuit.js';
import { roomDef, roomEditor } from './165-rooms-blueprints-b.js';
import { portalList } from './170-rooms-blueprints-2.js';
import { GIFT_CHOICE_SECONDS, chooseSponsorGift } from './190-combat-systems.js';
import { fittedText } from './220-draw.js';
import { hudHidden, hudText, updateHUD } from './230-render-hud.js';
import { coopClaimLife, coopLiving } from './240-coop-base.js';
import { leaveVehicle } from './290-coop-sim.js';
import { dv } from './415-dev-tools-b.js';
import { updateDev } from './450-dev-wrap.js';
import { CIRCUIT_ROUTE } from './480-view-route.js';
// SHARED ARCADE PRESENTATION / v11
// Simulation state belongs to the host. The camera and pointer gestures are local.

export function updateArcade(dt) {
  const playing = world.state.mode === 'play',
    before = world.state.phase;
  updateDev(dt);
  if (!playing || world.state.mode !== 'play' || (coop.running && coop.role === 'client')) return;
  if (
    before === 'intermission' &&
    world.state.phase === 'intermission' &&
    !world.state.giftChosen &&
    world.sponsorGifts.length
  ) {
    world.state.giftChoiceLeft = Math.max(0, (world.state.giftChoiceLeft ?? GIFT_CHOICE_SECONDS) - dt);
    if (world.state.giftChoiceLeft <= 1e-7) {
      // Resolve each unclaimed seat, including dead or disconnected contestants.
      for (const collector of coop.running ? coop.players : [world.p]) {
        const gift = personalGifts(collector)[0];
        if (gift) {
          gift.lock = 0;
          if (coop.running) chooseSponsorGift(gift, collector);
          else chooseSponsorGift(gift);
        }
      }
    }
  }
  if (isGauntlet())
    for (const q of coop.running ? coop.players : [world.p])
      if (!q.gChosen) {
        q.gChoiceLeft = Math.max(0, (q.gChoiceLeft ?? 10) - dt);
        if (q.gChoiceLeft <= 1e-7) gSetHero(q, q.gHero || 'warrior', false);
      }
}
// No room-specific dashboard is mounted into the visible play surface.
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
  if (isX()) return xAction();
  if (isHalo()) return hAction(hold ? 'melee' : 'grenade');
  if (isRobotron()) return rEMP();
  if (isTilt()) return tMagnet();
  if (isGauntlet()) return gPotion();
  return false;
}

// A short objective uses the same existing circuit status line in every room.
// The shared action button (exit / room action) and the Halo gun label.
export function arcadeActionHUD() {
  const action = $('exitVehicle'),
    gunLabel = $('compactWeapon');
  let label = 'EXIT',
    usable = !!world.p.vehicle;
  if (!world.p.vehicle) {
    if (isX()) {
      label = xActionLabel();
      usable = true;
    } else if (isHalo()) {
      label = world.p.hGrenadeKind ? 'PLASMA' : 'FRAG';
      usable = true;
    } else if (isRobotron()) {
      label = 'EMP';
      usable = true;
    } else if (isTilt()) {
      const t = tState();
      label = t?.balls.some((b) => b.held === (world.p.pid ?? 0))
        ? 'LAUNCH'
        : t?.lockT > 0
          ? 'COOL ' + Math.ceil(t.lockT) + 's'
          : 'MAGNET';
      usable = true;
    } else if (isGauntlet()) {
      label = 'POTION';
      usable = true;
    }
  }
  action.hidden = !usable;
  action.disabled = world.state.mode !== 'play' || world.p.deadT > 0 || world.p.lives <= 0;
  const count = isHalo()
    ? world.p.hGrenades?.[world.p.hGrenadeKind ?? 0]
    : isRobotron()
      ? rState()?.emp
      : isGauntlet()
        ? world.p.gPotions
        : null;
  hudText(action, !world.p.vehicle && Number.isFinite(count) ? label + ' ' + count : label);
  action.setAttribute(
    'aria-label',
    world.p.vehicle
      ? 'Leave vehicle'
      : isX()
        ? xControls()
        : isHalo()
          ? 'Tap to throw a grenade. Hold to strike.'
          : label === 'EMP'
            ? 'Use rescue EMP'
            : label.startsWith('COOL ')
              ? 'Magnet cooling. ' + Math.ceil(tState()?.lockT || 0) + ' seconds.'
              : label === 'MAGNET'
                ? 'Catch a nearby steel ball'
                : label === 'LAUNCH'
                  ? 'Launch the held steel ball'
                  : label === 'POTION'
                    ? 'Use a magic potion'
                    : 'Leave vehicle',
  );
  if (isHalo() && world.p.hGuns) {
    const gun = hGun(world.p),
      w = H_GUNS[gun.id];
    const gunStatus = (g) =>
        g.reload > 0
          ? 'RELOAD'
          : g.lock > 0
            ? 'COOLING'
            : g.charge > 0
              ? 'CHARGING'
              : hInfiniteAmmo(world.p)
                ? '∞'
                : String(g.ammo),
      status = gunStatus(gun);
    const short = {
      assault: 'ASSAULT',
      battle: 'BURST',
      magnum: 'MAGNUM',
      plasmaPistol: 'PLASMA P',
      plasmaRifle: 'PLASMA R',
      needler: 'NEEDLER',
      shotgun: 'SHOTGUN',
      sniper: 'SNIPER',
      rocket: 'ROCKETS',
      sword: 'SWORD',
    };
    hudText(
      gunLabel,
      currentPerk(world.p) === 'E'
        ? world.p.hGuns.map((g) => short[g.id] + ' ' + gunStatus(g)).join(' + ')
        : w.short + (currentPerk(world.p) === 'F' ? ' LV ' + hGunLevel(gun, world.p) : '') + ' / ' + status,
    );
    gunLabel.style.color = w.color;
    gunLabel.setAttribute('role', 'button');
    gunLabel.tabIndex = 0;
    gunLabel.setAttribute(
      'aria-label',
      (currentPerk(world.p) === 'E'
        ? world.p.hGuns.map((g) => H_GUNS[g.id].name + '. ' + gunStatus(g)).join('. ') + '. All guns fire together'
        : w.name + (currentPerk(world.p) === 'F' ? ' level ' + hGunLevel(gun, world.p) : '') + '. ' + status) +
        '. Tap to swap. Hold to change grenade type.',
    );
    $('compactLives').setAttribute(
      'aria-label',
      world.p.lives + ' lives. ' + Math.ceil(world.p.hHP) + ' health. ' + Math.ceil(world.p.hShield) + ' shield.',
    );
  } else {
    gunLabel.removeAttribute('role');
    gunLabel.removeAttribute('tabindex');
    gunLabel.removeAttribute('aria-label');
  }
  $('openMap').hidden = portalList().length === 0;
}
export function arcadeObjective() {
  if (isTilt()) {
    const t = tState(),
      a = t?.assault;
    if (t?.stage === 'banks' && a) {
      const targets = 'TARGETS ' + t.targets.filter(Boolean).length + '/9';
      return a.done
        ? targets
        : 'ASSAULT ' +
            a.wave +
            '/3 / ' +
            (a.left + world.enemies.filter((e) => !e.dead && e.type !== 'tEngine').length) +
            ' LEFT / ' +
            targets;
    }
  }
  if (world.state.phase === 'intermission' && world.sponsorGifts.length)
    return (
      (personalGifts().length ? 'PICK YOUR BONUS' : 'WAITING FOR TEAM') +
      ' / ' +
      Math.ceil(world.state.giftChoiceLeft ?? 10) +
      's'
    );
  const clearPorts = portalList();
  if (clearPorts.length) return 'CLEAR / ' + clearPorts[0].label;
  if (isX()) return xObjective();
  if (isHalo()) {
    const h = hState();
    if (!h) return '';
    if (h.stage === 'relays') return 'RELAYS ' + h.relays.filter((q) => q.captured).length + '/3';
    if (h.stage === 'hunters') return 'HUNTERS ' + world.enemies.filter((e) => !e.dead && e.type === 'hHunter').length;
    if (h.stage === 'zealot') return 'SILENT JUDGMENT';
    if (h.stage === 'extract') return 'HOLD / ' + Math.ceil(Math.max(0, dv('halo.evacSeconds') - h.extraction)) + 's';
  }
  if (isRobotron()) {
    const r = rState();
    return r
      ? 'WAVE ' +
          r.wave +
          '/5 / SAVED ' +
          r.rescued +
          (r.stage === 'rescue' ? ' / RESCUE ' + Math.ceil(r.breakT || 0) + 's' : '')
      : '';
  }
  if (isTilt()) {
    const t = tState();
    return !t
      ? ''
      : t.stage === 'banks'
        ? 'TARGETS ' + t.targets.filter(Boolean).length + '/9'
        : t.stage === 'multiball'
          ? 'MULTIBALL ' + Math.ceil(t.multiT) + 's'
          : t.stage === 'boss'
            ? 'TILT ENGINE'
            : '';
  }
  if (isGauntlet()) {
    const g = gState();
    return !g ? '' : g.stage === 'boss' ? 'THE HOLLOW KING' : 'SEALS ' + g.destroyed + '/4 / KEYS ' + g.keys;
  }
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
  if (isX()) {
    const q = xBoss();
    return q ? { q, name: X_NAMES[q.type] } : null;
  }
  if (world.boss && !world.boss.dead) return { q: world.boss, name: 'THE HOUSE' };
  const q = world.enemies.find((e) => !e.dead && ARCADE_BOSS_TYPES.has(e.type));
  return q
    ? { q, name: q.type === 'hZealot' ? 'SILENT JUDGMENT' : q.type === 'tEngine' ? 'TILT ENGINE' : 'THE HOLLOW KING' }
    : null;
}
export function arcadeBossHint() {
  if (!THEMED_ROOMS.has(world.circuit.current)) return '';
  const chief = arcadeBoss();
  if (!chief) return isHalo() && hState()?.stage === 'hunters' ? 'FLANK HUNTERS / SHOOT THEIR BACKS' : '';
  const q = chief.q;
  if (isXEnemy(q)) return xBossHint(q);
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
    (isHalo() && hState()?.ready > 0)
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
  for (const q of players) {
    if (!isHalo() && !isGauntlet()) continue;
    const v = worldToScreen(q.x, q.y),
      hp = isHalo() ? q.hHP : q.gHP,
      maxHP = isHalo() ? dv('halo.health') : q.gHPMax;
    if (v.x < 20 || v.x > view.w - 20 || v.y < 90 || v.y > view.h - 18) continue;
    const w = 28,
      x = v.x - w / 2,
      y = v.y + 23 * view.scale;
    rect(x - 1, y - 1, w + 2, 5, '#07121dc9');
    rect(x, y, w * clamp(hp / (maxHP || 1), 0, 1), 3, C.cyan);
    if (isHalo() && q.hShield > 0) {
      rect(x - 1, y + 5, w + 2, 4, '#07121dc9');
      rect(x, y + 6, w * clamp(q.hShield / dv('halo.shield'), 0, 1), 2, '#a0dfff');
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
  const targets = [],
    ports = portalList();
  for (const q of coop.running ? coopLiving() : [])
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
  if (isHalo()) {
    const h = hState();
    for (const r of h?.relays || []) if (!r.captured) targets.push({ x: r.x, y: r.y, label: r.name, priority: 2 });
    if (h?.stage === 'extract') targets.push({ x: 480, y: 300, label: 'EVAC', priority: 1 });
  }
  if (isRobotron())
    for (const q of rState()?.humans || [])
      if (q.status === 'alive') targets.push({ x: q.x, y: q.y, label: 'HUMAN', priority: 2 });
  if (isTilt()) {
    for (const b of tState()?.balls || []) if (b.held < 0) targets.push({ x: b.x, y: b.y, label: 'BALL', priority: 1 });
    if (tState()?.stage === 'banks')
      for (let i = 0; i < T_TARGETS.length; i++)
        if (!tState().targets[i]) targets.push({ x: T_TARGETS[i].x, y: T_TARGETS[i].y, label: 'TARGET', priority: 2 });
  }
  if (isGauntlet())
    for (const e of world.enemies)
      if (!e.dead && e.type === 'gGenerator') targets.push({ x: e.x, y: e.y, label: 'SEAL', priority: 2 });
  const remaining = world.enemies.filter((e) => !e.dead && !e.claimable && !ARCADE_PASSIVE_TYPES.has(e.type));
  for (const e of remaining)
    if (ARCADE_MARKER_TYPES.has(e.type) || remaining.length <= 3)
      targets.push({ x: e.x, y: e.y, label: '!', priority: 3, color: C.pink });
  targets.sort((a, b) => a.priority - b.priority || dist(a, world.p) - dist(b, world.p));
  const l = view.safe.l + 27,
    r = view.w - view.safe.r - 27,
    t = view.safe.t + 122,
    b = view.h - view.safe.b - 90,
    used = [];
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
  const cy = isHalo() ? 365 : isGauntlet() ? 360 : 280;
  world.sponsorGifts.forEach((gift) => {
    gift.x = 329 + gift.index * 151;
    gift.y = cy;
    gift.lock = 0.75;
    if (isGauntlet()) Object.assign(gift, gSafe(gift.x, gift.y, 22));
    if (isHalo()) Object.assign(gift, hSafe(gift.x, gift.y, 23));
  });
}
// Short room starts use the existing banner and never open a modal.

export function arcadeBindGesture(el, tap, hold) {
  let press = null;
  const stop = () => {
    if (press) {
      clearTimeout(press.timer);
      press = null;
    }
  };
  el.addEventListener('pointerdown', (e) => {
    if (el.disabled || world.state.mode !== 'play' || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    e.stopPropagation();
    stop();
    const current = { id: e.pointerId, held: false, x: e.clientX, y: e.clientY, room: world.circuit.current };
    press = current;
    try {
      el.setPointerCapture(e.pointerId);
    } catch {}
    if (hold)
      current.timer = setTimeout(() => {
        if (press === current && world.state.mode === 'play' && world.circuit.current === current.room) {
          current.held = true;
          hold();
          updateHUD(true);
        }
      }, 450);
  });
  el.addEventListener('pointermove', (e) => {
    if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 22) stop();
  });
  el.addEventListener('pointerup', (e) => {
    if (!press || press.id !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    const current = press;
    stop();
    if (!current.held && world.state.mode === 'play' && world.circuit.current === current.room) tap();
    updateHUD(true);
  });
  el.addEventListener('pointercancel', stop);
  el.addEventListener('lostpointercapture', stop);
  window.addEventListener('blur', stop);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
  });
  el.addEventListener('click', (e) => {
    if (e.detail === 0 && world.state.mode === 'play' && !el.disabled) {
      e.preventDefault();
      tap();
    }
  });
}

export function arcadeSetup() {
  document.body.classList.add('arcade-ui');
  // Native fullscreen needs a local gesture. Keep the viewport layout if unsupported.
  $('coopReady').addEventListener('click', () => enterImmersive());
  canvas.addEventListener(
    'pointerdown',
    () => {
      if (world.state.mode === 'play') enterImmersive();
    },
    { passive: true },
  );
  $('touchPulse').style.removeProperty('display');
  $('coopClaimLife').addEventListener('pointerdown', (e) => e.stopPropagation());
  $('coopClaimLife').addEventListener('keydown', (e) => {
    if (e.code === 'Enter' || e.code === 'Space') e.stopPropagation();
  });
  $('coopClaimLife').addEventListener('click', () => {
    if (coopClaimLife()) canvas.focus({ preventScroll: true });
  });
  $('perkA').querySelector('span').textContent = 'Store one screen wipe. Use your perk to clear threats.';
  $('perkB').querySelector('span').textContent = 'Carry two special guns. Use your perk to throw and swap.';
  $('perkC').querySelector('span').textContent = 'Use your perk to pull nearby items. Recharges in 10 seconds.';
  // Test shortcuts enter at once. Detailed tuning stays in Dev Mode.
  arcadeBindGesture(
    $('exitVehicle'),
    () => arcadeAction(false),
    () => {
      if (isHalo()) arcadeAction(true);
      else arcadeAction(false);
    },
  );
  arcadeBindGesture(
    $('compactWeapon'),
    () => {
      if (isHalo()) hAction('swap');
    },
    () => {
      if (isHalo()) hAction('type');
    },
  );
  $('compactWeapon').addEventListener('keydown', (e) => {
    if (isHalo() && world.state.mode === 'play' && ['Enter', ' '].includes(e.key)) {
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat) hAction('swap');
    }
  });
  $('touchPulse').addEventListener('click', (e) => {
    if (e.detail === 0 && world.state.mode === 'play' && !$('touchPulse').disabled) {
      e.preventDefault();
      usePerkAction();
    }
  });
}
