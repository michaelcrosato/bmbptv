// Keeping the music cheap: envelopes as a few straight segments, and at most a handful of voices sounding at once.
// Pure, so it is tested without a browser.

export type EnvelopePoint = readonly [time: number, level: number];
export interface EnvelopeShape { attack: number; decay: number; sustain: number; release: number }

// A pluck's fall: 70% of the way down in the first quarter of the decay, then the rest (close to an exponential).
const KNEE_DROP = 0.7, KNEE_AT = 0.25;

function levelAt(points: readonly EnvelopePoint[], x: number): number {
  let [px, pv] = points[0] as EnvelopePoint;
  for (const [nx, nv] of points) {
    if (x <= nx) return nx === px ? nv : pv + ((nv - pv) * (x - px)) / (nx - px);
    [px, pv] = [nx, nv];
  }
  return pv;
}

// A note's gain over time from `t`: up to the peak, down to the sustain level, held until `dur`, then released. A
// note shorter than its attack and decay releases from wherever it got to.
export function noteEnvelope(shape: EnvelopeShape, t: number, dur: number, peak: number): EnvelopePoint[] {
  const a = Math.max(0.002, shape.attack), d = Math.max(0.005, shape.decay), s = peak * shape.sustain;
  const curve: EnvelopePoint[] = [[0, 0], [a, peak], [a + d * KNEE_AT, peak - (peak - s) * KNEE_DROP], [a + d, s]];
  const end = Math.max(0.01, dur), out: EnvelopePoint[] = [];
  for (const [x, v] of curve) if (x < end) out.push([t + x, v]);
  out.push([t + end, levelAt(curve, end)], [t + end + Math.max(0.005, shape.release), 0]);
  return out;
}

// A drum hit's gain from `t`: a strike (or a few, for a clap) and a quick fall to silence.
export function hitEnvelope(t: number, decay: number, gain: number, claps = 1): EnvelopePoint[] {
  const out: EnvelopePoint[] = [[t, 0]];
  const strikes = Math.max(1, Math.round(claps));
  for (let i = 0; i < strikes; i++) {
    const at = t + i * 0.011;
    if (i > 0) out.push([at - 0.002, gain * 0.25]);
    out.push([at + 0.001, gain]);
  }
  const from = t + (strikes - 1) * 0.011 + 0.001, d = Math.max(0.01, decay);
  out.push([from + d * KNEE_AT, gain * (1 - KNEE_DROP)], [from + d, 0]);
  return out;
}

export interface MusicVoice { start: number; end: number; owner: object; cut(at: number): void }

// The voices sounding (or about to): when a new one would make more than `max` sound at its start, the one that would
// end soonest is cut, as it is the least missed.
export class VoiceBank {
  private live: MusicVoice[] = [];
  private readonly max: number;
  constructor(max: number) { this.max = max; }

  admit(voice: MusicVoice, now: number): void {
    this.live = this.live.filter(v => v.end > now);
    for (;;) {
      const sounding = this.live.filter(v => v.start <= voice.start && v.end > voice.start);
      if (sounding.length < this.max) break;
      const victim = sounding.reduce((a, b) => (b.end < a.end ? b : a));
      victim.cut(voice.start);
      this.live = this.live.filter(v => v !== victim);
    }
    this.live.push(voice);
  }

  // Silence an owner's voices from `at`: a seek, a pause, a song leaving.
  cutOwner(owner: object, at: number): void {
    for (const v of this.live) if (v.owner === owner && v.end > at) v.cut(at);
    this.live = this.live.filter(v => v.owner !== owner);
  }

  sounding(at: number): number { return this.live.filter(v => v.start <= at && v.end > at).length; }
}
