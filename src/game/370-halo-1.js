function rGuide(open = true) {
  menuThemeGuide('robotron', open !== false);
}
function rPractice(wave = 1) {
  if (!devSessionAllowed()) return;
  devBuiltIn('default');
  dev.values['test.room'] = 'robotron';
  dev.values['test.lives'] = 5;
  dev.values['test.weapon'] = 'blaster';
  dev.values['rob.startWave'] = String(wave);
  devStart('robotron');
}
function rDev(action) {
  if (!dev.active || !devSessionAllowed()) {
    devStatus('Start a local test first.');
    return;
  }
  if (!isRobotron()) {
    devStatus('Enter the Robotron room first.');
    return;
  }
  const back = state.mode;
  setMode('play');
  try {
    const r = rState();
    if (action === 'emp') {
      r.emp = dv('rob.empCap');
      r.empCD = 0;
    }
    if (action === 'pulse') rEMP();
    if (action === 'human') rHuman({ x: clamp(p.x + 55, AX(110), AX(850)), y: p.y });
    if (action === 'save') {
      for (const h of r.humans) if (h.status === 'alive') rRescue(h, p);
    }
    if (action === 'next') r.wave >= 5 ? rFinish() : rWave(r.wave + 1);
    if (action === 'restartWave') rWave(r.wave);
    if (action === 'finish') rFinish();
    if (action === 'convert') {
      const h = r.humans.find((h) => h.status === 'alive');
      if (h) {
        const brain = enemies.find((e) => e.type === 'rBrain' && !e.dead) || rSpawn('rBrain');
        if (brain) rConvert(h, brain);
      }
    }
    if (action === 'clearWave') {
      enemies = [];
      enemyBullets = [];
    }
    if (action === 'hulk') rSpawn('rHulk', { x: clamp(p.x + 100, AX(120), AX(840)), y: p.y });
    buildGrid();
  } finally {
    setMode(back);
    devReadouts();
    updateHUD(true);
    devStatus('Robotron: ' + action + '.');
  }
}
function rDevSchema() {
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
  devField(g, 'rob.safeRadius', 'Clear space around players', TUNING['rob.safeRadius'], 90, 220, 5, 'px', 'New formation');
  devField(g, 'rob.rescueWindow', 'Safe rescue time between waves', TUNING['rob.rescueWindow'], 1, 30, 0.5, 's', 'Next clear');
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
  devField(g, 'rob.overdriveSeconds', 'Rescue overdrive duration', TUNING['rob.overdriveSeconds'], 0, 20, 0.5, 's', 'Next charge');
  devField(g, 'rob.blasterInterval', 'Pulse rifle fire interval', TUNING['rob.blasterInterval'], 0.035, 1, 0.005, 's', 'New shot');
  devField(g, 'rob.blasterSpeed', 'Pulse rifle shot speed', TUNING['rob.blasterSpeed'], 200, 1600, 10, 'px/s', 'New shot');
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
  devField(g, 'rob.factoryGap', 'Time between factory spawns', TUNING['rob.factoryGap'], 0.5, 30, 0.1, 's', 'Next spawn');
  devField(g, 'rob.factoryLimit', 'Children per factory', TUNING['rob.factoryLimit'], 0, 10, 1, 'enemies', 'Next spawn');
  devField(g, 'rob.factoryRate', 'Factory rate multiplier', TUNING['rob.factoryRate'], 0, 5, 0.1, '×');
  devField(g, 'rob.fireRate', 'Room enemy fire multiplier', TUNING['rob.fireRate'], 0, 5, 0.1, '×');
  devField(g, 'rob.enforcerFire', 'Enforcer shot interval', TUNING['rob.enforcerFire'], 0.3, 20, 0.1, 's', 'Next attack');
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
  devField(g, 'rob.particleCap', 'Pixel fragment limit', TUNING['rob.particleCap'], 0, 1400, 25, 'particles', 'Next burst');
  devField(g, 'rob.glow', 'Small sprite glow', TUNING['rob.glow'], 0, 1);
}
function rSetup() {
  const style = document.createElement('style');
  style.textContent = `
 .rob-launch{width:100%;margin-top:10px!important;border-color:#fa7969!important;background:linear-gradient(100deg,#41222d,#122e36)!important;color:#ffcaad!important}



.robotron-room #compactProtection{top:calc(174px + var(--safe-top))!important}.robotron-room .exit-vehicle{left:calc(15px + var(--safe-left));transform:none}.robotron-room .vignette{box-shadow:inset 0 0 26px #0004}
 @media(max-width:650px){.robotron-room #compactProtection{top:calc(185px + var(--safe-top))!important}}
 @media(max-height:520px) and (min-aspect-ratio:1/1){.robotron-room #devBadge{left:auto;right:12px;bottom:4px;font-size:6px;padding:3px}.robotron-room #compactProtection{top:auto!important;bottom:calc(70px + var(--safe-bottom));left:calc(10px + var(--safe-left))!important;max-width:150px!important;font-size:8px}}
 `;
  document.head.append(style);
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
  const help = document.createElement('button');
  help.className = 'secondary';
  help.textContent = 'ROBOTRON / RESCUE RULES';
  help.onclick = () => rGuide();
  $('pauseHowBtn').after(help);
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
  window.addEventListener(
    'keydown',
    (e) => {
      if (state.mode === 'robGuide') {
        if (e.code === 'Escape') {
          e.preventDefault();
          e.stopImmediatePropagation();
          rGuide(false);
        }
        return;
      }
      if (
        isRobotron() &&
        state.mode === 'play' &&
        e.code === 'KeyT' &&
        !e.repeat &&
        !e.target.closest('input,select,textarea')
      ) {
        e.preventDefault();
        e.stopImmediatePropagation();
        rEMP();
      }
    },
    true,
  );
}

