// kitHooks: every room-contract hook a kit room needs, built from its KitDef. A room spreads the result into its
// RoomSim and may override any hook with its own (which can still call the kit's function).
import type {AnyKitDef, KitDef, KitEnemy, KitHooks, KitPlayer, KitState} from '../kit-types.ts';
import {kitDamage, kitDeath} from './kit-boss.ts';
import {kitEnemyUpdate} from './kit-enemies.ts';
import {
  kitAction, kitContinue, kitEnter, kitHud, kitInitEnemy, kitInitRoom, kitMotion, kitMovePlayer, kitPlayerDeath,
  kitRespawn, kitSecretMet, kitSecretProgress, kitSpawnPickup, kitStep,
} from './kit-flow.ts';
import {nearestSafe, visible} from './kit-geom.ts';
import {kitBlast, kitBulletStep, kitConeTargets, kitRayTargets, kitRayWall, kitShotStep} from './kit-shots.ts';
import {kitPlayer, kitState} from './kit-state.ts';

export function kitHooks<R extends KitState, P extends KitPlayer, E extends KitEnemy>(
  room: KitDef<R, P, E>): KitHooks<R, P, E> {
  const def = room as unknown as AnyKitDef;
  return {
    initRoom: (s, returning) => kitInitRoom(s, def, returning) as R,
    initPlayer: (s, p) => room.newPlayer(s, p, {cd: 0}),
    initEnemy: (s, e) => kitInitEnemy(s, def, e) as E,
    enter: (s, _side, returning) => kitEnter(s, def, returning),
    step: s => kitStep(s, def),
    clockRunning: s => (kitState(s)?.ready ?? 0) <= 0,
    giftSpot: (s, x, y) => def.giftSpot?.(s, x, y) ?? nearestSafe(s, def, x, y, 14),

    playerTick: (s, p, input) => { kitPlayer(s, def, p); def.tick?.(s, p, input); },
    playerSpeed: (s, p) => def.speed?.(s, p) ?? 1,
    playerMotion: (s, p, input, speed) => kitMotion(s, def, p, input, speed),
    movePlayer: (s, p, dx, dy) => kitMovePlayer(s, def, p, dx, dy),
    afterMove: (s, p) => def.afterMove?.(s, p),
    action: (s, p) => kitAction(s, def, p),
    playerDeath: (s, p) => kitPlayerDeath(s, def, p),
    respawn: (s, p) => kitRespawn(s, def, p),
    safeSpot: (s, p) => def.rescue(s, p),
    continueRun: (s, p) => kitContinue(s, def, p),

    enemyUpdate: (s, e) => kitEnemyUpdate(s, def, e),
    damageEnemy: (s, e, dmg, kind) => kitDamage(s, def, e, dmg, kind),
    enemyDeath: (s, e, noDrop, kind, owner) => kitDeath(s, def, e, noDrop, kind, owner),
    canTarget: (s, p, e) => visible(s, def, p, e),
    keepOnContinue: (_s, e) => e.type === def.boss,

    bulletStep: (s, b) => kitBulletStep(s, def, b),
    shotStep: (s, shot) => kitShotStep(s, def, shot),
    rayWall: (s, x, y, angle, reach) => kitRayWall(s, def, x, y, angle, reach),
    rayTargets: (s, owner, x, y, angle, reach, dmg) => kitRayTargets(s, def, owner, x, y, angle, reach, dmg),
    coneTargets: (s, owner, x, y, angle, half, reach) => kitConeTargets(s, def, owner, x, y, angle, half, reach),
    splash: (s, x, y, r, dmg, owner) => kitBlast(s, def, x, y, r, dmg, owner),
    spawnPickup: (s, type, x, y, ttl) => kitSpawnPickup(s, def, type, x, y, ttl),
    canCollect: (s, p, item) => visible(s, def, p, item),

    hud: (s, p) => kitHud(s, def, p),
    secretMet: s => kitSecretMet(s, def),
    secretProgress: s => kitSecretProgress(s, def),
  };
}
