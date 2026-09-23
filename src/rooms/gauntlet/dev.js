import { $ } from '../../core/dom.js';
import { gSkipToBoss, gSpawn } from './enemies.js';
import { gSetHero } from './player.js';
import { gBurst } from './render.js';
import { gDrop, gState } from './room.js';
import { setMode, world } from '../../game/018-state.js';
import { damageEnemy } from '../../game/090-pickups-damage.js';
import { dev, dv } from '../../game/415-dev-tools-b.js';
import { devSessionAllowed, devStart, devStatus } from '../../game/420-dev-tools-2.js';
import { devBuiltIn } from '../../game/425-dev-tools-b.js';
import { devReadouts } from '../../game/430-dev-tools-3.js';
import { gHUD } from '../../game/470-arcade-presentation.js';
import { menuThemeGuide } from '../../game/520-menu.js';
export function gGuide(open = true) {
  menuThemeGuide('gauntlet', open !== false);
}
export function gPractice(hero = 'warrior') {
  if (!devSessionAllowed()) return;
  devBuiltIn('gauntlet');
  dev.values['gnt.hero'] = hero;
  dev.values['gnt.startStage'] = 'dungeon';
  devStart('gauntlet');
  world.p.gChosen = true;
  gSetHero(world.p, hero, true);
  $('gntGuide').classList.add('hidden');
}
/** @param {string} action */
export function gDev(action) {
  if (!dev.active || !devSessionAllowed()) {
    devStatus('Start a local test first.');
    return;
  }
  if (!gState()) {
    devStatus('Open the Gauntlet room first.');
    return;
  }
  const back = world.state.mode;
  setMode('play');
  try {
    const g = gState();
    if (action === 'keys') g.keys = 2;
    if (action === 'potions') world.p.gPotions = dv('gnt.potionCap');
    if (action === 'food') gDrop('gFood', world.p.x + 40, world.p.y);
    if (action === 'vitality') world.p.gHP = world.p.gHPMax;
    if (action === 'hero') gSetHero(world.p, dev.values['gnt.hero'], true);
    if (action === 'seals') {
      for (const e of [...world.enemies])
        if (e.type === 'gGenerator' && !e.dead) {
          e.spawn = 0;
          damageEnemy(e, 1e6, true, 'magic');
        }
    }
    if (action === 'king') gSkipToBoss();
    if (action === 'killKing') {
      const e = world.enemies.find((e) => e.type === 'gWarden');
      if (e) {
        e.spawn = 0;
        e.gPause = 0;
        const old = dev.values['gnt.holdKing'];
        dev.values['gnt.holdKing'] = false;
        damageEnemy(e, 1e6, true, 'gauntletFinish');
        dev.values['gnt.holdKing'] = old;
      }
    }
    if (action === 'death') gSpawn('gDeath', world.p.x < 480 ? 840 : 120, world.p.y < 280 ? 440 : 120);
    if (action === 'burst') gBurst(world.p.x + 45, world.p.y, '#e4c98f', 3);
  } finally {
    setMode(back);
    devStatus('Gauntlet test action applied.');
    devReadouts();
    gHUD();
  }
}
