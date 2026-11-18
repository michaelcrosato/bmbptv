// One song playing: a channel per part (its filter, fader and echo send), a cursor that schedules the song's steps a
// little ahead of the clock, and its fades: parts in and out as the intensity changes, the whole song out when the
// next one takes over, down under a sting.
import {dueSteps, scoreStep, songSeconds, stepAfter, stepSeconds, stepTime} from './music-clock.ts';
import {MUSIC_DRUMS, MUSIC_INSTRUMENTS} from './music-instruments.data.ts';
import {MUSIC_MIX} from './music-mix.data.ts';
import {STEPS_PER_BEAT} from './music-notation.ts';
import type {Score, ScoreEvent, ScorePart} from './music-score.ts';
import {glideParam, type MusicSynth} from './music-synth.ts';
import type {DrumSound, MusicInstrument} from './music-types.ts';
import type {VoiceBank} from './music-voices.ts';

// Notes stop a touch before the next step, so repeated notes are heard as separate.
const GATE = 0.9;

// What every song shares: the context, the synth, the voice limit, and the rig's input and echo send.
export interface DeckKit {
  ctx: BaseAudioContext; synth: MusicSynth; bank: VoiceBank; input: AudioNode; echo: AudioNode;
}

interface Channel {
  part: ScorePart;
  inst: MusicInstrument | null;
  drum: DrumSound | null;
  input: AudioNode;                 // where its notes go
  fader: GainNode;
  nodes: AudioNode[];
  until: number;                    // notes are scheduled before this: Infinity on, a fade's end, -Infinity off
}

// Whether a part plays at an intensity.
export function partPlays(part: {layer: number; upTo: number}, intensity: number): boolean {
  return part.layer <= intensity && intensity <= part.upTo;
}

export class MusicDeck {
  readonly score: Score;
  readonly step: number;            // seconds per 16th
  private readonly kit: DeckKit;
  private readonly out: GainNode;
  private readonly channels: Channel[];
  private intensity: number;
  private t0 = 0;                   // when the song's step 0 is (or would have been)
  private next = 0;                 // the next absolute step to schedule
  private stopAt = Infinity;        // no steps from this time (the next song takes over)
  private finished = false;         // a song that plays once has scheduled its last step

  constructor(kit: DeckKit, score: Score, intensity: number) {
    this.kit = kit;
    this.score = score;
    this.step = stepSeconds(score.bpm);
    this.intensity = intensity;
    this.out = kit.ctx.createGain();
    this.out.connect(kit.input);
    this.channels = score.parts.map(part => this.channel(part));
  }

  private channel(part: ScorePart): Channel {
    const ctx = this.kit.ctx, drumPart = part.kind === 'drum';
    const inst = drumPart ? null : (MUSIC_INSTRUMENTS[part.sound] ?? null);
    const drum = drumPart ? (MUSIC_DRUMS[part.sound] ?? null) : null;
    const on = partPlays(part, this.intensity), fader = ctx.createGain(), nodes: AudioNode[] = [fader];
    fader.gain.value = on ? part.level : 0;
    fader.connect(this.out);
    let input: AudioNode = fader;
    if (inst && !inst.sweep) {              // swept instruments filter each note themselves
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = inst.cutoff;
      f.Q.value = inst.q ?? 0.7;
      f.connect(fader);
      input = f;
      nodes.push(f);
    }
    if (inst?.echo) {
      const send = ctx.createGain();
      send.gain.value = inst.echo;
      fader.connect(send).connect(this.kit.echo);
      nodes.push(send);
    }
    return {part, inst, drum, input, fader, nodes, until: on ? Infinity : -Infinity};
  }

  // Play from `at`, `seconds` into the song.
  place(at: number, seconds: number): void {
    this.t0 = at - seconds;
    this.next = stepAfter(seconds, this.step);
    this.stopAt = Infinity;
    this.finished = false;
    glideParam(this.out.gain, 1, at, 0.01);
  }

  startTime(): number { return this.t0; }
  seconds(now: number): number {
    return songSeconds(now - this.t0, this.score.intro * this.step, this.score.loop * this.step);
  }
  length(): number { return (this.score.intro + this.score.loop) * this.step; }

  // Parts fade in over a beat as the intensity reaches them, and out over two as it leaves them.
  setIntensity(intensity: number, now: number): void {
    if (intensity === this.intensity) return;
    this.intensity = intensity;
    const beat = this.step * STEPS_PER_BEAT;
    for (const ch of this.channels) {
      const on = partPlays(ch.part, intensity);
      if (on === (ch.until === Infinity)) continue;
      const fade = (on ? MUSIC_MIX.layerUp : MUSIC_MIX.layerDown) * beat;
      ch.until = on ? Infinity : now + fade;
      glideParam(ch.fader.gain, on ? ch.part.level : 0, now, fade);
    }
  }

  // Schedule the steps due before `horizon`. Quiet (muted): the song moves on without a sound.
  pump(now: number, horizon: number, quiet: boolean): void {
    if (this.finished) return;
    const s = this.score;
    const w = dueSteps(this.next, this.t0, this.step, s.swing, now, Math.min(horizon, this.stopAt), MUSIC_MIX.late);
    for (let k = w.from; k < w.to; k++) {
      const i = scoreStep(k, s.intro, s.loop);
      if (i < 0) { this.finished = true; break; }
      if (quiet) continue;
      const at = stepTime(this.t0, k, this.step, s.swing);
      for (const ev of s.steps[i] ?? []) this.play(ev, at, now);
    }
    this.next = Math.max(this.next, w.to);
  }

  private play(ev: ScoreEvent, at: number, now: number): void {
    const ch = this.channels[ev.part];
    if (!ch || at >= ch.until) return;
    const synth = this.kit.synth, dur = ev.len * this.step * GATE;
    const voice = ch.drum ? synth.drum(ch.drum, at, ev.vel, ch.input, this)
      : ch.inst ? synth.note(ch.inst, ev.notes, at, dur, ev.vel, ev.droop, ch.input, this) : null;
    if (voice) this.kit.bank.admit(voice, now);
  }

  // The next song takes over at `at`: no steps from then, and this one fades out.
  fadeOut(at: number, seconds: number): void {
    this.stopAt = Math.min(this.stopAt, at);
    glideParam(this.out.gain, 0, at, seconds);
  }

  // Down under a sting from `at` for `seconds`, then back.
  duck(at: number, seconds: number): void {
    glideParam(this.out.gain, MUSIC_MIX.stingDuck, at, 0.03);
    this.out.gain.setTargetAtTime(1, at + seconds, MUSIC_MIX.stingRelease / 3);
  }

  // Off air: silent at once, its place kept by the caller.
  halt(now: number): void {
    glideParam(this.out.gain, 0, now, MUSIC_MIX.pauseFade);
    this.kit.bank.cutOwner(this, now + MUSIC_MIX.pauseFade);
    this.stopAt = now;
  }

  // Cut what is still sounding (from `at`) and let go of the nodes.
  dispose(at: number): void {
    this.kit.bank.cutOwner(this, at);
    this.finished = true;
    for (const ch of this.channels) for (const n of ch.nodes) n.disconnect();
    this.out.disconnect();
  }
}
