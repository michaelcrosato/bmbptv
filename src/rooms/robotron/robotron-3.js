import { $ } from '../../core/dom.js';
import { R_WAVES } from './data.js';
import { isRobotron, rConvert, rEMP, rFinish, rHuman, rRescue, rSpawn, rState, rWave } from './robotron-1.js';
import { clamp } from '../../game/010-core.js';
import { TUNING } from '../../game/015-tuning.js';
import { setMode, world } from '../../game/018-state.js';
import { buildGrid } from '../../game/200-player-enemies.js';
import { updateHUD } from '../../game/230-render-hud.js';
import { devChoice, devField, devGroup } from '../../game/410-dev-tools-1.js';
import { dev, dv } from '../../game/415-dev-tools-b.js';
import { devSessionAllowed, devStart, devStatus } from '../../game/420-dev-tools-2.js';
import { devBuiltIn, devButton } from '../../game/425-dev-tools-b.js';
import { devReadouts } from '../../game/430-dev-tools-3.js';
import { AX } from '../../game/460-adaptive-geometry.js';
import { menuThemeGuide } from '../../game/520-menu.js';
import { keyRoute } from '../../game/550-menu-input.js';
export function rGuide(open = true) {
  menuThemeGuide('robotron', open !== false);
}
export function rPractice(wave = 1) {
  if (!devSessionAllowed()) return;
  devBuiltIn('default');
  dev.values['test.room'] = 'robotron';
  dev.values['test.lives'] = 5;
  dev.values['test.weapon'] = 'blaster';
  dev.values['rob.startWave'] = String(wave);
  devStart('robotron');
}
export function rDev(action) {
  if (!dev.active || !devSessionAllowed()) {
    devStatus('Start a local test first.');
    return;
  }
  if (!isRobotron()) {
    devStatus('Enter the Robotron room first.');
    return;
  }
  const back = world.state.mode;
  setMode('play');
  try {
    const r = rState();
    if (action === 'emp') {
      r.emp = dv('rob.empCap');
      r.empCD = 0;
    }
    if (action === 'pulse') rEMP();
    if (action === 'human') rHuman({ x: clamp(world.p.x + 55, AX(110), AX(850)), y: world.p.y });
    if (action === 'save') {
      for (const h of r.humans) if (h.status === 'alive') rRescue(h, world.p);
    }
    if (action === 'next') r.wave >= 5 ? rFinish() : rWave(r.wave + 1);
    if (action === 'restartWave') rWave(r.wave);
    if (action === 'finish') rFinish();
    if (action === 'convert') {
      const h = r.humans.find((h) => h.status === 'alive');
      if (h) {
        const brain = world.enemies.find((e) => e.type === 'rBrain' && !e.dead) || rSpawn('rBrain');
        if (brain) rConvert(h, brain);
      }
    }
    if (action === 'clearWave') {
      world.enemies = [];
      world.enemyBullets = [];
    }
    if (action === 'hulk') rSpawn('rHulk', { x: clamp(world.p.x + 100, AX(120), AX(840)), y: world.p.y });
    buildGrid();
  } finally {
    setMode(back);
    devReadouts();
    updateHUD(true);
    devStatus('Robotron: ' + action + '.');
  }
}
export function rDevSchema() {
  let g = devGroup(
    'robotron',
    'robQuick',
    'Last Human / room tests',
    'Five full-screen waves. Save humans by touch. Hulks and electrodes do not block a wave clear.',
  );
  devChoice(
    g,
    'rob.startWave',
    'Start wave',
    TUNING['rob.startWave'],
    Object.fromEntries(R_WAVES.map((w, i) => [i + 1, i + 1 + ' / ' + w.name])),
    'Next room',
  );
  devField(g, 'rob.waveSize', 'Robot formation size', TUNING['rob.waveSize'], 0.1, 2.5, 0.1, '×', 'Next wave');
  devField(g, 'rob.humans', 'Human count', TUNING['rob.humans'], 0, 3, 0.1, '×', 'Next wave');
  devField(g, 'rob.enemyCap', 'Maximum enemies', TUNING['rob.enemyCap'], 10, 140, 1, 'enemies', 'New spawn');
  devField(g, 'rob.loopWave', 'Repeat the same wave', TUNING['rob.loopWave'], 0, 1, 1, '', 'Wave end');
  devField(g, 'rob.spawnWarning', 'Spawn warning', TUNING['rob.spawnWarning'], 0.6, 5, 0.1, 's', 'Next wave');
  devField(
    g,
    'rob.safeRadius',
    'Clear space around players',
    TUNING['rob.safeRadius'],
    90,
    220,
    5,
    'px',
    'New formation',
  );
  devField(
    g,
    'rob.rescueWindow',
    'Safe rescue time between waves',
    TUNING['rob.rescueWindow'],
    1,
    30,
    0.5,
    's',
    'Next clear',
  );
  g = devGroup(
    'robotron',
    'robRescue',
    'Human rescue + conversion',
    'Player fire is safe for humans. Hulks crush humans. Brains convert them. Destroy the converted enemy or use EMP to free them.',
    true,
  );
  devField(g, 'rob.rescueValue', 'Base rescue value', TUNING['rob.rescueValue'], 0, 10000, 100, 'cash', 'Next rescue');
  devField(g, 'rob.rescueRadius', 'Contact rescue distance', TUNING['rob.rescueRadius'], 12, 100, 1, 'px');
  devField(g, 'rob.humanSpeed', 'Human movement speed', TUNING['rob.humanSpeed'], 0, 100, 1, 'px/s');
  devField(g, 'rob.freezeHumans', 'Stop human movement', TUNING['rob.freezeHumans'], 0, 1);
  devField(g, 'rob.humansVulnerable', 'Hulks can kill humans', TUNING['rob.humansVulnerable'], 0, 1);
  devField(g, 'rob.convertSeconds', 'Time to convert a human', TUNING['rob.convertSeconds'], 0.5, 15, 0.1, 's');
  devField(g, 'rob.captureRange', 'Brain capture distance', TUNING['rob.captureRange'], 20, 180, 1, 'px');
  devField(g, 'rob.waveBonus', 'Wave clear base bonus', TUNING['rob.waveBonus'], 0, 10000, 100, 'cash', 'Next clear');
  g = devGroup(
    'robotron',
    'robPower',
    'Rescue EMP + pulse rifle',
    'EMP charges are shared in co-op. Each full rescue charge also starts a short pulse-rifle overdrive.',
    true,
  );
  devField(g, 'rob.startEMP', 'Starting EMP charges', TUNING['rob.startEMP'], 0, 5, 1, 'charges', 'Next room');
  devField(g, 'rob.empCap', 'Maximum EMP charges', TUNING['rob.empCap'], 1, 5, 1, 'charges');
  devField(g, 'rob.rescuesPerEMP', 'Rescues per EMP charge', TUNING['rob.rescuesPerEMP'], 1, 10, 1, 'humans');
  devField(g, 'rob.empDamage', 'EMP damage', TUNING['rob.empDamage'], 0, 100, 1, 'HP', 'Next use');
  devField(g, 'rob.empStun', 'EMP stun time', TUNING['rob.empStun'], 0.1, 10, 0.1, 's', 'Next use');
  devField(
    g,
    'rob.overdriveSeconds',
    'Rescue overdrive duration',
    TUNING['rob.overdriveSeconds'],
    0,
    20,
    0.5,
    's',
    'Next charge',
  );
  devField(
    g,
    'rob.blasterInterval',
    'Pulse rifle fire interval',
    TUNING['rob.blasterInterval'],
    0.035,
    1,
    0.005,
    's',
    'New shot',
  );
  devField(
    g,
    'rob.blasterSpeed',
    'Pulse rifle shot speed',
    TUNING['rob.blasterSpeed'],
    200,
    1600,
    10,
    'px/s',
    'New shot',
  );
  devField(g, 'rob.blasterDamage', 'Pulse rifle damage', TUNING['rob.blasterDamage'], 0.1, 50, 0.05, 'HP', 'New shot');
  g = devGroup(
    'robotron',
    'robMachines',
    'Factories + enemy fire',
    'Per-type health, speed, score, and fire multipliers are in the Enemies section.',
    true,
  );
  devField(g, 'rob.electrodes', 'Include electrodes', TUNING['rob.electrodes'], 0, 1, 1, '', 'Next wave');
  devField(g, 'rob.hulkPush', 'Hulk push per hit', TUNING['rob.hulkPush'], 0, 300, 5, 'px/s', 'Next hit');
  devField(
    g,
    'rob.factoryGap',
    'Time between factory spawns',
    TUNING['rob.factoryGap'],
    0.5,
    30,
    0.1,
    's',
    'Next spawn',
  );
  devField(
    g,
    'rob.factoryLimit',
    'Children per factory',
    TUNING['rob.factoryLimit'],
    0,
    10,
    1,
    'enemies',
    'Next spawn',
  );
  devField(g, 'rob.factoryRate', 'Factory rate multiplier', TUNING['rob.factoryRate'], 0, 5, 0.1, '×');
  devField(g, 'rob.fireRate', 'Room enemy fire multiplier', TUNING['rob.fireRate'], 0, 5, 0.1, '×');
  devField(
    g,
    'rob.enforcerFire',
    'Enforcer shot interval',
    TUNING['rob.enforcerFire'],
    0.3,
    20,
    0.1,
    's',
    'Next attack',
  );
  devField(g, 'rob.brainFire', 'Brain missile interval', TUNING['rob.brainFire'], 0.3, 20, 0.1, 's', 'Next attack');
  devField(g, 'rob.tankFire', 'Tank shot interval', TUNING['rob.tankFire'], 0.3, 20, 0.1, 's', 'Next attack');
  devField(g, 'rob.sparkSpeed', 'Enforcer shot speed', TUNING['rob.sparkSpeed'], 40, 500, 5, 'px/s', 'New shot');
  devField(g, 'rob.shellSpeed', 'Tank shell speed', TUNING['rob.shellSpeed'], 40, 500, 5, 'px/s', 'New shot');
  devField(g, 'rob.cruiseSpeed', 'Cruise missile speed', TUNING['rob.cruiseSpeed'], 40, 400, 5, 'px/s', 'New shot');
  devField(g, 'rob.cruiseTurn', 'Cruise missile turn speed', TUNING['rob.cruiseTurn'], 0, 6, 0.1, 'rad/s');
  devField(g, 'rob.shellBounces', 'Tank shell bounces', TUNING['rob.shellBounces'], 0, 10, 1, 'bounces');
  devField(g, 'rob.supplyGap', 'Time between supplies', TUNING['rob.supplyGap'], 3, 60, 1, 's', 'Next supply');
  g = devGroup(
    'robotron',
    'robEffects',
    'Pixel effects',
    'Reduced screen effects keep fewer fragments and disable the outer glow.',
    true,
  );
  devField(g, 'rob.particles', 'Pixel burst amount', TUNING['rob.particles'], 0, 3, 0.1, '×', 'Next burst');
  devField(
    g,
    'rob.particleCap',
    'Pixel fragment limit',
    TUNING['rob.particleCap'],
    0,
    1400,
    25,
    'particles',
    'Next burst',
  );
  devField(g, 'rob.glow', 'Small sprite glow', TUNING['rob.glow'], 0, 1);
}
export function rSetup() {
  const wrap = $('screenWrap');
  const guide = document.createElement('div');
  guide.id = 'robGuide';
  guide.className = 'overlay hidden';
  guide.setAttribute('role', 'dialog');
  guide.setAttribute('aria-modal', 'true');
  guide.setAttribute('aria-labelledby', 'robHeading');
  wrap.append(guide);
  const title = document.createElement('button');
  title.id = 'robTry';
  title.className = 'secondary rob-launch';
  title.textContent = 'TRY ROBOTRON / LAST HUMAN';
  $('tiltTry').after(title);
  title.onclick = () => rGuide();
  const tools = document.createElement('div');
  tools.className = 'dev-custom dev-actions';
  tools.innerHTML =
    '<button data-rob-wave="1">START ROOM</button><button data-rob-wave="3">BRAIN WAVE</button><button data-rob-wave="4">TANK WAVE</button><button data-rob-wave="5">FINAL WAVE</button>' +
    [
      ['emp', 'FILL EMP'],
      ['pulse', 'USE EMP'],
      ['human', 'ADD HUMAN'],
      ['save', 'RESCUE ALL'],
      ['convert', 'CONVERT HUMAN'],
      ['hulk', 'ADD HULK'],
      ['clearWave', 'CLEAR ROBOTS'],
      ['next', 'NEXT WAVE'],
      ['restartWave', 'RESTART WAVE'],
      ['finish', 'COMPLETE ROOM'],
    ]
      .map(([k, v]) => devButton('rob-' + k, v))
      .join('');
  $('dev-panel-robotron').prepend(tools);
  $('dev-panel-quick')
    .querySelector('.dev-shortcuts')
    .insertAdjacentHTML(
      'afterbegin',
      '<button data-rob-wave="1">ROBOTRON</button><button data-rob-wave="3">BRAIN DRAIN</button><button data-rob-wave="5">LAST HUMAN</button>',
    );
  $('devOverlay').addEventListener('click', (e) => {
    const b = e.target.closest('[data-rob-wave]');
    if (b) {
      dev.values['rob.startWave'] = b.dataset.robWave;
      devStart('robotron');
    }
  });
  keyRoute((e) => {
    if (
      isRobotron() &&
      world.state.mode === 'play' &&
      e.code === 'KeyT' &&
      !e.repeat &&
      !e.target.closest('input,select,textarea')
    ) {
      e.preventDefault();
      e.stopImmediatePropagation();
      rEMP();
    }
  });
}
