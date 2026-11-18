// The music's voices on Web Audio. A note is one or two oscillators per pitch through one envelope (with a filter
// that sweeps shut for brass and bass, a vibrato, a droop); a drum hit is tones and filtered noise. Each comes back as
// a voice the bank can cut, and its nodes let go of each other when it ends. The envelopes are music-voices.ts's.
import type {DrumLayer, DrumSound, MusicInstrument} from './music-types.ts';
import {hitEnvelope, noteEnvelope, type EnvelopePoint, type MusicVoice} from './music-voices.ts';

const VIBRATO_HZ = 5.5, VIBRATO_DELAY = 0.18, CUT_FADE = 0.008;

function midiHz(note: number): number { return 440 * Math.pow(2, (note - 69) / 12); }

// A new gain rests at 1 until its first event: a source starting a frame early would leak a full-scale click. The
// envelope's rest is set to its first level before anything is scheduled.
function apply(param: AudioParam, points: readonly EnvelopePoint[]): void {
  const [t, v] = points[0] as EnvelopePoint;
  param.value = v;
  param.setValueAtTime(v, t);
  for (let i = 1; i < points.length; i++) param.linearRampToValueAtTime((points[i] as EnvelopePoint)[1],
    (points[i] as EnvelopePoint)[0]);
}

type Holdable = AudioParam & {cancelAndHoldAtTime?: (t: number) => AudioParam};

// Move a level smoothly from wherever it is at `at` to `value`, mostly there after `seconds`.
export function glideParam(param: AudioParam, value: number, at: number, seconds: number): void {
  const p = param as Holdable;
  if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(at);
  else p.cancelScheduledValues(at);
  p.setTargetAtTime(value, at, Math.max(0.002, seconds / 3));
}

// A voice's nodes: cutting fades its envelopes in a few ms and stops its sources.
class SynthVoice implements MusicVoice {
  readonly start: number;
  end: number;
  readonly owner: object;
  private readonly envs: GainNode[];
  private readonly sources: AudioScheduledSourceNode[];

  constructor(start: number, end: number, owner: object, envs: GainNode[], sources: AudioScheduledSourceNode[],
    nodes: AudioNode[]) {
    this.start = start;
    this.end = end;
    this.owner = owner;
    this.envs = envs;
    this.sources = sources;
    const last = sources[0];
    if (last) last.onended = () => { for (const n of nodes) n.disconnect(); };
  }

  // A voice not started yet never sounds; one sounding fades out in a few ms.
  cut(at: number): void {
    const stop = at <= this.start ? this.start : at + CUT_FADE * 6;
    if (at > this.start) for (const env of this.envs) glideParam(env.gain, 0, at, CUT_FADE * 3);
    for (const s of this.sources) { try { s.stop(stop); } catch { /* already stopped */ } }
    this.end = Math.min(this.end, stop);
  }
}

export class MusicSynth {
  private readonly ctx: BaseAudioContext;
  private readonly noise: AudioBuffer;
  private noiseAt = 0;

  constructor(ctx: BaseAudioContext, noise: AudioBuffer) {
    this.ctx = ctx;
    this.noise = noise;
  }

  // Pitched notes (a chord shares one envelope) from `t`, held `dur` seconds, into `out`.
  note(inst: MusicInstrument, notes: readonly number[], t: number, dur: number, vel: number, droop: boolean,
    out: AudioNode, owner: object): MusicVoice {
    const ctx = this.ctx, env = ctx.createGain(), per = inst.detune ? 2 : 1;
    const points = noteEnvelope(inst, t, dur, (inst.gain * vel) / Math.sqrt(per));
    const end = (points[points.length - 1] as EnvelopePoint)[0];
    apply(env.gain, points);
    env.connect(out);
    const nodes: AudioNode[] = [env], sources: AudioScheduledSourceNode[] = [];
    const into = inst.sweep ? this.sweep(inst, t, nodes, env) : env;
    const wobble = inst.vibrato ? this.vibrato(inst.vibrato, t, end, nodes, sources) : null;
    for (const n of notes) {
      const hz = midiHz(n);
      for (let i = 0; i < per; i++) {
        const o = ctx.createOscillator();
        o.type = inst.wave;
        o.frequency.setValueAtTime(hz, t);
        if (droop) {
          o.frequency.setValueAtTime(hz, t + dur * 0.35);
          o.frequency.exponentialRampToValueAtTime(hz * Math.pow(2, (inst.droop ?? -2) / 12), t + dur);
        }
        if (i) o.detune.value = inst.detune ?? 0;
        wobble?.connect(o.detune);
        o.connect(into);
        o.start(t);
        o.stop(end + 0.02);
        nodes.push(o);
        sources.push(o);
      }
    }
    return new SynthVoice(t, end, owner, [env], sources, nodes);
  }

