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

// offline: a file:// copy. disabled: this copy has no online records. connecting, ready, error: the service.
export type CloudState = 'offline' | 'disabled' | 'connecting' | 'ready' | 'error';
export interface ProfileView { name: string; listed: boolean; saved: boolean }
export interface AccountView {
  identity: string; signedIn: boolean; cloud: CloudState; canSignIn: boolean; busy: boolean;
  status: string; error: boolean; retry: boolean; privacy: string; profile: ProfileView | null;
  storage: 'ok' | 'blocked' | 'unreadable' | 'newer'; startFresh: boolean;
}
export type RecordsFrom = 'title' | 'pause' | 'end' | 'play';
export interface RecordsScreen {
  hero: StatTile[]; groups: StatGroup[]; howCounted: {summary: string; text: string};
  prizes: PrizeCard[]; awards: AwardCard[]; account: AccountView; footnote: string;
  attention: boolean;             // the ACCOUNT tab needs attention (sync error)
  accountTabTitle: string;
}
export interface PassSpot { kicker: string; line: string; meter: number | null } // meter: percent width
export interface PassView {
  name: string; state: string; saved: boolean; stats: StatTile[];
  spot: PassSpot; signIn: {show: boolean; disabled: boolean};
}
export type BoardMode = 'solo' | 'coop';
export interface BoardRow { rank: string; name: string; score: string; me: boolean }
export interface BoardView {
  mode: BoardMode; who: string; note: string; status: string; rows: BoardRow[]; join: boolean;
  state: 'local' | 'ready' | 'empty' | 'error' | 'stale';
}

// --- Wiring ---
// Holds a named lock for the rest of the page's life (Web Locks), so two tabs never write one counter stream.
export interface StreamLocks { hold(name: string): Promise<boolean> }

export interface CloudDeps {
  fetch: typeof fetch;
  href(): string;                 // the page address (reads ?code= on a sign-in return)
  navigate(url: string): void;    // leave for Google sign-in
  replaceUrl(url: string): void;  // tidy the address after a sign-in return
  configUrl?: string;             // default 'cloud-config.json', relative so a sub-path host works
  crypto?: Crypto;                // default globalThis.crypto (the PKCE verifier and challenge)
  onOpenRecords?(): void;         // a sign-in return asked to reopen Player records (only at the title)
}

export interface RecordsDeps {
  store: Store;
  uuid?: () => string;            // default crypto.randomUUID
  now?: () => number;             // wall-clock ms, default Date.now
  locks?: StreamLocks | null;     // default navigator.locks when present; null: a new stream per page session
  cloud?: CloudDeps | null;       // online records; null or omitted: this copy is offline-only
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
  tick(nowMs: number): void;      // each frame: saves a running show every 5 s, syncs every 30 s when signed in
  flush(): void;                  // page hidden or closing
  onHidden(): void;               // flush, then sync
  onOnline(): void;               // sync, or connect if not connected yet
  onStorage(key: string | null): void; // another tab wrote storage
  subscribe(fn: () => void): () => void;
  startFresh(): boolean;          // unreadable records: keep a backup copy and save again
  // --- Views (ui) ---
  screen(from: RecordsFrom, coopGuest: boolean): RecordsScreen;
  pass(visit: number): PassView;  // visit: title visits so far (0 first); the spotlight rotates by one per visit
  board(mode: BoardMode): Promise<BoardView>;
  best(): number;                 // best show (solo or co-op) of the current contestant
  totals(): Progress;
  // --- Account (ui) ---
  connect(): Promise<void>;       // once at start
  signIn(): Promise<void>;
  signOut(): Promise<void>;
  retry(): Promise<void>;
  saveProfile(name: string, listed: boolean): Promise<void>;
  joinBoard(): Promise<void>;
  sync(): Promise<void>;
}
