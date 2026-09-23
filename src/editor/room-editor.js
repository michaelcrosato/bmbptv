import { STEP } from '../core/constants.js';
import { $, canvas } from '../core/dom.js';
import { audio } from '../audio/audio.js';
import { flightStart } from '../dev/flight-recorder.js';
import { devDownload } from '../dev/panel.js';
import { dev } from '../dev/state.js';
import { devDisable, devSessionAllowed, devStatus } from '../dev/tools.js';
import { ROOM_BLUEPRINTS, roomEditor } from './blueprints.js';
import {
  roomEditorClean,
  roomEditorClone,
  roomEditorParse,
  roomEditorPersist,
  roomEditorResetHistory,
} from './draft.js';
import { roomEditorRender } from './room-editor-ui.js';
import { clearInputs } from '../input/keys.js';
import { pauseGame } from '../net/dispatch.js';
import { recordCheckpoint, recordUUID } from '../records/records.js';
import { hudText, updateHUD } from '../render/hud.js';
import { render } from '../render/scene.js';
import { enterCircuitRoom } from '../sim/circuit.js';
import { hostileCount } from '../sim/encounters.js';
import { resetRun } from '../sim/run.js';
import { setMode, world } from '../sim/state.js';
import { update } from '../sim/step.js';
import { menuConfirm, menuOverlayFor, menuRestore, menuSnapshot, menuUI } from '../ui/menu.js';
import { setOverlay } from '../ui/overlays.js';
import { pres } from '../ui/state.js';
/** @typedef {import('../sim/encounters.js').Encounter} Encounter */
/** @typedef {import('../sim/secrets.js').RoomBlueprint} RoomBlueprint */
/** @param {string} text */
export function roomEditorStatus(text) {
  roomEditor.status = text;
  if ($('reStatus')) $('reStatus').textContent = text;
}
export function roomEditorDirty() {
  return JSON.stringify(roomEditor.draft) !== roomEditor.baseline;
}
/** @param {() => void} action runs now, or after the owner confirms discarding unsaved edits */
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
/** @param {string} id */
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
  const data = roomEditorClone(/** @type {RoomBlueprint} */ (copy ? roomEditor.draft : ROOM_BLUEPRINTS.money));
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
    roomEditorStatus(/** @type {Error} */ (error).message);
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
    roomEditorStatus(/** @type {Error} */ (error).message);
  }
}
/** @param {string} raw the text of a room export */
export function roomEditorImport(raw) {
  let plan;
  try {
    plan = roomEditorParse(raw);
  } catch (error) {
    roomEditorStatus(/** @type {Error} */ (error).message);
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
    roomEditorStatus(/** @type {Error} */ (error).message);
    return;
  }
  if (!devSessionAllowed()) {
    roomEditorStatus('Leave online co-op before starting a local room test.');
    return;
  }
  const begin = () => roomEditorRun(plan, watch, paused);
  if (
    !roomEditor.test &&
    /** @type {(string | undefined)[]} */ (['play', 'pause', 'dev']).includes(roomEditor.returnTo?.mode) &&
    world.p.lives > 0
  )
    menuConfirm(
      'START ROOM TEST?',
      'This ends your current run and starts a local room test. Test scores and records are not saved.',
      'Start room test',
      begin,
    );
  else begin();
}
/** @param {RoomBlueprint} plan */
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
/**
 * @param {Enemy} enemy
 * @param {number | null} side the door it came through; null for a placed starting enemy
 */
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
  const wave = /** @type {Encounter | null} */ (world.state.encounter),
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
