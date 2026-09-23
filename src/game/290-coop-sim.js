// One authoritative simulation; context switches keep each player's inventory separate.
function updateCoop(dt) {
  if (coop.role === 'client' && coop.running) return;
  if (!coop.running) return updateLocal(dt);
  coopSwitch(coopLocal());
  for (const q of coop.players) coopPrepareMotion(q);
  updateLocal(dt);
  coopSwitch(coopLocal());
  for (const q of coop.players) coopPrepareMotion(q);
  if (world.state.mode === 'play') {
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
        updatePlayerLocal(dt, false, q);
        if (q._motionSteps?.length) q.motionAck = q._motionSteps.at(-1).seq;
        q._motionInput = null;
      });
}
function updateEnemies(dt, demo = false) {
  const old = world.p;
  try {
    return updateEnemiesLocal(dt, demo);
  } finally {
    if (coop.running) coopSwitch(old);
  }
}
function updateBoss(dt) {
  if (coop.running && world.boss) {
    const target = coopNearest(world.boss);
    return coopWith(target, () => updateBossLocal(dt, target));
  }
  return updateBossLocal(dt);
}
function updateItems(dt) {
  if (!coop.running) return updateItemsLocal(dt);
  for (const item of world.pickups) {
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
      const d = dist(item, q),
        magnet = pickupRange(q);
      if (d < magnet && (!isGauntlet() || gVisible(item, q)) && (!isX() || xVisible(item, q))) {
        const step = Math.min(d, (world.state.phase === 'jackpot' ? 420 : 285) * dt);
        item.x += ((q.x - item.x) / (d || 1)) * step;
        item.y += ((q.y - item.y) / (d || 1)) * step;
      }
      if (
        dist(item, q) < (q.vehicle ? 28 : 22) &&
        (!isGauntlet() || gVisible(item, q)) &&
        (!isX() || xVisible(item, q))
      )
        collect(item, q);
    });
  }
  world.pickups = world.pickups.filter((i) => !i.collected);
}
function updateExpansion(dt) {
  updateExpansionLocal(dt);
  if (!coop.running) return;
  for (const q of coop.players)
    if (q !== world.p && q.connected && q.vehicle)
      coopWith(q, () => {
        if (!dv('vehicle.freezeTimer')) q.vehicle.ttl = Math.max(0, q.vehicle.ttl - dt);
        q.vehicle.flash = Math.max(0, q.vehicle.flash - dt);
        q.vehicle.hit = Math.max(0, q.vehicle.hit - dt);
        if (q.vehicle.ttl <= 0) leaveVehicleLocal(true, q);
      });
}
function hitPlayer(amount = 25, pl = world.p) {
  if (coop.running && (!pl.connected || pl.lives <= 0)) return;
  const lives = pl.lives;
  hitPlayerLocal(amount, pl);
  if (coop.running) {
    if (pl.lives < lives) {
      coopEvent('notice', { text: 'P' + (pl.pid + 1) + ' DOWN / ' + pl.lives + ' LIVES LEFT' });
      if (pl.lives <= 0) {
        pl.deadT = 999;
        pl.vehicle = null;
        if (!Number.isFinite(pl.outSince)) {
          pl.outSince = world.state.t;
          pl.outSerial = (pl.outSerial || 0) + 1;
        }
      }
    }
  }
}
function useNuke(fromPickup = false, pl = world.p) {
  if (coop.running && coop.role === 'client') return coopAction('bomb');
  return useNukeLocal(fromPickup, pl);
}
function leaveVehicle(destroyed = false, pl = world.p) {
  if (coop.running && coop.role === 'client') return coopAction('exitVehicle');
  return leaveVehicleLocal(destroyed, pl);
}
function addScore(n, pl = world.p) {
  const before = world.state.extraAt,
    oldLives = pl.lives;
  addScoreLocal(n, pl);
  if (coop.running && coop.role === 'host') {
    const extra = Math.round((world.state.extraAt - before) / EXTRA_LIFE_SCORE);
    if (extra > 0) {
      for (const q of coop.players)
        if (q !== pl && q.connected) {
          q.lives += extra;
          if (q.deadT > 10) {
            q.deadT = 0.85;
            q.invuln = 4;
            q.outSince = null;
          }
        }
      if (oldLives <= 0 && pl.lives > 0) {
        pl.deadT = 0.85;
        pl.invuln = 4;
        pl.outSince = null;
      }
    }
  }
}
function placeAtEntry(side) {
  if (!coop.running) return placeAtEntryLocal(side);
  const group = coop.players.filter((q) => q.connected);
  for (let i = 0; i < group.length; i++)
    coopWith(group[i], () => {
      if (group[i].lives <= 0) {
        group[i].lives = 1;
        group[i].deadT = 0;
        group[i].outSince = null;
        resetWeaponInventory(undefined, group[i]);
        group[i].vehicle = null;
        group[i].r = 10;
        grantInvulnerability(group[i]);
      }
      placeAtEntryLocal(side, group[i]);
      const offset = (i - (group.length - 1) / 2) * 32;
      if (side % 2 === 0) group[i].x += offset;
      else group[i].y += offset;
    });
}
function startBossCoop() {
  startBossLocal();
  if (coop.running) {
    for (const q of coop.players)
      if (q !== world.p && q.connected)
        coopWith(q, () => {
          q.invuln = 5;
          q.shield = Math.max(q.shield, 5);
          q.deadT = 0;
          resetWeaponInventory('spread', q);
          q.nukes = currentPerk(q) === 'A' ? Math.min(q.nukes, wipeCapacity(q)) : 0;
        });
  }
}
function checkDoors(dt) {
  if (!coop.running) return checkDoorsLocal(dt);
  if (coop.role !== 'host') return;
  world.circuit.doorLock = Math.max(0, world.circuit.doorLock - dt);
  if (world.circuit.doorLock > 0) return;
  const all = coop.players.filter((q) => q.connected && coopLife(q) > 0);
  if (!all.length || all.some((q) => q.deadT > 0)) return;
  const side = coopAtDoor(all[0]);
  if (side === null || !all.every((q) => coopAtDoor(q) === side)) return;
  const port = portalList().find((q) => q.side === side);
  if (port) coopWith(all[0], () => transition(port.to, side, all[0]));
}
function continueGame() {
  if (coop.running && coop.role === 'client') return;
  if (!coop.running) return continueGameLocal();
  if (world.state.mode !== 'end' || world.state.win || world.state.continues <= 0) return;
  continueGameLocal();
  coop.teamWipeT = 0;
  for (const q of coop.players)
    if (q !== world.p && q.connected)
      coopWith(q, () => {
        q.lives = 3;
        q.nukes = selectedPerk(q) === 'A' ? q.nukes : 0;
        q.nukeCD = 0;
        q.vehicle = null;
        q.r = 10;
        q.deadT = 0;
        q.outSince = null;
        grantInvulnerability(q);
        q.invuln = 4;
        q.shield = 6;
        resetWeaponInventory('spread', q);
        q.x = 480 + (q.pid - 1) * 38;
        q.y = 408;
        if (isGauntlet()) {
          q.gHP = q.gHPMax;
          Object.assign(q, gSafe(q.x, q.y, q.r));
        }
        if (isHalo()) {
          hPlayerInit(q, true, q);
          Object.assign(q, hSafe(q.x, q.y, q.r));
        }
        if (isX()) xRescuePlayer(q);
      });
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
    coopBroadcast(coopSnapshot());
    $('againBtn').textContent = 'RETURN TEAM TO LOBBY';
  }
}
function openMapCoop() {
  if (coop.running && coop.role === 'client') {
    if (world.state.mode === 'map') {
      closeMap();
      return;
    }
    if (!['play', 'pause'].includes(world.state.mode)) return;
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
  if (world.state.mode !== 'map') return;
  document.querySelector('.map-head p').textContent =
    'One route through every normal level. Earn optional secret rooms.';
  document.querySelector('.map-key').innerHTML =
    '<span>ARROWS: LEVEL ORDER</span><span>GREEN: YOUR PROGRESS</span><span>DIAMOND: OPTIONAL SECRET</span>';
}
function closeMap() {
  if (coop.running && coop.role === 'client') coop.localMenu = pres.mapReturn === 'pause' ? 'pause' : null;
  closeMapLocal();
}
function pauseGame() {
  if (coop.running && coop.role === 'client') {
    if (world.state.mode !== 'play') return;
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
  if (coop.running && coop.role === 'client') coop.localMenu = pres.howReturn === 'pause' ? 'pause' : null;
  closeHowLocal();
}
const coopSoundAt = {};
