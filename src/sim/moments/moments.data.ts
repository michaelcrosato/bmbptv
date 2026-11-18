// 52in1's moments (AI Hub Session Protocol v1, *Moments*; plan 4.6): short stretches of the show the game opens straight
// into, each with one goal a player clears or fails in seconds, set up the same on every copy. index.html's hub:moment
// tags give the same ids, verbs and seconds (tools/hub-moments.test.ts checks them); each goal is a line,
// moment.<id with underscores>.goal (moments.lines.data.ts), which is also the tag's GOAL in English.
import type {RoomId, Side, WeaponId} from '../world/world-types.ts';

// How a moment is judged (moments.ts):
// - sweep: every prize of a timed prize room taken before its own clock ends;
// - survive: no HP lost until the moment's time is up, when it is cleared;
// - stat: a number in the room's own state reaches its target (another reaching its limit fails it);
// - boss: the boss falls.
export type MomentGoal = 'sweep' | 'survive' | 'stat' | 'boss';

export interface MomentDef {
  id: string;                        // the hub:moment id: lowercase letters, digits and hyphens, at most 24
  verb: string;                      // the hub:moment verb, from the session protocol's list
  seconds: number;                   // its length, 3..30: the hub calls time then, and the moment's own clock ends it
  room: RoomId;                      // the room it opens in
  entry: Side;                       // the door the contestant stands at
  weapon: WeaponId;                  // the contestant's gun
  loadout: string;                   // a themed room's practice loadout ('' for none)
  goal: MomentGoal;
  setup?: {action: string; arg: string}; // the room's own test action, run once the room has started (a boss phase)
  bossShare?: number;                // the boss's health at the start, as a share of its full health
  stat?: string;                     // stat: a number in the room's state (a dot path) ...
  target?: number;                   // ... and the value that clears the moment
  fail?: {stat: string; at: number}; // stat: another number in the room's state, and the value that fails it
}

// In the order a round lists them. The seconds come from playtests (src/rooms/moments-play.test.ts scripts a clear
// of each): a direct run clears the timed ones in well under half their time, so there is room to learn the room.
export const MOMENT_TABLE: readonly MomentDef[] = [
  // The Vault's secret gold room: 40 bars and its own 12-second clock, with no grace before it in a moment.
  {id: 'gold-rush', verb: 'collect', seconds: 13, room: 'goldroom', entry: 2, weapon: 'blaster', loadout: '',
    goal: 'sweep'},
  // The first level's opening waves, from the west door the show enters by: standing still is hit at once.
  {id: 'money-pit-rush', verb: 'survive', seconds: 15, room: 'money', entry: 3, weapon: 'blaster', loadout: '',
    goal: 'survive'},
  // Robotron's first wave: five humans among the robots, whose Hulks crush any they reach. Two lost fails it.
  {id: 'save-the-humans', verb: 'collect', seconds: 15, room: 'robotron', entry: 2, weapon: 'blaster',
    loadout: 'wave1', goal: 'stat', stat: 'rescued', target: 4, fail: {stat: 'lost', at: 2}},
  // Powder Keg with no arrivals (their own bombs would dig a magazine open for a player who did nothing): bomb the
  // brickwork open to one of the three magazines, and keep out of the blast.
  {id: 'plant-a-bomb', verb: 'destroy', seconds: 15, room: 'powder', entry: 2, weapon: 'blaster', loadout: '',
    goal: 'stat', setup: {action: 'endArrivals', arg: ''}, stat: 'stats.caches', target: 1},
  // The House in its last phase (the ram and the pulse) with 30% of its health: its starting protection runs out
  // before it falls, so it takes dodging as well as shooting.
  {id: 'core-meltdown', verb: 'destroy', seconds: 20, room: 'house', entry: 2, weapon: 'blaster', loadout: '',
    goal: 'boss', setup: {action: 'phase', arg: '3'}, bossShare: 0.3},
  // Paint the Town: ink the floor teal while the pink team paints it back and attacks.
  {id: 'make-your-mark', verb: 'score', seconds: 15, room: 'paint', entry: 2, weapon: 'blaster', loadout: '',
    goal: 'stat', stat: 'stats.paintBest', target: 1 / 3},
];
