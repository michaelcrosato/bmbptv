// The shapes Player records publishes, types only, so the contract can list them without pulling in the bodies.
import type {SavedProgress, Store} from '../persistence/persistence-api.ts';
import type {SimEvent, World} from '../sim/sim-api.ts';

export type SumKey = 'runs' | 'wins' | 'aliveMs' | 'deaths' | 'kills' | 'shots' | 'pickups' | 'wipes' | 'vehicles' |
  'gifts' | 'continues' | 'prizeValue' | 'winnings' | 'distance';
export type MaxKey = 'bestSolo' | 'bestCoop' | 'longestLifeMs' | 'bestChain';
export type StatKey = SumKey | MaxKey;

// A full record: every key present, in the saved order. Counters only ever grow.
export interface Progress {
  stats: Record<StatKey, number>;
  prizes: Record<string, number>;       // taken home, per prize type
  rooms: Record<string, number>;        // 1 = cleared
  secrets: Record<string, number>;      // 1 = secret room entered
  achievements: Record<string, number>; // 1 = unlocked
}
export type {SavedProgress};

// --- What the screens show ---
export interface StatTile { label: string; value: string }
export interface StatGroup { title: string; rows: StatTile[] }
export interface PrizeCard {
  key: string; name: string; each: string; rare: boolean; tag: string; count: number; label: string;
}
export interface AwardCard {
  id: string; name: string; detail: string; goal: number; value: number; done: boolean; label: string;
}
export interface AwardNews { id: string; name: string; detail: string }

// Whether this browser can keep the records, and what the records screen says about it.
export type SaveState = 'ok' | 'blocked' | 'unreadable' | 'newer';
export interface SaveView { storage: SaveState; status: string; error: boolean; startFresh: boolean }
export type RecordsFrom = 'title' | 'pause' | 'end' | 'play';
export interface RecordsScreen {
  hero: StatTile[]; groups: StatGroup[]; howCounted: {summary: string; text: string};
  prizes: PrizeCard[]; awards: AwardCard[]; save: SaveView; footnote: string;
}
export interface PassSpot { kicker: string; line: string; meter: number | null } // meter: percent width
export interface PassView {
  name: string; state: string; saved: boolean; stats: StatTile[]; spot: PassSpot;
}
// --- Wiring ---
// Holds a named lock for the rest of the page's life (Web Locks), so two tabs never write one counter stream.
export interface StreamLocks { hold(name: string): Promise<boolean> }

export interface RecordsDeps {
  store: Store;
  uuid?: () => string;            // default crypto.randomUUID
  locks?: StreamLocks | null;     // default navigator.locks when present; null: a new stream per page session
}

export interface Records {
  // --- Runs (app, net) ---
  // Start counting a run: its run id (a host sends it to guests), or null when the run does not count.
  beginRun(world: World, localPid: number, runId?: string): string | null;
  // After each step (solo, host) or snapshot (guest): the events and the World after them. Returns awards unlocked.
  observe(events: readonly SimEvent[], world: World): AwardNews[];
  // Stop counting (title, co-op disconnect, before Dev Mode takes over). Saves first, and returns the awards that
  // save unlocked (for a toast), such as a goal crossed just before quitting from the pause menu.
  endRun(): AwardNews[];
  readonly runId: string | null;
  runAwards(): AwardNews[];       // awards unlocked during the current or last run (results screen)
  // --- Housekeeping (app) ---
  tick(nowMs: number): void;      // each frame: saves a running show every 5 s
  flush(): void;                  // page hidden or closing
  onStorage(key: string | null): void; // another tab wrote storage
  subscribe(fn: () => void): () => void;
  startFresh(): boolean;          // unreadable records: keep a backup copy and save again
  // --- Views (ui) ---
  screen(from: RecordsFrom, coopGuest: boolean): RecordsScreen;
  pass(visit: number): PassView;  // visit: title visits so far (0 first); the spotlight rotates by one per visit
  best(): number;                 // best show (solo or co-op) of the current contestant
  totals(): Progress;
}
