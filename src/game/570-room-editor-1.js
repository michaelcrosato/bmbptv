
// ROOM EDITOR / local authoring, shared spawn definitions, isolated playtests.
function roomEditorClone(value) {
  return structuredClone(value);
}
function roomEditorResetHistory() {
  roomEditor.undo = [];
  roomEditor.redo = [];
  roomEditor.historyKey = null;
  roomEditor.placed = -1;
  roomEditor.drag = null;
}
function roomEditorRemember(key = null) {
  if (key && roomEditor.historyKey === key) return;
  roomEditor.undo.push(roomEditorClone(roomEditor.draft));
  if (roomEditor.undo.length > 100) roomEditor.undo.shift();
  roomEditor.redo = [];
  roomEditor.historyKey = key;
}
function roomEditorHistory(redo = false) {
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
function roomEditorHistoryUI() {
  if ($('reUndo')) {
    $('reUndo').disabled = !roomEditor.undo.length;
    $('reRedo').disabled = !roomEditor.redo.length;
  }
}
function roomEditorPosition(type, x, y, snap = false) {
  const r = ENEMY_SPECS[type][2],
    b = ROOM_EDITOR_BOUNDS,
    step = snap ? 20 : 1;
  return {
    x: clamp(Math.round(x / step) * step, b.l + r, b.r - r),
    y: clamp(Math.round(y / step) * step, b.t + r, b.b - r),
  };
}
function roomEditorAddFormation(x = 480, y = 280) {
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
function roomEditorMovePlaced(x, y, key = null, snap = false) {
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
function roomEditorPlacedAction(action) {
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
function roomEditorSelection() {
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
function roomEditorMapMarkup(interactive = false) {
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
function roomEditorLayoutRender() {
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
function roomEditorLayoutPreview() {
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
function roomEditorLayoutPoint(e) {
  const svg = $('reLayout'),
    point = svg.createSVGPoint();
  point.x = e.clientX;
  point.y = e.clientY;
  return point.matrixTransform(svg.getScreenCTM().inverse());
}
function roomEditorLayoutPointer(e) {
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
function roomEditorKeydown(e, target) {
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
function roomEditorClean(value) {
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
function roomEditorParse(raw) {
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
function roomEditorRead() {
  try {
    const saved = JSON.parse(localStorage.getItem(ROOM_EDITOR_KEY) || 'null');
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
function roomEditorPersist(rooms) {
  try {
    localStorage.setItem(ROOM_EDITOR_KEY, JSON.stringify({ version: 2, rooms }));
    roomEditor.storageOK = true;
    roomEditor.rooms = rooms;
    return true;
  } catch {
    roomEditor.storageOK = false;
    roomEditorStatus('Browser storage is unavailable or full. Export your room to keep a copy.');
    return false;
  }
}
function roomEditorStatus(text) {
  roomEditor.status = text;
  if ($('reStatus')) $('reStatus').textContent = text;
}
function roomEditorDirty() {
  return JSON.stringify(roomEditor.draft) !== roomEditor.baseline;
}
function roomEditorChange(action) {
  if (roomEditorDirty())
    menuConfirm(
      'DISCARD ROOM CHANGES?',
      'Your unsaved edits will be replaced. Saved rooms stay in your library.',
      'Discard edits',
      action,
    );
  else action();
}
function roomEditorLoad(id) {
  const data = ROOM_BLUEPRINTS[id] || roomEditor.rooms.find((r) => r.id === id);
  if (!data) return;
  roomEditor.selected = id;
  roomEditor.draft = roomEditorClean(data);
  roomEditor.baseline = JSON.stringify(roomEditor.draft);
  roomEditorResetHistory();
  roomEditorStatus('');
  roomEditorRender();
}
function roomEditorNew(copy = false) {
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
function roomEditorSave() {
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
function roomEditorExport() {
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
function roomEditorImport(raw) {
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
function roomEditorOpen() {
  if (!['title', 'pause', 'dev', 'end', 'play'].includes(state.mode)) return;
  if (!devSessionAllowed()) {
    devStatus('Room editing is available outside online co-op.');
    return;
  }
  roomEditor.returnTo = menuSnapshot();
  state.mode = 'roomEditor';
  clearInputs();
  audio.stopVoice();
  if (roomEditor.test)
    roomEditor.lastTest = {
      name: roomEditor.test.plan.name,
      total: roomEditor.test.total,
      log: [...roomEditor.test.log],
    };
  if (!roomEditor.draft) roomEditorLoad(Object.hasOwn(ROOM_BLUEPRINTS, circuit?.current) ? circuit.current : 'money');
  else roomEditorRender();
  setOverlay('roomEditorOverlay');
  $('reClose').focus({ preventScroll: true });
}
function roomEditorClose() {
  if (state.mode === 'roomEditor') menuRestore(roomEditor.returnTo || { mode: 'title', focus: $('roomEditorTitle') });
}
function roomEditorEndSession() {
  roomEditor.test = null;
  $('reTestBar')?.setAttribute('hidden', '');
}
function roomEditorPlay(watch = false, paused = false) {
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
  if (!roomEditor.test && ['play', 'pause', 'dev'].includes(roomEditor.returnTo?.mode) && state.lives > 0)
    menuConfirm(
      'START ROOM TEST?',
      'This ends your current run and starts a local room test. Test scores and records are not saved.',
      'Start room test',
      begin,
    );
  else begin();
}
function roomEditorRun(plan, watch = false, paused = false) {
  if (!devSessionAllowed()) return;
  plan = roomEditorClean(plan);
  recordCheckpoint();
  if (dev.active) devDisable();
  menuUI.practice = null;
  clearInterval(perkTimer);
  perkTimer = 0;
  audio.init();
  audio.resetVoice();
  roomEditor.test = { plan: roomEditorClone(plan), watch, paused, log: [], total: 0 };
  geoPractice = true;
  resetRun(false);
  state.devTest = true;
  state.mode = 'play';
  state.perk = 'A';
  state.nukes = 1;
  enterCircuitRoom('money', plan.entry);
  circuit.path = ['money'];
  circuit.edges = [];
  state.arcadeInputLock = 0;
  if (watch) p.invuln = 1000000;
  roomEditor.returnTo = { mode: 'title', focus: $('roomEditorTitle') };
  setOverlay(null);
  clearInputs();
  canvas.focus({ preventScroll: true });
  if (paused) pauseGame();
  updateHUD(true);
  render();
}
function roomEditorTrace(enemy, side) {
  const test = roomEditor.test;
  if (!test || state?.mode !== 'play' || circuit?.current !== 'money') return;
  test.total++;
  test.log.push({ time: state.t, type: enemy.type, side, x: enemy.x, y: enemy.y });
  if (test.log.length > 80) test.log.shift();
}
function roomEditorReturn() {
  if (!roomEditor.test) return;
  roomEditor.lastTest = {
    name: roomEditor.test.plan.name,
    total: roomEditor.test.total,
    log: [...roomEditor.test.log],
  };
  roomEditorEndSession();
  geoPractice = false;
  audio.stopVoice();
  resetRun(true);
  state.mode = 'title';
  roomEditor.returnTo = { mode: 'title', focus: $('roomEditorTitle') };
  roomEditorOpen();
  roomEditorStatus('Returned to your draft. Change the setup and play it again.');
}
function roomEditorStep(frames = 60) {
  if (!roomEditor.test || state.mode !== 'pause') return;
  state.mode = 'play';
  try {
    for (let i = 0; i < frames && state.mode === 'play'; i++) update(STEP);
  } finally {
    if (state.mode === 'play') state.mode = 'pause';
    setOverlay(menuOverlayFor(state.mode));
    updateHUD(true);
    render();
  }
}
function roomEditorHUD() {
  const bar = $('reTestBar');
  if (!bar) return;
  const test = roomEditor.test;
  bar.hidden = !test || state.mode !== 'play';
  $('rePauseTools').hidden = !test;
  $('reEndEdit').hidden = !test;
  $('roomEditorPause').disabled = !devSessionAllowed();
  if (!test) return;
  const wave = state.encounter,
    queued = wave?.queue?.reduce((n, b) => n + b.left, 0) || 0;
  hudText(
    'reTestStats',
    (test.watch ? 'WATCHING' : 'ROOM TEST') +
      ' · ' +
      state.t.toFixed(1) +
      's · ' +
      hostileCount() +
      ' active · ' +
      test.total +
      ' spawned' +
      (queued ? ' · ' + queued + ' queued' : ''),
  );
  if (state.mode === 'end') {
    $('endEyebrow').textContent = state.win ? 'ROOM TEST COMPLETE' : 'ROOM TEST ENDED';
    $('endHeading').textContent = state.win ? 'ROOM CLEARED.' : 'TRY ANOTHER RUN.';
    $('endRankLabel').textContent = 'LOCAL PLAYTEST';
    $('endRank').textContent = 'NO RECORD SAVED';
    $('againBtn').textContent = 'RESTART ROOM TEST';
    $('endNote').textContent = 'Return to the editor to adjust this room. Test scores and records are not saved.';
  }
}
const ROOM_EDITOR_CSS = `
.host-show #titleOverlay .show-utility{grid-template-columns:repeat(4,minmax(0,1fr))}.host-show #titleOverlay .show-utility .show-button{font-size:calc(26 * var(--show-unit))!important}
@media(max-width:900px),(max-height:560px){.host-show #titleOverlay .show-utility{grid-template-columns:repeat(2,minmax(0,1fr))}.host-show #titleOverlay .show-utility .show-button{font-size:20px!important}}
#roomEditorOverlay{padding:14px;background:#06121ce8;align-items:center;z-index:50}
#roomEditorOverlay button{width:auto;margin:0;min-width:0}#roomEditorOverlay .re-actions button{font:700 12px/1.4 var(--mono)!important}#roomEditorOverlay .re-tabs button{font-size:13px!important}
.re-history-controls,.re-layout-actions{display:flex;flex-wrap:wrap;gap:7px;align-items:center;margin:10px 0 16px}.re-history-controls button,.re-layout-actions button{min-height:38px;padding:7px 10px;font:12px var(--mono)!important}.re-history-controls small{font:10px var(--mono);color:#acc8c1}.re-layout-heading{display:flex;align-items:center;flex-wrap:wrap;gap:12px}.re-layout-heading h3{margin:0}.re-brush-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:14px 0}.re-layout-warning{font:11px/1.5 var(--mono);color:#f1cf9e;min-height:0}#reLayout{display:block;width:100%;height:auto;background:#071920;border:1px solid #73938b;border-radius:5px;touch-action:none;cursor:crosshair;user-select:none}#reLayout:focus-visible{outline:3px solid #82f4d4;outline-offset:3px}.re-wave .re-row-actions{flex-wrap:wrap;gap:6px}.re-wave .re-row-actions button{min-height:36px;padding:6px 8px}.re-wave-tools{display:flex;flex-wrap:wrap;gap:5px}.re-tabs button{overflow-wrap:normal}
.re-layout-open .re-workspace{grid-template-columns:minmax(0,1fr)}.re-layout-open .re-preview{display:none}.re-layout-columns{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:20px;align-items:start}.re-layout-map{position:sticky;top:0;min-width:0}.re-layout-controls{min-width:0}.re-layout-controls .re-brush-grid{grid-template-columns:repeat(2,minmax(0,1fr));margin-top:0}.re-layout-controls .re-grid{gap:10px}.re-layout-open .menu-header{padding:10px 20px}.re-layout-open .menu-header .card-eyebrow,.re-layout-open .re-subtitle{display:none}.menu-ui .re-layout-open .menu-header h2{font-size:26px!important}.re-layout-open .re-tabs{margin-bottom:8px}.re-layout-open .re-history-controls{margin:6px 0 12px}
@media(max-width:900px){.re-layout-columns{grid-template-columns:minmax(0,1fr) 245px;gap:14px}}
@media(max-width:700px){.re-layout-columns{grid-template-columns:minmax(0,1fr)}.re-layout-map{position:static}.re-layout-controls .re-layout-actions button{flex:1}.re-layout-open .re-history-controls small{display:none}}
@media(max-width:700px){.re-brush-grid{grid-template-columns:repeat(2,minmax(0,1fr))}#roomEditorOverlay .re-tabs button{font-size:11px!important}.re-history-controls small{flex-basis:100%}.re-layout-actions button{flex:1}.re-wave-tools button{flex:1}}
#roomEditorOverlay .re-shell{width:min(1240px,100%);height:min(940px,calc(100dvh - 28px));max-height:100%;padding:0;display:flex;flex-direction:column;overflow:hidden;background:#10252e;border:1px solid #557178;color:#e5eee2}
.re-shell .menu-header{padding:18px 24px 14px;flex-shrink:0}.re-shell h2{font-size:clamp(25px,4vw,38px);margin:2px 0}.re-subtitle{font:12px/1.5 var(--mono);color:#b2c9c5;margin:4px 0 0}
.re-toolbar{display:flex;align-items:end;flex-wrap:wrap;gap:8px;padding:12px 24px;background:#0c1c25;border-block:1px solid #365059;flex-shrink:0}.re-library{flex:1;min-width:160px}.re-toolbar label{display:block;font:11px var(--mono);color:#b5cbc5}.re-toolbar select{margin-top:6px}.re-toolbar button{min-height:40px;padding:8px 12px;font:12px var(--mono)}
.re-scroll{flex:1;min-height:0;overflow:auto;padding:20px 24px}.re-workspace{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:24px;align-items:start}.re-form{min-width:0}.re-preview{position:sticky;top:0;min-width:0;display:grid;gap:14px}
.re-tabs{display:flex;gap:4px;border-bottom:1px solid #496269;margin:0 0 20px}.re-tabs button{flex:1;background:none;border:0;border-bottom:3px solid transparent;border-radius:0;color:#b4cac5;padding:10px 6px;min-height:44px;font:13px var(--mono)}.re-tabs button[aria-selected=true]{border-color:#70e2cc;color:#95f5df;background:#19373e}
.re-panel[hidden],#reAdaptive[hidden],#reSchedule[hidden],#rePauseTools[hidden],#reTestBar[hidden]{display:none!important}
.re-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin:12px 0 18px}.re-field{display:block;min-width:0;font:12px/1.45 var(--mono);color:#bed0ca}.re-field>span{display:block;margin-bottom:5px}.re-field small{display:block;font:10px/1.4 var(--mono);color:#96b5b1;margin-top:4px}
.re-shell input:not([type=checkbox]),.re-shell select,.re-shell textarea{box-sizing:border-box;width:100%;max-width:100%;min-width:0;min-height:42px;border:1px solid #526c71;border-radius:4px;padding:9px 10px;background:#071920;color:#eff4df;font:13px/1.35 var(--mono)}.re-shell input[type=color]{padding:4px;cursor:pointer}.re-shell input:focus-visible,.re-shell select:focus-visible,.re-shell textarea:focus-visible{outline:2px solid #7fefd3;outline-offset:2px}
.re-check{display:flex;gap:9px;align-items:center;font:12px/1.5 var(--mono);margin:10px 0;color:#d4e4dc}.re-check input{width:19px;height:19px;accent-color:#65d5bc}.re-section-title{font:22px var(--display);color:#e7d8a4;margin:18px 0 8px}.re-note{font:11px/1.65 var(--mono);color:#abc4bf;margin:7px 0 14px}.re-shell .re-wide{grid-column:1/-1}
.re-rows{display:grid;gap:10px}.re-row{display:grid;grid-template-columns:minmax(110px,1.4fr) repeat(2,minmax(64px,1fr)) 40px;gap:8px;padding:12px;border:1px solid #3c5760;border-radius:4px;background:#142d37}.re-wave{grid-template-columns:repeat(3,minmax(0,1fr));position:relative;padding:14px}.re-wave .re-row-actions{grid-column:1/-1;display:flex;align-items:center;justify-content:space-between;font:11px var(--mono);color:#bdd1c8}.re-row .re-field{font-size:10px}.re-row button{align-self:end;min-height:42px;padding:7px;font:12px var(--mono)}.re-add{margin:10px 0;min-height:40px!important;font:12px var(--mono)!important}.re-details{border-top:1px solid #3e5b62;margin-top:15px;padding-top:12px}.re-details summary{cursor:pointer;padding:8px 0;color:#e0d09b;font:13px var(--mono)}
.re-preview-card{border:1px solid #49636b;border-radius:5px;background:#0b1e27;padding:14px}.re-preview-card h3{font:11px var(--mono);letter-spacing:1.2px;color:#a3c0bb;margin:0 0 12px}.re-preview-card svg{display:block;width:100%;height:auto}.re-preview-name{font:23px var(--display);color:#f2de9d;overflow-wrap:anywhere;margin:0 0 8px}.re-summary{font:11px/1.8 var(--mono);margin-top:10px;color:#bcd4cb}.re-badge{display:inline-block;font:10px/1.5 var(--mono);padding:3px 7px;border:1px solid #4d746e;border-radius:3px;color:#88e2c9}.re-log{max-height:200px;overflow:auto;margin-top:8px;font:10px/1.7 var(--mono)}.re-log table{width:100%;border-collapse:collapse;text-align:left}.re-log td,.re-log th{padding:3px;border-bottom:1px solid #29414a}
.re-foot{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;background:#0a1b23;border-top:1px solid #48626a;padding:12px 24px;flex-shrink:0}.re-messages{min-width:0;flex:1;min-height:28px;font:11px/1.5 var(--mono)}#reStatus{color:#acd8c8;overflow-wrap:anywhere}#reValidation{color:#ffb2a2}#reDirty{color:#e6cc88;font:10px var(--mono)}.re-actions{display:flex;flex-wrap:wrap;gap:7px}.re-actions button{min-height:42px;padding:9px 14px;font:12px var(--mono)}.re-actions .primary{background:#71ddc0;border-color:#71ddc0;color:#082129}
.re-shell textarea{min-height:250px;resize:vertical;tab-size:2}.re-share-actions{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}.re-share-actions button{font:12px var(--mono)}.re-file{position:absolute;width:1px!important;height:1px!important;overflow:hidden;clip-path:inset(50%)}
#reTestBar{position:absolute;z-index:12;top:12px;left:50%;transform:translateX(-50%);width:min(640px,calc(100% - 200px));display:flex;justify-content:center;align-items:center;flex-wrap:wrap;gap:5px;padding:6px 9px;border:1px solid #607c78;border-radius:5px;background:#091d28ed}#reTestStats{font:10px/1.4 var(--mono);color:#b7e6d4;margin-right:8px}#reTestBar button{padding:6px 9px;min-height:34px;font:11px var(--mono);border:1px solid #65847c;border-radius:3px;background:#14323a;color:#d8ebdf}.re-pause-tools{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}
@media(max-width:900px){.re-workspace{grid-template-columns:minmax(0,1fr) 230px;gap:16px}.re-preview-card{padding:10px}.re-scroll{padding:16px}.re-toolbar,.re-foot{padding:12px 16px}}
@media(max-width:700px){#roomEditorOverlay{padding:0}#roomEditorOverlay .re-shell{height:100dvh;border-radius:0;border:0;max-height:none}.re-shell .menu-header{padding:12px 16px}.re-subtitle{font-size:10px}.re-workspace{grid-template-columns:minmax(0,1fr)}.re-preview{position:static;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.re-preview .re-test-history{grid-column:1/-1}.re-library{flex-basis:100%}.re-toolbar{gap:6px;padding-block:9px}.re-toolbar button{flex:1;min-height:34px;padding:5px 8px}.re-foot{padding:9px 12px;gap:6px}.re-messages{flex-basis:100%;min-height:16px}.re-actions{width:100%}.re-actions button{flex:1;padding:8px;min-width:0;font-size:11px}.re-grid{gap:12px}.re-row{grid-template-columns:minmax(90px,1.4fr) minmax(50px,1fr) minmax(50px,1fr) 32px;padding:9px;gap:5px}.re-wave{grid-template-columns:repeat(2,minmax(0,1fr))}.re-preview-name{font-size:19px}#reTestBar{top:91px;width:calc(100% - 24px)}#reTestBar button{min-height:40px}}
@media(max-height:500px){.re-shell .menu-header{padding:8px 16px}.re-shell h2{font-size:24px}.re-subtitle{display:none}.re-toolbar{padding:6px 16px}.re-toolbar label{font-size:10px}.re-toolbar select{margin-top:2px}.re-library{flex:1}.re-toolbar button{flex:0 0 auto}.re-foot{padding:6px 16px}.re-preview{position:static}}
.re-layout-open .re-shell .menu-header{padding:10px 20px}#reLayout{max-height:max(130px,calc(100dvh - 340px))}
.re-history-controls button,.re-layout-actions button,.re-wave-tools button{background:#133b98;color:#f9f5dc;border:2px solid #5270bf;border-radius:6px;cursor:pointer}.re-history-controls button:disabled,.re-layout-actions button:disabled,.re-wave-tools button:disabled{opacity:.4;cursor:default}.re-history-controls button:not(:disabled):hover,.re-layout-actions button:not(:disabled):hover,.re-wave-tools button:not(:disabled):hover{background:#234fae;border-color:#fff02e}
@media(max-height:500px){.re-layout-map{position:static}.re-layout-open .re-shell .menu-header{padding:6px 16px}#reLayout{max-height:150px}}
`;
function roomEditorField(path, label, kind = 'number', options = null, min = 0, max = 600, offset = 0) {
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
function roomEditorRows() {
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
