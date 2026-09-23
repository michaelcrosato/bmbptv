import { $ } from '../../core/dom.js';
import { G_HEROES, G_NAMES } from './data.js';
import { gSkipToBoss, gSpawn } from './enemies.js';
import { gSetHero } from './player.js';
import { gBurst } from './render.js';
import { gDrop, gState } from './room.js';
import { devReadouts } from '../../dev/diagnostics.js';
import { devBuiltIn } from '../../dev/panel.js';
import { dev, devChoice, devField, devGroup, dv } from '../../dev/state.js';
import { devSessionAllowed, devStart, devStatus } from '../../dev/tools.js';
import { gHUD } from '../../render/room-hud.js';
import { damageEnemy } from '../../sim/enemies.js';
import { setMode, world } from '../../sim/state.js';
import { TUNING } from '../../sim/tuning.js';
import { menuThemeGuide } from '../../ui/menu.js';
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
// Dev panel: the Gauntlet tab's groups.
export function gDevSchema() {
  let g = devGroup(
    'gauntlet',
    'gntStart',
    'Dungeon tests',
    'Start at the entrance, or go directly to the Hollow King. A hero replaces the blaster only inside this room.',
  );
  devChoice(
    g,
    'gnt.hero',
    'Dungeon hero',
    TUNING['gnt.hero'],
    Object.fromEntries(Object.entries(G_HEROES).map(([k, v]) => [k, v.name])),
    'Next room / apply hero',
  );
  devChoice(
    g,
    'gnt.startStage',
    'Dungeon start point',
    TUNING['gnt.startStage'],
    { dungeon: 'Full dungeon', boss: 'Hollow King fight' },
    'Restart room',
  );
  devField(
    g,
    'gnt.startPotions',
    'Starting potions',
    TUNING['gnt.startPotions'],
    0,
    8,
    1,
    'potions',
    'Next room / loadout',
  );
  devField(g, 'gnt.holdKing', 'Do not let the Hollow King die', TUNING['gnt.holdKing'], 0, 1);
  g = devGroup(
    'gauntlet',
    'gntSources',
    'Monster generators',
    'These control generator output, not a timed wave. Individual health and speed are in Enemies.',
  );
  devField(g, 'gnt.generators', 'Generators can spawn monsters', TUNING['gnt.generators'], 0, 1);
  devField(
    g,
    'gnt.genInterval',
    'Time between spawn groups',
    TUNING['gnt.genInterval'],
    0.2,
    30,
    0.1,
    's',
    'Next group',
  );
  devField(g, 'gnt.genBurst', 'Monsters per spawn group', TUNING['gnt.genBurst'], 1, 10, 1, 'monsters', 'Next group');
  devField(g, 'gnt.cap', 'Maximum dungeon enemies', TUNING['gnt.cap'], 8, 120, 1, 'enemies', 'Next spawn');
  devChoice(
    g,
    'gnt.mix',
    'Generator monster mix',
    TUNING['gnt.mix'],
    {
      original: 'Use each generator type',
      ...Object.fromEntries(Object.entries(G_NAMES).filter(([k]) => !['gGenerator', 'gWarden', 'gDeath'].includes(k))),
    },
    'Next spawn',
  );
  devField(g, 'gnt.supply', 'Time between weapon supplies', TUNING['gnt.supply'], 1, 120, 0.5, 's', 'Next supply');
  g = devGroup(
    'gauntlet',
    'gntHealth',
    'Vitality, food and potions',
    'A hit removes vitality in this room. Zero vitality costs one normal life. Invulnerability still blocks damage. Food does not disappear at full vitality.',
    true,
  );
  devField(
    g,
    'gnt.vitalityScale',
    'Hero vitality multiplier',
    TUNING['gnt.vitalityScale'],
    0.25,
    5,
    0.1,
    '×',
    'Next room / apply hero',
  );
  devField(g, 'gnt.damageTaken', 'Damage taken multiplier', TUNING['gnt.damageTaken'], 0, 5, 0.1, '×', 'Next hit');
  devField(g, 'gnt.hitGrace', 'Protection after a vitality hit', TUNING['gnt.hitGrace'], 0.1, 4, 0.05, 's', 'Next hit');
  devField(
    g,
    'gnt.drain',
    'Vitality drain per second',
    TUNING['gnt.drain'],
    0,
    5,
    0.05,
    'HP/s',
    'Live',
    'Drain alone cannot kill. It stops during protection and after combat.',
  );
  devField(g, 'gnt.foodHeal', 'Vitality per food pickup', TUNING['gnt.foodHeal'], 1, 500, 1, 'HP', 'Next pickup');
  devField(g, 'gnt.breakableFood', 'Player shots can destroy food', TUNING['gnt.breakableFood'], 0, 1);
  devField(g, 'gnt.foodDrop', 'Food drop chance', TUNING['gnt.foodDrop'], 0, 1, 0.005, '0–1', 'Next kill');
  devField(g, 'gnt.potionDrop', 'Potion drop chance', TUNING['gnt.potionDrop'], 0, 1, 0.005, '0–1', 'Next kill');
  devField(g, 'gnt.potionCap', 'Potion capacity', TUNING['gnt.potionCap'], 1, 8, 1, 'potions', 'Next pickup');
  devField(
    g,
    'gnt.potionDamage',
    'Potion damage',
    TUNING['gnt.potionDamage'],
    1,
    250,
    1,
    'HP',
    'Next use',
    'Death is removed by a potion regardless of this value.',
  );
  devField(g, 'gnt.potionRadius', 'Potion range', TUNING['gnt.potionRadius'], 50, 1000, 10, 'units', 'Next use');
  devField(
    g,
    'gnt.chestValue',
    'Cash per treasure chest',
    TUNING['gnt.chestValue'],
    0,
    50000,
    100,
    'cash',
    'Next chest',
  );
  g = devGroup(
    'gauntlet',
    'gntThreats',
    'Traps, Death and the King',
    'Existing attacks remain when a control is disabled. Use Clear hostile attacks to remove them.',
    true,
  );
  devField(g, 'gnt.traps', 'Enable spike traps', TUNING['gnt.traps'], 0, 1);
  devField(g, 'gnt.trapCycle', 'Spike trap cycle', TUNING['gnt.trapCycle'], 2, 20, 0.1, 's');
  devField(g, 'gnt.teleports', 'Enable floor teleport pads', TUNING['gnt.teleports'], 0, 1);
  devField(g, 'gnt.reaper', 'Death can enter the dungeon', TUNING['gnt.reaper'], 0, 1);
  devField(g, 'gnt.reaperGap', 'Time between Death checks', TUNING['gnt.reaperGap'], 5, 120, 1, 's', 'Next arrival');
  devField(g, 'gnt.lobWarning', 'Lobbed attack warning time', TUNING['gnt.lobWarning'], 0.4, 4, 0.1, 's', 'New attack');
  devField(g, 'gnt.lobRadius', 'Lobbed attack radius', TUNING['gnt.lobRadius'], 10, 90, 1, 'units', 'New attack');
  devField(
    g,
    'gnt.teleportGap',
    'Sorcerer teleport interval',
    TUNING['gnt.teleportGap'],
    1,
    30,
    0.5,
    's',
    'Next teleport',
  );
  devField(g, 'gnt.kingAttack', 'King attack interval', TUNING['gnt.kingAttack'], 0.5, 12, 0.1, 's', 'Next attack');
  devField(g, 'gnt.kingAdds', 'King can summon monsters', TUNING['gnt.kingAdds'], 0, 1);
  devField(g, 'gnt.kingCharge', 'King can charge in phase 3', TUNING['gnt.kingCharge'], 0, 1);
  for (const [id, h] of Object.entries(G_HEROES)) {
    g = devGroup(
      'gauntlet',
      'gntHero-' + id,
      h.name + ' / ' + h.weapon,
      'These are permanent dungeon weapons. Special gun pickups keep their original rules.',
      true,
    );
    devField(g, 'gnt.' + id + '.interval', 'Time between shots', h.rate, 0.04, 2, 0.01, 's', 'Next shot');
    devField(g, 'gnt.' + id + '.damage', 'Damage per shot', h.damage, 0.1, 30, 0.1, 'HP', 'Next shot');
    devField(g, 'gnt.' + id + '.shotSpeed', 'Shot speed', h.shotSpeed, 100, 1500, 10, 'units/s', 'Next shot');
  }
  g = devGroup(
    'gauntlet',
    'gntVisuals',
    'Dungeon effects',
    'Particle limits do not change combat. Screen Shake + Flash also lowers dungeon burst counts.',
    true,
  );
  devField(
    g,
    'gnt.particles',
    'Dungeon particle count multiplier',
    TUNING['gnt.particles'],
    0,
    3,
    0.1,
    '×',
    'Next burst',
  );
  devField(
    g,
    'gnt.particleCap',
    'Dungeon particle limit',
    TUNING['gnt.particleCap'],
    50,
    1500,
    25,
    'particles',
    'Next burst',
  );
}
