// The audio contract: four buses (master, music, effects, voice), sound effects synthesized from data recipes, a clip
// player that plays exactly the voice lines the simulation scheduled, and the looping music, ducked under voices.
// Nothing here changes the game: muting or turning the announcer down only changes what is heard.
import type {SimEvent} from '../sim/sim-api.ts';

export {createAudio} from './audio-engine.ts';

export interface AudioVolumes { muted: boolean; volume: number; musicVolume: number; announcerVolume: number }

export type UiSound = 'click' | 'back' | 'move';

// Where a sound file is, from its path under assets/ (e.g. 'music/circuit-1.mp3'): next to the page, or inside it.
export type AssetUrl = (path: string) => string;

export interface GameAudio {
  unlock(): void;                                   // call from a user gesture: creates or resumes the context,
                                                    // starts loading the voices, retries music the browser blocked
  setVolumes(v: AudioVolumes): void;
  onEvents(events: readonly SimEvent[], localPid: number): void; // sounds, voice lines, voice stops, the crowd
  hold(held: boolean): void;                        // the game paused (true) / resumed: the voice line waits in place
  music(playing: boolean): void;                    // the show is on air (music plays) or in a menu (it pauses)
  restartMusic(): void;                             // a new run: the track starts from the top
  musicTime(): number;                              // seconds into the track (co-op guests follow the host)
  seekMusic(seconds: number): void;
  followMusic(hostSeconds: number): void;           // co-op guest: jump to the host's place when over 2 s apart
  stopVoice(): void;                                // leaving the show (title, lobby): silence the voice line
  stopAll(): void;                                  // the page is going away
  ui(sound: UiSound): void;                         // menu sounds
  voicesReady(): boolean;                           // every voice recording loaded (or failed): lines start on time
}
