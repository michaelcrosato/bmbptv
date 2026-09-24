// What the co-op screens show and can do. The app's co-op link (app/coop-link.ts) provides both; the screens never
// touch the network. Every text shown here arrives through textContent.
import type {PerkId} from '../../../sim/sim-api.ts';

export interface CoopSeat { pid: number; name: string; ready: boolean; perk: PerkId; ping: number; host: boolean;
  you: boolean }

export interface CoopConnection {
  signal: string; relay: boolean; turn: string; turnUser: string; turnPass: string; turnOnly: boolean;
}

export interface CoopLobbyState {
  role: 'none' | 'host' | 'guest';
  phase: 'idle' | 'connecting' | 'lobby' | 'running' | 'lost' | 'failed' | 'closed';
  code: string;
  seats: CoopSeat[];
  status: string;
  error: boolean;
  canStart: boolean;
  ready: boolean;          // this guest's Ready
  perk: PerkId;            // this player's starting perk
  name: string;            // the saved contestant name
  lastCode: string;        // the code this tab joined last (a reload offers it again)
  connection: CoopConnection;
}

export interface CoopLobbyControls {
  state(): CoopLobbyState;
  host(name: string, connection: CoopConnection): void;
  join(code: string, name: string, connection: CoopConnection): void;
  setPerk(perk: PerkId): void;
  setReady(ready: boolean): void;
  start(): void;
  copyCode(): void;
  leave(): void;           // leave the room, back to the connect panel
}

// The waiting screen (a guest while the host is paused, silent or gone).
export interface CoopWaitArgs {
  read(): {title: string; text: string; rejoin: boolean};
  rejoin(): void;
  leave(): void;
}
