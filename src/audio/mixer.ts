// The three buses: master (through a compressor to the speakers), music and effects. The player's own volumes
// (master, music, effects) multiply with 52in1's music and effects levels when the game runs there; 52in1 applies its
// master volume itself, so the game never does (catalogue, *Sound and vibration*).
import type {AudioVolumes, HubLevels} from './audio-api.ts';
import {MIX} from './sound-recipes.data.ts';

export class Mixer {
  readonly master: GainNode;
  readonly music: GainNode;
  readonly fx: GainNode;
  private readonly ctx: BaseAudioContext;
  private vol: AudioVolumes;
  private hub: HubLevels = {music: 1, effects: 1};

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
    for (const bus of [this.music, this.fx]) bus.connect(this.master);
    const [master, music, fx] = this.targets();
    this.master.gain.value = master;
    this.music.gain.value = music;
    this.fx.gain.value = fx;
  }

  setVolumes(vol: AudioVolumes): void { this.vol = vol; this.apply(); }
  setHubLevels(levels: HubLevels): void { this.hub = levels; this.apply(); }

  // Levels the tests and Dev Mode can read: [master, music, effects] targets.
  targets(): [number, number, number] {
    return [this.vol.muted ? 0 : this.vol.volume * MIX.masterScale, this.vol.musicVolume * this.hub.music,
      MIX.fxLevel * this.vol.effectsVolume * this.hub.effects];
  }

  private apply(): void {
    const [master, music, fx] = this.targets();
    this.glide(this.master.gain, master);
    this.glide(this.music.gain, music);
    this.glide(this.fx.gain, fx);
  }

  private glide(param: AudioParam, value: number): void {
    const t = this.ctx.currentTime;
    param.cancelScheduledValues(t);
    param.setTargetAtTime(value, t, MIX.sliderTime);
  }
}
