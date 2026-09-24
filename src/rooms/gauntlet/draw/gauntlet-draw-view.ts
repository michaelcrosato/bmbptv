// The Gauntlet's drawing side: the keep's floor and rail, door arches, props under the actors, dungeon items,
// monsters and heroes, every shot, particle bursts and the vitality bar under each hero.
import type {RoomView} from '../../../render/render-api.ts';
import {GNT_EXIT_POINTS} from '../gauntlet.data.ts';
import {gntDrawFloor} from './gauntlet-floor-view.ts';
import {gntDrawHero, gntDrawPickup, gntDrawVitality} from './gauntlet-hero-view.ts';
import {gntDrawArches, gntDrawKeep} from './gauntlet-keep-view.ts';
import {gntDrawEnemy} from './gauntlet-monster-view.ts';
import {gntDrawShots, gntDrawSparks, gntFx} from './gauntlet-shots-view.ts';

export const GAUNTLET_VIEW: RoomView = {
  id: 'gauntlet',
  rail: {fill: '#272b29', line: '#8c8970', gridAlpha: 0.18, cell: 32},
  exitPoints: GNT_EXIT_POINTS,
  unmarked: ['gGenerator', 'gWarden'],
  floor: gntDrawFloor,
  doors: (g, w) => { gntDrawArches(g, w); return true; },
  below: gntDrawKeep,
  pickup: (g, item, _w, d) => gntDrawPickup(g, item, d),
  enemy: gntDrawEnemy,
  player: (g, p, _w, d) => gntDrawHero(g, p, d),
  shots: gntDrawShots,
  above: gntDrawSparks,
  overlay: gntDrawVitality,
  fx: gntFx,
};
