import { C, TAU } from '../core/constants.js';
import { $, canvas, ctx } from '../core/dom.js';
import { X_IDS, inkLeave, isPaint, isX, xData } from '../rooms/experiment/x-rooms-1.js';
import { xInit } from '../rooms/experiment/x-rooms-2.js';
import { xStep } from '../rooms/experiment/x-rooms-3.js';
import { gInit, gStart, isGauntlet } from '../rooms/gauntlet/gauntlet-1.js';
import { gStep } from '../rooms/gauntlet/gauntlet-2.js';
import { isGeoRoom, resetGeometry } from '../rooms/geometry/geometry-1.js';
import { hInit, hLeave, hStart, isHalo } from '../rooms/halo/halo-1.js';
import { hStep } from '../rooms/halo/halo-4.js';
import { isRobotron, rInit, rStart, rStep } from '../rooms/robotron/robotron-1.js';
import { isTilt, tInit, tStart, tStep } from '../rooms/tilt/tilt-1.js';
import { doors } from '../content/doors.js';
import { ENCOUNTERS } from '../content/encounters.js';
import { clamp, coop, money, rnd, settings } from './010-core.js';
import { TUNING } from './015-tuning.js';
import { clearArena, pres, setMode, setPhase, world } from './018-state.js';
import { audio } from './020-audio.js';
import { floorCanvas, line, makeFloor, pxText, rect, ring } from './030-font-sprites-prizes.js';
import { CLEAR_IDLE_REPEAT_SECONDS, CLEAR_IDLE_SECONDS, themePerkTransition } from './040-weapons-perks.js';
import { announce, clearInputs, setOverlay, upright, view } from './080-camera-combat-a.js';
import { startVault, startWave } from './085-camera-combat-b.js';
import { spawnPickup } from './090-pickups-damage.js';
import { hostileCount } from './100-circuit.js';
import { arcadeShowRules } from './110-secrets-arcade-stage.js';
import { ROOMS } from './160-rooms-blueprints-1.js';
import { SECRETS, clueStatus, roomDef, roomRecord, roomSpawnPlan } from './165-rooms-blueprints-b.js';
import { checkSecret, portalList } from './170-rooms-blueprints-2.js';
import { drawVehicle } from './210-update.js';
import { updateHUD } from './230-render-hud.js';
import { recordTeamSet } from './280-records.js';
import { addScore, checkDoors, closeMap, placeAtEntry } from './290-coop-sim.js';
import { dev, dv } from './415-dev-tools-b.js';
import { devTourEntered } from './420-dev-tools-2.js';
import { endRun, startBoss } from './450-dev-wrap.js';
import { adaptive, adaptiveExitPoint } from './460-adaptive-geometry.js';
import { CIRCUIT_ROUTE, circuitMain } from './480-view-route.js';
import { menuMapDetails } from './530-contestant-pass-1.js';
export function enterCircuitRoom(id, entrySide = 2) {
  if (id === 'finish') {
    endRun(true);
    return;
  }
  world.state.roomBriefing = null;
  if (world.state.entrance) world.state.entrance.active = false;
  const from = world.circuit.current,
    cfg = roomDef(id),
    record = roomRecord(id),
    returning = record.cleared;
  if (isHalo() && id !== 'halo') hLeave();
  if (isPaint() && id !== 'paint') inkLeave();
  if (!X_IDS.includes(id)) world.state.experiment = null;
  world.circuit.current = id;
  themePerkTransition(from, id);
  for (const q of coop.running ? coop.players : [world.p]) {
    q.hPickupSpot = null;
  }
  resetGeometry(cfg.theme === 'geometry');
  world.state.encounter = null;
  world.circuit.entry = entrySide;
  world.circuit.hazardT = 4;
  world.circuit.path.push(id);
  world.circuit.edges.push([from, id]);
  if (SECRETS[id]) {
    roomRecord(cfg.parent).secretVisited = true;
    recordTeamSet('secrets', id);
  }
  record.visited = true;
  world.state.phaseT = 0;
  world.state.round = (cfg.tier || ROOMS[cfg.parent]?.tier || 1) - 1;
  clearArena();
  clearInputs();
  makeFloor(cfg.theme);
  paintRoomFloor();
  placeAtEntry(entrySide);
  if (cfg.theme === 'gauntlet' && returning) gInit(true);
  if (cfg.theme === 'tilt' && returning) tInit(true);
  if (cfg.theme === 'robotron' && returning) rInit(true);
  if (cfg.theme === 'halo' && returning) hInit(true);
  if (cfg.kind === 'experiment' && returning) xInit(true);
  doors.forEach((d) => {
    d.timer = 0;
    d.warn = 0;
    d.open = 0;
  });
  if (returning) {
    world.state.giftChosen = record.gift;
    setPhase(id === 'house' ? 'victoryExit' : id === 'vault' ? 'bonusEnd' : SECRETS[id] ? 'secretExit' : 'exit');
    announce('BACK TO ' + cfg.short, 'Use the north door to continue.', '', 2, 'NORTH TO CONTINUE / Q FOR MAP');
  } else if (cfg.kind === 'experiment') xInit();
  else if (cfg.kind === 'halo') hStart();
  else if (cfg.kind === 'robotron') rStart();
  else if (cfg.kind === 'tilt') tStart();
  else if (cfg.kind === 'gauntlet') gStart();
  else if (cfg.kind === 'bonus') startVault();
  else if (cfg.kind === 'boss') startBoss();
  else if (cfg.kind === 'secretBonus' || cfg.kind === 'lounge') startSecretPrizes();
  else startWave(world.state.round);
  if (!returning) arcadeShowRules(id);
  if (dev.active && dev.tour?.active) devTourEntered(id);
  updateHUD(true);
}
export function finishRoom(pl = world.p) {
  const rec = roomRecord();
  if (rec.cleared) return;
  rec.cleared = true;
  world.circuit.roomsCleared++;
  recordTeamSet('rooms', world.circuit.current, pl);
  checkSecret(pl);
}
export function finishPrizeRoom() {
  if (world.state.phase !== 'bonus' && world.state.phase !== 'secretBonus') return;
  const isMain = world.circuit.current === 'vault',
    perfect = world.pickups.length === 0;
  if (isMain) {
    roomRecord().vaultPerfect = perfect;
    roomRecord().vaultSecondsLeft = world.state.bonusT;
  }
  audio.stopVoice();
  world.state.bonusPerfect = perfect;
  setPhase(isMain ? 'bonusEnd' : 'secretExit');
  world.state.phaseT = 0;
  world.circuit.doorLock = 0.6;
  if (perfect) {
    addScore(10000);
    world.state.bonusValue += 10000;
  }
  world.pickups = [];
  finishRoom();
  announce(
    perfect ? 'CLEAN SWEEP!' : 'TIME IS MONEY',
    money(world.state.bonusValue) + ' collected. Leave through a door.',
    'prize',
    2.6,
    'THE TIMER DOES NOT MOVE YOU / USE A DOOR',
  );
}
export function startSecretPrizes() {
  const cfg = roomDef();
  setPhase(cfg.kind === 'lounge' ? 'secretExit' : 'secretBonus');
  world.state.phaseT = 0;
  world.state.bonusT = dv(
    'room.' + world.circuit.current + '.bonus',
    TUNING['room.' + world.circuit.current + '.bonus'] ?? TUNING['room.goldroom.bonus'],
  );
  world.state.bonusValue = 0;
  world.state.lastCount = 4;
  world.state.tenSecondCalled = false;
  const count = cfg.kind === 'lounge' ? 18 : 40;
  for (let i = 0; i < count; i++) {
    const cols = cfg.kind === 'lounge' ? 6 : 10;
    spawnPickup(
      cfg.kind === 'lounge' ? 'gift' : 'gold',
      170 + (i % cols) * (620 / (cols - 1)),
      153 + Math.floor(i / cols) * 77,
      9999,
    );
  }
  if (world.circuit.current === 'sanctuary' || world.circuit.current === 'reclaimer') {
    spawnPickup('heart', 380, 410, 9999);
    spawnPickup('invulnerability', 480, 410, 9999);
    spawnPickup('shield', 580, 410, 9999);
  }
  if (cfg.kind === 'lounge') finishRoom();
  announce(
    cfg.name,
    cfg.challenge,
    'prize',
    2.8,
    cfg.kind === 'lounge' ? 'YOUR PRIZES / LEAVE WHEN READY' : '12 SECONDS / HIDDEN GOLD RESERVE',
  );
}
export function exitIdleAllowed() {
  return (
    world.state.mode === 'play' &&
    world.p.lives > 0 &&
    world.p.deadT <= 0 &&
    !document.hidden &&
    ['intermission', 'exit', 'secretExit', 'victoryExit', 'bonusEnd'].includes(world.state.phase) &&
    hostileCount() === 0
  );
}
export function exitIdlePrompt() {
  return world.state.phase === 'intermission' && !world.state.giftChosen
    ? 'Go! Take one sponsor gift. Then use an open door.'
    : 'Go! Take any remaining power-ups. Then use an open door.';
}
export function updateExitIdle(dt) {
  if (!exitIdleAllowed()) {
    world.state.exitIdle = null;
    return;
  }
  let idle = world.state.exitIdle;
  if (!idle || idle.room !== world.circuit.current || idle.phase !== world.state.phase) {
    world.state.exitIdle = {
      room: world.circuit.current,
      phase: world.state.phase,
      x: world.p.x,
      y: world.p.y,
      prizes: world.state.prizes,
      elapsed: 0,
      next: CLEAR_IDLE_SECONDS,
    };
    return;
  }
  // Count actual movement, not held fire or a button pressed against a wall.
  if (Math.hypot(world.p.x - idle.x, world.p.y - idle.y) > 0.5 || world.state.prizes !== idle.prizes) {
    idle.x = world.p.x;
    idle.y = world.p.y;
    idle.prizes = world.state.prizes;
    idle.elapsed = 0;
    idle.next = CLEAR_IDLE_SECONDS;
    audio.voiceQueue = audio.voiceQueue.filter((q) => q.name !== 'idleGo');
    return;
  }
  idle.elapsed += dt;
  if (idle.elapsed >= idle.next) {
    // Retry a busy announcer after one second; never build a reminder queue.
    const called = audio.say('idleGo');
    if (called || settings.muted || settings.announcerVolume <= 0) {
      idle.next = idle.elapsed + CLEAR_IDLE_REPEAT_SECONDS;
      if (!called) {
        world.state.caption = exitIdlePrompt();
        world.state.captionT = 4;
        $('a11yStatus').textContent = world.state.caption;
      }
    } else idle.next = idle.elapsed + 1;
  }
}
export function updateCircuit(dt) {
  if (!world.circuit || world.state.mode !== 'play') return;
  const cfg = roomDef(),
    rec = roomRecord();
  if (!rec.cleared && ['combat', 'boss'].includes(world.state.phase) && (!isX() || xData().ready <= 0)) rec.time += dt;
  if (world.state.phase === 'combat' && cfg.hazard && dv('spawn.hazards')) {
    world.circuit.hazardT -= dt;
    if (world.circuit.hazardT <= 0) {
      const heat = cfg.hazard === 'heat';
      for (let i = 0; i < (heat ? 3 : 2); i++)
        world.hazards.push({
          x: heat ? [240, 480, 720][i] : clamp(world.p.x + rnd(-95, 95), 150, 810),
          y: heat ? (Math.floor(rec.time / 5) % 2 ? 185 : 375) : clamp(world.p.y + rnd(-65, 65), 135, 421),
          r: heat ? 48 : 35,
          t: 1.65,
          max: 1.65,
          dead: false,
        });
      audio.play('warning');
      world.circuit.hazardT = dv(
        'room.' + world.circuit.current + '.hazard',
        roomSpawnPlan()?.hazardInterval ?? (heat ? 5.2 : 6.8),
      );
    }
  }
  if (isX()) xStep(dt);
  if (isHalo()) hStep(dt);
  if (isRobotron()) rStep(dt);
  if (isTilt()) tStep(dt);
  if (isGauntlet()) gStep(dt);
  checkSecret();
  checkDoors(dt);
  updateExitIdle(dt);
}
export function openMapLocal() {
  if (!['play', 'pause', 'title', 'map'].includes(world.state.mode)) return;
  if (world.state.mode === 'map') {
    closeMap();
    return;
  }
  pres.mapReturn = world.state.mode;
  pres.mapSelection = circuitMain(world.circuit.current) || 'money';
  setMode('map');
  clearInputs();
  audio.stopVoice();
  setOverlay('mapOverlay');
  drawCircuitMap();
  $('mapClose').focus({ preventScroll: true });
}
export function closeMapLocal() {
  if (world.state.mode !== 'map') return;
  setMode(pres.mapReturn);
  clearInputs();
  setOverlay(pres.mapReturn === 'pause' ? 'pauseOverlay' : pres.mapReturn === 'title' ? 'titleOverlay' : null);
  if (pres.mapReturn === 'play') {
    audio.init();
    canvas.focus({ preventScroll: true });
  } else $(pres.mapReturn === 'title' ? 'startBtn' : 'pauseMap').focus({ preventScroll: true });
  updateHUD(true);
}
export function escapeHTML(text) {
  return String(text).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
}
export function drawCircuitMap() {
  const cols = view.w <= 480 ? 2 : 3,
    cell = cols === 2 ? 180 : 220,
    width = cols * cell,
    rowHeight = 96;
  const positions = CIRCUIT_ROUTE.map((id, i) => {
    const row = Math.floor(i / cols),
      col = row % 2 ? cols - 1 - (i % cols) : i % cols;
    return { id, x: cell * (col + 0.5), y: 40 + row * rowHeight };
  });
  const svg = $('circuitSvg');
  svg.setAttribute('viewBox', '0 0 ' + width + ' ' + (Math.ceil(positions.length / cols) * rowHeight - 16));
  svg.classList.add('compact-map');
  svg.setAttribute(
    'aria-label',
    'One route through nine normal levels. Select a level for its rules and optional secret requirement.',
  );
  $('mapHeading').textContent = 'CIRCUIT / 9 LEVELS';
  let edges = '',
    nodes = '';
  positions.forEach((q, i) => {
    const cfg = ROOMS[q.id],
      rec = roomRecord(q.id),
      next = positions[i + 1],
      active = world.circuit.path.length > 0 && q.id === circuitMain(world.circuit.current),
      half = cell * 0.43;
    if (next) {
      const used = world.circuit.edges.some((e) => e[0] === q.id && e[1] === next.id),
        vertical = q.x === next.x,
        dir = next.x > q.x ? 1 : -1;
      const x1 = vertical ? q.x : q.x + dir * half,
        y1 = vertical ? q.y + 27 : q.y,
        x2 = vertical ? next.x : next.x - dir * (half + 5),
        y2 = vertical ? next.y - 32 : next.y;
      edges +=
        '<path data-from="' +
        q.id +
        '" data-to="' +
        next.id +
        '" d="M ' +
        x1 +
        ' ' +
        y1 +
        ' L ' +
        x2 +
        ' ' +
        y2 +
        '" class="map-link ' +
        (used ? 'used' : '') +
        '" marker-end="url(#routeArrow)"/>';
    }
    const status = active
      ? SECRETS[world.circuit.current]
        ? 'IN SECRET ROOM'
        : 'YOU ARE HERE'
      : rec.cleared
        ? 'CLEARED'
        : rec.visited
          ? 'VISITED'
          : 'LEVEL ' + (i + 1);
    const secret = !cfg.secret
      ? 'NO SECRET'
      : rec.secretVisited
        ? 'SECRET VISITED'
        : rec.secretUnlocked
          ? 'SECRET OPEN'
          : clueStatus(q.id) === 'MISSED THIS RUN'
            ? 'SECRET MISSED'
            : 'SECRET LOCKED';
    nodes +=
      '<g tabindex="0" role="button" data-room="' +
      q.id +
      '" aria-label="' +
      escapeHTML(i + 1 + '. ' + cfg.name + '. ' + status + '. ' + secret) +
      '" class="map-node ' +
      (active ? 'current ' : '') +
      (pres.mapSelection === q.id ? 'selected' : '') +
      '"><rect x="' +
      (q.x - half) +
      '" y="' +
      (q.y - 27) +
      '" width="' +
      half * 2 +
      '" height="54" rx="4"/><text class="map-name" x="' +
      q.x +
      '" y="' +
      (q.y - 5) +
      '" text-anchor="middle">' +
      escapeHTML(i + 1 + '. ' + cfg.short) +
      '</text><text class="map-status" x="' +
      (q.x - 5) +
      '" y="' +
      (q.y + 15) +
      '" text-anchor="middle">' +
      status +
      '</text>';
    if (cfg.secret)
      nodes +=
        '<path class="secret-dot ' +
        (rec.secretUnlocked ? 'open' : '') +
        '" d="M ' +
        (q.x + half - 14) +
        ' ' +
        (q.y + 4) +
        ' l 6 6 l -6 6 l -6 -6 Z"><title>' +
        escapeHTML(SECRETS[cfg.secret].name + ' / ' + secret) +
        '</title></path>';
    nodes += '</g>';
  });
  svg.innerHTML =
    '<defs><marker id="routeArrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#89a7ad"/></marker></defs>' +
    edges +
    nodes;
  const cleared = CIRCUIT_ROUTE.filter((id) => world.circuit.records[id]?.cleared).length,
    secrets = CIRCUIT_ROUTE.filter((id) => world.circuit.records[id]?.secretVisited).length;
  $('circuitTrail').textContent =
    world.circuit.path.length && circuitMain(world.circuit.current)
      ? 'LEVEL ' +
        (CIRCUIT_ROUTE.indexOf(circuitMain(world.circuit.current)) + 1) +
        ' OF 9 · ' +
        cleared +
        '/9 CLEARED · ' +
        secrets +
        ' SECRETS VISITED'
      : 'ONE ROUTE · 9 NORMAL LEVELS · 9 OPTIONAL SECRETS';
  updateMapDetail();
  menuMapDetails();
}
export function updateMapDetail() {
  const id = circuitMain(pres.mapSelection) || 'money',
    cfg = ROOMS[id],
    r = roomRecord(id),
    secret = SECRETS[cfg.secret];
  const status = r.secretVisited
    ? 'VISITED'
    : r.secretUnlocked
      ? 'UNLOCKED · WEST PURPLE DOOR'
      : r.visited
        ? clueStatus(id)
        : 'LOCKED · MEET THE REQUIREMENT';
  $('mapDetail').innerHTML =
    '<div class="map-room-title">' +
    (CIRCUIT_ROUTE.indexOf(id) + 1) +
    '. ' +
    cfg.name +
    '</div><p>' +
    cfg.challenge +
    '</p><p class="map-spawn">' +
    cfg.spawn +
    '</p>' +
    (ENCOUNTERS[id]
      ? '<p class="small-print">' +
        ENCOUNTERS[id].seconds +
        ' seconds of arrivals. Then clear the remaining enemies.</p>'
      : '') +
    (secret
      ? '<div class="map-secret"><strong>OPTIONAL SECRET: ' +
        escapeHTML(secret.name) +
        '</strong><span>' +
        escapeHTML(cfg.clue) +
        '</span><span>Finish without losing a life, using a wipe or continuing. Meet the room requirement to open its west purple door.</span><span>Return here after the secret, then take the north door to continue the circuit.</span><span class="secret-state">' +
        escapeHTML(status) +
        '</span></div>'
      : '');
}

