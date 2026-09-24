// Events: what a step tells the rest of the game. Audio, render, UI, records and the network read them; nothing flows
// back. Presentation-only effects (sparks, floating text, shake) travel as events so the World stays small and exact.

export type FxEvent =
  | {k: 'fx'; fx: 'spark'; x: number; y: number; color: string; count: number; speed: number}
  | {k: 'fx'; fx: 'explode'; x: number; y: number; r: number; color: string}
  | {k: 'fx'; fx: 'decal'; x: number; y: number; kind: number}
  | {k: 'fx'; fx: 'float'; x: number; y: number; text: string; color: string; size: number}
  | {k: 'fx'; fx: 'damage'; x: number; y: number; r: number; amount: number; shield: boolean}
  | {k: 'fx'; fx: 'shake'; amount: number}
  | {k: 'fx'; fx: 'flash'; amount: number}
  | {k: 'fx'; fx: 'wipe'; x: number; y: number; color: string}
  | {k: 'fx'; fx: 'tracer'; x: number; y: number; ex: number; ey: number; color: string}
  | {k: 'fx'; fx: 'flame'; x: number; y: number; angle: number; spread: number; reach: number}
  | {k: 'fx'; fx: 'muzzle'; x: number; y: number; angle: number; color: string; count: number}
  // A room's own effect; its view draws it. The seed makes it look the same on every screen.
  | {k: 'fx'; fx: 'room'; name: string; x: number; y: number; seed: number; a: number; b: number; color: string};

export type SimEvent =
  | FxEvent
  // A synthesized sound effect. pid set: only that player hears it (co-op).
  | {k: 'sound'; id: string; pid?: number}
  // A voice clip the broadcast schedule decided to play now (host line or announcer cue), with its caption text.
  | {k: 'voice'; clip: string; caption: string; kind: 'host' | 'announcer'}
  | {k: 'voiceStop'}
  | {k: 'crowd'}
  | {k: 'banner'; text: string; sub: string; duration: number}
  | {k: 'caption'; text: string; duration: number}
  | {k: 'notice'; text: string; pid?: number}
  | {k: 'a11y'; text: string; pid?: number}
  | {k: 'stat'; stat: string; pid: number; n: number}
  // The run changed state; app and UI react (results screen, perk offers, the map).
  | {k: 'run'; what: 'ended'; won: boolean}
  | {k: 'run'; what: 'roomEntered' | 'roomCleared' | 'secretFound' | 'giftsOffered' | 'classChoice'; room: string}
  | {k: 'run'; what: 'continued' | 'extraLife'; pid: number};

export type EventKind = SimEvent['k'];
