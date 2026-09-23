import { $ } from '../core/dom.js';
import { X_NAMES } from '../rooms/experiment/data.js';
import { X_BOSSES, X_ENEMY_THEME, isX, isXEnemy, xData } from '../rooms/experiment/x-rooms-1.js';
import { xAwaken, xFinish } from '../rooms/experiment/x-rooms-2.js';
import { gState, isGEnemy, isGauntlet } from '../rooms/gauntlet/gauntlet-1.js';
import { gDev } from '../rooms/gauntlet/gauntlet-3.js';
import { GEO_COLORS, geo, geoBurst, isGeoEnemy, isGeoRoom } from '../rooms/geometry/geometry-1.js';
import { hFinish, hState, isHEnemy, isHalo, rDev } from '../rooms/halo/halo-1.js';
import { hDev } from '../rooms/halo/halo-5.js';
import { isREnemy, isRobotron, rFinish, rState } from '../rooms/robotron/robotron-1.js';
import { isTEnemy, isTilt, tFinish, tLocal, tState } from '../rooms/tilt/tilt-1.js';
import { tDev } from '../rooms/tilt/tilt-2.js';
import { BOOSTS } from '../content/boosts.js';
import { DEV_NAMES } from '../content/enemies.js';
import { clamp } from './010-core.js';
import { PRIZE_PHASES, setMode, setPhase, world } from './018-state.js';
import { currentPerk, syncTripleLoadout, weaponTime } from './040-weapons-perks.js';
import { explode } from './080-camera-combat-a.js';
import { clearWave, spawnEnemy, wipeCapacity } from './085-camera-combat-b.js';
import { collect, damageBoss, spawnPickup } from './090-pickups-damage.js';
import { hostileCount } from './100-circuit.js';
import { ROOMS } from './160-rooms-blueprints-1.js';
import { roomDef, roomRecord } from './165-rooms-blueprints-b.js';
import { escapeHTML, finishPrizeRoom } from './180-circuit-travel.js';
import { boardVehicle, chooseSponsorGift } from './190-combat-systems.js';
import { buildGrid } from './200-player-enemies.js';
import { updateHUD } from './230-render-hud.js';
import { DEV_GROUPS, DEV_SCHEMA, DEV_TABS, DEV_TOUR_ROUTE, devGunChoices } from './410-dev-tools-1.js';
import { dev, devClean } from './415-dev-tools-b.js';
import {
  devActivate,
  devApplyLive,
  devBossTune,
  devChanged,
  devEnemyTune,
  devEnterRoom,
  devEquip,
  devLoadout,
  devPersist,
  devSessionAllowed,
  devSetBossPhase,
  devStartAll,
  devStatus,
  devTourLabel,
  devWeaponTime,
} from './420-dev-tools-2.js';
import { devReadouts, devUpdateBadge } from './430-dev-tools-3.js';
import { AX, AY } from './460-adaptive-geometry.js';
import { menuDevSync } from './530-contestant-pass-1.js';
export function devAction(action) {
  if (!devSessionAllowed()) {
    devStatus('Dev tools are local only. Leave the online game first.');
    return;
  }
  if (action === 'tourStart') {
    devStartAll();
    return;
  }
  if (action.startsWith('halo-')) {
    hDev(action.slice(5));
    return;
  }
  if (action.startsWith('rob-')) {
    rDev(action.slice(4));
    return;
  }
  if (action.startsWith('tilt-')) {
    tDev(action.slice(5));
    return;
  }
  if (action === 'enable') {
    if (['title', 'end'].includes(dev.returnMode)) {
      devStatus('Choose a room and select Start test.');
      return;
    }
    devActivate();
    devUpdateBadge();
    devStatus('Current run is now a test. No further player records will be saved.');
    devSyncUI();
    return;
  }
  if (!dev.active) {
    devStatus('Start a test, or select Enable on this run first.');
    return;
  }
  const back = world.state.mode;
  setMode('play');
  try {
    switch (action) {
      case 'loadout':
        devLoadout();
        break;
      case 'restart':
        devEnterRoom(world.circuit.current);
        devLoadout();
        break;
      case 'jump':
        devEnterRoom(dev.values['test.room']);
        break;
      case 'roomJump':
        devEnterRoom(dev.room);
        break;
      case 'heal':
        world.p.lives = dev.values['test.lives'];
        world.state.deathWait = 0;
        world.p.deadT = 0;
        world.p.invuln = 2.5;
        world.p.shield = dev.values['test.shield'];
        break;
      case 'refill':
        if (currentPerk() === 'E') {
          for (const slot of world.p.weaponSlots || []) slot.t = slot.max = weaponTime(slot.type);
          syncTripleLoadout();
        }
        if (isHalo()) hDev('refill');
        world.p.nukes = wipeCapacity();
        world.p.nukeCD = 0;
        world.p.pullCD = 0;
        world.p.weaponT = world.p.weapon === 'blaster' ? 0 : devWeaponTime(world.p.weapon);
        world.p.weaponMax = devWeaponTime(world.p.weapon);
        if (world.p.storedWeapon) world.p.storedWeaponT = world.p.storedWeaponMax = devWeaponTime(world.p.storedWeapon);
        break;
      case 'clearAttacks':
        world.enemyBullets = [];
        world.hazards = [];
        if (isHalo()) hState().grenades = [];
        break;
      case 'clearEnemies':
        world.enemies = isX()
          ? world.enemies.filter((e) => X_BOSSES.includes(e.type))
          : isTilt()
            ? world.enemies.filter((e) => e.type === 'tEngine')
            : isGauntlet()
              ? world.enemies.filter((e) => ['gGenerator', 'gWarden'].includes(e.type))
              : [];
        buildGrid();
        break;
      case 'endArrivals':
        if (isX()) xData().spawnStopped = true;
        if (isHalo()) {
          hState().spawnStopped = true;
          hState().drops = [];
        }
        if (isRobotron()) rState().spawnStopped = true;
        if (isTilt()) tState().spawnStopped = true;
        if (isGauntlet()) gDev('seals');
        if (world.state.encounter) {
          world.state.encounter.closed = true;
          world.state.encounter.elapsed = world.state.encounter.duration;
          world.state.encounter.pending = [];
        }
        break;
      case 'finishRoom':
        if (isX()) {
          xFinish();
          break;
        }
        if (isHalo()) {
          hFinish();
          break;
        }
        if (isRobotron()) {
          rFinish();
          break;
        }
        if (isTilt()) {
          tFinish();
          break;
        }
        if (isGauntlet()) {
          const g = gState();
          g.stage = 'clear';
          g.gate = g.flanks = g.crown = g.bossDead = true;
          roomRecord().gChests = g.chests;
          roomRecord().gSummary = { bossDead: true, foodLost: g.foodLost, potionsUsed: g.potionsUsed || 0 };
          world.enemies = [];
          world.enemyBullets = [];
          world.hazards = [];
          clearWave();
          break;
        }
        if (PRIZE_PHASES.includes(world.state.phase)) finishPrizeRoom();
        else if (world.circuit.current === 'house' && world.boss && !world.boss.dead) {
          const held = dev.values['boss.hold'];
          dev.values['boss.hold'] = false;
          setPhase('boss');
          try {
            for (let i = 0; i < 3 && !world.boss.dead; i++) {
              world.boss.transitionT = 0;
              damageBoss(world.boss.maxHp + 1);
            }
          } finally {
            dev.values['boss.hold'] = held;
          }
        } else if (world.state.phase === 'combat' || world.state.phase === 'intro') {
          world.enemies = [];
          if (world.state.encounter) {
            world.state.encounter.closed = true;
            world.state.encounter.pending = [];
          }
          clearWave();
        }
        break;
      case 'unlock': {
        if (!roomDef().secret) {
          devStatus('This room has no secret door.');
          return;
        }
        const r = roomRecord();
        r.secretUnlocked = true;
        world.state.caption = 'DEV: secret door unlocked.';
        break;
      }
      case 'gift': {
        if (world.sponsorGifts.length) {
          world.sponsorGifts[0].lock = 0;
          chooseSponsorGift(world.sponsorGifts[0]);
        }
        break;
      }
      case 'equip':
        devEquip(dev.weapon);
        break;
      case 'applyEnemies':
        for (const e of world.enemies) if (!e.dead) devEnemyTune(e);
        buildGrid();
        break;
      case 'applyBoss':
        devBossTune();
        break;
      case 'phase':
        devSetBossPhase(Number(dev.values['boss.startPhase']));
        break;
      case 'spawn': {
        if (isXEnemy({ type: dev.enemy }) && X_ENEMY_THEME[dev.enemy] !== world.circuit.current) {
          devStatus(X_NAMES[dev.enemy] + ' requires ' + ROOMS[X_ENEMY_THEME[dev.enemy]].name + '.');
          return;
        }
        if (isX() && X_BOSSES.includes(dev.enemy)) {
          xData().ready = 0;
          xAwaken();
          devStatus('Finale selected. Restart the room first if it is already clear.');
          return;
        }
        if (isHEnemy({ type: dev.enemy }) && !isHalo()) {
          devStatus('Halo enemies require RINGFALL.');
          return;
        }
        if (isREnemy({ type: dev.enemy }) && !isRobotron()) {
          devStatus('Robotron enemies require the Robotron room.');
          return;
        }
        if (isTEnemy({ type: dev.enemy }) && !isTilt()) {
          devStatus('Pinball enemies require the TILT room.');
          return;
        }
        if (isGEnemy({ type: dev.enemy }) && !isGauntlet()) {
          devStatus('Dungeon enemies require the Gauntlet room.');
          return;
        }
        if (isGeoEnemy({ type: dev.enemy }) && !isGeoRoom()) {
          devStatus('Geometry enemies need the Geometry room. Select its shortcut in Quick Test.');
          return;
        }
        const count = clamp(Number($('devSpawnCount').value) || 1, 1, 50),
          side = Number($('devSpawnDoor').value);
        let added = 0,
          live = hostileCount();
        for (let i = 0; i < count && live < 200; i++) {
          spawnEnemy(dev.enemy, side < 0 ? i % 4 : side);
          added++;
          live++;
        }
        buildGrid();
        devStatus('Spawned ' + added + ' ' + DEV_NAMES[dev.enemy] + '. Limit: 200 active enemies.');
        return;
      }
      case 'pickup': {
        const type = $('devPickup').value;
        if (
          Object.hasOwn(devGunChoices, type) ||
          [
            'shield',
            'invulnerability',
            'nuke',
            'heart',
            'cash',
            'gold',
            'geom',
            'gFood',
            'gPotion',
            'gKey',
            'gChest',
          ].includes(type)
        )
          spawnPickup(type, clamp(world.p.x + 70, AX(115), AX(840)), clamp(world.p.y - 20, AY(125), AY(440)), 120);
        break;
      }
      case 'invulnerability': {
        if (world.p.deadT > 0 || world.p.lives <= 0 || world.state.phase === 'transition') {
          devStatus('Restore the player or finish the transition first.');
          return;
        }
        collect(spawnPickup('invulnerability', world.p.x, world.p.y));
        world.pickups = world.pickups.filter((i) => !i.collected);
        break;
      }
      case 'clearProtection':
        world.p.invulnerabilityT = 0;
        world.p.invuln = 0;
        if (world.p.vehicle) world.p.vehicle.entryInvulnT = 0;
        break;
      case 'collect':
        for (const i of world.pickups.slice()) collect(i);
        world.pickups = world.pickups.filter((i) => !i.collected);
        break;
      case 'board': {
        if (isX()) {
          devStatus('These theme rooms use their own movement and room actions.');
          return;
        }
        if (isGeoRoom()) {
          devStatus('Vehicles cannot be boarded in the Geometry room.');
          return;
        }
        const e = spawnEnemy($('devVehicle').value, 0);
        e.x = world.p.x;
        e.y = world.p.y;
        e.spawn = 0;
        e.claimable = true;
        boardVehicle(e);
        break;
      }
      case 'burst':
        if (!isGeoRoom()) {
          devStatus('Open the Geometry room to test a neon burst.');
          return;
        }
        geoBurst(
          480,
          280,
          GEO_COLORS[dev.enemy] || '#58dfff',
          24,
          isGeoEnemy({ type: dev.enemy }) ? dev.enemy : 'geoDiamond',
        );
        break;
      case 'bigBurst':
        if (isGeoRoom()) geoBurst(480, 280, '#ff653b', 80, 'geoBlackhole');
        else explode(480, 280, 80);
        break;
      case 'clearEffects':
        tLocal.fx = [];
        tLocal.trails.clear();
        world.particles = [];
        world.floaters = [];
        world.explosions = [];
        world.decals = [];
        world.flames = [];
        world.shotLines = [];
        geo.particles = [];
        geo.waves = [];
        break;
    }
    if (
      dev.returnMode === 'end' &&
      world.p.lives > 0 &&
      !world.state.win &&
      ['restart', 'jump', 'roomJump', 'heal', 'loadout'].includes(action)
    )
      dev.returnMode = 'play';
    devStatus('Applied: ' + (DEV_ACTION_NAMES[action] || action) + '.');
  } finally {
    if (world.state.mode === 'play') setMode(back);
    devSyncUI();
    devUpdateBadge();
    updateHUD(true);
  }
}
export const DEV_ACTION_NAMES = {
  loadout: 'selected loadout',
  restart: 'restart room',
  jump: 'jump to selected room',
  roomJump: 'open room',
  heal: 'restore lives and shield',
  refill: 'refill weapons and abilities',
  clearAttacks: 'clear hostile attacks',
  clearEnemies: 'remove enemies',
  endArrivals: 'end arrivals',
  finishRoom: 'complete room',
  unlock: 'unlock secret door',
  gift: 'take first gift',
  equip: 'equip weapon',
  applyEnemies: 'apply enemy values',
  applyBoss: 'apply boss health',
  phase: 'set boss phase',
  pickup: 'place pickup',
  invulnerability: 'invulnerability pickup',
  clearProtection: 'clear timed protection',
  collect: 'collect all pickups',
  board: 'board vehicle',
  burst: 'neon burst',
  bigBurst: 'large burst',
  clearEffects: 'clear effects',
};
export function devFieldHTML(f) {
  const id = 'dev-' + f.key.replaceAll('.', '-'),
    v = dev.values[f.key],
    label = escapeHTML(f.label),
    help = f.help ? '<span class="dev-help">' + escapeHTML(f.help) + '</span>' : '';
  let input =
    f.type === 'check'
      ? '<input type="checkbox" id="' + id + '" data-dev="' + f.key + '" ' + (v ? 'checked' : '') + '>'
      : f.type === 'select'
        ? '<select id="' + id + '" data-dev="' + f.key + '">' + devOptions(f.options, v) + '</select>'
        : '<span class="dev-number"><input id="' +
          id +
          '" data-dev="' +
          f.key +
          '" type="number" inputmode="decimal" min="' +
          f.min +
          '" max="' +
          f.max +
          '" step="any" value="' +
          v +
          '"><span>' +
          escapeHTML(f.unit) +
          '</span></span>';
  return (
    '<div class="dev-field ' +
    (f.type === 'check' ? 'dev-check ' : '') +
    '" data-field="' +
    f.key +
    '"><label for="' +
    id +
    '">' +
    label +
    '<small>' +
    f.when +
    '</small></label>' +
    input +
    help +
    '</div>'
  );
}
export function devOptions(options, value) {
  return Object.entries(options)
    .map(
      ([k, v]) =>
        '<option value="' +
        escapeHTML(k) +
        '" ' +
        (k === String(value) ? 'selected' : '') +
        '>' +
        escapeHTML(v) +
        '</option>',
    )
    .join('');
}
export function devButton(action, title, cls = '') {
  return '<button class="dev-button ' + cls + '" data-action="' + action + '">' + title + '</button>';
}
export function devResetGroup(id) {
  const g = DEV_GROUPS.find((g) => g.id === id);
  if (!g) return;
  for (const f of g.fields) {
    dev.values[f.key] = f.value;
    devApplyLive(f.key);
  }
  devPersist();
  devSyncUI();
  devStatus(g.title + ' settings reset.');
}
export function devSelectTab(tab) {
  dev.tab = DEV_TABS[tab] ? tab : 'quick';
  for (const el of document.querySelectorAll('[data-dev-tab]')) {
    const selected = el.dataset.devTab === dev.tab;
    el.setAttribute('aria-selected', String(selected));
    el.tabIndex = selected ? 0 : -1;
  }
  devFilter();
  $('devBody').scrollTop = 0;
  menuDevSync();
}
export function devFilter() {
  const query = dev.query.toLowerCase().trim();
  let found = 0;
  for (const section of document.querySelectorAll('[data-dev-panel]'))
    section.hidden = !query && section.dataset.devPanel !== dev.tab;
  for (const g of DEV_GROUPS) {
    const el = $('dev-group-' + g.id);
    let count = 0;
    for (const f of g.fields) {
      const match =
        !query || [f.label, f.key, f.help, g.title, DEV_TABS[g.tab]].join(' ').toLowerCase().includes(query);
      el.querySelector('[data-field="' + f.key + '"]').hidden = !match;
      if (match) count++;
    }
    const entityVisible =
      !g.entity ||
      (g.tab === 'weapons'
        ? g.entity === dev.weapon
        : g.tab === 'enemies'
          ? g.entity === dev.enemy
          : g.entity === dev.room);
    el.hidden = query ? count === 0 : !entityVisible;
    if (query && count) el.open = true;
    if (query || g.tab === dev.tab) found += count;
  }
  for (const el of document.querySelectorAll('.dev-custom')) el.hidden = !!query;
  $('devSearchNote').hidden = !query;
  $('devSearchNote').textContent = found + ' matching settings. Clear the search to show actions.';
}
export function devSyncUI() {
  if (!$('devOverlay')) return;
  for (const f of Object.values(DEV_SCHEMA)) {
    const input = $('dev-' + f.key.replaceAll('.', '-'));
    if (f.type === 'check') input.checked = dev.values[f.key];
    else input.value = dev.values[f.key];
    input.closest('.dev-field').classList.toggle('dev-changed', dev.values[f.key] !== f.value);
  }
  $('devEnabled').textContent = dev.active ? 'TEST ACTIVE · RECORDS OFF' : 'TOOLS OFF · NORMAL PLAY IS UNCHANGED';
  $('devChangeCount').textContent = devChanged() + ' changed settings';
  $('devStart').textContent =
    dev.values['test.mode'] === 'all' ? 'PLAY ALL ' + DEV_TOUR_ROUTE.length + ' MAPS' : 'START TEST';
  $('devTourStatus').textContent = devTourLabel();
  const allowed = devSessionAllowed();
  $('devNetworkNote').hidden = allowed;
  $('devNetworkNote').textContent = 'Dev Mode is for local tests only. Leave online co-op to use these controls.';
  for (const el of document.querySelectorAll(
    '#devOverlay [data-action],#devOverlay [data-start],#devOverlay [data-gauntlet],#devOverlay [data-gnt-start],#devStart,#devResume,#devInspect,#devExit',
  ))
    el.disabled =
      !allowed ||
      (!dev.active && ['devResume', 'devInspect', 'devExit'].includes(el.id)) ||
      (dev.returnMode === 'end' && ['devResume', 'devInspect'].includes(el.id));
  for (const el of document.querySelectorAll('#devOverlay [data-dev]')) el.disabled = !allowed;
  $('devEnable').disabled = !allowed || dev.active || ['title', 'end'].includes(dev.returnMode);
  $('devPresetList').innerHTML = devOptions(
    { none: 'Choose a saved preset', ...Object.fromEntries(Object.keys(dev.presets).map((n) => [n, n])) },
    'none',
  );
  devStatus(dev.lastStatus || 'Choose a room. Select Start test.');
  devFilter();
  devReadouts();
  menuDevSync();
}
export function devSavePreset() {
  const name = $('devPresetName').value.trim().slice(0, 40);
  if (!name) {
    devStatus('Enter a preset name.');
    return;
  }
  if (!Object.hasOwn(dev.presets, name) && Object.keys(dev.presets).length >= 20) {
    devStatus('The limit is 20 presets. Delete one first.');
    return;
  }
  Object.defineProperty(dev.presets, name, {
    value: { ...dev.values },
    enumerable: true,
    writable: true,
    configurable: true,
  });
  devPersist();
  devSyncUI();
  $('devPresetList').value = name;
  devStatus(
    dev.storageOK
      ? 'Preset saved: ' + name + '.'
      : 'Preset saved for this page only. Browser storage is not available.',
  );
}
export function devLoadValues(values, name) {
  dev.values = devClean(values, true);
  devApplyLive('inspect.damageNumbers');
  for (const k of Object.keys(BOOSTS)) devApplyLive('boost.' + k);
  devPersist();
  devSyncUI();
  devStatus(name + ' loaded. Restart a test to apply all values.');
}
export function devBuiltIn(id) {
  const next = Object.fromEntries(Object.values(DEV_SCHEMA).map((f) => [f.key, f.value]));
  if (id === 'gauntlet')
    Object.assign(next, {
      'test.room': 'gauntlet',
      'test.weapon': 'blaster',
      'test.lives': 5,
      'gnt.hero': 'warrior',
      'gnt.startStage': 'dungeon',
      'player.god': false,
      'player.infiniteWeapon': false,
    });
  if (id === 'geometry')
    Object.assign(next, {
      'test.room': 'geometry',
      'test.weapon': 'spread',
      'player.god': true,
      'player.infiniteWeapon': true,
    });
  if (id === 'boss')
    Object.assign(next, {
      'test.room': 'house',
      'test.weapon': 'blaster',
      'player.god': true,
      'boss.hold': true,
      'boss.adds': false,
    });
  if (id === 'weapon')
    Object.assign(next, {
      'test.room': 'cross',
      'test.weapon': 'minigun',
      'player.god': true,
      'player.infiniteWeapon': true,
      'spawn.stop': true,
      'enemy.fire': false,
      'inspect.stats': true,
      'inspect.health': true,
    });
  if (id === 'stress')
    Object.assign(next, {
      'test.room': 'geometry',
      'player.god': true,
      'player.infiniteWeapon': true,
      'spawn.freezeClock': true,
      'spawn.rate': 3,
      'room.geometry.cap': 150,
      'room.geometry.low': 100,
      'room.geometry.high': 150,
      'room.geometry.burst': 12,
    });
  devLoadValues(
    next,
    {
      gauntlet: 'Gauntlet dungeon preset',
      geometry: 'Wars of Geometry effects preset',
      boss: 'Boss patterns preset',
      weapon: 'Weapon test preset',
      stress: 'Busy arena preset',
    }[id] || 'Default settings',
  );
}
export function devDownload(name, value) {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }),
    url = URL.createObjectURL(blob),
    a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
