// What sim-api.ts publishes from the circuit, encounter, phase, reward and run slices: starting runs (app, net,
// testing, editor), reading the show (ui, render, records) and the room kit's room and phase calls. Signatures are
// listed so callers never need to open the bodies.
import type {RoomEntry} from '../../content/content-api.ts';
import type {TuningDecl} from '../../tuning/tuning-api.ts';
import * as encounter from '../encounter/encounter.ts';
import * as phases from '../phases/phases.ts';
import * as rewards from '../rewards/rewards.ts';
import * as run from '../run/run.ts';
import * as runConfig from '../run/run-config.ts';
import type {RunConfig, RunPlayer} from '../run/run-config.ts';
import type {CardId, ContestantBuild} from '../contestant/contestant-types.ts';
import type {Sim} from '../sim-types.ts';
import type {BoostId, PerkId, Phase, Player, RoomId, RoomRecord, WeaponId, World} from '../world/world-types.ts';
import * as circuit from './circuit.ts';
import * as roomTuning from './room-tuning.ts';

// --- Starting a run: the World for a run config (the show, a practice room, the title demo, an editor test) ---
export const newRunWorld: (config: RunConfig, seed: number) => World = run.newRunWorld;
export const routeConfig: (players: RunPlayer[], online?: boolean, cards?: CardId[]) => RunConfig =
  runConfig.routeConfig;
export const runPlayer: (name: string, perks?: PerkId[], build?: ContestantBuild | null) => RunPlayer =
  runConfig.runPlayer;
export const practiceConfig: (room: RoomId, name: string, health?: number, weapon?: WeaponId,
  loadout?: string) => RunConfig = runConfig.practiceConfig;
export const demoConfig: () => RunConfig = runConfig.demoConfig;
// An editor test run of the editor's room (its checked room shape: id, entry door and plan fields).
export const editorConfig: (room: {id: string; entry?: number}, name: string, perk?: PerkId | null) => RunConfig =
  runConfig.editorConfig;

// --- Reading the show ---
// A room's catalogue row (data rooms, plug-in rooms, their secret rooms, an editor test room).
export const roomEntry: (s: Sim, id: RoomId) => RoomEntry = circuit.roomEntry;
// The record to write to (created on first use); peekRecord reads one without creating it (a shared empty record
// when the room was never visited).
export const roomRecord: (s: Sim, id?: RoomId) => RoomRecord = circuit.roomRecord;
export const peekRecord: (w: World, id?: RoomId) => RoomRecord = circuit.peekRecord;
// The next room (a secret room's parent, the next level, 'finish' after The House), or null off the route.
export const circuitNext: (s: Sim, id: RoomId) => RoomId | null = circuit.circuitNext;
// The route room a room belongs to (itself, or a secret room's parent on the route), or null.
export const circuitMain: (s: Sim, id: RoomId) => RoomId | null = circuit.circuitMain;
// The secret status line for the map, the pause screen and the HUD: "12/160 KILLS / 3/80 CHAIN / 0/0 HITS / 31/60s",
// "MISSED THIS RUN", "OPEN AFTER CLEAR", "SECRET DOOR OPEN", "VISITED", or '' for a room without a secret.
export const secretStatus: (s: Sim, id: RoomId) => string = circuit.secretStatus;
// Seconds of arrivals left in a shared-wave room (the HUD's "INCOMING"), 0 once arrivals end.
export const incomingSeconds: (w: World) => number = encounter.incomingSeconds;
// A player's total bonus for one sponsor stat (gifts plus Dev Mode stacks), and the eight stats.
export const bonusValue: (s: Sim, p: Player, id: BoostId) => number = rewards.bonusValue;
export const BOOSTS = rewards.BOOSTS;
// Gift cards: "+30% DAMAGE" as this player would get it (Double Deal doubles it); "+15%", "+2.5s", "+10"; the five
// tier colours.
export const giftDetail: (s: Sim, p: Player, id: BoostId, tier: number) => string = rewards.giftDetail;
export const giftBonusText: (id: BoostId, value: number) => string = rewards.giftBonusText;
export const GIFT_TIER_COLORS: readonly string[] = rewards.GIFT_TIER_COLORS;

// --- Room kit: phases, clearing and finishing rooms, ending the run ---
export const setPhase: (s: Sim, phase: Phase) => void = phases.setPhase;
// Every enemy is down: the tier bonus, the room is finished, prizes drop and the sponsors offer gifts.
export const clearWave: (s: Sim) => void = phases.clearWave;
// Mark the current room cleared (once) and judge its secret.
export const finishRoom: (s: Sim) => void = circuit.finishRoom;
export const endRun: (s: Sim, won: boolean) => void = run.endRun;
// For a plug-in room's tuning list: its timed secret prize room's own timer, room.<id>.bonus (12 s by default).
export const prizeRoomTuning: (entry: RoomEntry) => readonly TuningDecl[] = roomTuning.prizeRoomTuning;
