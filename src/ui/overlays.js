import { $ } from '../core/dom.js';
import { X_IDS } from '../rooms/experiment/room.js';
import { audio } from '../audio/audio.js';
import { menuUI } from '../game/520-menu.js';
import { menuSync } from '../game/540-contestant-pass-2.js';
import { roomEditorHUD } from '../game/570-room-editor-1.js';
import { touch } from '../input/keys.js';
import { world } from '../sim/state.js';
import { pres } from './state.js';
/** @param {string | null} name The overlay element id to show (null: none). */
export function setOverlayLocal(name) {
  document.body.dataset.mode = world.state.mode;
  audio.music(world.state.mode === 'play');
  for (const id of [
    ...X_IDS.map((id) => id + 'Guide'),
    'titleOverlay',
    'perkOverlay',
    'pauseOverlay',
    'howOverlay',
    'endOverlay',
    'mapOverlay',
    'coopOverlay',
    'recordsOverlay',
    'devOverlay',
    'gntGuide',
    'tiltGuide',
    'robGuide',
    'haloGuide',
    'gClassOverlay',
  ])
    $(id)?.classList.toggle('hidden', id !== name);
  $('touchPulse').classList.toggle('show', touch.used && world.state.mode === 'play');
}
// menuUI.ready is set by menuSetup and roomEditorOverlayEl by roomEditorSetup; until then their overlays don't exist.
/** @param {string | null} name */
export function setOverlay(name) {
  setOverlayLocal(name);
  if (menuUI.ready)
    for (const id of ['menuSettingsOverlay', 'menuConfirmOverlay', 'geoGuide', 'menuFeaturedOverlay'])
      $(id).classList.toggle('hidden', id !== name);
  if (pres.roomEditorOverlayEl) pres.roomEditorOverlayEl.classList.toggle('hidden', name !== 'roomEditorOverlay');
  menuSync(name);
  if (pres.roomEditorOverlayEl) roomEditorHUD();
}
/**
 * @param {string} title
 * @param {string} caption
 */
export function announce(title, caption, voice = '', duration = 2.5, sub = '') {
  world.state.hostQuiet = world.state.t + duration + 1;
  world.state.banner = { text: title, sub: sub, time: duration, max: duration };
  world.state.caption = caption;
  world.state.captionT = Math.max(duration + 2, 5);
  $('a11yStatus').textContent = caption;
  if (voice) audio.say(voice, true);
}
