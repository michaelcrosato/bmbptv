// The voice schedule: which announcer cue or host line plays, and when. The rules are the original show's (priorities,
// the backlog and duplicate rules, the 10-second repeat rule, a queue of three, pre-emption, room-scoped lines),
// counted in air steps (World.tick), so a line's start never depends on the device. A line "starts" by emitting a
// voice event; audio plays exactly that. Muting and volume change nothing here.
import {keepWhere, lineRef, type LineRef} from '../../core/core-api.ts';
import {LIMITS} from '../world/limits.ts';
import {emit, type Sim} from '../world/sim-context.ts';
import type {VoiceJob, VoiceState} from '../world/world-types.ts';
import {VOICE_CLIPS, VOICE_LINES, VOICE_RULES as R, type VoiceLine} from './voice.data.ts';

export interface SayOptions {
  force?: boolean;          // an important moment: lifts an optional line to priority 2
  caption?: LineRef;        // show this instead of the spoken words (the exit reminder shows its prompt)
  captionAfter?: number;    // seconds the caption stays after the line (default 1)
  quiet?: boolean;          // don't send the words to screen readers (an announcement already did)
}

const voiceOf = (s: Sim): VoiceState => s.w.broadcast.voice;

// The words of a clip sequence, as a caption line: one clip's own line, or a cue line joining two or three of them
// ("Go! Go! Go!"). Null when nothing said is written down.
const CUES = ['', '', 'host.cue.two', 'host.cue.three'] as const, PARTS = ['first', 'second', 'third'] as const;
export function spokenLine(clips: readonly string[]): LineRef | null {
  const parts = clips.flatMap(id => VOICE_CLIPS[id]?.line ?? []).slice(0, 3);
  if (parts.length <= 1) return parts[0] ? lineRef(parts[0]) : null;
  return lineRef(CUES[parts.length] as string, Object.fromEntries(parts.map((id, i) => [PARTS[i], lineRef(id)])));
}

// A clip sequence's played length in steps: the clips, joined by short gaps, at the first clip's rate.
export function lineSteps(clips: readonly string[]): number {
  const first = VOICE_CLIPS[clips[0] ?? ''];
  if (!first) return 0;
  if (clips.length === 1) return first.steps;
  let seconds = R.joinGapSeconds * (clips.length - 1);
  for (const id of clips) seconds += VOICE_CLIPS[id]?.seconds ?? 0;
  return Math.ceil(seconds / first.rate * 60);
}

// An announcer cue or host line by name. True when it starts now or waits in the queue (a waiting line can still
// expire). A repeatable cue that is already waiting merges into that request.
export function say(s: Sim, name: string, force = false): boolean { return requestVoice(s, name, {force}); }

export function requestVoice(s: Sim, name: string, o: SayOptions = {}): boolean {
  const line = VOICE_LINES[name];
  if (!line || s.w.config.kind === 'demo') return false;
  const v = voiceOf(s), now = s.w.tick;
  settleVoice(s);
  const priority = Math.max(line.priority, o.force ? 2 : 1);
  if (priority === 1 && (v.playing || v.queue.length > 0 || now - v.lastEnd < R.quietAfterEnd ||
    now - v.lastStart < R.quietAfterStart)) return false;
  const repeatable = line.repeatable === true;
  if (v.queue.some(j => j.name === name)) return repeatable;
  if (!repeatable && v.playing?.name === name) return false;
  const turn = v.variants[name] ?? 0;
  const clips = line.variants[turn % line.variants.length] ?? [];
  if (priority === 1 && now - (v.recent[clips.join('|')] ?? -Infinity) < R.repeatAfter) return false;
  const preempts = line.preempts ?? priority >= 4;
  const victim = repeatable ? null : capVictim(v.queue, priority, preempts);
  if (victim === false || v.queue.length >= LIMITS.voiceQueue) return false;
  v.variants[name] = turn + 1;
  if (preempts) preemptBelow(s, priority);
  if (victim) keepWhere(v.queue, j => j !== victim);
  insertJob(v.queue, makeJob(s, name, line, clips, priority, o));
  pumpVoice(s);
  return true;
}

// The optional line to evict so a new one fits in the queue of three: null when there is room, false when the new
// line must be refused. Pre-emption empties the lower lines first, so only what stays is counted.
function capVictim(queue: readonly VoiceJob[], priority: number, preempts: boolean): VoiceJob | null | false {
  const staying = preempts ? queue.filter(j => j.repeatable || j.priority >= priority) : queue;
  if (staying.length < R.queueCap) return null;
  let victim: VoiceJob | null = null;
  for (const j of staying) if (!j.repeatable && (!victim || j.priority <= victim.priority)) victim = j;
  return victim && victim.priority < priority ? victim : false;
}

