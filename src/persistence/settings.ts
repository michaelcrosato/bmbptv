// Player settings, saved on this device. The effects switch defaults to the system's reduced-motion preference.
// Every field is checked on its own, so one bad value never costs the others (the legacy game's rules).
import {savedBest} from './best-score.ts';
import type {ButtonPrompts, SaveKey, Settings} from './persistence-types.ts';

export function defaultSettings(reducedMotion = false): Settings {
  return {muted: false, volume: 0.65, musicVolume: 0.55, effectsVolume: 1, effects: !reducedMotion, crt: true,
    glow: true, showHud: true, autoFullscreen: true, touchAuto: true, captions: true, vibration: true,
    vibrationStrength: 1, lightBar: true, triggerEffects: true, triggerStrength: 1, touchpadGestures: true,
    buttonPrompts: 'auto', best: 0};
}

const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);
const unit = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : d);
const PROMPTS: readonly ButtonPrompts[] = ['auto', 'playstation', 'xbox'];
const prompts = (v: unknown, d: ButtonPrompts) => PROMPTS.find(p => p === v) ?? d;

// Reads the current settings and the legacy game's `bmbp-tv-v1` fields (fx and geoGlow had other names there).
// Version 1 (before November 2026) had voices: its captions setting defaulted off because the host was heard. With no
// voices the captions are the host's lines, so settings saved before version 2 show them; the announcer's volume
// became the effects volume (default).
export function settingsFromSaved(raw: unknown, reducedMotion: boolean, version = 2): Settings | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const r = raw as Record<string, unknown>, d = defaultSettings(reducedMotion);
  return {
    muted: bool(r.muted, d.muted), volume: unit(r.volume, d.volume), musicVolume: unit(r.musicVolume, d.musicVolume),
    effectsVolume: unit(r.effectsVolume, d.effectsVolume), effects: bool(r.effects ?? r.fx, d.effects),
    crt: bool(r.crt, d.crt), glow: bool(r.glow ?? r.geoGlow, d.glow), showHud: bool(r.showHud, d.showHud),
    autoFullscreen: bool(r.autoFullscreen, d.autoFullscreen), touchAuto: bool(r.touchAuto, d.touchAuto),
    captions: version < 2 ? true : bool(r.captions, d.captions), vibration: bool(r.vibration, d.vibration),
    vibrationStrength: unit(r.vibrationStrength, d.vibrationStrength), lightBar: bool(r.lightBar, d.lightBar),
    triggerEffects: bool(r.triggerEffects, d.triggerEffects),
    triggerStrength: unit(r.triggerStrength, d.triggerStrength),
    touchpadGestures: bool(r.touchpadGestures, d.touchpadGestures),
    buttonPrompts: prompts(r.buttonPrompts, d.buttonPrompts), best: savedBest(r.best),
  };
}

export function settingsKey(reducedMotion: boolean): SaveKey<Settings> {
  return {name: 'bmbp2-settings', version: 2, maxBytes: 4000, defaults: () => defaultSettings(reducedMotion),
    read: (raw, v) => settingsFromSaved(raw, reducedMotion, v)};
}

