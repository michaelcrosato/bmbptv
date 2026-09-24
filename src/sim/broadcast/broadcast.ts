// The show's voice: which host line or announcer cue plays and when (priorities, repeat rules, cooldowns, each clip's
// length in steps), announcements with their banners, captions, the rule cards and the contestants' entrance that
// hold the step. Audio plays exactly what this schedules, so whether a line is spoken never depends on the device.
// OWNER: wave-1 agent "broadcast-audio". The bodies below are the walking skeleton.
import {emit, type Sim} from '../world/sim-context.ts';

export function announce(s: Sim, title: string, text: string, voice = '', duration = 2.5, sub = ''): void {
  const d = Math.min(2.2, duration);
  s.w.broadcast.banner = {text: title, sub, t: d, max: d};
  s.w.broadcast.hostQuietUntil = s.w.t + d + 1;
  emit(s, {k: 'banner', text: title, sub, duration: d});
  emit(s, {k: 'caption', text, duration: 5});
  emit(s, {k: 'a11y', text});
  if (voice) say(s, voice, true);
}

// A host quip. Returns whether it was scheduled (or shown as a caption).
export function hostLine(_s: Sim, _key: string, _force = false): boolean { return false; }
// An announcer cue or host line by name. Returns whether it was scheduled.
export function say(_s: Sim, _cue: string, _force = false): boolean { return false; }
export function stopVoice(s: Sim): void { emit(s, {k: 'voiceStop'}); }

// True while the entrance or a rule card holds the step.
export function holdsStep(s: Sim): boolean { return !!(s.w.broadcast.entrance || s.w.broadcast.briefing); }

export function stepBroadcast(s: Sim): void {
  const b = s.w.broadcast;
  if (b.banner) { b.banner.t -= s.dt; if (b.banner.t <= 0) b.banner = null; }
}

// Runs instead of the step while the entrance or a rule card is showing.
export function stepHold(s: Sim): void {
  const b = s.w.broadcast;
  if (b.entrance) { b.entrance.t += s.dt; if (b.entrance.t >= b.entrance.duration) b.entrance = null; }
  if (b.briefing) { b.briefing.t += s.dt; if (b.briefing.t >= b.briefing.duration) b.briefing = null; }
}