function preemptBelow(s: Sim, priority: number): void {
  const v = voiceOf(s);
  keepWhere(v.queue, j => j.repeatable || j.priority >= priority);
  if (v.playing && !v.playing.repeatable && v.playing.priority < priority) cutVoice(s);
}

function makeJob(s: Sim, name: string, line: VoiceLine, clips: readonly string[], priority: number,
  o: SayOptions): VoiceJob {
  const now = s.w.tick, steps = lineSteps(clips);
  const wait = line.expiry ?? (line.repeatable ? -1 : R.expiryByPriority[Math.min(3, priority)] ?? 84);
  return {
    name, clips: [...clips], priority, repeatable: line.repeatable === true, room: s.w.circuit.current,
    phase: line.phaseBound ? s.w.phase : '', requested: now, expires: wait < 0 ? -1 : now + wait,
    steps, rate: VOICE_CLIPS[clips[0] ?? '']?.rate ?? 1,
    caption: o.caption ?? null, captionFor: steps / 60 + (o.captionAfter ?? R.captionAfter),
    quiet: o.quiet === true,
  };
}

// Highest priority first, then the oldest request.
function insertJob(queue: VoiceJob[], job: VoiceJob): void {
  let i = queue.length;
  while (i > 0) {
    const q = queue[i - 1] as VoiceJob;
    if (q.priority > job.priority || (q.priority === job.priority && q.requested <= job.requested)) break;
    i--;
  }
  queue.splice(i, 0, job);
}

// Retire a finished line, drop waiting lines that expired or belong to another room or phase, and cut a playing
// line from another room.
function settleVoice(s: Sim): void {
  const v = voiceOf(s), now = s.w.tick, room = s.w.circuit.current, phase = s.w.phase;
  if (v.playing && now >= v.ends) {
    v.playing = null;
    v.lastEnd = v.ends;
    v.nextAt = v.ends + R.lineGap;
  }
  keepWhere(v.queue, j => (j.expires < 0 || j.expires >= now) && j.room === room && (!j.phase || j.phase === phase));
  if (v.playing && v.playing.room !== room) cutVoice(s);
}

// Once per step (and after every request): start the next line when the air is free.
export function pumpVoice(s: Sim): void {
  const v = voiceOf(s);
  settleVoice(s);
  if (v.playing || s.w.tick < v.nextAt) return;
  const job = v.queue.shift();
  if (job) startJob(s, job);
}

function startJob(s: Sim, job: VoiceJob): void {
  const v = voiceOf(s), b = s.w.broadcast, now = s.w.tick, words = spokenLine(job.clips);
  v.playing = job;
  v.ends = now + job.steps;
  v.lastStart = now;
  v.recent[job.clips.join('|')] = now;
  const kind = job.clips[0]?.startsWith('voices/') ? 'host' : 'announcer';
  emit(s, {k: 'voice', clip: job.name, caption: words ?? '', kind, clips: job.clips, rate: job.rate,
    gap: R.joinGapSeconds, steps: job.steps});
  const caption = job.caption ?? words;
  if (!caption) return;
  const spoken = !job.caption;
  if (!spoken) { b.caption = caption; b.captionT = job.captionFor; }
  emit(s, spoken ? {k: 'caption', text: caption, duration: job.captionFor, spoken}
    : {k: 'caption', text: caption, duration: job.captionFor});
  if (!job.quiet) emit(s, {k: 'a11y', text: caption});
}

// Cut the playing line short (audio fades it out in a few milliseconds).
function cutVoice(s: Sim): void {
  const v = voiceOf(s);
  emit(s, {k: 'voiceStop'});
  v.playing = null;
  v.lastEnd = s.w.tick;
  v.nextAt = s.w.tick + R.cutGap;
}

// Silence: cut the playing line and forget every waiting one. The next request may start at once.
export function stopVoice(s: Sim): void {
  const v = voiceOf(s);
  v.queue.length = 0;
  if (v.playing) cutVoice(s);
  v.nextAt = s.w.tick;
}

// Forget waiting requests of one line (the exit reminder, when the player moves again).
export function dropCue(s: Sim, name: string): void { keepWhere(voiceOf(s).queue, j => j.name !== name); }

// The run is over and the World stops stepping: a win starts the winner's cue now; a loss lets the crowd's cheer for
// the last death carry onto the results screen (started now if it was still waiting) and drops everything else.
export function endShowVoice(s: Sim, won: boolean): void {
  const v = voiceOf(s);
  if (won) { stopVoice(s); say(s, 'win', true); return; }
  settleVoice(s);
  keepWhere(v.queue, j => j.name === 'death');
  if (v.playing && v.playing.name !== 'death') cutVoice(s);
  const cheer = v.playing ? undefined : v.queue.shift();
  if (cheer) startJob(s, cheer);
}
