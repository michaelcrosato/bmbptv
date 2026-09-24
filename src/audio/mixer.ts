// The four buses: master (through a compressor to the speakers), music, effects and voice. Music drops to 32% and
// effects to 85% while a voice line plays, so the host is always heard.
import type {AudioVolumes} from './audio-api.ts';
import {MIX} from './sound-recipes.data.ts';

export class Mixer {
  readonly master: GainNode;
  readonly music: GainNode;
  readonly fx: GainNode;
  readonly voice: GainNode;
  private readonly ctx: BaseAudioContext;
  private vol: AudioVolumes;
  private speaking = false;

  constructor(ctx: BaseAudioContext, vol: AudioVolumes) {
    this.ctx = ctx;
    this.vol = vol;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = MIX.compressorThreshold;
    comp.ratio.value = MIX.compressorRatio;
    comp.connect(ctx.destination);
    this.master = ctx.createGain();
    this.master.connect(comp);
    this.music = ctx.createGain();
    this.fx = ctx.createGain();
    this.voice = ctx.createGain();
    for (const bus of [this.music, this.fx, this.voice]) bus.connect(this.master);
    this.master.gain.value = this.masterLevel();
    this.voice.gain.value = MIX.voiceScale * vol.announcerVolume;
    this.music.gain.value = vol.musicVolume;
    this.fx.gain.value = MIX.fxLevel;
  }

  setVolumes(vol: AudioVolumes): void {
    this.vol = vol;
    this.glide(this.master.gain, this.masterLevel(), MIX.sliderTime);
    this.glide(this.voice.gain, MIX.voiceScale * vol.announcerVolume, MIX.sliderTime);
    this.duck();
  }

  // A voice line started or stopped.
  setSpeaking(on: boolean): void {
    if (on === this.speaking) return;
    this.speaking = on;
    this.duck();
  }

  // Levels the tests and Dev Mode can read: [master, music, fx, voice] targets.
  targets(): [number, number, number, number] {
    const s = this.ducked();
    return [this.masterLevel(), this.vol.musicVolume * (s ? MIX.musicDuck : 1), MIX.fxLevel * (s ? MIX.fxDuck : 1),
      MIX.voiceScale * this.vol.announcerVolume];
  }

  private ducked(): boolean { return this.speaking && this.vol.announcerVolume > 0; }
  private masterLevel(): number { return this.vol.muted ? 0 : this.vol.volume * MIX.masterScale; }

  private duck(): void {
    const s = this.ducked(), [, music, fx] = this.targets();
    this.glide(this.music.gain, music, s ? MIX.duckAttack : MIX.duckRelease);
    this.glide(this.fx.gain, fx, MIX.fxDuckTime);
  }

  private glide(param: AudioParam, value: number, seconds: number): void {
    const t = this.ctx.currentTime;
    param.cancelScheduledValues(t);
    param.setTargetAtTime(value, t, seconds);
  }
}