export function selectMapRoom(id) {
  if (CIRCUIT_ROUTE.includes(id)) {
    const fromNode = document.activeElement?.matches('[data-room]');
    pres.mapSelection = id;
    drawCircuitMap();
    if (fromNode) document.querySelector('#circuitSvg [data-room="' + id + '"]')?.focus({ preventScroll: true });
    if (view.w <= 700)
      $('mapDetail').scrollIntoView({
        block: 'start',
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      });
  }
}
export function paintRoomFloor() {
  if (!world.circuit || isGeoRoom() || isGauntlet() || isTilt() || isRobotron()) return;
  const cfg = roomDef(),
    g = floorCanvas.getContext('2d'),
    col = cfg.color || ROOMS[cfg.parent]?.color || C.cyan;
  // Floor marks are paint, not hidden collision walls.
  g.save();
  g.globalAlpha = 0.12;
  rect(60, 67, 840, 423, col, g);
  g.globalAlpha = 0.45;
  if (['motor', 'rotor'].includes(cfg.theme)) {
    for (const x of [240, 480, 720]) {
      g.strokeStyle = col;
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(x, 277, 64, 64, 0, 0, TAU);
      g.stroke();
      pxText(cfg.theme === 'rotor' ? 'H' : 'P', x, 260, 4, col, 'center', false, g);
    }
    for (let y = 110; y < 470; y += 40) {
      rect(388, y, 3, 18, col, g);
      rect(570, y, 3, 18, col, g);
    }
  } else if (cfg.theme === 'cross') {
    for (let x = 130; x < 840; x += 48) {
      rect(x, 190, 22, 2, col, g);
      rect(x, 368, 22, 2, col, g);
    }
    for (let y = 120; y < 450; y += 38) {
      rect(327, y, 2, 18, col, g);
      rect(630, y, 2, 18, col, g);
    }
  } else if (cfg.theme === 'furnace') {
    for (const x of [240, 480, 720])
      for (const y of [185, 375]) {
        rect(x - 38, y - 20, 76, 40, '#0c1720', g);
        for (let n = 0; n < 8; n++) rect(x - 32 + n * 9, y - 17, 4, 34, '#ad704d', g);
      }
  } else if (cfg.theme === 'zombie' || cfg.theme === 'cold') {
    for (let i = 0; i < 12; i++) {
      const x = 140 + (i % 6) * 135,
        y = 165 + Math.floor(i / 6) * 215;
      rect(x - 20, y - 10, 40, 20, '#91a879', g);
      rect(x - 4, y - 16, 8, 32, '#596c55', g);
    }
  } else if (cfg.theme === 'last') {
    for (const x of [160, 720]) for (let n = 0; n < 12; n++) rect(x + n * 6, 123 + n * 2, 5, 3, col, g);
  }
  g.globalAlpha = 1;
  rect(88, 86, 220, 19, '#14202bea', g);
  pxText(cfg.short, 198, 92, 1, col, 'center', false, g);
  g.restore();
}
export function drawCircuitWorld() {
  if (world.state.mode === 'title') return;
  for (const wr of world.abandonedRides) {
    if (wr.room !== world.circuit.current) continue;
    upright(wr.x, wr.y, () => {
      ctx.globalAlpha = 0.55;
      drawVehicle(wr, false);
      ctx.globalAlpha = 1;
      pxText(Math.ceil(wr.ttl) + 'S', wr.x, wr.y - 43, 1, C.gold, 'center');
    });
  }
  for (const port of portalList()) {
    const side = port.side,
      col = port.kind === 'secret' ? '#d2a2ef' : C.cyan;
    const q = adaptive.kind
      ? adaptiveExitPoint(side)
      : [
          { x: 480, y: 92 },
          { x: 859, y: 280 },
          { x: 480, y: 463 },
          { x: 99, y: 280 },
        ][side];
    ctx.globalAlpha = 0.13 + 0.05 * Math.sin(pres.clock * 4);
    ring(q.x, q.y, 22, col, 9);
    ctx.globalAlpha = 1;
    const dx = [0, 1, 0, -1][side],
      dy = [-1, 0, 1, 0][side];
    const x = q.x - dx * 8,
      y = q.y - dy * 8;
    line(x - dx * 8 - dy * 6, y - dy * 8 + dx * 6, x + dx * 3, y + dy * 3, col, 3);
    line(x - dx * 8 + dy * 6, y - dy * 8 - dx * 6, x + dx * 3, y + dy * 3, col, 3);
  }
}
