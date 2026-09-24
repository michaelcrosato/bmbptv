// Ringfall's three state shapes: the room (world.room), each player's armour, guns and grenades (player.room) and
// each enemy's shields and tactics (enemy.room). Plain JSON data only, so it hashes, saves and replays as it is.
// Every list has a cap (RING_CAPS). Drawing reads the same shapes, so the view can draw any player's world.
import {enemyRoom, playerRoom, roomState, type Enemy, type Player, type Sim, type Vec} from '../../sim/sim-api.ts';
import {RING_SPECS, type RING_GUNS, type RING_SQUADS} from './ringfall.data.ts';

export type RingStage = 'relays' | 'hunters' | 'zealot' | 'extract' | 'clear';
export type RingGunId = keyof typeof RING_GUNS;
export type RingFoeType = keyof typeof RING_SPECS;
export type RingSquad = keyof typeof RING_SQUADS;
export type RingAction = 'patrol' | 'advance' | 'flank' | 'skirmish' | 'panic' | 'retreat' | 'evade' | 'recover' |
  'snipe' | 'fuel' | 'lunge' | 'volley' | 'dash' | 'phase';
// Player-side shot kinds (gun families, Marines), then the enemies'.
export type RingShotKind = 'kinetic' | 'precision' | 'plasma' | 'needle' | 'rocket' | 'overcharge' | 'marine' |
  'ePlasma' | 'eNeedle' | 'beam' | 'fuel';

export interface RingGun {
  id: RingGunId; fireT: number; ammo: number; reload: number; reloadMax: number; heat: number; lock: number;
  charge: number; burst: number; burstT: number;
}
export interface RingRelay {
  id: 'comms' | 'armory' | 'shield'; name: string; x: number; y: number; progress: number; captured: boolean;
  contested: boolean;
}
export interface RingMarine {
  id: number; x: number; y: number; r: number; saved: boolean; dead: boolean; hp: number; hitT: number; fireT: number;
  aim: number; walk: number;
}
// A field weapon. ammo -1: a full magazine. t: seconds left for a dropped one. cool: refill cooldown.
export interface RingRack {
  id: number; x: number; y: number; gun: RingGunId; ammo: number; t: number; cool: number; locked: boolean;
  dropped: boolean;
}
// attach: the stuck enemy's id, or a player's pid + 1 for hostile grenades. tx, ty: a hostile throw's landing point.
export interface RingGrenade {
  id: number; x: number; y: number; vx: number; vy: number; t: number; age: number; sticky: boolean;
  hostile: boolean; owner: number; attach: number; r: number; tx: number; ty: number; dead: boolean;
}
export interface RingDrop { id: number; x: number; y: number; kind: RingSquad; t: number; max: number; done: boolean }
export interface RingCorpse { x: number; y: number; type: string; aim: number; t: number }
export interface RingMed { id: number; x: number; y: number; t: number }
export interface RingShot {
  id: number; x: number; y: number; px: number; py: number; vx: number; vy: number; t: number; r: number;
  damage: number; kind: RingShotKind; gun: RingGunId | 'none'; owner: number; hits: number[]; dead: boolean;
}
// A cached route: the walker's id (enemy id, or -100 - marine id), its target and the waypoints as x, y pairs.
export interface RingPath { id: number; tx: number; ty: number; until: number; pts: number[] }
export interface RingStats {
  kills: number; shieldBreaks: number; flanks: number; supercombines: number; marines: number; grenades: number;
  relays: number; marineDeaths: number;
}

export interface RingRoom {
  stage: RingStage;
  time: number;                // combat seconds: drives the cloak rhythm, the radar and the secret's clock
  ready: number;               // a stage pause: enemies wait, nobody can be hurt
  extraction: number;          // seconds held on the pad
  contested: boolean;          // enemies on the pad (extraction pauses)
  supplyT: number;
  bossDead: boolean; bossPhase: number; spawnStopped: boolean;
  announced: boolean;          // a start's stage banner waits for the rule card to close (legacy lost it to the card)
  // Tuning the view needs (it reads only the World): the radar, enemy bars, the pad, full health and shield.
  radar: boolean; bars: boolean; padRadius: number; padSeconds: number; hpMax: number; shieldMax: number;
  relays: RingRelay[]; marines: RingMarine[]; racks: RingRack[]; grenades: RingGrenade[]; drops: RingDrop[];
  corpses: RingCorpse[]; meds: RingMed[]; shots: RingShot[]; bolts: RingShot[]; paths: RingPath[];
  stats: RingStats;
}

export interface RingPlayer {
  guns: RingGun[]; slot: number; hp: number; shield: number; grenades: [number, number]; kind: 0 | 1;
  hitT: number; grenadeCD: number; meleeCD: number; swapCD: number;
  swing: number; swingAim: number; swingSword: boolean; flash: number; fireHeld: boolean;
  spot: Vec | null;            // the rack last auto-refilled from, until the player walks away
}

export interface RingFoe {
  shield: number; shieldMax: number; regenT: number; stun: number; age: number; fear: number; reveal: number;
  nails: number; nailT: number; action: RingAction; timer: number; recover: number; aimLock: number;
  dashX: number; dashY: number; phase: number; phaseT: number; enraged: boolean; partner: number; dodgeCD: number;
  leader: number; burst: number; burstT: number; grenadeT: number; evade: number;
  sword: boolean;              // in sword mode (drawn with the sword)
}

export const RING_CAPS = {shots: 300, bolts: 175, grenades: 24, drops: 8, corpses: 30, meds: 12, racks: 24,
  paths: 64} as const;
export const RING_RAW = 'rf-raw';  // the damage kind of a hit Ringfall's damage model already worked out

export function ringRoom(s: Sim): RingRoom { return roomState<RingRoom>(s); }
export function ringFoe(e: Enemy): RingFoe { return enemyRoom<RingFoe>(e); }
export function isRingFoe(e: Enemy): boolean { return e.room !== null && Object.hasOwn(RING_SPECS, e.type); }
export function ringPlayerState(p: Player): RingPlayer | null { return playerRoom<RingPlayer | null>(p); }
export function ringActiveGun(rp: RingPlayer): RingGun { return (rp.guns[rp.slot] ?? rp.guns[0]) as RingGun; }
