// Read-only telemetry: use the same room-specific tuning helpers as firing does.
function devStandardDamageStats(id, level, power) {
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
    stats.burnDamage = stats.baseBurnDamage * damageMultiplier * dv('weapon.flame.burnPower', 1);
  }
  return stats;
}
function devWeaponStats() {
  const power = (1 + bonusValue('damage')) * dv('player.damage', 1),
    rate = 1 + bonusValue('rate');
  if (isHalo() && p.hGuns)
    return p.hGuns.map((gun, i) => ({
      id: gun.id,
      name: H_GUNS[gun.id].name,
      family: 'Ringfall',
      active: i === (p.hSlot || 0) || currentPerk() === 'E',
      level: hGunLevel(gun),
      ammo: gun.ammo,
      magazine: hMagazine(gun),
      reload: gun.reload,
      heat: gun.heat,
      lock: gun.lock,
      charge: gun.charge,
      cooldown: currentPerk() === 'E' ? gun.fireT : p.fireT,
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
      speed: hWeaponValue(gun, 'speed') * dv('halo.shotSpeed', 1),
      cadence:
        gun.id === 'plasmaPistol'
          ? 'Tap release / charge ' + hChargeTime(gun).toFixed(2) + ' s'
          : gun.id === 'battle'
            ? 'Burst cycle'
            : 'Fire interval',
    }));
  let slots =
    currentPerk() === 'E' ? p.weaponSlots || [] : [{ type: p.weapon, t: p.weaponT, max: p.weaponMax, fireT: p.fireT }];
  if (p.vehicle) slots = [{ type: VEHICLE_STATS[p.vehicle.type].gun, t: 0, max: 0, fireT: p.fireT }];
  const stats = slots.map((slot) => {
    const id = slot.type,
      w = WEAPONS[id] || WEAPONS.blaster,
      s = {
        id,
        name: w.name,
        family: p.vehicle ? 'Vehicle' : 'Standard',
        active: true,
        level: specialistLevel(p, id),
        seconds: slot.t || 0,
        maxSeconds: slot.max || 0,
        cooldown: slot.fireT || 0,
        interval: dv('weapon.' + id + '.interval', w.rate) / rate / specializationScale(id) / dv('player.fireRate', 1),
        damageMultiplier: power * dv('weapon.' + id + '.damage', 1),
        cadence: 'Fire interval',
      };
    if (isPaint())
      Object.assign(s, {
        name: INK_WEAPONS[id].name,
        family: 'Paint',
        interval: INK_WEAPONS[id].kind === 'charger' ? null : INK_WEAPONS[id].rate / rate,
        baseDamage: INK_WEAPONS[id].damage,
        damage: inkHitDamage(id, s.level, p.inkCharge || 0) * power,
        damageMultiplier: power,
        damageBasis:
          id === 'laser'
            ? 'Current charge; 2–10 HP before boosts'
            : id === 'rocket' || id === 'minigun'
              ? 'Per swing hit'
              : 'Per ink projectile',
        charge: p.inkCharge || 0,
        guard: p.inkGuardT || 0,
        cadence: INK_WEAPONS[id].kind === 'charger' ? 'Release shot / charge 0.72 s' : 'Fire interval',
      });
    else if (isGauntlet() && !p.vehicle && id === 'blaster') {
      const h = gHero(),
        key = 'gnt.' + p.gHero + '.';
      Object.assign(s, {
        name: h.weapon,
        family: 'Gauntlet',
        interval: dv(key + 'interval', h.rate) / rate / dv('player.fireRate', 1),
        baseDamage: dv(key + 'damage', h.damage),
        damage: dv(key + 'damage', h.damage) * power,
        damageMultiplier: power,
        damageBasis: 'Per projectile',
        speed: dv(key + 'shotSpeed', h.shotSpeed),
      });
    } else if (isRobotron() && !p.vehicle && id === 'blaster')
      Object.assign(s, {
        name: 'RESCUE BLASTER',
        family: 'Robotron',
        interval:
          dv('rob.blasterInterval', 0.11) / rate / dv('player.fireRate', 1) / (rState()?.overdrive > 0 ? 1.55 : 1),
        baseDamage: dv('rob.blasterDamage', 1.25),
        damage: dv('rob.blasterDamage', 1.25) * power,
        damageMultiplier: power,
        damageBasis: 'Per projectile',
        speed: dv('rob.blasterSpeed', 760),
      });
    else Object.assign(s, devStandardDamageStats(id, s.level, power));
    return s;
  });
  if (currentPerk() === 'B' && p.storedWeapon)
    stats.push({
      id: p.storedWeapon,
      name: WEAPONS[p.storedWeapon].name,
      family: 'Reserve',
      active: false,
      level: 1,
      seconds: p.storedWeaponT,
      maxSeconds: p.storedWeaponMax,
      ...devStandardDamageStats(p.storedWeapon, 1, power),
    });
  return stats;
}
function devDiagnosticSections() {
  const num = (v, d = 2) => (Number.isFinite(v) ? v.toFixed(d) : '—'),
    sec = (v) => num(v) + ' s',
    weapons = devWeaponStats(),
    chosen = selectedPerk(),
    effective = currentPerk(),
    rows = [];
  const add = (id, title, values) => rows.push({ id, title, values });
  add('player', 'Player', [
    ['Lives', state.lives],
    ...(isHalo()
      ? [
          ['Health', num(p.hHP, 0) + ' / ' + dv('halo.health', 100)],
          ['Energy shield', num(p.hShield, 1) + ' / ' + dv('halo.shield', 75)],
        ]
      : isGauntlet()
        ? [['Vitality', num(p.gHP, 1) + ' / ' + num(p.gHPMax, 0)]]
        : []),
    ['Shield timer', sec(p.shield)],
    ['Invulnerability', sec(p.invulnerabilityT || 0)],
    ['Respawn protection', sec(p.invuln)],
    ['God mode', dv('player.god', false) ? 'On' : 'Off'],
    ['Vehicle', p.vehicle ? p.vehicle.type + ' · armor ' + p.vehicle.hp : 'None'],
  ]);
  add('movement', 'Position + movement', [
    ['Position', num(p.x, 1) + ', ' + num(p.y, 1)],
    ['Moving', p.moving ? 'Yes' : 'No'],
    ['Base walk setting', dv('player.speed', p.speed) + ' units/s'],
    ['Speed boost', num(1 + bonusValue('speed')) + '×'],
    ['Aim', num((p.aim * 180) / Math.PI, 1) + '°'],
    ['Roll cooldown', sec(p.rollCD || 0)],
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
              w.id === 'blaster' || p.vehicle ? 'Unlimited' : num(w.seconds, 1) + ' / ' + num(w.maxSeconds, 1) + ' s',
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
    ['Wipes / cooldown', state.nukes + ' / ' + sec(state.nukeCD)],
    ['Pull cooldown', sec(state.pullCD)],
    ...(isGauntlet() ? [['Potions / cooldown', (p.gPotions || 0) + ' / ' + sec(p.gPotionCD || 0)]] : []),
    ...(isHalo()
      ? [
          ['Grenades', (p.hGrenades || []).join(' / ')],
          ['Melee cooldown', sec(p.hMeleeCD || 0)],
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
    ['Phase', state.phase],
    ['Game time', sec(state.t)],
    ['Tour', devTourLabel()],
    ['Secret', roomRecord().secretUnlocked ? 'Unlocked' : 'Locked'],
    [
      'Arrivals',
      state.encounter
        ? state.encounter.closed
          ? 'Ended'
          : sec(Math.max(0, state.encounter.duration - state.encounter.elapsed))
        : 'None',
    ],
  ]);
  add('performance', 'Performance', [
    ['Frame rate', Math.round(dev.fps) + ' FPS'],
    ['Simulation speed', dv('sim.speed', 1) + '×'],
    ['Enemies', hostileCount()],
    ['Shots: player / enemy', bullets.length + ' / ' + enemyBullets.length],
    ['Particles', devParticleCount()],
  ]);
  add('input', 'Input', [
    ['Held keys', [...keys].join(', ') || 'None'],
    ['Aim', num((p.aim * 180) / Math.PI, 1) + '°'],
    ['Mouse firing', mouse.down ? 'Yes' : 'No'],
    ['Touch movement', touch.move ? 'Active' : 'Idle'],
    ['Touch aim', touch.aim ? 'Active' : 'Idle'],
  ]);
  return rows;
}
function devDiagnosticsVisible() {
  return (
    dev.active &&
    devSessionAllowed() &&
    ['play', 'devStep'].includes(state.mode) &&
    !state.roomBriefing &&
    !state.entrance?.active &&
    !state.gClassChoice?.active
  );
}
function devToggleDiagnostics() {
  if (!devDiagnosticsVisible()) return;
  dev.values['inspect.stats'] = !dev.values['inspect.stats'];
  devPersist();
  devReadouts();
  devUpdateBadge();
}
function devRenderDiagnostics() {
  const panel = $('devDiagnostics'),
    bar = $('devInspectBar');
  if (!panel || !state) return;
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
function devParticleCount() {
  return particles.length + geo.particles.length + gRuntime.fx.length + tLocal.fx.length + rLocal.bits.length;
}
function devSnapshot() {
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
      worldWidth: W,
      worldHeight: H,
      frame: adaptive.frame,
      adaptive: adaptive.kind,
    },
    testActive: dev.active,
    tour: dev.tour ? { ...dev.tour, route: [...DEV_TOUR_ROUTE], next: devTourNextId() } : null,
    diagnostics: state && p ? devDiagnosticSections() : [],
    weaponStats: state && p ? devWeaponStats() : [],
    settings: { ...dev.values },
    state: state
      ? {
          room: circuit?.current,
          mode: state.mode,
          phase: state.phase,
          time: state.t,
          lives: state.lives,
          score: state.score,
          perk: state.perk,
          wipes: state.nukes,
          pullCooldown: state.pullCD,
          arrival: state.encounter
            ? {
                elapsed: state.encounter.elapsed,
                duration: state.encounter.duration,
                closed: state.encounter.closed,
                pending: state.encounter.pending.length,
              }
            : null,
        }
      : null,
    ringfall: hState() ? { ...hState() } : null,
    robotron: rState() ? { ...rState() } : null,
    pinball: tState() ? { ...tState() } : null,
    dungeon: gState() ? { ...gState() } : null,
    player: p
      ? {
          hero: p.gHero,
          vitality: p.gHP,
          potions: p.gPotions,
          x: p.x,
          y: p.y,
          weapon: p.weapon,
          weaponSeconds: p.weaponT,
          shield: p.shield,
          invulnerabilitySeconds: p.invulnerabilityT || 0,
          vehicleEntrySeconds: p.vehicle?.entryInvulnT || 0,
          vehicleArmor: p.vehicle?.hp ?? null,
        }
      : null,
    boss: boss ? { hp: boss.hp, maxHp: boss.maxHp, phase: boss.phase } : null,
    counts: {
      enemies: hostileCount(),
      playerShots: bullets.length,
      enemyShots: enemyBullets.length,
      particles: devParticleCount(),
    },
    enemies: enemies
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
function devReadouts() {
  if (!$('devReadout') || !state) return;
  devRenderDiagnostics();
  if ($('devTourStatus')) $('devTourStatus').textContent = devTourLabel();
  const wave = state.encounter,
    data = [
      ['Room', roomDef().short],
      ['Phase', state.phase],
      ['Game time', state.t.toFixed(2) + ' s'],
      ['Frame rate', Math.round(dev.fps) + ' FPS'],
      ['Enemies', hostileCount()],
      ['Shots', bullets.length + ' / ' + enemyBullets.length],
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
      ['Weapon', p.weapon + ' / ' + p.weaponT.toFixed(1) + ' s'],
      ['Invulnerability', (p.invulnerabilityT || 0).toFixed(2) + ' s'],
      ['Vehicle entry', (p.vehicle?.entryInvulnT || 0).toFixed(2) + ' s'],
      ['Pull cooldown', (state.pullCD || 0).toFixed(1) + ' s'],
      ['Boss', boss ? boss.hp.toFixed(1) + ' / ' + boss.maxHp + ' · phase ' + boss.phase : 'None'],
      ['Records', dev.active ? 'OFF' : 'Normal'],
    ];
  $('devReadout').innerHTML = data
    .map(([l, v]) => '<div><dt>' + escapeHTML(l) + '</dt><dd>' + escapeHTML(v) + '</dd></div>')
    .join('');
  $('devDockStats').textContent =
    't ' + state.t.toFixed(2) + ' s · ' + hostileCount() + ' enemies · ' + enemyBullets.length + ' hostile shots';
}
function devUpdateBadge() {
  if (!$('devBadge')) return;
  $('devBadge').hidden = !dev.active;
  $('devBadge').textContent = 'DEV TEST · RECORDS OFF' + (state.mode === 'devStep' ? ' · PAUSED' : '');
  devRenderDiagnostics();
}
function devDrawDebug() {
  if (
    !dev.active ||
    !devSessionAllowed() ||
    !dev.values['inspect.stats'] ||
    !['play', 'devStep', 'dev', 'pause'].includes(state.mode) ||
    state.entrance?.active ||
    !!state.roomBriefing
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
  ctx.translate(-W / 2, -H / 2);
  ctx.lineWidth = 1 / view.scale;
  if (dev.values['inspect.ranges']) {
    ctx.strokeStyle = '#70edca';
    for (const radius of [dv('ability.pullRange', PERK_PULL_RANGE), pickupRange()]) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, TAU);
      ctx.stroke();
    }
  }
  if (dev.values['inspect.boxes']) {
    for (const q of [
      p,
      ...enemies.filter((e) => !e.dead),
      ...(boss && !boss.dead ? [boss] : []),
      ...bullets,
      ...enemyBullets,
    ]) {
      ctx.strokeStyle = q === p ? '#6effbb' : q.type && q.vx !== undefined ? '#ffba66' : '#ff678d';
      ctx.beginPath();
      ctx.arc(q.x, q.y, Math.max(1, q.r || 4), 0, TAU);
      ctx.stroke();
    }
  }
  if (dev.values['inspect.health'] || dev.values['inspect.ids'])
    for (const q of enemies.filter((e) => !e.dead))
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
