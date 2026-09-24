// The audio contract: four buses (master, music, effects, voice), sound effects synthesized from data recipes, a clip
// player that plays exactly the voice clips the simulation scheduled, and the looping music, ducked under voices.
import type {SimEvent} from '../sim/sim-api.ts';

export {createAudio} from './audio-engine.ts';

export interface AudioVolumes { muted: boolean; volume: number; musicVolume: number; announcerVolume: number }

export interface GameAudio {
  unlock(): void;                                   // call from a user gesture: creates or resumes the context
  setVolumes(v: AudioVolumes): void;
  onEvents(events: readonly SimEvent[], localPid: number): void;
  music(playing: boolean): void;
  musicTime(): number;                              // seconds into the track (co-op guests follow the host)
  seekMusic(seconds: number): void;
  stopVoice(): void;
  stopAll(): void;
  ui(sound: 'click' | 'back' | 'move'): void;       // menu sounds
}
