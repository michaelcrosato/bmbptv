function hDamage(e, damage, kind = 'kinetic', owner = world.p.pid ?? 0, source = null, noDrop = false) {
  const h = hState();
  if (
    !h ||
    !isHEnemy(e) ||
    e.dead ||
    e.spawn > 0 ||
    h.ready > 0 ||
    e.hPhaseT > 0 ||
    !Number.isFinite(damage) ||
    damage <= 0
  )
    return;
  source = source || (coop.running ? coop.players.find((q) => q.pid === owner) : world.p) || world.p;
  const n = norm(source.x - e.x, source.y - e.y),
    front = n.x * Math.cos(e.aim) + n.y * Math.sin(e.aim),
    blast = ['blast', 'rocket', 'frag', 'sticky', 'supercombine', 'nuke'].includes(kind) || noDrop;
  const shielded = e.hShield > 0 && (e.type !== 'hJackal' || (front > 0.15 && e.hStun <= 0)) && !blast;
  e.hReveal = 2.2;
  e.hRegenT = dv('halo.enemyRegenDelay');
  if (kind === 'overcharge' && e.hShield > 0) {
    floatDamage(e, e.hShield, true);
    e.hShield = 0;
    e.hStun = 0.8;
    hStat('shieldBreaks');
    hBurst(e.x, e.y, '#99fa78', 1.5);
    hRing(e.x, e.y, '#b6f6ff', 42, 0.4);
    floatText('SHIELD DOWN', e.x, e.y - 25, '#baf5ff', 1);
    return;
  }
  if (shielded) {
    const before = e.hShield;
    e.hShield = Math.max(
      0,
      e.hShield - damage * (kind === 'plasma' ? dv('halo.plasmaShield') : dv('halo.kineticShield')),
    );
    floatDamage(e, before - e.hShield, true);
    e.hit = 0.12;
    hBurst(
      source.x + (e.x - source.x) * 0.93,
      source.y + (e.y - source.y) * 0.93,
      e.type === 'hJackal' ? '#78e9ff' : '#a2bbff',
      0.24,
    );
    if (before > 0 && e.hShield <= 0) {
      e.hStun = 0.55;
      hStat('shieldBreaks');
      hBurst(e.x, e.y, '#b1e4ff', 1.3);
      hRing(e.x, e.y, '#a3ebff', 40, 0.45);
      floatText('SHIELD BREAK', e.x, e.y - 25, '#b1f5ff', 1);
      audio.play('shield');
    } else audio.play('hit');
    return;
  }
  if (e.type === 'hHunter') {
    if (front < -0.2 || e.hRecover > 0) {
      damage *= dv('halo.hunterWeakness');
      hStat('flanks');
      hBurst(e.x - Math.cos(e.aim) * 12, e.y - Math.sin(e.aim) * 12, '#ffbd61', 0.4);
    } else damage *= blast ? 0.6 : dv('halo.hunterArmor');
  } else if (e.type === 'hJackal' && front <= 0.15) {
    damage *= 1.7;
    hStat('flanks');
  }
  if (kind === 'precision' && e.hShield <= 0 && ['hElite', 'hGrunt', 'hStalker', 'hSniper'].includes(e.type))
    damage *= dv('halo.precisionBonus');
  if (kind === 'melee' && front < -0.25) {
    damage *= 3;
    hStat('flanks');
    floatText('BACK STRIKE', e.x, e.y - 25, '#d8f2a7', 1);
  }
  if (blast && e.hShield > 0) {
    const eaten = Math.min(e.hShield, damage * 1.4);
    e.hShield -= eaten;
    floatDamage(e, eaten, true);
    damage = Math.max(damage * 0.3, damage - eaten / 1.4);
    if (e.hShield <= 0) {
      hStat('shieldBreaks');
      hRing(e.x, e.y, '#9ddfff', 48, 0.4);
    }
  }
  if (kind === 'needle') {
    e.hNailT = dv('halo.needleWindow');
    e.hNails++;
    if (e.hNails >= dv('halo.needleCount')) {
      e.hNails = 0;
      e.hNailT = 0;
      hStat('supercombines');
      floatText('SUPERCOMBINE', e.x, e.y - 30, '#ffb9f7', 1);
      hBlast(e.x, e.y, 72, dv('halo.needleBlast'), 'supercombine', owner, false);
      return;
    }
  }
  const edge = e.type === 'hZealot' && e.hPhase < 3 ? (e.maxHp * (3 - e.hPhase)) / 3 : 0;
  if (e.type === 'hZealot')
    damage = Math.min(damage, Math.max(0, e.hp - edge - (dv('halo.holdBoss') && e.hPhase === 3 ? 0.01 : 0)));
  damageEnemy(e, damage, noDrop, 'hRaw', owner);
  if (!e.dead && e.type === 'hZealot' && e.hPhase < 3 && e.hp <= edge + 0.0001) {
    e.hPhase++;
    e.hPhaseT = 1.7;
    e.hAction = 'phase';
    e.hTimer = 0;
    e.hBurst = 0;
    e.hShield = e.hShieldMax;
    e.hReveal = 2.5;
    e.shootT = 1.8;
    world.enemyBullets = [];
    h.grenades = h.grenades.filter((g) => !g.hostile);
    h.bossPhase = e.hPhase;
    hBurst(e.x, e.y, '#e6d68a', 2);
    hSetNotice(
      e.hPhase === 2
        ? 'PHASE 2 / COMMS JAMMED. WATCH THE MOTION TRACKER.'
        : 'PHASE 3 / SWORD RUSH. BAIT THE DASH INTO COVER.',
      4.5,
    );
    if (!dv('spawn.stop') && !h.spawnStopped) {
      hDrop(AX(e.hPhase === 2 ? 170 : 790), AY(130), e.hPhase === 2 ? 'sniper' : 'sword');
    }
  }
}
function hDeath(e, noDrop) {
  const h = hState();
  hStat('kills');
  hBurst(e.x, e.y, H_COLORS[e.type] || '#94c5d2', e.type === 'hHunter' ? 2 : 1);
  h.corpses.push({ x: e.x, y: e.y, type: e.type, aim: e.aim, t: 18 });
  if (h.corpses.length > 30) h.corpses.shift();
  hLocal.paths.delete(e.id);
  if (e.type === 'hElite' || e.type === 'hZealot') {
    for (const q of world.enemies)
      if (!q.dead && q.type === 'hGrunt' && (q.hLeader === e.id || dist(e, q) < 210)) {
        q.hFear = dv('halo.gruntPanic');
        q.hAction = 'panic';
        q.hBurst = 0;
        q.hReveal = 1;
        floatText('PANIC', q.x, q.y - 18, '#ffe6a1', 0.85);
      }
    hSetNotice('SQUAD LEADER DOWN / GRUNTS ARE BREAKING FORMATION', 3);
  }
  if (e.type === 'hHunter') {
    const mate = world.enemies.find((q) => q.id === e.hPartner && !q.dead);
    if (mate) {
      mate.hEnraged = true;
      mate.hReveal = 3;
      mate.hRecover = 0.7;
      mate.shootT = 1;
      hSetNotice('BOND BROKEN / THE SURVIVING HUNTER ATTACKS FASTER', 4);
      hRing(mate.x, mate.y, '#ffc47b', 60, 0.6);
    }
  }
  if (e.type === 'hZealot') {
    h.bossDead = true;
    roomRecord().hBoss = true;
    hSetNotice('SILENT JUDGMENT DEFEATED / CLEAR THE REMAINING GUARDS', 5);
    checkSecret();
  }
  if (!noDrop) {
    if (['hElite', 'hJackal', 'hGrunt', 'hStalker'].includes(e.type) && simRandom() < 0.45) {
      const gun =
        e.type === 'hStalker'
          ? 'sword'
          : e.type === 'hJackal'
            ? 'plasmaPistol'
            : e.type === 'hGrunt'
              ? 'needler'
              : 'plasmaRifle';
      if (h.racks.length < 24) h.racks.push({ id: ++world.uid, x: e.x, y: e.y, gun, t: 35, dropped: true });
    }
    if (simRandom() < 0.35) spawnPickup('cash', e.x, e.y);
    if (simRandom() < 0.09) spawnPickup('hMed', e.x, e.y, 25);
  }
}
function hAbsorbHit(amount = 25) {
  if (!isHalo() || world.p.hDying) return false;
  if (!world.p.hGuns) hPlayerInit(world.p);
  if (
    dv('player.god') ||
    world.state.mode !== 'play' ||
    world.p.invuln > 0 ||
    timedProtection(world.p) > 0 ||
    world.p.deadT > 0 ||
    world.state.phase !== 'combat' ||
    hState().ready > 0
  )
    return true;
  if (world.p.vehicle || world.p.shield > 0) return false;
  amount = Math.max(0, amount) * dv('halo.incomingDamage');
  world.p.hHitT = dv('halo.shieldDelay');
  world.p.invuln = 0.3;
  world.p.hFlash = 0.22;
  const soak = Math.min(world.p.hShield, amount);
  world.p.hShield -= soak;
  amount -= soak;
  if (soak > 0) {
    hRing(world.p.x, world.p.y, '#8bdcff', 30, 0.22);
    hBurst(world.p.x, world.p.y, '#a0e6ff', 0.35);
    if (world.p.hShield <= 0) {
      hSetNotice('SHIELD DOWN / BREAK LINE OF SIGHT TO RECHARGE', 3);
      audio.play('shield');
      hBurst(world.p.x, world.p.y, '#a8e5ff', 1);
    }
  }
  world.p.hHP = Math.max(0, world.p.hHP - amount);
  audio.play('hit');
  if (settings.fx) world.state.shake = Math.max(world.state.shake, 2.5);
  if (world.p.hHP <= 0) {
    world.p.invuln = 0;
    world.p.hDying = true;
    hitPlayerLocal(amount);
    world.p.hDying = false;
    world.p.hHP = dv('halo.health');
    world.p.hShield = dv('halo.shield');
    world.p.hHitT = 0;
    for (const gun of world.p.hGuns) {
      gun.level = 1;
      gun.ammo = hMagazine(gun);
      gun.reload = gun.heat = gun.lock = gun.burst = gun.charge = gun.fireT = 0;
    }
    world.p.hGrenades = world.p.hGrenades.map((n) => Math.max(1, n));
  }
  return true;
}
function hEmit(e, a, kind = 'plasma', speed = 240, damage = 16) {
  if (!dv('enemy.fire') || world.enemyBullets.length >= 175) return;
  speed *= dv('halo.enemyShotSpeed') * dv('enemy.bulletSpeed') * dv('enemy.' + e.type + '.bulletSpeed', 1);
  world.enemyBullets.push({
    x: e.x + Math.cos(a) * (e.r + 3),
    y: e.y + Math.sin(a) * (e.r + 3),
    px: e.x,
    py: e.y,
    vx: Math.cos(a) * speed,
    vy: Math.sin(a) * speed,
    angle: a,
    type: 'hEnemy',
    hKind: kind,
    damage,
    t: 4,
    r: kind === 'fuel' ? 7 : kind === 'beam' ? 3 : 4,
    dead: false,
    hSpeed: speed,
    owner: -1,
  });
  hBurst(
    e.x + Math.cos(a) * e.r,
    e.y + Math.sin(a) * e.r,
    kind === 'needle' ? '#f89be9' : kind === 'fuel' ? '#a7fd7c' : '#6cdfff',
    0.18,
    false,
  );
}
function hAttackStart(e, action, seconds, angle) {
  e.hAction = action;
  e.hTimer = seconds;
  e.hAim = angle;
  e.aim = angle;
  e.hReveal = Math.max(e.hReveal, seconds + 0.5);
  if (['snipe', 'fuel', 'lunge'].includes(action)) audio.play('warning');
}
function hTurn(e, angle, rate, dt) {
  const diff = Math.atan2(Math.sin(angle - e.aim), Math.cos(angle - e.aim));
  e.aim += clamp(diff, -rate * dt, rate * dt);
}
function hRetreat(e, q) {
  let best = null,
    cost = Infinity;
  for (const b of hState().cover) {
    const n = norm(b.x - q.x, b.y - q.y),
      v = hSafe(b.x + n.x * (b.w / 2 + e.r + 21), b.y + n.y * (b.h / 2 + e.r + 21), e.r);
    const c = dist(e, v) + (hBlock(q, v) ? 0 : 300);
    if (c < cost) {
      cost = c;
      best = v;
    }
  }
  return best || hSafe(e.x + (e.x - q.x) * 0.5, e.y + (e.y - q.y) * 0.5, e.r);
}
function hEnemyUpdate(e, dt) {
  const h = hState();
  if (!h || h.stage === 'clear' || e.spawn > 0 || h.ready > 0) return;
  const live = hLivingCached();
  if (!live.length) return;
  const q = live.reduce((a, b) => (dist(e, a) < dist(e, b) ? a : b), live[0]);
  for (const k of ['hStun', 'hFear', 'hReveal', 'hRegenT', 'hNailT', 'hDodgeCD', 'hRecover', 'hPhaseT'])
    e[k] = Math.max(0, (e[k] || 0) - dt);
  e.hAge += dt;
  if (e.hNailT <= 0) e.hNails = 0;
  if (e.hPhaseT > 0) return;
  if (H_SHIELD_TYPES.has(e.type) && e.hRegenT <= 0 && dv('halo.enemyRegen'))
    e.hShield = Math.min(e.hShieldMax, e.hShield + dv('halo.enemyShieldRate') * dt);
  if (e.hStun > 0) return;
  const angle = Math.atan2(q.y - e.y, q.x - e.x),
    distance = dist(e, q),
    visible = !hBlock(e, q, 2),
    fireFactor =
      dv('enemy.frequency') *
      dv('enemy.' + e.type + '.frequency', 1) *
      dv('halo.fireRate') *
      (e.hEnraged ? 1.45 : 1);
  e.shootT -= dt * fireFactor;
  e.hGrenadeT -= dt * fireFactor;
  if (e.hBurst > 0) {
    e.hBurstT -= dt;
    if (e.hBurstT <= 0) {
      if (visible)
        hEmit(
          e,
          e.hAim + rnd(-0.045, 0.045),
          e.type === 'hGrunt' && e.seed > 3 ? 'needle' : 'plasma',
          e.type === 'hGrunt' ? 200 : 260,
          e.type === 'hZealot' ? 19 : 15,
        );
      e.hBurst--;
      e.hBurstT = 0.15;
    }
  }
  if (e.hAction === 'dash') {
    const before = { x: e.x, y: e.y },
      speed = dv('halo.swordDash') * (e.type === 'hHunter' ? 0.7 : 1);
    hMove(e, Math.cos(e.hAim) * speed * dt, Math.sin(e.hAim) * speed * dt);
    e.hTimer -= dt;
    if (e.hTimer <= 0 || dist(e, before) < speed * dt * 0.35) {
      e.hAction = 'recover';
      e.hRecover = e.type === 'hHunter' ? 1.5 : 1.05;
      e.shootT = e.type === 'hZealot' && e.hPhase === 3 ? 1.3 : 2.7;
      hBurst(e.x, e.y, e.type === 'hHunter' ? '#efbe74' : '#a3eaff', 0.5);
    }
    for (const target of live)
      if (dist(e, target) < e.r + target.r + 6) {
        if (coop.running) coopWith(target, () => hitPlayer(e.type === 'hHunter' ? 40 : 34));
        else hitPlayer(e.type === 'hHunter' ? 40 : 34);
      }
    return;
  }
  if (e.hTimer > 0 && ['snipe', 'fuel', 'lunge', 'volley'].includes(e.hAction)) {
    if (e.hAction === 'snipe' && e.hTimer > 0.3) {
      hTurn(e, angle, 2.5, dt);
      e.hAim = e.aim;
    }
    e.hTimer -= dt;
    if (e.hTimer <= 0) {
      const action = e.hAction;
      e.hAction = 'advance';
      if (action === 'snipe') {
        if (visible) hEmit(e, e.hAim, 'beam', dv('halo.sniperSpeed'), 38);
        e.shootT = dv('halo.sniperGap');
        e.hRecover = 0.4;
      }
      if (action === 'fuel') {
        hEmit(e, e.hAim, 'fuel', 185, 30);
        e.shootT = dv('halo.hunterGap');
        e.hRecover = 1.3;
      }
      if (action === 'lunge') {
        e.hAction = 'dash';
        e.hTimer = e.type === 'hHunter' ? 0.55 : 0.46;
      }
      if (action === 'volley') {
        e.hBurst = e.type === 'hZealot' ? 5 : e.type === 'hGrunt' ? 2 : 3;
        e.hBurstT = 0;
        e.shootT = e.type === 'hGrunt' ? 3.8 : e.type === 'hJackal' ? 3.2 : 2.8;
      }
    }
    return;
  }
  if (e.hRecover > 0) {
    e.hAction = 'recover';
    return;
  }
  let dest = q,
    speed = e.speed,
    action = 'advance';
  if (e.hFear > 0) {
    const n = norm(e.x - q.x, e.y - q.y);
    dest = hSafe(e.x + n.x * 130, e.y + n.y * 130, e.r);
    speed *= 1.6;
    action = 'panic';
    e.hBurst = 0;
  } else if (
    (e.type === 'hElite' || e.type === 'hStalker') &&
    e.hShield < e.hShieldMax * 0.22 &&
    e.hRegenT > 0 &&
    dv('halo.eliteRetreat')
  ) {
    dest = hRetreat(e, q);
    speed *= 1.14;
    action = 'retreat';
  } else if (e.type === 'hHunter') {
    hTurn(e, angle, e.hEnraged ? 1.45 : 0.85, dt);
    if (e.shootT <= 0 && visible) {
      hAttackStart(e, distance < 185 ? 'lunge' : 'fuel', dv('halo.hunterWarning'), angle);
      return;
    }
    if (distance < 200) {
      dest = hSafe(e.x + Math.cos(angle + 1.1) * 50, e.y + Math.sin(angle + 1.1) * 50, e.r);
      speed *= 0.55;
    }
  } else if (e.type === 'hSniper') {
    if (distance < 260) {
      const n = norm(e.x - q.x, e.y - q.y);
      dest = hSafe(e.x + n.x * 120, e.y + n.y * 120, e.r);
    } else if (visible) {
      dest = e;
      speed = 0;
    }
    if (e.shootT <= 0 && visible) {
      hAttackStart(e, 'snipe', dv('halo.sniperWarning'), angle);
      return;
    }
  } else if (
    e.type === 'hStalker' ||
    (e.type === 'hZealot' && (e.hPhase === 3 || (Math.floor(e.hAge / 5) % 2 === 0 && distance < 300)))
  ) {
    if (e.shootT <= 0 && distance < 320 && visible) {
      hAttackStart(e, 'lunge', e.type === 'hZealot' ? 0.85 : 1, angle);
      return;
    }
    if (distance < 90) dest = hSafe(e.x + Math.cos(angle + 1.1) * 110, e.y + Math.sin(angle + 1.1) * 110, e.r);
  } else {
    const preferred = e.type === 'hGrunt' ? 170 : e.type === 'hJackal' ? 235 : 215;
    if (visible && distance < preferred + 70) {
      const sign = Math.sin(e.seed) > 0 ? 1 : -1,
        strafe = angle + sign * (distance < preferred ? 2.2 : 1.45);
      dest = hSafe(e.x + Math.cos(strafe) * 100, e.y + Math.sin(strafe) * 100, e.r);
      speed *= e.type === 'hJackal' ? 0.5 : 0.85;
      action = e.type === 'hElite' ? 'flank' : 'skirmish';
    }
    if (e.shootT <= 0 && visible && distance < 620) {
      hAttackStart(e, 'volley', e.type === 'hGrunt' ? 0.55 : 0.38, angle);
      return;
    }
  }
  if (
    action !== 'panic' &&
    action !== 'retreat' &&
    e.hGrenadeT <= 0 &&
    ['hElite', 'hZealot'].includes(e.type) &&
    distance < 390 &&
    visible &&
    dv('halo.enemyGrenades')
  ) {
    hThrowEnemyGrenade(e, q);
    e.hGrenadeT = 7 + simRandom() * 3;
  }
  if (H_SHIELD_TYPES.has(e.type) && e.hDodgeCD <= 0 && dv('halo.eliteDodge')) {
    let threat = h.grenades.find((g) => !g.hostile && dist(g, e) < 100 && g.t < 1.25);
    if (!threat) threat = hRecentThreat(e);
    if (threat) {
      const n = norm(e.x - threat.x, e.y - threat.y),
        sgn = Math.sin(e.seed) > 0 ? 1 : -1;
      e.hDashX = -n.y * sgn;
      e.hDashY = n.x * sgn;
      e.hDodgeCD = dv('halo.dodgeGap');
      e.hEvade = 0.25;
      e.hReveal = 0.5;
    }
  }
  if (e.hEvade > 0) {
    e.hEvade -= dt;
    hMove(e, e.hDashX * 260 * dt, e.hDashY * 260 * dt);
    e.hAction = 'evade';
    return;
  }
  e.hAction = action;
  const goal = hRoute(e, dest),
    d = dist(e, goal);
  if (d > 5) {
    const n = norm(goal.x - e.x, goal.y - e.y);
    let sx = 0,
      sy = 0;
    for (const other of nearby(e.x, e.y))
      if (other !== e && !other.dead) {
        const gap = dist(e, other),
          need = e.r + other.r + 5;
        if (gap > 0 && gap < need) {
          sx += ((e.x - other.x) / gap) * 24;
          sy += ((e.y - other.y) / gap) * 24;
        }
      }
    hMove(e, (n.x * speed + sx) * dt, (n.y * speed + sy) * dt);
  }
  if (e.type !== 'hHunter') hTurn(e, angle, e.type === 'hJackal' ? 1.8 : 5, dt);
  for (const target of live)
    if (dist(e, target) < e.r + target.r - 2) {
      if (coop.running) coopWith(target, () => hitPlayer(e.type === 'hHunter' ? 28 : 14));
      else hitPlayer(e.type === 'hHunter' ? 28 : 14);
    }
}
function hGun(q = world.p) {
  return q.hGuns?.[q.hSlot || 0];
}
function hWeaponValue(g, key, q = world.p) {
  const value = dv('halo.weapon.' + g.id + '.' + key, H_GUNS[g.id][key]),
    upgrade = hGunLevel(g, q) - 1;
  if (key === 'damage' && ['magnum', 'sniper', 'rocket', 'sword'].includes(g.id)) return value * (1 + 0.25 * upgrade);
  if (g.id === 'assault' && key === 'rate') return value / (1 + 0.15 * upgrade);
  if (g.id === 'assault' && key === 'spread') return value / (1 + 0.5 * upgrade);
  return value;
}
function hShot(q, gun, a, kind = null, damage = null) {
  const w = H_GUNS[gun.id],
    k = kind || w.kind,
    speed = hWeaponValue(gun, 'speed', q) * dv('halo.shotSpeed'),
    life = w.life,
    level = hGunLevel(gun, q);
  const bullet = {
    x: q.x + Math.cos(a) * 15,
    y: q.y + Math.sin(a) * 15,
    px: q.x,
    py: q.y,
    vx: Math.cos(a) * speed,
    vy: Math.sin(a) * speed,
    angle: a,
    t: life,
    r: k === 'rocket' ? 5 : k === 'overcharge' ? 7 : k === 'needle' ? 3 : 2,
    damage: (damage ?? hWeaponValue(gun, 'damage', q)) * (1 + bonusValue('damage', q)) * dv('player.damage'),
    type: 'hShot',
    hKind: k,
    hWeapon: gun.id,
    weaponLevel: level > 1 ? level : undefined,
    owner: q.pid ?? 0,
    dead: false,
    hitIds: new Set(),
    hSpeed: speed,
  };
  if (k === 'overcharge') {
    bullet.damage = 4 * (1 + 0.25 * (level - 1)) * (1 + bonusValue('damage', q)) * dv('player.damage');
    bullet.vx = Math.cos(a) * 350;
    bullet.vy = Math.sin(a) * 350;
    bullet.hSpeed = 350;
    bullet.t = 2;
  }
  world.bullets.push(bullet);
  world.state.shots++;
  recordBump('shots');
  q.hFlash = 0.055;
  if (world.bullets.length > ENTITY_CAPS.bullets) world.bullets.splice(0, world.bullets.length - ENTITY_CAPS.bullets);
}
function hSound(id, send = true) {
  if (send) coopEvent('hSound', { sound: id });
  if (!audio.ctx || settings.muted || world.state.mode === 'title') return;
  const t = audio.ctx.currentTime;
  switch (id) {
    case 'assault':
    case 'battle':
      audio.hiss(0.045, 0.1, 2200);
      audio.tone(105, 0.065, 'sawtooth', 0.09, 48);
      break;
    case 'magnum':
      audio.hiss(0.06, 0.13, 3300);
      audio.tone(190, 0.12, 'triangle', 0.13, 45);
      break;
    case 'needler':
      audio.tone(1500, 0.09, 'triangle', 0.09, 520);
      audio.tone(2650, 0.04, 'sine', 0.04, 1300);
      break;
    case 'plasmaPistol':
    case 'plasmaRifle':
      audio.tone(560, 0.14, 'sawtooth', 0.07, 190);
      audio.tone(980, 0.1, 'sine', 0.08, 390);
      break;
    case 'overcharge':
      audio.tone(320, 0.35, 'sawtooth', 0.1, 55);
      audio.tone(1500, 0.22, 'sine', 0.09, 180);
      audio.hiss(0.18, 0.09, 1800);
      break;
    case 'shotgun':
      audio.hiss(0.2, 0.2, 2200);
      audio.tone(90, 0.23, 'sawtooth', 0.14, 26);
      break;
    case 'sniper':
      audio.hiss(0.1, 0.13, 4900);
      audio.tone(240, 0.18, 'triangle', 0.12, 40);
      break;
    case 'rocket':
      audio.play('rocket');
      break;
    case 'sword':
    case 'melee':
      audio.hiss(0.15, 0.09, 3300);
      audio.tone(id === 'sword' ? 950 : 150, 0.18, 'triangle', 0.12, id === 'sword' ? 220 : 60);
      break;
    case 'reload':
      audio.hiss(0.035, 0.08, 2800);
      audio.tone(220, 0.05, 'square', 0.04, 120);
      audio.hiss(0.05, 0.07, 1300, t + 0.13);
      break;
  }
}
function hFire(a) {
  if (currentPerk() !== 'E') return hFireSingle(a);
  if (!world.p.hGuns) hPlayerInit(world.p);
  const selected = world.p.hSlot;
  try {
    for (let i = 0; i < world.p.hGuns.length; i++) {
      const gun = world.p.hGuns[i];
      if (gun.fireT > 0) continue;
      world.p.hSlot = i;
      world.p.fireT = 0;
      hFireSingle(a);
      gun.fireT = world.p.fireT;
    }
  } finally {
    world.p.hSlot = selected;
    hSyncFire();
  }
}
function hFireSingle(a) {
  const h = hState();
  if (!h || h.ready > 0 || h.stage === 'clear' || world.state.phase !== 'combat' || world.p.deadT > 0) return;
  if (!world.p.hGuns) hPlayerInit(world.p);
  const gun = hGun(),
    level = hGunLevel(gun);
  if (gun.burst > 0) return;
  if (gun.reload > 0 || gun.lock > 0 || world.p.hSwapCD > 0) return;
  if (gun.ammo <= 0 && !hInfiniteAmmo()) {
    hReload(world.p);
    return;
  }
  world.p.aim = a;
  if (gun.id === 'plasmaPistol') {
    gun.charge += 0.05;
    world.p.fireT = hFireInterval(0.05);
    if (gun.charge < hChargeTime(gun)) return;
    hShot(world.p, gun, a, 'overcharge');
    gun.charge = 0;
    if (!hInfiniteAmmo()) gun.ammo = Math.max(0, gun.ammo - 14);
    gun.heat += 0.34;
    world.p.fireT = hFireInterval(0.55);
    hSound('overcharge');
    return;
  }
  world.p.fireT = hFireInterval(hWeaponValue(gun, 'rate'));
  if (gun.id === 'battle') {
    gun.burst = 2 + level;
    gun.burstT = 0;
    return;
  }
  if (gun.id === 'sword') {
    hStrike(true);
    if (!hInfiniteAmmo()) gun.ammo = Math.max(0, gun.ammo - 7);
    return;
  }
  const count = gun.id === 'shotgun' ? 6 + 2 * level : gun.id === 'needler' ? level : 1;
  const spreadMax = hWeaponValue(gun, 'spread');
  for (let i = 0; i < count; i++) {
    const spread = gun.id === 'shotgun' ? (i - (count - 1) / 2) * 0.065 : rnd(-spreadMax, spreadMax);
    hShot(world.p, gun, a + spread);
  }
  if (!hInfiniteAmmo()) gun.ammo--;
  if (gun.id === 'plasmaRifle') {
    gun.heat = Math.min(1.2, gun.heat + 0.092 / (1 + 0.5 * (level - 1)));
    if (gun.heat >= 1) {
      gun.lock = dv('halo.overheatTime');
      hSetNotice('PLASMA RIFLE OVERHEATED / SWAP WEAPONS OR LET IT COOL', 2);
    }
  }
  hSound(gun.id);
}
function hReload(q = world.p, gun = hGun(q)) {
  if (!gun || gun.reload > 0 || q.hSwapCD > 0 || (hInfiniteAmmo(q) && gun.heat <= 0)) return false;
  if (gun.ammo >= hMagazine(gun, q) && gun.heat <= 0) return false;
  gun.charge = 0;
  gun.burst = 0;
  gun.reload = hWeaponValue(gun, 'reload', q) * dv('halo.reloadScale');
  if (gun.id.startsWith('plasma') || gun.id === 'sword') gun.lock = Math.max(gun.lock, gun.reload);
  hSound('reload');
  return true;
}
function hPlayerTick(dt, v) {
  if (!world.p.hGuns) hPlayerInit(world.p);
  for (const key of ['hHitT', 'hGrenadeCD', 'hMeleeCD', 'hSwapCD', 'hSwing', 'hFlash', 'hThrowCD'])
    world.p[key] = Math.max(0, (world.p[key] || 0) - dt);
  const h = hState(),
    bonus = h.relays.find((r) => r.id === 'shield')?.captured;
  if (world.p.hHitT <= 0 && world.p.deadT <= 0)
    world.p.hShield = Math.min(dv('halo.shield'), world.p.hShield + dv('halo.shieldRate') * (bonus ? 1.35 : 1) * dt);
  for (const gun of world.p.hGuns) {
    const before = gun.reload;
    gun.fireT = Math.max(0, (gun.fireT || 0) - dt);
    gun.reload = Math.max(0, gun.reload - dt);
    gun.lock = Math.max(0, gun.lock - dt);
    gun.heat = Math.max(0, gun.heat - dt * 0.23);
    if (before > 0 && gun.reload === 0) {
      gun.ammo = hMagazine(gun);
      gun.heat = 0;
      audio.play('power');
    }
  }
  for (const gun of currentPerk() === 'E' ? world.p.hGuns : [hGun()]) {
    if (gun.burst > 0) {
      gun.burstT -= dt;
      if (gun.burstT <= 0) {
        if (gun.ammo > 0 || hInfiniteAmmo()) {
          hShot(world.p, gun, world.p.aim + rnd(-0.009, 0.009));
          if (!hInfiniteAmmo()) gun.ammo--;
          hSound('battle');
        }
        gun.burst--;
        gun.burstT = hFireInterval(0.065);
      }
    }
    if (!v.firing && world.p.hFireHeld && gun.id === 'plasmaPistol' && gun.charge > 0) {
      if (
        (gun.ammo > 0 || hInfiniteAmmo()) &&
        gun.reload <= 0 &&
        gun.lock <= 0 &&
        h.ready <= 0 &&
        world.state.phase === 'combat'
      ) {
        hShot(world.p, gun, world.p.aim);
        if (!hInfiniteAmmo()) gun.ammo--;
        gun.fireT = hFireInterval(0.15);
        if (currentPerk() !== 'E') world.p.fireT = gun.fireT;
        hSound('plasmaPistol');
      }
      gun.charge = 0;
    }
    if (gun.ammo <= 0 && gun.reload <= 0 && !hInfiniteAmmo()) hReload(world.p, gun);
  }
  hSyncFire();
  world.p.hFireHeld = v.firing;
  if (h.ready <= 0 && world.state.phase === 'combat') {
    if (world.p.hPickupSpot && dist(world.p, world.p.hPickupSpot) > 62) world.p.hPickupSpot = null;
    const rack = hNearestRack();
    if (!world.p.hPickupSpot && rack && dist(world.p, rack) < 23 * (1 + bonusValue('magnet'))) {
      hAction('take');
      world.p.hPickupSpot = { x: rack.x, y: rack.y };
    }
  }
}
function hNearestRack(q = world.p) {
  return (
    hState()
      ?.racks.filter(
        (r) =>
          !r.locked &&
          r.t >= 0 &&
          dist(q, r) < dv('halo.pickupRange') * (1 + bonusValue('magnet', q)) &&
          !hBlock(q, r),
      )
      .sort((a, b) => dist(a, q) - dist(b, q))[0] || null
  );
}
function hAction(action) {
  if (arcadeInputBlocked() || world.p.rollT > 0) return false;
  const h = hState();
  if (!h || world.state.mode !== 'play' || world.state.lives <= 0 || world.p.deadT > 0 || world.state.phase === 'transition') return false;
  if (coop.running && coop.role === 'client') {
    coopAction('halo-' + action);
    return true;
  }
  if (!world.p.hGuns) hPlayerInit(world.p);
  if (action === 'perk') {
    return usePerkAction();
  }
  if (action === 'swap' || /^slot-[0-2]$/.test(action)) {
    const next = action === 'swap' ? (world.p.hSlot + 1) % world.p.hGuns.length : Number(action.slice(-1));
    if (next >= world.p.hGuns.length || next === world.p.hSlot || world.p.hSwapCD > 0) return false;
    if (currentPerk() !== 'E') {
      hGun().charge = 0;
      hGun().burst = 0;
    }
    world.p.hSlot = next;
    world.p.hSwapCD = 0.2;
    world.p.fireT = Math.max(world.p.fireT, 0.2);
    audio.play('power');
    return true;
  }
  if (action === 'reload') {
    let reloaded = false;
    for (const gun of currentPerk() === 'E' ? world.p.hGuns : [hGun()]) if (hReload(world.p, gun)) reloaded = true;
    return reloaded;
  }
  if (action === 'type') {
    world.p.hGrenadeKind = 1 - world.p.hGrenadeKind;
    audio.play('power');
    return true;
  }
  if (action === 'take') {
    const rack = hNearestRack();
    if (!rack) return false;
    const current = currentPerk() === 'E' ? world.p.hGuns.find((gun) => gun.id === rack.gun) : hGun();
    let equipped;
    if (current?.id === rack.gun) {
      if (currentPerk() === 'F') current.level = Math.min(3, (current.level || 1) + 1);
      current.ammo = hMagazine(current);
      current.reload = current.heat = current.lock = current.burst = current.charge = current.fireT = 0;
      equipped = current;
      if (currentPerk() === 'E' || currentPerk() === 'F') h.racks = h.racks.filter((item) => item !== rack);
    } else if (currentPerk() === 'E') {
      equipped = hNewGun(rack.gun);
      const removed = world.p.hGuns.length === 3 ? world.p.hGuns.shift() : null;
      world.p.hGuns.push(equipped);
      world.p.hSlot = world.p.hGuns.length - 1;
      if (removed) rack.gun = removed.id;
      else h.racks = h.racks.filter((item) => item !== rack);
    } else {
      equipped = hNewGun(rack.gun);
      rack.gun = current.id;
      world.p.hGuns[world.p.hSlot] = equipped;
    }
    world.p.hSwapCD = 0.3;
    world.p.fireT = 0.3;
    hSetNotice(
      'EQUIPPED / ' +
        H_GUNS[equipped.id].name +
        (currentPerk() === 'F'
          ? ' / LV ' + hGunLevel(equipped)
          : currentPerk() === 'E'
            ? ' / ' + world.p.hGuns.length + ' GUNS FIRING'
            : ''),
      2.3,
    );
    audio.play('power');
    return true;
  }
  if (h.ready > 0 || world.state.phase !== 'combat') return false;
  if (action === 'melee') {
    if (world.p.hMeleeCD > 0) return false;
    hStrike(false);
    return true;
  }
  if (action === 'grenade') {
    if (world.p.hGrenades[world.p.hGrenadeKind] <= 0 && world.p.hGrenades[1 - world.p.hGrenadeKind] > 0) world.p.hGrenadeKind = 1 - world.p.hGrenadeKind;
    if (world.p.hGrenadeCD > 0 || (world.p.hGrenades[world.p.hGrenadeKind] <= 0 && !dv('player.infiniteAbility'))) return false;
    if (!dv('player.infiniteAbility')) world.p.hGrenades[world.p.hGrenadeKind]--;
    world.p.hGrenadeCD = 0.65;
    hStat('grenades');
    const a = world.p.aim,
      speed = 310;
    h.grenades.push({
      id: ++world.uid,
      x: world.p.x + Math.cos(a) * 20,
      y: world.p.y + Math.sin(a) * 20,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      t: dv('halo.grenadeFuse'),
      age: 0,
      kind: world.p.hGrenadeKind ? 'sticky' : 'frag',
      hostile: false,
      owner: world.p.pid ?? 0,
      attach: 0,
      r: dv('halo.grenadeRadius'),
    });
    audio.play('rocket');
    return true;
  }
  return false;
}
function hStrike(sword = false) {
  world.p.hMeleeCD = sword ? 0.6 : dv('halo.meleeCooldown');
  world.p.hSwing = 0.22;
  world.p.hSwingAim = world.p.aim;
  const reach = sword ? dv('halo.swordReach') * (1 + 0.2 * (hGunLevel(hGun()) - 1)) : dv('halo.meleeReach'),
    power =
      (sword ? hWeaponValue(hGun(), 'damage') : dv('halo.meleeDamage')) *
      (1 + bonusValue('damage')) *
      dv('player.damage'),
    targets = [];
  for (const e of world.enemies) {
    if (e.dead || e.spawn > 0) continue;
    const a = Math.atan2(e.y - world.p.y, e.x - world.p.x),
      delta = Math.abs(Math.atan2(Math.sin(a - world.p.aim), Math.cos(a - world.p.aim)));
    if (dist(world.p, e) < reach + e.r && delta < (sword ? 0.7 : 0.95) && !hBlock(world.p, e, 3)) targets.push(e);
  }
  if (sword && targets.length) {
    targets.sort((a, b) => dist(a, world.p) - dist(b, world.p));
    const e = targets[0],
      n = norm(e.x - world.p.x, e.y - world.p.y),
      move = Math.min(32, Math.max(0, dist(e, world.p) - e.r - world.p.r - 5));
    hMove(world.p, n.x * move, n.y * move);
  }
  for (const e of targets) hDamage(e, power, sword ? 'sword' : 'melee', world.p.pid ?? 0, world.p);
  hBurst(world.p.x + Math.cos(world.p.aim) * 35, world.p.y + Math.sin(world.p.aim) * 35, sword ? '#bbf1ff' : '#e4eecf', 0.3);
  hSound(sword ? 'sword' : 'melee');
}
function hThrowEnemyGrenade(e, q) {
  const n = norm(q.x - e.x, q.y - e.y),
    distance = Math.min(300, dist(e, q));
  hState().grenades.push({
    id: ++world.uid,
    x: e.x + n.x * 20,
    y: e.y + n.y * 20,
    vx: n.x * distance * 0.85,
    vy: n.y * distance * 0.85,
    t: 2,
    age: 0,
    kind: 'sticky',
    hostile: true,
    owner: -1,
    attach: 0,
    r: 68,
  });
  e.hReveal = 1;
  hSetNotice('INCOMING PLASMA GRENADE / LEAVE THE MARKED AREA', 2);
}
function hBlast(x, y, r, damage, kind, owner = 0, selfDamage = true, hostile = false) {
  const color =
    kind === 'supercombine' ? '#f8a1e4' : kind === 'sticky' ? '#8ccfff' : kind === 'fuel' ? '#b7f886' : '#ffd49b';
  hBurst(x, y, color, 2);
  hRing(x, y, color, r, 0.45);
  if (settings.fx) world.state.shake = Math.max(world.state.shake, 4);
  audio.play('boom');
  if (!hostile) {
    for (const e of world.enemies.slice())
      if (!e.dead && dist({ x, y }, e) < r + e.r && !hBlock({ x, y }, e, 1))
        hDamage(e, damage * (1 - 0.35 * Math.min(1, dist({ x, y }, e) / r)), kind, owner, { x, y });
  }
  for (const m of hState().marines)
    if (!m.dead && dist({ x, y }, m) < r + m.r && !hBlock({ x, y }, m, 1)) hHitMarine(m);
  for (const q of hLiving()) {
    if (!hostile && (!selfDamage || (q.pid ?? 0) !== owner)) continue;
    if (dist({ x, y }, q) < r + q.r && !hBlock({ x, y }, q, 1)) {
      const hit = hostile ? damage : Math.min(40, damage);
      if (coop.running) coopWith(q, () => hitPlayer(hit));
      else hitPlayer(hit);
    }
  }
}
function hGrenadeStep(dt) {
  const h = hState();
  for (const g of h.grenades) {
    g.age += dt;
    g.t -= dt;
    if (g.attach) {
      const e = g.hostile
        ? hLiving().find((q) => (q.pid ?? 0) + 1 === g.attach)
        : world.enemies.find((e) => e.id === g.attach && !e.dead);
      if (e) {
        g.x = e.x;
        g.y = e.y;
      } else g.attach = 0;
    }
    if (!g.attach) {
      const before = { x: g.x, y: g.y };
      const tmp = { x: g.x, y: g.y, r: 5 };
      hMove(tmp, g.vx * dt, g.vy * dt);
      if (Math.abs(tmp.x - g.x) < Math.abs(g.vx * dt) * 0.4) g.vx *= -0.55;
      if (Math.abs(tmp.y - g.y) < Math.abs(g.vy * dt) * 0.4) g.vy *= -0.55;
      g.x = tmp.x;
      g.y = tmp.y;
      const drag = Math.exp(-1.25 * dt);
      g.vx *= drag;
      g.vy *= drag;
      if (g.kind === 'sticky' && g.age > 0.04) {
        const units = g.hostile ? hLiving() : world.enemies.filter((e) => !e.dead && e.spawn <= 0);
        for (const e of units)
          if (hSegmentHit({ px: before.x, py: before.y, x: g.x, y: g.y, r: 6 }, e) !== null) {
            g.x = e.x;
            g.y = e.y;
            g.attach = g.hostile ? (e.pid ?? 0) + 1 : e.id;
            g.t = Math.min(g.t, 1.05);
            g.vx = g.vy = 0;
            hSetNotice(
              g.hostile ? 'STUCK / SHIELD PROTECTION CAN BLOCK THE BLAST' : 'PLASMA STUCK / KEEP CLEAR OF THE BLAST',
              2,
            );
            break;
          }
      }
    }
    if (g.t <= 0)
      hBlast(
        g.x,
        g.y,
        g.r,
        g.hostile ? 36 : g.kind === 'sticky' ? dv('halo.stickyDamage') : dv('halo.fragDamage'),
        g.kind,
        g.owner,
        true,
        g.hostile,
      );
  }
  h.grenades = h.grenades.filter((g) => g.t > 0);
}
function hTrack(b, targets, dt, turn) {
  const a = Math.atan2(b.vy, b.vx);
  let target = null,
    score = Infinity;
  for (const e of targets) {
    if (e.dead || e.spawn > 0) continue;
    const d = dist(b, e),
      off = Math.atan2(Math.sin(Math.atan2(e.y - b.y, e.x - b.x) - a), Math.cos(Math.atan2(e.y - b.y, e.x - b.x) - a));
    if (d < 400 && Math.abs(off) < 1.15 && !hBlock(b, e) && d + Math.abs(off) * 70 < score) {
      target = e;
      score = d + Math.abs(off) * 70;
    }
  }
  if (!target) return;
  const want = Math.atan2(target.y - b.y, target.x - b.x),
    delta = Math.atan2(Math.sin(want - a), Math.cos(want - a)),
    heading = a + clamp(delta, -turn * dt, turn * dt),
    s = Math.hypot(b.vx, b.vy);
  b.vx = Math.cos(heading) * s;
  b.vy = Math.sin(heading) * s;
  b.angle = heading;
}
