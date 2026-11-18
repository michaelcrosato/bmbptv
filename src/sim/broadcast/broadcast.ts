// The show's voice: which host line or announcer cue plays and when (priorities, repeat rules, cooldowns, each clip's
// length in steps), announcements with their banners, captions, the rule cards and the contestants' entrance that
// hold the step. Audio plays exactly what this schedules, so whether a line is spoken never depends on the device.
// Words are lines (LineRefs), never sentences: each view shows them in its player's language.
// This file is the folder's front door: the step order and other slices import from here.
import type {LineRef} from '../../core/core-api.ts';
import {emit, type Sim} from '../world/sim-context.ts';
import {pumpVoice, requestVoice} from './voice-schedule.ts';
import {VOICE_RULES as R} from './voice.data.ts';

export {dropCue, endShowVoice, lineSteps, pumpVoice, requestVoice, say, spokenLine, stopVoice,
  type SayOptions} from './voice-schedule.ts';
export {giftLine, hostLine, hostPool, prizeLine, remindExit, roomStartVoice, streakLine,
  vehicleIntro} from './host-lines.ts';
export {clearHolds, contestantPose, holdsStep, inputBlocked, ruleCardFor, showReady, showRuleCard,
  startEntrance, stepHold, type ContestantPose} from './show-holds.ts';

// A show moment: a banner (at most 2.2 s) with an optional lower third, a caption for readers, and optionally a voice
// line, always forced. Unforced host quips stay quiet until a second after the banner. The voice's words go to the
// caption as a subtitle, but not to screen readers, who get the caption's line (the room's objective rather than
// "Good luck!").
export function announce(s: Sim, title: LineRef, text: LineRef | null, voice = '', duration = 2.5,
  sub: LineRef | null = null): void {
  const b = s.w.broadcast, d = Math.min(R.announceMax, duration);
  b.banner = {text: title, sub, t: d, max: d};
  b.voice.hostQuiet = s.w.tick + Math.round((d + 1) * 60);
  emit(s, {k: 'banner', text: title, sub, duration: d});
  if (text) {
    b.caption = text;
    b.captionT = R.announceCaption;
    emit(s, {k: 'caption', text, duration: R.announceCaption});
    emit(s, {k: 'a11y', text});
  }
  if (voice) requestVoice(s, voice, {force: true, quiet: text !== null});
}

// A written caption (not spoken), kept in the World so late readers see it too.
export function showCaption(s: Sim, text: LineRef, seconds = 4): void {
  s.w.broadcast.caption = text;
  s.w.broadcast.captionT = seconds;
  emit(s, {k: 'caption', text, duration: seconds});
}

// The end of every unheld step: the voice schedule, then banner, caption and entry-grace timers.
export function stepBroadcast(s: Sim): void {
  const b = s.w.broadcast;
  pumpVoice(s);
  if (b.banner) { b.banner.t -= s.dt; if (b.banner.t <= 0) b.banner = null; }
  if (b.captionT > 0) b.captionT = Math.max(0, b.captionT - s.dt);
  if (b.lock > 0) b.lock--;
}
