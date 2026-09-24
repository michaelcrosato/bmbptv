// Dev Mode test actions for the keep (each a recorded command). Three replace the shared actions of the same id:
// removing enemies keeps the generators and the King, ending arrivals breaks the seals, and completing the room
// runs the King's clear sequence.
import {damageEnemy, livingPlayers, tune, type Player, type RoomDevAction, type Sim} from '../../../sim/sim-api.ts';
import {GNT_COLORS, GNT_HERO_IDS, GNT_HEROES} from '../gauntlet.data.ts';
import {gEnemy, gPlayer, gRoom} from '../gauntlet-state.ts';
import {GNT} from '../gauntlet-tuning.ts';
import {gntKeepOnContinue, gntSkipToBoss, gntSummonDeath} from '../foes/gauntlet-foes-api.ts';
import {gntBurst, gntClearWave, gntDrop} from '../keep/gauntlet-keep-api.ts';
import {gntSetHero} from './gauntlet-heroes.ts';
import {gntChoose} from './gauntlet-start.ts';

function forEachPlayer(s: Sim, act: (p: Player) => void): void { for (const p of livingPlayers(s)) act(p); }

function breakSeals(s: Sim): void {
  for (const e of s.w.enemies) {
    if (e.type !== 'gGenerator' || e.dead) continue;
    e.spawn = 0;
    damageEnemy(s, e, 1e6, {kind: 'magic', noDrop: true});
  }
}

function defeatKing(s: Sim): void {
  const king = s.w.enemies.find(e => e.type === 'gWarden' && !e.dead);
  if (!king) return;
  king.spawn = 0;
  gEnemy(king).pause = 0;
  damageEnemy(s, king, 1e6, {kind: 'gauntletFinish', noDrop: true});
}

function completeRoom(s: Sim): void {
  const room = gRoom(s);
  Object.assign(room, {stage: 'clear', gate: true, flanks: true, crown: true, bossDead: true, crownT: 0});
  s.w.enemies.length = 0;
  s.w.shots.length = 0;
  s.w.hazards.length = 0;
  gntClearWave(s);
}

export const GNT_DEV_ACTIONS: readonly RoomDevAction[] = [
  {id: 'gauntlet.hero', label: 'Apply hero', run: s => forEachPlayer(s, p => gntSetHero(s, p, tune(s, GNT.keys.hero),
    true))},
  {id: 'gauntlet.vitality', label: 'Restore vitality', run: s => forEachPlayer(s, p => {
    const gp = gPlayer(p);
    gp.hp = gp.hpMax;
  })},
  {id: 'gauntlet.keys', label: 'Give 2 keys', run: s => { gRoom(s).keys = 2; }},
  {id: 'gauntlet.potions', label: 'Fill potions', run: s => forEachPlayer(s, p => {
    gPlayer(p).potions = tune(s, GNT.keys.potionCap);
  })},
  {id: 'gauntlet.food', label: 'Place food', run: s => forEachPlayer(s, p => { gntDrop(s, 'gFood', p.x + 40, p.y); })},
  {id: 'gauntlet.seals', label: 'Destroy generators', run: breakSeals},
  {id: 'gauntlet.king', label: 'Jump to King', run: gntSkipToBoss},
  {id: 'gauntlet.killKing', label: 'Defeat King', run: defeatKing},
  {id: 'gauntlet.death', label: 'Spawn Death', run: s => { gntSummonDeath(s, livingPlayers(s)[0], false); }},
  {id: 'gauntlet.burst', label: 'Dungeon burst', run: s => forEachPlayer(s, p => {
    gntBurst(s, p.x + 45, p.y, GNT_COLORS.debris, 3);
  })},
  {id: 'clearEnemies', label: 'Remove enemies (keeps generators and the King)', run: s => {
    for (const e of s.w.enemies) if (!gntKeepOnContinue(e)) e.dead = true;
  }},
  {id: 'endArrivals', label: 'Destroy generators', run: breakSeals},
  {id: 'finishRoom', label: 'Complete room', run: completeRoom},
  ...GNT_HERO_IDS.map(id => ({id: `choice:${id}`, label: `Pick ${GNT_HEROES[id].name} (class choice)`,
    run: (s: Sim) => pickClass(s, id)})),
];

// A class pick from the choice screen: the shared step hands {c: 'choice'} commands to the room's `choice:<id>`
// actions without the player, so it goes to the first player still choosing (themed rooms are solo). Once the
// shared step calls the room's choose hook with the player, these stay as Dev Mode buttons.
function pickClass(s: Sim, id: string): void {
  const c = gRoom(s)?.choice;
  const p = c?.active ? s.w.players.find(q => q.connected && q.lives > 0 && !c.chosen[q.pid]) : undefined;
  if (p) gntChoose(s, p, id);
}
