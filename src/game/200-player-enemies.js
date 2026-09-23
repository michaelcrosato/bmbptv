// Authoritative movement and guest replay share the same integrator and collisions.
// Records, weapons, damage, pickups and room actions remain with the host callers.
function stepPlayerMovement(dt, v, { worldEffects = true } = {}) {
  world.p.aim = v.angle;
  let dx, dy;
  if (world.p.vehicle) {
    const vehicle = world.p.vehicle,
      speed = dv('vehicle.' + vehicle.type + '.drive', VEHICLE_STATS[vehicle.type].drive);
    if (vehicle.type === 'helicopter') {
      const tx = v.mx * speed,
        ty = v.my * speed,
        ax = tx - vehicle.vx,
        ay = ty - vehicle.vy,
        d = Math.hypot(ax, ay),
        limit = (Math.hypot(v.mx, v.my) > 0.04 ? 720 : 900) * dt;
      if (d <= limit) {
        vehicle.vx = tx;
        vehicle.vy = ty;
      } else {
        vehicle.vx += (ax / d) * limit;
        vehicle.vy += (ay / d) * limit;
      }
      dx = vehicle.vx * dt;
      dy = vehicle.vy * dt;
    } else {
      vehicle.vx = v.mx * speed;
      vehicle.vy = v.my * speed;
      dx = vehicle.vx * dt;
      dy = vehicle.vy * dt;
    }
  } else {
    const speed =
      (world.state.phase === 'bonus' || world.state.phase === 'secretBonus' ? 280 : dv('player.speed', world.p.speed)) *
      (1 + bonusValue('speed')) *
      (isGauntlet() ? gHero().speed : 1);
    if (isX()) ({ dx, dy } = xMotion(v, speed, dt));
    else {
      dx = v.mx * speed * dt;
      dy = v.my * speed * dt;
    }
  }
  if (world.p.rollT > 0) {
    dx = Math.cos(world.p.rollAim) * TACTICAL_ROLL_SPEED * dt;
    dy = Math.sin(world.p.rollAim) * TACTICAL_ROLL_SPEED * dt;
  }
  const recordX = world.p.x,
    recordY = world.p.y;
  if (isX()) xMove(world.p, dx, dy, dt, worldEffects);
  else if (isHalo()) hMove(world.p, dx, dy, false);
  else if (isGauntlet()) gMove(world.p, dx, dy);
  else {
    world.p.x += dx;
    world.p.y += dy;
  }
  if (isTilt()) tPushFromBumpers(world.p);
  const nx = world.p.x,
    ny = world.p.y;
  clampPlayerToRoom();
  if (world.p.vehicle) {
    if (nx !== world.p.x) world.p.vehicle.vx = 0;
    if (ny !== world.p.y) world.p.vehicle.vy = 0;
  }
  world.p.moving = Math.hypot(dx, dy) > 0.03;
  if (world.p.moving) {
    world.p.walk += dt * 13;
    if (world.p.vehicle) {
      world.p.vehicle.heading = Math.atan2(dy, dx);
      world.p.vehicle.walk = world.p.walk;
    }
  }
  if (world.p.vehicle) {
    world.p.vehicle.x = world.p.x;
    world.p.vehicle.y = world.p.y;
    world.p.vehicle.aim = world.p.aim;
  }
  return Math.hypot(world.p.x - recordX, world.p.y - recordY);
}
const grid = new Map(),
  cellSize = 52;
