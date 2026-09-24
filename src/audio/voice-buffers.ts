// Preparing voice recordings: evening out their loudness, and joining a cue's clips into one line. Pure functions on
// sample arrays, so they are tested without a browser.
import {MIX} from './sound-recipes.data.ts';

// The gain that brings a recording to the target loudness (RMS 0.10) without its peak passing 0.86 or boosting it
// more than 5 times.
export function voiceGain(channels: readonly Float32Array[]): number {
  let sum = 0, n = 0, peak = 0;
  for (const data of channels) {
    for (let i = 0; i < data.length; i++) {
      const x = data[i] as number;
      sum += x * x;
      peak = Math.max(peak, Math.abs(x));
    }
    n += data.length;
  }
  const rms = Math.sqrt(sum / Math.max(1, n)), t = MIX.voiceTarget;
  return Math.min(t.maxGain, t.peak / Math.max(0.0001, peak), t.rms / Math.max(0.0001, rms));
}

// Apply the gain in place, with a 3 ms fade at each end so no line starts or stops with a click.
export function evenVoice(channels: readonly Float32Array[], sampleRate: number): void {
  const gain = voiceGain(channels), edge = Math.max(1, Math.round(sampleRate * MIX.voiceTarget.edge));
  for (const data of channels) {
    const last = data.length - 1;
    for (let i = 0; i < data.length; i++) {
      data[i] = (data[i] as number) * gain * Math.min(1, i / edge, (last - i) / edge);
    }
  }
}

// One mono line from several clips, with `gapSamples` of silence between them.
export function joinClips(clips: readonly Float32Array[], gapSamples: number): Float32Array<ArrayBuffer> {
  const gap = Math.max(0, Math.round(gapSamples));
  let length = gap * Math.max(0, clips.length - 1);
  for (const c of clips) length += c.length;
  const out = new Float32Array(length);
  let at = 0;
  for (const c of clips) { out.set(c, at); at += c.length + gap; }
  return out;
}
