import { $, ctx } from '../../core/dom.js';
import { G_HEROES } from './data.js';
import {
  G_GATES,
  G_TORCHES,
  gBurst,
  gDrop,
  gHero,
  gPotion,
  gSetHero,
  gSkipToBoss,
  gSpawn,
  gState,
  gWalls,
  isGEnemy,
  isGauntlet,
} from './gauntlet-1.js';
import {
  gDrawArch,
  gDrawFX,
  gDrawGate,
  gDrawHero,
  gDrawMonster,
  gDrawPickup,
  gDrawShots,
  gDrawTeleports,
  gDrawTrap,
  gPath,
  gRune,
  gStone,
  gTorch,
} from './gauntlet-2.js';
import { drawExtendedFloor } from '../tilt/assault.js';
import { coop, settings } from '../../game/010-core.js';
import { setMode, world } from '../../game/018-state.js';
import { ellipse, floorCanvas, line, mouse, pxText, rect, ring, touch } from '../../game/030-font-sprites-prizes.js';
import { upright } from '../../game/080-camera-combat-a.js';
import { damageEnemy } from '../../game/090-pickups-damage.js';
import { drawCircuitWorld } from '../../game/180-circuit-travel.js';
import { drawUnit } from '../../game/210-update.js';
import { drawEffects, drawExpansionEffects, drawPerkEffects, drawSponsorGift } from '../../game/220-draw.js';
import { dev, dv } from '../../game/415-dev-tools-b.js';
import { devSessionAllowed, devStart, devStatus } from '../../game/420-dev-tools-2.js';
import { devBuiltIn } from '../../game/425-dev-tools-b.js';
import { devReadouts } from '../../game/430-dev-tools-3.js';
import { gHUD } from '../../game/470-arcade-presentation.js';
import { cameraDepth } from '../../game/480-view-route.js';
import { menuThemeGuide } from '../../game/520-menu.js';
import { keyRoute } from '../../game/550-menu-input.js';
export function gDrawWorld() {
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
    gRune(480, 181, 56, '#bc99d5', settings.fx ? g.time * 0.12 : 0);
    ctx.globalAlpha = 1;
    upright(480, 236, () => pxText('WARDED / ' + (4 - g.destroyed) + ' SEALS', 480, 236, 0.8, '#cab5ce', 'center'));
  }
  if (!world.p.gChosen && world.state.phase === 'combat') {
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
  for (const i of world.pickups) if (!i.collected) upright(i.x, i.y, () => gDrawPickup(i));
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
    ctx.globalAlpha = settings.fx ? 0.7 + 0.08 * Math.sin(g.time * 8 + x) : 0.65;
    ctx.drawImage(gTorch, x - 96, y - 93);
    ctx.restore();
    upright(x, y, () => {
      rect(x - 3, y - 3, 6, 13, '#211e19');
      rect(x - 5, y - 3, 10, 4, '#87795d');
      const flick = settings.fx ? Math.sin(g.time * 15 + x) * 2 : 0;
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
  for (const h of world.hazards) {
    const f = 1 - h.t / h.max;
    ctx.globalAlpha = 0.15;
    ellipse(h.x, h.y, h.r, h.r, '#dbaeef');
    ctx.globalAlpha = 0.8;
    gRune(h.x, h.y, h.r, '#d9a6e4', settings.fx ? g.time : 0);
    ring(h.x, h.y, Math.max(2, h.r * (1 - f)), '#fff0c2', 2);
    ctx.globalAlpha = 1;
  }
  for (const e of world.enemies)
    if (e.type === 'gWarden' && e.gAction === 'charge' && e.gWindup > 0) {
      ctx.save();
      ctx.globalAlpha = 0.25;
      line(e.x, e.y, e.x + e.gVX * 0.65, e.y + e.gVY * 0.65, '#f49e83', e.r * 2);
      ctx.globalAlpha = 0.8;
      ctx.setLineDash([8, 8]);
      line(e.x, e.y, e.x + e.gVX * 0.65, e.y + e.gVY * 0.65, '#efc991', 2);
      ctx.restore();
    }
  const units = world.enemies.filter((e) => !e.dead).map((q) => ({ q, player: false }));
  for (const q of coop.running ? coop.players : [world.p])
    if (q.deadT <= 0 && (coop.running ? q.lives > 0 : world.p.lives > 0)) units.push({ q, player: true });
  units.sort((a, b) => cameraDepth(a.q) - cameraDepth(b.q));
  for (const { q, player } of units)
    upright(q.x, q.y, () => (player ? gDrawHero(q) : isGEnemy(q) ? gDrawMonster(q) : drawUnit(q, q.type)));
  for (const gift of world.sponsorGifts) upright(gift.x, gift.y, () => drawSponsorGift(gift));
  drawCircuitWorld();
  gDrawShots();
  drawExpansionEffects();
  drawEffects();
  gDrawFX();
  if (mouse.active && world.state.mode === 'play' && !touch.used) {
    ring(mouse.x, mouse.y, 6, gHero().color, 1);
    line(mouse.x - 10, mouse.y, mouse.x + 10, mouse.y, gHero().color, 1);
    line(mouse.x, mouse.y - 10, mouse.x, mouse.y + 10, gHero().color, 1);
  }
}
export function gGuide(open = true) {
  menuThemeGuide('gauntlet', open !== false);
}
export function gPractice(hero = 'warrior') {
  if (!devSessionAllowed()) return;
  devBuiltIn('gauntlet');
  dev.values['gnt.hero'] = hero;
  dev.values['gnt.startStage'] = 'dungeon';
  devStart('gauntlet');
  world.p.gChosen = true;
  gSetHero(world.p, hero, true);
  $('gntGuide').classList.add('hidden');
}
export function gDev(action) {
  if (!dev.active || !devSessionAllowed()) {
    devStatus('Start a local test first.');
    return;
  }
  if (!gState()) {
    devStatus('Open the Gauntlet room first.');
    return;
  }
  const back = world.state.mode;
  setMode('play');
  try {
    const g = gState();
    if (action === 'keys') g.keys = 2;
    if (action === 'potions') world.p.gPotions = dv('gnt.potionCap');
    if (action === 'food') gDrop('gFood', world.p.x + 40, world.p.y);
    if (action === 'vitality') world.p.gHP = world.p.gHPMax;
    if (action === 'hero') gSetHero(world.p, dev.values['gnt.hero'], true);
    if (action === 'seals') {
      for (const e of [...world.enemies])
        if (e.type === 'gGenerator' && !e.dead) {
          e.spawn = 0;
          damageEnemy(e, 1e6, true, 'magic');
        }
    }
    if (action === 'king') gSkipToBoss();
    if (action === 'killKing') {
      const e = world.enemies.find((e) => e.type === 'gWarden');
      if (e) {
        e.spawn = 0;
        e.gPause = 0;
        const old = dev.values['gnt.holdKing'];
        dev.values['gnt.holdKing'] = false;
        damageEnemy(e, 1e6, true, 'gauntletFinish');
        dev.values['gnt.holdKing'] = old;
      }
    }
    if (action === 'death') gSpawn('gDeath', world.p.x < 480 ? 840 : 120, world.p.y < 280 ? 440 : 120);
    if (action === 'burst') gBurst(world.p.x + 45, world.p.y, '#e4c98f', 3);
  } finally {
    setMode(back);
    devStatus('Gauntlet test action applied.');
    devReadouts();
    gHUD();
  }
}
export function gSetup() {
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
  keyRoute((e) => {
    if (
      e.code === 'KeyT' &&
      !e.repeat &&
      isGauntlet() &&
      world.state.mode === 'play' &&
      !e.target.closest('input,select,textarea')
    ) {
      e.preventDefault();
      e.stopImmediatePropagation();
      gPotion();
    }
  });
}
