import { gPotion, gSafe, gSetHero, gState } from './gauntlet-1.js';
import { coop } from '../../game/010-core.js';
import { world } from '../../game/018-state.js';
// GAUNTLET / THE HOLLOW KEEP: what the shared game asks of this room (hooks: src/rooms/AGENTS.md).
export const gauntletRoom = {
  id: 'gauntlet',
  // Heroes not picked when the choice timer runs out get their current (or the default) hero.
  arcadeTick(dt) {
    for (const q of coop.running ? coop.players : [world.p])
      if (!q.gChosen) {
        q.gChoiceLeft = Math.max(0, (q.gChoiceLeft ?? 10) - dt);
        if (q.gChoiceLeft <= 1e-7) gSetHero(q, q.gHero || 'warrior', false);
      }
  },
  action: () => gPotion(),
  actionButton: () => ({ label: 'POTION', aria: 'Use a magic potion' }),
  actionCount: () => world.p.gPotions,
  objective() {
    const g = gState();
    return !g ? '' : g.stage === 'boss' ? 'THE HOLLOW KING' : 'SEALS ' + g.destroyed + '/4 / KEYS ' + g.keys;
  },
  healthBar: (q) => ({ hp: q.gHP, max: q.gHPMax }),
  markers(targets) {
    for (const e of world.enemies)
      if (!e.dead && e.type === 'gGenerator') targets.push({ x: e.x, y: e.y, label: 'SEAL', priority: 2 });
  },
  giftRow: 360,
  giftSpot: (gift) => Object.assign(gift, gSafe(gift.x, gift.y, 22)),
};
