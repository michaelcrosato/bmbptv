import { $ } from '../../core/dom.js';
import { clamp, rayCircle } from '../../core/math.js';
import { gDev, gDevSchema, gPractice } from './dev.js';
import { gDamageFilter, gDeath, gEnemyUpdate, gInitEnemy, isGEnemy } from './enemies.js';
import { gChoicePad, gClassOverlaySetup, gSetup, torchCanvasSetup } from './input.js';
import { gAbsorbHit, gBulletWall, gCollect, gFire, gFoodHit, gHero, gMove, gPotion, gSetHero } from './player.js';
import { gBurst, gDrawWorld, gPaintFloor, gUpdateFX } from './render.js';
import {
  gBreakFood,
  gChoiceAccept,
  gChoiceFinish,
  gChoicePeople,
  gChoiceUI,
  gInit,
  gMagicImpact,
  gRay,
  gRuntime,
  gSafe,
  gStart,
  gState,
  gStep,
  gVisible,
} from './room.js';
import { dev, dv } from '../../dev/state.js';
import { coop } from '../../net/state.js';
import { roomRecord } from '../../sim/circuit.js';
import { clearWave } from '../../sim/enemies.js';
import { setMode, world } from '../../sim/state.js';
import { setOverlay } from '../../ui/overlays.js';
// GAUNTLET / THE HOLLOW KEEP: what the shared game asks of this room (hooks: src/rooms/AGENTS.md).
/** @type {RoomPlugin} */
export const gauntletRoom = {
  id: 'gauntlet',
  // Normal guns don't exist here: a player's gun waits at the door (themePerkTransition).
  ownWeapons: true,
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
  // The Hollow King cannot lose more than a phase per hit (and can be held by a dev setting).
  adjustDamage(e, dmg, kind) {
    if (e.type !== 'gWarden') return dmg;
    if (dv('gnt.holdKing')) dmg = Math.min(dmg, Math.max(0, e.hp - 0.01));
    if (kind !== 'gauntletFinish' && e.gPhase < 3)
      dmg = Math.min(dmg, Math.max(0, e.hp - (e.maxHp * (3 - e.gPhase)) / 3));
    return dmg;
  },
  enemyDeath(e, noDrop, kind, owner, pl) {
    if (!isGEnemy(e)) return false;
    gDeath(e, noDrop, kind, owner, pl);
    return true;
  },
  keepOnRespawn: (e) => ['gGenerator', 'gWarden'].includes(e.type),
  respawnPlayer(q) {
    q.gHP = q.gHPMax;
    Object.assign(q, gSafe(q.x, q.y, q.r));
  },
  // The plain blaster fires the hero's own weapon.
  fire(a, demo, pl) {
    if (pl.vehicle || pl.weapon !== 'blaster') return false;
    gFire(a, demo, pl);
    return true;
  },
  // Walls block shots and flames; food can be shot.
  visible: (from, to) => gVisible(from, to),
  rayTargets(origin, dx, dy, nearest, target) {
    if (dv('gnt.breakableFood'))
      for (const item of world.pickups)
        if (item.type === 'gFood' && !item.collected) {
          const t = rayCircle(origin.x, origin.y, dx, dy, item.x, item.y, 10);
          if (t !== null && t < nearest) {
            nearest = t;
            target = item;
          }
        }
    return { nearest, target };
  },
  rayHit(target) {
    if (target.type !== 'gFood') return false;
    gBreakFood(target);
    return true;
  },
  flameHits(muzzle, a, reach, halfAngle) {
    if (!dv('gnt.breakableFood')) return;
    for (const item of world.pickups)
      if (item.type === 'gFood' && !item.collected && gVisible(muzzle, item)) {
        const dx = item.x - muzzle.x,
          dy = item.y - muzzle.y,
          off = Math.atan2(Math.sin(Math.atan2(dy, dx) - a), Math.cos(Math.atan2(dy, dx) - a));
        if (Math.hypot(dx, dy) < reach + 10 && Math.abs(off) < halfAngle + 0.05) gBreakFood(item);
      }
  },
  speedScale: (pl) => gHero(pl).speed,
  movePlayer(pl, dx, dy) {
    gMove(pl, dx, dy, undefined, pl);
    return true;
  },
  updateEnemy(e, dt, pl) {
    if (!isGEnemy(e)) return false;
    gEnemyUpdate(e, dt, pl);
    return true;
  },
  moveEnemy(e, dx, dy, pl) {
    gMove(e, dx, dy, undefined, pl);
    return true;
  },
  enemyBulletStep: (b) => gBulletWall(b),
  fx: (dt) => gUpdateFX(dt),
  // Dev panel
  devWeaponStats(s, id, power, rate) {
    if (world.p.vehicle || id !== 'blaster') return false;
    const h = gHero(),
      key = 'gnt.' + world.p.gHero + '.';
    Object.assign(s, {
      name: h.weapon,
      family: 'Gauntlet',
      interval: dv(key + 'interval', h.rate) / rate / dv('player.fireRate'),
      baseDamage: dv(key + 'damage', h.damage),
      damage: dv(key + 'damage', h.damage) * power,
      damageMultiplier: power,
      damageBasis: 'Per projectile',
      speed: dv(key + 'shotSpeed', h.shotSpeed),
    });
    return true;
  },
  devPlayerRows: (num) => [['Vitality', num(world.p.gHP, 1) + ' / ' + num(world.p.gHPMax, 0)]],
  devAbilityRows: (sec) => [['Potions / cooldown', (world.p.gPotions || 0) + ' / ' + sec(world.p.gPotionCD || 0)]],
  devLoadout() {
    gSetHero(world.p, dev.values['gnt.hero'], true);
    world.p.gPotions = Math.min(dev.values['gnt.startPotions'], dev.values['gnt.potionCap']);
    world.p.gPotionCD = 0;
  },
  ownsEnemy: (type) => isGEnemy({ type }),
  devNeedsRoom: 'Dungeon enemies require the Gauntlet room.',
  devAction(action) {
    if (action === 'endArrivals') gDev('seals');
    if (action === 'finishRoom') {
      const g = gState();
      g.stage = 'clear';
      g.gate = g.flanks = g.crown = g.bossDead = true;
      roomRecord().gChests = g.chests;
      roomRecord().gSummary = { bossDead: true, foodLost: g.foodLost, potionsUsed: g.potionsUsed || 0 };
      world.enemies = [];
      world.enemyBullets = [];
      world.hazards = [];
      clearWave();
      return true;
    }
    return false;
  },
  devKeepOnClear: (e) => ['gGenerator', 'gWarden'].includes(e.type),
  // A co-op guest replays the host's room events.
  netEvent(e) {
    if (e.type !== 'gBurst' || !(Number.isFinite(e.x) && Number.isFinite(e.y) && /^#[0-9a-fA-F]{6}$/.test(e.color)))
      return false;
    gBurst(e.x, e.y, e.color, clamp(e.power || 1, 0.1, 4), false);
    return true;
  },
  step: (dt) => gStep(dt),
  drawWorld: () => gDrawWorld(),
  ownFloor: true,
  rayWall: (x, y, dx, dy, d) => gRay(x, y, dx, dy, d),
  respawnSpots: [
    { x: 480, y: 420 },
    { x: 100, y: 350 },
    { x: 860, y: 350 },
    { x: 240, y: 350 },
    { x: 720, y: 350 },
  ],
  safeSpot: (x, y, r) => gSafe(x, y, r),
  // The default gun is the hero's own weapon.
  defaultGunName: (pl) => gHero(pl).weapon,
  defaultGunPopup: (pl) => gHero(pl).weapon,
  defaultGunColor: (pl) => gHero(pl).color,
  wipeDamage: (e) => (e.type === 'gWarden' ? dv('ability.wipeBossDamage') : undefined),
  ownCombat: true,
  surround: '#111a16',
  // Touch aiming skips enemies behind walls, and Death while a potion is ready.
  skipTarget: (target, pl) => !gVisible(pl, target, 1) || (target.type === 'gDeath' && pl.gPotions > 0),
  padAction(pressed) {
    if (pressed && !gRuntime.potionPad) gPotion();
    gRuntime.potionPad = pressed;
  },
  extendedFloor: { palette: ['#272b29', '#8c8970'], gridCell: 32 },
  initEnemy: (e) => gInitEnemy(e),
  damageFilter: (e, dmg, kind, owner) => gDamageFilter(e, dmg, kind, owner),
  // The hero choice holds the game step while it is open.
  holdStep(dt) {
    if (!world.state.gClassChoice?.active || (!coop.running && coop.role === 'client')) return false;
    if (!coop.running || coop.role === 'host') {
      setMode('classChoice');
      if (!document.hidden) world.state.gClassChoice.left = Math.max(0, world.state.gClassChoice.left - dt);
      if (
        world.state.gClassChoice.left <= 0.00001 ||
        gChoicePeople().every((q) => world.state.gClassChoice.chosen[q.pid ?? 0])
      )
        gChoiceFinish();
    }
    gChoiceUI();
    return true;
  },
  // A co-op guest shows the hero choice while the host has it open (and hides it otherwise, in every room).
  afterSnapshot(active) {
    if (active && world.state.gClassChoice?.active) {
      coop.localMenu = null;
      setMode('classChoice');
      setOverlay('gClassOverlay');
      gChoiceUI();
    } else $('gClassOverlay')?.setAttribute('hidden', '');
  },
  reenter: () => gInit(true),
  start: () => gStart(),
  newRun() {
    gRuntime.fx = [];
    gRuntime.fields.clear();
  },
  guestAction(action) {
    if (action !== 'gauntletPotion') return false;
    gPotion();
    return true;
  },
  bulletContact: (b) => gBulletWall(b) || gFoodHit(b),
  bulletHit: (b, e) => gMagicImpact(b, e),
  claimPickup: (item, pl) => gCollect(item, pl),
  absorbHit: (amount, pl) => gAbsorbHit(amount, pl),
  setup: () => gSetup(),
  // After the shared HUD buttons exist (the class picker goes after them in the page).
  lateSetup: () => gClassOverlaySetup(),
  prepareCanvases: () => torchCanvasSetup(),
  overlays: () => ['gntGuide', 'gClassOverlay'],
  practice: () => gPractice(),
  paintFloor: () => gPaintFloor(),
  hudRefresh: () => gChoiceUI(),
  combatPrompt: (key) => key + ': POTION · 4 GENERATORS → 2 KEYS → KING',
  devSchema: () => gDevSchema(),
  particleCount: () => gRuntime.fx.length,
  devState: () => ({ dungeon: gState() ? { ...gState() } : null }),
  devStarted() {
    if (!world.state.gClassChoice?.active) return;
    setMode('classChoice');
    setOverlay('gClassOverlay');
    gChoiceUI();
  },
  // The hero choice takes the controller while it is open.
  pollPad: () => gChoicePad(),
  padSync(held) {
    gRuntime.potionPad = held;
  },
  guestMessage: 'gclass',
  onGuestMessage: (msg, q) => gChoiceAccept(q, msg.hero, msg.token),
};
