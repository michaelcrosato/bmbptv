import { $ } from '../core/dom.js';
import { escapeHTML } from '../core/math.js';
import {
  ROOM_BLUEPRINTS,
  ROOM_EDITOR_ARENAS,
  ROOM_EDITOR_DOORS,
  ROOM_EDITOR_ENEMIES,
  ROOM_EDITOR_TABS,
  roomEditor,
} from '../editor/blueprints.js';
import { devGunChoices } from './410-dev-tools-1.js';
import { menuButton, menuConfirm, menuEl, menuHeader, menuNewOverlay, menuRestart } from './520-menu.js';
import {
  roomEditorAddFormation,
  roomEditorChange,
  roomEditorClean,
  roomEditorClone,
  roomEditorClose,
  roomEditorDirty,
  roomEditorExport,
  roomEditorField,
  roomEditorHUD,
  roomEditorHistory,
  roomEditorHistoryUI,
  roomEditorImport,
  roomEditorLayoutPoint,
  roomEditorLayoutPointer,
  roomEditorLayoutPreview,
  roomEditorLayoutRender,
  roomEditorLoad,
  roomEditorMapMarkup,
  roomEditorMovePlaced,
  roomEditorNew,
  roomEditorOpen,
  roomEditorPersist,
  roomEditorPlacedAction,
  roomEditorPlay,
  roomEditorPosition,
  roomEditorRead,
  roomEditorRemember,
  roomEditorReturn,
  roomEditorRows,
  roomEditorRun,
  roomEditorSave,
  roomEditorSelection,
  roomEditorStatus,
  roomEditorStep,
} from './570-room-editor-1.js';
import { SECRETS } from '../sim/secrets.js';
import { pres } from '../ui/state.js';
export function roomEditorSetTab(tab, focus = false) {
  const changed = roomEditor.tab !== tab;
  roomEditor.tab = tab;
  $('roomEditorOverlay').classList.toggle('re-layout-open', tab === 'layout');
  if (changed) document.querySelector('#roomEditorOverlay .re-scroll').scrollTop = 0;
  for (const el of document.querySelectorAll('[data-re-tab]')) {
    const on = el.dataset.reTab === tab;
    el.setAttribute('aria-selected', String(on));
    el.tabIndex = on ? 0 : -1;
    if (on && focus) el.focus();
  }
  for (const el of document.querySelectorAll('[data-re-panel]')) el.hidden = el.dataset.rePanel !== tab;
}
export function roomEditorRender() {
  if (!$('reForm') || !roomEditor.draft) return;
  const p = roomEditor.draft,
    f = roomEditorField;
  $('reLibrary').innerHTML =
    '<optgroup label="Game rooms">' +
    Object.entries(ROOM_BLUEPRINTS)
      .map(
        ([id, r]) =>
          '<option value="' + id + '">' + escapeHTML(r.name) + (SECRETS[id] ? ' · Secret' : '') + '</option>',
      )
      .join('') +
    '</optgroup><optgroup label="My saved rooms">' +
    roomEditor.rooms.map((r) => '<option value="' + r.id + '">' + escapeHTML(r.name) + '</option>').join('') +
    '</optgroup>' +
    (!Object.hasOwn(ROOM_BLUEPRINTS, roomEditor.selected) && !roomEditor.rooms.some((r) => r.id === roomEditor.selected)
      ? '<option value="' + roomEditor.selected + '">' + escapeHTML(p.name) + ' · Draft</option>'
      : '');
  $('reLibrary').value = roomEditor.selected;
  $('reDelete').disabled = !roomEditor.rooms.some((r) => r.id === roomEditor.selected);
  $('reSave').textContent = Object.hasOwn(ROOM_BLUEPRINTS, p.id) ? 'Save a copy' : 'Save room';
  $('reRoomPanel').innerHTML =
    '<div class="re-grid">' +
    f('name', 'Room name', 'text') +
    f('arena', 'Arena appearance', 'select', ROOM_EDITOR_ARENAS) +
    f('color', 'Accent color', 'color') +
    f('entry', 'Player entry', 'select', Object.fromEntries(ROOM_EDITOR_DOORS.map((n, i) => [i, n]))) +
    f('weapon', 'First weapon pickup', 'select', { none: 'No weapon pickup', ...devGunChoices }) +
    f('hazard', 'Floor attacks', 'select', { none: 'None', air: 'Air strikes', heat: 'Heat marks' }) +
    f('supplyInterval', 'Weapon supply interval (s)', 'number', null, 0.5, 120) +
    f('hazardInterval', 'Floor attack interval (s)', 'number', null, 0.5, 60) +
    '</div>' +
    f('supplies', 'Drop weapon supplies during combat', 'check') +
    '<p class="re-note">All arenas use the same four-door layout. Room tests start with three lives and Wipe Pocket.</p>';
  $('reSpawningPanel').innerHTML =
    '<div class="re-grid">' +
    f('mode', 'Spawning mode', 'select', {
      adaptive: 'Adaptive pressure',
      schedule: 'Timed waves',
      layout: 'Starting enemies only',
    }) +
    f('duration', 'Arrival duration (s)', 'number', null, 1, 600) +
    f('cap', 'Maximum active enemies', 'number', null, 1, 200) +
    f('warning', 'Door warning (s)', 'number', null, 0, 5) +
    '</div><section id="reAdaptive"><h3 class="re-section-title">Pace + entry doors</h3><div class="re-grid">' +
    f('target.0', 'Early target count', 'number', null, 1, 200) +
    f('target.1', 'Late target count', 'number', null, 1, 200) +
    f('burst', 'Base group size', 'number', null, 1, 50) +
    f('interval', 'Base group interval (s)', 'number', null, 0.1, 30) +
    f('startDelay', 'First group delay (s)', 'number', null, 0, 30) +
    f('doors', 'Door order (N, E, S, W)', 'doors') +
    f('doorMode', 'Choose doors', 'select', { cycle: 'Follow the door order', random: 'Random from the door list' }) +
    f('doorBatch', 'Spawns before switching door', 'number', null, 1, 50) +
    '</div>' +
    f('avoidPlayer', 'Use another allowed door when the player is camping an entrance', 'check') +
    f('adaptivePace', 'Refill faster when the arena is quiet; slow down when crowded', 'check') +
    f('surge', 'Add periodic surges and a final rush', 'check') +
    '<details class="re-details"><summary>How adaptive pacing works</summary><p class="re-note">The target ramps from early to late. Below 55% of target, groups gain two enemies and the refill timer shortens to 0.14 seconds. Group intervals run at 60% below target and 130% above 130% of target. Surges run at seconds 8–12 of each 12-second cycle and during the final 10 seconds, adding six to the target and two to each group. Door warnings add to the time between groups. The active cap is always respected; pending arrivals stop at the room deadline.</p></details><h3 class="re-section-title">Enemy mix</h3><p class="re-note">Weights set relative odds. A row becomes available at its “From slot” within each repeating cycle. Fixed overrides take priority.</p><div id="reMix" class="re-rows"></div><button type="button" class="secondary re-add" data-re-add="mix">+ Add enemy</button><details class="re-details" id="reOverrideDetails"><summary>Repeating spawn cycle + fixed enemies</summary><div class="re-grid">' +
    f('cycle', 'Spawn cycle length', 'number', null, 1, 1000) +
    '</div><p class="re-note">Slots start at 1 and repeat when the cycle ends. “Every N slots” of 0 replaces just that slot. The first matching override wins.</p><div id="reOverrides" class="re-rows"></div><button type="button" class="secondary re-add" data-re-add="overrides">+ Add fixed enemy</button></details></section><section id="reSchedule"><h3 class="re-section-title">Timed waves</h3><p class="re-note">Times are seconds after room entry. Counts are shared across each wave’s listed doors in order. Warnings appear before arrival when time allows. If the active cap is full, enemies queue until space opens; queued enemies still arrive after the clock ends. Clear them all to finish.</p><div id="reWaves" class="re-rows"></div><button type="button" class="secondary re-add" data-re-add="waves">+ Add wave</button></section>';
  roomEditorRows();
  roomEditorLayoutRender();
  roomEditorSetTab(roomEditor.tab);
  $('reStatus').textContent = roomEditor.status;
  try {
    $('reJSON').value = JSON.stringify({ format: 'bmbp-room', version: 2, room: roomEditorClean(p) }, null, 2);
  } catch {}
  roomEditorPreview();
}
export function roomEditorPreview() {
  const p = roomEditor.draft;
  if (!p) return;
  $('reAdaptive').hidden = p.mode !== 'adaptive';
  $('reSchedule').hidden = p.mode !== 'schedule';
  let valid;
  try {
    valid = roomEditorClean(p);
    $('reValidation').textContent = '';
  } catch (error) {
    $('reValidation').textContent = error.message;
  }
  for (const id of ['reSave', 'rePlay', 'reWatch', 'reExport']) $(id).disabled = !valid;
  roomEditorHistoryUI();
  $('reInspectStart').disabled = !valid;
  $('reDirty').textContent = roomEditorDirty()
    ? 'UNSAVED CHANGES'
    : Object.hasOwn(ROOM_BLUEPRINTS, p.id)
      ? 'GAME DEFAULT'
      : 'SAVED LOCALLY';
  if (!valid) return;
  $('rePreviewName').textContent = p.name;
  $('reSource').textContent = p.source ? 'Based on ' + ROOM_BLUEPRINTS[p.source].name : 'New room';
  let timeline =
      '<path d="M28 130H570M28 20V130" stroke="#638179" fill="none"/><text x="28" y="151" fill="#adc9bf" font-size="14">0s</text><text x="570" y="151" fill="#adc9bf" text-anchor="end" font-size="14">' +
      p.duration +
      's</text>',
    summary;
  if (p.mode === 'layout') {
    timeline =
      '<text x="300" y="70" text-anchor="middle" fill="' +
      p.color +
      '" font-size="25">' +
      p.initialEnemies.length +
      ' enemies ready at entry</text><text x="300" y="108" text-anchor="middle" fill="#bcd4cb" font-size="16">No later arrivals</text>';
    summary = 'Defeat the starting enemies to finish. No arrival timer.';
  } else if (p.mode === 'adaptive') {
    const y = (n) => 128 - (n / p.cap) * 100;
    timeline +=
      '<path d="M28 128L28 ' +
      y(p.target[0]) +
      'L570 ' +
      y(p.target[1]) +
      'V128Z" fill="' +
      p.color +
      '" opacity=".22"/><path d="M28 ' +
      y(p.target[0]) +
      'L570 ' +
      y(p.target[1]) +
      '" stroke="' +
      p.color +
      '" stroke-width="4" fill="none"/><text x="36" y="18" fill="#e2e9d6" font-size="15">' +
      p.target[0] +
      ' → ' +
      p.target[1] +
      ' target / ' +
      p.cap +
      ' cap</text>';
    const total = p.mix.reduce((n, r) => n + r.weight, 0);
    summary =
      'Target enemies on screen, before surges.<br>' +
      p.mix
        .map(
          (r) =>
            escapeHTML(ROOM_EDITOR_ENEMIES[r.type]) +
            ': ' +
            Math.round((r.weight / total) * 100) +
            '%' +
            (r.from ? ' from slot ' + (r.from + 1) : ''),
        )
        .join('<br>') +
      (p.overrides.length ? '<br>' + p.overrides.length + ' fixed spawn rules.' : '');
  } else {
    let events = 0,
      total = 0;
    for (const [i, w] of p.waves.entries())
      for (let t = w.at; t <= w.until + 1e-7;) {
        total += w.count;
        if (events < 300)
          timeline +=
            '<circle cx="' +
            (28 + (t / p.duration) * 542) +
            '" cy="' +
            (32 + (i % 6) * 16) +
            '" r="5" fill="' +
            p.color +
            '"/>';
        events++;
        if (!w.every) break;
        t += w.every;
      }
    summary =
      total +
      ' enemies in ' +
      events +
      ' waves.<br>' +
      p.cap +
      ' active at once; excess enemies queue.<br>Each dot marks a scheduled wave.';
  }
  $('reTimeline').innerHTML = timeline;
  $('reSummary').innerHTML = p.initialEnemies.length + ' starting enemies.<br>' + summary;
  $('reArena').innerHTML = roomEditorMapMarkup();
  roomEditorLayoutPreview();
  const last = roomEditor.lastTest;
  $('reHistory').hidden = !last;
  if (last) {
    $('reHistoryName').textContent = last.name + ' · ' + last.total + ' spawned';
    $('reLog').innerHTML =
      '<table><thead><tr><th>Time</th><th>Enemy</th><th>Arrival</th></tr></thead><tbody>' +
      last.log
        .slice()
        .reverse()
        .map(
          (r) =>
            '<tr><td>' +
            r.time.toFixed(2) +
            's</td><td>' +
            escapeHTML(ROOM_EDITOR_ENEMIES[r.type] || r.type) +
            '</td><td>' +
            (r.side === null ? 'Placed · ' + Math.round(r.x) + ', ' + Math.round(r.y) : ROOM_EDITOR_DOORS[r.side]) +
            '</td></tr>',
        )
        .join('') +
      '</tbody></table>';
  }
}
export function roomEditorSetup() {
  roomEditorRead();
  const overlay = menuNewOverlay('roomEditorOverlay', 'reHeading'),
    card = menuEl('div', 'modal-card menu-dialog re-shell');
  const head = menuHeader(
    'BMBP / BUILD + PLAY',
    'ROOM EDITOR',
    'reHeading',
    menuButton('reClose', '← Back', roomEditorClose),
  );
  head.firstElementChild.append(
    menuEl('p', 're-subtitle', 'Create rooms. Tune enemy arrivals. Play, watch, and refine.'),
  );
  card.append(head);
  const toolbar = menuEl(
    'div',
    're-toolbar',
    '<label class="re-library" for="reLibrary">ROOM LIBRARY<select id="reLibrary"></select></label>',
  );
  toolbar.append(
    menuButton('reNew', 'New room', () => roomEditorChange(() => roomEditorNew())),
    menuButton('reDuplicate', 'Duplicate', () => roomEditorNew(true)),
    menuButton('reDelete', 'Delete', () =>
      menuConfirm(
        'DELETE SAVED ROOM?',
        'Delete this room from your device? Export it first if you want a backup.',
        'Delete room',
        () => {
          const id = roomEditor.selected;
          if (roomEditorPersist(roomEditor.rooms.filter((r) => r.id !== id))) roomEditorLoad('money');
        },
      ),
    ),
  );
  card.append(toolbar);
  const scroll = menuEl('div', 're-scroll'),
    workspace = menuEl('div', 're-workspace'),
    form = menuEl('div', 're-form');
  form.id = 'reForm';
  form.innerHTML =
    '<div class="re-tabs" role="tablist" aria-label="Room editor sections">' +
    [
      ['room', 'Room'],
      ['layout', 'Layout'],
      ['spawning', 'Spawning'],
      ['share', 'Import / export'],
    ]
      .map(
        ([id, label]) =>
          '<button type="button" id="reTab-' +
          id +
          '" role="tab" data-re-tab="' +
          id +
          '" aria-controls="rePanel-' +
          id +
          '">' +
          label +
          '</button>',
      )
      .join('') +
    '</div><div class="re-history-controls"><button type="button" id="reUndo" disabled>↶ Undo</button><button type="button" id="reRedo" disabled>↷ Redo</button><small>Ctrl/Cmd+Z · Shift+Z to redo · Ctrl/Cmd+S to save</small></div><section id="rePanel-room" class="re-panel" role="tabpanel" aria-labelledby="reTab-room" data-re-panel="room"><div id="reRoomPanel"></div></section><section id="rePanel-layout" class="re-panel" role="tabpanel" aria-labelledby="reTab-layout" data-re-panel="layout" hidden><div id="reLayoutPanel"></div></section><section id="rePanel-spawning" class="re-panel" role="tabpanel" aria-labelledby="reTab-spawning" data-re-panel="spawning" hidden><div id="reSpawningPanel"></div></section><section id="rePanel-share" class="re-panel" role="tabpanel" aria-labelledby="reTab-share" data-re-panel="share" hidden><h3 class="re-section-title">Take your room with you</h3><p class="re-note">Export a room file to back it up, share it, or hand it off for a game update. Import a file or paste an exported room below. Imports open as new drafts.</p><div class="re-share-actions"><button type="button" id="reImportFileButton">Import room file</button><button type="button" id="reCopyJSON">Copy current room JSON</button></div><input id="reImportFile" class="re-file" type="file" accept=".json,application/json" tabindex="-1"><label class="re-field" for="reJSON"><span>Room JSON</span><textarea id="reJSON" spellcheck="false"></textarea></label><div class="re-share-actions"><button type="button" id="reImportJSON">Import pasted JSON</button></div><p class="re-note">Rooms save only on this device. Room files contain ordinary enemies and their spawn settings. Maximum file size: 250 KB.</p></section>';
  const preview = menuEl(
    'aside',
    're-preview',
    '<section class="re-preview-card"><h3>ROOM PREVIEW</h3><p id="rePreviewName" class="re-preview-name"></p><span id="reSource" class="re-badge"></span><svg id="reArena" viewBox="0 0 960 560" role="img" aria-label="Room entry doors and player start"></svg><p class="re-note">Lit doors spawn enemies. Gold marks the player entry.</p></section><section class="re-preview-card"><h3>ARRIVAL TIMELINE</h3><svg id="reTimeline" viewBox="0 0 600 165" role="img" aria-label="Enemy arrival timeline"></svg><div id="reSummary" class="re-summary"></div></section><section id="reHistory" class="re-preview-card re-test-history" hidden><h3>LAST TEST · RECENT SPAWNS</h3><div id="reHistoryName" class="re-summary"></div><div id="reLog" class="re-log" tabindex="0" aria-label="Recent enemy spawns"></div></section>',
  );
  workspace.append(form, preview);
  scroll.append(workspace);
  card.append(scroll);
  const foot = menuEl(
      'footer',
      're-foot',
      '<div class="re-messages"><span id="reDirty"></span><div id="reStatus" role="status"></div><div id="reValidation" role="status"></div></div>',
    ),
    actions = menuEl('div', 're-actions');
  actions.append(
    menuButton('reExport', 'Export', roomEditorExport),
    menuButton('reSave', 'Save room', roomEditorSave),
    menuButton('reWatch', 'Watch spawns', () => roomEditorPlay(true)),
    menuButton('rePlay', 'Play room', () => roomEditorPlay(false), 'primary'),
  );
  foot.append(actions);
  card.append(foot);
  overlay.append(card);
  $('reLibrary').onchange = (e) => {
    const id = e.target.value;
    e.target.value = roomEditor.selected;
    roomEditorChange(() => roomEditorLoad(id));
  };
  const updateDraft = (e) => {
    const el = e.target,
      path = el.dataset.rePath;
    if (!path) return;
    const keys = path.split('.'),
      key = keys.pop(),
      object = keys.reduce((o, k) => o[k], roomEditor.draft);
    const next =
      el.type === 'checkbox'
        ? el.checked
        : el.dataset.kind === 'doors'
          ? el.value
              .toUpperCase()
              .split(/[\s,]+/)
              .filter(Boolean)
              .map((s) => 'NESW'.indexOf(s))
          : el.type === 'number'
            ? el.value === ''
              ? NaN
              : Number(el.value) - Number(el.dataset.offset || 0)
            : path === 'entry'
              ? Number(el.value)
              : el.value;
    if (JSON.stringify(object[key]) === JSON.stringify(next)) return;
    roomEditorRemember(path);
    object[key] = next;
    if (path.startsWith('initialEnemies.') && key === 'type') {
      Object.assign(object, roomEditorPosition(next, object.x, object.y));
      roomEditorSelection();
    }
    roomEditorPreview();
  };
  overlay.addEventListener('input', updateDraft);
  overlay.addEventListener('change', updateDraft);
  overlay.addEventListener('focusout', () => {
    roomEditor.historyKey = null;
  });
  overlay.addEventListener('change', (e) => {
    const key = e.target.dataset.reBrush;
    if (key) {
      roomEditor.brush[key] =
        key === 'snap'
          ? e.target.checked
          : ['count', 'spacing'].includes(key)
            ? Number(e.target.value)
            : e.target.value;
      roomEditorLayoutPreview();
    }
    if (e.target.id === 'rePlacedList') {
      roomEditor.placed = Number(e.target.value);
      roomEditorSelection();
      roomEditorPreview();
    }
  });
  overlay.addEventListener('pointerdown', roomEditorLayoutPointer);
  overlay.addEventListener('pointermove', (e) => {
    const drag = roomEditor.drag;
    if (!drag || drag.id !== e.pointerId) return;
    e.preventDefault();
    const q = roomEditorLayoutPoint(e);
    roomEditorMovePlaced(drag.x + q.x - drag.start.x, drag.y + q.y - drag.start.y, 'drag', roomEditor.brush.snap);
  });
  const endDrag = (e) => {
    if (roomEditor.drag?.id === e.pointerId) {
      roomEditor.drag = null;
      roomEditor.historyKey = null;
    }
  };
  overlay.addEventListener('pointerup', endDrag);
  overlay.addEventListener('pointercancel', endDrag);
  overlay.addEventListener('keyup', () => {
    roomEditor.historyKey = null;
  });
  overlay.addEventListener('click', (e) => {
    const tab = e.target.closest('[data-re-tab]');
    if (tab) {
      roomEditorSetTab(tab.dataset.reTab);
      return;
    }
    const placed = e.target.closest('[data-re-placed]');
    if (placed) {
      roomEditorPlacedAction(placed.dataset.rePlaced);
      return;
    }
    if (e.target.id === 'rePlaceCenter') {
      roomEditorAddFormation();
      return;
    }
    if (e.target.id === 'reInspectStart') {
      roomEditorPlay(true, true);
      return;
    }
    if (e.target.id === 'reUndo' || e.target.id === 'reRedo') {
      roomEditorHistory(e.target.id === 'reRedo');
      return;
    }
    const rowAction = e.target.closest('[data-re-wave-action]');
    if (rowAction) {
      const rows = roomEditor.draft.waves,
        i = Number(rowAction.dataset.index),
        action = rowAction.dataset.reWaveAction,
        to = action === 'up' ? i - 1 : i + 1;
      if (action === 'duplicate' && rows.length >= 40) {
        roomEditorStatus('Maximum 40 waves.');
        return;
      }
      if (action !== 'duplicate' && (to < 0 || to >= rows.length)) return;
      roomEditorRemember();
      if (action === 'duplicate') rows.splice(i + 1, 0, roomEditorClone(rows[i]));
      else [rows[i], rows[to]] = [rows[to], rows[i]];
      roomEditorRows();
      roomEditorPreview();
      roomEditorStatus(
        action === 'duplicate'
          ? 'Wave duplicated. Edit its time or enemy to vary it.'
          : 'Wave order updated. Earlier rows win ties at the same time.',
      );
      return;
    }
    const add = e.target.closest('[data-re-add]'),
      remove = e.target.closest('[data-re-remove]');
    if (add) {
      const key = add.dataset.reAdd,
        rows = roomEditor.draft[key],
        max = { mix: 30, overrides: 64, waves: 40 }[key];
      if (rows.length >= max) {
        roomEditorStatus('Maximum ' + max + ' rows.');
        return;
      }
      roomEditorRemember();
      rows.push(
        key === 'mix'
          ? { type: 'grunt', weight: 10, from: 0 }
          : key === 'overrides'
            ? { type: 'jeep', at: 0, every: 0 }
            : { type: 'grunt', at: 0, every: 0, until: 0, count: 4, doors: [0] },
      );
      roomEditorRows();
      roomEditorPreview();
    }
    if (remove) {
      const key = remove.dataset.reRemove,
        index = Number(remove.dataset.index);
      roomEditorRemember();
      roomEditor.draft[key].splice(index, 1);
      roomEditorRows();
      roomEditorPreview();
    }
  });
  overlay.addEventListener('keydown', (e) => {
    if (e.target.matches('[data-re-tab]') && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
      e.preventDefault();
      const tabs = ROOM_EDITOR_TABS,
        i = tabs.indexOf(roomEditor.tab);
      roomEditorSetTab(
        e.key === 'Home'
          ? 'room'
          : e.key === 'End'
            ? 'share'
            : tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length],
        true,
      );
    }
  });
  $('reImportFileButton').onclick = () => $('reImportFile').click();
  $('reImportFile').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      if (file.size > 250000) throw new Error('Room files must be smaller than 250 KB.');
      roomEditorImport(await file.text());
    } catch (error) {
      roomEditorStatus(error.message);
    } finally {
      e.target.value = '';
    }
  };
  $('reImportJSON').onclick = () => roomEditorImport($('reJSON').value);
  $('reCopyJSON').onclick = async () => {
    try {
      const raw = JSON.stringify({ format: 'bmbp-room', version: 2, room: roomEditorClean(roomEditor.draft) }, null, 2);
      $('reJSON').value = raw;
      await navigator.clipboard.writeText(raw);
      roomEditorStatus('Room JSON copied.');
    } catch {
      roomEditorStatus('Use Export to download this room, or select and copy the JSON.');
    }
  };
  const title = menuButton('roomEditorTitle', 'Room editor', roomEditorOpen, 'show-button');
  document.querySelector('.show-utility').append(title);
  const pause = menuButton('roomEditorPause', 'Room editor', roomEditorOpen);
  document.querySelector('#pauseOverlay .menu-action-list').append(pause);
  const devButton = menuButton('roomEditorDev', 'Open room editor', roomEditorOpen);
  document.querySelector('#dev-panel-rooms').prepend(devButton);
  const bar = menuEl('div', '', '<span id="reTestStats"></span>');
  bar.id = 'reTestBar';
  bar.hidden = true;
  bar.append(
    menuButton('reTestEdit', 'Edit room', roomEditorOpen),
    menuButton('reTestRestart', 'Restart', () =>
      roomEditorRun(roomEditor.test.plan, roomEditor.test.watch, roomEditor.test.paused),
    ),
  );
  $('screenWrap').append(bar);
  const pauseTools = menuEl('div', 're-pause-tools');
  pauseTools.id = 'rePauseTools';
  pauseTools.hidden = true;
  pauseTools.append(
    menuButton('reTestFrame', 'Advance 1 frame', () => roomEditorStep(1)),
    menuButton('reTestStep', 'Advance 1 second', () => roomEditorStep()),
    menuButton('rePauseReturn', 'End test + edit', roomEditorReturn),
  );
  document.querySelector('#pauseOverlay .menu-body').append(pauseTools);
  const end = menuButton('reEndEdit', 'Back to room editor', roomEditorReturn);
  end.hidden = true;
  document.querySelector('#endOverlay .menu-result-actions').append(end);

  pres.roomEditorOverlayEl = overlay;

  $('againBtn').addEventListener(
    'click',
    (e) => {
      if (roomEditor.test) {
        e.preventDefault();
        e.stopImmediatePropagation();
        menuRestart();
      }
    },
    true,
  );
  roomEditorHUD();
}
