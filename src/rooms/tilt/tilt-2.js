import { ARENA_H, ARENA_W, BOUNDS } from '../../core/constants.js';
import { $, ctx } from '../../core/dom.js';
import { tBossWarning } from './assault.js';
import { T_BUMPERS, T_TARGETS } from './data.js';
import {
  T_COLORS,
  isTEnemy,
  isTilt,
  tAim,
  tDrawBumper,
  tDrawEnemy,
  tFinish,
  tFloor,
  tLocal,
  tMagnet,
  tMetal,
  tMultiball,
  tPath,
  tServe,
  tSkipBoss,
  tState,
  tText,
} from './tilt-1.js';
import { doors } from '../../content/doors.js';
import { WEAPONS } from '../../content/weapons.js';
import { clamp, coop, settings } from '../../game/010-core.js';
import { TUNING } from '../../game/015-tuning.js';
import { setMode, world } from '../../game/018-state.js';
import { ellipse, line, mouse, rect, ring, touch } from '../../game/030-font-sprites-prizes.js';
import { upright, view } from '../../game/080-camera-combat-a.js';
import { hasOpenDoor } from '../../game/170-rooms-blueprints-2.js';
import { drawCircuitWorld } from '../../game/180-circuit-travel.js';
import { buildGrid } from '../../game/200-player-enemies.js';
import { drawDoor, drawUnit } from '../../game/210-update.js';
import {
  drawEffects,
  drawExpansionEffects,
  drawExtendedFloor,
  drawPerkEffects,
  drawPickup,
  drawSponsorGift,
} from '../../game/220-draw.js';
import { coopDrawPlayer } from '../../game/265-coop-net-b.js';
import { devChoice, devField, devGroup } from '../../game/410-dev-tools-1.js';
import { dev, dv } from '../../game/415-dev-tools-b.js';
import { devSessionAllowed, devStart, devStatus } from '../../game/420-dev-tools-2.js';
import { devBuiltIn, devButton } from '../../game/425-dev-tools-b.js';
import { devReadouts } from '../../game/430-dev-tools-3.js';
import { AX, AY } from '../../game/460-adaptive-geometry.js';
import { tHUD } from '../../game/470-arcade-presentation.js';
import { menuThemeGuide } from '../../game/520-menu.js';
import { keyRoute } from '../../game/550-menu-input.js';
// Reserve a header and an action strip. The full table stays visible on a phone.
export function tDrawWorld() {
  const t = tState();
  if (!t) return;
  tFloor();
  drawExtendedFloor();
  tBossWarning();
  const active = t.stage !== 'clear';
  for (let x = 24, i = 0; x < ARENA_W - 20; x += 21, i++) {
    const lit = !settings.fx || (Math.floor(t.time * 5) + i) % 5 < 3;
    for (const y of [14, ARENA_H - 14]) {
      ellipse(x, y, 3.2, 3.2, lit ? '#f2d39b' : '#684333');
    }
  }
  if (!view.portrait) {
    tText('T I L T !', ARENA_W * 0.23, 31, 18, '#e6c28d');
    tText('BMBP / TABLE 01', ARENA_W * 0.78, 31, 11, '#d6b885');
  }
  for (let i = 0; i < T_TARGETS.length; i++) {
    const s = T_TARGETS[i],
      down = t.targets[i],
      color = T_COLORS[s.bank];
    ellipse(s.x, s.y + 5, 22, 18, '#03131e66');
    rect(s.x - 17, s.y - 17, 34, 34, down ? '#13292c' : '#9a926e');
    rect(s.x - 14, s.y - 15, 28, 29, down ? '#1e433e' : color);
    upright(s.x, s.y, () => {
      tText(down ? '✓' : s.l, s.x, s.y + 6, 18, down ? '#6aab94' : '#1b3237');
    });
    if (down) ring(s.x, s.y, 20, color, 1);
  }
  upright(AX(151), AY(315), () => tText('POWER', AX(151), AY(315), 9, T_COLORS[0]));
  upright(AX(810), AY(315), () => tText('AIM', AX(810), AY(315), 9, T_COLORS[2]));
  for (let i = 0; i < 3; i++) tDrawBumper(T_BUMPERS[i], i);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(AX(480) + side * 163, BOUNDS.b - 42);
    ctx.rotate(side * (t.flipper > 0 ? 0.5 : -0.1));
    tPath(
      [
        [0, -12],
        [-side * 102, -7],
        [-side * 119, 0],
        [-side * 102, 7],
        [0, 12],
      ],
      '#142229',
      1,
      true,
      true,
    );
    tPath(
      [
        [0, -9],
        [-side * 99, -5],
        [-side * 111, 0],
        [-side * 99, 5],
        [0, 9],
      ],
      t.lockT > 0 ? '#73675d' : '#d4d4b4',
      1,
      true,
      true,
    );
    line(0, -5, -side * 99, -2, '#f2bf7a', 2);
    tMetal(0, 0, 7);
    ctx.restore();
  }
  rect(AX(480) - 51, BOUNDS.b - 4, 102, 17, '#050d16');
  for (let i = 0; i < 9; i++)
    line(AX(480) - 46 + i * 11, BOUNDS.b - 4 + 2, AX(480) - 46 + i * 11, BOUNDS.b - 4 + 14, '#435359');
  tText('BALL RETURN / PLAYERS ARE SAFE', AX(480), ARENA_H - 29, 7, '#adbea9');
  if (active) {
    ctx.globalAlpha = 0.35;
    ring(AX(480), AY(412), 17, '#9ad9ca', 1);
    ctx.globalAlpha = 1;
  }
  drawPerkEffects();
  for (const h of world.hazards) {
    const f = 1 - h.t / h.max;
    ctx.globalAlpha = 0.18;
    ellipse(h.x, h.y, h.r, h.r, '#fa8b90');
    ctx.globalAlpha = 0.8;
    ring(h.x, h.y, h.r, '#f79d91', 2);
    ring(h.x, h.y, Math.max(2, h.r * (1 - f)), '#fff0c2', 1);
    ctx.globalAlpha = 1;
  }
  for (const item of world.pickups) if (!item.collected) upright(item.x, item.y, () => drawPickup(item));
  for (const e of world.enemies)
    if (!e.dead) upright(e.x, e.y, () => (isTEnemy(e) ? tDrawEnemy(e) : drawUnit(e, e.type)));
  for (const q of coop.running ? coop.players : [world.p])
    if (q.deadT <= 0 && (coop.running ? q.lives > 0 : world.p.lives > 0))
      upright(q.x, q.y, () => (coop.running ? coopDrawPlayer(q) : drawUnit(q, 'player')));
  for (const b of world.bullets) {
    line(
      b.px ?? b.x - b.vx * 0.014,
      b.py ?? b.y - b.vy * 0.014,
      b.x,
      b.y,
      b.tBounces ? '#f7d67f' : WEAPONS[b.type]?.color || '#b6f6da',
      2,
    );
  }
  for (const b of world.enemyBullets) {
    ellipse(b.x, b.y, b.r + 2, b.r + 2, '#703841');
    ellipse(b.x, b.y, b.r, b.r, '#ff969e');
  }
  for (const b of t.balls) {
    const trail = tLocal.trails.get(b.id) || [];
    if (settings.fx && dv('tilt.trails') && b.held < 0)
      for (let i = 1; i < trail.length; i++) {
        ctx.globalAlpha = (i / trail.length) * 0.33;
        line(
          trail[i - 1][0],
          trail[i - 1][1],
          trail[i][0],
          trail[i][1],
          b.charge >= 1 ? '#fbe1a7' : '#8be7d6',
          b.r * (i / trail.length) * 1.2,
        );
      }
    ctx.globalAlpha = 1;
    ellipse(b.x + 3, b.y + 7, 12, 8, '#03101a88');
    if (b.charge >= 1) {
      ctx.globalAlpha = 0.25;
      ring(b.x, b.y, 15, '#f5d88b', 2);
      ctx.globalAlpha = 1;
    }
    tMetal(b.x, b.y, b.r);
    if (b.held >= 0) {
      const q = (coop.running ? coop.players : [world.p]).find((q) => (q.pid ?? 0) === b.held);
      if (q) {
        const a = tAim(q, b);
        ctx.save();
        ctx.setLineDash([5, 6]);
        ctx.globalAlpha = 0.6;
        line(b.x, b.y, b.x + Math.cos(a) * 105, b.y + Math.sin(a) * 105, '#a1f7d9', 1.5);
        ctx.restore();
        upright(b.x, b.y - 19, () => tText('LAUNCH', b.x, b.y - 19, 7, '#baf5db'));
      }
    }
  }
  for (const f of tLocal.fx) {
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.a);
    ctx.globalAlpha = clamp(f.t / f.max, 0, 1);
    rect(-f.size, -1, f.size * 3, 2, f.color);
    ctx.restore();
  }
  drawExpansionEffects();
  drawEffects();
  for (const gift of world.sponsorGifts) upright(gift.x, gift.y, () => drawSponsorGift(gift));
  for (let i = 0; i < 4; i++) if (hasOpenDoor(i)) drawDoor(doors[i], i);
  drawCircuitWorld();
  if (mouse.active && world.state.mode === 'play' && !touch.used) {
    ring(mouse.x, mouse.y, 7, '#a8f4dc', 1);
    line(mouse.x - 11, mouse.y, mouse.x + 11, mouse.y, '#a8f4dc', 1);
    line(mouse.x, mouse.y - 11, mouse.x, mouse.y + 11, '#a8f4dc', 1);
  }
}
export function tGuide(open = true) {
  menuThemeGuide('tilt', open !== false);
}
export function tPractice(stage = 'banks') {
  if (!devSessionAllowed()) return;
  devBuiltIn('default');
  dev.values['test.room'] = 'tilt';
  dev.values['test.weapon'] = 'blaster';
  dev.values['test.lives'] = 5;
  dev.values['tilt.startStage'] = stage;
  devStart('tilt');
}
export function tDev(action) {
  if (!dev.active || !devSessionAllowed()) {
    devStatus('Start a local test first.');
    return;
  }
  if (!isTilt()) {
    devStatus('Enter the TILT room first.');
    return;
  }
  const old = world.state.mode;
  setMode('play');
  try {
    const t = tState();
    if (action === 'ball') tServe(world.p.x, world.p.y - 30, world.p.aim, world.p.pid ?? 0);
    if (action === 'banks') {
      t.targets.fill(true);
      t.banks.fill(true);
      tMultiball();
    }
    if (action === 'boss') tSkipBoss();
    if (action === 'cool') {
      t.heat = 0;
      t.lockT = 0;
    }
    if (action === 'tilt') {
      t.heat = 100;
      t.lockT = dv('tilt.lockSeconds');
    }
    if (action === 'finish') tFinish();
    if (action === 'magnet') tMagnet();
    if (action === 'clearBalls') {
      t.balls = [];
      t.serveT = 0.5;
    }
    buildGrid();
  } finally {
    setMode(old);
    devReadouts();
    tHUD();
    devStatus('TILT test action applied.');
  }
}
export function tDevSchema() {
  let g = devGroup(
    'tilt',
    'tiltStart',
    'The Million-Dollar Machine',
    'Local room tests. Steel balls break targets and the exposed boss core. Player shots steer balls.',
  );
  devChoice(
    g,
    'tilt.startStage',
    'Start stage',
    TUNING['tilt.startStage'],
    { banks: 'Target banks', multiball: 'Multiball', boss: 'The Tilt Engine' },
    'Next room',
  );
  devField(
    g,
    'tilt.enemyCap',
    'Maximum active table enemies',
    TUNING['tilt.enemyCap'],
    0,
    140,
    1,
    'enemies',
    'Next arrival',
  );
  devField(
    g,
    'tilt.spawnGap',
    'Time between assault groups',
    TUNING['tilt.spawnGap'],
    0.5,
    30,
    0.1,
    's',
    'Next arrival',
  );
  devField(g, 'tilt.supplyGap', 'Time between protection drops', TUNING['tilt.supplyGap'], 2, 60, 1, 's', 'Next drop');
  g = devGroup(
    'tilt',
    'tiltPhysics',
    'Steel balls and magnet',
    'Physics uses fixed steps and speed limits. The ball return cannot take a player life.',
    true,
  );
  devField(g, 'tilt.gravity', 'Ball pull toward return', TUNING['tilt.gravity'], 0, 300, 5, 'units/s²');
  devField(g, 'tilt.launchSpeed', 'Launch speed', TUNING['tilt.launchSpeed'], 150, 1000, 10, 'units/s', 'Next launch');
  devField(g, 'tilt.maxSpeed', 'Maximum ball speed', TUNING['tilt.maxSpeed'], 200, 1400, 10, 'units/s');
  devField(
    g,
    'tilt.shotImpulse',
    'Push from player shots',
    TUNING['tilt.shotImpulse'],
    20,
    500,
    10,
    'units/s',
    'Next shot',
  );
  devField(g, 'tilt.bumperKick', 'Push from bumpers', TUNING['tilt.bumperKick'], 0, 400, 5, 'units/s', 'Next bounce');
  devField(g, 'tilt.ballDamage', 'Base steel ball damage', TUNING['tilt.ballDamage'], 1, 100, 1, 'HP', 'Next hit');
  devField(g, 'tilt.ballCap', 'Maximum steel balls', TUNING['tilt.ballCap'], 1, 8, 1, 'balls', 'Next serve');
  devField(g, 'tilt.serveGap', 'Ball replacement interval', TUNING['tilt.serveGap'], 0.2, 10, 0.1, 's', 'Next serve');
  devField(g, 'tilt.magnetRange', 'Magnet catch range', TUNING['tilt.magnetRange'], 50, 1000, 5, 'units', 'Next catch');
  devField(
    g,
    'tilt.holdSeconds',
    'Time before automatic launch',
    TUNING['tilt.holdSeconds'],
    1,
    20,
    0.5,
    's',
    'Next catch',
  );
  devField(g, 'tilt.aimAssist', 'Small target aim correction', TUNING['tilt.aimAssist'], 0, 1);
  devField(g, 'tilt.shotBounces', 'Player shot bounces', TUNING['tilt.shotBounces'], 0, 8, 1, 'bounces', 'Next bounce');
  g = devGroup(
    'tilt',
    'tiltRisk',
    'Heat, payouts and the Engine',
    'Heat disables the magnet and return paddles. It does not remove player control.',
    true,
  );
  devField(
    g,
    'tilt.heatPerLaunch',
    'Heat per magnet launch',
    TUNING['tilt.heatPerLaunch'],
    0,
    100,
    1,
    '%',
    'Next launch',
  );
  devField(g, 'tilt.heatCool', 'Heat removed per second', TUNING['tilt.heatCool'], 1, 50, 1, '%/s');
  devField(g, 'tilt.lockSeconds', 'Tilt lock duration', TUNING['tilt.lockSeconds'], 0.5, 15, 0.5, 's', 'Next tilt');
  devField(
    g,
    'tilt.multiballSeconds',
    'Multiball length',
    TUNING['tilt.multiballSeconds'],
    1,
    90,
    1,
    's',
    'Next multiball',
  );
  devField(g, 'tilt.bossCycle', 'Boss shutter cycle', TUNING['tilt.bossCycle'], 2, 20, 0.1, 's');
  devField(g, 'tilt.bossOpen', 'Boss open time in each cycle', TUNING['tilt.bossOpen'], 1, 20, 0.1, 's');
  devField(g, 'tilt.bossFireGap', 'Boss shot interval', TUNING['tilt.bossFireGap'], 0.5, 12, 0.1, 's', 'Next attack');
  devField(g, 'tilt.sentryGap', 'Sentry shot interval', TUNING['tilt.sentryGap'], 0.5, 12, 0.1, 's', 'Next attack');
  devField(
    g,
    'tilt.enemyShotSpeed',
    'Enemy shot speed',
    TUNING['tilt.enemyShotSpeed'],
    40,
    500,
    5,
    'units/s',
    'Next shot',
  );
  devField(g, 'tilt.holdBoss', 'Do not defeat the final boss phase', TUNING['tilt.holdBoss'], 0, 1);
  devField(
    g,
    'tilt.bankValue',
    'Cash per completed target bank',
    TUNING['tilt.bankValue'],
    0,
    50000,
    100,
    'cash',
    'Next bank',
  );
  devField(g, 'tilt.jackpot', 'Room jackpot', TUNING['tilt.jackpot'], 0, 100000, 500, 'cash', 'Room clear');
  devField(g, 'tilt.particles', 'Table particle count', TUNING['tilt.particles'], 0, 3, 0.1, '×', 'Next burst');
  devField(g, 'tilt.trails', 'Steel ball trails', TUNING['tilt.trails'], 0, 1);
}
export function tSetup() {
  const wrap = $('screenWrap');
  const guide = document.createElement('div');
  guide.id = 'tiltGuide';
  guide.className = 'overlay hidden';
  guide.setAttribute('role', 'dialog');
  guide.setAttribute('aria-modal', 'true');
  guide.setAttribute('aria-labelledby', 'tiltHeading');
  wrap.append(guide);
  const title = document.createElement('button');
  title.id = 'tiltTry';
  title.className = 'secondary tilt-launch';
  title.textContent = 'TRY TILT / THE PINBALL ROOM';
  $('gntTry').after(title);
  title.onclick = () => tGuide();
  const panel = $('dev-panel-tilt'),
    tools = document.createElement('div');
  tools.className = 'dev-custom dev-actions';
  tools.innerHTML =
    '<button data-tilt-start="banks">START TABLE</button><button data-tilt-start="boss">START TILT ENGINE</button>' +
    [
      ['ball', 'SERVE A BALL'],
      ['magnet', 'CATCH / LAUNCH'],
      ['banks', 'CLEAR TARGET BANKS'],
      ['boss', 'JUMP TO ENGINE'],
      ['cool', 'COOL MAGNET'],
      ['tilt', 'TRIGGER TILT'],
      ['clearBalls', 'CLEAR STEEL BALLS'],
      ['finish', 'COMPLETE ROOM'],
    ]
      .map(([k, v]) => devButton('tilt-' + k, v))
      .join('');
  panel.prepend(tools);
  const quick = $('dev-panel-quick').querySelector('.dev-shortcuts');
  quick.insertAdjacentHTML(
    'afterbegin',
    '<button data-tilt-start="banks">TILT TABLE</button><button data-tilt-start="boss">TILT ENGINE</button>',
  );
  $('devOverlay').addEventListener('click', (e) => {
    const b = e.target.closest('[data-tilt-start]');
    if (b) {
      dev.values['tilt.startStage'] = b.dataset.tiltStart;
      devStart('tilt');
    }
  });
  keyRoute((e) => {
    if (
      isTilt() &&
      world.state.mode === 'play' &&
      e.code === 'KeyT' &&
      !e.repeat &&
      !e.target.closest('input,select,textarea')
    ) {
      e.preventDefault();
      e.stopImmediatePropagation();
      tMagnet();
    }
  });
}
