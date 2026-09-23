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
        updatePlayerLocal(dt, false);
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
  if (coop.running && world.boss) return coopWith(coopNearest(world.boss), () => updateBossLocal(dt));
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
      const d = dist(item, world.p),
        magnet = pickupRange();
      if (d < magnet && (!isGauntlet() || gVisible(item, world.p)) && (!isX() || xVisible(item, world.p))) {
        const step = Math.min(d, (world.state.phase === 'jackpot' ? 420 : 285) * dt);
        item.x += ((world.p.x - item.x) / (d || 1)) * step;
        item.y += ((world.p.y - item.y) / (d || 1)) * step;
      }
      if (
        dist(item, world.p) < (world.p.vehicle ? 28 : 22) &&
        (!isGauntlet() || gVisible(item, world.p)) &&
        (!isX() || xVisible(item, world.p))
      )
        collect(item);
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
        if (!dv('vehicle.freezeTimer')) world.p.vehicle.ttl = Math.max(0, world.p.vehicle.ttl - dt);
        world.p.vehicle.flash = Math.max(0, world.p.vehicle.flash - dt);
        world.p.vehicle.hit = Math.max(0, world.p.vehicle.hit - dt);
        if (world.p.vehicle.ttl <= 0) leaveVehicleLocal(true);
      });
}
function hitPlayer(amount = 25) {
  if (coop.running && (!world.p.connected || world.state.lives <= 0)) return;
  const lives = world.state.lives;
  hitPlayerLocal(amount);
  if (coop.running) {
    coopSave();
    if (world.state.lives < lives) {
      coopEvent('notice', { text: 'P' + (world.p.pid + 1) + ' DOWN / ' + world.state.lives + ' LIVES LEFT' });
      if (world.state.lives <= 0) {
        world.p.deadT = 999;
        world.p.vehicle = null;
        if (!Number.isFinite(world.p.outSince)) {
          world.p.outSince = world.state.t;
          world.p.outSerial = (world.p.outSerial || 0) + 1;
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
  const before = world.state.extraAt,
    oldLives = world.state.lives;
  addScoreLocal(n);
  if (coop.running && coop.role === 'host') {
    const extra = Math.round((world.state.extraAt - before) / EXTRA_LIFE_SCORE);
    if (extra > 0) {
      coopSave();
      for (const q of coop.players)
        if (q !== world.p && q.connected) {
          q.lives += extra;
          if (q.deadT > 10) {
            q.deadT = 0.85;
            q.invuln = 4;
            q.outSince = null;
          }
        }
      if (oldLives <= 0 && world.state.lives > 0) {
        world.p.deadT = 0.85;
        world.p.invuln = 4;
        world.p.outSince = null;
      }
    }
  }
}
function placeAtEntry(side) {
  if (!coop.running) return placeAtEntryLocal(side);
  const group = coop.players.filter((q) => q.connected);
  for (let i = 0; i < group.length; i++)
    coopWith(group[i], () => {
      if (world.state.lives <= 0) {
        world.state.lives = 1;
        world.p.deadT = 0;
        world.p.outSince = null;
        resetWeaponInventory();
        world.p.vehicle = null;
        world.p.r = 10;
        grantInvulnerability();
      }
      placeAtEntryLocal(side);
      const offset = (i - (group.length - 1) / 2) * 32;
      if (side % 2 === 0) world.p.x += offset;
      else world.p.y += offset;
    });
}
function startBossCoop() {
  startBossLocal();
  if (coop.running) {
    for (const q of coop.players)
      if (q !== world.p && q.connected)
        coopWith(q, () => {
          world.p.invuln = 5;
          world.p.shield = Math.max(world.p.shield, 5);
          world.p.deadT = 0;
          resetWeaponInventory('spread');
          world.state.nukes = currentPerk() === 'A' ? Math.min(world.state.nukes, wipeCapacity()) : 0;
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
  if (port) coopWith(all[0], () => transition(port.to, side));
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
        world.state.lives = 3;
        world.state.nukes = selectedPerk() === 'A' ? world.state.nukes : 0;
        world.state.nukeCD = 0;
        world.p.vehicle = null;
        world.p.r = 10;
        world.p.deadT = 0;
        world.p.outSince = null;
        grantInvulnerability();
        world.p.invuln = 4;
        world.p.shield = 6;
        resetWeaponInventory('spread');
        world.p.x = 480 + (world.p.pid - 1) * 38;
        world.p.y = 408;
        if (isGauntlet()) {
          world.p.gHP = world.p.gHPMax;
          Object.assign(world.p, gSafe(world.p.x, world.p.y, world.p.r));
        }
        if (isHalo()) {
          hPlayerInit(world.p, true);
          Object.assign(world.p, hSafe(world.p.x, world.p.y, world.p.r));
        }
        if (isX()) xRescuePlayer(world.p);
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
