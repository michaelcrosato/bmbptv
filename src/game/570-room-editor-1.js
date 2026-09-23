import { STEP, TAU } from '../core/constants.js';
import { $, canvas } from '../core/dom.js';
import { clamp, escapeHTML } from '../core/math.js';
import { STORAGE } from '../core/storage.js';
import { ENEMY_SPECS } from '../content/enemies.js';
import { WEAPONS } from '../content/weapons.js';
import { audio } from '../audio/audio.js';
import { flightStart } from '../dev/flight-recorder.js';
import {
  ROOM_BLUEPRINTS,
  ROOM_EDITOR_ARENAS,
  ROOM_EDITOR_BOUNDS,
  ROOM_EDITOR_ENEMIES,
  roomEditor,
} from '../editor/blueprints.js';
import { recordCheckpoint, recordUUID } from './280-records.js';
import { dev } from './415-dev-tools-b.js';
import { devDisable, devSessionAllowed, devStatus } from './420-dev-tools-2.js';
import { devDownload, devOptions } from './425-dev-tools-b.js';
import { menuConfirm, menuEl, menuOverlayFor, menuRestore, menuSnapshot, menuUI } from './520-menu.js';
import { roomEditorPreview, roomEditorRender } from './580-room-editor-2.js';
import { clearInputs } from '../input/keys.js';
import { pauseGame } from '../net/dispatch.js';
import { hudText, updateHUD } from '../render/hud.js';
import { render } from '../render/scene.js';
import { enterCircuitRoom } from '../sim/circuit.js';
import { hostileCount } from '../sim/encounters.js';
import { resetRun } from '../sim/run.js';
import { setMode, world } from '../sim/state.js';
import { update } from '../sim/step.js';
import { setOverlay } from '../ui/overlays.js';
import { pres } from '../ui/state.js';
// ROOM EDITOR / local authoring, shared spawn definitions, isolated playtests.
export function roomEditorClone(value) {
  return structuredClone(value);
}
export function roomEditorResetHistory() {
  roomEditor.undo = [];
  roomEditor.redo = [];
  roomEditor.historyKey = null;
  roomEditor.placed = -1;
  roomEditor.drag = null;
}
export function roomEditorRemember(key = null) {
  if (key && roomEditor.historyKey === key) return;
  roomEditor.undo.push(roomEditorClone(roomEditor.draft));
  if (roomEditor.undo.length > 100) roomEditor.undo.shift();
  roomEditor.redo = [];
  roomEditor.historyKey = key;
}
export function roomEditorHistory(redo = false) {
  const from = redo ? roomEditor.redo : roomEditor.undo,
    to = redo ? roomEditor.undo : roomEditor.redo;
  if (!from.length) return;
  const focus = document.activeElement?.id;
  to.push(roomEditorClone(roomEditor.draft));
  roomEditor.draft = from.pop();
  roomEditor.historyKey = null;
  roomEditor.drag = null;
  roomEditor.placed = Math.min(roomEditor.placed, roomEditor.draft.initialEnemies.length - 1);
  roomEditorRender();
  roomEditorStatus(redo ? 'Edit restored.' : 'Edit undone.');
  if (focus && $(focus) && !$(focus).disabled) $(focus).focus({ preventScroll: true });
}
export function roomEditorHistoryUI() {
  if ($('reUndo')) {
    $('reUndo').disabled = !roomEditor.undo.length;
    $('reRedo').disabled = !roomEditor.redo.length;
  }
}
export function roomEditorPosition(type, x, y, snap = false) {
  const r = ENEMY_SPECS[type][2],
    b = ROOM_EDITOR_BOUNDS,
    step = snap ? 20 : 1;
  return {
    x: clamp(Math.round(x / step) * step, b.l + r, b.r - r),
    y: clamp(Math.round(y / step) * step, b.t + r, b.b - r),
  };
}
export function roomEditorAddFormation(x = 480, y = 280) {
  const b = roomEditor.brush,
    p = roomEditor.draft,
    n = b.formation === 'single' ? 1 : b.count,
    gap = b.formation === 'single' ? 60 : b.spacing,
    cols = Math.ceil(Math.sqrt(n));
  if (!Number.isInteger(n) || n < 1 || n > 40 || !Number.isFinite(gap) || gap < 32 || gap > 160) {
    roomEditorStatus('Use 1–40 enemies and spacing between 32 and 160.');
    return;
  }
  if (p.initialEnemies.length + n > p.cap) {
    roomEditorStatus(
      'This formation exceeds the ' + p.cap + ' enemy cap. Raise Maximum active enemies in Spawning first.',
    );
    return;
  }
  const points = Array.from({ length: n }, (_, i) => {
    if (b.formation === 'row') return { x: (i - (n - 1) / 2) * gap, y: 0 };
    if (b.formation === 'column') return { x: 0, y: (i - (n - 1) / 2) * gap };
    if (b.formation === 'ring') {
      const a = (i * TAU) / n - Math.PI / 2,
        r = Math.max(gap, (n * gap) / TAU);
      return { x: Math.cos(a) * r, y: Math.sin(a) * r };
    }
    if (b.formation === 'grid')
      return {
        x: ((i % cols) - (cols - 1) / 2) * gap,
        y: (Math.floor(i / cols) - (Math.ceil(n / cols) - 1) / 2) * gap,
      };
    return { x: 0, y: 0 };
  });
  const r = ENEMY_SPECS[b.type][2],
    bounds = ROOM_EDITOR_BOUNDS,
    minX = Math.min(...points.map((q) => q.x)),
    maxX = Math.max(...points.map((q) => q.x)),
    minY = Math.min(...points.map((q) => q.y)),
    maxY = Math.max(...points.map((q) => q.y));
  if (maxX - minX > bounds.r - bounds.l - 2 * r || maxY - minY > bounds.b - bounds.t - 2 * r) {
    roomEditorStatus('The formation does not fit. Reduce its count or spacing.');
    return;
  }
  const center = roomEditorPosition(b.type, x, y, b.snap);
  center.x = clamp(center.x, bounds.l + r - minX, bounds.r - r - maxX);
  center.y = clamp(center.y, bounds.t + r - minY, bounds.b - r - maxY);
  roomEditorRemember();
  p.initialEnemies.push(
    ...points.map((q) => ({ type: b.type, ...roomEditorPosition(b.type, center.x + q.x, center.y + q.y), facing: 90 })),
  );
  roomEditor.placed = p.initialEnemies.length - 1;
  roomEditorSelection();
  roomEditorPreview();
  roomEditorStatus(n + ' starting enem' + (n === 1 ? 'y' : 'ies') + ' placed.');
}
export function roomEditorMovePlaced(x, y, key = null, snap = false) {
  const row = roomEditor.draft.initialEnemies[roomEditor.placed];
  if (!row) return;
  const pos = roomEditorPosition(row.type, x, y, snap);
  if (pos.x === row.x && pos.y === row.y) return;
  roomEditorRemember(key);
  Object.assign(row, pos);
  for (const axis of ['x', 'y']) {
    const field = $('re-initialEnemies-' + roomEditor.placed + '-' + axis);
    if (field) field.value = row[axis];
  }
  roomEditorPreview();
}
export function roomEditorPlacedAction(action) {
  const rows = roomEditor.draft.initialEnemies,
    index = roomEditor.placed,
    row = rows[index];
  if (action === 'clear') {
    if (!rows.length) return;
    roomEditorRemember();
    rows.length = 0;
    roomEditor.placed = -1;
  } else if (!row) return;
  else if (action === 'remove') {
    roomEditorRemember();
    rows.splice(index, 1);
    roomEditor.placed = Math.min(index, rows.length - 1);
  } else if (action === 'duplicate') {
    if (rows.length >= roomEditor.draft.cap) {
      roomEditorStatus('Raise Maximum active enemies in Spawning before duplicating.');
      return;
    }
    const b = ROOM_EDITOR_BOUNDS,
      r = ENEMY_SPECS[row.type][2];
    roomEditorRemember();
    rows.push({
      ...row,
      ...roomEditorPosition(
        row.type,
        row.x + (row.x + 20 > b.r - r ? -20 : 20),
        row.y + (row.y + 20 > b.b - r ? -20 : 20),
      ),
    });
    roomEditor.placed = rows.length - 1;
  }
  roomEditorSelection();
  roomEditorPreview();
  roomEditorStatus(
    action === 'clear'
      ? 'Starting layout cleared. Undo restores it.'
      : action === 'duplicate'
        ? 'Enemy duplicated.'
        : 'Enemy removed.',
  );
}
export function roomEditorSelection() {
  const i = roomEditor.placed,
    row = roomEditor.draft.initialEnemies[i],
    f = roomEditorField;
  if (!$('reSelectedFields')) return;
  $('reSelectedFields').innerHTML = row
    ? '<h3 class="re-section-title">Selected enemy ' +
      (i + 1) +
      '</h3><div class="re-grid">' +
      f('initialEnemies.' + i + '.type', 'Selected enemy type', 'select', ROOM_EDITOR_ENEMIES) +
      f('initialEnemies.' + i + '.facing', 'Facing (degrees clockwise)', 'number', null, 0, 360) +
      f('initialEnemies.' + i + '.x', 'X position', 'number', null, 12, 948) +
      f('initialEnemies.' + i + '.y', 'Y position', 'number', null, 22, 538) +
      '</div><div class="re-layout-actions"><button type="button" id="reDuplicatePlaced" data-re-placed="duplicate">Duplicate enemy</button><button type="button" id="reRemovePlaced" data-re-placed="remove">Remove enemy</button></div>'
    : '<p class="re-note">Click a marker or choose an enemy in the list to move it or edit its exact position and facing.</p>';
}
export function roomEditorMapMarkup(interactive = false) {
  const p = roomEditor.draft,
    colors = {
      grunt: '#ffab97',
      runner: '#f3d57b',
      gunner: '#c3a0ff',
      mine: '#ff84b5',
      zombie: '#87cfac',
      zrunner: '#65e5c4',
      zbrute: '#b8ce71',
      jeep: '#8bbfea',
      tank: '#93aacc',
      helicopter: '#e2ce97',
    },
    abbr = {
      grunt: 'G',
      runner: 'R',
      gunner: 'GN',
      mine: 'M',
      zombie: 'Z',
      zrunner: 'ZH',
      zbrute: 'ZB',
      jeep: 'J',
      tank: 'T',
      helicopter: 'H',
    };
  const active = new Set(p.mode === 'layout' ? [] : p.mode === 'schedule' ? p.waves.flatMap((w) => w.doors) : p.doors),
    start = [
      { x: 480, y: 113 },
      { x: 851, y: 280 },
      { x: 480, y: 445 },
      { x: 109, y: 280 },
    ][p.entry];
  let svg =
    '<rect x="12" y="22" width="936" height="516" rx="6" fill="#102731" stroke="' + p.color + '" stroke-width="3"/>';
  for (let x = 40; x < 940; x += 40) svg += '<path d="M' + x + ' 24V536" stroke="#29454e" stroke-width="1"/>';
  for (let y = 40; y < 530; y += 40) svg += '<path d="M14 ' + y + 'H946" stroke="#29454e" stroke-width="1"/>';
  svg += [
    [480, 30, 0],
    [940, 280, 90],
    [480, 530, 180],
    [20, 280, 270],
  ]
    .map(
      ([x, y, a], i) =>
        '<g transform="translate(' +
        x +
        ' ' +
        y +
        ') rotate(' +
        a +
        ')"><rect x="-44" y="-12" width="88" height="24" fill="' +
        (active.has(i) ? p.color : '#47616b') +
        '"/><text y="7" fill="#071920" font-size="20" text-anchor="middle">' +
        'NESW'[i] +
        '</text></g>',
    )
    .join('');
  if (start)
    svg +=
      '<circle cx="' +
      start.x +
      '" cy="' +
      start.y +
      '" r="26" fill="#f4da8322" stroke="#f4da83" stroke-dasharray="5 4"/><text x="' +
      start.x +
      '" y="' +
      (start.y + 6) +
      '" font-size="18" text-anchor="middle" fill="#ffe8a7">P</text>';
  svg +=
    '<g id="' +
    (interactive ? 'reLayoutMarkers' : 'rePreviewMarkers') +
    '">' +
    p.initialEnemies
      .map((row, i) => {
        if (!Number.isFinite(row.x) || !Number.isFinite(row.y)) return '';
        const selected = interactive && roomEditor.placed === i,
          a = ((row.facing || 0) * Math.PI) / 180;
        return (
          '<g ' +
          (interactive ? 'data-re-enemy="' + i + '"' : '') +
          ' transform="translate(' +
          row.x +
          ' ' +
          row.y +
          ')"' +
          (interactive ? ' style="cursor:grab"' : '') +
          '><title>' +
          escapeHTML(ROOM_EDITOR_ENEMIES[row.type]) +
          ' ' +
          (i + 1) +
          ' at ' +
          row.x +
          ', ' +
          row.y +
          '</title><circle r="27" fill="transparent"/><path d="M0 0L' +
          Math.cos(a) * 33 +
          ' ' +
          Math.sin(a) * 33 +
          '" stroke="' +
          (colors[row.type] || '#eee') +
          '" stroke-width="3"/><circle r="' +
          Math.max(15, ENEMY_SPECS[row.type]?.[2] || 15) +
          '" fill="' +
          (colors[row.type] || '#eee') +
          '" stroke="' +
          (selected ? '#fff' : '#071920') +
          '" stroke-width="' +
          (selected ? 5 : 2) +
          '"/><text y="5" text-anchor="middle" fill="#071920" font-size="14" font-weight="bold">' +
          (abbr[row.type] || '?') +
          '</text></g>'
        );
      })
      .join('') +
    '</g>';
  return svg;
}
export function roomEditorLayoutRender() {
  const b = roomEditor.brush;
  $('reLayoutPanel').innerHTML =
    '<div class="re-layout-heading"><h3 class="re-section-title">Starting enemies</h3><span id="rePlacedCount" class="re-badge"></span></div><p class="re-note">Place enemies that are already in the arena when you enter. Drag a marker to move it. They count toward the active cap. Use “Starting enemies only” in Spawning for a room with no later arrivals.</p><div class="re-brush-grid"><label class="re-field"><span>Canvas tool</span><select id="reLayoutTool" data-re-brush="tool">' +
    devOptions({ place: 'Place enemies', select: 'Select / move', erase: 'Erase enemies' }, b.tool) +
    '</select></label><label class="re-field"><span>Enemy to place</span><select id="reBrushEnemy" data-re-brush="type">' +
    devOptions(ROOM_EDITOR_ENEMIES, b.type) +
    '</select></label><label class="re-field"><span>Formation</span><select id="reFormation" data-re-brush="formation">' +
    devOptions(
      { single: 'Single enemy', row: 'Horizontal line', column: 'Vertical line', grid: 'Grid', ring: 'Ring' },
      b.formation,
    ) +
    '</select></label><label class="re-field"><span>Formation count</span><input id="reFormationCount" type="number" min="1" max="40" step="1" data-re-brush="count" value="' +
    b.count +
    '"></label><label class="re-field"><span>Spacing</span><input id="reFormationSpacing" type="number" min="32" max="160" step="1" data-re-brush="spacing" value="' +
    b.spacing +
    '"></label><label class="re-check"><input id="reSnap" type="checkbox" data-re-brush="snap" ' +
    (b.snap ? 'checked' : '') +
    '>Snap to 20-unit grid</label></div><div class="re-layout-actions"><button type="button" id="rePlaceCenter">Place at center</button><button type="button" id="reClearLayout" data-re-placed="clear">Clear layout</button><button type="button" id="reInspectStart">Inspect start</button></div><svg id="reLayout" viewBox="0 0 960 560" tabindex="0" role="img" aria-label="Starting enemy layout" aria-describedby="reLayoutHelp"></svg><p id="reLayoutHelp" class="re-note">P marks the player entry. Select an enemy, then use arrow keys on the canvas to move it (Shift: 1 unit). Delete removes it; Ctrl/Cmd+D duplicates it. Facing: 0° right, 90° down.</p><p id="reLayoutWarning" class="re-layout-warning" role="status"></p><label class="re-field"><span>Select a placed enemy</span><select id="rePlacedList"></select></label><div id="reSelectedFields"></div>';
  const panel = $('reLayoutPanel'),
    columns = menuEl('div', 're-layout-columns'),
    map = menuEl('div', 're-layout-map'),
    controls = menuEl('div', 're-layout-controls');
  map.append($('reLayout'), $('reLayoutHelp'), $('reLayoutWarning'));
  controls.append(
    panel.querySelector('.re-brush-grid'),
    panel.querySelector('.re-layout-actions'),
    $('rePlacedList').parentElement,
    $('reSelectedFields'),
  );
  columns.append(map, controls);
  panel.append(columns);
  roomEditorSelection();
}
export function roomEditorLayoutPreview() {
  const p = roomEditor.draft,
    rows = p.initialEnemies;
  if (!$('reLayout')) return;
  $('reLayout').innerHTML = roomEditorMapMarkup(true);
  $('rePlacedCount').textContent = rows.length + ' / ' + p.cap + ' placed';
  $('rePlacedList').innerHTML =
    '<option value="-1">Select an enemy…</option>' +
    rows
      .map(
        (row, i) =>
          '<option value="' +
          i +
          '">' +
          (i + 1) +
          '. ' +
          escapeHTML(ROOM_EDITOR_ENEMIES[row.type]) +
          ' · ' +
          row.x +
          ', ' +
          row.y +
          '</option>',
      )
      .join('');
  $('rePlacedList').value = String(roomEditor.placed);
  $('reClearLayout').disabled = !rows.length;
  $('reFormationCount').disabled = roomEditor.brush.formation === 'single';
  $('reFormationSpacing').disabled = roomEditor.brush.formation === 'single';
  $('reInspectStart').disabled = $('rePlay').disabled;
  const start = [
      { x: 480, y: 113 },
      { x: 851, y: 280 },
      { x: 480, y: 445 },
      { x: 109, y: 280 },
    ][p.entry],
    near = start && rows.some((row) => Math.hypot(row.x - start.x, row.y - start.y) < 60),
    overlap = rows.some((row, i) =>
      rows
        .slice(i + 1)
        .some(
          (other) =>
            Math.hypot(row.x - other.x, row.y - other.y) < ENEMY_SPECS[row.type][2] + ENEMY_SPECS[other.type][2],
        ),
    );
  $('reLayoutWarning').textContent = [
    near ? 'Enemies are close to the player entry.' : null,
    overlap ? 'Some starting enemies overlap; they may separate as play begins.' : null,
  ]
    .filter(Boolean)
    .join(' ');
}
export function roomEditorLayoutPoint(e) {
  const svg = $('reLayout'),
    point = svg.createSVGPoint();
  point.x = e.clientX;
  point.y = e.clientY;
  return point.matrixTransform(svg.getScreenCTM().inverse());
}
export function roomEditorLayoutPointer(e) {
  const svg = e.target.closest?.('#reLayout');
  if (!svg || e.button !== 0) return;
  e.preventDefault();
  svg.focus({ preventScroll: true });
  const node = e.target.closest('[data-re-enemy]'),
    q = roomEditorLayoutPoint(e);
  if (node) {
    roomEditor.placed = Number(node.dataset.reEnemy);
    if (roomEditor.brush.tool === 'erase') {
      roomEditorPlacedAction('remove');
      return;
    }
    const row = roomEditor.draft.initialEnemies[roomEditor.placed];
    roomEditor.drag = { id: e.pointerId, start: q, x: row.x, y: row.y };
    svg.setPointerCapture(e.pointerId);
    roomEditorSelection();
    roomEditorPreview();
  } else if (roomEditor.brush.tool === 'place') roomEditorAddFormation(q.x, q.y);
  else {
    roomEditor.placed = -1;
    roomEditorSelection();
    roomEditorPreview();
  }
}
export function roomEditorKeydown(e, target) {
  const typing = target?.closest('input,select,textarea,[contenteditable=true]'),
    modifier = e.ctrlKey || e.metaKey;
  const handled = () => {
    e.preventDefault();
    e.stopImmediatePropagation();
    return true;
  };
  if (modifier && e.code === 'KeyS') {
    if (!e.repeat) roomEditorSave();
    return handled();
  }
  if (!typing && modifier && (e.code === 'KeyZ' || e.code === 'KeyY')) {
    if (!e.repeat) roomEditorHistory(e.code === 'KeyY' || e.shiftKey);
    return handled();
  }
  if (target?.closest('#reLayout')) {
    const row = roomEditor.draft.initialEnemies[roomEditor.placed];
    if (modifier && e.code === 'KeyD') {
      if (!e.repeat) roomEditorPlacedAction('duplicate');
      return handled();
    }
    if (['Delete', 'Backspace'].includes(e.code)) {
      if (!e.repeat) roomEditorPlacedAction('remove');
      return handled();
    }
    if (row && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) {
      const step = e.shiftKey ? 1 : roomEditor.brush.snap ? 20 : 5;
      roomEditorMovePlaced(
        row.x + (e.code === 'ArrowRight' ? step : e.code === 'ArrowLeft' ? -step : 0),
        row.y + (e.code === 'ArrowDown' ? step : e.code === 'ArrowUp' ? -step : 0),
        'nudge',
      );
      return handled();
    }
  }
  return false;
}
export function roomEditorClean(value) {
  const fail = (message) => {
    throw new Error(message);
  };
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail('Choose a room definition.');
  const text = (key, max) =>
    typeof value[key] === 'string' && value[key].trim().length && value[key].length <= max
      ? value[key].trim()
      : fail('Enter ' + key + ' (up to ' + max + ' characters).');
  const number = (object, key, min, max, integer = false) =>
    typeof object[key] === 'number' &&
    Number.isFinite(object[key]) &&
    object[key] >= min &&
    object[key] <= max &&
    (!integer || Number.isInteger(object[key]))
      ? object[key]
      : fail(key + ' must be ' + (integer ? 'a whole number ' : '') + 'between ' + min + ' and ' + max + '.');
  const choice = (key, options) => (options.includes(value[key]) ? value[key] : fail('Choose a valid ' + key + '.'));
  const bool = (key) => (typeof value[key] === 'boolean' ? value[key] : fail('Choose a value for ' + key + '.'));
  const enemy = (type) =>
    Object.hasOwn(ROOM_EDITOR_ENEMIES, type) ? type : fail('Only ordinary room enemies are supported.');
  const sides = (list) =>
    Array.isArray(list) &&
    list.length > 0 &&
    list.length <= 16 &&
    list.every((n) => Number.isInteger(n) && n >= 0 && n <= 3)
      ? [...list]
      : fail('Use at least one door: N, E, S or W.');
  const list = (key, max) =>
    Array.isArray(value[key]) && value[key].length <= max
      ? value[key]
      : fail('Use at most ' + max + ' ' + key + ' rows.');
  const id = text('id', 64);
  if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) fail('Room ID must use letters, numbers and hyphens.');
  if (value.source !== null && !Object.hasOwn(ROOM_BLUEPRINTS, value.source)) fail('Unknown source room.');
  if (typeof value.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(value.color)) fail('Choose a room accent color.');
  const out = {
    id,
    source: value.source,
    name: text('name', 48),
    arena: choice('arena', Object.keys(ROOM_EDITOR_ARENAS)),
    color: value.color,
    weapon: choice('weapon', ['none', ...Object.keys(WEAPONS)]),
    entry: number(value, 'entry', 0, 3, true),
    hazard: choice('hazard', ['none', 'air', 'heat']),
    hazardInterval: number(value, 'hazardInterval', 0.5, 60),
    supplies: bool('supplies'),
    supplyInterval: number(value, 'supplyInterval', 0.5, 120),
    mode: choice('mode', ['adaptive', 'schedule', 'layout']),
    duration: number(value, 'duration', 1, 600),
    cap: number(value, 'cap', 1, 200, true),
    burst: number(value, 'burst', 1, 50, true),
    interval: number(value, 'interval', 0.1, 30),
    startDelay: number(value, 'startDelay', 0, 30),
    warning: number(value, 'warning', 0, 5),
    surge: bool('surge'),
    adaptivePace: bool('adaptivePace'),
    doors: sides(value.doors),
    doorMode: choice('doorMode', ['cycle', 'random']),
    doorBatch: number(value, 'doorBatch', 1, 50, true),
    avoidPlayer: bool('avoidPlayer'),
    cycle: number(value, 'cycle', 1, 1000, true),
  };
  if (!Array.isArray(value.target) || value.target.length !== 2) fail('Set the early and late target counts.');
  out.target = [
    number(value.target, 0, 1, out.mode === 'adaptive' ? out.cap : 200, true),
    number(value.target, 1, 1, out.mode === 'adaptive' ? out.cap : 200, true),
  ];
  out.mix = list('mix', 30).map((row) => ({
    type: enemy(row?.type),
    weight: number(row, 'weight', 0, 1000),
    from: number(row, 'from', 0, out.cycle - 1, true),
  }));
  if (!out.mix.some((row) => row.weight > 0 && row.from === 0))
    fail('At least one enemy mix row needs positive weight starting at slot 1.');
  out.overrides = list('overrides', 64).map((row) => ({
    type: enemy(row?.type),
    at: number(row, 'at', 0, out.cycle - 1, true),
    every: number(row, 'every', 0, out.cycle, true),
  }));
  out.waves = list('waves', 40).map((row) => {
    enemy(row?.type);
    const limit = out.mode === 'schedule' ? out.duration : 600,
      at = number(row, 'at', 0, limit),
      every = number(row, 'every', 0, 600),
      until = number(row, 'until', at, limit);
    if (every > 0 && every < 0.1) fail('Repeated waves must be at least 0.1 seconds apart.');
    return { type: row.type, at, every, until, count: number(row, 'count', 1, 200, true), doors: sides(row.doors) };
  });
  const total = out.waves.reduce(
    (sum, w) => sum + w.count * (w.every ? Math.floor((w.until - w.at) / w.every + 1e-7) + 1 : 1),
    0,
  );
  if (total > 10000) fail('A timed room can contain at most 10,000 scheduled enemies.');
  const placed = value.initialEnemies ?? [];
  if (!Array.isArray(placed) || placed.length > 200) fail('Use at most 200 starting enemies.');
  if (placed.length > out.cap)
    fail('Starting enemies exceed the maximum active enemies. Raise the cap or remove a placement.');
  out.initialEnemies = placed.map((row) => {
    const type = enemy(row?.type),
      r = ENEMY_SPECS[type][2],
      b = ROOM_EDITOR_BOUNDS;
    return {
      type,
      x: number(row, 'x', b.l + r, b.r - r),
      y: number(row, 'y', b.t + r, b.b - r),
      facing: row.facing === undefined ? 0 : number(row, 'facing', 0, 360),
    };
  });
  return out;
}
export function roomEditorParse(raw) {
  if (typeof raw !== 'string' || new TextEncoder().encode(raw).length > 250000)
    throw new Error('Room files must be smaller than 250 KB.');
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error('This is not valid room JSON.');
  }
  if (data?.format !== 'bmbp-room' || ![1, 2].includes(data.version))
    throw new Error('Choose a BMBP room export (version 1 or 2).');
  return roomEditorClean(data.room);
}
export function roomEditorRead() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE.roomEditor) || 'null');
    if (!saved) return;
    if (![1, 2].includes(saved.version) || !Array.isArray(saved.rooms) || saved.rooms.length > 50) throw new Error();
    const seen = new Set(),
      rooms = [];
    for (const value of saved.rooms) {
      const room = roomEditorClean(value);
      if (Object.hasOwn(ROOM_BLUEPRINTS, room.id) || seen.has(room.id)) throw new Error();
      seen.add(room.id);
      rooms.push(room);
    }
    roomEditor.rooms = rooms;
  } catch {
    roomEditor.status = 'Some saved rooms could not be loaded. You can import a room backup.';
    roomEditor.storageOK = false;
  }
}
export function roomEditorPersist(rooms) {
  try {
    localStorage.setItem(STORAGE.roomEditor, JSON.stringify({ version: 2, rooms }));
    roomEditor.storageOK = true;
    roomEditor.rooms = rooms;
    return true;
  } catch {
    roomEditor.storageOK = false;
    roomEditorStatus('Browser storage is unavailable or full. Export your room to keep a copy.');
    return false;
  }
}
export function roomEditorStatus(text) {
  roomEditor.status = text;
  if ($('reStatus')) $('reStatus').textContent = text;
}
export function roomEditorDirty() {
  return JSON.stringify(roomEditor.draft) !== roomEditor.baseline;
}
export function roomEditorChange(action) {
  if (roomEditorDirty())
    menuConfirm(
      'DISCARD ROOM CHANGES?',
      'Your unsaved edits will be replaced. Saved rooms stay in your library.',
      'Discard edits',
      action,
    );
  else action();
}
export function roomEditorLoad(id) {
  const data = ROOM_BLUEPRINTS[id] || roomEditor.rooms.find((r) => r.id === id);
  if (!data) return;
  roomEditor.selected = id;
  roomEditor.draft = roomEditorClean(data);
  roomEditor.baseline = JSON.stringify(roomEditor.draft);
  roomEditorResetHistory();
  roomEditorStatus('');
  roomEditorRender();
}
export function roomEditorNew(copy = false) {
  const data = roomEditorClone(copy ? roomEditor.draft : ROOM_BLUEPRINTS.money);
  data.id = 'room-' + recordUUID();
  data.name = copy ? data.name.slice(0, 41) + ' COPY' : 'MY NEW ROOM';
  if (!copy) {
    data.source = null;
    data.initialEnemies = [];
    data.mode = 'schedule';
    data.duration = 30;
    data.cap = 30;
    data.target = [10, 20];
    data.waves = [{ at: 1, every: 5, until: 26, type: 'grunt', count: 4, doors: [0, 2] }];
    data.hazard = 'none';
  }
  roomEditor.selected = data.id;
  roomEditor.draft = data;
  roomEditor.baseline = '';
  roomEditorResetHistory();
  roomEditorStatus('New room. Save it to keep it on this device.');
  roomEditorRender();
  $('reName').focus();
}
export function roomEditorSave() {
  let plan;
  try {
    plan = roomEditorClean(roomEditor.draft);
  } catch (error) {
    roomEditorStatus(error.message);
    return false;
  }
  if (Object.hasOwn(ROOM_BLUEPRINTS, plan.id)) plan.id = 'room-' + recordUUID();
  const next = roomEditor.rooms.filter((r) => r.id !== plan.id);
  if (next.length >= 50) {
    roomEditorStatus('Your library holds 50 rooms. Export or delete a room to make space.');
    return false;
  }
  next.push(plan);
  if (!roomEditorPersist(next)) return false;
  for (const snapshot of [...roomEditor.undo, ...roomEditor.redo]) snapshot.id = plan.id;
  roomEditor.historyKey = null;
  roomEditor.draft = roomEditorClone(plan);
  roomEditor.selected = plan.id;
  roomEditor.baseline = JSON.stringify(plan);
  roomEditorStatus('Saved on this device.');
  roomEditorRender();
  return true;
}
export function roomEditorExport() {
  try {
    const plan = roomEditorClean(roomEditor.draft),
      data = { format: 'bmbp-room', version: 2, room: plan };
    $('reJSON').value = JSON.stringify(data, null, 2);
    devDownload(
      plan.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .slice(0, 48) + '.room.json',
      data,
    );
    roomEditorStatus('Room exported. The file contains the complete setup.');
  } catch (error) {
    roomEditorStatus(error.message);
  }
}
export function roomEditorImport(raw) {
  let plan;
  try {
    plan = roomEditorParse(raw);
  } catch (error) {
    roomEditorStatus(error.message);
    return false;
  }
  roomEditorChange(() => {
    plan.id = 'room-' + recordUUID();
    roomEditor.draft = plan;
    roomEditor.selected = plan.id;
    roomEditor.baseline = '';
    roomEditorResetHistory();
    roomEditorStatus('Imported as a new draft. Save to keep this room.');
    roomEditorRender();
  });
  return true;
}
export function roomEditorOpen() {
  if (!['title', 'pause', 'dev', 'end', 'play'].includes(world.state.mode)) return;
  if (!devSessionAllowed()) {
    devStatus('Room editing is available outside online co-op.');
    return;
  }
  roomEditor.returnTo = menuSnapshot();
  setMode('roomEditor');
  clearInputs();
  audio.stopVoice();
  if (roomEditor.test)
    roomEditor.lastTest = {
      name: roomEditor.test.plan.name,
      total: roomEditor.test.total,
      log: [...roomEditor.test.log],
    };
  if (!roomEditor.draft)
    roomEditorLoad(Object.hasOwn(ROOM_BLUEPRINTS, world.circuit?.current) ? world.circuit.current : 'money');
  else roomEditorRender();
  setOverlay('roomEditorOverlay');
  $('reClose').focus({ preventScroll: true });
}
export function roomEditorClose() {
  if (world.state.mode === 'roomEditor')
    menuRestore(roomEditor.returnTo || { mode: 'title', focus: $('roomEditorTitle') });
}
export function roomEditorEndSession() {
  roomEditor.test = null;
  $('reTestBar')?.setAttribute('hidden', '');
}
export function roomEditorPlay(watch = false, paused = false) {
  let plan;
  try {
    plan = roomEditorClean(roomEditor.draft);
  } catch (error) {
    roomEditorStatus(error.message);
    return;
  }
  if (!devSessionAllowed()) {
    roomEditorStatus('Leave online co-op before starting a local room test.');
    return;
  }
  const begin = () => roomEditorRun(plan, watch, paused);
  if (!roomEditor.test && ['play', 'pause', 'dev'].includes(roomEditor.returnTo?.mode) && world.p.lives > 0)
    menuConfirm(
      'START ROOM TEST?',
      'This ends your current run and starts a local room test. Test scores and records are not saved.',
      'Start room test',
      begin,
    );
  else begin();
}
export function roomEditorRun(plan, watch = false, paused = false) {
  if (!devSessionAllowed()) return;
  plan = roomEditorClean(plan);
  recordCheckpoint();
  if (dev.active) devDisable();
  menuUI.practice = null;
  clearInterval(pres.perkTimer);
  pres.perkTimer = 0;
  audio.init();
  audio.resetVoice();
  roomEditor.test = { plan: roomEditorClone(plan), watch, paused, log: [], total: 0 };
  world.geoPractice = true;
  flightStart('editor', { plan: roomEditorClone(plan), watch, paused });
  resetRun(false);
  world.state.devTest = true;
  setMode('play');
  world.p.perk = 'A';
  world.p.nukes = 1;
  enterCircuitRoom('money', plan.entry);
  world.circuit.path = ['money'];
  world.circuit.edges = [];
  world.state.arcadeInputLock = 0;
  if (watch) world.p.invuln = 1000000;
  roomEditor.returnTo = { mode: 'title', focus: $('roomEditorTitle') };
  setOverlay(null);
  clearInputs();
  canvas.focus({ preventScroll: true });
  if (paused) pauseGame();
  updateHUD(true);
  render();
}
export function roomEditorTrace(enemy, side) {
  const test = roomEditor.test;
  if (!test || world.state?.mode !== 'play' || world.circuit?.current !== 'money') return;
  test.total++;
  test.log.push({ time: world.state.t, type: enemy.type, side, x: enemy.x, y: enemy.y });
  if (test.log.length > 80) test.log.shift();
}
export function roomEditorReturn() {
  if (!roomEditor.test) return;
  roomEditor.lastTest = {
    name: roomEditor.test.plan.name,
    total: roomEditor.test.total,
    log: [...roomEditor.test.log],
  };
  roomEditorEndSession();
  world.geoPractice = false;
  audio.stopVoice();
  resetRun(true);
  setMode('title');
  roomEditor.returnTo = { mode: 'title', focus: $('roomEditorTitle') };
  roomEditorOpen();
  roomEditorStatus('Returned to your draft. Change the setup and play it again.');
}
export function roomEditorStep(frames = 60) {
  if (!roomEditor.test || world.state.mode !== 'pause') return;
  setMode('play');
  const playing = () => world.state.mode === 'play';
  try {
    for (let i = 0; i < frames && playing(); i++) update(STEP);
  } finally {
    if (playing()) setMode('pause');
    setOverlay(menuOverlayFor(world.state.mode));
    updateHUD(true);
    render();
  }
}
export function roomEditorHUD() {
  const bar = $('reTestBar');
  if (!bar) return;
  const test = roomEditor.test;
  bar.hidden = !test || world.state.mode !== 'play';
  $('rePauseTools').hidden = !test;
  $('reEndEdit').hidden = !test;
  $('roomEditorPause').disabled = !devSessionAllowed();
  if (!test) return;
  const wave = world.state.encounter,
    queued = wave?.queue?.reduce((n, b) => n + b.left, 0) || 0;
  hudText(
    'reTestStats',
    (test.watch ? 'WATCHING' : 'ROOM TEST') +
      ' · ' +
      world.state.t.toFixed(1) +
      's · ' +
      hostileCount() +
      ' active · ' +
      test.total +
      ' spawned' +
      (queued ? ' · ' + queued + ' queued' : ''),
  );
  if (world.state.mode === 'end') {
    $('endEyebrow').textContent = world.state.win ? 'ROOM TEST COMPLETE' : 'ROOM TEST ENDED';
    $('endHeading').textContent = world.state.win ? 'ROOM CLEARED.' : 'TRY ANOTHER RUN.';
    $('endRankLabel').textContent = 'LOCAL PLAYTEST';
    $('endRank').textContent = 'NO RECORD SAVED';
    $('againBtn').textContent = 'RESTART ROOM TEST';
    $('endNote').textContent = 'Return to the editor to adjust this room. Test scores and records are not saved.';
  }
}
export function roomEditorField(path, label, kind = 'number', options = null, min = 0, max = 600, offset = 0) {
  const v = path.split('.').reduce((o, k) => o?.[k], roomEditor.draft),
    id = 're-' + path.replaceAll('.', '-'),
    attrs = ' id="' + (path === 'name' ? 'reName' : id) + '" data-re-path="' + path + '"';
  let input;
  if (kind === 'select') input = '<select' + attrs + '>' + devOptions(options, v) + '</select>';
  else if (kind === 'check')
    return (
      '<label class="re-check"><input' +
      attrs +
      ' type="checkbox" ' +
      (v ? 'checked' : '') +
      '>' +
      escapeHTML(label) +
      '</label>'
    );
  else
    input =
      '<input' +
      attrs +
      ' type="' +
      (kind === 'doors' ? 'text' : kind) +
      '" ' +
      (kind === 'number'
        ? 'min="' + min + '" max="' + max + '" step="any" inputmode="decimal" data-offset="' + offset + '"'
        : '') +
      (kind === 'doors' ? ' data-kind="doors"' : '') +
      (path === 'name' ? ' maxlength="48"' : '') +
      ' value="' +
      escapeHTML(
        kind === 'doors' ? v.map((n) => 'NESW'[n] || '?').join(', ') : typeof v === 'number' ? v + offset : v,
      ) +
      '">';
  return (
    '<label class="re-field" for="' +
    (path === 'name' ? 'reName' : id) +
    '"><span>' +
    escapeHTML(label) +
    '</span>' +
    input +
    '</label>'
  );
}
export function roomEditorRows() {
  const f = roomEditorField,
    p = roomEditor.draft;
  $('reMix').innerHTML = p.mix
    .map(
      (row, i) =>
        '<div class="re-row">' +
        f('mix.' + i + '.type', 'Enemy', 'select', ROOM_EDITOR_ENEMIES) +
        f('mix.' + i + '.weight', 'Weight', 'number', null, 0, 1000) +
        f('mix.' + i + '.from', 'From slot', 'number', null, 1, p.cycle, 1) +
        '<button type="button" data-re-remove="mix" data-index="' +
        i +
        '" aria-label="Remove enemy mix row ' +
        (i + 1) +
        '">×</button></div>',
    )
    .join('');
  $('reOverrides').innerHTML =
    p.overrides
      .map(
        (row, i) =>
          '<div class="re-row">' +
          f('overrides.' + i + '.type', 'Enemy', 'select', ROOM_EDITOR_ENEMIES) +
          f('overrides.' + i + '.at', 'At slot', 'number', null, 1, p.cycle, 1) +
          f('overrides.' + i + '.every', 'Every N slots', 'number', null, 0, p.cycle) +
          '<button type="button" data-re-remove="overrides" data-index="' +
          i +
          '" aria-label="Remove override ' +
          (i + 1) +
          '">×</button></div>',
      )
      .join('') || '<p class="re-note">No fixed enemies. Every spawn uses the weighted mix.</p>';
  $('reWaves').innerHTML =
    p.waves
      .map(
        (row, i) =>
          '<div class="re-row re-wave">' +
          f('waves.' + i + '.type', 'Enemy', 'select', ROOM_EDITOR_ENEMIES) +
          f('waves.' + i + '.count', 'Enemies per wave', 'number', null, 1, 200) +
          f('waves.' + i + '.doors', 'Door order (N, E, S, W)', 'doors') +
          f('waves.' + i + '.at', 'Spawn at (s)', 'number', null, 0, p.duration) +
          f('waves.' + i + '.every', 'Repeat every (s) · 0 = once', 'number', null, 0, 600) +
          f('waves.' + i + '.until', 'Last repeat by (s)', 'number', null, 0, p.duration) +
          '<div class="re-row-actions"><span>WAVE ' +
          (i + 1) +
          '</span><div class="re-wave-tools"><button type="button" data-re-wave-action="duplicate" data-index="' +
          i +
          '" aria-label="Duplicate wave ' +
          (i + 1) +
          '">Duplicate</button><button type="button" data-re-wave-action="up" data-index="' +
          i +
          '" aria-label="Move wave ' +
          (i + 1) +
          ' earlier" ' +
          (i === 0 ? 'disabled' : '') +
          '>↑</button><button type="button" data-re-wave-action="down" data-index="' +
          i +
          '" aria-label="Move wave ' +
          (i + 1) +
          ' later" ' +
          (i === p.waves.length - 1 ? 'disabled' : '') +
          '>↓</button><button type="button" data-re-remove="waves" data-index="' +
          i +
          '">Remove wave ' +
          (i + 1) +
          '</button></div></div></div>',
      )
      .join('') || '<p class="re-note">Add a wave to bring enemies into this room.</p>';
}
