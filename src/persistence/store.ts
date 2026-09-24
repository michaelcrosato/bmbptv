// Every value saved in the browser goes through a SaveKey: a name, a version, a schema check, a migration and a size
// limit. Data that fails to read is kept as it is (never overwritten) and the game carries on with defaults.
// OWNER: wave-1 agent "records-persistence" extends this (legacy importer, every key).

export interface SaveKey<T> {
  readonly name: string;          // the storage key
  readonly version: number;
  readonly maxBytes: number;
  readonly session?: boolean;     // per-tab (sessionStorage) instead of device storage
  defaults(): T;
  // Turn stored JSON (any past version) into the current shape, or undefined when it cannot be read.
  read(raw: unknown): T | undefined;
}

export interface Store {
  load<T>(key: SaveKey<T>): T;
  save<T>(key: SaveKey<T>, value: T): boolean;
  remove<T>(key: SaveKey<T>): void;
  readonly ok: boolean;           // false after storage was full or blocked
  readonly problems: string[];    // keys that could not be read (kept untouched)
}

interface Envelope { v: number; data: unknown }

export function createStore(local: Storage | null, session: Storage | null): Store {
  let ok = !!local;
  const problems: string[] = [];
  const unreadable = new Set<string>();
  const area = <T>(key: SaveKey<T>) => (key.session ? session : local);
  return {
    get ok() { return ok; },
    problems,
    load<T>(key: SaveKey<T>): T {
      let text: string | null = null;
      try { text = area(key)?.getItem(key.name) ?? null; } catch { ok = false; return key.defaults(); }
      if (text === null) return key.defaults();
      try {
        const env = JSON.parse(text) as Envelope;
        const value = key.read(env && typeof env === 'object' && 'v' in env ? env.data : env);
        if (value !== undefined) return value;
      } catch { /* fall through */ }
      unreadable.add(key.name);
      if (!problems.includes(key.name)) problems.push(key.name);
      return key.defaults();
    },
    save<T>(key: SaveKey<T>, value: T): boolean {
      if (unreadable.has(key.name)) return false; // never overwrite data we could not read
      const text = JSON.stringify({v: key.version, data: value} satisfies Envelope);
      if (text.length > key.maxBytes) return false;
      try { area(key)?.setItem(key.name, text); ok = true; return true; } catch { ok = false; return false; }
    },
    remove<T>(key: SaveKey<T>): void {
      try { area(key)?.removeItem(key.name); } catch { ok = false; }
      unreadable.delete(key.name);
    },
  };
}

export function browserStore(): Store {
  const pick = (name: 'localStorage' | 'sessionStorage') => {
    try { return globalThis[name] ?? null; } catch { return null; }
  };
  return createStore(pick('localStorage'), pick('sessionStorage'));
}
