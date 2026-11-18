// A recorded session: everything needed to play a run again exactly, with a gameplay fingerprint every 60 steps.
import type {LineRef} from '../../core/core-api.ts';
import type {TuningValue} from '../../tuning/tuning-api.ts';
import type {Command} from '../commands.ts';
import type {RunConfig} from '../run/run-config.ts';
import type {PerkId, RoomId, Side, SpecialWeaponId, WeaponId} from '../world/world-types.ts';

// n steps in a row with the same input frames (one per player, packed by packFrame) and, on the first, commands.
export interface SessionStep { n: number; f: string[]; c?: Command[] }

export interface SessionPrint { step: number; hash: string }

export interface Session {
  kind: 'bmbp-session';
  version: 1;
  build: string;                 // the build that recorded it
  gameplay: number;              // GAMEPLAY_VERSION at recording time
  seed: number;
  config: RunConfig;
  tuning: {hash: string; values: Record<string, TuningValue>}; // the run's tuning overrides when it started
  testFrom: number;              // the step before which the run became a Dev Mode test, or -1
  count: number;                 // steps recorded
  truncated: boolean;            // the recording stopped at its length cap
  steps: SessionStep[];
  prints: SessionPrint[];        // a fingerprint after every 60th step
}

export interface SessionMismatch { step: number; lastGood: number; expected: string; actual: string }

export interface ReplayReport {
  ok: boolean;                   // every fingerprint matched and the replay ran to the end
  steps: number;
  checked: number;               // fingerprints compared
  mismatch: SessionMismatch | null; // the first that differed (the change happened after lastGood)
  problems: string[];            // version or tuning differences, or why the replay stopped
}

// A Dev Mode test's start, packed into a command arg by packLoadout.
export interface DevLoadout {
  weapon: WeaponId; health: number; shield: number; stored: SpecialWeaponId | null; third: SpecialWeaponId | null;
  level: number; perk: PerkId | null; skipIntro: boolean;
}
export interface DevTestSetup { room: RoomId; entry: Side; tour: boolean; loadout: DevLoadout; practice?: string }
export interface DevEnemyType { type: string; name: LineRef; room: RoomId | null }