function gridKey(x, y) {
  return Math.floor(x / cellSize) + ',' + Math.floor(y / cellSize);
}
function buildGrid() {
  grid.clear();
  for (const e of world.enemies) {
    if (e.dead) continue;
    const key = gridKey(e.x, e.y);
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(e);
  }
}
function nearby(x, y) {
  const out = [],
    cx = Math.floor(x / cellSize),
    cy = Math.floor(y / cellSize);
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const a = grid.get(cx + i + ',' + (cy + j));
      if (a) out.push(...a);
    }
  return out;
}
function updateEnemiesLocal(dt, demo = false) {
  buildGrid();
  for (const e of world.enemies) {
    if (e.dead) continue;
    if (coop.running && coop.role === 'host') coopSwitch(coopNearest(e, e.claimable));
    e.hit = Math.max(0, e.hit - dt);
    e.spawn = Math.max(0, e.spawn - dt);
    e.ramT = Math.max(0, e.ramT - dt);
    e.walk += dt * e.speed * 0.16;
    if (e.claimable) {
      e.claimT -= dt;
      if (!world.p.vehicle && world.p.deadT <= 0 && dist(e, world.p) < e.r + world.p.r + 9) boardVehicle(e);
      else if (e.claimT <= 0) {
        e.dead = true;
        creditEnemy(e);
        decal(e.x, e.y, 1);
        spark(e.x, e.y, '#828879', 8, 50);
      }
      continue;
    }
    if (e.burnT > 0) {
      e.burnT = Math.max(0, e.burnT - dt);
      e.burnTick -= dt;
      if (e.burnTick <= 0) {
        e.burnTick = 0.2;
        damageEnemy(e, e.burnDmg * 0.2, false, 'fire', e.burnOwner ?? 0);
        if (e.dead || e.claimable) continue;
      }
      if (simRandom() < dt * 12) spark(e.x + rnd(-8, 8), e.y - rnd(2, 16), '#ffad55', 1, 35);
    }
    if (!demo && dv('sim.freezeAI')) continue;
    if (isXEnemy(e)) {
      xEnemyUpdate(e, dt);
      continue;
    }
    if (isHalo() && isHEnemy(e)) {
      hEnemyUpdate(e, dt);
      continue;
    }
    if (isRobotron() && isREnemy(e)) {
      rEnemyUpdate(e, dt);
      continue;
    }
    if (isTilt() && isTEnemy(e)) {
      tEnemyUpdate(e, dt);
      continue;
    }
    if (isGauntlet() && isGEnemy(e)) {
      gEnemyUpdate(e, dt);
      continue;
    }
    if (isGeoEnemy(e)) {
      updateGeoEnemy(e, dt, demo);
      continue;
    }
    const dx = world.p.x - e.x,
      dy = world.p.y - e.y,
      len = Math.hypot(dx, dy) || 1,
      aim = Math.atan2(dy, dx);
    let vx = dx / len,
      vy = dy / len,
      speed = e.speed;
    if (e.type === 'jeep' || e.type === 'helicopter') {
      const air = e.type === 'helicopter',
        reach = air ? 254 : 196,
        side = Math.sin(e.seed) > 0 ? 1 : -1;
      if (len < reach + 55) {
        vx = (-dy / len) * side;
        vy = (dx / len) * side;
        if (len < reach - 70) {
          vx -= (dx / len) * 0.7;
          vy -= (dy / len) * 0.7;
        }
      }
      if (!air) {
        const wanted = Math.atan2(vy, vx);
        e.heading += Math.atan2(Math.sin(wanted - e.heading), Math.cos(wanted - e.heading)) * Math.min(1, dt * 3.7);
        vx = Math.cos(e.heading);
        vy = Math.sin(e.heading);
      } else {
        e.heading += Math.atan2(Math.sin(aim - e.heading), Math.cos(aim - e.heading)) * Math.min(1, dt * 2.4);
        speed *= 0.78 + 0.22 * Math.sin(world.state.t * 1.4 + e.seed);
      }
      e.shootT -= dt * ENEMY_FIRE_SCALE * dv('enemy.frequency') * dv('enemy.' + e.type + '.frequency', 1);
      if (
        e.shootT < 0.45 * ENEMY_FIRE_SCALE * dv('enemy.frequency') * dv('enemy.' + e.type + '.frequency', 1) &&
        !e.lock
      ) {
        e.lock = true;
        e.tell = 0.45;
        e.aim = aim;
      }
      if (e.lock) {
        e.tell -= dt;
        speed *= air ? 0.65 : 0.5;
      } else e.aim = aim;
      if (e.shootT <= 0 && e.spawn <= 0) {
        if (!demo) {
          for (const off of air ? [-0.13, 0, 0.13] : [-0.06, 0.06])
            emitBullet(e.x, e.y, e.aim + off, air ? 166 : 185, 'normal', e.type);
          spark(e.x + Math.cos(e.aim) * 22, e.y + Math.sin(e.aim) * 22, C.pink, 5, 60);
        }
        e.shootT = air ? 2.6 : 2.05;
        e.lock = false;
        e.tell = 0;
      }
    } else if (e.type === 'gunner' || e.type === 'tank') {
      e.shootT -= dt * ENEMY_FIRE_SCALE * dv('enemy.frequency') * dv('enemy.' + e.type + '.frequency', 1);
      const reach = e.type === 'tank' ? 255 : 215;
      if (len < reach && len > 125) {
        vx = (-dy / len) * Math.sin(e.seed + world.state.t) * 0.5;
        vy = (dx / len) * Math.sin(e.seed + world.state.t) * 0.5;
      } else if (len < 125) {
        vx = (-dx / len) * 0.4;
        vy = (-dy / len) * 0.4;
      }
      if (
        e.shootT < 0.48 * ENEMY_FIRE_SCALE * dv('enemy.frequency') * dv('enemy.' + e.type + '.frequency', 1) &&
        !e.lock
      ) {
        e.lock = true;
        e.tell = 0.48;
        e.aim = aim;
      }
      if (e.lock) {
        e.tell -= dt;
        speed *= 0.32;
      } else e.aim = aim;
      if (e.shootT <= 0 && e.spawn <= 0) {
        if (!demo) {
          if (e.type === 'tank')
            for (const off of [-0.18, 0, 0.18]) emitBullet(e.x, e.y, e.aim + off, 140, 'big', e.type);
          else emitBullet(e.x, e.y, e.aim, 170, 'normal', e.type);
          spark(e.x + Math.cos(e.aim) * 20, e.y + Math.sin(e.aim) * 20, C.pink, 5, 50);
        }
        e.shootT = e.type === 'tank' ? 2.5 : rnd(1.5, 2.4);
        e.lock = false;
        e.tell = 0;
      }
    }
    if (e.type === 'runner' || e.type === 'zrunner') {
      const side = Math.sin(world.state.t * (e.type === 'zrunner' ? 4 : 5) + e.seed) * 0.28;
      vx += (-dy / len) * side;
      vy += (dx / len) * side;
    }
    if (e.type === 'zombie' || e.type === 'zbrute') {
      speed *= 0.76 + Math.max(0, Math.sin(world.state.t * 3 + e.seed)) * 0.36;
      e.aim = aim;
    }
    if (e.type === 'mine') {
      if (len < 85 && e.mineT < 0) {
        e.mineT = 0.9;
        e.speed = 0;
      }
      if (e.mineT >= 0) {
        e.mineT -= dt;
        speed = 0;
        if (e.mineT <= 0) {
          e.dead = true;
          explode(e.x, e.y, 58, '#fa8bb8');
          decal(e.x, e.y, 1);
          if (!demo) {
            if (coop.running) coopAreaHit(e, 62, true);
            else if (len < 62 && world.p.vehicle?.type !== 'helicopter') hitPlayer();
          }
          continue;
        }
      }
    }
    let sx = 0,
      sy = 0;
    for (const other of nearby(e.x, e.y)) {
      if (other === e || other.dead || other.claimable || (other.type === 'helicopter') !== (e.type === 'helicopter'))
        continue;
      const ox = e.x - other.x,
        oy = e.y - other.y,
        d = Math.hypot(ox, oy),
        min = e.r + other.r + 2;
      if (d > 0 && d < min) {
        const force = (min - d) / min;
        sx += (ox / d) * force * 75;
        sy += (oy / d) * force * 75;
      }
    }
    if (isGauntlet()) gMove(e, (vx * speed + sx) * dt, (vy * speed + sy) * dt);
    else {
      e.x = clamp(e.x + (vx * speed + sx) * dt, BOUNDS.l - 2, BOUNDS.r + 2);
      e.y = clamp(e.y + (vy * speed + sy) * dt, BOUNDS.t - 4, BOUNDS.b + 4);
    }
    if (VEHICLE_TYPES.includes(e.type) && e.hp < e.maxHp * 0.4 && simRandom() < dt * 8)
      world.particles.push({
        x: e.x - 5,
        y: e.y - 9,
        vx: rnd(-10, 10),
        vy: -25,
        t: 0.6,
        max: 0.6,
        c: '#839082',
        size: 5,
        gravity: -12,
      });
    if (
      len < e.r + world.p.r &&
      e.spawn <= 0.1 &&
      !demo &&
      e.type !== 'helicopter' &&
      world.p.vehicle?.type !== 'helicopter'
    ) {
      if (world.p.vehicle && e.ramT <= 0) {
        e.ramT = 0.25;
        damageEnemy(e, 2.5 * (1 + bonusValue('damage')));
        if (!e.dead && !e.claimable) hitPlayer();
      } else if (!world.p.vehicle) hitPlayer();
    }
  }
  world.enemies = world.enemies.filter((e) => !e.dead);
  buildGrid();
}
function splash(x, y, r, dmg, owner = world.p.pid ?? 0) {
  if (isX()) {
    xSplash(x, y, r, dmg, owner);
    return;
  }
  explode(x, y, r);
  if (isRobotron())
    for (const shot of world.enemyBullets)
      if (!shot.dead && Math.hypot(shot.x - x, shot.y - y) < r + shot.r) rClearShot(shot);
  if (isTilt())
    for (const b of tState().balls)
      if (b.held < 0 && Math.hypot(b.x - x, b.y - y) < r + b.r) {
        const n = norm(b.x - x, b.y - y);
        b.vx += n.x * 240;
        b.vy += n.y * 240;
        b.charge = Math.min(3, b.charge + 1);
        b.owner = owner;
      }
  for (const e of world.enemies)
    if (!e.dead && Math.hypot(e.x - x, e.y - y) < r + e.r && (!isGauntlet() || gVisible({ x, y }, e)))
      damageEnemy(e, dmg, false, 'normal', owner);
  if (world.boss && !world.boss.dead && Math.hypot(world.boss.x - x, world.boss.y - y) < r + world.boss.r)
    damageBoss(dmg);
}
// The bonus scales blast area; square-root radius scaling keeps +100% = twice the area.
// Capture it on the shot so delayed blasts retain the firing contestant's benefit.
function rocketBlast(b) {
  return dv('weapon.rocket.blast') * (1 + 0.3 * ((b.weaponLevel || 1) - 1)) * (b.blastScale || 1);
}
function updateBullets(dt) {
  if (isX()) {
    xBullets(dt);
    return;
  }
  if (isHalo()) {
    hUpdateShots(dt);
    return;
  }
  for (const b of world.bullets) {
    if (b.dead) continue;
    b.px = b.x;
    b.py = b.y;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.t -= dt;
    if (b.type === 'rocket' && simRandom() < 0.6)
      world.particles.push({
        x: b.px,
        y: b.py,
        vx: rnd(-10, 10),
        vy: rnd(-10, 10),
        t: 0.3,
        max: 0.3,
        c: '#84978a',
        size: 4,
        gravity: 0,
      });
    if (isTilt()) tShotWall(b);
    if (b.dead) continue;
    if (b.t <= 0 || b.x < BOUNDS.l - 5 || b.x > BOUNDS.r + 5 || b.y < BOUNDS.t - 5 || b.y > BOUNDS.b + 5) {
      if (b.type === 'rocket')
        splash(
          clamp(b.x, AX(65), AX(895)),
          clamp(b.y, AY(75), AY(482)),
          (rocketBlast(b) * 48) / 61,
          b.damage * 0.8,
          b.owner ?? 0,
        );
      else spark(b.x, b.y, C.gold, 3, 80);
      b.dead = true;
      continue;
    }
    if (rBulletContact(b) || tBulletContact(b) || gBulletWall(b) || gFoodHit(b) || geoTailBlocks(b)) continue;
    let hit = null;
    for (const e of b.type === 'laser' ? world.enemies : nearby(b.x, b.y)) {
      if (e.dead || e.claimable || e.spawn > 0.34 || b.hitIds.has(e.id)) continue;
      if (Math.hypot(b.x - e.x, b.y - e.y) < e.r + b.r) {
        hit = e;
        break;
      }
    }
    const bossHit =
      world.boss &&
      !world.boss.dead &&
      world.state.phase === 'boss' &&
      !b.hitIds.has('boss') &&
      Math.hypot(b.x - world.boss.x, b.y - world.boss.y) < world.boss.r + b.r;
    if (hit || bossHit) {
      world.state.hits++;
      if (b.type === 'rocket') {
        b.dead = true;
        splash(b.x, b.y, rocketBlast(b), b.damage, b.owner ?? 0);
      } else {
        if (hit) {
          damageEnemy(hit, b.damage, false, 'normal', b.owner ?? 0);
          gMagicImpact(b, hit);
          b.hitIds.add(hit.id);
        }
        if (bossHit) {
          damageBoss(b.damage);
          b.hitIds.add('boss');
          spark(b.x, b.y, '#ffc59a', 5, 90);
        }
        if (b.type !== 'laser' || !dv('weapon.laser.pierce')) b.dead = true;
      }
    }
  }
  world.bullets = world.bullets.filter((b) => !b.dead);
  const coopTargets = coop.running ? coopLiving() : null;
  for (const b of world.enemyBullets) {
    if (b.dead) continue;
    b.px = b.x;
    b.py = b.y;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.t -= dt;
    if (isRobotron()) rShotStep(b, dt);
    if (isTilt() && b.type === 'tiltBank') tShotWall(b, true);
    if (b.dead) continue;
    if (isGauntlet() && gBulletWall(b)) continue;
    if (b.t <= 0 || b.x < BOUNDS.l - 5 || b.x > BOUNDS.r + 5 || b.y < BOUNDS.t - 5 || b.y > BOUNDS.b + 5) {
      b.dead = true;
      continue;
    }
    if (coopTargets) {
      const q = coopTargets.find((q) => Math.hypot(b.x - q.x, b.y - q.y) < q.r + b.r - 2);
      if (q) {
        b.dead = true;
        coopWith(q, () => hitPlayer());
      }
    } else if (world.p.deadT <= 0 && Math.hypot(b.x - world.p.x, b.y - world.p.y) < world.p.r + b.r - 2) {
      b.dead = true;
      hitPlayer();
    }
  }
  world.enemyBullets = world.enemyBullets.filter((b) => !b.dead);
}
function houseChargeEnd(b) {
  const d = b.chargeDir;
  let travel = 510 * 0.62;
  if (d.x > 0) travel = Math.min(travel, (823 - b.x) / d.x);
  else if (d.x < 0) travel = Math.min(travel, (137 - b.x) / d.x);
  if (d.y > 0) travel = Math.min(travel, (397 - b.y) / d.y);
  else if (d.y < 0) travel = Math.min(travel, (135 - b.y) / d.y);
  travel = Math.max(0, travel);
  return { x: b.x + d.x * travel, y: b.y + d.y * travel };
}
function fireHouseVolley(b) {
  for (const lock of b.aimLocks) {
    for (const off of [-0.14, 0, 0.14]) emitBullet(lock.x, lock.y, lock.angle + off, 145, 'big');
    spark(lock.x, lock.y, C.gold, 6, 90);
  }
  b.aimLocks = [];
  b.shotT = dv('boss.volley');
  audio.play('rocket');
}
function fireHousePulse(b) {
  // Two opposite gaps, each three slots wide. The warning locks the gap direction.
  const n = 18;
  for (let i = 0; i < n; i++) {
    const offset = Math.min(i, n - i),
      opposite = Math.abs(i - n / 2);
    if (offset <= 1 || opposite <= 1) continue;
    emitBullet(b.x, b.y, b.gapAngle + (i * TAU) / n, 155, 'core');
  }
  b.ringT = dv('boss.pulse');
  b.recovery = Math.max(b.recovery, 0.7);
  audio.play('warning');
}
function updateBossLocal(dt) {
  if (!world.boss || world.boss.dead || dv('sim.freezeAI')) return;
  const b = world.boss;
  b.t += dt;
  b.hit = Math.max(0, b.hit - dt);
  if (world.state.phase === 'bossIntro') {
    b.y = 71 + Math.min(1, world.state.phaseT / 3) * 93;
    return;
  }
  if (world.state.phase !== 'boss') return;
  b.combatT += dt;
  if (b.transitionT > 0) {
    b.transitionT = Math.max(0, b.transitionT - dt);
    return;
  }
  b.phaseT += dt;
  const fireScale = ENEMY_FIRE_SCALE * dv('enemy.frequency') * dv('boss.frequency') * houseTempo(b);
  b.shotT -= dt * fireScale;
  b.addsT -= dt * dv('boss.addRate');
  b.damageFxT -= dt;
  if (b.phase > 1 && b.damageFxT <= 0) {
    const vent = bodyPoint(b, b.phase === 3 ? 34 : -38, -32);
    spark(vent.x, vent.y, b.phase === 3 ? '#ffa269' : '#ba9278', b.phase === 3 ? 3 : 1, 42);
    b.damageFxT = b.phase === 3 ? 0.18 : 0.55;
  }
  // Each phase replaces the previous pattern. Team size does not change it.
  let moving = true;
  if (b.phase === 1) {
    if (b.volleyTell > 0) {
      moving = false;
      b.volleyTell = Math.max(0, b.volleyTell - dt);
      if (b.volleyTell === 0) fireHouseVolley(b);
    } else if (b.shotT <= 0) {
      moving = false;
      b.volleyTell = houseTell('boss.volleyTell', 0.52, b);
      b.aimLocks = [-1, 1].map((side) => {
        const muzzle = bodyPoint(b, side * 48, 19);
        return { x: muzzle.x, y: muzzle.y, angle: Math.atan2(world.p.y - muzzle.y, world.p.x - muzzle.x) };
      });
    }
  } else if (b.phase === 2) {
    b.sweepAngle += dt * dv('boss.spiralTurn');
    b.mortarT -= dt * fireScale;
    if (b.shotT <= 0) {
      for (const off of [0, Math.PI]) emitBullet(b.x, b.y, b.sweepAngle + off, 138, 'spiral');
      b.shotT = dv('boss.spiral');
    }
    if (b.mortarT <= 0 && dv('boss.attacks')) {
      // Three separated marks. Never multiply this count by the player count.
      const x = clamp(world.p.x, 210, 750),
        y = clamp(world.p.y, 148, 415);
      for (const off of [-1, 0, 1]) {
        if (world.hazards.length >= ENTITY_CAPS.hazards) break;
        world.hazards.push({
          x: x + off * 88,
          y: clamp(y + (off === 0 ? -28 : 28), 115, 445),
          r: dv('boss.mortarRadius'),
          t: houseTell('boss.mortarTell', 1.5, b),
          max: houseTell('boss.mortarTell', 1.5, b),
          dead: false,
          bossMark: true,
        });
      }
      b.mortarT = dv('boss.mortar');
      audio.play('warning');
    }
  } else {
    b.ringT -= dt * fireScale;
    b.chargeT -= dt;
    b.recovery = Math.max(0, b.recovery - dt);
    if (b.tell > 0) {
      moving = false;
      b.tell = Math.max(0, b.tell - dt);
      if (b.tell === 0) {
        b.charge = 0.62;
        audio.play('rocket');
      }
    } else if (b.charge > 0) {
      moving = false;
      b.charge = Math.max(0, b.charge - dt);
      const end = b.chargeEnd || houseChargeEnd(b),
        left = Math.hypot(end.x - b.x, end.y - b.y),
        step = Math.min(left, dv('boss.ramSpeed') * dt);
      b.x = clamp(b.x + b.chargeDir.x * step, 137, 823);
      b.y = clamp(b.y + b.chargeDir.y * step, 135, 397);
      if (left <= step + 0.01) b.charge = 0;
      if (b.charge === 0) {
        b.recovery = dv('boss.ramRest');
        world.state.shake = Math.max(world.state.shake, 5);
        audio.play('boom');
      }
    } else if (b.coreTell > 0) {
      moving = false;
      b.coreTell = Math.max(0, b.coreTell - dt);
      if (b.coreTell === 0) fireHousePulse(b);
    } else if (b.recovery > 0) {
      moving = false;
    } else if (b.ringT <= 0) {
      moving = false;
      b.coreTell = houseTell('boss.pulseTell', 1.05, b);
      b.gapAngle = Math.atan2(world.p.y - b.y, world.p.x - b.x);
      audio.play('warning');
    } else if (b.chargeT <= 0 && dv('boss.ram')) {
      moving = false;
      b.tell = houseTell('boss.ramTell', 1.15, b);
      b.chargeDir = norm(world.p.x - b.x, world.p.y - b.y);
      b.chargeEnd = houseChargeEnd(b);
      b.chargeT = dv('boss.ramGap');
      audio.play('warning');
    }
  }
  if (moving) {
    const tx = 480 + Math.sin(b.t * (b.phase === 2 ? 0.65 : 0.52)) * 235;
    const ty = (b.phase === 3 ? 225 : 178) + Math.sin(b.t * 0.74) * 37;
    b.x += (tx - b.x) * dt * (b.phase === 2 ? 0.6 : 0.74) * dv('boss.move');
    b.y += (ty - b.y) * dt * 0.55 * dv('boss.move');
  }
  b.x = clamp(b.x, 137, 823);
  b.y = clamp(b.y, 135, 397);
  if (coop.running) coopAreaHit(b, b.r - 5, false, true);
  else if (dist(b, world.p) < b.r + world.p.r - 5) hitPlayer();
  if (b.addsT <= 0 && dv('boss.adds') && !dv('spawn.stop') && b.combatT < dv('boss.addDuration')) {
    const count = Math.max(1, Math.round((b.phase === 1 ? 4 : 6) * dv('boss.addCount')));
    for (let i = 0; i < count && hostileCount() < 200; i++) spawnEnemy(i % 3 === 0 ? 'runner' : 'grunt', i % 4);
    b.addsT = b.phase === 1 ? 10 : 8;
  }
}
const NON_PRIZE_PICKUPS = new Set(['shield', 'invulnerability', 'nuke', 'heart', 'gFood', 'gPotion', 'gChest', 'gKey']),
  GAUNTLET_PICKUPS = new Set(['gKey', 'gFood', 'gPotion', 'gChest']),
  G_RANGED = new Set(['gDemon', 'gSorcerer', 'gLobber']);
