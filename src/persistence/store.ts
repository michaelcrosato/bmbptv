// Every value saved in the browser goes through a SaveKey: a name, a version, a schema check, a migration and a size
// limit. Values are written as an envelope {v, data}. Data that fails to read is kept exactly as it is: saving that
// key is refused until the player chooses to start fresh, which first moves the old text to a backup key. A value
// written by a newer version of the game is never downgraded.

import type {KeyState, SaveKey, Store} from './persistence-types.ts';

interface Envelope { v: number; data: unknown }
const BACKUPS = ['.unreadable', '.unreadable-2', '.unreadable-3'];

function envelopeOf(text: string): Envelope | null {
  try {
    const env = JSON.parse(text) as unknown;
    if (!env || typeof env !== 'object' || Array.isArray(env)) return null;
    const v = (env as {v?: unknown}).v;
    if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || !('data' in env)) return null;
    return {v, data: (env as {data: unknown}).data};
  } catch { return null; }
}

class BrowserStore implements Store {
  ok: boolean;
  readonly problems: string[] = [];
  private readonly states = new Map<string, KeyState>();

  private readonly local: Storage | null;
  private readonly session: Storage | null;

  constructor(local: Storage | null, session: Storage | null) {
    this.local = local;
    this.session = session;
    this.ok = !!local;
  }

  private area(session?: boolean): Storage | null { return session ? this.session : this.local; }

  // A key is listed in problems only while its last read or write failed.
  private note(name: string, state: KeyState): void {
    this.states.set(name, state);
    const at = this.problems.indexOf(name), bad = state !== 'ok' && state !== 'empty';
    if (bad && at < 0) this.problems.push(name);
    if (!bad && at >= 0) this.problems.splice(at, 1);
  }

  // undefined: the browser refused to read, or gave no storage at all.
  private raw(name: string, session?: boolean): string | null | undefined {
    const area = this.area(session);
    if (!area) return undefined;
    try { return area.getItem(name); } catch { this.ok = false; return undefined; }
  }

  readText(name: string, session?: boolean): string | null { return this.raw(name, session) ?? null; }

  has<T>(key: SaveKey<T>): boolean { return this.readText(key.name, key.session) !== null; }

  state<T>(key: SaveKey<T>): KeyState { return this.states.get(key.name) ?? 'ok'; }

  load<T>(key: SaveKey<T>): T {
    const text = this.raw(key.name, key.session);
    if (text === undefined) { this.note(key.name, 'blocked'); return key.defaults(); }
    if (text === null) { this.note(key.name, 'empty'); return key.defaults(); }
    const env = envelopeOf(text);
    if (env && env.v > key.version) { this.note(key.name, 'newer'); return key.defaults(); }
    let value: T | undefined;
    try { value = env ? key.read(env.data, env.v) : undefined; } catch { value = undefined; }
    if (value === undefined) { this.note(key.name, 'unreadable'); return key.defaults(); }
    this.note(key.name, 'ok');
    return value;
  }

  private locked(name: string): boolean {
    const s = this.states.get(name);
    return s === 'unreadable' || s === 'newer';
  }

  save<T>(key: SaveKey<T>, value: T): boolean {
    if (!this.states.has(key.name)) this.load(key); // learn whether stored data is readable before writing over it
    if (this.locked(key.name)) return false;
    const text = JSON.stringify({v: key.version, data: value} satisfies Envelope);
    if (text.length > key.maxBytes) { this.note(key.name, 'tooBig'); return false; }
    const area = this.area(key.session);
    if (!area) { this.ok = false; this.note(key.name, 'blocked'); return false; }
    try { area.setItem(key.name, text); } catch { this.ok = false; this.note(key.name, 'blocked'); return false; }
    this.ok = true;
    this.note(key.name, 'ok');
    return true;
  }

  remove<T>(key: SaveKey<T>): boolean {
    if (!this.states.has(key.name)) this.load(key);
    if (this.locked(key.name)) return false;
    const area = this.area(key.session);
    if (!area) return false;
    try { area.removeItem(key.name); } catch { this.ok = false; return false; }
    this.note(key.name, 'empty');
    return true;
  }

  forget<T>(key: SaveKey<T>): boolean {
    const area = this.area(key.session);
    if (!area) return false;
    try { area.removeItem(key.name); } catch { this.ok = false; return false; }
    this.note(key.name, 'empty');
    return true;
  }

  quarantine<T>(key: SaveKey<T>): string | null {
    const text = this.readText(key.name, key.session), area = this.area(key.session);
    if (text === null || !area) return null;
    for (const suffix of BACKUPS) {
      const backup = key.name + suffix, old = this.readText(backup, key.session);
      if (old !== null && old !== text) continue;
      try { area.setItem(backup, text); area.removeItem(key.name); } catch { this.ok = false; return null; }
      this.note(key.name, 'empty');
      return backup;
    }
    return null;
  }
}

export function createStore(local: Storage | null, session: Storage | null): Store {
  return new BrowserStore(local, session);
}

export function browserStore(): Store {
  const pick = (name: 'localStorage' | 'sessionStorage') => {
    try { return globalThis[name] ?? null; } catch { return null; }
  };
  return createStore(pick('localStorage'), pick('sessionStorage'));
}

// A Storage kept in memory: tests, and a stand-in when the browser blocks storage (progress lasts for the page).
export function memoryStorage(initial: Record<string, string> = {}): Storage {
  const data = new Map<string, string>(Object.entries(initial));
  return {
    get length() { return data.size; },
    clear: () => data.clear(),
    getItem: k => data.get(k) ?? null,
    key: i => [...data.keys()][i] ?? null,
    removeItem: k => { data.delete(k); },
    setItem: (k, v) => { data.set(k, String(v)); },
  };
}
