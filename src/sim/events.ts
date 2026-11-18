// Events: what a step tells the rest of the game. Audio, render, UI, records and the network read them; nothing flows
// back. Presentation-only effects (sparks, floating text, shake) travel as events so the World stays small and exact.
// Words travel as LineRefs (ids and values, decision 0017): each view shows them in its player's language.
import type {LineRef} from '../core/core-api.ts';

export type FxEvent =
  | {k: 'fx'; fx: 'spark'; x: number; y: number; color: string; count: number; speed: number}
  // One smoke puff (rocket trails, wrecked vehicles): `size` units, `life` seconds. It drifts; with `rise` > 0 it
  // floats up at that speed and keeps speeding up, with 0 it drifts any way. Unlike sparks it never falls.
  | {k: 'fx'; fx: 'smoke'; x: number; y: number; color: string; size: number; life: number; rise: number}
  | {k: 'fx'; fx: 'explode'; x: number; y: number; r: number; color: string}
  | {k: 'fx'; fx: 'decal'; x: number; y: number; kind: number}
  | {k: 'fx'; fx: 'float'; x: number; y: number; text: LineRef; color: string; size: number}
  | {k: 'fx'; fx: 'damage'; x: number; y: number; r: number; amount: number; shield: boolean}
  | {k: 'fx'; fx: 'shake'; amount: number}
  | {k: 'fx'; fx: 'flash'; amount: number}
  | {k: 'fx'; fx: 'wipe'; x: number; y: number; color: string}
  | {k: 'fx'; fx: 'tracer'; x: number; y: number; ex: number; ey: number; color: string}
  | {k: 'fx'; fx: 'bolt'; x: number; y: number; ex: number; ey: number; color: string}
  | {k: 'fx'; fx: 'flame'; x: number; y: number; angle: number; spread: number; reach: number}
  // by: the player who fired (a co-op guest draws its own at once, from its prediction).
  | {k: 'fx'; fx: 'muzzle'; x: number; y: number; angle: number; color: string; count: number; by?: number}
  // A room's own effect; its view draws it. The seed makes it look the same on every screen.
  | {k: 'fx'; fx: 'room'; name: string; x: number; y: number; seed: number; a: number; b: number; color: string};

export type SimEvent =
  | FxEvent
  // A synthesized sound effect. pid set: only that player hears it (co-op). by: the player whose shot made it (each
  // player's gun sounds keep their own rate limit).
  | {k: 'sound'; id: string; pid?: number; by?: number}
  // A voice line the broadcast schedule starts now (host line or announcer cue), with what is said (its caption line,
  // or '' for a recording whose words were never written down). clip: the line's name. clips: the recordings to play
  // in order, `gap` seconds apart (ids are paths under assets/audio/ without ".mp3"), at playback `rate`; the schedule
  // counts it as `steps` long. A new voice replaces the one playing.
  | {k: 'voice'; clip: string; caption: LineRef | ''; kind: 'host' | 'announcer'; clips: string[]; rate: number;
    gap: number; steps: number}
  | {k: 'voiceStop'}
  | {k: 'crowd'}
  | {k: 'banner'; text: LineRef; sub: LineRef | null; duration: number}
  // spoken: the words of the voice line starting now (a subtitle), rather than a written caption.
  | {k: 'caption'; text: LineRef; duration: number; spoken?: boolean}
  | {k: 'notice'; text: LineRef; pid?: number}
  | {k: 'a11y'; text: LineRef; pid?: number}
  | {k: 'stat'; stat: string; pid: number; n: number}
  // The run changed state; app and UI react (results screen, perk offers, the map).
  | {k: 'run'; what: 'ended'; won: boolean}
  | {k: 'run'; what: 'roomEntered' | 'roomCleared' | 'secretFound' | 'giftsOffered' | 'classChoice'; room: string}
  | {k: 'run'; what: 'continued' | 'extraLife'; pid: number};

export type EventKind = SimEvent['k'];
