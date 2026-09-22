function hDrawWorld() {
  const h = hState();
  if (!h) return;
  ctx.save();
  // The landing platform follows the screen shape. Cover and actors retain their sizes.
  hPoly(
    [
      [24, 14],
      [W - 36, 14],
      [W - 14, 36],
      [W - 14, H - 36],
      [W - 36, H - 14],
      [36, H - 14],
      [14, H - 36],
      [14, 36],
    ],
    '#182d29',
    '#435b4d',
    2,
  );
  const g = ctx.createLinearGradient(24, 24, W - 24, H - 24);
  g.addColorStop(0, '#263831');
  g.addColorStop(0.5, '#30433a');
  g.addColorStop(1, '#182f32');
  ctx.fillStyle = g;
  ctx.fillRect(28, 28, W - 56, H - 56);
  let seed = 3221;
  for (let i = 0; i < Math.min(450, (W * H) / 2400); i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const x = 32 + ((seed % 10000) / 10000) * (W - 64);
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const y = 32 + ((seed % 10000) / 10000) * (H - 64);
    rect(x, y, (seed % 5) + 1, (seed % 3) + 1, '#62715825');
  }
  for (let x = 34; x < W - 28; x += 52) line(x, 28, x, H - 28, '#94a99710', 1);
  for (let y = 34; y < H - 28; y += 42) line(28, y, W - 28, y, '#bed2b50d', 1);
  drawExtendedFloor();
  hPoly(
    [
      [353, 72],
      [608, 72],
      [651, 101],
      [621, 373],
      [585, 461],
      [374, 461],
      [336, 373],
      [310, 101],
    ].map(([x, y]) => [AX(x), AY(y)]),
    '#41534c44',
    '#7b928240',
    1,
  );
  for (const sx of [-1, 1]) {
    line(AX(480 + sx * 134), AY(83), AX(480 + sx * 94), AY(455), '#7b999052', 2);
    line(AX(480 + sx * 123), AY(87), AX(480 + sx * 86), AY(452), '#1d32328a', 5);
  }
  const pad = h.stage === 'extract',
    r = pad ? dv('halo.evacRadius') : 61;
  ctx.save();
  ctx.translate(AX(480), AY(300));
  for (let n = 0; n < 3; n++) {
    const rad = r + n * 7,
      points = Array.from({ length: 6 }, (_, i) => [Math.cos((i * TAU) / 6) * rad, Math.sin((i * TAU) / 6) * rad]);
    hPoly(points, n === 0 ? '#1b3031aa' : null, pad ? '#a9de99' : '#607b6e', n === 0 ? 2 : 1);
  }
  if (pad) {
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = '#b8f09d';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#d4fac5';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, r + 2, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(h.extraction / dv('halo.evacSeconds'), 0, 1));
    ctx.stroke();
  }
  ctx.restore();
  if (pad) hText('EXTRACTION', AX(480), AY(300), 11, '#d3f4b8');
  else {
    line(AX(480) - 15, AY(300), AX(480) + 15, AY(300), '#748c7666');
    line(AX(480), AY(300) - 15, AX(480), AY(300) + 15, '#748c7666');
  }
  for (let i = 0; i < 4; i++) {
    const d = doors[i],
      port = portalList().find((q) => q.side === i);
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(d.a);
    rect(-42, -12, 84, 18, '#142529');
    rect(-35, -6, 70, 5, port ? (port.kind === 'secret' ? '#c2a3ed' : '#bad6a0') : '#506b68');
    ctx.restore();
    if (port) {
      const pos = adaptiveExitPoint(i);
      hText(port.label, pos.x, pos.y, 10, port.kind === 'secret' ? '#d7bef3' : '#c2e5a6');
    }
  }
  for (const b of h.cover) {
    rect(b.x - b.w / 2 - 3, b.y - b.h / 2 + 8, b.w + 6, b.h + 5, '#081d2480');
    hPoly(
      [
        [b.x - b.w / 2, b.y - b.h / 2],
        [b.x + b.w / 2 - 7, b.y - b.h / 2],
        [b.x + b.w / 2, b.y - b.h / 2 + 7],
        [b.x + b.w / 2, b.y + b.h / 2],
        [b.x - b.w / 2 + 7, b.y + b.h / 2],
        [b.x - b.w / 2, b.y + b.h / 2 - 7],
      ],
      '#435856',
      '#95a9a0',
      1.2,
    );
    rect(b.x - b.w / 2 + 5, b.y - b.h / 2 + 4, b.w - 10, 3, '#c1ccc155');
    rect(b.x - b.w / 2 + 6, b.y + b.h / 2 - 6, b.w - 12, 3, '#142e33');
    line(b.x - 5, b.y - 6, b.x + 5, b.y + 6, '#84dfdc', 1.5);
    line(b.x - 5, b.y + 6, b.x + 5, b.y - 6, '#84dfdc', 1.5);
  }
  for (const relay of h.relays) {
    const col = relay.captured ? '#b1e28c' : relay.contested ? '#e6bc84' : '#80d4ea';
    ctx.save();
    ctx.globalAlpha = relay.captured ? 0.16 : 0.08;
    ellipse(relay.x, relay.y, 43, 43, col);
    ctx.globalAlpha = 1;
    hCircle(relay.x, relay.y, 43, col, 1);
    hCircle(relay.x, relay.y, 34, col + '55', 1);
    if (relay.progress > 0) {
      ctx.strokeStyle = col;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(relay.x, relay.y, 43, -Math.PI / 2, -Math.PI / 2 + relay.progress * TAU);
      ctx.stroke();
    }
    ctx.translate(relay.x, relay.y);
    hPoly(
      [
        [-12, -10],
        [8, -14],
        [14, 2],
        [7, 14],
        [-13, 10],
      ],
      '#172d36',
      '#9dafaa',
    );
    rect(-7, -7, 13, 5, col);
    line(-7, 3, 6, 3, '#577c80', 2);
    line(-4, 7, 4, 7, '#577c80', 1);
    ctx.restore();
    hText(relay.name + (relay.captured ? ' / ONLINE' : ''), relay.x, relay.y - 52, 9, col);
    if (!relay.captured) hText(relay.contested ? 'CLEAR GUARDS' : 'STAND HERE', relay.x, relay.y + 61, 8, '#bfc5ad');
  }
  for (const rack of h.racks) {
    ctx.save();
    ctx.translate(rack.x, rack.y);
    ellipse(0, 5, 22, 12, '#09202ac0');
    ctx.setLineDash([3, 3]);
    hCircle(0, 0, 22, rack.locked ? '#506b65' : '#a3b9a8', 1);
    ctx.setLineDash([]);
    hDrawGun(rack.gun, 0, 0, -0.2, 0.72);
    ctx.restore();
    if (!rack.dropped || dist(p, rack) < 100)
      hText(
        rack.locked ? 'LOCKED' : H_GUNS[rack.gun].short,
        rack.x,
        rack.y + 28,
        8,
        rack.locked ? '#8b9c86' : '#d2dac4',
      );
  }
  for (const c of h.corpses) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.32, c.t / 8);
    ctx.translate(c.x, c.y);
    ctx.rotate(c.aim);
    hPoly(
      [
        [-9, -7],
        [8, -4],
        [13, 4],
        [-4, 7],
      ],
      H_COLORS[c.type],
    );
    rect(-15, -4, 7, 6, '#708582');
    ctx.restore();
  }
  drawPerkEffects();
  for (const item of pickups)
    upright(item.x, item.y, () => {
      if (item.type === 'hMed') {
        rect(item.x - 10, item.y - 8, 20, 17, '#e5ded0');
        rect(item.x - 2, item.y - 5, 4, 11, '#a76e53');
        rect(item.x - 6, item.y - 1, 12, 3, '#a76e53');
      } else drawPickup(item);
    });
  for (const e of enemies) {
    if (e.dead || e.spawn > 0) continue;
    if (['snipe', 'fuel', 'lunge'].includes(e.hAction) && e.hTimer > 0) {
      const length = e.hAction === 'snipe' ? 850 : e.hAction === 'lunge' ? 250 : 440,
        n = { x: Math.cos(e.hAim), y: Math.sin(e.hAim) };
      let reach = length;
      for (const box of h.cover) {
        const d = hRectRay(e.x, e.y, n.x, n.y, box);
        if (d !== null) reach = Math.min(reach, d);
      }
      ctx.save();
      ctx.globalAlpha = 0.32 + 0.22 * Math.sin(clock * 14) ** 2;
      ctx.setLineDash(e.hAction === 'snipe' ? [] : [9, 6]);
      line(
        e.x,
        e.y,
        e.x + n.x * reach,
        e.y + n.y * reach,
        e.hAction === 'snipe' ? '#ff9acc' : e.hAction === 'fuel' ? '#c6ff91' : '#fac291',
        e.hAction === 'lunge' ? e.r * 1.1 : 2,
      );
      ctx.restore();
      hText(
        e.hAction === 'snipe' ? 'BEAM LOCK' : e.hAction === 'fuel' ? 'FUEL ROD' : 'DASH',
        e.x,
        e.y - e.r - 13,
        8,
        '#ffd4b5',
      );
    }
  }
  for (const m of h.marines) {
    if (m.dead) {
      ctx.save();
      ctx.globalAlpha = 0.35;
      hDrawActor({ ...m, walk: 0 }, false, true);
      ctx.restore();
      hText('M' + (m.id + 1) + ' / DOWN', m.x, m.y - 22, 8, '#e5a39d');
      continue;
    }
    ctx.save();
    if (m.hitT > 0) ctx.globalAlpha = 0.45;
    if (!m.saved) hCircle(m.x, m.y, 18, '#dddea0', 1);
    hDrawActor({ ...m, aim: m.saved ? m.aim : -1, walk: m.saved ? clock * 7 : 0 }, false, true);
    ctx.restore();
    const color = m.hp <= H_MARINE_HEALTH * 0.3 ? '#ff9b94' : m.hp < H_MARINE_HEALTH * 0.8 ? '#edc980' : '#cbe4a3';
    hText((m.saved ? 'M' + (m.id + 1) : 'RALLY') + ' / ' + m.hp + '/' + H_MARINE_HEALTH, m.x, m.y - 28, 8, color);
    upright(m.x, m.y - 20, () => {
      rect(m.x - 15, m.y - 22, 30, 3, '#142525');
      rect(m.x - 15, m.y - 22, (30 * m.hp) / H_MARINE_HEALTH, 3, color);
    });
  }
  for (const e of enemies) if (!e.dead) hDrawActor(e);
  for (const q of hLiving()) hDrawActor(q, true);
  for (const drop of h.drops) {
    ctx.save();
    ctx.globalAlpha = 0.65;
    ctx.setLineDash([7, 5]);
    hCircle(drop.x, drop.y, 54, '#b6b5fc', 2);
    ctx.setLineDash([]);
    const lift = 50 + drop.t * 19;
    ctx.translate(drop.x, drop.y - lift);
    hPoly(
      [
        [-72, 12],
        [-54, -4],
        [-26, -9],
        [-16, -22],
        [21, -20],
        [35, -7],
        [61, -3],
        [78, 10],
        [30, 6],
        [18, 21],
        [-15, 20],
        [-29, 6],
      ],
      '#323653',
      '#9388bb',
      1.5,
    );
    ellipse(-38, 7, 9, 3, '#a5c2ee');
    ellipse(43, 7, 9, 3, '#a5c2ee');
    ctx.restore();
    hText('PHANTOM / DROP ZONE', drop.x, drop.y + 64, 9, '#d0c5eb');
  }
  for (const shot of [...bullets, ...enemyBullets]) {
    const col =
        shot.type === 'hEnemy'
          ? shot.hKind === 'needle'
            ? '#f68fde'
            : shot.hKind === 'fuel'
              ? '#b8f06e'
              : shot.hKind === 'beam'
                ? '#ff9dce'
                : '#6de4ff'
          : H_GUNS[shot.hWeapon]?.color || '#cce3b2',
      n = norm(shot.vx, shot.vy),
      len = shot.hKind === 'beam' ? 65 : shot.hWeapon === 'sniper' ? 80 : shot.hKind === 'needle' ? 16 : 18;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    line(shot.x - n.x * len, shot.y - n.y * len, shot.x, shot.y, col + '55', shot.hKind === 'fuel' ? 9 : 4);
    line(shot.x - n.x * len * 0.65, shot.y - n.y * len * 0.65, shot.x, shot.y, col, shot.r || 2);
    if (shot.hKind === 'overcharge' || shot.hKind === 'fuel') {
      ellipse(shot.x, shot.y, shot.r + 2, shot.r + 2, col + '66');
      ellipse(shot.x, shot.y, shot.r * 0.6, shot.r * 0.6, '#efffc7');
    }
    ctx.restore();
  }
  for (const gr of h.grenades) {
    const col = gr.hostile ? '#ff9d8b' : gr.kind === 'sticky' ? '#9ad6ff' : '#e7d7a6';
    ctx.save();
    ctx.globalAlpha = 0.2 + 0.23 * (1 - gr.t / 2);
    ctx.fillStyle = col + '20';
    ctx.beginPath();
    ctx.arc(gr.x, gr.y, gr.r, 0, TAU);
    ctx.fill();
    ctx.setLineDash([5, 6]);
    hCircle(gr.x, gr.y, gr.r, col, 1);
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    const lift = gr.attach ? 0 : Math.sin(Math.min(1, gr.age / 0.8) * Math.PI) * 18;
    ellipse(gr.x, gr.y, 7, 4, '#07120ddd');
    ellipse(gr.x, gr.y - lift, 4, 5, col);
    ctx.restore();
    if (gr.hostile) hText(gr.attach ? 'STUCK' : 'GRENADE', gr.x, gr.y + gr.r + 10, 8, '#ffb39b');
  }
  for (const gift of sponsorGifts) upright(gift.x, gift.y, () => drawSponsorGift(gift));
  for (const f of hLocal.fx) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, f.t / f.max);
    ctx.globalCompositeOperation = 'lighter';
    line(f.x, f.y, f.x - Math.cos(f.a) * f.size * 4, f.y - Math.sin(f.a) * f.size * 4, f.color, f.size);
    ctx.restore();
  }
  for (const r of hLocal.rings) {
    ctx.save();
    ctx.globalAlpha = (r.t / r.max) * 0.65;
    hCircle(r.x, r.y, r.r * (1 - r.t / r.max), r.color, 2);
    ctx.restore();
  }
  drawEffects();
  // A short radar sweep reveals active camouflage without a full-screen flash.
  if (dv('halo.radar')) {
    const sweep = h.time % 2.8;
    if (sweep < 0.5) {
      ctx.save();
      ctx.globalAlpha = (1 - sweep / 0.5) * 0.11;
      hCircle(p.x, p.y, sweep * 1000, '#b9edac', 1.3);
      ctx.restore();
    }
  }
  if (mouse.active && !touch.used && state.mode === 'play') {
    const col = H_GUNS[hGun()?.id]?.color || '#dfedbe';
    hCircle(mouse.x, mouse.y, 9, col, 1);
    line(mouse.x - 14, mouse.y, mouse.x - 6, mouse.y, col);
    line(mouse.x + 6, mouse.y, mouse.x + 14, mouse.y, col);
    line(mouse.x, mouse.y - 14, mouse.x, mouse.y - 6, col);
  }
  ctx.restore();
}
function hThrowSwap() {
  if (!isHalo() || currentPerk() !== 'B' || !canUsePerkAction()) return false;
  const gun = hGun(),
    a = p.aim;
  if (!hAction('swap')) return false;
  bullets.push({
    x: p.x,
    y: p.y,
    px: p.x,
    py: p.y,
    vx: Math.cos(a) * 540,
    vy: Math.sin(a) * 540,
    angle: a,
    type: 'hShot',
    hKind: 'kinetic',
    hWeapon: gun.id,
    hThrown: true,
    t: 0.8,
    r: 9,
    damage: dv('ability.throwDamage') * dv('player.damage'),
    owner: p.pid ?? 0,
    dead: false,
    hitIds: new Set(),
  });
  p.hThrowCD = 1.2;
  return true;
}
function hPollPad() {
  if (!isHalo() || state.mode !== 'play') {
    hLocal.pad = {};
    return;
  }
  let pad;
  try {
    pad = [...(navigator.getGamepads?.() || [])].find((q) => q?.connected);
  } catch {
    return;
  }
  if (!pad) return;
  for (const [index, action] of [
    [3, 'swap'],
    [2, 'reload'],
    [4, 'grenade'],
    [5, 'melee'],
    [12, 'type'],
    [13, 'take'],
  ]) {
    const pressed = !!pad.buttons[index]?.pressed;
    if (pressed && !hLocal.pad[index]) hAction(action);
    hLocal.pad[index] = pressed;
  }
}
function hPractice(stage = 'relays', primary = 'assault', secondary = 'plasmaPistol') {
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
function hGuide(open = true) {
  menuThemeGuide('halo', open !== false);
}
function hDev(action) {
  if (!dev.active || !devSessionAllowed()) {
    devStatus('Start a local test first.');
    return;
  }
  if (!isHalo()) {
    devStatus('Enter RINGFALL first.');
    return;
  }
  const old = state.mode;
  state.mode = 'play';
  try {
    const h = hState();
    if (action === 'refill') {
      p.hHP = dv('halo.health');
      p.hShield = dv('halo.shield');
      p.hHitT = 0;
      p.hGrenades = [4, 4];
      for (const g of p.hGuns) {
        g.ammo = hMagazine(g);
        g.reload = g.heat = g.lock = g.charge = g.fireT = 0;
      }
    }
    if (action === 'shields')
      for (const e of enemies) {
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
      enemies = [];
      enemyBullets = [];
      h.drops = [];
      h.grenades = [];
      if (action === 'hunters') hHunters();
      else if (action === 'zealot') hBoss();
      else hExtract();
    }
    if (action === 'finish') hFinish();
    if (action === 'equip') {
      const id = $('haloDevWeapon').value;
      p.hGuns[p.hSlot] = hNewGun(id);
      p.fireT = 0;
    }
    if (action === 'squad') hDrop(480, 140, 'patrol');
    if (action === 'armor') {
      p.hShield = 0;
      p.hHP = dv('halo.health');
      p.hHitT = 4;
      p.invuln = 0;
    }
    if (action === 'phase2' || action === 'phase3') {
      const e = enemies.find((e) => !e.dead && e.type === 'hZealot');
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
        enemyBullets = [];
      }
    }
    buildGrid();
    devStatus('RINGFALL / ' + action.toUpperCase() + ' applied.');
  } finally {
    state.mode = old;
    hHUD();
    devReadouts();
  }
}
function hDevSchema() {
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
  devField(g, 'halo.stickies', 'Starting plasma grenades', TUNING['halo.stickies'], 0, 4, 1, 'grenades', 'Next loadout');
  devField(g, 'halo.grenadeFuse', 'Player grenade fuse', TUNING['halo.grenadeFuse'], 0.6, 5, 0.1, 's', 'Next throw');
  devField(g, 'halo.grenadeRadius', 'Player grenade radius', TUNING['halo.grenadeRadius'], 30, 180, 2, 'units', 'Next throw');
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
  devField(g, 'halo.gruntPanic', 'Panic after leader death', TUNING['halo.gruntPanic'], 0, 20, 0.5, 's', 'Leader death');
  devField(g, 'halo.enemyRegen', 'Elite shield recharge', TUNING['halo.enemyRegen'], 0, 1);
  devField(g, 'halo.enemyRegenDelay', 'Enemy shield recharge delay', TUNING['halo.enemyRegenDelay'], 0.5, 20, 0.1, 's', 'Next hit');
  devField(g, 'halo.enemyShieldRate', 'Enemy shield recharge speed', TUNING['halo.enemyShieldRate'], 0, 80, 1, 'HP/s');
  devField(g, 'halo.plasmaShield', 'Plasma damage against shields', TUNING['halo.plasmaShield'], 0.1, 10, 0.1, '×');
  devField(g, 'halo.kineticShield', 'Ballistic damage against shields', TUNING['halo.kineticShield'], 0.05, 3, 0.05, '×');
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
  devField(g, 'halo.supplyGap', 'Medkit and grenade supply interval', TUNING['halo.supplyGap'], 3, 90, 1, 's', 'Next supply');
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
function hSetup() {
  const style = document.createElement('style');
  style.id = 'haloStyles';
  style.textContent = `
 .halo-launch{width:100%;margin-top:13px!important;border-color:#91ae77!important;background:linear-gradient(110deg,#34462d,#152c30)!important;color:#d8e9b4!important;letter-spacing:2px}




.halo-room #compactWeapon{display:none}.halo-room #compactProtection{top:calc(9px + var(--safe-top))!important;left:50%!important;transform:translateX(-50%);max-width:200px!important;font-size:8px}.halo-room #touchPulse,.halo-room #exitVehicle{display:none!important}.halo-room .vignette{box-shadow:inset 0 0 28px #0003}.halo-room #devBadge{bottom:6px;left:auto;right:12px;font-size:7px}.halo-room #coopTeam{bottom:calc(166px + var(--safe-bottom))}
 .halo-loadouts{display:grid;grid-template-columns:1fr 1fr;gap:15px;margin:18px 0}.halo-loadouts label{font:9px var(--mono);letter-spacing:1px;color:#b8c8a4}.halo-loadouts select{display:block;width:100%;min-height:44px;background:#0c232b;border:1px solid #6a826e;color:#dfe8ce;padding:8px;margin-top:7px;font:11px var(--mono)}
 @media(max-width:650px){.halo-room #compactProtection{top:calc(37px + var(--safe-top))!important;font-size:7px;max-width:220px!important}.halo-loadouts{gap:9px}.halo-loadouts select{font-size:10px}.halo-room #devBadge{bottom:1px;font-size:5px;padding:1px}}
 @media(max-height:530px) and (min-aspect-ratio:1/1){.halo-room #compactProtection{left:calc(10px + var(--safe-left))!important;top:auto!important;bottom:14px;transform:none;max-width:163px!important;font-size:7px}.halo-room #devBadge{bottom:2px;left:10px;right:auto;font-size:6px}}

 @media(max-height:530px) and (min-aspect-ratio:1/1){




.halo-room #compactProtection{left:calc(9px + var(--safe-left))!important;top:calc(32px + var(--safe-top))!important;bottom:auto;font-size:6px;max-width:194px!important}.halo-room #devBadge{bottom:0;font-size:5px;padding:0 2px}.halo-room #coopTeam{left:auto;right:58px;top:7px;bottom:auto;transform:none}
 }

 @media(prefers-reduced-motion:reduce){.halo-launch{transition:none}}
 `;
  document.head.append(style);
  const wrap = $('screenWrap');
  const guide = document.createElement('div');
  guide.id = 'haloGuide';
  guide.className = 'overlay hidden';
  guide.setAttribute('role', 'dialog');
  guide.setAttribute('aria-modal', 'true');
  guide.setAttribute('aria-labelledby', 'haloHeading');
  const options = Object.entries(H_GUNS)
    .map(([k, v]) => '<option value="' + k + '">' + v.name + '</option>')
    .join('');
  wrap.append(guide);
  const title = document.createElement('button');
  title.id = 'haloTry';
  title.className = 'secondary halo-launch';
  title.textContent = 'TRY HALO / RINGFALL';
  $('startBtn').after(title);
  title.onclick = () => hGuide();
  const help = document.createElement('button');
  help.className = 'secondary';
  help.textContent = 'RINGFALL / FIELD GUIDE';
  help.onclick = () => hGuide();
  $('pauseHowBtn').after(help);
  const tools = document.createElement('div');
  tools.className = 'dev-custom dev-actions';
  tools.innerHTML =
    '<div class="dev-shortcuts">' +
    [
      ['relays', 'FULL MISSION'],
      ['hunters', 'HUNTER PAIR'],
      ['zealot', 'SILENT JUDGMENT'],
      ['extract', 'EXTRACTION'],
    ]
      .map(([id, label]) => '<button data-h-stage="' + id + '">' + label + '</button>')
      .join('') +
    '</div><label for="haloDevWeapon">EQUIP ACTIVE SLOT</label><select id="haloDevWeapon">' +
    options +
    '</select>' +
    [
      ['equip', 'EQUIP WEAPON'],
      ['refill', 'RESTORE + REFILL'],
      ['armor', 'BREAK PLAYER SHIELD'],
      ['shields', 'STRIP ENEMY SHIELDS'],
      ['relays', 'CAPTURE ALL RELAYS'],
      ['rally', 'RALLY ALL MARINES'],
      ['squad', 'CALL A SQUAD'],
      ['phase2', 'BOSS PHASE 2'],
      ['phase3', 'BOSS PHASE 3'],
      ['finish', 'COMPLETE MISSION'],
    ]
      .map(([id, label]) => devButton('halo-' + id, label))
      .join('');
  $('dev-panel-halo').prepend(tools);
  $('dev-panel-quick')
    .querySelector('.dev-shortcuts')
    .insertAdjacentHTML(
      'afterbegin',
      '<button data-h-stage="relays">RINGFALL</button><button data-h-stage="hunters">HUNTERS</button><button data-h-stage="zealot">HALO / ZEALOT</button>',
    );
  $('devOverlay').addEventListener('click', (e) => {
    const b = e.target.closest('[data-h-stage]');
    if (b) {
      dev.values['halo.startStage'] = b.dataset.hStage;
      devStart('halo');
    }
  });
  window.addEventListener(
    'keydown',
    (e) => {
      if (state.mode === 'haloGuide') {
        if (e.code === 'Escape') {
          e.preventDefault();
          e.stopImmediatePropagation();
          hGuide(false);
        } else if (e.code === 'Tab') {
          const all = [...guide.querySelectorAll('button:not([hidden]),select')].filter((e) => !e.disabled),
            first = all[0],
            last = all[all.length - 1];
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
        return;
      }
      if (!isHalo() || state.mode !== 'play' || e.target.closest?.('input,select,textarea')) return;
      const actions = { KeyR: 'reload', KeyX: 'swap', KeyT: 'grenade', KeyG: 'type', KeyF: 'melee', KeyE: 'take' };
      if (actions[e.code]) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!e.repeat) hAction(actions[e.code]);
      }
    },
    true,
  );
}

const DEV_KEY = 'bmbp-dev-tools-v1';
