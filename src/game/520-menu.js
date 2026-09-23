// MENU REFRESH. Keep the game simulation, save keys, audio and online protocol intact.
const menuUI = {
  ready: false,
  activeOverlay: null,
  practice: null,
  settingsReturn: null,
  confirmReturn: null,
  confirmAction: null,
  themeReturns: {},
  pad: {},
  padAt: 0,
  splash: true,
  featuredReturn: null,
  spot: 0,
};
const MENU_THEMES = [
  ...X_MENU_THEMES,
  {
    id: 'halo',
    button: 'haloTry',
    overlay: 'haloGuide',
    heading: 'haloHeading',
    close: 'haloGuideClose',
    start: 'haloGuideStart',
    name: 'Halo / Ringfall',
    title: 'RINGFALL',
    kind: 'Shield + cover combat',
    color: '#b6cf8a',
    icon: 'halo',
    intro: 'Capture three relays. Break the enemy defenses. Bring the squad to the extraction pad.',
    rules: [
      [
        'USE COVER',
        'Carry two guns and fire the selected gun. Use plasma against shields. Empty guns reload automatically.',
      ],
      [
        'CAPTURE THE RELAYS',
        'COMMS reveals camouflage. ARMORY supplies weapons and ammunition. SHIELD improves recharge and provides healing.',
      ],
      [
        'COMPLETE THE MISSION',
        'Defeat the Hunters and Zealot, then hold extraction. Each Marine has 100 HP and loses 1 HP per hit. Your shots and blasts can hurt them.',
      ],
    ],
    controls:
      'X swaps weapons. G changes grenade type. T throws a grenade. F uses melee. R reloads. Walk over a field weapon to take it. On touch screens, tap the weapon name to swap; hold it to change grenade type. Tap the room action to throw; hold it for melee. Starting perks are disabled in themed rooms; earned sponsor stats stay active.',
  },
  {
    id: 'gauntlet',
    button: 'gntTry',
    overlay: 'gntGuide',
    heading: 'gntGuideTitle',
    close: 'gntGuideBack',
    start: 'gntGuideStart',
    name: 'The Gauntlet',
    title: 'THE GAUNTLET',
    kind: 'Dungeon + class choice',
    color: '#e9c583',
    icon: 'gauntlet',
    intro: 'Enter the Hollow Keep. Choose a class, break the seals, and defeat the Hollow King.',
    rules: [
      [
        'CHOOSE A CLASS',
        'Select one of four classes before combat. The class selection screen shows each weapon and ability.',
      ],
      [
        'OPEN THE KEEP',
        'Destroy four generators. Collect the keys and open the gold gate. Food restores vitality, but shots can destroy it.',
      ],
      [
        'DEFEAT THE KING',
        'Break all four seals to wake the King. Survive his three phases. Use a potion or a wipe against Death.',
      ],
    ],
    controls:
      'T, gamepad Y, or the POTION button uses a potion. Starting perks are disabled in themed rooms; earned sponsor stats stay active. Purple pads teleport you. Spike plates give a warning before they activate. Collect all four chests to unlock the Relic Vault.',
  },
  {
    id: 'tilt',
    button: 'tiltTry',
    overlay: 'tiltGuide',
    heading: 'tiltGuideTitle',
    close: 'tiltGuideBack',
    start: 'tiltGuideStart',
    name: 'TILT / Pinball',
    title: 'TILT',
    kind: 'Steel balls + target banks',
    color: '#e2a78b',
    icon: 'tilt',
    intro: 'Turn the pinball room against the enemy. Use steel balls to break targets and damage the Tilt Engine.',
    rules: [
      ['MOVE THE BALLS', 'Shoot a steel ball to move it. Use the magnet to catch a ball, aim, then launch it.'],
      [
        'BREAK THE TARGETS',
        'Clear three enemy assaults and destroy all nine targets. Keep moving between the target banks.',
      ],
      ['STOP THE ENGINE', 'Defeat all three Tilt Engine phases. Steel balls can damage its open core.'],
    ],
    controls:
      'T, gamepad Y, or MAGNET catches a ball. Aim, then use the same action to LAUNCH. Starting perks are disabled in themed rooms; earned sponsor stats stay active. Your normal move and fire controls stay the same.',
  },
  {
    id: 'robotron',
    button: 'robTry',
    overlay: 'robGuide',
    heading: 'robHeading',
    close: 'robGuideBack',
    start: 'robGuideStart',
    name: 'Robotron / Last Human',
    title: 'LAST HUMAN',
    kind: 'Human rescue + five waves',
    color: '#f49aab',
    icon: 'robotron',
    intro: 'Save the humans. Keep moving through five waves of robots.',
    rules: [
      ['SAVE THE HUMANS', 'Touch a human to rescue them. Do not let the robots reach them first.'],
      ['CHARGE THE EMP', 'Rescues charge the EMP. Use it to clear nearby threats when the room becomes crowded.'],
      ['SURVIVE FIVE WAVES', 'Move and fire in different directions. Keep a route open as new enemies enter.'],
    ],
    controls:
      'T, gamepad Y, or the EMP button uses an EMP. Starting perks are disabled in themed rooms; earned sponsor stats stay active. Touch a human to rescue them. Use the normal move and fire controls.',
  },
  {
    id: 'geometry',
    button: 'geoPracticeBtn',
    overlay: 'geoGuide',
    heading: 'geoGuideHeading',
    close: 'geoGuideBack',
    start: 'geoGuideStart',
    name: 'Wars of Geometry',
    title: 'WARS OF GEOMETRY',
    kind: 'Neon arena + chain blasts',
    color: '#83ccee',
    icon: 'geometry',
    intro: 'Survive the neon arena, then clear the last enemies and collect one gift.',
    rules: [
      ['KEEP MOVING', 'Enemies arrive for 75 seconds. Clear the remaining enemies after the arrival timer ends.'],
      ['HIT THE HEAD', 'Shoot snake heads, not their tails. Change direction to keep a clear route through the room.'],
      ['USE BLACK HOLES', 'Shoot a black hole to start its pull. Destroy it to trigger a chain blast.'],
    ],
    controls:
      'Use the normal move and fire controls. Starting perks are disabled; earned sponsor stats stay active. Q opens the circuit map. Z changes the camera view. Neon glow can be changed in Settings.',
  },
];
function menuIcon(name) {
  const paths = {
    powder: '<circle cx="23" cy="29" r="14"/><path d="M23 15V9h8l3-6M32 7l7 1M33 7l2-6M23 22v14M16 29h14"/>',
    haunted:
      '<path d="M9 42V20a15 15 0 0 1 30 0v22l-8-5-7 5-7-5-8 5z"/><circle cx="18" cy="21" r="2"/><circle cx="30" cy="21" r="2"/><path d="M19 30h10"/>',
    paint: '<path d="M9 7h30v13H9zM39 13h5v16H24v14M14 7V3M21 7V3M28 7V3M35 7V3"/>',
    drift: '<path d="M8 36L34 5l9 20-31 16-4-5zM22 21l9 8M8 28L2 40M16 42l-7 4"/><circle cx="31" cy="19" r="4"/>',
    train:
      '<path d="M7 36h34V17H7zM12 17V5h22v12M12 10h22M5 40h38M16 36v7M32 36v7"/><circle cx="16" cy="27" r="3"/><circle cx="32" cy="27" r="3"/>',
    arrow: '<path d="M8 24h30M28 14l10 10-10 10"/>',
    halo: '<ellipse cx="24" cy="24" rx="18" ry="9" transform="rotate(-35 24 24)"/><ellipse cx="24" cy="24" rx="12" ry="4" transform="rotate(-35 24 24)"/><path d="M24 8v6M24 34v6M8 24h6M34 24h6"/>',
    gauntlet: '<path d="M8 41V11h8v7h5V7h6v11h5v-7h8v30H8zM19 41V29a5 5 0 0 1 10 0v12M14 25v4M34 25v4"/>',
    tilt: '<path d="M13 4h22l7 37H6L13 4zM13 33l8 4M35 33l-8 4"/><circle cx="26" cy="19" r="5"/><path d="M16 11l2 1M34 25l-3 1"/>',
    robotron:
      '<path d="M12 13h24v21H12zM17 6v7M31 6v7M6 19h6M36 19h6M18 34v8M30 34v8M19 29h10"/><path d="M18 20h3M27 20h3" stroke-width="4"/>',
    geometry: '<path d="M24 3l19 21-19 21L5 24 24 3zM24 14l9 10-9 10-9-10 9-10zM5 5h4M39 43h4"/>',
  };
  return '<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">' + (paths[name] || paths.arrow) + '</svg>';
}
function menuEl(tag, className = '', html = '') {
  const el = document.createElement(tag);
  el.className = className;
  if (html) el.innerHTML = html;
  return el;
}
function menuButton(id, label, handler, className = 'secondary') {
  const button = menuEl('button', className, label);
  button.type = 'button';
  button.id = id;
  if (handler) button.addEventListener('click', handler);
  return button;
}
function menuHeader(eyebrow, heading, id, back) {
  const head = menuEl(
    'header',
    'menu-header',
    '<div><div class="card-eyebrow">' + eyebrow + '</div><h2 id="' + id + '">' + heading + '</h2></div>',
  );
  if (back) head.append(back);
  return head;
}
function menuNewOverlay(id, heading) {
  const overlay = menuEl('div', 'overlay hidden');
  overlay.id = id;
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-labelledby', heading);
  $('screenWrap').append(overlay);
  return overlay;
}
function menuSnapshot() {
  return { mode: world.state.mode, focus: document.activeElement };
}
function menuOverlayFor(mode) {
  return (
    {
      roomEditor: 'roomEditorOverlay',
      title: 'titleOverlay',
      pause: 'pauseOverlay',
      help: 'howOverlay',
      map: 'mapOverlay',
      records: 'recordsOverlay',
      end: 'endOverlay',
      lobby: 'coopOverlay',
      perk: 'perkOverlay',
      dev: 'devOverlay',
      classChoice: 'gClassOverlay',
      gntGuide: 'gntGuide',
      tiltGuide: 'tiltGuide',
      robGuide: 'robGuide',
      haloGuide: 'haloGuide',
      geoGuide: 'geoGuide',
      menuSettings: 'menuSettingsOverlay',
      menuConfirm: 'menuConfirmOverlay',
      featured: 'menuFeaturedOverlay',
    }[mode] || null
  );
}
function menuRestore(snapshot) {
  if (!snapshot) return;
  setMode(snapshot.mode);
  if (coop.running && coop.role === 'client') coop.localMenu = world.state.mode === 'play' ? null : world.state.mode;
  clearInputs();
  setOverlay(menuOverlayFor(world.state.mode));
  const focus = snapshot.focus;
  if (focus?.isConnected && focus.getClientRects().length && !focus.disabled) focus.focus({ preventScroll: true });
  else
    (world.state.mode === 'title' ? $('startBtn') : world.state.mode === 'pause' ? $('resumeBtn') : canvas).focus({
      preventScroll: true,
    });
  updateHUD(true);
}
function menuShowSettings() {
  if (!['title', 'pause'].includes(world.state.mode)) return;
  menuUI.settingsReturn = menuSnapshot();
  setMode('menuSettings');
  if (coop.running && coop.role === 'client') coop.localMenu = 'menuSettings';
  clearInputs();
  audio.stopVoice();
  setOverlay('menuSettingsOverlay');
  $('menuSettingsBack').focus({ preventScroll: true });
}
function menuCloseSettings() {
  if (world.state.mode === 'menuSettings') menuRestore(menuUI.settingsReturn);
}
function menuConfirm(title, copy, label, action) {
  menuUI.confirmReturn = menuSnapshot();
  menuUI.confirmAction = action;
  $('menuConfirmHeading').textContent = title;
  $('menuConfirmCopy').textContent = copy;
  $('menuConfirmAccept').textContent = label;
  setMode('menuConfirm');
  if (coop.running && coop.role === 'client') coop.localMenu = 'menuConfirm';
  clearInputs();
  audio.stopVoice();
  setOverlay('menuConfirmOverlay');
  $('menuConfirmCancel').focus({ preventScroll: true });
}
function menuCancelConfirm() {
  if (world.state.mode !== 'menuConfirm') return;
  menuUI.confirmAction = null;
  menuRestore(menuUI.confirmReturn);
}
function menuAcceptConfirm() {
  if (world.state.mode !== 'menuConfirm') return;
  const action = menuUI.confirmAction;
  menuUI.confirmAction = null;
  menuRestore(menuUI.confirmReturn);
  action?.();
}
function menuHome() {
  roomEditorEndSession();
  menuUI.practice = null;
  if (coop.running || coop.role !== 'solo' || coop.starting) {
    coopDisconnect(true);
    return;
  }
  clearInterval(pres.perkTimer);
  pres.perkTimer = 0;
  world.geoPractice = false;
  audio.stopVoice();
  if (dev.active) devDisable();
  resetRun(true);
  setOverlay('titleOverlay');
  updateHUD(true);
  (menuUI.splash ? $('showEnter') : $('startBtn')).focus({ preventScroll: true });
}
function menuAskHome() {
  if (world.state.mode === 'end' || world.state.mode === 'perk') {
    menuHome();
    return;
  }
  const note = coop.running
    ? coop.role === 'host'
      ? 'Leave the online game? This ends the session for all players.'
      : 'Leave the online game and return to the main menu?'
    : 'End this run and return to the main menu? You cannot resume this run.';
  menuConfirm('RETURN TO MAIN MENU?', note, 'Leave run', menuHome);
}
function menuStartPractice(id) {
  if (!devSessionAllowed()) return;
  menuUI.practice = id;
  if (id === 'halo') hPractice('relays', $('haloPrimary').value, $('haloSecondary').value);
  else if (id === 'gauntlet') gPractice();
  else if (id === 'tilt') tPractice();
  else if (id === 'robotron') rPractice();
  else if (X_IDS.includes(id)) devStart(id);
  else beginGeometryPractice();
}
function menuRestart() {
  if (roomEditor.test) {
    roomEditorRun(roomEditor.test.plan, roomEditor.test.watch, roomEditor.test.paused);
    return;
  }
  if (dev.active && dev.tour && devSessionAllowed()) devStartAll();
  else if (menuUI.practice && devSessionAllowed()) menuStartPractice(menuUI.practice);
  else if (dev.active && devSessionAllowed()) devStart(world.circuit.current);
  else startGame();
}
function menuThemeGuide(id, open = true) {
  const theme = MENU_THEMES.find((t) => t.id === id);
  if (!theme) return;
  if (!open) {
    if (world.state.mode !== theme.overlay) return;
    menuRestore(menuUI.themeReturns[id]);
    return;
  }
  if (!['title', 'featured', 'pause', 'help'].includes(world.state.mode)) return;
  menuUI.themeReturns[id] = menuSnapshot();
  const testing = world.state.mode === 'title' || world.state.mode === 'featured';
  const panel = $(theme.overlay);
  panel.querySelector('.menu-theme-status').textContent = testing
    ? 'Solo practice. Scores and records are not saved.'
    : world.state.mode === 'pause'
      ? 'Room guide. Return to your current run when ready.'
      : 'Room guide. Open a practice run from the main menu.';
  $(theme.start).hidden = !testing;
  if (id === 'halo') $('menuHaloLoadout').hidden = !testing;
  setMode(theme.overlay);
  if (coop.running && coop.role === 'client') coop.localMenu = theme.overlay;
  clearInputs();
  audio.stopVoice();
  setOverlay(theme.overlay);
  $(theme.close).focus({ preventScroll: true });
}
function menuTabs(root, items, label) {
  const nav = menuEl('nav', 'menu-tabs');
  nav.setAttribute('role', 'tablist');
  nav.setAttribute('aria-label', label);
  const panels = [];
  const select = (index) => {
    items.forEach((item, i) => {
      const tab = nav.children[i];
      tab.setAttribute('aria-selected', String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
      item.panel.hidden = i !== index;
    });
    const body = root.querySelector('.menu-body');
    if (body) body.scrollTop = 0;
  };
  items.forEach((item, i) => {
    item.panel.id = item.id;
    item.panel.setAttribute('role', 'tabpanel');
    item.panel.setAttribute('aria-labelledby', item.id + 'Tab');
    const tab = menuButton(item.id + 'Tab', item.label, () => select(i), '');
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', item.id);
    tab.setAttribute('aria-selected', String(i === 0));
    tab.tabIndex = i === 0 ? 0 : -1;
    tab.addEventListener('keydown', (e) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const next =
        e.key === 'Home'
          ? 0
          : e.key === 'End'
            ? items.length - 1
            : (i + (e.key === 'ArrowRight' ? 1 : items.length - 1)) % items.length;
      select(next);
      nav.children[next].focus();
    });
    nav.append(tab);
    panels.push(item.panel);
    item.panel.hidden = i !== 0;
  });
  root.append(nav);
  const body = menuEl('div', 'menu-body');
  body.append(...panels);
  root.append(body);
}
