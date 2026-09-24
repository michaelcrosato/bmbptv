// Player settings, saved on this device. The effects switch defaults to the system's reduced-motion preference.
import type {SaveKey} from './store.ts';

export interface Settings {
  muted: boolean;
  volume: number;          // master, 0..1
  musicVolume: number;
  announcerVolume: number;
  effects: boolean;        // screen shake, flashes and decorative motion
  crt: boolean;            // CRT scanlines overlay
  glow: boolean;           // neon room glow
  showHud: boolean;
  autoFullscreen: boolean;
  touchAuto: boolean;      // touch auto-fire
  captions: boolean;       // on-screen captions for the host's lines
  best: number;            // best route score on this device
}

export function defaultSettings(reducedMotion = false): Settings {
  return {muted: false, volume: 0.65, musicVolume: 0.55, announcerVolume: 0.85, effects: !reducedMotion, crt: true,
    glow: true, showHud: true, autoFullscreen: true, touchAuto: true, captions: false, best: 0};
}

const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);
const unit = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : d);

function readSettings(raw: unknown, reducedMotion: boolean): Settings | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const r = raw as Record<string, unknown>, d = defaultSettings(reducedMotion);
  return {
    muted: bool(r.muted, d.muted), volume: unit(r.volume, d.volume), musicVolume: unit(r.musicVolume, d.musicVolume),
    announcerVolume: unit(r.announcerVolume, d.announcerVolume), effects: bool(r.effects ?? r.fx, d.effects),
    crt: bool(r.crt, d.crt), glow: bool(r.glow ?? r.geoGlow, d.glow), showHud: bool(r.showHud, d.showHud),
    autoFullscreen: bool(r.autoFullscreen, d.autoFullscreen), touchAuto: bool(r.touchAuto, d.touchAuto),
    captions: bool(r.captions, d.captions),
    best: typeof r.best === 'number' && Number.isFinite(r.best) ? Math.max(0, Math.floor(r.best)) : d.best,
  };
}

export function settingsKey(reducedMotion: boolean): SaveKey<Settings> {
  return {name: 'bmbp2-settings', version: 1, maxBytes: 4000, defaults: () => defaultSettings(reducedMotion),
    read: raw => readSettings(raw, reducedMotion)};
}

// The legacy game's settings key, read once by the importer and never changed.
export function legacySettingsKey(reducedMotion: boolean): SaveKey<Settings> {
  return {name: 'bmbp-tv-v1', version: 0, maxBytes: 4000, defaults: () => defaultSettings(reducedMotion),
    read: raw => readSettings(raw, reducedMotion)};
}
