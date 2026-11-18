// The Gauntlet's three state shapes (room, per player, per enemy), their starting values and typed access.
// Plain data only, so the World hashes, saves and replays exactly. The view reads these shapes too.
import {lineRef, type LineRef} from '../../core/core-api.ts';
import {announce, type Enemy, type Player, type Sim, type World} from '../../sim/sim-api.ts';
import {GNT_HERO_IDS, GNT_HEROES, GNT_SPECS} from './gauntlet.data.ts';

export type GntHeroId = typeof GNT_HERO_IDS[number];
export interface GntRect { readonly x: number; readonly y: number; readonly w: number; readonly h: number }
export interface GntBody { x: number; y: number; r: number }
export type GntStage = 'seals' | 'king' | 'clear';

// The class choice screen: seconds left, and each player's pick by pid ('' before choosing).
export interface GntChoice { active: boolean; left: number; total: number; chosen: string[] }
// A spike plate this step: warning glow, spikes up, and which activation it is (a player is hit once per activation).
export interface GntTrap { warn: boolean; active: boolean; round: number }

export interface GntRoom {
  time: number;                 // room clock (drives traps)
  stage: GntStage;
  destroyed: number;            // seals broken, 0..4
  keys: number;                 // keys the team carries
  gate: boolean; flanks: boolean; crown: boolean; // gates open
  chests: number; foodLost: number; potionsUsed: number;
  reaperT: number;              // Death's next arrival (counts only while no Death walks)
  supplyT: number;              // next weapon supply
  bossDead: boolean;
  crownT: number;               // after the King falls: seconds until the room-clear sequence
  gateTipT: number; deathTipT: number;
  traps: GntTrap[];
  choice: GntChoice | null;
}

export interface GntPlayer {
  hero: GntHeroId; hp: number; hpMax: number; chosen: boolean;
  potions: number; potionCD: number;
  teleCD: number; pad: number;  // the pad the player arrived on (-1: none); it works again once they step off
  tipT: number;                 // "FIND A POTION" cooldown
  trapHit: number[];            // per trap, the activation that last hit this player
  lastWeapon: string;           // to announce the hero weapon when a special gun runs out
}

export interface GntEnemy {
  age: number; phase: number; pause: number;
  action: '' | 'charge'; windup: number; vx: number; vy: number; chargeT: number;
  summon: number;               // King: next reinforcements; sorcerer: next teleport
  kind: string;                 // generator: what it summons
  key: boolean; source: number; // generator: drops a key; seal index (-1: none)
}

export function isGntType(type: string): boolean { return Object.hasOwn(GNT_SPECS, type); }
export function isGntHero(id: string): id is GntHeroId { return (GNT_HERO_IDS as readonly string[]).includes(id); }
export function gntHero(id: string) { return GNT_HEROES[isGntHero(id) ? id : 'warrior']; }

export function newGntRoom(returning: boolean): GntRoom {
  return {time: 0, stage: returning ? 'clear' : 'seals', destroyed: returning ? 4 : 0, keys: 0, gate: returning,
    flanks: returning, crown: returning, chests: 0, foodLost: 0, potionsUsed: 0, reaperT: 28, supplyT: 11,
    bossDead: returning, crownT: 0, gateTipT: 0, deathTipT: 0,
    traps: [0, 1, 2].map(() => ({warn: false, active: false, round: -1})), choice: null};
}

export function newGntPlayer(hero: GntHeroId, hpMax: number, potions: number): GntPlayer {
  return {hero, hp: hpMax, hpMax, chosen: false, potions, potionCD: 0, teleCD: 0, pad: -1, tipT: 0,
    trapHit: [-1, -1, -1], lastWeapon: 'blaster'};
}

export function newGntEnemy(type: string): GntEnemy {
  const king = type === 'gWarden';
  return {age: 0, phase: 1, pause: 0, action: '', windup: 0, vx: 0, vy: 0, chargeT: 0, summon: king ? 7 : 5,
    kind: 'gGrunt', key: false, source: -1};
}

// Typed access. The room hooks run only while the Gauntlet is active, so these shapes exist; a player who joined
// mid-room gets a fresh part.
export function gRoom(s: Sim): GntRoom { return s.w.room as GntRoom; }
export function gRoomOf(w: World): GntRoom | null { return w.room as GntRoom | null; }
export function gEnemy(e: Enemy): GntEnemy { return (e.room ??= newGntEnemy(e.type)) as GntEnemy; }
export function gPlayerOf(p: Player): GntPlayer | null { return p.room as GntPlayer | null; }
export function gPlayer(p: Player): GntPlayer {
  return (p.room ??= newGntPlayer('warrior', GNT_HEROES.warrior.hp, 1)) as GntPlayer;
}

// A show banner (room.gauntlet.<key>.title, .text, .sub) with its voice line.
export function gntBanner(s: Sim, key: string, voice: string, seconds: number): void {
  const at = (part: string): LineRef => lineRef(`room.gauntlet.${key}.${part}`);
  announce(s, at('title'), at('text'), voice, seconds, at('sub'));
}
