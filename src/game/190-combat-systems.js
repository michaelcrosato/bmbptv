// Extra combat and reward systems. All timers use game time, so a pause stops them.
function pickHost(pool) {
  const options = HOST_POOLS[pool] || [pool];
  if (!world.hostDeck[pool]?.length) world.hostDeck[pool] = options.slice().sort(() => hostRandom() - 0.5);
  return world.hostDeck[pool].pop();
}
function hostLine(key, force = false) {
  if (!HOST_LINES[key] || world.state.mode !== 'play') return false;
  if (!force && (world.state.t - world.state.lastHost < 7 || world.state.t < world.state.hostQuiet)) return false;
  const accepted = audio.say(key, force);
  if (!accepted) {
    if (!settings.muted && settings.announcerVolume > 0 && audio.ctx) return false;
    world.state.quip = HOST_LINES[key];
    world.state.quipT = 4.4;
    world.state.caption = HOST_LINES[key];
    world.state.captionT = 4.4;
  }
  world.state.lastHost = world.state.t;
  return true;
}
function creditEnemy(e) {
  if (e.credited) return;
  e.credited = true;
  world.state.kills++;
  world.state.chain++;
  world.state.chainT = 2.4;
  if (!e.claimable) recordBump('kills', 1, recordPlayer(e.creditPid ?? world.p.pid ?? 0));
  if (world.state.mode === 'play')
    for (const q of coop.running ? coop.players.filter((q) => q.connected) : [world.p])
      if (q.record) q.record.stats.bestChain = Math.max(q.record.stats.bestChain, world.state.chain);
  if (world.circuit && world.state.mode === 'play') {
    const rec = roomRecord();
    rec.kills++;
    rec.chain = Math.max(rec.chain, world.state.chain);
    if (VEHICLE_TYPES.includes(e.type)) rec.vehicles++;
    if (e.type === 'helicopter') rec.air++;
    if (e.type.startsWith('z') && e.killedBy === 'fire') rec.fire++;
  }
  const old = world.state.mult;
  world.state.mult = Math.min(5, 1 + Math.floor(world.state.chain / 10));
  if (old !== world.state.mult && world.state.mode === 'play') {
    floatText('x' + world.state.mult + ' CASH', world.p.x, world.p.y - 44, C.gold, 2);
    audio.play('cash');
  }
  addScore(e.value * world.state.mult);
  if (world.state.mode === 'play' && world.state.kills % 11 === 0)
    hostLine(pickHost(e.type.startsWith('z') ? 'zombies' : 'streak'));
}
function rayCircle(x, y, dx, dy, cx, cy, r) {
  const ox = x - cx,
    oy = y - cy,
    b = ox * dx + oy * dy,
    c = ox * ox + oy * oy - r * r;
  if (c <= 0) return 0;
  const disc = b * b - c;
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  return t >= 0 ? t : null;
}
function rayWallDistance(x, y, dx, dy) {
  // World bounds stay the same when the camera zooms or turns.
  let d = Math.hypot(BOUNDS.r - BOUNDS.l, BOUNDS.b - BOUNDS.t);
  if (dx > 0.0001) d = Math.min(d, (BOUNDS.r - x) / dx);
  else if (dx < -0.0001) d = Math.min(d, (BOUNDS.l - x) / dx);
  if (dy > 0.0001) d = Math.min(d, (BOUNDS.b - y) / dy);
  else if (dy < -0.0001) d = Math.min(d, (BOUNDS.t - y) / dy);
  return Math.max(0, isX() ? xRaySurface(x, y, dx, dy, d, 2).t : isGauntlet() ? gRay(x, y, dx, dy, d) : d);
}
function boardVehicle(e) {
  if (e.dead || !e.claimable || world.p.vehicle || world.p.deadT > 0 || world.state.mode !== 'play') return false;
  e.dead = true;
  creditEnemy(e);
  world.p.vehicle = {
    type: e.type,
    hp: dv('vehicle.armor'),
    maxHp: dv('vehicle.armor'),
    ttl: dv('vehicle.time'),
    entryInvulnT: dv('vehicle.entryProtection'),
    entryInvulnMax: dv('vehicle.entryProtection'),
    vx: 0,
    vy: 0,
    heading: e.heading,
    aim: world.p.aim,
    x: e.x,
    y: e.y,
    walk: 0,
    flash: 0,
    hit: 0,
    shootT: 1,
  };
  world.p.x = clamp(e.x, BOUNDS.l, BOUNDS.r);
  world.p.y = clamp(e.y, BOUNDS.t, BOUNDS.b);
  world.p.r = 18;
  world.p.fireT = 0;
  recordBump('vehicles');
  audio.play('board');
  hostLine('boarded', true);
  spark(world.p.x, world.p.y, C.cyan, 25, 130);
  floatText(VEHICLE_STATS[e.type].label + ' / ' + world.p.vehicle.hp + ' ARMOR', world.p.x, world.p.y - 45, C.cyan, 1);
  updateHUD(true);
  return true;
}
function leaveVehicleLocal(destroyed = false) {
  if (!world.p.vehicle || world.state.mode !== 'play') return false;
  const old = world.p.vehicle;
  old.entryInvulnT = 0;
  world.p.vehicle = null;
  world.p.r = 10;
  world.p.fireT = 0.16;
  world.p.invuln = Math.max(world.p.invuln, destroyed ? 2 : 1.5);
  if (destroyed) {
    decal(world.p.x, world.p.y, 1);
    explode(world.p.x, world.p.y, 46);
    hostLine('vehicleLost', true);
    floatText('EJECTED / KEEP MOVING', world.p.x, world.p.y - 40, C.cyan, 1);
  } else {
    world.abandonedRides.push({
      ...old,
      x: world.p.x,
      y: world.p.y,
      room: world.circuit.current,
      claimable: false,
      hp: 0,
      maxHp: 1,
    });
    spark(world.p.x, world.p.y, C.cyan, 12, 90);
    floatText('ON FOOT / TIMER RUNS', world.p.x, world.p.y - 32, C.cyan, 1);
    audio.play('click');
  }
  updateHUD(true);
  return true;
}
const GIFT_CHOICE_SECONDS = 10;
function offerSponsorGifts() {
  world.sponsorGifts = [];
  world.state.giftChosen = false;
  for (const q of coop.running ? coop.players : [world.p]) {
    const pool = Object.keys(BOOSTS);
    for (let index = 0; index < 3; index++) {
      const type = pool.splice(Math.floor(simRandom() * pool.length), 1)[0];
      world.sponsorGifts.push({
        type,
        tier: rollBonusTier(bonusValue('luck', q)),
        owner: q.pid ?? 0,
        index,
        x: 480,
        y: 280,
        bob: rnd(0, TAU),
        lock: 0.9,
        sponsor: SPONSORS[world.state.round % SPONSORS.length],
      });
    }
  }
  layoutSponsorGifts();
  world.state.giftChoiceLeft = GIFT_CHOICE_SECONDS;
}
function chooseSponsorGift(gift) {
  if (
    (coop.running && coop.role === 'client') ||
    world.state.phase !== 'intermission' ||
    world.state.giftChosen ||
    !world.sponsorGifts.includes(gift) ||
    gift.owner !== (world.p.pid ?? 0) ||
    gift.lock > 0
  )
    return false;
  const delta = grantGiftStat(gift.type, gift.tier);
  world.state.prizes++;
  recordBump('gifts');
  if (gift.type === 'ammo' || gift.type === 'specialization')
    extendWeaponGift(world.p, world.p, false, delta, gift.type);
  // Consume only this contestant's choices before another collision or timeout.
  world.sponsorGifts = world.sponsorGifts.filter((item) => item.owner !== gift.owner);
  spark(gift.x, gift.y, BONUS_TIERS[gift.tier - 1].color, 28, 150);
  const label = 'TIER ' + gift.tier + ' / ' + giftDetail(gift.type, world.p, gift.tier);
  if (!coop.running || world.p.pid === coop.myId) announce(label, 'Your bonus lasts for this run.', '', 2.6);
  else coopEvent('notice', { text: world.p.name + ' / ' + label });
  audio.say('powerup', true);
  audio.play('power');
  audio.crowd();
  if (!world.sponsorGifts.length) {
    world.state.giftChosen = true;
    roomRecord().gift = true;
    setPhase(SECRETS[world.circuit.current] ? 'secretExit' : 'exit');
    world.state.phaseT = 0;
    world.circuit.doorLock = 0.6;
  }
  refreshBoostPanel();
  updateHUD(true);
  return true;
}
function bonusRows(q = world.p) {
  return Object.keys(BOOSTS)
    .map(
      (k) =>
        '<div class="boost-row"><span>' +
        BOOSTS[k].stat +
        '</span><strong>' +
        bonusText(k, bonusValue(k, q)) +
        '</strong></div>',
    )
    .join('');
}
function refreshBonusHUD() {
  const q = coop.running ? coopLocal() : world.p;
  hudText('hudBonusSummary', 'BONUSES · ' + (q.bonusCount || 0));
  hudHTML('hudBonusTotals', bonusRows(q));
}
function refreshBoostPanel() {
  $('runBoosts').innerHTML =
    '<h3>' +
    escapeHTML(
      startingPerksEnabled() ? STARTING_PERKS[world.state.perk]?.name || 'LOADOUT' : 'STARTING PERKS DISABLED',
    ) +
    '</h3>' +
    (!startingPerksEnabled() ? '<p>Themed room: use its room action. Earned sponsor stats stay active.</p>' : '') +
    '<p>' +
    escapeHTML(
      isHalo() && world.p.hGuns
        ? world.p.hGuns
            .map(
              (gun) =>
                H_GUNS[gun.id].name +
                (currentPerk() === 'F' ? ' LV ' + hGunLevel(gun) : '') +
                (hInfiniteAmmo() ? ' ∞' : ' / ' + gun.ammo + ' rounds'),
            )
            .join(' + ')
        : specialWeaponLabel(),
    ) +
    '</p><h3>YOUR BONUSES · ' +
    (world.p.bonusCount || 0) +
    (currentPerk() === 'G' ? ' · NEXT GIFT ×2' : '') +
    '</h3>' +
    bonusRows() +
    '<p>Bonuses stay through lives and continues. A new run resets them.</p>' +
    (world.p.vehicle
      ? '<p>' +
        VEHICLE_STATS[world.p.vehicle.type].label +
        ' · ' +
        world.p.vehicle.hp +
        ' armor hit left · ' +
        Math.ceil(world.p.vehicle.ttl) +
        ' seconds. E or B to leave.</p>'
      : '');
}
function updateExpansionLocal(dt) {
  world.state.quipT = Math.max(0, world.state.quipT - dt);
  for (const gift of world.sponsorGifts) {
    gift.lock = Math.max(0, gift.lock - dt);
    if (gift.lock <= 0) {
      const collector = coop.running
        ? coopLiving().find((q) => q.pid === gift.owner && dist(gift, q) < 25)
        : world.p.deadT <= 0 && dist(gift, world.p) < 25
          ? world.p
          : null;
      if (collector) {
        if (coop.running) coopWith(collector, () => chooseSponsorGift(gift));
        else chooseSponsorGift(gift);
        break;
      }
    }
  }
  for (const q of world.flames) {
    q.t -= dt;
    const ox = q.x,
      oy = q.y;
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    if ((isGauntlet() && !gVisible({ x: ox, y: oy }, q)) || (isX() && !xVisible({ x: ox, y: oy }, q))) q.t = 0;
    q.vx *= 0.99;
    q.vy *= 0.99;
  }
  world.flames = world.flames.filter((q) => q.t > 0 && q.x > 56 && q.x < 904 && q.y > 63 && q.y < 493);
  for (const q of world.shotLines) q.t -= dt;
  world.shotLines = world.shotLines.filter((q) => q.t > 0);
  if (world.p.vehicle) {
    world.p.vehicle.flash = Math.max(0, world.p.vehicle.flash - dt);
    world.p.vehicle.hit = Math.max(0, world.p.vehicle.hit - dt);
    if (!dv('vehicle.freezeTimer')) world.p.vehicle.ttl = Math.max(0, world.p.vehicle.ttl - dt);
    if (world.p.vehicle.ttl <= 0) leaveVehicle(true);
  }
  for (const ride of world.abandonedRides) {
    if (!dv('vehicle.freezeTimer')) ride.ttl -= dt;
    if (ride.ttl <= 0 && ride.room === world.circuit.current) {
      explode(ride.x, ride.y, 46);
      decal(ride.x, ride.y, 1);
    }
  }
  world.abandonedRides = world.abandonedRides.filter((v) => v.ttl > 0);
}

