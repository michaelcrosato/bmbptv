import { clamp } from './math.js';
// BROWSER STORAGE. Every key the game keeps in localStorage/sessionStorage, in one place.
// Renaming a key (or changing the shape saved under it) forgets what players have saved.
export const STORAGE = Object.freeze({
  settings: 'bmbp-tv-v1', // sound, display and control settings + best score (no version field)
  records: 'bmbp-records-v1', // player records { version: 1, rows, teams }
  dev: 'bmbp-dev-tools-v1', // dev panel { version: 2, values (only the changed ones), presets }
  camera: 'bmbp-camera-v1', // camera choice per screen orientation
  roomEditor: 'bmbp-room-editor-v1', // room editor library { version: 2, rooms }
  coopName: 'bmbp5-name', // co-op display name (plain string)
  coopSession: 'bmbp5-session-', // sessionStorage, + room code: token for rejoining a co-op room
  openRecord: 'bmbp-open-record', // sessionStorage flag: reopen the records screen after cloud sign-in
});
// SETTINGS: the player's saved preferences and best score (STORAGE.settings); save() writes them back.
// storageOK says whether the browser let the game read or write them.
export function loadSettings() {
  let storageOK = true,
    saved = /** @type {Record<string, any>} */ ({});
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE.settings) || '{}');
    saved = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  } catch {
    storageOK = false;
  }
  return {
    storageOK,
    best: Number.isFinite(saved.best) ? Math.max(0, Math.floor(saved.best)) : 0,
    muted: saved.muted === true,
    crt: saved.crt !== false,
    fx: typeof saved.fx === 'boolean' ? saved.fx : !matchMedia('(prefers-reduced-motion: reduce)').matches,
    volume: Number.isFinite(saved.volume) ? clamp(saved.volume, 0, 1) : 0.65,
    musicVolume: Number.isFinite(saved.musicVolume) ? clamp(saved.musicVolume, 0, 1) : 0.55,
    announcerVolume: Number.isFinite(saved.announcerVolume) ? clamp(saved.announcerVolume, 0, 1) : 0.85,
    touchAuto: saved.touchAuto !== false,
    showHud: saved.showHud !== false,
    autoFullscreen: saved.autoFullscreen !== false,
    geoGlow: saved.geoGlow !== false,
  };
}
export const settings = loadSettings();
export function save() {
  try {
    localStorage.setItem(
      STORAGE.settings,
      JSON.stringify({
        best: settings.best,
        muted: settings.muted,
        crt: settings.crt,
        fx: settings.fx,
        volume: settings.volume,
        musicVolume: settings.musicVolume,
        announcerVolume: settings.announcerVolume,
        touchAuto: settings.touchAuto,
        showHud: settings.showHud,
        autoFullscreen: settings.autoFullscreen,
        geoGlow: settings.geoGlow,
      }),
    );
    settings.storageOK = true;
    return true;
  } catch {
    settings.storageOK = false;
    return false;
  }
}
