import { $ } from '../core/dom.js';
import { escapeHTML } from '../core/math.js';
import { devGunChoices } from '../dev/state.js';
import {
  ROOM_BLUEPRINTS,
  ROOM_EDITOR_ARENAS,
  ROOM_EDITOR_DOORS,
  ROOM_EDITOR_ENEMIES,
  ROOM_EDITOR_TABS,
  roomEditor,
} from './blueprints.js';
import {
  roomEditorClean,
  roomEditorClone,
  roomEditorField,
  roomEditorHistory,
  roomEditorHistoryUI,
  roomEditorPersist,
  roomEditorRead,
  roomEditorRemember,
  roomEditorRows,
} from './draft.js';
import {
  roomEditorAddFormation,
  roomEditorLayoutPoint,
  roomEditorLayoutPointer,
  roomEditorLayoutPreview,
  roomEditorLayoutRender,
  roomEditorMapMarkup,
  roomEditorMovePlaced,
  roomEditorPlacedAction,
  roomEditorPosition,
  roomEditorSelection,
} from './layout.js';
import {
  roomEditorChange,
  roomEditorClose,
  roomEditorDirty,
  roomEditorExport,
  roomEditorHUD,
  roomEditorImport,
  roomEditorLoad,
  roomEditorNew,
  roomEditorOpen,
  roomEditorPlay,
  roomEditorReturn,
  roomEditorRun,
  roomEditorSave,
  roomEditorStatus,
  roomEditorStep,
} from './room-editor.js';
import { SECRETS } from '../sim/secrets.js';
import { menuButton, menuConfirm, menuRestart, menuTemplate } from '../ui/menu.js';
import { pres } from '../ui/state.js';
/** @typedef {import('../sim/secrets.js').RoomBlueprint} RoomBlueprint */
/** @typedef {import('../sim/secrets.js').RoomTest} RoomTest */
/** @typedef {import('../sim/secrets.js').SpawnMixRow} SpawnMixRow */
/** @typedef {import('../sim/secrets.js').SpawnOverride} SpawnOverride */
/** @typedef {import('../sim/secrets.js').SpawnWave} SpawnWave */
/** @typedef {'mix' | 'overrides' | 'waves'} RoomEditorRowList The draft's editable row lists (data-re-add, data-re-remove). */
/** @typedef {Event & { target: HTMLInputElement }} RoomEditorInputEvent An input or change event from a room editor field. */
/**
 * @param {string} tab one of ROOM_EDITOR_TABS
 * @param {boolean} [focus]
 */
