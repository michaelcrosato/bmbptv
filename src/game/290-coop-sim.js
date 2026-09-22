// One authoritative simulation; context switches keep each player's inventory separate.
update = function (dt) {
  if (coop.role === 'client' && coop.running) return;
  if (!coop.running) return coopBase.update(dt);
  coopSwitch(coopLocal());
  for (const q of coop.players) coopPrepareMotion(q);
  coopBase.update(dt);
  coopSwitch(coopLocal());
  coopSave();
  for (const q of coop.players) coopPrepareMotion(q);
  if (state.mode === 'play') {
    if (!coopAnyAlive()) {
      coop.teamWipeT += dt;
      if (coop.teamWipeT >= 1.1) endRun(false);
    } else coop.teamWipeT = 0;
  }
};
updatePlayer = function (dt, demo = false) {
  if (!coop.running || demo) return coopBase.updatePlayer(dt, demo);
  for (const q of coop.players)
    if (q.connected && coopLife(q) > 0)
      coopWith(q, () => {
        if (q.pid !== 0) coopTakeMotion(q, dt);
        coopBase.updatePlayer(dt, false);
        if (q._motionSteps?.length) q.motionAck = q._motionSteps.at(-1).seq;
        q._motionInput = null;
      });
};
updateEnemies = function (dt, demo = false) {
  const old = p;
  try {
    return coopBase.updateEnemies(dt, demo);
  } finally {
    if (coop.running) coopSwitch(old);
  }
};
updateBoss = function (dt) {
  if (coop.running && boss) return coopWith(coopNearest(boss), () => coopBase.updateBoss(dt));
  return coopBase.updateBoss(dt);
};
updateItems = function (dt) {
  if (!coop.running) return coopBase.updateItems(dt);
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
};
updateExpansion = function (dt) {
  coopBase.updateExpansion(dt);
  if (!coop.running) return;
  for (const q of coop.players)
    if (q !== p && q.connected && q.vehicle)
      coopWith(q, () => {
        if (!dv('vehicle.freezeTimer', false)) p.vehicle.ttl = Math.max(0, p.vehicle.ttl - dt);
        p.vehicle.flash = Math.max(0, p.vehicle.flash - dt);
        if (p.vehicle.ttl <= 0) coopBase.leaveVehicle(true);
      });
};
hitPlayer = function (amount = 25) {
  if (coop.running && (!p.connected || state.lives <= 0)) return;
  const lives = state.lives;
  coopBase.hitPlayer(amount);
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
};
useNuke = function (fromPickup = false) {
  if (coop.running && coop.role === 'client') return coopAction('bomb');
  return coopBase.useNuke(fromPickup);
};
leaveVehicle = function (destroyed = false) {
  if (coop.running && coop.role === 'client') return coopAction('exitVehicle');
  return coopBase.leaveVehicle(destroyed);
};
addScore = function (n) {
  const before = state.extraAt,
    oldLives = state.lives;
  coopBase.addScore(n);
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
};
placeAtEntry = function (side) {
  if (!coop.running) return coopBase.placeAtEntry(side);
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
      coopBase.placeAtEntry(side);
      const offset = (i - (group.length - 1) / 2) * 32;
      if (side % 2 === 0) p.x += offset;
      else p.y += offset;
    });
};
startBoss = function () {
  coopBase.startBoss();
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
};
checkDoors = function (dt) {
  if (!coop.running) return coopBase.checkDoors(dt);
  if (coop.role !== 'host') return;
  circuit.doorLock = Math.max(0, circuit.doorLock - dt);
  if (circuit.doorLock > 0) return;
  const all = coop.players.filter((q) => q.connected && coopLife(q) > 0);
  if (!all.length || all.some((q) => q.deadT > 0)) return;
  const side = coopAtDoor(all[0]);
  if (side === null || !all.every((q) => coopAtDoor(q) === side)) return;
  const port = portalList().find((q) => q.side === side);
  if (port) coopWith(all[0], () => coopBase.transition(port.to, side));
};
chooseSponsorGift = function (gift) {
  return coopBase.chooseSponsorGift(gift);
};
continueGame = function () {
  if (coop.running && coop.role === 'client') return;
  if (!coop.running) return coopBase.continueGame();
  if (state.mode !== 'end' || state.win || state.continues <= 0) return;
  coopBase.continueGame();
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
        if (isHalo()) {
          hPlayerInit(p, true);
          Object.assign(p, hSafe(p.x, p.y, p.r));
        }
      });
  coopSave();
  coopBroadcast(coopSnapshot());
};
startGame = function () {
  if (coop.running) {
    if (coop.role === 'host') coopReturnLobby();
    return;
  }
  if (coop.role !== 'solo') return;
  return coopBase.startGame();
};
endRun = function (won) {
  coopBase.endRun(won);
  if (coop.running && coop.role === 'host') {
    coopSave();
    coopBroadcast(coopSnapshot());
    $('againBtn').textContent = 'RETURN TEAM TO LOBBY';
  }
};
openMap = function () {
  if (coop.running && coop.role === 'client') {
    if (state.mode === 'map') {
      closeMap();
      return;
    }
    if (!['play', 'pause'].includes(state.mode)) return;
    coop.localMenu = 'map';
  }
  coopBase.openMap();
  if (coop.running) {
    const note = document.querySelector('.map-instruction');
    note.textContent =
      coop.role === 'host'
        ? 'The whole team is paused. All survivors must use the same door to travel. Q or Escape closes the map.'
        : 'Combat continues while this map is open. Return to the arena to move. All survivors must use the same exit.';
  }
};
closeMap = function () {
  if (coop.running && coop.role === 'client') coop.localMenu = mapReturn === 'pause' ? 'pause' : null;
  coopBase.closeMap();
};
pauseGame = function () {
  if (coop.running && coop.role === 'client') {
    if (state.mode !== 'play') return;
    coop.localMenu = 'pause';
  }
  coopBase.pauseGame();
  if (coop.running) {
    $('pauseHeading').textContent = coop.role === 'host' ? 'TEAM PAUSED' : 'SETTINGS';
    $('pauseNote').textContent =
      coop.role === 'host'
        ? 'The whole team is paused. Keep this tab open.'
        : 'The game is still live. Your player can be hit while this menu is open.';
    $('restartBtn').hidden = coop.role === 'client';
    $('coopLeaveGame').hidden = false;
  }
};
resumeGame = function () {
  if (coop.running && coop.role === 'client') coop.localMenu = null;
  coopBase.resumeGame();
};
openHow = function () {
  if (coop.running && coop.role === 'client') coop.localMenu = 'help';
  coopBase.openHow();
};
closeHow = function () {
  if (coop.running && coop.role === 'client') coop.localMenu = howReturn === 'pause' ? 'pause' : null;
  coopBase.closeHow();
};
updateHUD = function (force = false) {
  coopBase.updateHUD(force);
  coopUpdateTeam();
};
const coopSay = audio.say.bind(audio),
  coopSound = audio.play.bind(audio),
  coopStopVoice = audio.stopVoice.bind(audio);
let coopSoundAt = {};
audio.say = function (name, force = false) {
  coopEvent('voice', { name, force });
  return coopSay(name, force);
};
audio.play = function (name) {
  if (coop.running && coop.role === 'host') {
    const now = performance.now();
    if (now - (coopSoundAt[name] || 0) > 65) {
      coopSoundAt[name] = now;
      coopEvent('sound', { name });
    }
  }
  return coopSound(name);
};
audio.stopVoice = function () {
  coopEvent('stopVoice', {});
  return coopStopVoice();
};