  // The filter opens `sweep` Hz above the cutoff at the note's start and closes over its decay.
  private sweep(inst: MusicInstrument, t: number, nodes: AudioNode[], env: GainNode): AudioNode {
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.Q.value = inst.q ?? 0.7;
    f.frequency.setValueAtTime(inst.cutoff + (inst.sweep ?? 0), t);
    f.frequency.exponentialRampToValueAtTime(inst.cutoff, t + Math.max(0.01, inst.attack + inst.decay));
    f.connect(env);
    nodes.push(f);
    return f;
  }

  // A delayed vibrato: cents of wobble that grow in after the note has spoken.
  private vibrato(cents: number, t: number, end: number, nodes: AudioNode[],
    sources: AudioScheduledSourceNode[]): AudioNode {
    const lfo = this.ctx.createOscillator(), depth = this.ctx.createGain();
    lfo.frequency.value = VIBRATO_HZ;
    depth.gain.value = 0;
    depth.gain.setValueAtTime(0, t);
    depth.gain.linearRampToValueAtTime(0, t + VIBRATO_DELAY);
    depth.gain.linearRampToValueAtTime(cents, t + VIBRATO_DELAY * 2.5);
    lfo.connect(depth);
    lfo.start(t);
    lfo.stop(end + 0.02);
    nodes.push(lfo, depth);
    sources.push(lfo);
    return depth;
  }

  // A drum hit from `t`: each layer a tone (sliding, maybe filtered) or a stretch of filtered noise.
  drum(sound: DrumSound, t: number, vel: number, out: AudioNode, owner: object): MusicVoice {
    const nodes: AudioNode[] = [], envs: GainNode[] = [], sources: AudioScheduledSourceNode[] = [];
    let end = t;
    for (const layer of sound) {
      const env = this.ctx.createGain(), points = hitEnvelope(t, layer.decay, layer.gain * vel, layer.claps);
      const stop = (points[points.length - 1] as EnvelopePoint)[0];
      apply(env.gain, points);
      const src = this.drumSource(layer, t);
      let head: AudioNode = src;
      if (layer.filter) {
        const f = this.ctx.createBiquadFilter();
        f.type = layer.filter;
        f.frequency.value = layer.src === 'noise' ? layer.freq : (layer.cut ?? layer.freq);
        f.Q.value = layer.q ?? 0.7;
        src.connect(f);
        head = f;
        nodes.push(f);
      }
      head.connect(env).connect(out);
      src.stop(stop + 0.02);
      nodes.push(src, env);
      envs.push(env);
      sources.push(src);
      end = Math.max(end, stop);
    }
    return new SynthVoice(t, end, owner, envs, sources, nodes);
  }

  // A drum layer's sound, started at `t`: noise from a fresh place in the shared buffer, or a (sliding) tone.
  private drumSource(layer: DrumLayer, t: number): AudioScheduledSourceNode {
    if (layer.src === 'noise') {
      const b = this.ctx.createBufferSource();
      b.buffer = this.noise;
      b.loop = true;
      b.start(t, this.nextNoiseOffset());
      return b;
    }
    const o = this.ctx.createOscillator();
    o.type = layer.src;
    o.frequency.setValueAtTime(layer.freq, t);
    if (layer.to) o.frequency.exponentialRampToValueAtTime(layer.to, t + (layer.slide ?? layer.decay));
    o.start(t);
    return o;
  }

  // Each hit reads the shared noise from a different place, so repeated hats do not sound copied.
  private nextNoiseOffset(): number {
    this.noiseAt = (this.noiseAt + 0.173) % 0.8;
    return this.noiseAt;
  }
}
