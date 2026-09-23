import { ARENA_H, ARENA_W, TAU } from '../core/constants.js';
import { $, ctx } from '../core/dom.js';
import { INK_WEAPONS, inkHitDamage, isPaint } from '../rooms/experiment/x-rooms-1.js';
import { gHero, gRuntime, gState, isGauntlet } from '../rooms/gauntlet/gauntlet-1.js';
import { geo } from '../rooms/geometry/geometry-1.js';
import { H_GUNS } from '../rooms/halo/data.js';
import { hChargeTime, hFireInterval, hGunLevel, hMagazine, hState, isHalo } from '../rooms/halo/halo-1.js';
import { hWeaponValue } from '../rooms/halo/halo-2.js';
import { isRobotron, rLocal, rState } from '../rooms/robotron/robotron-1.js';
import { tLocal, tState } from '../rooms/tilt/tilt-1.js';
import { BOOSTS } from '../content/boosts.js';
import { VEHICLE_STATS } from '../content/vehicles.js';
import { STARTING_PERKS, WEAPONS } from '../content/weapons.js';
import { COOP_BUILD } from './010-core.js';
import { world } from './018-state.js';
import { keys, mouse, touch } from './030-font-sprites-prizes.js';
import {
  bonusText,
  bonusValue,
  currentPerk,
  pickupRange,
  selectedPerk,
  specialistLevel,
  specializationScale,
} from './040-weapons-perks.js';
import { upright, view } from './080-camera-combat-a.js';
import { weaponBaseDamage, weaponLevelDamageScale } from './090-pickups-damage.js';
import { hostileCount } from './100-circuit.js';
import { roomDef, roomRecord } from './165-rooms-blueprints-b.js';
import { escapeHTML } from './180-circuit-travel.js';
import { DEV_TOUR_ROUTE } from './410-dev-tools-1.js';
import { dev, dv } from './415-dev-tools-b.js';
import { devPersist, devSessionAllowed, devTourLabel, devTourNextId } from './420-dev-tools-2.js';
import { adaptive } from './460-adaptive-geometry.js';
import { cameraMode } from './480-view-route.js';
// Read-only telemetry: use the same room-specific tuning helpers as firing does.
export function devStandardDamageStats(id, level, power) {
  const w = WEAPONS[id],
    baseDamage = weaponBaseDamage(id),
    damageMultiplier = power * dv('weapon.' + id + '.damage', 1) * weaponLevelDamageScale(id, level);
  const stats = {
    baseDamage,
    damageMultiplier,
    damage: baseDamage * damageMultiplier,
    damageBasis:
      id === 'spread'
        ? 'Per pellet'
        : id === 'rocket'
          ? 'Per blast; wall / expiry blasts deal 80%'
          : id === 'minigun'
            ? 'Per ray hit'
            : id === 'flame'
              ? 'Per direct flame hit'
              : 'Per projectile',
  };
  if (id === 'flame') {
    stats.baseBossDamage = dv('weapon.flame.bossDamage', w.bossDamage);
    stats.bossDamage = stats.baseBossDamage * damageMultiplier;
    stats.baseBurnDamage = dv('weapon.flame.burnDamage', w.burnDamage);
    stats.burnDamage = stats.baseBurnDamage * damageMultiplier * dv('weapon.flame.burnPower');
  }
  return stats;
}
export function devWeaponStats() {
  const power = (1 + bonusValue('damage')) * dv('player.damage'),
    rate = 1 + bonusValue('rate');
  if (isHalo() && world.p.hGuns)
    return world.p.hGuns.map((gun, i) => ({
      id: gun.id,
      name: H_GUNS[gun.id].name,
      family: 'Ringfall',
      active: i === (world.p.hSlot || 0) || currentPerk() === 'E',
      level: hGunLevel(gun),
      ammo: gun.ammo,
      magazine: hMagazine(gun),
      reload: gun.reload,
      heat: gun.heat,
      lock: gun.lock,
      charge: gun.charge,
      cooldown: currentPerk() === 'E' ? gun.fireT : world.p.fireT,
      interval: gun.id === 'plasmaPistol' ? null : hFireInterval(hWeaponValue(gun, 'rate')),
      baseDamage: hWeaponValue(gun, 'damage'),
      damage: hWeaponValue(gun, 'damage') * power,
      damageMultiplier: power,
      damageBasis:
        gun.id === 'shotgun'
          ? 'Per pellet'
          : gun.id === 'sword'
            ? 'Per strike'
            : gun.id === 'plasmaPistol'
              ? 'Normal shot; overcharge uses separate damage'
              : 'Per projectile',
      speed: hWeaponValue(gun, 'speed') * dv('halo.shotSpeed'),
      cadence:
        gun.id === 'plasmaPistol'
          ? 'Tap release / charge ' + hChargeTime(gun).toFixed(2) + ' s'
          : gun.id === 'battle'
            ? 'Burst cycle'
            : 'Fire interval',
    }));
  let slots =
    currentPerk() === 'E'
      ? world.p.weaponSlots || []
      : [{ type: world.p.weapon, t: world.p.weaponT, max: world.p.weaponMax, fireT: world.p.fireT }];
  if (world.p.vehicle) slots = [{ type: VEHICLE_STATS[world.p.vehicle.type].gun, t: 0, max: 0, fireT: world.p.fireT }];
  const stats = slots.map((slot) => {
    const id = slot.type,
      w = WEAPONS[id] || WEAPONS.blaster,
      s = {
        id,
        name: w.name,
        family: world.p.vehicle ? 'Vehicle' : 'Standard',
        active: true,
        level: specialistLevel(world.p, id),
        seconds: slot.t || 0,
        maxSeconds: slot.max || 0,
        cooldown: slot.fireT || 0,
        interval: dv('weapon.' + id + '.interval', w.rate) / rate / specializationScale(id) / dv('player.fireRate'),
        damageMultiplier: power * dv('weapon.' + id + '.damage', 1),
        cadence: 'Fire interval',
      };
    if (isPaint())
      Object.assign(s, {
        name: INK_WEAPONS[id].name,
        family: 'Paint',
        interval: INK_WEAPONS[id].kind === 'charger' ? null : INK_WEAPONS[id].rate / rate,
        baseDamage: INK_WEAPONS[id].damage,
        damage: inkHitDamage(id, s.level, world.p.inkCharge || 0) * power,
        damageMultiplier: power,
        damageBasis:
          id === 'laser'
            ? 'Current charge; 2–10 HP before boosts'
            : id === 'rocket' || id === 'minigun'
              ? 'Per swing hit'
              : 'Per ink projectile',
        charge: world.p.inkCharge || 0,
        guard: world.p.inkGuardT || 0,
        cadence: INK_WEAPONS[id].kind === 'charger' ? 'Release shot / charge 0.72 s' : 'Fire interval',
      });
    else if (isGauntlet() && !world.p.vehicle && id === 'blaster') {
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
    } else if (isRobotron() && !world.p.vehicle && id === 'blaster')
      Object.assign(s, {
        name: 'RESCUE BLASTER',
        family: 'Robotron',
        interval: dv('rob.blasterInterval') / rate / dv('player.fireRate') / (rState()?.overdrive > 0 ? 1.55 : 1),
        baseDamage: dv('rob.blasterDamage'),
        damage: dv('rob.blasterDamage') * power,
        damageMultiplier: power,
        damageBasis: 'Per projectile',
        speed: dv('rob.blasterSpeed'),
      });
    else Object.assign(s, devStandardDamageStats(id, s.level, power));
    return s;
  });
  if (currentPerk() === 'B' && world.p.storedWeapon)
    stats.push({
      id: world.p.storedWeapon,
      name: WEAPONS[world.p.storedWeapon].name,
      family: 'Reserve',
      active: false,
      level: 1,
      seconds: world.p.storedWeaponT,
      maxSeconds: world.p.storedWeaponMax,
      ...devStandardDamageStats(world.p.storedWeapon, 1, power),
    });
  return stats;
}
export function devDiagnosticSections() {
  const num = (v, d = 2) => (Number.isFinite(v) ? v.toFixed(d) : '—'),
    sec = (v) => num(v) + ' s',
    weapons = devWeaponStats(),
    chosen = selectedPerk(),
    effective = currentPerk(),
    rows = [];
  const add = (id, title, values) => rows.push({ id, title, values });
  add('player', 'Player', [
    ['Lives', world.p.lives],
    ...(isHalo()
      ? [
          ['Health', num(world.p.hHP, 0) + ' / ' + dv('halo.health')],
          ['Energy shield', num(world.p.hShield, 1) + ' / ' + dv('halo.shield')],
        ]
      : isGauntlet()
        ? [['Vitality', num(world.p.gHP, 1) + ' / ' + num(world.p.gHPMax, 0)]]
        : []),
    ['Shield timer', sec(world.p.shield)],
    ['Invulnerability', sec(world.p.invulnerabilityT || 0)],
    ['Respawn protection', sec(world.p.invuln)],
    ['God mode', dv('player.god') ? 'On' : 'Off'],
    ['Vehicle', world.p.vehicle ? world.p.vehicle.type + ' · armor ' + world.p.vehicle.hp : 'None'],
  ]);
  add('movement', 'Position + movement', [
    ['Position', num(world.p.x, 1) + ', ' + num(world.p.y, 1)],
    ['Moving', world.p.moving ? 'Yes' : 'No'],
    ['Base walk setting', dv('player.speed', world.p.speed) + ' units/s'],
    ['Speed boost', num(1 + bonusValue('speed')) + '×'],
    ['Aim', num((world.p.aim * 180) / Math.PI, 1) + '°'],
    ['Roll cooldown', sec(world.p.rollCD || 0)],
  ]);
  add(
    'weapons',
    'Weapon inventory',
    weapons.flatMap((w, i) => [
      [String(i + 1) + '. ' + w.name, w.family + ' · ' + (w.active ? 'active' : 'stored')],
      ['Level', w.level],
      ...(w.ammo !== undefined
        ? [
            ['Ammo', w.ammo + ' / ' + w.magazine],
            ['Reload', sec(w.reload)],
            ['Heat / lock', num(w.heat * 100, 0) + '% / ' + sec(w.lock)],
          ]
        : [
            [
              'Weapon timer',
              w.id === 'blaster' || world.p.vehicle
                ? 'Unlimited'
                : num(w.seconds, 1) + ' / ' + num(w.maxSeconds, 1) + ' s',
            ],
          ]),
      ...(w.charge !== undefined ? [['Charge', sec(w.charge)]] : []),
      ...(w.guard !== undefined ? [['Brella guard', sec(w.guard)]] : []),
    ]),
  );
  add(
    'timing',
    'Weapon firing',
    weapons
      .filter((w) => w.active)
      .flatMap((w) => [
        [w.name, w.cadence],
        ...(w.interval !== null
          ? [['Interval', num(w.interval, 3) + ' s · ' + num(1 / w.interval, 2) + ' cycles/s']]
          : []),
        ['Cooldown', sec(w.cooldown)],
        ['Base damage', num(w.baseDamage) + ' HP'],
        ['Damage multiplier', num(w.damageMultiplier) + '×'],
        ['Hit damage', num(w.damage) + ' HP'],
        ['Damage basis', w.damageBasis + ' · before target modifiers'],
        ...(w.burnDamage !== undefined
          ? [
              ['Base burn damage', num(w.baseBurnDamage) + ' HP/s'],
              ['Burn damage', num(w.burnDamage) + ' HP/s'],
              ['Base damage to the House', num(w.baseBossDamage) + ' HP'],
              ['Hit damage to the House', num(w.bossDamage) + ' HP'],
            ]
          : []),
        ...(w.speed !== undefined ? [['Projectile speed', num(w.speed, 0) + ' units/s']] : []),
      ]),
  );
  add('perks', 'Perk + abilities', [
    ['Selected perk', chosen ? chosen + ' · ' + STARTING_PERKS[chosen].name : 'None'],
    ['Effective perk', effective ? effective + ' · ' + STARTING_PERKS[effective].name : 'Disabled in this room'],
    ['Wipes / cooldown', world.p.nukes + ' / ' + sec(world.p.nukeCD)],
    ['Pull cooldown', sec(world.p.pullCD)],
    ...(isGauntlet() ? [['Potions / cooldown', (world.p.gPotions || 0) + ' / ' + sec(world.p.gPotionCD || 0)]] : []),
    ...(isHalo()
      ? [
          ['Grenades', (world.p.hGrenades || []).join(' / ')],
          ['Melee cooldown', sec(world.p.hMeleeCD || 0)],
        ]
      : []),
  ]);
  add(
    'boosts',
    'Earned bonuses',
    Object.keys(BOOSTS).map((id) => [BOOSTS[id].stat, bonusText(id, bonusValue(id))]),
  );
  add('room', 'Room + tour', [
    ['Room', roomDef().name],
    ['Phase', world.state.phase],
    ['Game time', sec(world.state.t)],
    ['Tour', devTourLabel()],
    ['Secret', roomRecord().secretUnlocked ? 'Unlocked' : 'Locked'],
    [
      'Arrivals',
      world.state.encounter
        ? world.state.encounter.closed
          ? 'Ended'
          : sec(Math.max(0, world.state.encounter.duration - world.state.encounter.elapsed))
        : 'None',
    ],
  ]);
  add('performance', 'Performance', [
    ['Frame rate', Math.round(dev.fps) + ' FPS'],
    ['Simulation speed', dv('sim.speed') + '×'],
    ['Enemies', hostileCount()],
    ['Shots: player / enemy', world.bullets.length + ' / ' + world.enemyBullets.length],
    ['Particles', devParticleCount()],
  ]);
  add('input', 'Input', [
    ['Held keys', [...keys].join(', ') || 'None'],
    ['Aim', num((world.p.aim * 180) / Math.PI, 1) + '°'],
    ['Mouse firing', mouse.down ? 'Yes' : 'No'],
    ['Touch movement', touch.move ? 'Active' : 'Idle'],
    ['Touch aim', touch.aim ? 'Active' : 'Idle'],
  ]);
  return rows;
}
export function devDiagnosticsVisible() {
  return (
    dev.active &&
    devSessionAllowed() &&
    ['play', 'devStep'].includes(world.state.mode) &&
    !world.state.roomBriefing &&
    !world.state.entrance?.active &&
    !world.state.gClassChoice?.active
  );
}
export function devToggleDiagnostics() {
  if (!devDiagnosticsVisible()) return;
  dev.values['inspect.stats'] = !dev.values['inspect.stats'];
  devPersist();
  devReadouts();
  devUpdateBadge();
}
export function devRenderDiagnostics() {
  const panel = $('devDiagnostics'),
    bar = $('devInspectBar');
  if (!panel || !world.state) return;
  const visible = devDiagnosticsVisible(),
    enabled = dev.values['inspect.stats'];
  bar.hidden = !visible;
  panel.hidden = !visible || !enabled;
  if (visible) {
    const bonuses = $('hudBonuses');
    bar.style.setProperty(
      '--dev-toolbar-top',
      (bonuses.offsetParent ? bonuses.parentElement.offsetTop + bonuses.offsetTop + bonuses.offsetHeight + 8 : 58) +
        'px',
    );
  }
  const toggle = $('devDiagToggle'),
    toggleLabel =
      (enabled ? 'STATS ON' : 'STATS OFF') +
      ' · ' +
      (dev.values['inspect.key'] === 'Backquote' ? '`' : dev.values['inspect.key']);
  // Replacing a pressed button's text node can cancel its click in WebKit.
  if (toggle.textContent !== toggleLabel) toggle.textContent = toggleLabel;
  toggle.setAttribute('aria-pressed', String(enabled));
  const next = $('devTourNext'),
    nextLabel = devTourNextId() === 'finish' ? 'FINISH TOUR' : 'NEXT MAP';
  next.hidden = !dev.tour?.active;
  if (next.textContent !== nextLabel) next.textContent = nextLabel;
  $('devTourProgress').hidden = !dev.tour;
  $('devTourProgress').textContent = devTourLabel();
  if (!visible || !enabled) return;
  panel.style.setProperty('--dev-toolbar-bottom', bar.offsetTop + bar.offsetHeight + 'px');
  panel.dataset.position = dev.values['inspect.position'];
  panel.dataset.size = dev.values['inspect.size'];
  const sections = devDiagnosticSections().filter((s) => dev.values['inspect.' + s.id]);
  const html = sections.length
    ? sections
        .map(
          (s) =>
            '<section data-diagnostic="' +
            s.id +
            '"><h3>' +
            escapeHTML(s.title) +
            '</h3><dl>' +
            s.values
              .map(([k, v]) => '<div><dt>' + escapeHTML(k) + '</dt><dd>' + escapeHTML(v) + '</dd></div>')
              .join('') +
            '</dl></section>',
        )
        .join('')
    : '<p>Choose information in Dev Mode → Diagnostics.</p>';
  if (dev.diagHTML !== html) {
    dev.diagHTML = html;
    panel.innerHTML = html;
  }
}
export function devParticleCount() {
  return world.particles.length + geo.particles.length + gRuntime.fx.length + tLocal.fx.length + rLocal.bits.length;
}
export function devSnapshot() {
  return {
    version: 1,
    build: COOP_BUILD,
    viewport: {
      width: view.w,
      height: view.h,
      scale: view.scale,
      rotation: view.rotation,
      viewMode: cameraMode(),
      cameraX: view.cameraX,
      cameraY: view.cameraY,
      turnProgress: view.turnProgress,
      worldWidth: ARENA_W,
      worldHeight: ARENA_H,
      frame: adaptive.frame,
      adaptive: adaptive.kind,
    },
    testActive: dev.active,
    tour: dev.tour ? { ...dev.tour, route: [...DEV_TOUR_ROUTE], next: devTourNextId() } : null,
    diagnostics: world.state && world.p ? devDiagnosticSections() : [],
    weaponStats: world.state && world.p ? devWeaponStats() : [],
    settings: { ...dev.values },
    state: world.state
      ? {
          room: world.circuit?.current,
          mode: world.state.mode,
          phase: world.state.phase,
          time: world.state.t,
          lives: world.p.lives,
          score: world.state.score,
          perk: world.p.perk,
          wipes: world.p.nukes,
          pullCooldown: world.p.pullCD,
          arrival: world.state.encounter
            ? {
                elapsed: world.state.encounter.elapsed,
                duration: world.state.encounter.duration,
                closed: world.state.encounter.closed,
                pending: world.state.encounter.pending.length,
              }
            : null,
        }
      : null,
    ringfall: hState() ? { ...hState() } : null,
    robotron: rState() ? { ...rState() } : null,
    pinball: tState() ? { ...tState() } : null,
    dungeon: gState() ? { ...gState() } : null,
    player: world.p
      ? {
          hero: world.p.gHero,
          vitality: world.p.gHP,
          potions: world.p.gPotions,
          x: world.p.x,
          y: world.p.y,
          weapon: world.p.weapon,
          weaponSeconds: world.p.weaponT,
          shield: world.p.shield,
          invulnerabilitySeconds: world.p.invulnerabilityT || 0,
          vehicleEntrySeconds: world.p.vehicle?.entryInvulnT || 0,
          vehicleArmor: world.p.vehicle?.hp ?? null,
        }
      : null,
    boss: world.boss ? { hp: world.boss.hp, maxHp: world.boss.maxHp, phase: world.boss.phase } : null,
    counts: {
      enemies: hostileCount(),
      playerShots: world.bullets.length,
      enemyShots: world.enemyBullets.length,
      particles: devParticleCount(),
    },
    enemies: world.enemies
      .filter((e) => !e.dead)
      .map((e) => ({
        id: e.id,
        type: e.type,
        x: e.x,
        y: e.y,
        hp: e.hp,
        maxHp: e.maxHp,
        speed: e.speed,
        radius: e.r,
        shotTimer: e.shootT,
      })),
    fps: Math.round(dev.fps),
  };
}
export function devReadouts() {
  if (!$('devReadout') || !world.state) return;
  devRenderDiagnostics();
  if ($('devTourStatus')) $('devTourStatus').textContent = devTourLabel();
  const wave = world.state.encounter,
    data = [
      ['Room', roomDef().short],
      ['Phase', world.state.phase],
      ['Game time', world.state.t.toFixed(2) + ' s'],
      ['Frame rate', Math.round(dev.fps) + ' FPS'],
      ['Enemies', hostileCount()],
      ['Shots', world.bullets.length + ' / ' + world.enemyBullets.length],
      ['Particles', devParticleCount()],
      ['Robotron wave', rState()?.wave ?? 'None'],
      ['Humans saved', rState()?.rescued ?? 0],
      ['Humans lost', rState()?.lost ?? 0],
      ['Rescue EMP', rState()?.emp ?? 0],
      ['Steel balls', tState()?.balls.length ?? 0],
      ['Table stage', tState()?.stage || 'None'],
      ['Magnet heat', tState() ? Math.round(tState().heat) + '%' : 'None'],
      [
        'Arrivals',
        wave ? (wave.closed ? 'Ended' : Math.max(0, wave.duration - wave.elapsed).toFixed(1) + ' s') : 'None',
      ],
      ['Weapon', world.p.weapon + ' / ' + world.p.weaponT.toFixed(1) + ' s'],
      ['Invulnerability', (world.p.invulnerabilityT || 0).toFixed(2) + ' s'],
      ['Vehicle entry', (world.p.vehicle?.entryInvulnT || 0).toFixed(2) + ' s'],
      ['Pull cooldown', (world.p.pullCD || 0).toFixed(1) + ' s'],
      [
        'Boss',
        world.boss ? world.boss.hp.toFixed(1) + ' / ' + world.boss.maxHp + ' · phase ' + world.boss.phase : 'None',
      ],
      ['Records', dev.active ? 'OFF' : 'Normal'],
    ];
  $('devReadout').innerHTML = data
    .map(([l, v]) => '<div><dt>' + escapeHTML(l) + '</dt><dd>' + escapeHTML(v) + '</dd></div>')
    .join('');
  $('devDockStats').textContent =
    't ' +
    world.state.t.toFixed(2) +
    ' s · ' +
    hostileCount() +
    ' enemies · ' +
    world.enemyBullets.length +
    ' hostile shots';
}
export function devUpdateBadge() {
  if (!$('devBadge')) return;
  $('devBadge').hidden = !dev.active;
  $('devBadge').textContent = 'DEV TEST · RECORDS OFF' + (world.state.mode === 'devStep' ? ' · PAUSED' : '');
  devRenderDiagnostics();
}
export function devDrawDebug() {
  if (
    !dev.active ||
    !devSessionAllowed() ||
    !dev.values['inspect.stats'] ||
    !['play', 'devStep', 'dev', 'pause'].includes(world.state.mode) ||
    world.state.entrance?.active ||
    !!world.state.roomBriefing
  )
    return;
  ctx.save();
  if (adaptive.kind && adaptive.frame) {
    const f = adaptive.frame;
    ctx.beginPath();
    ctx.rect(f.x, f.y, f.w, f.h);
    ctx.clip();
  }
  ctx.translate(view.cx, view.cy);
  ctx.rotate(view.rotation);
  ctx.scale(view.scale, view.scale);
  ctx.translate(-ARENA_W / 2, -ARENA_H / 2);
  ctx.lineWidth = 1 / view.scale;
  if (dev.values['inspect.ranges']) {
    ctx.strokeStyle = '#70edca';
    for (const radius of [dv('ability.pullRange'), pickupRange()]) {
      ctx.beginPath();
      ctx.arc(world.p.x, world.p.y, radius, 0, TAU);
      ctx.stroke();
    }
  }
  if (dev.values['inspect.boxes']) {
    for (const q of [
      world.p,
      ...world.enemies.filter((e) => !e.dead),
      ...(world.boss && !world.boss.dead ? [world.boss] : []),
      ...world.bullets,
      ...world.enemyBullets,
    ]) {
      ctx.strokeStyle = q === world.p ? '#6effbb' : q.type && q.vx !== undefined ? '#ffba66' : '#ff678d';
      ctx.beginPath();
      ctx.arc(q.x, q.y, Math.max(1, q.r || 4), 0, TAU);
      ctx.stroke();
    }
  }
  if (dev.values['inspect.health'] || dev.values['inspect.ids'])
    for (const q of world.enemies.filter((e) => !e.dead))
      upright(q.x, q.y, () => {
        ctx.font = '9px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#06121c';
        ctx.lineWidth = 3;
        const text =
          (dev.values['inspect.ids'] ? '#' + q.id + ' ' : '') +
          (dev.values['inspect.health'] ? q.hp.toFixed(1) + '/' + q.maxHp.toFixed(1) : '');
        ctx.strokeText(text, q.x, q.y - q.r - 8);
        ctx.fillText(text, q.x, q.y - q.r - 8);
      });
  ctx.restore();
}