/* RINGFALL: an original top-down Halo-inspired combat sandbox.
   World geometry stays in world units. adaptiveLayout fits and rotates the whole arena. */
const H_SPECS = {
  hGrunt: [6, 62, 10, 180],
  hElite: [18, 90, 13, 700],
  hJackal: [9, 65, 12, 450],
  hSniper: [8, 63, 11, 650],
  hHunter: [90, 46, 24, 2500],
  hStalker: [16, 110, 12, 850],
  hZealot: [210, 90, 20, 15000],
};
const H_NAMES = {
  hGrunt: 'Grunt / morale',
  hElite: 'Elite / shield tactics',
  hJackal: 'Jackal / directional shield',
  hSniper: 'Jackal / beam rifle',
  hHunter: 'Hunter / bonded pair',
  hStalker: 'Elite / active camouflage',
  hZealot: 'Zealot / Silent Judgment',
};
const H_COLORS = {
  hGrunt: '#d89757',
  hElite: '#658df2',
  hJackal: '#a4c99e',
  hSniper: '#de97f7',
  hHunter: '#4e85d9',
  hStalker: '#a8bdce',
  hZealot: '#e7bc69',
};
const H_GUNS = {
  assault: {
    name: 'MA5 ASSAULT RIFLE',
    short: 'MA5 / ASSAULT',
    color: '#c3d7b8',
    rate: 0.092,
    damage: 1.7,
    speed: 930,
    mag: 32,
    reload: 1.65,
    spread: 0.065,
    life: 0.9,
    kind: 'kinetic',
  },
  battle: {
    name: 'BR55 BATTLE RIFLE',
    short: 'BR55 / BURST',
    color: '#e4d8b3',
    rate: 0.42,
    damage: 2.6,
    speed: 1150,
    mag: 36,
    reload: 2,
    spread: 0.012,
    life: 0.9,
    kind: 'precision',
  },
  magnum: {
    name: 'M6D MAGNUM',
    short: 'M6D / MAGNUM',
    color: '#e8e1cd',
    rate: 0.34,
    damage: 6,
    speed: 1080,
    mag: 12,
    reload: 1.35,
    spread: 0.012,
    life: 0.85,
    kind: 'precision',
  },
  plasmaPistol: {
    name: 'PLASMA PISTOL',
    short: 'PLASMA PISTOL',
    color: '#93fb6b',
    rate: 0.15,
    damage: 1.8,
    speed: 510,
    mag: 100,
    reload: 2.3,
    spread: 0.01,
    life: 1.5,
    kind: 'plasma',
  },
  plasmaRifle: {
    name: 'PLASMA RIFLE',
    short: 'PLASMA RIFLE',
    color: '#77dfff',
    rate: 0.11,
    damage: 1.4,
    speed: 620,
    mag: 100,
    reload: 2.2,
    spread: 0.028,
    life: 1.3,
    kind: 'plasma',
  },
  needler: {
    name: 'NEEDLER',
    short: 'NEEDLER',
    color: '#f89feb',
    rate: 0.11,
    damage: 1,
    speed: 420,
    mag: 20,
    reload: 1.8,
    spread: 0.065,
    life: 1.7,
    kind: 'needle',
  },
  shotgun: {
    name: 'M90 SHOTGUN',
    short: 'M90 / SHOTGUN',
    color: '#ebc193',
    rate: 0.82,
    damage: 2.5,
    speed: 920,
    mag: 6,
    reload: 2.1,
    spread: 0.24,
    life: 0.23,
    kind: 'kinetic',
  },
  sniper: {
    name: 'SRS99 SNIPER RIFLE',
    short: 'SRS99 / SNIPER',
    color: '#ccf1ed',
    rate: 0.95,
    damage: 18,
    speed: 2400,
    mag: 4,
    reload: 2.5,
    spread: 0,
    life: 0.6,
    kind: 'precision',
  },
  rocket: {
    name: 'M41 SPNKR',
    short: 'M41 / ROCKETS',
    color: '#ffc58b',
    rate: 0.9,
    damage: 34,
    speed: 460,
    mag: 2,
    reload: 2.7,
    spread: 0,
    life: 2,
    kind: 'rocket',
  },
  sword: {
    name: 'ENERGY SWORD',
    short: 'ENERGY SWORD',
    color: '#a1eaff',
    rate: 0.68,
    damage: 26,
    speed: 0,
    mag: 100,
    reload: 2.4,
    spread: 0,
    life: 0,
    kind: 'sword',
  },
};
const hLocal = { fx: [], rings: [], paths: new Map(), pad: {} };
ROOMS.halo = {
  name: 'HALO / RINGFALL',
  short: 'RINGFALL',
  tier: 3,
  theme: 'halo',
  kind: 'halo',
  count: 3,
  ports: [
    [0, 'last'],
    [1, 'robotron'],
  ],
  secret: 'reclaimer',
  clue: SECRET_RULES.halo.clue,
  challenge:
    'Capture three relays in any order. Break shields with plasma. Flank Jackals and Hunters. Defeat the bonded pair and the cloaked Zealot, then hold the extraction pad. R reloads, X swaps weapons, T throws a grenade, G changes grenade type, F strikes, and E takes a field weapon.',
  spawn: 'Grunt squads, shielded Elites, Jackals, snipers, Hunters, camouflaged sword Elites, and the Zealot',
  gun: 'rapid',
  color: '#aaca8b',
  pos: [565, 425],
  pattern: [0, 1, 2, 3],
};
SECRETS.reclaimer = {
  name: 'THE RECLAIMER CACHE',
  short: 'RECLAIMER',
  parent: 'halo',
  theme: 'vault',
  kind: 'lounge',
  challenge: 'A safe cache for the squad. Take the supplies, then return to the cleared ring.',
  spawn: 'No enemies / supplies and prizes',
  color: '#c3e6a5',
};
function isHalo() {
  return room === 'halo';
}
function isHEnemy(e) {
  return !!H_SPECS[e.type];
}
function hState() {
  return isHalo() ? state.halo : null;
}
function hLiving() {
  return coop.running
    ? coop.players.filter((q) => q.connected && q.lives > 0 && q.deadT <= 0)
    : state.lives > 0 && p.deadT <= 0
      ? [p]
      : [];
}
function hSetNotice(text, seconds = 4) {
  const h = hState();
  if (!h) return;
  h.notice = text;
  h.noticeT = seconds;
  $('a11yStatus').textContent = text;
}
function hStat(key, n = 1) {
  const h = hState();
  if (h) h.stats[key] = (h.stats[key] || 0) + n;
}
function hGunLevel(gun, q = p) {
  return currentPerk(q) === 'F' ? clamp(gun.level || 1, 1, 3) : 1;
}
function hMagazine(gun, q = p, seconds = bonusValue('ammo', q)) {
  return Math.max(
    1,
    Math.round(H_GUNS[gun.id].mag * (currentPerk(q) === 'E' ? 0.5 : 1) * (1 + seconds / BASE_WEAPON_SECONDS)),
  );
}
function hFireInterval(seconds, q = p) {
  return seconds / (1 + bonusValue('rate', q)) / dv('player.fireRate');
}
function hInfiniteAmmo(q = p) {
  return currentPerk(q) === 'D' || dv('player.infiniteWeapon');
}
function hChargeTime(gun, q = p) {
  return dv('halo.overchargeTime') / (1 + 0.25 * (hGunLevel(gun, q) - 1));
}
function hNewGun(id, q = p) {
  const gun = {
    id: H_GUNS[id] ? id : 'assault',
    level: 1,
    fireT: 0,
    ammo: 0,
    reload: 0,
    heat: 0,
    lock: 0,
    charge: 0,
    burst: 0,
    burstT: 0,
  };
  gun.ammo = hMagazine(gun, q);
  return gun;
}
function hSyncFire(q = p) {
  if (currentPerk(q) === 'E' && q.hGuns?.length) q.fireT = Math.min(...q.hGuns.map((gun) => gun.fireT || 0));
}
function hPlayerInit(q, reset = false) {
  if (!q.hOriginal)
    q.hOriginal = {
      weapon: q.weapon,
      weaponT: q.weaponT,
      weaponMax: q.weaponMax,
      weaponLevel: q.weaponLevel || 1,
      weaponSlots: (q.weaponSlots || []).map((slot) => ({ ...slot })),
      storedWeapon: q.storedWeapon,
      storedWeaponT: q.storedWeaponT,
      storedWeaponMax: q.storedWeaponMax,
    };
  q.weapon = 'blaster';
  q.weaponT = 0;
  q.weaponLevel = 1;
  q.weaponSlots = [];
  q.storedWeapon = null;
  q.storedWeaponT = 0;
  q.storedWeaponMax = 0;
  if (reset || !q.hGuns) {
    q.hGuns = [hNewGun(dv('halo.primary'), q), hNewGun(dv('halo.secondary'), q)];
    if (currentPerk(q) === 'E')
      q.hGuns = q.hGuns.filter((gun, i, all) => all.findIndex((other) => other.id === gun.id) === i);
    q.hSlot = 0;
    q.hHP = dv('halo.health');
    q.hShield = dv('halo.shield');
    q.hGrenades = [dv('halo.frags'), dv('halo.stickies')];
    q.hGrenadeKind = 0;
    q.hHitT = 0;
    q.hGrenadeCD = 0;
    q.hMeleeCD = 0;
    q.hSwapCD = 0;
    q.hSwing = 0;
    q.hSwingAim = 0;
    q.hFireHeld = false;
    q.hFlash = 0;
  }
}
function hLeave() {
  for (const q of coop.running ? coop.players : [p]) {
    if (q.hOriginal) {
      Object.assign(q, q.hOriginal);
      delete q.hOriginal;
    }
    q.hGuns = null;
  }
  hLocal.paths.clear();
  state.halo = null;
}
function hCover() {
  return [
    { x: AX(270), y: AY(207), w: 82, h: 28 },
    { x: AX(690), y: AY(207), w: 82, h: 28 },
    { x: AX(270), y: AY(350), w: 66, h: 26 },
    { x: AX(690), y: AY(350), w: 66, h: 26 },
    { x: AX(438), y: AY(270), w: 30, h: 72 },
    { x: AX(522), y: AY(270), w: 30, h: 72 },
  ];
}
const H_MARINE_HEALTH = 100;
function hHitMarine(m) {
  if (m.dead || m.hp <= 0 || state.mode !== 'play' || state.phase !== 'combat' || hState().ready > 0) return false;
  m.hp = Math.max(0, m.hp - 1);
  m.hitT = 0.2;
  hBurst(m.x, m.y, '#e6c897', 0.3);
  if (m.hp === 0) {
    m.dead = true;
    m.fireT = 0;
    hStat('marineDeaths');
    hSetNotice('MARINE ' + (m.id + 1) + ' DOWN / ' + hState().marines.filter((q) => !q.dead).length + ' SURVIVORS', 4);
    floatText('MARINE DOWN', m.x, m.y - 25, '#ffa8a0', 2);
  }
  return true;
}
function hInit(returning = false) {
  const saved = roomRecord().hSummary;
  state.halo = {
    stage: returning ? 'clear' : 'relays',
    time: 0,
    ready: returning ? 0 : 2.2,
    notice: 'BREAK THEIR SHIELDS. BREAK THEIR FORMATION.',
    noticeT: 5,
    cover: hCover(),
    relays: [
      { x: AX(157), y: AY(145), id: 'comms', name: 'COMMS', progress: 0, captured: returning },
      { x: AX(480), y: AY(135), id: 'armory', name: 'ARMORY', progress: 0, captured: returning },
      { x: AX(803), y: AY(145), id: 'shield', name: 'SHIELD', progress: 0, captured: returning },
    ],
    marines: [
      { id: 0, x: AX(134), y: AY(304), saved: returning, fireT: 1, r: 9, hp: H_MARINE_HEALTH, hitT: 0, dead: false },
      { id: 1, x: AX(480), y: AY(324), saved: returning, fireT: 1.4, r: 9, hp: H_MARINE_HEALTH, hitT: 0, dead: false },
      { id: 2, x: AX(826), y: AY(304), saved: returning, fireT: 1.8, r: 9, hp: H_MARINE_HEALTH, hitT: 0, dead: false },
    ],
    racks: [
      { id: ++uid, x: AX(174), y: AY(413), gun: 'shotgun', t: 0 },
      { id: ++uid, x: AX(334), y: BOUNDS.b - 42, gun: 'battle', t: 0 },
      { id: ++uid, x: AX(626), y: BOUNDS.b - 42, gun: 'sniper', t: 0 },
      { id: ++uid, x: AX(786), y: AY(413), gun: 'needler', t: 0 },
      { id: ++uid, x: AX(480), y: AY(393), gun: 'assault', t: 0 },
      { id: ++uid, x: AX(480), y: AY(187), gun: 'rocket', locked: !returning, t: 0 },
    ],
    grenades: [],
    drops: [],
    corpses: [],
    extraction: 0,
    waves: 0,
    group: 0,
    supplyT: 14,
    spawnStopped: false,
    bossPhase: 0,
    bossDead: returning,
    stats: {
      kills: 0,
      shieldBreaks: 0,
      flanks: 0,
      supercombines: 0,
      marines: 0,
      grenades: 0,
      ...(returning ? saved?.stats : {}),
    },
  };
  hLocal.fx = [];
  hLocal.rings = [];
  hLocal.paths.clear();
  for (const q of coop.running ? coop.players : [p]) {
    if (q.vehicle) {
      if (coop.running) coopWith(q, () => leaveVehicle(false));
      else leaveVehicle(false);
    }
    hPlayerInit(q, !returning);
    Object.assign(q, hSafe(q.x, q.y, q.r));
  }
  if (returning) {
    if (saved?.marines) state.halo.marines = saved.marines.map((m) => ({ ...m }));
    state.halo.notice = 'MISSION COMPLETE / CHOOSE A DOOR';
    state.halo.noticeT = 99;
  }
}
function hStart() {
  hInit();
  setPhase('combat');
  state.phaseT = 0;
  state.spawned = 0;
  state.encounter = null;
  state.giftChosen = false;
  state.banner = null;
  const start = dv('halo.startStage');
  if (start === 'relays') {
    hSquad(AX(155), AY(140), 'patrol', 0);
    hSquad(AX(480), AY(120), 'shield', 1);
    hSquad(AX(805), AY(140), 'sniper', 2);
  } else {
    for (const r of hState().relays) r.captured = true;
    hState().racks.find((r) => r.gun === 'rocket').locked = false;
    if (start === 'hunters') hHunters();
    else if (start === 'zealot') hBoss();
    else hExtract();
  }
  if (start === 'relays') hSetNotice('RINGFALL / CAPTURE THE THREE RELAYS IN ANY ORDER', 5);
  audio.play('power');
  announce('RINGFALL', 'Capture three relays.', '', 2);
}
function hInside(x, y, box, r = 0) {
  return Math.abs(x - box.x) < box.w / 2 + r && Math.abs(y - box.y) < box.h / 2 + r;
}
const H_SHIELD_TYPES = new Set(['hElite', 'hStalker', 'hZealot']);
function hRecentThreat(e) {
  for (let i = Math.max(0, bullets.length - 55); i < bullets.length; i++) {
    const b = bullets[i];
    if (b.dead || b.hKind === 'marine') continue;
    const d = dist(b, e);
    if (
      d < 130 &&
      d > 15 &&
      (e.x - b.x) * b.vx + (e.y - b.y) * b.vy > 0 &&
      Math.abs((e.x - b.x) * b.vy - (e.y - b.y) * b.vx) / (Math.hypot(b.vx, b.vy) || 1) < e.r + 6
    )
      return b;
  }
}
function hLivingCached() {
  if (hLocal.livingClock !== clock) {
    hLocal.livingClock = clock;
    hLocal.living = hLiving();
  }
  return hLocal.living;
}
function hRectRay(x, y, dx, dy, box, expand = 0) {
  let near = -Infinity,
    far = Infinity,
    lo = box.x - box.w / 2 - expand,
    hi = box.x + box.w / 2 + expand;
  if (Math.abs(dx) < 1e-8) {
    if (x < lo || x > hi) return null;
  } else {
    const a = (lo - x) / dx,
      b = (hi - x) / dx;
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
  }
  lo = box.y - box.h / 2 - expand;
  hi = box.y + box.h / 2 + expand;
  if (Math.abs(dy) < 1e-8) {
    if (y < lo || y > hi) return null;
  } else {
    const a = (lo - y) / dy,
      b = (hi - y) / dy;
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
  }
  return far >= Math.max(near, 0) ? Math.max(0, near) : null;
}
function hBlock(a, b, r = 0) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  return (hState()?.cover || []).some((box) => {
    const t = hRectRay(a.x, a.y, dx, dy, box, r);
    return t !== null && t < 0.999;
  });
}
function hSafe(x, y, r = 12) {
  x = clamp(x, BOUNDS.l + r, BOUNDS.r - r);
  y = clamp(y, BOUNDS.t + r, BOUNDS.b - r);
  for (let k = 0; k < 5; k++)
    for (const box of hState()?.cover || []) {
      if (!hInside(x, y, box, r + 1)) continue;
      const moves = [
        { x: box.x - box.w / 2 - r - 2, y },
        { x: box.x + box.w / 2 + r + 2, y },
        { x, y: box.y - box.h / 2 - r - 2 },
        { x, y: box.y + box.h / 2 + r + 2 },
      ];
      moves.sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
      x = moves[0].x;
      y = moves[0].y;
    }
  return { x, y };
}
function hMove(q, dx, dy, clamped = true) {
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 7));
  const cover = hState()?.cover || [];
  for (let i = 0; i < steps; i++) {
    const nx = q.x + dx / steps,
      ny = q.y + dy / steps;
    if (!cover.some((b) => hInside(nx, q.y, b, q.r))) q.x = nx;
    if (!cover.some((b) => hInside(q.x, ny, b, q.r))) q.y = ny;
  }
  if (clamped) {
    q.x = clamp(q.x, BOUNDS.l + q.r, BOUNDS.r - q.r);
    q.y = clamp(q.y, BOUNDS.t + q.r, BOUNDS.b - q.r);
  }
}
function hRoute(e, target) {
  if (!hBlock(e, target, e.r + 3)) return target;
  let old = hLocal.paths.get(e.id);
  if (old && old.until > hState().time && dist(old.target, target) < 35) {
    while (old.path.length && dist(e, old.path[0]) < 12) old.path.shift();
    if (old.path.length) return old.path[0];
  }
  const nodes = [{ x: e.x, y: e.y }, hSafe(target.x, target.y, e.r + 4)];
  for (const b of hState().cover)
    for (const sx of [-1, 1])
      for (const sy of [-1, 1]) {
        const q = { x: b.x + sx * (b.w / 2 + e.r + 5), y: b.y + sy * (b.h / 2 + e.r + 5) };
        if (
          q.x > AX(75) &&
          q.x < AX(885) &&
          q.y > AY(85) &&
          q.y < AY(475) &&
          !hState().cover.some((c) => hInside(q.x, q.y, c, e.r + 1))
        )
          nodes.push(q);
      }
  const costs = nodes.map(() => Infinity),
    parent = [],
    used = new Set();
  costs[0] = 0;
  for (let pass = 0; pass < nodes.length; pass++) {
    let u = -1;
    for (let i = 0; i < nodes.length; i++) if (!used.has(i) && (u < 0 || costs[i] < costs[u])) u = i;
    if (u < 0 || costs[u] === Infinity) break;
    if (u === 1) break;
    used.add(u);
    for (let v = 1; v < nodes.length; v++)
      if (!used.has(v) && !hBlock(nodes[u], nodes[v], e.r + 2)) {
        const d = costs[u] + dist(nodes[u], nodes[v]);
        if (d < costs[v]) {
          costs[v] = d;
          parent[v] = u;
        }
      }
  }
  const path = [];
  let n = 1;
  while (parent[n] !== undefined) {
    path.unshift(nodes[n]);
    n = parent[n];
  }
  hLocal.paths.set(e.id, { target: { x: target.x, y: target.y }, path, until: hState().time + 0.65 });
  return path[0] || target;
}
function hInitEnemy(e) {
  e.hShieldMax =
    (e.type === 'hElite'
      ? dv('halo.eliteShield')
      : e.type === 'hStalker'
        ? 12
        : e.type === 'hJackal'
          ? dv('halo.jackalShield')
          : e.type === 'hZealot'
            ? dv('halo.bossShield')
            : 0) * e.hpScale;
  e.hShield = e.hShieldMax;
  e.hRegenT = 0;
  e.hStun = 0;
  e.hAge = 0;
  e.hFear = 0;
  e.hReveal = 0;
  e.hNails = 0;
  e.hNailT = 0;
  e.hAction = 'patrol';
  e.hTimer = 0;
  e.hRecover = 0;
  e.hAim = 0;
  e.hDashX = 0;
  e.hDashY = 0;
  e.hPhase = 1;
  e.hPhaseT = 0;
  e.hEnraged = false;
  e.hPartner = 0;
  e.hDodgeCD = 1;
  e.hLeader = 0;
  e.hBurst = 0;
  e.hBurstT = 0;
  e.hGrenadeT = rnd(5, 8);
  e.shootT = rnd(1.5, 3);
}
function hSpawn(type, x, y, group = 0, warmup = 1.4) {
  if (!hState() || !H_SPECS[type] || enemies.filter((e) => !e.dead).length >= dv('halo.enemyCap')) return null;
  const e = spawnEnemy(type, 0);
  Object.assign(e, hSafe(x, y, e.r));
  e.spawn = warmup;
  e.aim = Math.atan2(p.y - e.y, p.x - e.x);
  e.hAim = e.aim;
  return e;
}
function hSquad(x, y, kind = 'patrol', group = ++hState().group) {
  const made = [],
    types =
      kind === 'sniper'
        ? ['hElite', 'hSniper', 'hJackal', 'hGrunt', 'hGrunt']
        : kind === 'shield'
          ? ['hElite', 'hJackal', 'hJackal', 'hGrunt', 'hGrunt']
          : kind === 'sword'
            ? ['hStalker', 'hJackal', 'hGrunt', 'hGrunt']
            : ['hElite', 'hGrunt', 'hGrunt', 'hGrunt'];
  for (let i = 0; i < types.length; i++) {
    const a = i * 2.4,
      e = hSpawn(types[i], x + Math.cos(a) * (i ? 42 : 0), y + Math.sin(a) * (i ? 28 : 0), group, 1.5);
    if (e) made.push(e);
  }
  const leader = made.find((e) => e.type === 'hElite');
  for (const e of made) e.hLeader = leader?.id || 0;
  return made;
}
function hDrop(x, y, kind) {
  const h = hState();
  if (!h || h.spawnStopped || dv('spawn.stop')) return;
  h.drops.push({ id: ++uid, x, y, kind, t: dv('halo.dropWarning'), max: dv('halo.dropWarning') });
  audio.play('warning');
}
function hHunterPair() {
  const a = hSpawn('hHunter', AX(310), AY(145), 99, 2),
    b = hSpawn('hHunter', AX(650), AY(145), 99, 2);
  if (a && b) {
    a.hPartner = b.id;
    b.hPartner = a.id;
    a.shootT = 1.5;
    b.shootT = 3.2;
  }
  return [a, b];
}
function hHunters() {
  const h = hState();
  h.stage = 'hunters';
  h.ready = 2;
  h.drops = [];
  enemyBullets = [];
  hHunterPair();
  hSetNotice('BONDED HUNTERS / BAIT THE CHARGE. HIT THE ORANGE BACK.', 6);
}
function hBoss() {
  const h = hState();
  h.stage = 'zealot';
  h.ready = 2;
  h.drops = [];
  enemyBullets = [];
  hSpawn('hZealot', AX(480), AY(126), 100, 2);
  h.bossPhase = 1;
  hSetNotice('SILENT JUDGMENT / PLASMA BREAKS HIS SHIELD. MOVE OFF THE DASH LINE.', 6);
  audio.play('warning');
}
function hExtract() {
  const h = hState();
  h.stage = 'extract';
  h.ready = 1.4;
  h.extraction = 0;
  h.drops = [];
  h.bossDead = true;
  enemyBullets = [];
  hDrop(AX(170), AY(140), 'sword');
  hDrop(AX(790), AY(140), 'sniper');
  hSetNotice('PELICAN INBOUND / HOLD THE CENTRAL LANDING PAD', 6);
  for (const q of hLiving()) q.hShield = dv('halo.shield');
  checkSecret();
}
function hFinish() {
  const h = hState();
  if (!h || h.stage === 'clear') return;
  h.stage = 'clear';
  h.ready = 0;
  h.drops = [];
  h.grenades = [];
  enemies = [];
  enemyBullets = [];
  hazards = [];
  h.bossDead = true;
  roomRecord().hMarines = h.stats.marines;
  roomRecord().hBoss = true;
  roomRecord().hSummary = { stats: { ...h.stats }, time: h.time, marines: h.marines.map((m) => ({ ...m })) };
  checkSecret();
  clearWave();
  for (const gift of sponsorGifts) Object.assign(gift, hSafe(gift.x, gift.y, 23));
  state.banner = null;
  hSetNotice('EXTRACTION COMPLETE / TAKE ONE GIFT, THEN CHOOSE A DOOR', 99);
  hBurst(AX(480), AY(280), '#b1ebaa', 3);
}
