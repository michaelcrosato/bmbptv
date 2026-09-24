// The keep's play contract: heroes, items, the room's rules each step, the class choice, the HUD and Dev Mode.
// Signatures only; the bodies live beside this file. gauntlet-room.ts plugs these into the room hooks.
import type {Vec} from '../../../core/core-api.ts';
import type {
  Bullet, Enemy, Pickup, Player, RoomChoice, RoomDevAction, RoomHud, Shot, Side, Sim,
} from '../../../sim/sim-api.ts';
import type {GntPlayer} from '../gauntlet-state.ts';
import * as dev from './gauntlet-dev.ts';
import * as heroes from './gauntlet-heroes.ts';
import * as hud from './gauntlet-hud.ts';
import * as items from './gauntlet-items.ts';
import * as places from './gauntlet-places.ts';
import * as rules from './gauntlet-rules.ts';
import * as start from './gauntlet-start.ts';

// Heroes.
export const gntNewPlayer: (s: Sim, p: Player) => GntPlayer = heroes.gntNewPlayer;
export const gntSetHero: (s: Sim, p: Player, id: string, refill: boolean) => void = heroes.gntSetHero;
export const gntSpeed: (s: Sim, p: Player) => number = heroes.gntSpeed;
export const gntWeaponLabel: (s: Sim, p: Player) => string | null = heroes.gntWeaponLabel;
export const gntPlayerTick: (s: Sim, p: Player) => void = heroes.gntPlayerTick;
export const gntPlayerDown: (s: Sim, p: Player) => void = heroes.gntPlayerDown;
export const gntFire: (s: Sim, p: Player, angle: number) => boolean = heroes.gntFire;
export const gntBulletStep: (s: Sim, b: Bullet) => boolean = heroes.gntBulletStep;
export const gntBulletContact: (s: Sim, b: Bullet) => boolean = heroes.gntBulletContact;
export const gntShotContact: (s: Sim, shot: Shot) => boolean = heroes.gntShotContact;
export const gntAbsorb: (s: Sim, p: Player, amount: number) => boolean = heroes.gntAbsorb;

// Items and sight.
export const gntCollect: (s: Sim, p: Player, item: Pickup) => boolean = items.gntCollect;
export const gntCanCollect: (s: Sim, p: Player, item: Pickup) => boolean = items.gntCanCollect;
export const gntCanTarget: (s: Sim, p: Player, e: Enemy) => boolean = items.gntCanTarget;
export const gntPotion: (s: Sim, p: Player) => void = items.gntPotion;
export const gntSplash: (s: Sim, x: number, y: number, r: number, dmg: number, owner: number) => boolean =
  items.gntSplash;
export const gntRayFood: (s: Sim, x: number, y: number, angle: number, reach: number) => void = items.gntRayFood;
export const gntConeFood: (s: Sim, x: number, y: number, angle: number, half: number, reach: number) => void =
  items.gntConeFood;

// Places.
export const gntMovePlayer: (s: Sim, p: Player, dx: number, dy: number) => boolean = places.gntMovePlayer;
export const gntMoveEnemy: (s: Sim, e: Enemy, dx: number, dy: number) => boolean = places.gntMoveEnemy;
export const gntRespawn: (s: Sim, p: Player) => void = places.gntRespawn;
export const gntContinue: (s: Sim, p: Player) => void = places.gntContinue;
export const gntEntryPoint: (side: Side) => Vec = places.gntEntryPoint;
export const gntFreeSpot: (s: Sim, x: number, y: number, r: number) => Vec = places.gntFreeSpot;
export const gntRayWall: (s: Sim, x: number, y: number, angle: number, reach: number) => number = places.gntRayWall;

// The room: entering, each step, the class choice.
export const gntEnter: (s: Sim, returning: boolean) => void = start.gntEnter;
export const gntStep: (s: Sim) => void = rules.gntStep;
export const gntHoldStep: (s: Sim) => boolean = start.gntHoldStep;
export const gntChoose: (s: Sim, p: Player, id: string) => void = start.gntChoose;
export const gntChoiceView: (s: Sim, p: Player) => RoomChoice | null = start.gntChoiceView;

// Show and Dev Mode.
export const gntHud: (s: Sim, p: Player) => RoomHud = hud.gntHud;
export const gntSecretMet: (s: Sim) => boolean = hud.gntSecretMet;
export const gntSecretProgress: (s: Sim) => string = hud.gntSecretProgress;
export const GNT_DEV_ACTIONS: readonly RoomDevAction[] = dev.GNT_DEV_ACTIONS;
