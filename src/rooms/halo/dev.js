import { $ } from '../../core/dom.js';
import { H_GUNS } from './data.js';
import { hBoss, hHunters } from './enemies.js';
import { hMagazine, hNewGun } from './player.js';
import { hDrop, hExtract, hFinish, hState, isHalo } from './room.js';
import { TUNING } from '../../game/015-tuning.js';
import { setMode, world } from '../../game/018-state.js';
import { roomRecord } from '../../game/165-rooms-blueprints-b.js';
import { checkSecret } from '../../game/170-rooms-blueprints-2.js';
import { buildGrid } from '../../game/200-player-enemies.js';
import { devChoice, devField, devGroup } from '../../game/410-dev-tools-1.js';
import { dev, dv } from '../../game/415-dev-tools-b.js';
import { devSessionAllowed, devStart, devStatus } from '../../game/420-dev-tools-2.js';
import { devBuiltIn } from '../../game/425-dev-tools-b.js';
import { devReadouts } from '../../game/430-dev-tools-3.js';
import { hHUD } from '../../game/470-arcade-presentation.js';
import { menuThemeGuide } from '../../game/520-menu.js';
/** @typedef {import('./room.js').HaloState} HaloState */
export function hPractice(stage = 'relays', primary = 'assault', secondary = 'plasmaPistol') {
  if (!devSessionAllowed()) return;
  devBuiltIn('default');
  dev.values['test.room'] = 'halo';
  dev.values['test.lives'] = 5;
  dev.values['test.weapon'] = 'blaster';
  dev.values['halo.startStage'] = stage;
  dev.values['halo.primary'] = primary;
  dev.values['halo.secondary'] = secondary;
  devStart('halo');
}
export function hGuide(open = true) {
  menuThemeGuide('halo', open !== false);
}
/** @param {string} action */
export function hDev(action) {
  if (!dev.active || !devSessionAllowed()) {
    devStatus('Start a local test first.');
    return;
  }
  if (!isHalo()) {
    devStatus('Enter RINGFALL first.');
    return;
  }
  const old = world.state.mode;
  setMode('play');
  try {
    const h = /** @type {HaloState} */ (hState());
    if (action === 'refill') {
      world.p.hHP = dv('halo.health');
      world.p.hShield = dv('halo.shield');
      world.p.hHitT = 0;
      world.p.hGrenades = [4, 4];
      for (const g of world.p.hGuns) {
        g.ammo = hMagazine(g);
        g.reload = g.heat = g.lock = g.charge = g.fireT = 0;
      }
    }
    if (action === 'shields')
      for (const e of world.enemies) {
        e.hShield = 0;
        e.hRegenT = 4;
      }
    if (action === 'relays') {
      for (const r of h.relays) {
        r.captured = true;
        r.progress = 1;
      }
      h.racks.forEach((r) => (r.locked = false));
    }
    if (action === 'rally') {
      h.marines.filter((m) => !m.dead).forEach((m) => (m.saved = true));
      h.stats.marines = h.marines.filter((m) => m.saved).length;
      roomRecord().hMarines = h.stats.marines;
      checkSecret();
    }
    if (action === 'hunters' || action === 'zealot' || action === 'extract') {
      world.enemies = [];
      world.enemyBullets = [];
      h.drops = [];
      h.grenades = [];
      if (action === 'hunters') hHunters();
      else if (action === 'zealot') hBoss();
      else hExtract();
    }
    if (action === 'finish') hFinish();
    if (action === 'equip') {
      const id = $('haloDevWeapon').value;
      world.p.hGuns[world.p.hSlot] = hNewGun(id);
      world.p.fireT = 0;
    }
    if (action === 'squad') hDrop(480, 140, 'patrol');
    if (action === 'armor') {
      world.p.hShield = 0;
      world.p.hHP = dv('halo.health');
      world.p.hHitT = 4;
      world.p.invuln = 0;
    }
    if (action === 'phase2' || action === 'phase3') {
      const e = world.enemies.find((e) => !e.dead && e.type === 'hZealot');
      if (e) {
        e.hPhase = action === 'phase2' ? 2 : 3;
        e.hp = (e.maxHp * (4 - e.hPhase)) / 3;
        e.hShield = e.hShieldMax;
        e.hPhaseT = 0;
        e.hAction = 'advance';
        e.hTimer = 0;
        e.hRecover = 0;
        e.hBurst = 0;
        e.shootT = 1;
        h.bossPhase = e.hPhase;
        world.enemyBullets = [];
      }
    }
    buildGrid();
    devStatus('RINGFALL / ' + action.toUpperCase() + ' applied.');
  } finally {
    setMode(old);
    hHUD();
    devReadouts();
  }
}
export function hDevSchema() {
  const guns = Object.fromEntries(Object.entries(H_GUNS).map(([k, v]) => [k, v.name]));
  let g = devGroup(
    'halo',
    'haloMission',
    'RINGFALL / mission test',
    'Select a stage and a two-weapon loadout. These weapons replace the normal room guns.',
  );
  devChoice(
    g,
    'halo.startStage',
    'Starting stage',
    TUNING['halo.startStage'],
    { relays: 'Three relays', hunters: 'Bonded Hunters', zealot: 'Silent Judgment', extract: 'Extraction' },
    'Next room',
  );
  devChoice(g, 'halo.primary', 'Primary weapon', TUNING['halo.primary'], guns, 'Next loadout');
  devChoice(g, 'halo.secondary', 'Secondary weapon', TUNING['halo.secondary'], guns, 'Next loadout');
  devField(g, 'halo.enemyCap', 'Maximum active enemies', TUNING['halo.enemyCap'], 8, 80, 1, 'enemies', 'Next spawn');
  devField(g, 'halo.captureSeconds', 'Relay capture time', TUNING['halo.captureSeconds'], 0.2, 30, 0.1, 's');
  devField(g, 'halo.evacSeconds', 'Extraction hold time', TUNING['halo.evacSeconds'], 1, 90, 1, 's');
  devField(g, 'halo.fireRate', 'Enemy attack frequency', TUNING['halo.fireRate'], 0, 4, 0.1, '×');
  devField(g, 'halo.incomingDamage', 'Incoming damage', TUNING['halo.incomingDamage'], 0, 5, 0.1, '×');
  g = devGroup(
    'halo',
    'haloArmor',
    'Spartan armor and equipment',
    'A hit delays shield recharge. All existing invulnerability effects still block damage.',
    true,
  );
  devField(g, 'halo.health', 'Player health', TUNING['halo.health'], 10, 500, 5, 'HP', 'Next loadout');
  devField(g, 'halo.shield', 'Player energy shield', TUNING['halo.shield'], 10, 300, 5, 'HP');
  devField(g, 'halo.shieldDelay', 'Shield recharge delay', TUNING['halo.shieldDelay'], 0.1, 20, 0.1, 's', 'Next hit');
  devField(g, 'halo.shieldRate', 'Shield recharge per second', TUNING['halo.shieldRate'], 0, 150, 1, 'HP/s');
  devField(g, 'halo.reloadScale', 'Reload time scale', TUNING['halo.reloadScale'], 0.1, 4, 0.1, '×', 'Next reload');
  devField(g, 'halo.frags', 'Starting frag grenades', TUNING['halo.frags'], 0, 4, 1, 'grenades', 'Next loadout');
  devField(
    g,
    'halo.stickies',
    'Starting plasma grenades',
    TUNING['halo.stickies'],
    0,
    4,
    1,
    'grenades',
    'Next loadout',
  );
  devField(g, 'halo.grenadeFuse', 'Player grenade fuse', TUNING['halo.grenadeFuse'], 0.6, 5, 0.1, 's', 'Next throw');
  devField(
    g,
    'halo.grenadeRadius',
    'Player grenade radius',
    TUNING['halo.grenadeRadius'],
    30,
    180,
    2,
    'units',
    'Next throw',
  );
  devField(g, 'halo.fragDamage', 'Frag blast damage', TUNING['halo.fragDamage'], 1, 100, 1, 'HP');
  devField(g, 'halo.stickyDamage', 'Plasma grenade damage', TUNING['halo.stickyDamage'], 1, 150, 1, 'HP');
  devField(g, 'halo.meleeDamage', 'Melee damage', TUNING['halo.meleeDamage'], 1, 100, 1, 'HP');
  devField(g, 'halo.meleeReach', 'Melee reach', TUNING['halo.meleeReach'], 20, 160, 2, 'units');
  devField(g, 'halo.meleeCooldown', 'Melee cooldown', TUNING['halo.meleeCooldown'], 0.2, 4, 0.05, 's');
  devField(g, 'halo.swordReach', 'Sword reach', TUNING['halo.swordReach'], 30, 220, 2, 'units');
  devField(g, 'halo.pickupRange', 'Weapon pickup range', TUNING['halo.pickupRange'], 20, 200, 2, 'units');
  g = devGroup(
    'halo',
    'haloSquads',
    'Squads, shields and weak points',
    'Health, speed, radius and score are also in the per-type enemy editor.',
    true,
  );
  devField(g, 'halo.eliteShield', 'Elite shield health', TUNING['halo.eliteShield'], 0, 100, 1, 'HP', 'New spawn');
  devField(g, 'halo.jackalShield', 'Jackal shield health', TUNING['halo.jackalShield'], 0, 150, 1, 'HP', 'New spawn');
  devField(g, 'halo.eliteRetreat', 'Elites retreat when shields break', TUNING['halo.eliteRetreat'], 0, 1);
  devField(g, 'halo.eliteDodge', 'Elites evade shots and grenades', TUNING['halo.eliteDodge'], 0, 1);
  devField(g, 'halo.dodgeGap', 'Time between evasive moves', TUNING['halo.dodgeGap'], 0.5, 10, 0.1, 's', 'Next dodge');
  devField(
    g,
    'halo.gruntPanic',
    'Panic after leader death',
    TUNING['halo.gruntPanic'],
    0,
    20,
    0.5,
    's',
    'Leader death',
  );
  devField(g, 'halo.enemyRegen', 'Elite shield recharge', TUNING['halo.enemyRegen'], 0, 1);
  devField(
    g,
    'halo.enemyRegenDelay',
    'Enemy shield recharge delay',
    TUNING['halo.enemyRegenDelay'],
    0.5,
    20,
    0.1,
    's',
    'Next hit',
  );
  devField(g, 'halo.enemyShieldRate', 'Enemy shield recharge speed', TUNING['halo.enemyShieldRate'], 0, 80, 1, 'HP/s');
  devField(g, 'halo.plasmaShield', 'Plasma damage against shields', TUNING['halo.plasmaShield'], 0.1, 10, 0.1, '×');
  devField(
    g,
    'halo.kineticShield',
    'Ballistic damage against shields',
    TUNING['halo.kineticShield'],
    0.05,
    3,
    0.05,
    '×',
  );
  devField(g, 'halo.precisionBonus', 'Precision damage without shields', TUNING['halo.precisionBonus'], 1, 5, 0.1, '×');
  devField(g, 'halo.hunterArmor', 'Hunter front damage scale', TUNING['halo.hunterArmor'], 0.01, 1, 0.01, '×');
  devField(g, 'halo.hunterWeakness', 'Hunter back / recovery damage', TUNING['halo.hunterWeakness'], 1, 8, 0.1, '×');
  devField(g, 'halo.hunterWarning', 'Hunter attack warning', TUNING['halo.hunterWarning'], 0.4, 4, 0.1, 's');
  devField(g, 'halo.hunterGap', 'Hunter fuel-rod interval', TUNING['halo.hunterGap'], 1, 15, 0.1, 's');
  devField(g, 'halo.sniperWarning', 'Sniper warning time', TUNING['halo.sniperWarning'], 0.4, 4, 0.05, 's');
  devField(g, 'halo.sniperGap', 'Sniper shot interval', TUNING['halo.sniperGap'], 1, 15, 0.1, 's');
  devField(g, 'halo.sniperSpeed', 'Enemy beam speed', TUNING['halo.sniperSpeed'], 250, 1600, 25, 'units/s');
  devField(g, 'halo.enemyGrenades', 'Elite grenade attacks', TUNING['halo.enemyGrenades'], 0, 1);
  devField(g, 'halo.enemyShotSpeed', 'Enemy shot speed scale', TUNING['halo.enemyShotSpeed'], 0.25, 3, 0.05, '×');
  devField(g, 'halo.swordDash', 'Enemy sword charge speed', TUNING['halo.swordDash'], 150, 750, 10, 'units/s');
  g = devGroup(
    'halo',
    'haloBoss',
    'Silent Judgment and mission rules',
    'Boss phase thresholds prevent one hit from skipping a complete phase.',
    true,
  );
  devField(g, 'halo.bossHP', 'Zealot body health', 210, 30, 2000, 10, 'HP', 'New spawn');
  devField(g, 'halo.bossShield', 'Zealot shield health', TUNING['halo.bossShield'], 0, 300, 2, 'HP', 'New spawn');
  devField(g, 'halo.holdBoss', 'Do not defeat the final boss phase', TUNING['halo.holdBoss'], 0, 1);
  devField(g, 'halo.captureRadius', 'Capture radius', TUNING['halo.captureRadius'], 20, 120, 1, 'units');
  devField(g, 'halo.contestRadius', 'Enemy contest radius', TUNING['halo.contestRadius'], 20, 160, 1, 'units');
  devField(g, 'halo.evacRadius', 'Extraction pad radius', TUNING['halo.evacRadius'], 35, 180, 5, 'units');
  devField(g, 'halo.dropWarning', 'Dropship warning', TUNING['halo.dropWarning'], 1, 8, 0.1, 's', 'Next drop');
  devField(
    g,
    'halo.supplyGap',
    'Medkit and grenade supply interval',
    TUNING['halo.supplyGap'],
    3,
    90,
    1,
    's',
    'Next supply',
  );
  devField(g, 'halo.marineFire', 'Marine supporting fire', TUNING['halo.marineFire'], 0, 1);
  devField(g, 'halo.marineDamage', 'Marine bullet damage', TUNING['halo.marineDamage'], 0, 10, 0.1, 'HP', 'Next shot');
  g = devGroup(
    'halo',
    'haloWeaponRules',
    'Plasma and Needler rules',
    'Hold fire to overcharge the plasma pistol. Release a short press for a normal shot.',
    true,
  );
  devField(g, 'halo.overchargeTime', 'Plasma pistol charge time', TUNING['halo.overchargeTime'], 0.2, 2, 0.05, 's');
  devField(g, 'halo.overheatTime', 'Plasma rifle cooldown', TUNING['halo.overheatTime'], 0.4, 6, 0.1, 's');
  devField(g, 'halo.needleCount', 'Needles for a supercombine', TUNING['halo.needleCount'], 2, 15, 1, 'needles');
  devField(g, 'halo.needleWindow', 'Needle attachment window', TUNING['halo.needleWindow'], 0.5, 8, 0.1, 's');
  devField(g, 'halo.needleBlast', 'Supercombine damage', TUNING['halo.needleBlast'], 5, 150, 1, 'HP');
  devField(g, 'halo.needleTurn', 'Needler tracking rate', TUNING['halo.needleTurn'], 0, 8, 0.1, 'rad/s');
  devField(g, 'halo.shotSpeed', 'Player shot speed scale', TUNING['halo.shotSpeed'], 0.25, 3, 0.1, '×');
  for (const [id, w] of Object.entries(H_GUNS)) {
    g = devGroup('halo', 'haloGun-' + id, 'Armory / ' + w.name, 'Changes apply to the next shot or reload.', true);
    devField(g, 'halo.weapon.' + id + '.damage', 'Shot damage', w.damage, 0.1, 200, 0.1, 'HP', 'Next shot');
    devField(g, 'halo.weapon.' + id + '.rate', 'Fire interval', w.rate, 0.04, 4, 0.01, 's', 'Next shot');
    devField(g, 'halo.weapon.' + id + '.reload', 'Reload time', w.reload, 0.1, 10, 0.05, 's', 'Next reload');
    if (w.speed)
      devField(g, 'halo.weapon.' + id + '.speed', 'Projectile speed', w.speed, 100, 3000, 25, 'units/s', 'Next shot');
  }
  g = devGroup(
    'halo',
    'haloVisual',
    'Combat display and effects',
    'All art is drawn in code. No external images or weapon files are loaded.',
    true,
  );
  devField(g, 'halo.particles', 'Particle amount', TUNING['halo.particles'], 0, 3, 0.1, '×');
  devField(g, 'halo.particleCap', 'Local particle limit', TUNING['halo.particleCap'], 50, 900, 25, 'particles');
  devField(g, 'halo.enemyBars', 'Always show enemy health bars', TUNING['halo.enemyBars'], 0, 1);
  devField(g, 'halo.radar', 'Visible motion-tracker sweep', TUNING['halo.radar'], 0, 1);
}
