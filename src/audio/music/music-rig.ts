// Where the music goes: every song and sting into one input at the music's level, an echo the parts send to (a dotted
// 8th at the song's tempo, each repeat darker), and a limiter that catches the peaks, then into the mixer's music bus
// (its volume, mute and ducking under voices).
import {stepSeconds} from './music-clock.ts';
import {MUSIC_MIX} from './music-mix.data.ts';

export class MusicRig {
  readonly input: GainNode;
  readonly echo: GainNode;
  private readonly delay: DelayNode;

  constructor(ctx: BaseAudioContext, out: AudioNode) {
    const m = MUSIC_MIX, limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = m.limiter.threshold;
    limiter.knee.value = m.limiter.knee;
    limiter.ratio.value = m.limiter.ratio;
    limiter.attack.value = m.limiter.attack;
    limiter.release.value = m.limiter.release;
    this.input = ctx.createGain();
    this.input.gain.value = m.level;
    this.input.connect(limiter).connect(out);
    this.echo = ctx.createGain();
    this.delay = ctx.createDelay(1);
    const tone = ctx.createBiquadFilter(), feedback = ctx.createGain(), wet = ctx.createGain();
    tone.type = 'lowpass';
    tone.frequency.value = m.echoTone;
    feedback.gain.value = m.echoFeedback;
    wet.gain.value = m.echoWet;
    this.echo.connect(this.delay).connect(tone).connect(feedback).connect(this.delay);
    tone.connect(wet).connect(this.input);
    this.setTempo(120, 0);
  }

  // The echo follows the song's tempo (gliding, so a change of song does not click).
  setTempo(bpm: number, at: number): void {
    this.delay.delayTime.setTargetAtTime(Math.min(0.95, stepSeconds(bpm) * MUSIC_MIX.echoSteps), at, 0.05);
  }
}