function emitBullet(x, y, a, speed = 150, type = 'normal', source = 'house') {
  if (
    !dv('enemy.fire') ||
    (source === 'house' && !dv('boss.attacks')) ||
    world.enemyBullets.length >= ENTITY_CAPS.enemyBullets
  )
    return;
  speed *=
    dv('enemy.bulletSpeed') * (source === 'house' ? dv('boss.bulletSpeed') : dv('enemy.' + source + '.bulletSpeed', 1));
  world.enemyBullets.push({
    x,
    y,
    vx: Math.cos(a) * speed,
    vy: Math.sin(a) * speed,
    t: 7,
    r: type === 'big' ? 6 : 4,
    type,
    dead: false,
  });
}
function updatePlayerLocal(dt, demo = false) {
  if (!demo && world.state.lives <= 0) return;
  updateTimedProtection(dt);
  world.p.fireT = Math.max(0, world.p.fireT - dt);
  world.p.invuln = Math.max(0, world.p.invuln - dt);
  world.p.shield = Math.max(0, world.p.shield - dt);
  tickSpecialWeapons(dt);
  if (world.p.deadT > 0) {
    world.p.deadT -= dt;
    if (world.p.deadT <= 0 && world.state.lives > 0) {
      let safe = { x: 480, y: 350 },
        rating = -1;
      for (const spot of (isGauntlet()
        ? [
            { x: 480, y: 420 },
            { x: 100, y: 350 },
            { x: 860, y: 350 },
            { x: 240, y: 350 },
            { x: 720, y: 350 },
          ]
        : [
            { x: 480, y: 380 },
            { x: 220, y: 290 },
            { x: 740, y: 290 },
            { x: 480, y: 170 },
            { x: 480, y: 435 },
          ]
      ).map(AP)) {
        let near = 400;
        for (const e of world.enemies) near = Math.min(near, dist(spot, e));
        if (world.boss && !world.boss.dead) near = Math.min(near, dist(spot, world.boss) - world.boss.r);
        if (near > rating) {
          rating = near;
          safe = spot;
        }
      }
      if (isGauntlet()) safe = gSafe(safe.x, safe.y, world.p.r);
      if (isHalo()) safe = hSafe(safe.x, safe.y, world.p.r);
      world.p.x = safe.x;
      world.p.y = safe.y;
      if (isX()) xRescuePlayer(world.p);
      grantInvulnerability();
      spark(world.p.x, world.p.y, C.gold, 22, 130);
    }
    return;
  }
  if (demo) {
    world.p.x = 480 + Math.sin(world.state.t * 0.65) * 250;
    world.p.y = 287 + Math.sin(world.state.t * 0.97) * 118;
    world.p.walk += dt * 10;
    world.p.moving = true;
    let target = null,
      near = Infinity;
    for (const e of world.enemies) {
      const d = dist(e, world.p);
      if (d < near) {
        near = d;
        target = e;
      }
    }
    if (target) firePlayer(aimFromPlayer(target.x, target.y), true);
    world.p.invuln = 999;
    return;
  }
  recordAlive(dt);
  const v = inputVector();
  world.p.aim = v.angle;
  if (world.p.rollT > 0) v.firing = false;
  if (isPaint()) inkPlayerTick(dt, v);
  if (isHalo()) hPlayerTick(dt, v);
  recordBump(
    'distance',
    coop.running && coop.role === 'host' && world.p.pid !== 0 ? coopMoveHost(dt, v) : stepPlayerMovement(dt, v),
  );
  if (v.firing && FIRING_PHASES.includes(world.state.phase)) firePlayer(v.angle);
}
