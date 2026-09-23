import { $ } from '../core/dom.js';
import { save, settings } from '../core/storage.js';
import { audio } from '../audio/audio.js';
import { setInputMode, touch } from '../input/keys.js';
import { enterImmersive } from './viewport.js';
// Show the saved settings in the settings form.
export function settingsFormSetup() {
  $('effects').checked = settings.fx;
  $('volume').value = Math.round(settings.volume * 100);
  $('musicVolume').value = Math.round(settings.musicVolume * 100);
  $('announcerVolume').value = Math.round(settings.announcerVolume * 100);
}
export function syncSettings() {
  $('geoGlow').checked = settings.geoGlow;
  document.body.classList.toggle('hide-hud', !settings.showHud);
  $('showHud').checked = settings.showHud;
  $('touchAuto').checked = settings.touchAuto;
  $('autoFullscreen').checked = settings.autoFullscreen;
  document.body.classList.toggle('no-crt', !settings.crt);
  $('crtBtn').setAttribute('aria-pressed', String(settings.crt));
  $('soundBtn').setAttribute('aria-pressed', String(!settings.muted));
  $('soundText').textContent = settings.muted ? 'SOUND OFF' : 'SOUND ON';
  audio.setVolume();
  save();
}
export function toggleSound() {
  audio.init();
  settings.muted = !settings.muted;
  syncSettings();
  if (settings.muted) audio.stopVoice();
}
// BOOT. Every load-time side effect runs from this one ordered list; modules only declare things, so the order in
// which modules load cannot change what runs first. Order matters: listeners registered earlier see events first.
/** @typedef {Event & { target: HTMLInputElement }} CheckboxChange A settings checkbox changed. */
export function settingsListenersSetup() {
  $('touchAuto').addEventListener('change', (/** @type {CheckboxChange} */ e) => {
    settings.touchAuto = e.target.checked;
    setInputMode(touch.used);
    save();
  });
  $('showHud').addEventListener('change', (/** @type {CheckboxChange} */ e) => {
    settings.showHud = e.target.checked;
    syncSettings();
  });
  $('autoFullscreen').addEventListener('change', (/** @type {CheckboxChange} */ e) => {
    settings.autoFullscreen = e.target.checked;
    save();
    if (settings.autoFullscreen) enterImmersive(true);
  });
}
