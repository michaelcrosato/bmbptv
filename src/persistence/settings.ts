// Player settings, saved on this device. The effects switch defaults to the system's reduced-motion preference.
// Every field is checked on its own, so one bad value never costs the others (the legacy game's rules).
import {savedBest} from './best-score.ts';
import type {SaveKey, Settings} from './persistence-types.ts';

export function defaultSettings(reducedMotion = false): Settings {
  return {muted: false, volume: 0.65, musicVolume: 0.55, announcerVolume: 0.85, effects: !reducedMotion, crt: true,
    glow: true, showHud: true, autoFullscreen: true, touchAuto: true, captions: false, best: 0};
}

const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);
const unit = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : d);

// Reads the current settings and the legacy game's `bmbp-tv-v1` fields (fx and geoGlow had other names there).
export function settingsFromSaved(raw: unknown, reducedMotion: boolean): Settings | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const r = raw as Record<string, unknown>, d = defaultSettings(reducedMotion);
  return {
    muted: bool(r.muted, d.muted), volume: unit(r.volume, d.volume), musicVolume: unit(r.musicVolume, d.musicVolume),
    announcerVolume: unit(r.announcerVolume, d.announcerVolume), effects: bool(r.effects ?? r.fx, d.effects),
    crt: bool(r.crt, d.crt), glow: bool(r.glow ?? r.geoGlow, d.glow), showHud: bool(r.showHud, d.showHud),
    autoFullscreen: bool(r.autoFullscreen, d.autoFullscreen), touchAuto: bool(r.touchAuto, d.touchAuto),
    captions: bool(r.captions, d.captions), best: savedBest(r.best),
  };
}

export function settingsKey(reducedMotion: boolean): SaveKey<Settings> {
  return {name: 'bmbp2-settings', version: 1, maxBytes: 4000, defaults: () => defaultSettings(reducedMotion),
    read: raw => settingsFromSaved(raw, reducedMotion)};
}

