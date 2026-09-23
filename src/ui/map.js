import { $, canvas } from '../core/dom.js';
import { escapeHTML } from '../core/math.js';
import { ENCOUNTERS } from '../content/encounters.js';
import { audio } from '../audio/audio.js';
import { CIRCUIT_ROUTE, circuitMain } from '../game/480-view-route.js';
import { menuMapDetails } from '../game/530-contestant-pass-1.js';
import { clearInputs } from '../input/keys.js';
import { closeMap } from '../net/dispatch.js';
import { view } from '../render/camera.js';
import { updateHUD } from '../render/hud.js';
import { roomRecord } from '../sim/circuit.js';
import { ROOMS } from '../sim/rooms.js';
import { SECRETS, clueStatus } from '../sim/secrets.js';
import { setMode, world } from '../sim/state.js';
import { setOverlay } from './overlays.js';
import { pres } from './state.js';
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
    secret = SECRETS[/** @type {string} */ (cfg.secret)];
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
/** @param {string} id */
export function selectMapRoom(id) {
  if (CIRCUIT_ROUTE.includes(id)) {
    const fromNode = document.activeElement?.matches('[data-room]');
    pres.mapSelection = id;
    drawCircuitMap();
    if (fromNode)
      /** @type {HTMLElement | null} */ (document.querySelector('#circuitSvg [data-room="' + id + '"]'))?.focus({
        preventScroll: true,
      });
    if (view.w <= 700)
      $('mapDetail').scrollIntoView({
        block: 'start',
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      });
  }
}
