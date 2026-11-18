// The audio contract: four buses (master, music, effects, voice), sound effects synthesized from data recipes, a clip
// player that plays exactly the voice lines the simulation scheduled, and the music, composed in code (music/) and
// ducked under voices. Nothing here changes the game: muting or turning the announcer down only changes what is heard.
import type {SimEvent} from '../sim/sim-api.ts';

export {createAudio} from './audio-engine.ts';

export interface AudioVolumes { muted: boolean; volume: number; musicVolume: number; announcerVolume: number }

export type UiSound = 'click' | 'back' | 'move';

// Where a sound file is, from its path under assets/ (e.g. 'audio/announcer/go.mp3'): next to the page, or inside it.
export type AssetUrl = (path: string) => string;

// The songs. show, themed and house have layers that rise with intensity; the others play the same at any intensity.
export type MusicTrack = 'title' | 'show' | 'prize' | 'themed' | 'house' | 'results-win' | 'results-lose';
// One-shot jingles played over the music.
export type MusicSting = 'bingo' | 'secret' | 'gift' | 'star' | 'round-clear';

// What is on screen, as the music needs it. intensity: 0 calm (an empty room, between waves), 1 full (enemies pour
// in), 2 hot (the wave peaks, health is low, The House's last phase). room: the room's id, which tints the themed
// song (tempo, key, lead) and The Vault's. The same scene twice changes nothing.
export interface MusicScene { track: MusicTrack | 'silent'; intensity?: 0 | 1 | 2; room?: string }

export interface GameAudio {
  unlock(): void;                                   // call from a user gesture: creates or resumes the context and
                                                    // starts loading the voices
  setVolumes(v: AudioVolumes): void;
  onEvents(events: readonly SimEvent[], localPid: number): void; // sounds, voice lines, voice stops, the crowd, and
                                                    // the stings that belong to events (a Bingo, a secret, a clear)
  hold(held: boolean): void;                        // the game paused (true) / resumed: the voice line waits in place
  music(playing: boolean): void;                    // on air (the music plays) or off (it pauses, keeping its place)
  scene(scene: MusicScene): void;                   // what to play: a new song starts at the next bar line (or beat)
                                                    // of the one playing; a new intensity fades layers over a beat
  sting(name: MusicSting): void;                    // a jingle over the music, on its beat (only while on air)
  restartMusic(): void;                             // a new run: the song starts from the top
  musicTime(): number;                              // seconds into the song (co-op guests follow the host)
  seekMusic(seconds: number): void;
  followMusic(hostSeconds: number): void;           // co-op guest: jump to the host's place when over 2 s apart
  stopVoice(): void;                                // leaving the show (title, lobby): silence the voice line
  stopAll(): void;                                  // the page is going away
  ui(sound: UiSound): void;                         // menu sounds
  voicesReady(): boolean;                           // every voice recording loaded (or failed): lines start on time
}
