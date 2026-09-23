// One authoritative simulation; context switches keep each player's inventory separate.
function updateCoop(dt) {
  if (coop.role === 'client' && coop.running) return;
  if (!coop.running) return updateLocal(dt);
  coopSwitch(coopLocal());
  for (const q of coop.players) coopPrepareMotion(q);
  updateLocal(dt);
  coopSwitch(coopLocal());
  coopSave();
  for (const q of coop.players) coopPrepareMotion(q);
  if (state.mode === 'play') {
    if (!coopAnyAlive()) {
      coop.teamWipeT += dt;
      if (coop.teamWipeT >= 1.1) endRun(false);
    } else coop.teamWipeT = 0;
  }
}
function updatePlayer(dt, demo = false) {
  if (!coop.running || demo) return updatePlayerLocal(dt, demo);
  for (const q of coop.players)
    if (q.connected && coopLife(q) > 0)
      coopWith(q, () => {
        if (q.pid !== 0) coopTakeMotion(q, dt);
        updatePlayerLocal(dt, false);
        if (q._motionSteps?.length) q.motionAck = q._motionSteps.at(-1).seq;
        q._motionInput = null;
      });
}
function updateEnemies(dt, demo = false) {
  const old = p;
  try {
    return updateEnemiesLocal(dt, demo);
  } finally {
    if (coop.running) coopSwitch(old);
  }
}
function updateBoss(dt) {
  if (coop.running && boss) return coopWith(coopNearest(boss), () => updateBossLocal(dt));
  return updateBossLocal(dt);
}
function updateItems(dt) {
  if (!coop.running) return updateItemsLocal(dt);
  for (const item of pickups) {
    item.t -= dt;
    if (item.t <= 0) {
      item.collected = true;
      continue;
    }
    const q = coopLiving()
      .filter(
        (q) =>
          dist(item, q) < Math.max(pickupRange(q), q.vehicle ? 28 : 22) &&
          (!isGauntlet() || gVisible(item, q)) &&
          (!isX() || xVisible(item, q)),
      )
      .sort((a, b) => dist(item, a) - dist(item, b))[0];
    if (!q) continue;
    coopWith(q, () => {
      const d = dist(item, p),
        magnet = pickupRange();
      if (d < magnet && (!isGauntlet() || gVisible(item, p)) && (!isX() || xVisible(item, p))) {
        const step = Math.min(d, (state.phase === 'jackpot' ? 420 : 285) * dt);
        item.x += ((p.x - item.x) / (d || 1)) * step;
        item.y += ((p.y - item.y) / (d || 1)) * step;
      }
      if (
        dist(item, p) < (p.vehicle ? 28 : 22) &&
        (!isGauntlet() || gVisible(item, p)) &&
        (!isX() || xVisible(item, p))
      )
        collect(item);
    });
  }
  pickups = pickups.filter((i) => !i.collected);
}
function updateExpansion(dt) {
  updateExpansionLocal(dt);
  if (!coop.running) return;
  for (const q of coop.players)
    if (q !== p && q.connected && q.vehicle)
      coopWith(q, () => {
        if (!dv('vehicle.freezeTimer')) p.vehicle.ttl = Math.max(0, p.vehicle.ttl - dt);
        p.vehicle.flash = Math.max(0, p.vehicle.flash - dt);
        p.vehicle.hit = Math.max(0, p.vehicle.hit - dt);
        if (p.vehicle.ttl <= 0) leaveVehicleLocal(true);
      });
}
function hitPlayer(amount = 25) {
  if (coop.running && (!p.connected || state.lives <= 0)) return;
  const lives = state.lives;
  hitPlayerLocal(amount);
  if (coop.running) {
    coopSave();
    if (state.lives < lives) {
      coopEvent('notice', { text: 'P' + (p.pid + 1) + ' DOWN / ' + state.lives + ' LIVES LEFT' });
      if (state.lives <= 0) {
        p.deadT = 999;
        p.vehicle = null;
        if (!Number.isFinite(p.outSince)) {
          p.outSince = state.t;
          p.outSerial = (p.outSerial || 0) + 1;
        }
      }
    }
  }
}
function useNuke(fromPickup = false) {
  if (coop.running && coop.role === 'client') return coopAction('bomb');
  return useNukeLocal(fromPickup);
}
function leaveVehicle(destroyed = false) {
  if (coop.running && coop.role === 'client') return coopAction('exitVehicle');
  return leaveVehicleLocal(destroyed);
}
function addScore(n) {
  const before = state.extraAt,
    oldLives = state.lives;
  addScoreLocal(n);
  if (coop.running && coop.role === 'host') {
    const extra = Math.round((state.extraAt - before) / EXTRA_LIFE_SCORE);
    if (extra > 0) {
      coopSave();
      for (const q of coop.players)
        if (q !== p && q.connected) {
          q.lives += extra;
          if (q.deadT > 10) {
            q.deadT = 0.85;
            q.invuln = 4;
            q.outSince = null;
          }
        }
      if (oldLives <= 0 && state.lives > 0) {
        p.deadT = 0.85;
        p.invuln = 4;
        p.outSince = null;
      }
    }
  }
}
function placeAtEntry(side) {
  if (!coop.running) return placeAtEntryLocal(side);
  const group = coop.players.filter((q) => q.connected);
  for (let i = 0; i < group.length; i++)
    coopWith(group[i], () => {
      if (state.lives <= 0) {
        state.lives = 1;
        p.deadT = 0;
        p.outSince = null;
        resetWeaponInventory();
        p.vehicle = null;
        p.r = 10;
        grantInvulnerability();
      }
      placeAtEntryLocal(side);
      const offset = (i - (group.length - 1) / 2) * 32;
      if (side % 2 === 0) p.x += offset;
      else p.y += offset;
    });
}
function startBossCoop() {
  startBossLocal();
  if (coop.running) {
    for (const q of coop.players)
      if (q !== p && q.connected)
        coopWith(q, () => {
          p.invuln = 5;
          p.shield = Math.max(p.shield, 5);
          p.deadT = 0;
          resetWeaponInventory('spread');
          state.nukes = currentPerk() === 'A' ? Math.min(state.nukes, wipeCapacity()) : 0;
        });
  }
}
function checkDoors(dt) {
  if (!coop.running) return checkDoorsLocal(dt);
  if (coop.role !== 'host') return;
  circuit.doorLock = Math.max(0, circuit.doorLock - dt);
  if (circuit.doorLock > 0) return;
  const all = coop.players.filter((q) => q.connected && coopLife(q) > 0);
  if (!all.length || all.some((q) => q.deadT > 0)) return;
  const side = coopAtDoor(all[0]);
  if (side === null || !all.every((q) => coopAtDoor(q) === side)) return;
  const port = portalList().find((q) => q.side === side);
  if (port) coopWith(all[0], () => transition(port.to, side));
}
function continueGame() {
  if (coop.running && coop.role === 'client') return;
  if (!coop.running) return continueGameLocal();
  if (state.mode !== 'end' || state.win || state.continues <= 0) return;
  continueGameLocal();
  coop.teamWipeT = 0;
  for (const q of coop.players)
    if (q !== p && q.connected)
      coopWith(q, () => {
        state.lives = 3;
        state.nukes = selectedPerk() === 'A' ? state.nukes : 0;
        state.nukeCD = 0;
        p.vehicle = null;
        p.r = 10;
        p.deadT = 0;
        p.outSince = null;
        grantInvulnerability();
        p.invuln = 4;
        p.shield = 6;
        resetWeaponInventory('spread');
        p.x = 480 + (p.pid - 1) * 38;
        p.y = 408;
        if (isGauntlet()) {
          p.gHP = p.gHPMax;
          Object.assign(p, gSafe(p.x, p.y, p.r));
        }
        if (isHalo()) {
          hPlayerInit(p, true);
          Object.assign(p, hSafe(p.x, p.y, p.r));
        }
        if (isX()) xRescuePlayer(p);
      });
  coopSave();
  coopBroadcast(coopSnapshot());
}
function startGame() {
  if (coop.running) {
    if (coop.role === 'host') coopReturnLobby();
    return;
  }
  if (coop.role !== 'solo') return;
  return startGameLocal();
}
function endRunCoop(won) {
  endRunLocal(won);
  if (coop.running && coop.role === 'host') {
    coopSave();
    coopBroadcast(coopSnapshot());
    $('againBtn').textContent = 'RETURN TEAM TO LOBBY';
  }
}
function openMapCoop() {
  if (coop.running && coop.role === 'client') {
    if (state.mode === 'map') {
      closeMap();
      return;
    }
    if (!['play', 'pause'].includes(state.mode)) return;
    coop.localMenu = 'map';
  }
  openMapLocal();
  if (coop.running) {
    const note = document.querySelector('.map-instruction');
    note.textContent =
      coop.role === 'host'
        ? 'The whole team is paused. All survivors must use the same door to travel. Q or Escape closes the map.'
        : 'Combat continues while this map is open. Return to the arena to move. All survivors must use the same exit.';
  }
}
// The map header and key describe the linear route.
function openMap() {
  openMapCoop();
  if (state.mode !== 'map') return;
  document.querySelector('.map-head p').textContent =
    'One route through every normal level. Earn optional secret rooms.';
  document.querySelector('.map-key').innerHTML =
    '<span>ARROWS: LEVEL ORDER</span><span>GREEN: YOUR PROGRESS</span><span>DIAMOND: OPTIONAL SECRET</span>';
}
function closeMap() {
  if (coop.running && coop.role === 'client') coop.localMenu = mapReturn === 'pause' ? 'pause' : null;
  closeMapLocal();
}
function pauseGame() {
  if (coop.running && coop.role === 'client') {
    if (state.mode !== 'play') return;
    coop.localMenu = 'pause';
  }
  pauseGameLocal();
  if (coop.running) {
    $('pauseHeading').textContent = coop.role === 'host' ? 'TEAM PAUSED' : 'SETTINGS';
    $('pauseNote').textContent =
      coop.role === 'host'
        ? 'The whole team is paused. Keep this tab open.'
        : 'The game is still live. Your player can be hit while this menu is open.';
    $('restartBtn').hidden = coop.role === 'client';
    $('coopLeaveGame').hidden = false;
  }
}
function resumeGame() {
  if (coop.running && coop.role === 'client') coop.localMenu = null;
  resumeGameLocal();
}
function openHow() {
  if (coop.running && coop.role === 'client') coop.localMenu = 'help';
  openHowLocal();
}
function closeHow() {
  if (coop.running && coop.role === 'client') coop.localMenu = howReturn === 'pause' ? 'pause' : null;
  closeHowLocal();
}
let coopSoundAt = {};
