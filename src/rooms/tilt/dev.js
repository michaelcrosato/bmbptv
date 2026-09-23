import { tSkipBoss } from './enemies.js';
import { tMagnet, tServe } from './player.js';
import { isTilt, tFinish, tMultiball, tState } from './room.js';
import { TUNING } from '../../game/015-tuning.js';
import { setMode, world } from '../../game/018-state.js';
import { buildGrid } from '../../game/200-player-enemies.js';
import { devChoice, devField, devGroup } from '../../game/410-dev-tools-1.js';
import { dev, dv } from '../../game/415-dev-tools-b.js';
import { devSessionAllowed, devStart, devStatus } from '../../game/420-dev-tools-2.js';
import { devBuiltIn } from '../../game/425-dev-tools-b.js';
import { devReadouts } from '../../game/430-dev-tools-3.js';
import { tHUD } from '../../game/470-arcade-presentation.js';
import { menuThemeGuide } from '../../game/520-menu.js';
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
/** @param {string} action */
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
    /** @type {import('./room.js').TiltState} */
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
