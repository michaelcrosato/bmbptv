// What 52in1 hands a game (tools/hub/session-protocol.md and catalogue.md): the session client `window.AIHub`, pasted
// into the page as its first script, and the player's settings `window.AIHubSettings`, present only inside 52in1.

// The round, from connect(): this copy's player, every seat, the mode and the shared seed.
export interface HubPlayer { id: number; name: string; color: string }
export interface HubInfo {
  me: number; players: HubPlayer[]; host: number; isHost: boolean; server: boolean;
  mode: string; round: number; limitMs: number; play: string | null; seed: number;
  moment?: string;
  limits?: {maxBytes?: number; ratePerS?: number; burst?: number};   // what send() allows, when the hub says
}
export interface HubCard { left: number | null; paused: boolean; starting: boolean; ready: number[]; asking: number;
  asked: boolean }
export interface HubAward { title: string; detail: string }
export type HubStats = Record<string, number>;

export interface HubEvents {
  card: [HubCard]; start: [{in: number}]; message: [unknown, number]; leave: [{id: number; reason: string}];
  'time-up': [{graceMs: number}]; end: [{reason: string; standings?: number[][]}];
}

export interface AIHubClient {
  readonly active: boolean;
  readonly seeded: boolean;
  connect(o: {mode: string | string[]; seats: [number, number]; card?: boolean}): Promise<HubInfo | null>;
  ready(): void;
  answer(a: 'ready' | 'more'): void;
  time(): number;
  on<K extends keyof HubEvents>(event: K, fn: (...args: HubEvents[K]) => void): () => void;
  progress(p: {score: number; label?: string}): void;
  result(r: {score?: number; time?: number; won?: boolean; stats?: HubStats; awards?: HubAward[]}): void;
  finish(f: {standings: number[][]; scores?: Record<number, number>; won?: boolean;
    stats?: Record<number, HubStats>; awards?: (HubAward & {id: number})[]}): void;
  send(data: unknown, o?: {to?: number; reliable?: boolean}): boolean;
  rng(label: string): () => number;
  fail(message: string): void;
}

// The DualSense's extras, when 52in1 holds a connected one (catalogue.md, *The DualSense*).
export interface TriggerEffect {
  kind: 'resist' | 'weapon' | 'vibrate'; from: number; to?: number; strength: number; frequency?: number;
}
export interface HubDualSense {
  readonly connected: boolean; readonly lightbar: boolean; readonly triggers: boolean; readonly motion: boolean;
  readonly touchpad: boolean; readonly speaker: boolean; readonly aim: boolean;
  readonly gyro?: {x: number; y: number; z: number}; readonly accel?: {x: number; y: number; z: number};
  readonly touches?: readonly {id: number; x: number; y: number}[];
  light(color: string | null): void;
  trigger(which: 'left' | 'right' | 'both', effect: TriggerEffect | null): void;
}

export interface HubSettings extends EventTarget {
  readonly music: number; readonly effects: number; readonly vibration: number;
  readonly mic?: boolean; readonly micLater?: boolean; readonly muted?: boolean;
  readonly dualsense?: HubDualSense;
}