export function roomEditorSetTab(tab, focus = false) {
  const changed = roomEditor.tab !== tab;
  roomEditor.tab = tab;
  $('roomEditorOverlay').classList.toggle('re-layout-open', tab === 'layout');
  if (changed) /** @type {Element} */ (document.querySelector('#roomEditorOverlay .re-scroll')).scrollTop = 0;
  for (const el of /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll('[data-re-tab]'))) {
    const on = el.dataset.reTab === tab;
    el.setAttribute('aria-selected', String(on));
    el.tabIndex = on ? 0 : -1;
    if (on && focus) el.focus();
  }
  for (const el of /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll('[data-re-panel]')))
    el.hidden = el.dataset.rePanel !== tab;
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
    $('reValidation').textContent = /** @type {Error} */ (error).message;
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
    /** @param {number} n */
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
  // index.html #roomEditorTemplate: the editor's frame; roomEditorRender() fills its panels.
  const overlay = menuTemplate('roomEditorTemplate');
  $('screenWrap').append(overlay);
  $('reClose').addEventListener('click', roomEditorClose);
  $('reNew').addEventListener('click', () => roomEditorChange(() => roomEditorNew()));
  $('reDuplicate').addEventListener('click', () => roomEditorNew(true));
  $('reDelete').addEventListener('click', () =>
    menuConfirm(
      'DELETE SAVED ROOM?',
      'Delete this room from your device? Export it first if you want a backup.',
      'Delete room',
      () => {
        const id = roomEditor.selected;
        if (roomEditorPersist(roomEditor.rooms.filter((r) => r.id !== id))) roomEditorLoad('money');
      },
    ),
  );
  $('reExport').addEventListener('click', roomEditorExport);
  $('reSave').addEventListener('click', roomEditorSave);
  $('reWatch').addEventListener('click', () => roomEditorPlay(true));
  $('rePlay').addEventListener('click', () => roomEditorPlay(false));
  $('reLibrary').onchange = /** @param {RoomEditorInputEvent} e */ (e) => {
    const id = e.target.value;
    e.target.value = roomEditor.selected;
    roomEditorChange(() => roomEditorLoad(id));
  };
  /** @param {RoomEditorInputEvent} e */
  const updateDraft = (e) => {
    const el = e.target,
      path = el.dataset.rePath;
    if (!path) return;
    // WHY: typed any because a data-re-path walks into any part of the draft (a room field, a row of a list, a target pair).
    const keys = path.split('.'),
      key = /** @type {string} */ (keys.pop()),
      object = keys.reduce((o, k) => o[k], /** @type {any} */ (roomEditor.draft));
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
      Object.assign(object, roomEditorPosition(/** @type {string} */ (next), object.x, object.y));
      roomEditorSelection();
    }
    roomEditorPreview();
  };
  overlay.addEventListener('input', updateDraft);
  overlay.addEventListener('change', updateDraft);
  overlay.addEventListener('focusout', () => {
    roomEditor.historyKey = null;
  });
  overlay.addEventListener(
    'change',
    /** @param {RoomEditorInputEvent} e */ (e) => {
      const key = e.target.dataset.reBrush;
      if (key) {
        /** @type {Record<string, string | number | boolean>} */ (roomEditor.brush)[key] =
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
    },
  );
  overlay.addEventListener('pointerdown', roomEditorLayoutPointer);
  overlay.addEventListener(
    'pointermove',
    /** @param {PointerEvent} e */ (e) => {
      const drag = roomEditor.drag;
      if (!drag || drag.id !== e.pointerId) return;
      e.preventDefault();
      const q = roomEditorLayoutPoint(e);
      roomEditorMovePlaced(drag.x + q.x - drag.start.x, drag.y + q.y - drag.start.y, 'drag', roomEditor.brush.snap);
    },
  );
  /** @param {PointerEvent} e */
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
  overlay.addEventListener(
    'click',
    /** @param {MouseEvent & { target: Element }} e */ (e) => {
      const tab = /** @type {HTMLElement | null} */ (e.target.closest('[data-re-tab]'));
      if (tab) {
        roomEditorSetTab(/** @type {string} */ (tab.dataset.reTab));
        return;
      }
      const placed = /** @type {HTMLElement | null} */ (e.target.closest('[data-re-placed]'));
      if (placed) {
        roomEditorPlacedAction(/** @type {string} */ (placed.dataset.rePlaced));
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
      const rowAction = /** @type {HTMLElement | null} */ (e.target.closest('[data-re-wave-action]'));
      if (rowAction) {
        const rows = /** @type {RoomBlueprint} */ (roomEditor.draft).waves,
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
      const add = /** @type {HTMLElement | null} */ (e.target.closest('[data-re-add]')),
        remove = /** @type {HTMLElement | null} */ (e.target.closest('[data-re-remove]'));
      if (add) {
        const key = /** @type {RoomEditorRowList} */ (add.dataset.reAdd),
          rows = /** @type {(SpawnMixRow | SpawnOverride | SpawnWave)[]} */ (
            /** @type {RoomBlueprint} */ (roomEditor.draft)[key]
          ),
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
        const key = /** @type {RoomEditorRowList} */ (remove.dataset.reRemove),
          index = Number(remove.dataset.index);
        roomEditorRemember();
        /** @type {RoomBlueprint} */ (roomEditor.draft)[key].splice(index, 1);
        roomEditorRows();
        roomEditorPreview();
      }
    },
  );
  overlay.addEventListener(
    'keydown',
    /** @param {KeyboardEvent & { target: Element }} e */ (e) => {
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
    },
  );
  $('reImportFileButton').onclick = () => $('reImportFile').click();
  $('reImportFile').onchange = /** @param {RoomEditorInputEvent} e */ async (e) => {
    const file = /** @type {FileList} */ (e.target.files)[0];
    if (!file) return;
    try {
      if (file.size > 250000) throw new Error('Room files must be smaller than 250 KB.');
      roomEditorImport(await file.text());
    } catch (error) {
      roomEditorStatus(/** @type {Error} */ (error).message);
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
  $('roomEditorTitle').addEventListener('click', roomEditorOpen);
  $('roomEditorPause').addEventListener('click', roomEditorOpen);
  const devButton = menuButton('roomEditorDev', 'Open room editor', roomEditorOpen);
  /** @type {Element} */ (document.querySelector('#dev-panel-rooms')).prepend(devButton);
  $('screenWrap').append(menuTemplate('reTestBarTemplate'));
  $('reTestEdit').addEventListener('click', roomEditorOpen);
  $('reTestRestart').addEventListener('click', () =>
    roomEditorRun(
      /** @type {RoomTest} */ (roomEditor.test).plan,
      /** @type {RoomTest} */ (roomEditor.test).watch,
      /** @type {RoomTest} */ (roomEditor.test).paused,
    ),
  );
  $('reTestFrame').addEventListener('click', () => roomEditorStep(1));
  $('reTestStep').addEventListener('click', () => roomEditorStep());
  $('rePauseReturn').addEventListener('click', roomEditorReturn);
  $('reEndEdit').addEventListener('click', roomEditorReturn);

  pres.roomEditorOverlayEl = overlay;

  $('againBtn').addEventListener(
    'click',
    /** @param {Event} e */ (e) => {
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
