// The shape of a catalogue row. Data rooms (the route rooms, The Vault and their secret rooms) are rows in
// content/rooms/; each plug-in room ships its own row. The room editor writes rows with the same shape. A row holds no
// words: a room's name, short name, challenge, attackers and secret clue are lines under its id (room.<id>.name,
// .short, .challenge, .spawn, .clue; decision 0017), except an editor room's name, which its maker typed.

// combat: waves from doors; bonus: a timed prize sweep (The Vault); secretBonus: a hidden timed prize sweep;
// lounge: prizes and gifts with no timer; boss: The House; themed: a plug-in room that runs its own objectives.
export type RoomKind = 'combat' | 'bonus' | 'secretBonus' | 'lounge' | 'boss' | 'themed';
export type RoomHazard = 'air' | 'heat';
export type DoorSide = 0 | 1 | 2 | 3;

// A secret room's unlock rule, on shared room stats. Rooms with their own stats use their secret hook instead.
export interface SecretRule {
  maxHits: number;          // real hits allowed
  seconds: number;          // clear within this many seconds (0: no limit)
  kills?: number; chain?: number; vehicles?: number; air?: number; fire?: number; score?: number; prizes?: number;
  timeLeft?: number;        // a timed prize room must end with at least this many seconds on its timer
}

export interface RoomEntry {
  id: string;
  typed?: string;           // an editor room: the name its maker typed (catalogue rooms' names are lines)
  tier: number;             // room-clear bonus is tier x $2,500
  theme: string;            // the arena look
  kind: RoomKind;
  color: string;
  map: [number, number];    // position on the circuit map
  links: [DoorSide, string][]; // map lines to other rooms
  parent: string | null;    // a secret room's parent
  secret: string | null;    // this room's secret room
  gun: string | null;       // the supply gun dropped at the start, or null
  doors: DoorSide[];        // spawn doors, in order
  count: number;            // spawn cycle length (combat rooms)
  vehicles: Record<number, 'jeep' | 'helicopter' | 'tank'>; // spawn slot -> vehicle
  hazard: RoomHazard | null;
  rule: SecretRule | null;  // how to earn the secret room (data rooms)
}