function updateItemsLocal(dt) {
  for (const item of world.pickups) {
    item.t -= dt;
    if (item.t <= 0) {
      item.collected = true;
      continue;
    }
    const d = dist(item, world.p),
      normalMagnet = pickupRange();
    if (
      d < normalMagnet &&
      world.p.deadT <= 0 &&
      (!isGauntlet() || gVisible(item, world.p)) &&
      (!isX() || xVisible(item, world.p))
    ) {
      const speed = world.state.phase === 'jackpot' ? 420 : 285;
      const step = Math.min(d, speed * dt);
      item.x += ((world.p.x - item.x) / (d || 1)) * step;
      item.y += ((world.p.y - item.y) / (d || 1)) * step;
    }
    if (
      dist(item, world.p) < (world.p.vehicle ? 28 : 22) &&
      world.p.deadT <= 0 &&
      (!isGauntlet() || gVisible(item, world.p)) &&
      (!isX() || xVisible(item, world.p))
    )
      collect(item);
  }
  world.pickups = world.pickups.filter((i) => !i.collected);
}
function updateEffects(dt) {
  updateGeometryVisual(dt);
  if (isHalo()) hFX(dt);
  if (isRobotron()) rFX(dt);
  if (isTilt()) tFXStep(dt);
  if (isGauntlet()) gUpdateFX(dt);
  for (const q of world.particles) {
    q.t -= dt;
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    q.vy += q.gravity * dt;
    q.vx *= 0.985;
  }
  world.particles = world.particles.filter((q) => q.t > 0);
  for (const f of world.floaters) {
    f.t -= dt;
    f.y += f.vy * dt;
  }
  world.floaters = world.floaters.filter((f) => f.t > 0);
  for (const e of world.explosions) e.t += dt;
  world.explosions = world.explosions.filter((e) => e.t < e.max);
  for (const h of world.hazards) {
    h.t -= dt;
    if (h.t <= 0) {
      h.dead = true;
      explode(h.x, h.y, h.r, '#fc99a1');
      decal(h.x, h.y, 1);
      if (coop.running) coopAreaHit(h, h.r, true);
      else if (dist(h, world.p) < h.r && world.p.vehicle?.type !== 'helicopter') hitPlayer();
    }
  }
  world.hazards = world.hazards.filter((h) => !h.dead);
  world.state.shake = Math.max(0, world.state.shake - dt * 20);
  world.state.flash = Math.max(0, world.state.flash - dt);
  if (world.state.banner) {
    world.state.banner.time -= dt;
    if (world.state.banner.time <= 0) world.state.banner = null;
  }
  world.state.captionT -= dt;
  for (const d of doors) {
    d.timer = Math.max(0, d.timer - dt);
    d.warn = Math.max(0, d.warn - dt);
    const exit = hasOpenDoor(doors.indexOf(d));
    const target = d.timer > 0 || exit ? 1 : 0;
    d.open += (target - d.open) * Math.min(1, dt * 9);
  }
}
function updatePerkTimers(dt) {
  if (!startingPerksEnabled()) return;
  const rollCooling = world.p.rollCD > 0;
  world.p.rollCD = Math.max(0, (world.p.rollCD || 0) - dt);
  world.p.rollT = Math.max(0, (world.p.rollT || 0) - dt);
  if (rollCooling && world.p.rollCD <= 1e-7) {
    world.p.rollCD = 0;
    if (currentPerk() === 'H' && world.p.deadT <= 0) {
      floatText('ROLL READY', world.p.x, world.p.y - 34, C.gold, 1);
      if (!coop.running || world.p.pid === coop.myId) $('a11yStatus').textContent = 'Tactical roll ready.';
    }
  }
  world.state.nukeCD = Math.max(0, (world.state.nukeCD || 0) - dt);
  const cooling = (world.state.pullCD || 0) > 0;
  for (const key of ['pullCD', 'pullT', 'pullReadyT']) world.state[key] = Math.max(0, (world.state[key] || 0) - dt);
  if (currentPerk() === 'C' && cooling && world.state.pullCD <= 0) {
    world.state.pullReadyT = 2.2;
    floatText('PULL READY', world.p.x, world.p.y - 34, C.cyan, 1.15);
    if (!coop.running || world.p.pid === coop.myId) {
      world.state.caption = 'Pull is ready.';
      world.state.captionT = 2.5;
      audio.play('power');
    }
  }
}
