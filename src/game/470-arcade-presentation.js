
// SHARED ARCADE PRESENTATION / v11
// Simulation state belongs to the host. The camera and pointer gestures are local.
const arcadeBaseAnnounce = announce;
announce = function (title, caption, voice = '', duration = 2.5, sub = '') {
  arcadeBaseAnnounce(title, caption, voice, Math.min(2.2, duration), '');
};
const arcadeBaseOffer = offerSponsorGifts;
offerSponsorGifts = function () {
  arcadeBaseOffer();
  state.giftChoiceLeft = 10;
};
const arcadeBaseUpdate = update;
update = function (dt) {
  const playing = state.mode === 'play',
    before = state.phase;
  arcadeBaseUpdate(dt);
  if (!playing || state.mode !== 'play' || (coop.running && coop.role === 'client')) return;
  if (before === 'intermission' && state.phase === 'intermission' && !state.giftChosen && sponsorGifts.length) {
    state.giftChoiceLeft = Math.max(0, (state.giftChoiceLeft ?? 10) - dt);
    if (state.giftChoiceLeft <= 1e-7) {
      // Resolve each unclaimed seat, including dead or disconnected contestants.
      for (const collector of coop.running ? coop.players : [p]) {
        const gift = personalGifts(collector)[0];
        if (gift) {
          gift.lock = 0;
          if (coop.running) coopWith(collector, () => chooseSponsorGift(gift));
          else chooseSponsorGift(gift);
        }
      }
    }
  }
  if (isGauntlet())
    for (const q of coop.running ? coop.players : [p])
      if (!q.gChosen) {
        q.gChoiceLeft = Math.max(0, (q.gChoiceLeft ?? 10) - dt);
        if (q.gChoiceLeft <= 1e-7) gSetHero(q, q.gHero || 'warrior', false);
      }
};
// No room-specific dashboard is mounted into the visible play surface.
function arcadeHideRoomHUD(theme) {
  const active = room === theme;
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
function hHUD() {
  arcadeHideRoomHUD('halo');
}
function rHUD() {
  arcadeHideRoomHUD('robotron');
}
function tHUD() {
  arcadeHideRoomHUD('tilt');
}
function gHUD() {
  arcadeHideRoomHUD('gauntlet');
}
function arcadeAction(hold = false) {
  if (state.mode !== 'play' || p.deadT > 0 || state.lives <= 0) return false;
  if (p.vehicle) return leaveVehicle(false);
  if (isX()) return xAction();
  if (isHalo()) return hAction(hold ? 'melee' : 'grenade');
  if (isRobotron()) return rEMP();
  if (isTilt()) return tMagnet();
  if (isGauntlet()) return gPotion();
  return false;
}
const arcadeBaseHUD = updateHUD;
updateHUD = function (force = false) {
  arcadeBaseHUD(force);
  const action = $('exitVehicle'),
    gunLabel = $('compactWeapon');
  let label = 'EXIT',
    usable = !!p.vehicle;
  if (!p.vehicle) {
    if (isX()) {
      label = xActionLabel();
      usable = true;
    } else if (isHalo()) {
      label = p.hGrenadeKind ? 'PLASMA' : 'FRAG';
      usable = true;
    } else if (isRobotron()) {
      label = 'EMP';
      usable = true;
    } else if (isTilt()) {
      const t = tState();
      label = t?.balls.some((b) => b.held === (p.pid ?? 0))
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
  action.disabled = state.mode !== 'play' || p.deadT > 0 || state.lives <= 0;
  const count = isHalo()
    ? p.hGrenades?.[p.hGrenadeKind ?? 0]
    : isRobotron()
      ? rState()?.emp
      : isGauntlet()
        ? p.gPotions
        : null;
  hudText(action, !p.vehicle && Number.isFinite(count) ? label + ' ' + count : label);
  action.setAttribute(
    'aria-label',
    p.vehicle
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
  if (isHalo() && p.hGuns) {
    const gun = hGun(),
      w = H_GUNS[gun.id];
    const gunStatus = (g) =>
        g.reload > 0
          ? 'RELOAD'
          : g.lock > 0
            ? 'COOLING'
            : g.charge > 0
              ? 'CHARGING'
              : hInfiniteAmmo()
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
      currentPerk() === 'E'
        ? p.hGuns.map((g) => short[g.id] + ' ' + gunStatus(g)).join(' + ')
        : w.short + (currentPerk() === 'F' ? ' LV ' + hGunLevel(gun) : '') + ' / ' + status,
    );
    gunLabel.style.color = w.color;
    gunLabel.setAttribute('role', 'button');
    gunLabel.tabIndex = 0;
    gunLabel.setAttribute(
      'aria-label',
      (currentPerk() === 'E'
        ? p.hGuns.map((g) => H_GUNS[g.id].name + '. ' + gunStatus(g)).join('. ') + '. All guns fire together'
        : w.name + (currentPerk() === 'F' ? ' level ' + hGunLevel(gun) : '') + '. ' + status) +
        '. Tap to swap. Hold to change grenade type.',
    );
    $('compactLives').setAttribute(
      'aria-label',
      state.lives + ' lives. ' + Math.ceil(p.hHP) + ' health. ' + Math.ceil(p.hShield) + ' shield.',
    );
  } else {
    gunLabel.removeAttribute('role');
    gunLabel.removeAttribute('tabindex');
    gunLabel.removeAttribute('aria-label');
  }
  $('openMap').hidden = portalList().length === 0;
};
// A short objective uses the same existing circuit status line in every room.
function arcadeObjective() {
  if (state.phase === 'intermission' && sponsorGifts.length)
    return (
      (personalGifts().length ? 'PICK YOUR BONUS' : 'WAITING FOR TEAM') +
      ' / ' +
      Math.ceil(state.giftChoiceLeft ?? 10) +
      's'
    );
  const clearPorts = portalList();
  if (clearPorts.length) return 'CLEAR / ' + clearPorts[0].label;
  if (isX()) return xObjective();
  if (isHalo()) {
    const h = hState();
    if (!h) return '';
    if (h.stage === 'relays') return 'RELAYS ' + h.relays.filter((q) => q.captured).length + '/3';
    if (h.stage === 'hunters') return 'HUNTERS ' + enemies.filter((e) => !e.dead && e.type === 'hHunter').length;
    if (h.stage === 'zealot') return 'SILENT JUDGMENT';
    if (h.stage === 'extract')
      return 'HOLD / ' + Math.ceil(Math.max(0, dv('halo.evacSeconds', 12) - h.extraction)) + 's';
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
  if (state.phase === 'combat') {
    const e = state.encounter;
    return e && !e.closed ? 'INCOMING ' + incomingSeconds() + 's' : hostileCount() + ' LEFT';
  }
  if (['bonus', 'secretBonus'].includes(state.phase)) return Math.ceil(state.bonusT) + 's';
  return '';
}
const ARCADE_BOSS_TYPES = new Set(['hZealot', 'tEngine', 'gWarden']),
  ARCADE_MARKER_TYPES = new Set(['hZealot', 'hHunter', 'tEngine', 'gWarden']),
  ARCADE_PASSIVE_TYPES = new Set(['rHulk', 'rElectrode']);
function arcadeBoss() {
  if (isX()) {
    const q = xBoss();
    return q ? { q, name: X_NAMES[q.type] } : null;
  }
  if (boss && !boss.dead) return { q: boss, name: 'THE HOUSE' };
  const q = enemies.find((e) => !e.dead && ARCADE_BOSS_TYPES.has(e.type));
  return q
    ? { q, name: q.type === 'hZealot' ? 'SILENT JUDGMENT' : q.type === 'tEngine' ? 'TILT ENGINE' : 'THE HOLLOW KING' }
    : null;
}
function arcadeBossHint() {
  if (!THEMED_ROOMS.has(circuit.current)) return '';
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
    state.phase === 'bossIntro' ||
    (isHalo() && hState()?.ready > 0)
  )
    return 'PHASE CHANGE / WAIT TO ATTACK';
  if (q.type === 'hZealot') return q.hShield > 0 ? 'BREAK THE SHIELD WITH PLASMA' : 'SHIELD DOWN / FIRE NOW';
  if (q.type === 'gWarden') return 'SHOOT THE KING / DODGE THE SPELLS';
  return '';
}
function syncBossHint() {
  const el = $('bossHint');
  if (!el) return;
  const hint = ['play', 'devStep'].includes(state.mode) ? arcadeBossHint() : '';
  hudText(el, hint);
  hudHidden(el, !hint);
  el.classList.toggle('protected', timedProtection(p) > 0);
}
function drawCircuitHUD() {
  if (state.mode !== 'play') return;
  const x = view.safe.l + 12,
    y = view.safe.t + 65 + (timedProtection(p) > 0 ? 16 : 0),
    max = view.w - view.safe.l - view.safe.r - 78;
  const objective = arcadeObjective();
  const stage = roomEditor.test ? -1 : CIRCUIT_ROUTE.indexOf(circuit.current),
    title = (stage >= 0 ? stage + 1 + '/' + CIRCUIT_ROUTE.length + ' ' : '') + roomDef().short + ' / ' + objective;
  if (showHud && objective)
    fittedText(title, x, y, max, Math.min(1, max / Math.max(1, textWidth(title, 1))), C.cyan, 'left');
  // Health is attached to the character, not an extra screen panel.
  const players = coop.running ? coopLiving() : p.deadT <= 0 && state.lives > 0 ? [p] : [];
  for (const q of players) {
    if (!isHalo() && !isGauntlet()) continue;
    const v = worldToScreen(q.x, q.y),
      hp = isHalo() ? q.hHP : q.gHP,
      maxHP = isHalo() ? dv('halo.health', 100) : q.gHPMax;
    if (v.x < 20 || v.x > view.w - 20 || v.y < 90 || v.y > view.h - 18) continue;
    const w = 28,
      x = v.x - w / 2,
      y = v.y + 23 * view.scale;
    rect(x - 1, y - 1, w + 2, 5, '#07121dc9');
    rect(x, y, w * clamp(hp / (maxHP || 1), 0, 1), 3, C.cyan);
    if (isHalo() && q.hShield > 0) {
      rect(x - 1, y + 5, w + 2, 4, '#07121dc9');
      rect(x, y + 6, w * clamp(q.hShield / dv('halo.shield', 75), 0, 1), 2, '#a0dfff');
    }
  }
}
function drawExpansionHUD() {}
function drawArenaHUD() {
  if (!['play', 'devStep'].includes(state.mode)) return;
  const cx = view.w / 2,
    top = view.safe.t + 89 + (timedProtection(p) > 0 ? 16 : 0),
    max = view.w - view.safe.l - view.safe.r - 24;
  const chief = arcadeBoss();
  if (chief && showHud) {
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
  if (state.banner && state.banner.time > 0) {
    const b = state.banner,
      y = arcadeBossHint() ? top + 52 : chief ? top + 17 : top,
      available = Math.min(440, max),
      size = Math.min(2, available / Math.max(1, textWidth(b.text, 1)));
    ctx.globalAlpha = clamp(b.time / 0.25, 0, 1);
    fittedText(b.text, cx, y, available, size, C.gold);
    ctx.globalAlpha = 1;
  }
  if (state.phase === 'transition') {
    rect(0, 0, view.w, view.h, '#07101bed');
    fittedText('NEXT ON BMBP', cx, view.h / 2 - 22, max, 1, C.cyan);
    fittedText(
      state.transitionTo === 'finish' ? 'CASH OUT' : roomDef(state.transitionTo).short,
      cx,
      view.h / 2,
      max,
      3,
      C.gold,
    );
  }
}
// Reuse the existing off-screen markers. No map panel is required to find an exit.
function adaptiveMarkers() {
  if (state.mode !== 'play') return;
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
  if (state.phase === 'intermission')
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
    for (const e of enemies)
      if (!e.dead && e.type === 'gGenerator') targets.push({ x: e.x, y: e.y, label: 'SEAL', priority: 2 });
  const remaining = enemies.filter((e) => !e.dead && !e.claimable && !ARCADE_PASSIVE_TYPES.has(e.type));
  for (const e of remaining)
    if (ARCADE_MARKER_TYPES.has(e.type) || remaining.length <= 3)
      targets.push({ x: e.x, y: e.y, label: '!', priority: 3, color: C.pink });
  targets.sort((a, b) => a.priority - b.priority || dist(a, p) - dist(b, p));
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
function layoutSponsorGifts() {
  const cy = isHalo() ? 365 : isGauntlet() ? 360 : 280;
  sponsorGifts.forEach((gift) => {
    gift.x = 329 + gift.index * 151;
    gift.y = cy;
    gift.lock = 0.75;
    if (isGauntlet()) Object.assign(gift, gSafe(gift.x, gift.y, 22));
    if (isHalo()) Object.assign(gift, hSafe(gift.x, gift.y, 23));
  });
}
// Short room starts use the existing banner and never open a modal.
const arcadeHStart = hStart;
hStart = function () {
  arcadeHStart();
  announce('RINGFALL', 'Capture three relays.', '', 2);
};
const arcadeRStart = rStart;
rStart = function () {
  arcadeRStart();
  announce('LAST HUMAN', 'Save the humans.', '', 2);
};
function arcadeBindGesture(el, tap, hold) {
  let press = null;
  const stop = () => {
    if (press) {
      clearTimeout(press.timer);
      press = null;
    }
  };
  el.addEventListener('pointerdown', (e) => {
    if (el.disabled || state.mode !== 'play' || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    e.stopPropagation();
    stop();
    const current = { id: e.pointerId, held: false, x: e.clientX, y: e.clientY, room: circuit.current };
    press = current;
    try {
      el.setPointerCapture(e.pointerId);
    } catch {}
    if (hold)
      current.timer = setTimeout(() => {
        if (press === current && state.mode === 'play' && circuit.current === current.room) {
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
    if (!current.held && state.mode === 'play' && circuit.current === current.room) tap();
    updateHUD(true);
  });
  el.addEventListener('pointercancel', stop);
  el.addEventListener('lostpointercapture', stop);
  window.addEventListener('blur', stop);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
  });
  el.addEventListener('click', (e) => {
    if (e.detail === 0 && state.mode === 'play' && !el.disabled) {
      e.preventDefault();
      tap();
    }
  });
}
const arcadeDevStart = devStart;
devStart = function (...args) {
  arcadeDevStart(...args);
  if (state.mode === 'play') enterImmersive();
};
function arcadeSetup() {
  document.body.classList.add('arcade-ui');
  // Native fullscreen needs a local gesture. Keep the viewport layout if unsupported.
  $('coopReady').addEventListener('click', () => enterImmersive());
  canvas.addEventListener(
    'pointerdown',
    () => {
      if (state.mode === 'play') enterImmersive();
    },
    { passive: true },
  );
  const style = document.createElement('style');
  style.id = 'sharedArcadeUI';
  style.textContent = `

 body.arcade-ui .compact-hud{position:absolute!important;left:calc(12px + var(--safe-left))!important;top:calc(12px + var(--safe-top))!important;right:auto!important;transform:none!important;gap:12px!important;max-width:calc(100% - 78px - var(--safe-left) - var(--safe-right))!important}
 body.arcade-ui #compactScore{font-size:17px!important}body.arcade-ui .compact-lives{font-size:13px!important}
 body.arcade-ui #compactWeapon{position:absolute!important;left:0!important;top:24px!important;display:block!important;font-size:10px!important;max-width:none!important;width:max-content!important;max-width:calc(100vw - 82px - var(--safe-left) - var(--safe-right))!important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-height:30px;pointer-events:auto;cursor:default;touch-action:manipulation}
 body.arcade-ui #compactWeapon[role=button]{cursor:pointer}
 body.arcade-ui #compactProtection{position:absolute!important;left:calc(12px + var(--safe-left))!important;top:calc(57px + var(--safe-top))!important;bottom:auto!important;right:auto!important;transform:none!important;font-size:8px!important;max-width:calc(100% - 80px)!important}
 body.arcade-ui #touchPulse,body.arcade-ui #exitVehicle{position:absolute!important;top:auto!important;bottom:calc(26px + var(--safe-bottom))!important;transform:none!important;width:58px!important;height:48px!important;min-height:48px!important;min-width:48px!important;padding:4px!important;border:1px solid #69e3d155!important;border-radius:10px!important;background:#11252bab!important;color:var(--cyan)!important;font:700 9px/1.3 var(--mono)!important;z-index:5;touch-action:none}
 body.arcade-ui #touchPulse{left:calc(50% - 64px)!important;right:auto!important}
 body.arcade-ui #exitVehicle{left:calc(50% + 6px)!important;right:auto!important}
 body.arcade-ui #exitVehicle[hidden]{display:none!important}
 body.arcade-ui.touch-mode:not(.theme-perks-off)[data-mode=play] #touchPulse,body.arcade-ui.touch-mode[data-mode=play] #exitVehicle:not([hidden]){display:block!important}
 body.arcade-ui.theme-perks-off #exitVehicle{left:calc(50% - 29px)!important;right:auto!important}
 body.arcade-ui:not(.touch-mode) #touchPulse,body.arcade-ui:not(.touch-mode) #exitVehicle,body.arcade-ui:not([data-mode=play]) #touchPulse,body.arcade-ui:not([data-mode=play]) #exitVehicle{display:none!important}
 .coop-revive{position:absolute;left:50%;bottom:calc(116px + var(--safe-bottom));transform:translateX(-50%);width:min(420px,calc(100% - 28px));box-sizing:border-box;padding:15px 18px;background:#071923f5;border:1px solid #90bfb5;border-radius:10px;box-shadow:0 8px 28px #0007;color:#e2eee5;font:13px/1.5 var(--mono);text-align:center;z-index:6;pointer-events:auto}
  .coop-revive[hidden],.coop-revive button[hidden]{display:none!important}
  .coop-revive strong{display:block;font-size:16px;color:#f4cf61}
  .coop-revive p{margin:7px 0}.coop-revive p:empty{display:none}
  .coop-revive button{width:100%;min-height:44px;margin-top:6px;padding:9px 10px;border:1px solid #76cbbb;border-radius:6px;background:#183b3e;color:#defcf1;font:700 12px/1.4 var(--mono);touch-action:manipulation}
  .coop-revive button:disabled{opacity:.6;cursor:default}
  @media(max-height:500px){.coop-revive{bottom:calc(32px + var(--safe-bottom));padding:10px 14px;font-size:11px}.coop-revive strong{font-size:14px}.coop-revive p{margin:5px 0}}
  body.arcade-ui #coopTeam{position:absolute!important;bottom:calc(5px + var(--safe-bottom))!important;top:auto!important;left:50%!important;right:auto!important;transform:translateX(-50%)!important;gap:4px!important}
 body.arcade-ui #coopTeam span{font-size:8px!important;padding:2px 5px!important}
 body.arcade-ui #coopNotice{top:auto!important;bottom:calc(80px + var(--safe-bottom))!important;max-width:calc(100% - 24px)!important;font-size:8px!important}
 body.arcade-ui #touchHint{display:none!important}
 body.arcade-ui #devBadge{left:auto!important;right:calc(10px + var(--safe-right))!important;bottom:3px!important;font-size:6px!important;pointer-events:none}
 body.arcade-ui #openMap{min-width:44px!important;width:44px!important;right:calc(61px + var(--safe-right))!important}
 body.arcade-ui .perk-card{width:min(700px,100%);padding:16px}.arcade-ui .perk-card h2{font-size:27px}.arcade-ui .perk-card>.card-eyebrow{margin-bottom:8px}.arcade-ui .perk-card>p{font-size:10px;margin-bottom:8px}.arcade-ui .perk-countdown{margin-bottom:10px}
 .arcade-ui .perk-choice{min-height:118px;padding:12px}.arcade-ui .perk-choice b{font-size:21px}.arcade-ui .perk-choice span{font-size:10px}.arcade-ui .perk-choice strong{display:none}
 @media(max-width:700px){.arcade-ui .perk-grid{grid-template-columns:1fr;gap:8px}.arcade-ui .perk-choice{min-height:84px}.arcade-ui .perk-choice b{font-size:19px;margin-bottom:5px}}
 @media(orientation:landscape) and (max-height:540px){.arcade-ui .perk-grid{grid-template-columns:repeat(3,1fr)}.arcade-ui .perk-choice{min-height:108px}.arcade-ui .perk-card>p{display:none}}

 `;
  document.head.append(style);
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
    if (isHalo() && state.mode === 'play' && ['Enter', ' '].includes(e.key)) {
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat) hAction('swap');
    }
  });
  $('touchPulse').addEventListener('click', (e) => {
    if (e.detail === 0 && state.mode === 'play' && !$('touchPulse').disabled) {
      e.preventDefault();
      usePerkAction();
    }
  });
  const note = document.createElement('p');
  note.className = 'small-print';
  note.textContent =
    'The same controls apply in every room. On touch screens, your perk and room action stay at the bottom. Room controls are available below.';
  $('pauseHowBtn').before(note);
}
