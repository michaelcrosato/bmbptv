// The audio contract: three buses (master, music, effects), sound effects synthesized from data recipes, and the
// music, composed in code (music/). There are no recordings and no voices: the host's lines are captions (plan D3).
// Nothing here changes the game: muting or turning a volume down only changes what is heard.
import type {SimEvent} from '../sim/sim-api.ts';

export {createAudio} from './audio-engine.ts';

export interface AudioVolumes { muted: boolean; volume: number; musicVolume: number; effectsVolume: number }
// 52in1's music and effects levels (window.AIHubSettings, 0..1): they multiply the player's own; 1 outside 52in1.
export interface HubLevels { music: number; effects: number }

export type UiSound = 'click' | 'back' | 'move';

// The songs. show, themed and house have layers that rise with intensity; the others play the same at any intensity.
export type MusicTrack = 'title' | 'show' | 'prize' | 'themed' | 'house' | 'results-win' | 'results-lose';
// One-shot jingles played over the music.
export type MusicSting = 'bingo' | 'secret' | 'gift' | 'star' | 'round-clear';

// What is on screen, as the music needs it. intensity: 0 calm (an empty room, between waves), 1 full (enemies pour
// in), 2 hot (the wave peaks, health is low, The House's last phase). room: the room's id, which tints the themed
// song (tempo, key, lead) and The Vault's. The same scene twice changes nothing.
export interface MusicScene { track: MusicTrack | 'silent'; intensity?: 0 | 1 | 2; room?: string }

export interface GameAudio {
  unlock(): void;                                   // call from a user gesture: creates or resumes the context
  setVolumes(v: AudioVolumes): void;
  setHubLevels(levels: HubLevels): void;            // 52in1's music and effects levels, again on each change
  onEvents(events: readonly SimEvent[], local: readonly number[]): void; // sounds, the crowd, and the stings that
                                                    // belong to events (a Bingo, a secret, a clear); a player's own
                                                    // sounds only for the players on this screen (local)
  music(playing: boolean): void;                    // on air (the music plays) or off (it pauses, keeping its place)
  scene(scene: MusicScene): void;                   // what to play: a new song starts at the next bar line (or beat)
                                                    // of the one playing; a new intensity fades layers over a beat
  sting(name: MusicSting): void;                    // a jingle over the music, on its beat (only while on air)
  restartMusic(): void;                             // a new run: the song starts from the top
  musicTime(): number;                              // seconds into the song (co-op guests follow the host)
  seekMusic(seconds: number): void;
  followMusic(hostSeconds: number): void;           // co-op guest: jump to the host's place when over 2 s apart
  stopAll(): void;                                  // the page is going away
  ui(sound: UiSound): void;                         // menu sounds
}
