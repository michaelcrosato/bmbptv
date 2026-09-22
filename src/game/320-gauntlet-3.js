function gDrawWorld() {
  const g = gState();
  if (!g) return;
  ctx.drawImage(floorCanvas, 0, 0);
  drawExtendedFloor();
  gDrawTeleports();
  for (let i = 0; i < 3; i++) gDrawTrap(i);
  if (!g.bossDead && g.stage === 'seals') {
    const fake = { type: 'gWarden', x: 480, y: 181, r: 27, walk: 0, gPhase: 1, gPause: 1, hp: 1, maxHp: 1 };
    ctx.globalAlpha = 0.48;
    upright(480, 181, () => gDrawMonster(fake));
    ctx.globalAlpha = 1;
    ctx.globalAlpha = 0.22;
    gRune(480, 181, 56, '#bc99d5', fx ? g.time * 0.12 : 0);
    ctx.globalAlpha = 1;
    upright(480, 236, () => pxText('WARDED / ' + (4 - g.destroyed) + ' SEALS', 480, 236, 0.8, '#cab5ce', 'center'));
  }
  if (!p.gChosen && state.phase === 'combat') {
    let index = 0;
    for (const h of Object.values(G_HEROES)) {
      const x = 384 + index++ * 64;
      ctx.globalAlpha = 0.65;
      gRune(x, 440, 20, h.color, 0);
      ctx.globalAlpha = 1;
      upright(x, 440, () => {
        pxText(h.name[0], x, 435, 1.2, h.color, 'center');
        pxText(h.name, x, 466, 0.55, h.color, 'center');
      });
    }
  }
  for (const i of pickups) if (!i.collected) upright(i.x, i.y, () => gDrawPickup(i));
  for (const w of gWalls()) if (!w.key) gStone(w);
  for (const gate of G_GATES) gDrawGate(gate, g[gate.key]);
  // Outer stonework replaces the studio wall and audience.
  for (const w of [
    { x: 24, y: 24, w: 912, h: 40 },
    { x: 24, y: 494, w: 912, h: 40 },
    { x: 24, y: 64, w: 32, h: 430 },
    { x: 904, y: 64, w: 32, h: 430 },
  ])
    gStone(w, true);
  for (let i = 0; i < 4; i++) gDrawArch(i);
  for (const [x, y] of G_TORCHES) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = fx ? 0.7 + 0.08 * Math.sin(g.time * 8 + x) : 0.65;
    ctx.drawImage(gTorch, x - 96, y - 93);
    ctx.restore();
    upright(x, y, () => {
      rect(x - 3, y - 3, 6, 13, '#211e19');
      rect(x - 5, y - 3, 10, 4, '#87795d');
      const flick = fx ? Math.sin(g.time * 15 + x) * 2 : 0;
      gPath(
        [
          [x - 6, y - 4],
          [x - 5, y - 12],
          [x, y - 22 - flick],
          [x + 2, y - 11],
          [x + 6, y - 5],
          [x + 1, y - 1],
        ],
        '#e48e46',
      );
      gPath(
        [
          [x - 3, y - 5],
          [x, y - 15 - flick],
          [x + 3, y - 5],
        ],
        '#ffe1a0',
      );
    });
  }
  drawPerkEffects();
  for (const h of hazards) {
    const f = 1 - h.t / h.max;
    ctx.globalAlpha = 0.15;
    ellipse(h.x, h.y, h.r, h.r, '#dbaeef');
    ctx.globalAlpha = 0.8;
    gRune(h.x, h.y, h.r, '#d9a6e4', fx ? g.time : 0);
    ring(h.x, h.y, Math.max(2, h.r * (1 - f)), '#fff0c2', 2);
    ctx.globalAlpha = 1;
  }
  for (const e of enemies)
    if (e.type === 'gWarden' && e.gAction === 'charge' && e.gWindup > 0) {
      ctx.save();
      ctx.globalAlpha = 0.25;
      line(e.x, e.y, e.x + e.gVX * 0.65, e.y + e.gVY * 0.65, '#f49e83', e.r * 2);
      ctx.globalAlpha = 0.8;
      ctx.setLineDash([8, 8]);
      line(e.x, e.y, e.x + e.gVX * 0.65, e.y + e.gVY * 0.65, '#efc991', 2);
      ctx.restore();
    }
  const units = enemies.filter((e) => !e.dead).map((q) => ({ q, player: false }));
  for (const q of coop.running ? coop.players : [p])
    if (q.deadT <= 0 && (coop.running ? q.lives > 0 : state.lives > 0)) units.push({ q, player: true });
  units.sort((a, b) => cameraDepth(a.q) - cameraDepth(b.q));
  for (const { q, player } of units)
    upright(q.x, q.y, () => (player ? gDrawHero(q) : isGEnemy(q) ? gDrawMonster(q) : drawUnit(q, q.type)));
  for (const gift of sponsorGifts) upright(gift.x, gift.y, () => drawSponsorGift(gift));
  drawCircuitWorld();
  gDrawShots();
  drawExpansionEffects();
  drawEffects();
  gDrawFX();
  if (mouse.active && state.mode === 'play' && !touch.used) {
    ring(mouse.x, mouse.y, 6, gHero().color, 1);
    line(mouse.x - 10, mouse.y, mouse.x + 10, mouse.y, gHero().color, 1);
    line(mouse.x, mouse.y - 10, mouse.x, mouse.y + 10, gHero().color, 1);
  }
}
function gGuide(open = true) {
  menuThemeGuide('gauntlet', open !== false);
}
function gPractice(hero = 'warrior') {
  if (!devSessionAllowed()) return;
  devBuiltIn('gauntlet');
  dev.values['gnt.hero'] = hero;
  dev.values['gnt.startStage'] = 'dungeon';
  devStart('gauntlet');
  p.gChosen = true;
  gSetHero(p, hero, true);
  $('gntGuide').classList.add('hidden');
}
function gDev(action) {
  if (!dev.active || !devSessionAllowed()) {
    devStatus('Start a local test first.');
    return;
  }
  if (!gState()) {
    devStatus('Open the Gauntlet room first.');
    return;
  }
  const back = state.mode;
  state.mode = 'play';
  try {
    const g = gState();
    if (action === 'keys') g.keys = 2;
    if (action === 'potions') p.gPotions = dv('gnt.potionCap', 3);
    if (action === 'food') gDrop('gFood', p.x + 40, p.y);
    if (action === 'vitality') p.gHP = p.gHPMax;
    if (action === 'hero') gSetHero(p, dev.values['gnt.hero'], true);
    if (action === 'seals') {
      for (const e of [...enemies])
        if (e.type === 'gGenerator' && !e.dead) {
          e.spawn = 0;
          damageEnemy(e, 1e6, true, 'magic');
        }
    }
    if (action === 'king') gSkipToBoss();
    if (action === 'killKing') {
      const e = enemies.find((e) => e.type === 'gWarden');
      if (e) {
        e.spawn = 0;
        e.gPause = 0;
        const old = dev.values['gnt.holdKing'];
        dev.values['gnt.holdKing'] = false;
        damageEnemy(e, 1e6, true, 'gauntletFinish');
        dev.values['gnt.holdKing'] = old;
      }
    }
    if (action === 'death') gSpawn('gDeath', p.x < 480 ? 840 : 120, p.y < 280 ? 440 : 120);
    if (action === 'burst') gBurst(p.x + 45, p.y, '#e4c98f', 3);
  } finally {
    state.mode = back;
    devStatus('Gauntlet test action applied.');
    devReadouts();
    gHUD();
  }
}
function gSetup() {
  const style = document.createElement('style');
  style.id = 'gauntletStyles';
  style.textContent = `
 #gntTry{width:100%;margin:10px 0 0;border-color:#be9a5d;background:linear-gradient(110deg,#493b26,#20352b);color:#f2d899;min-height:48px;letter-spacing:1.5px}.gnt-guide{background:#07110fef;backdrop-filter:blur(7px)}.gnt-guide-card{width:min(850px,100%);max-height:100%;overflow:auto;background:linear-gradient(135deg,#26352b,#101d1b);border:1px solid #8c895a;padding:28px;box-shadow:0 0 0 5px #17231cc0,12px 15px 0 #0004}.gnt-guide-top{display:flex;justify-content:space-between;gap:20px;align-items:start}.gnt-guide-top h2{font:48px/1 var(--display);letter-spacing:1px;color:#ecd094;margin:9px 0 13px}.gnt-eyebrow{font-size:10px;letter-spacing:3px;color:#9cb49a}.gnt-guide-copy{font:12px/1.8 var(--mono);color:#c4ceb9;max-width:620px}.gnt-guide-heroes{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:21px 0}.gnt-hero-choice{text-align:left;border:1px solid #5c6b50;padding:17px 13px;background:#182821;color:#d0d8c3;min-height:176px}.gnt-hero-choice:hover:not(:disabled){background:#293d2d;border-color:var(--hero)}.gnt-hero-choice:disabled{opacity:1;cursor:default}.gnt-hero-choice b{display:block;font:21px var(--display);color:var(--hero);letter-spacing:1px;margin-bottom:8px}.gnt-hero-choice strong{display:block;font:9px/1.5 var(--mono);color:#decdae;margin-bottom:10px}.gnt-hero-choice span{display:block;font:10px/1.65 var(--mono)}.gnt-hero-choice small{display:block;font:bold 8px var(--mono);margin-top:13px;color:var(--hero);letter-spacing:1px}.gnt-guide-rules{display:grid;grid-template-columns:repeat(3,1fr);border:1px solid #4c5d49;margin-top:18px;gap:1px;background:#4c5d49}.gnt-guide-rules p{background:#1c2b23;padding:14px;margin:0;color:#acbca6;font:10px/1.7 var(--mono)}.gnt-guide-rules b{display:block;color:#e5c98c;font-size:11px;margin-bottom:5px}.gnt-guide-foot{color:#9aac96;font:10px/1.7 var(--mono);margin-bottom:0}.gnt-potion-icon{font-size:24px;color:#cba4ee}.gnt-section-note{color:#d2bd87!important}body.gauntlet-room #compactProtection{position:fixed;top:var(--gnt-protection-top,112px);left:calc(15px + var(--safe-left));font-size:9px;max-width:230px}
 @media(max-width:700px){.gnt-guide-card{padding:20px}.gnt-guide-top h2{font-size:34px}.gnt-guide-heroes{grid-template-columns:1fr 1fr}.gnt-hero-choice{min-height:150px}.gnt-guide-rules{grid-template-columns:1fr}.gnt-guide-rules p{padding:9px 12px}}

 @media(max-height:500px){.gnt-guide-heroes{margin:10px 0}.gnt-guide-top h2{font-size:30px}.gnt-hero-choice{min-height:0;padding:10px}.gnt-guide-rules{display:none}}
 `;
  document.head.append(style);
  const wrap = $('screenWrap'),
    tryButton = document.createElement('button');
  tryButton.id = 'gntTry';
  tryButton.className = 'secondary';
  tryButton.textContent = 'TRY THE GAUNTLET';
  $('geoPracticeBtn').before(tryButton);
  tryButton.onclick = () => gGuide();
  const guide = document.createElement('div');
  guide.id = 'gntGuide';
  guide.className = 'overlay hidden gnt-guide';
  guide.setAttribute('role', 'dialog');
  guide.setAttribute('aria-modal', 'true');
  guide.setAttribute('aria-labelledby', 'gntGuideTitle');
  guide.innerHTML =
    '<div class="gnt-guide-card"><header class="gnt-guide-top"><div><div class="gnt-eyebrow">GAUNTLET / DUNGEON CHAPTER 01</div><h2 id="gntGuideTitle">THE HOLLOW KEEP</h2></div><button class="secondary" id="gntGuideBack">BACK</button></header><p class="gnt-guide-copy">Break the summoning stones. Take the keys. Open the keep.<br>Four heroes. One cursed crown. Choose a hero to start a room test.</p><div class="gnt-guide-heroes">' +
    Object.entries(G_HEROES)
      .map(
        ([id, h]) =>
          '<button class="gnt-hero-choice" data-g-hero="' +
          id +
          '" style="--hero:' +
          h.color +
          '"><b>' +
          h.name +
          '</b><strong>' +
          h.weapon +
          '</strong><span>' +
          h.desc +
          '</span><small>START ROOM TEST</small></button>',
      )
      .join('') +
    '</div><div class="gnt-guide-rules"><p><b>01 / BREAK THE SEALS</b>Four generators create monsters until destroyed. The two lower generators drop keys. Collect all four chests to unlock the Relic Vault.</p><p><b>02 / SURVIVE THE KEEP</b>Hits reduce vitality. Zero vitality costs one life. Food restores vitality, but shots can destroy it. Purple pads teleport you. Spike plates warn before they activate.</p><p><b>03 / BREAK THE CROWN</b>Take two keys to the gold gate. All four seals must be broken before the King wakes. T, gamepad Y, or POTION clears nearby threats.</p></div><p class="gnt-guide-foot">Move and fire with the normal controls. Starting perks are off; earned sponsor stats stay. Special guns keep their normal timers. Death resists normal shots: use a potion or a wipe. An unofficial homage with original dungeon art.</p><p id="gntGuideFoot" class="gnt-guide-foot"></p></div>';
  wrap.append(guide);
  $('gntGuideBack').onclick = () => gGuide(false);
  guide.addEventListener('click', (e) => {
    const b = e.target.closest('[data-g-hero]');
    if (b && !b.disabled) gPractice(b.dataset.gHero);
  });
  const pause = document.createElement('button');
  pause.id = 'gntGuidePause';
  pause.className = 'secondary';
  pause.textContent = 'GAUNTLET / FIELD GUIDE';
  $('pauseHowBtn').after(pause);
  pause.onclick = () => gGuide();
  $('devOverlay').addEventListener('click', (e) => {
    const b = e.target.closest('[data-gauntlet]');
    if (b) gDev(b.dataset.gauntlet);
    const k = e.target.closest('[data-gnt-start]');
    if (k) {
      dev.values['gnt.startStage'] = k.dataset.gntStart;
      dev.values['test.weapon'] = 'blaster';
      devStart('gauntlet');
    }
  });
  window.addEventListener(
    'keydown',
    (e) => {
      if (state.mode === 'gntGuide') {
        if (e.code === 'Escape') {
          e.preventDefault();
          gGuide(false);
        }
        if (e.code === 'Tab') {
          const items = [...guide.querySelectorAll('button:not(:disabled)')];
          const first = items[0],
            last = items[items.length - 1];
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
        if (e.code !== 'Tab') e.stopImmediatePropagation();
        return;
      }
      if (
        e.code === 'KeyT' &&
        !e.repeat &&
        isGauntlet() &&
        state.mode === 'play' &&
        !e.target.closest('input,select,textarea')
      ) {
        e.preventDefault();
        e.stopImmediatePropagation();
        gPotion();
      }
    },
    true,
  );
}
