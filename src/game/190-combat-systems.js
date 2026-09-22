// Extra combat and reward systems. All timers use game time, so a pause stops them.
function pickHost(pool) {
  const options = HOST_POOLS[pool] || [pool];
  if (!hostDeck[pool]?.length) hostDeck[pool] = options.slice().sort(() => Math.random() - 0.5);
  return hostDeck[pool].pop();
}
function hostLine(key, force = false) {
  if (!HOST_LINES[key] || state.mode !== 'play') return false;
  if (!force && (state.t - state.lastHost < 7 || state.t < state.hostQuiet)) return false;
  const accepted = audio.say(key, force);
  if (!accepted) {
    if (!muted && announcerVolume > 0 && audio.ctx) return false;
    state.quip = HOST_LINES[key];
    state.quipT = 4.4;
    state.caption = HOST_LINES[key];
    state.captionT = 4.4;
  }
  state.lastHost = state.t;
  return true;
}
function creditEnemy(e) {
  if (e.credited) return;
  e.credited = true;
  state.kills++;
  state.chain++;
  state.chainT = 2.4;
  if (!e.claimable) recordBump('kills', 1, recordPlayer(e.creditPid ?? p.pid ?? 0));
  if (state.mode === 'play')
    for (const q of coop.running ? coop.players.filter((q) => q.connected) : [p])
      if (q.record) q.record.stats.bestChain = Math.max(q.record.stats.bestChain, state.chain);
  if (circuit && state.mode === 'play') {
    const rec = roomRecord();
    rec.kills++;
    rec.chain = Math.max(rec.chain, state.chain);
    if (VEHICLE_TYPES.includes(e.type)) rec.vehicles++;
    if (e.type === 'helicopter') rec.air++;
    if (e.type.startsWith('z') && e.killedBy === 'fire') rec.fire++;
  }
  const old = state.mult;
  state.mult = Math.min(5, 1 + Math.floor(state.chain / 10));
  if (old !== state.mult && state.mode === 'play') {
    floatText('x' + state.mult + ' CASH', p.x, p.y - 44, C.gold, 2);
    audio.play('cash');
  }
  addScore(e.value * state.mult);
  if (state.mode === 'play' && state.kills % 11 === 0)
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
  if (e.dead || !e.claimable || p.vehicle || p.deadT > 0 || state.mode !== 'play') return false;
  e.dead = true;
  creditEnemy(e);
  p.vehicle = {
    type: e.type,
    hp: dv('vehicle.armor', 1),
    maxHp: dv('vehicle.armor', 1),
    ttl: dv('vehicle.time', 60),
    entryInvulnT: dv('vehicle.entryProtection', VEHICLE_ENTRY_PROTECTION_SECONDS),
    entryInvulnMax: dv('vehicle.entryProtection', VEHICLE_ENTRY_PROTECTION_SECONDS),
    vx: 0,
    vy: 0,
    heading: e.heading,
    aim: p.aim,
    x: e.x,
    y: e.y,
    walk: 0,
    flash: 0,
    hit: 0,
    shootT: 1,
  };
  p.x = clamp(e.x, BOUNDS.l, BOUNDS.r);
  p.y = clamp(e.y, BOUNDS.t, BOUNDS.b);
  p.r = 18;
  p.fireT = 0;
  recordBump('vehicles');
  audio.play('board');
  hostLine('boarded', true);
  spark(p.x, p.y, C.cyan, 25, 130);
  floatText(VEHICLE_STATS[e.type].label + ' / ' + p.vehicle.hp + ' ARMOR', p.x, p.y - 45, C.cyan, 1);
  updateHUD(true);
  return true;
}
function leaveVehicleLocal(destroyed = false) {
  if (!p.vehicle || state.mode !== 'play') return false;
  const old = p.vehicle;
  old.entryInvulnT = 0;
  p.vehicle = null;
  p.r = 10;
  p.fireT = 0.16;
  p.invuln = Math.max(p.invuln, destroyed ? 2 : 1.5);
  if (destroyed) {
    decal(p.x, p.y, 1);
    explode(p.x, p.y, 46);
    hostLine('vehicleLost', true);
    floatText('EJECTED / KEEP MOVING', p.x, p.y - 40, C.cyan, 1);
  } else {
    abandonedRides.push({ ...old, x: p.x, y: p.y, room: circuit.current, claimable: false, hp: 0, maxHp: 1 });
    spark(p.x, p.y, C.cyan, 12, 90);
    floatText('ON FOOT / TIMER RUNS', p.x, p.y - 32, C.cyan, 1);
    audio.play('click');
  }
  updateHUD(true);
  return true;
}
const GIFT_CHOICE_SECONDS = 10;
function offerSponsorGifts() {
  sponsorGifts = [];
  state.giftChosen = false;
  for (const q of coop.running ? coop.players : [p]) {
    const pool = Object.keys(BOOSTS);
    for (let index = 0; index < 3; index++) {
      const type = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
      sponsorGifts.push({
        type,
        tier: rollBonusTier(bonusValue('luck', q)),
        owner: q.pid ?? 0,
        index,
        x: 480,
        y: 280,
        bob: rnd(0, TAU),
        lock: 0.9,
        sponsor: SPONSORS[state.round % SPONSORS.length],
      });
    }
  }
  layoutSponsorGifts();
  state.giftChoiceLeft = GIFT_CHOICE_SECONDS;
}
function chooseSponsorGift(gift) {
  if (
    (coop.running && coop.role === 'client') ||
    state.phase !== 'intermission' ||
    state.giftChosen ||
    !sponsorGifts.includes(gift) ||
    gift.owner !== (p.pid ?? 0) ||
    gift.lock > 0
  )
    return false;
  const delta = grantGiftStat(gift.type, gift.tier);
  state.prizes++;
  recordBump('gifts');
  if (gift.type === 'ammo' || gift.type === 'specialization') extendWeaponGift(p, p, false, delta, gift.type);
  // Consume only this contestant's choices before another collision or timeout.
  sponsorGifts = sponsorGifts.filter((item) => item.owner !== gift.owner);
  spark(gift.x, gift.y, BONUS_TIERS[gift.tier - 1].color, 28, 150);
  const label = 'TIER ' + gift.tier + ' / ' + giftDetail(gift.type, p, gift.tier);
  if (!coop.running || p.pid === coop.myId) announce(label, 'Your bonus lasts for this run.', '', 2.6);
  else coopEvent('notice', { text: p.name + ' / ' + label });
  audio.say('powerup', true);
  audio.play('power');
  audio.crowd();
  if (!sponsorGifts.length) {
    state.giftChosen = true;
    roomRecord().gift = true;
    state.phase = SECRETS[circuit.current] ? 'secretExit' : 'exit';
    state.phaseT = 0;
    circuit.doorLock = 0.6;
  }
  refreshBoostPanel();
  updateHUD(true);
  return true;
}
function bonusRows(q = p) {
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
  const q = coop.running ? coopLocal() : p;
  hudText('hudBonusSummary', 'BONUSES · ' + (q.bonusCount || 0));
  hudHTML('hudBonusTotals', bonusRows(q));
}
function refreshBoostPanel() {
  $('runBoosts').innerHTML =
    '<h3>' +
    escapeHTML(startingPerksEnabled() ? STARTING_PERKS[state.perk]?.name || 'LOADOUT' : 'STARTING PERKS DISABLED') +
    '</h3>' +
    (!startingPerksEnabled() ? '<p>Themed room: use its room action. Earned sponsor stats stay active.</p>' : '') +
    '<p>' +
    escapeHTML(
      isHalo() && p.hGuns
        ? p.hGuns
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
    (p.bonusCount || 0) +
    (currentPerk() === 'G' ? ' · NEXT GIFT ×2' : '') +
    '</h3>' +
    bonusRows() +
    '<p>Bonuses stay through lives and continues. A new run resets them.</p>' +
    (p.vehicle
      ? '<p>' +
        VEHICLE_STATS[p.vehicle.type].label +
        ' · ' +
        p.vehicle.hp +
        ' armor hit left · ' +
        Math.ceil(p.vehicle.ttl) +
        ' seconds. E or B to leave.</p>'
      : '');
}
function updateExpansionLocal(dt) {
  state.quipT = Math.max(0, state.quipT - dt);
  for (const gift of sponsorGifts) {
    gift.lock = Math.max(0, gift.lock - dt);
    if (gift.lock <= 0) {
      const collector = coop.running
        ? coopLiving().find((q) => q.pid === gift.owner && dist(gift, q) < 25)
        : p.deadT <= 0 && dist(gift, p) < 25
          ? p
          : null;
      if (collector) {
        if (coop.running) coopWith(collector, () => chooseSponsorGift(gift));
        else chooseSponsorGift(gift);
        break;
      }
    }
  }
  for (const q of flames) {
    q.t -= dt;
    const ox = q.x,
      oy = q.y;
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    if ((isGauntlet() && !gVisible({ x: ox, y: oy }, q)) || (isX() && !xVisible({ x: ox, y: oy }, q))) q.t = 0;
    q.vx *= 0.99;
    q.vy *= 0.99;
  }
  flames = flames.filter((q) => q.t > 0 && q.x > 56 && q.x < 904 && q.y > 63 && q.y < 493);
  for (const q of shotLines) q.t -= dt;
  shotLines = shotLines.filter((q) => q.t > 0);
  if (p.vehicle) {
    p.vehicle.flash = Math.max(0, p.vehicle.flash - dt);
    p.vehicle.hit = Math.max(0, p.vehicle.hit - dt);
    if (!dv('vehicle.freezeTimer', false)) p.vehicle.ttl = Math.max(0, p.vehicle.ttl - dt);
    if (p.vehicle.ttl <= 0) leaveVehicle(true);
  }
  for (const ride of abandonedRides) {
    if (!dv('vehicle.freezeTimer', false)) ride.ttl -= dt;
    if (ride.ttl <= 0 && ride.room === circuit.current) {
      explode(ride.x, ride.y, 46);
      decal(ride.x, ride.y, 1);
    }
  }
  abandonedRides = abandonedRides.filter((v) => v.ttl > 0);
}

function emitBullet(x, y, a, speed = 150, type = 'normal', source = 'house') {
  if (!dv('enemy.fire', true) || (source === 'house' && !dv('boss.attacks', true)) || enemyBullets.length > 190) return;
  speed *=
    dv('enemy.bulletSpeed', 1) *
    (source === 'house' ? dv('boss.bulletSpeed', 1) : dv('enemy.' + source + '.bulletSpeed', 1));
  enemyBullets.push({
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
  if (!demo && state.lives <= 0) return;
  updateTimedProtection(dt);
  p.fireT = Math.max(0, p.fireT - dt);
  p.invuln = Math.max(0, p.invuln - dt);
  p.shield = Math.max(0, p.shield - dt);
  tickSpecialWeapons(dt);
  if (p.deadT > 0) {
    p.deadT -= dt;
    if (p.deadT <= 0 && state.lives > 0) {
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
        for (const e of enemies) near = Math.min(near, dist(spot, e));
        if (boss && !boss.dead) near = Math.min(near, dist(spot, boss) - boss.r);
        if (near > rating) {
          rating = near;
          safe = spot;
        }
      }
      if (isGauntlet()) safe = gSafe(safe.x, safe.y, p.r);
      if (isHalo()) safe = hSafe(safe.x, safe.y, p.r);
      p.x = safe.x;
      p.y = safe.y;
      if (isX()) xRescuePlayer(p);
      grantInvulnerability();
      spark(p.x, p.y, C.gold, 22, 130);
    }
    return;
  }
  if (demo) {
    p.x = 480 + Math.sin(state.t * 0.65) * 250;
    p.y = 287 + Math.sin(state.t * 0.97) * 118;
    p.walk += dt * 10;
    p.moving = true;
    let target = null,
      near = Infinity;
    for (const e of enemies) {
      const d = dist(e, p);
      if (d < near) {
        near = d;
        target = e;
      }
    }
    if (target) firePlayer(aimFromPlayer(target.x, target.y), true);
    p.invuln = 999;
    return;
  }
  recordAlive(dt);
  const v = inputVector();
  p.aim = v.angle;
  if (p.rollT > 0) v.firing = false;
  if (isPaint()) inkPlayerTick(dt, v);
  if (isHalo()) hPlayerTick(dt, v);
  recordBump(
    'distance',
    coop.running && coop.role === 'host' && p.pid !== 0 ? coopMoveHost(dt, v) : stepPlayerMovement(dt, v),
  );
  if (v.firing && ['combat', 'boss', 'intro', 'bossIntro'].includes(state.phase)) firePlayer(v.angle);
}
