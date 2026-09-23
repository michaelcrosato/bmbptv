import { TAU } from '../core/constants.js';
import { $ } from '../core/dom.js';
import { clamp, escapeHTML } from '../core/math.js';
import { ENEMY_SPECS } from '../content/enemies.js';
import { devOptions } from '../dev/panel.js';
import { ROOM_EDITOR_BOUNDS, ROOM_EDITOR_ENEMIES, roomEditor } from './blueprints.js';
import { roomEditorField, roomEditorHistory, roomEditorRemember } from './draft.js';
import { roomEditorPreview } from './room-editor-ui.js';
import { roomEditorSave, roomEditorStatus } from './room-editor.js';
import { menuEl } from '../ui/menu.js';
/** @typedef {import('../sim/secrets.js').RoomBlueprint} RoomBlueprint */
/** @typedef {PointerEvent & { target: Element }} RoomEditorPointerEvent A pointer event on the room editor overlay. */
/**
 * Where an enemy of this type may stand at (x, y): kept inside the arena by its radius, optionally snapped to 20 units.
 * @param {string} type
 * @param {number} x
 * @param {number} y
 * @param {boolean} [snap]
 * @returns {Point}
 */
export function roomEditorPosition(type, x, y, snap = false) {
  const r = ENEMY_SPECS[type][2],
    b = ROOM_EDITOR_BOUNDS,
    step = snap ? 20 : 1;
  return {
    x: clamp(Math.round(x / step) * step, b.l + r, b.r - r),
    y: clamp(Math.round(y / step) * step, b.t + r, b.b - r),
  };
}
/**
 * @param {number} [x]
 * @param {number} [y]
 */
export function roomEditorAddFormation(x = 480, y = 280) {
  const b = roomEditor.brush,
    p = /** @type {RoomBlueprint} */ (roomEditor.draft),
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
/**
 * @param {number} x
 * @param {number} y
 * @param {string | null} [key] the undo history key: repeated moves with the same key make one undo step
 * @param {boolean} [snap]
 */
export function roomEditorMovePlaced(x, y, key = null, snap = false) {
  const row = /** @type {RoomBlueprint} */ (roomEditor.draft).initialEnemies[roomEditor.placed];
  if (!row) return;
  const pos = roomEditorPosition(row.type, x, y, snap);
  if (pos.x === row.x && pos.y === row.y) return;
  roomEditorRemember(key);
  Object.assign(row, pos);
  for (const axis of /** @type {('x' | 'y')[]} */ (['x', 'y'])) {
    const field = $('re-initialEnemies-' + roomEditor.placed + '-' + axis);
    if (field) field.value = row[axis];
  }
  roomEditorPreview();
}
/** @param {string} action 'clear', 'remove' or 'duplicate' */
export function roomEditorPlacedAction(action) {
  const rows = /** @type {RoomBlueprint} */ (roomEditor.draft).initialEnemies,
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
    if (rows.length >= /** @type {RoomBlueprint} */ (roomEditor.draft).cap) {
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
    row = /** @type {RoomBlueprint} */ (roomEditor.draft).initialEnemies[i],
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
/** @param {boolean} [interactive] */
export function roomEditorMapMarkup(interactive = false) {
  const p = /** @type {RoomBlueprint} */ (roomEditor.draft),
    colors = /** @type {Record<string, string>} */ ({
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
    }),
    abbr = /** @type {Record<string, string>} */ ({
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
    });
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
  const p = /** @type {RoomBlueprint} */ (roomEditor.draft),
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
/**
 * The pointer's position in the layout map's arena coordinates.
 * @param {PointerEvent} e
 * @returns {DOMPoint}
 */
export function roomEditorLayoutPoint(e) {
  const svg = $('reLayout'),
    point = svg.createSVGPoint();
  point.x = e.clientX;
  point.y = e.clientY;
  return point.matrixTransform(svg.getScreenCTM().inverse());
}
/** @param {RoomEditorPointerEvent} e */
export function roomEditorLayoutPointer(e) {
  const svg = /** @type {SVGSVGElement | null | undefined} */ (e.target.closest?.('#reLayout'));
  if (!svg || e.button !== 0) return;
  e.preventDefault();
  svg.focus({ preventScroll: true });
  const node = /** @type {SVGGElement | null} */ (e.target.closest('[data-re-enemy]')),
    q = roomEditorLayoutPoint(e);
  if (node) {
    roomEditor.placed = Number(node.dataset.reEnemy);
    if (roomEditor.brush.tool === 'erase') {
      roomEditorPlacedAction('remove');
      return;
    }
    const row = /** @type {RoomBlueprint} */ (roomEditor.draft).initialEnemies[roomEditor.placed];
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
/**
 * The room editor's keyboard shortcuts; true when it handled the key.
 * @param {KeyboardEvent} e
 * @param {Element | null} target
 * @returns {boolean}
 */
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
    const row = /** @type {RoomBlueprint} */ (roomEditor.draft).initialEnemies[roomEditor.placed];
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
