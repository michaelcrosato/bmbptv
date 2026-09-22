// Secret challenges are deterministic and judged once, when the parent room clears.
// Room totals belong to the team; deaths, wipes and continues always fail the attempt.
// Arcade presentation uses simulation time: opening cards freeze combat and all
// personal cooldowns. The host owns their timing and the contestant entrance.
const ARCADE_RULES = {
  powder: {
    action: 'PLANT A BOMB',
    steps: ['T: plant. Shoot the fuse.', 'Chain blasts open 3 magazines.', 'Bomb the Foreman. Leave an escape route.'],
  },
  haunted: {
    action: 'TETHER A SPIRIT',
    steps: ['Shoot until a spirit glows.', 'T: tether. Aim to swing it.', 'Drag it onto a trap. Capture 9.'],
  },
  paint: {
    action: 'MAKE YOUR MARK',
    steps: [
      'Ink weapons paint teal escape routes.',
      'Hold each painted press for 4 seconds.',
      'T: Squid Roll. Ink beneath the boss.',
    ],
  },
  drift: {
    action: 'THRUST. COAST. BRAKE.',
    steps: [
      'Shoot wreckage to release salvage.',
      'Carry 3. Deliver 12 to the centre.',
      'T: brake and pull salvage closer.',
    ],
  },
  train: {
    action: 'JUMP THE CARRIAGES',
    steps: ['Aim at the next train roof.', 'T: vault onto that carriage.', 'Recover 3 mail bags. Stay on the roofs.'],
  },
  gauntlet: {
    action: 'BREAK THE DUNGEON',
    steps: ['Destroy 4 monster generators.', 'Take 2 keys to the gold gate.', 'T: potion. Save food for healing.'],
  },
  tilt: {
    action: 'CATCH. AIM. LAUNCH.',
    steps: ['T: catch a nearby steel ball.', 'Aim. T: launch the ball.', 'Balls break targets and the open core.'],
  },
  robotron: {
    action: 'SAVE THE HUMANS',
    steps: [
      'Touch humans before robots reach them.',
      'Rescues charge your T: EMP.',
      'Clear 5 waves. Hulks cannot be killed.',
    ],
  },
  halo: {
    action: 'CAPTURE THE RELAYS',
    steps: [
      'Stand at 3 relays to capture them.',
      'T / LB: grenade. X / Y: swap. R / X: reload.',
      'Break shields, then fire. Use cover.',
    ],
    // Shown instead of steps when the player uses touch controls.
    touchSteps: [
      'Stand at 3 relays to capture them.',
      'ROOM ACTION: grenade. Tap your gun to swap.',
      'Break shields, then fire. Use cover.',
    ],
  },
  geometry: {
    action: 'READ THE SHAPES',
    steps: [
      'Shoot snake heads. Flank red shields.',
      'Black holes pull enemies into chains.',
      'Survive 75 seconds, then clear the grid.',
    ],
  },
};
const arcadeLocal = { card: null, lastCard: '', prompt: null, stage: null };
const CONTESTANT_STAGE = Object.freeze({
  booths: Object.freeze([156, 372, 588, 804]),
  spawnY: 256,
  aisleY: 410,
  exitX: 1016,
  hold: 0.9,
  speed: 300,
  stagger: 0.09,
  duration: 4.6,
});
function arcadeInputBlocked() {
  return !!state.roomBriefing || state.entrance?.active === true || (state.arcadeInputLock || 0) > 0;
}
function arcadeBeginEntrance() {
  state.entrance = { active: true, t: 0 };
  setPhase('intro');
  state.phaseT = 0;
  state.banner = null;
  state.caption = 'CONTESTANT STAGE / Four booths. Down the aisle, then through the right door to the Money Pit.';
  state.captionT = 8;
  $('a11yStatus').textContent =
    'Contestant stage. Four numbered booths. The contestants will run down from their booths and through the door on the right to begin.';
  clearInputs();
  arcadePositionContestants(0);
}
function arcadeStageSlot(q) {
  return Number.isInteger(q.pid) ? clamp(q.pid, 0, 3) : 0;
}
function arcadePositionContestants(t) {
  const team = coop.running ? coop.players.filter((q) => q.connected) : [p];
  const s = CONTESTANT_STAGE,
    down = s.aisleY - s.spawnY;
  for (const q of team) {
    const slot = arcadeStageSlot(q),
      elapsed = Math.max(0, t - s.hold - slot * s.stagger),
      distance = elapsed * s.speed;
    q.x = Math.min(s.exitX, s.booths[slot] + Math.max(0, distance - down));
    q.y = s.spawnY + Math.min(down, distance);
    q.aim = distance < down ? Math.PI / 2 : 0;
    q.moving = distance > 0 && q.x < s.exitX;
    q.walk = elapsed * 13;
    q.rollT = 0;
  }
}
function arcadeEntranceStep(dt) {
  const a = state.entrance;
  a.t += dt;
  state.phaseT = a.t;
  arcadePositionContestants(a.t);
  if (a.t >= CONTESTANT_STAGE.duration) {
    a.active = false;
    clearInputs();
    placeAtEntry(3);
    state.banner = null;
    startWave(0);
    touchHintUntil = clock + 6;
    state.arcadeInputLock = 0.15;
  }
}
function arcadeShowRules(id) {
  // Ordinary circuit rooms and their secrets start without an instruction pause.
  if (!THEMED_ROOMS.has(id) && !THEMED_ROOMS.has(SECRETS[id]?.parent)) return;
  const cfg = roomDef(id);
  let rule = ARCADE_RULES[id];
  if (!rule && cfg.kind === 'secretBonus')
    rule = {
      action: 'BONUS ROOM!',
      steps: ['Collect as many prizes as you can.', 'Watch the bonus timer.', 'When it ends, use the return door.'],
    };
  if (!rule && cfg.kind === 'lounge')
    rule = {
      action: 'TAKE YOUR PRIZES',
      steps: [
        'This room is safe. Take the prizes.',
        'There is no timer. Collect the supplies.',
        'Leave through the marked return door.',
      ],
    };
  if (!rule) return;
  state.roomBriefing = { id, t: 0, duration: 4.5, action: rule.action, steps: rule.steps };
  state.banner = null;
  clearInputs();
  $('a11yStatus').textContent =
    cfg.name + '. ' + rule.action + '. ' + rule.steps.join(' ') + ". Combat is paused. Enter or Let's go to start.";
}
function arcadeDismissRules() {
  if (!state.roomBriefing) return false;
  if (coop.running && coop.role === 'client') return coopAction('briefing-skip');
  state.roomBriefing = null;
  state.arcadeInputLock = 0.18;
  if (isX() && xData()) {
    xData().ready = 0;
    if (xData().stage === 'intro') xData().stage = 'objective';
  }
  if (isHalo() && hState()) hState().ready = 0;
  clearInputs();
  canvas.focus({ preventScroll: true });
  arcadeHUD();
  return true;
}
function arcadeContextPrompt() {
  if (state.mode !== 'play' || state.roomBriefing || state.entrance?.active || p.deadT > 0 || state.lives <= 0)
    return '';
  const key = touch.used ? 'ROOM ACTION' : 'T / Y';
  const room = isTilt() ? tState() : isRobotron() ? rState() : null;
  if (state.phase === 'combat' && room?.noticeT > 0 && room.notice) return room.notice.replaceAll('T:', key + ':');
  if (isX() && state.phase === 'combat') {
    const x = xData();
    if (x.stage === 'boss') return xBossHint();
    if (x.id === 'haunted') {
      if (p.xTether >= 0) return key + ': RELEASE · GUIDE THE SPIRIT ONTO A TRAP';
      if (enemies.some((e) => !e.dead && e.xWeak > 0 && e.xHeld < 0 && dist(e, p) < 200))
        return key + ': TETHER THE GLOWING SPIRIT';
      return 'SHOOT TO WEAKEN → TETHER → DRAG TO A TRAP';
    }
    if (x.id === 'train') return key + ': JUMP CARRIAGES · AIM AT THE NEXT ROOF';
    if (x.id === 'paint') {
      const pad = x.pads.find((pad) => !pad.done && dist(p, pad) < 56);
      return pad
        ? 'PAINT THIS PRESS · STAY ' + Math.max(0, 4 - pad.progress).toFixed(1) + 's'
        : key + ': SQUID ROLL · INK AND HOLD ALL 3 PRESSES';
    }
    if (x.id === 'drift') return key + ': BRAKE + PULL · ' + (p.xCargo || 0) + '/3 SALVAGE';
    if (x.id === 'powder') return key + ': BOMB · SHOOT THE FUSE · ESCAPE THE CROSS BLAST';
  }
  if (state.phase === 'combat')
    return (
      {
        tilt: key + ': CATCH BALL → AIM → ' + key + ': LAUNCH',
        gauntlet: key + ': POTION · 4 GENERATORS → 2 KEYS → KING',
        robotron: key + ': EMP · TOUCH HUMANS TO RESCUE',
        halo:
          key +
          ': GRENADE · ' +
          ({ hunters: 'FLANK THE HUNTERS', zealot: 'PLASMA BREAKS HIS SHIELD', extract: 'HOLD THE LANDING PAD' }[
            hState()?.stage
          ] || 'CAPTURE THE 3 RELAYS'),
        geometry: 'HIT SNAKE HEADS · FLANK RED SHIELDS',
      }[circuit.current] || ''
    );
  return '';
}
function arcadeHUD() {
  if (!arcadeLocal.card) return;
  const b = state.roomBriefing,
    visible = !!b && state.mode === 'play';
  arcadeLocal.card.hidden = !visible;
  if (visible) {
    const signature = JSON.stringify([b.id, b.action, b.steps, touch.used]);
    if (arcadeLocal.lastCard !== signature) {
      arcadeLocal.lastCard = signature;
      $('arcadeRuleRoom').textContent = roomDef(b.id).name;
      $('arcadeRuleTitle').textContent = b.action;
      $('arcadeRuleSteps').innerHTML = ((touch.used && ARCADE_RULES[b.id]?.touchSteps) || b.steps)
        .map(
          (s, i) =>
            '<div class="arcade-rule-step"><b>' +
            String(i + 1).padStart(2, '0') +
            '</b><span>' +
            escapeHTML(s.replaceAll('T:', touch.used ? 'ROOM ACTION:' : 'T / Y:')) +
            '</span></div>',
        )
        .join('');
      $('arcadeRuleIcon').innerHTML = menuIcon(b.id);
      $('arcadePerkRule').textContent = startingPerksEnabled(b.id) ? '' : 'STARTING PERKS OFF · EARNED STATS STAY';
    }
    $('arcadeRuleBar').style.transform = 'scaleX(' + clamp(1 - b.t / b.duration, 0, 1) + ')';
  }
  const prompt = arcadeContextPrompt();
  arcadeLocal.prompt.hidden = !prompt;
  hudText(arcadeLocal.prompt, prompt);
  document.body.classList.toggle('arcade-entrance', !!state.entrance?.active && state.mode !== 'title');
}
function arcadeStageLayout() {
  const portrait = view.h > view.w * 1.1,
    w = portrait ? 480 : 960,
    h = portrait ? Math.round(clamp((view.h / view.w) * 480, 620, 1120) / 2) * 2 : 560;
  return {
    w,
    h,
    portrait,
    boothW: portrait ? 84 : 136,
    booths: portrait ? [76, 184, 292, 400] : CONTESTANT_STAGE.booths,
    spawnY: portrait ? Math.round((h * 0.39) / 2) * 2 : 256,
    aisleY: portrait ? Math.round((h * 0.73) / 2) * 2 : 410,
  };
}
function arcadeStageScreenPosition(q, layout) {
  const s = CONTESTANT_STAGE,
    slot = arcadeStageSlot(q),
    x0 = layout.booths[slot];
  return q.y < s.aisleY
    ? { x: x0, y: layout.spawnY + ((q.y - s.spawnY) / (s.aisleY - s.spawnY)) * (layout.aisleY - layout.spawnY) }
    : { x: x0 + ((q.x - s.booths[slot]) / (s.exitX - s.booths[slot])) * (layout.w + 32 - x0), y: layout.aisleY };
}
function arcadeDrawEntrance() {
  // Draw at the same two-world-unit pixel scale as the game's 16x18 player sprite.
  // Nearest-neighbour compositing keeps the room crisp in portrait and landscape.
  const layout = arcadeStageLayout(),
    { w, h, booths, spawnY, aisleY, boothW, portrait } = layout,
    team = coop.running ? coop.players.filter((q) => q.connected) : [p];
  if (!arcadeLocal.stage) arcadeLocal.stage = document.createElement('canvas');
  const stage = arcadeLocal.stage;
  if (stage.width !== w / 2 || stage.height !== h / 2) {
    stage.width = w / 2;
    stage.height = h / 2;
  }
  const g = stage.getContext('2d');
  g.setTransform(0.5, 0, 0, 0.5, 0, 0);
  g.imageSmoothingEnabled = false;
  const r = (x, y, width, height, color) => rect(x, y, width, height, color, g),
    text = (label, x, y, size, color, align = 'center') => {
      const left =
        x - (align === 'center' ? textWidth(label, size) / 2 : align === 'right' ? textWidth(label, size) : 0);
      pxText(label, Math.round(left / 2) * 2, Math.round(y / 2) * 2, size, color, 'left', true, g);
    };
  const ink = '#07121b',
    blue = '#163bc8',
    bright = '#4168f0',
    pink = '#ed2998',
    gold = '#ffdb37',
    cream = '#fff0bd';
  r(0, 0, w, h, '#070f29');
  r(12, 12, w - 24, h - 24, ink);
  r(18, 18, w - 36, h - 36, blue);
  r(30, 124, w - 60, h - 158, '#162967');
  for (let y = 132; y < h - 36; y += 32)
    for (let x = 36; x < w - 36; x += 32) {
      r(x, y, 30, 30, (((x + y) / 32) | 0) % 2 ? '#192f77' : '#1c3480');
      r(x, y, 30, 2, '#294695');
    }
  // Raised perimeter, squared curtain folds, and a bulb-lit pixel marquee.
  for (const x of [18, w - 30]) {
    r(x, 24, 12, h - 50, pink);
    r(x + 4, 24, 4, h - 50, '#a91877');
  }
  r(30, h - 42, w - 60, 12, ink);
  r(30, h - 42, w - 60, 4, gold);
  r(30, 122, w - 60, 10, ink);
  r(30, 122, w - 60, 4, gold);
  const signW = portrait ? 392 : 550,
    signX = (w - signW) / 2;
  r(signX + 8, 28, signW, 96, ink);
  r(signX, 20, signW, 96, ink);
  r(signX + 4, 24, signW - 8, 88, gold);
  r(signX + 10, 30, signW - 20, 76, pink);
  r(signX + 16, 36, signW - 32, 64, blue);
  for (let x = signX + 14; x < signX + signW - 12; x += 24) {
    const lit = (Math.floor(state.phaseT * 6) + Math.round(x / 24)) % 4 !== 0;
    r(x, 24, 6, 6, lit ? cream : '#b98c27');
    r(x, 106, 6, 6, lit ? cream : '#b98c27');
  }
  text('BIG MONEY', w / 2, 36, 4, gold);
  text('BIG PRIZES TV', w / 2, 68, 4, gold);
  text('CONTESTANT STAGE', w / 2, portrait ? 162 : 140, 2, cream);
  // Four open-front booths; empty seats remain visible in solo and smaller parties.
  booths.forEach((x, i) => {
    const occupied = team.some((q) => arcadeStageSlot(q) === i),
      accent = occupied ? (coop.running ? COOP_COLORS[i] : C.cyan) : '#7088c9',
      left = x - boothW / 2,
      top = spawnY - 62;
    r(left + 6, top + 10, boothW, 108, '#080f30');
    r(left, top, boothW, 102, ink);
    r(left + 6, top + 6, boothW - 12, 94, bright);
    r(left + 12, top + 24, boothW - 24, 78, '#263f91');
    r(left, top, boothW, 10, pink);
    r(left + 6, top, boothW - 12, 4, gold);
    r(left, top + 10, 8, 96, blue);
    r(left + boothW - 8, top + 10, 8, 96, blue);
    r(left + 8, top + 20, boothW - 16, 12, ink);
    r(left + 12, top + 22, boothW - 24, 4, '#778eec');
    r(x - 24, top - 32, 48, 26, ink);
    r(x - 22, top - 30, 44, 22, occupied ? pink : '#253c81');
    text('P' + (i + 1), x, top - 26, 2, occupied ? gold : '#9caedc');
    // Side consoles leave a clear opening straight down to the common aisle.
    r(left + 8, top + 46, 12, 24, ink);
    r(left + 10, top + 48, 8, 6, accent);
    r(left + 10, top + 60, 4, 4, gold);
    r(left + boothW - 20, top + 46, 12, 24, ink);
    r(left + boothW - 18, top + 48, 8, 6, pink);
    r(left + boothW - 18, top + 60, 4, 4, cream);
    r(x - 18, top + 94, 36, 16, '#263f91');
    r(left + 14, top + 102, (boothW - 64) / 2, 4, occupied ? gold : '#4760a0');
    r(x + 18, top + 102, (boothW - 64) / 2, 4, occupied ? gold : '#4760a0');
    if (!occupied) text('OPEN', x, spawnY, 2, '#9babd7');
    for (let y = spawnY + 68; y < aisleY - 28; y += 32) {
      r(x - 2, y, 4, 10, '#9a8144');
      r(x - 8, y + 8, 16, 4, gold);
      r(x - 4, y + 12, 8, 4, gold);
    }
  });
  // Shared pink aisle turns toward a real opening in the right-hand room wall.
  r(44, aisleY - 24, w - 62, 50, ink);
  r(44, aisleY - 20, w - 62, 42, '#7d246a');
  r(44, aisleY - 20, w - 62, 4, pink);
  r(44, aisleY + 18, w - 62, 4, gold);
  for (let x = 64; x < w - 90; x += 80) {
    r(x, aisleY - 2, 18, 4, gold);
    r(x + 14, aisleY - 8, 4, 16, gold);
    r(x + 18, aisleY - 4, 4, 8, gold);
  }
  const doorX = w - 42;
  r(doorX - 12, aisleY - 54, 54, 108, ink);
  r(doorX - 4, aisleY - 44, 46, 88, '#020814');
  r(doorX - 4, aisleY + 16, 46, 8, '#332341');
  r(doorX - 4, aisleY - 48, 46, 4, gold);
  r(doorX - 4, aisleY + 46, 46, 4, gold);
  r(doorX - 8, aisleY - 44, 4, 88, pink);
  for (let y = aisleY - 40; y < aisleY + 40; y += 16) r(doorX + 4, y, 6, 8, '#a17c36');
  r(w - 150, aisleY - 88, 126, 24, ink);
  text('ARENA >', w - 88, aisleY - 83, 2, gold);
  // These are the exact ordinary-game sprites, not the Paint room's ink characters.
  for (const q of team) {
    if (q.x >= CONTESTANT_STAGE.exitX) continue;
    const pos = arcadeStageScreenPosition(q, layout),
      x = Math.round(pos.x / 2) * 2,
      y = Math.round(pos.y / 2) * 2,
      frame = q.moving ? Math.floor(q.walk) % 2 : 0,
      color = coop.running ? COOP_COLORS[q.pid] : C.cyan;
    r(x - 14, y + 10, 28, 6, '#090f3588');
    g.drawImage(spriteCache.player[frame], x - 16, y - 22, 32, 36);
    r(x - 2, y - 32, 4, 4, color);
    text('P' + (arcadeStageSlot(q) + 1), x, y - 50, 2, color);
  }
  // The front edge occludes the feet at the door threshold, as in the arena.
  r(doorX - 12, aisleY + 48, 54, 8, ink);
  r(doorX - 12, aisleY + 48, 54, 4, pink);
  text(
    state.phaseT < CONTESTANT_STAGE.hold ? 'CONTESTANTS, GET READY!' : 'LET THE SHOW BEGIN!',
    w / 2,
    h - 96,
    portrait ? 2 : 4,
    gold,
  );
  text('NEXT: THE MONEY PIT', w / 2, h - 62, 2, cream);
  const scale = Math.min(view.w / w, view.h / h);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  rect(0, 0, view.w, view.h, '#070f29');
  ctx.drawImage(
    stage,
    Math.round((view.w - w * scale) / 2),
    Math.round((view.h - h * scale) / 2),
    w * scale,
    h * scale,
  );
  ctx.restore();
}
function arcadeSetupPresentation() {
  $('coopPerk').innerHTML = Object.entries(STARTING_PERKS)
    .map(([id, perk]) => '<option value="' + id + '">' + id + ' · ' + escapeHTML(perk.name) + '</option>')
    .join('');
  const style = document.createElement('style');
  style.textContent = `
 body.paint-room #game{image-rendering:auto}
 body.arcade-entrance #game{image-rendering:pixelated}
 body.paint-room .scanlines{display:none}
 body.arcade-entrance .compact-hud,body.arcade-entrance #arenaView,body.arcade-entrance #touchPulse,body.arcade-entrance #inputHint,body.arcade-entrance #coopTeam,body.arcade-entrance #touchHint{display:none!important}
 .arcade-rule-screen{position:absolute;inset:0;z-index:20;display:grid;place-items:center;padding:14px;background:#071229ad;pointer-events:auto}
 .arcade-rule-screen[hidden],.arcade-prompt[hidden]{display:none}
 .arcade-rule-card{position:relative;width:min(680px,100%);max-height:100%;overflow:auto;background:#fff0c7;color:#101529;border:5px solid #101529;box-shadow:9px 9px 0 #e92c97;padding:20px 24px 16px;transform:rotate(-1deg);text-align:center}
 .arcade-rule-card p{margin:0;color:#1c3ed0;font:700 12px system-ui;letter-spacing:1.2px}.arcade-rule-card h2{margin:6px 0 16px;font:clamp(22px,4vw,36px)/1.05 Showtime,Impact,sans-serif;color:#11152b;letter-spacing:.3px}
 .arcade-rule-icon{float:right;width:46px;height:46px;color:#e82796}.arcade-rule-icon svg{width:100%;height:100%;fill:none;stroke:currentColor;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}
 .arcade-rule-steps{display:grid;gap:9px;text-align:left}.arcade-rule-step{display:flex;align-items:center;gap:13px;background:#173ddd;color:#fff8df;border:3px solid #11152b;padding:9px 14px;box-shadow:3px 3px 0 #11152b}.arcade-rule-step b{font:29px Showtime,Impact,sans-serif;color:#ffdd31}.arcade-rule-step span{font:700 17px/1.25 system-ui}
 .arcade-rule-card button{margin:17px auto 10px;background:#ef3097;color:#fff6d6;border:3px solid #11152b;box-shadow:3px 3px 0 #11152b;min-height:44px;padding:8px 30px;font:23px Showtime,Impact,sans-serif;cursor:pointer}.arcade-rule-card button:focus-visible{outline:3px solid #123bd5;outline-offset:4px}
 .theme-perks-off #touchPulse{display:none!important}
 #arcadePerkRule:not(:empty){margin-top:12px;font-weight:800;color:#173ddd}
 .arcade-rule-foot{font:700 11px system-ui;color:#37394d}.arcade-rule-progress{height:5px;background:#bcb8a5;margin-top:10px;overflow:hidden}.arcade-rule-progress i{display:block;height:100%;background:#e92c97;transform-origin:left}
 .arcade-prompt{position:absolute;left:50%;bottom:92px;transform:translateX(-50%);z-index:8;max-width:calc(100% - 24px);width:max-content;padding:7px 13px;border:2px solid #11162c;background:#fff0c7;color:#101529;box-shadow:3px 3px 0 #e92c97;font:800 clamp(10px,1.4vw,13px)/1.3 system-ui;text-align:center;pointer-events:none}
 @media(max-width:600px){.arcade-rule-card{padding:14px 12px 12px;box-shadow:5px 5px 0 #e92c97}.arcade-rule-step{padding:8px 10px;gap:9px}.arcade-rule-step span{font-size:14px}.arcade-rule-icon{width:30px;height:30px}.arcade-prompt{bottom:105px}}
 @media(max-height:500px){.arcade-rule-screen{padding:7px}.arcade-rule-card{padding:10px 14px}.arcade-rule-card h2{font-size:22px;margin:4px 0 8px}.arcade-rule-steps{grid-template-columns:repeat(3,1fr);gap:6px}.arcade-rule-step{display:block;text-align:center;padding:6px}.arcade-rule-step b{display:block;font-size:22px}.arcade-rule-step span{font-size:12px}.arcade-rule-card button{margin:9px auto 5px;font-size:19px}.arcade-prompt{bottom:57px}}
 `;
  document.head.append(style);
  const wrap = $('screenWrap');
  arcadeLocal.card = document.createElement('div');
  arcadeLocal.card.className = 'arcade-rule-screen';
  arcadeLocal.card.id = 'arcadeRules';
  arcadeLocal.card.hidden = true;
  arcadeLocal.card.setAttribute('role', 'region');
  arcadeLocal.card.setAttribute('aria-label', 'Room instructions. Combat paused.');
  arcadeLocal.card.innerHTML =
    '<div class="arcade-rule-card"><div class="arcade-rule-icon" id="arcadeRuleIcon"></div><p id="arcadeRuleRoom"></p><h2 id="arcadeRuleTitle"></h2><div class="arcade-rule-steps" id="arcadeRuleSteps"></div><div id="arcadePerkRule" class="arcade-rule-foot"></div><button id="arcadeRuleGo" type="button">LET\'S GO!</button><div class="arcade-rule-foot">COMBAT PAUSED · ENTER / A TO START · AUTO STARTS</div><div class="arcade-rule-progress"><i id="arcadeRuleBar"></i></div></div>';
  wrap.append(arcadeLocal.card);
  $('arcadeRuleGo').addEventListener('click', arcadeDismissRules);
  arcadeLocal.prompt = document.createElement('div');
  arcadeLocal.prompt.className = 'arcade-prompt';
  arcadeLocal.prompt.id = 'arcadePrompt';
  arcadeLocal.prompt.hidden = true;
  wrap.append(arcadeLocal.prompt);
  window.addEventListener(
    'keydown',
    (e) => {
      if (state.mode === 'play' && state.roomBriefing && e.code === 'Tab') {
        e.preventDefault();
        e.stopImmediatePropagation();
        $('arcadeRuleGo').focus();
        return;
      }
      if (state.mode === 'play' && state.roomBriefing && ['Enter', 'Space', 'KeyT'].includes(e.code)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!e.repeat) arcadeDismissRules();
      }
    },
    true,
  );
}
