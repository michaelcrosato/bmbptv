import { $ } from '../core/dom.js';
import { escapeHTML, money } from '../core/math.js';
import { beginGeometryPractice } from '../rooms/geometry/dev.js';
import { H_GUNS } from '../rooms/halo/data.js';
import {
  recordAwards,
  recordCheckpoint,
  recordDuration,
  recordLogin,
  recordRead,
  recordRender,
  recordTotals,
  records,
} from './280-records.js';
import { DEV_TABS } from './410-dev-tools-1.js';
import { dev } from './415-dev-tools-b.js';
import { devSelectTab } from './425-dev-tools-b.js';
import { CIRCUIT_MODE, CIRCUIT_ROUTE, circuitNext } from './480-view-route.js';
import { showLogoArt, showStageArt } from './510-title-art.js';
import {
  MENU_THEMES,
  menuAcceptConfirm,
  menuAskHome,
  menuButton,
  menuCancelConfirm,
  menuCloseSettings,
  menuConfirm,
  menuEl,
  menuHeader,
  menuHome,
  menuIcon,
  menuNewOverlay,
  menuRestart,
  menuRestore,
  menuShowSettings,
  menuSnapshot,
  menuStartPractice,
  menuTabs,
  menuThemeGuide,
  menuUI,
} from './520-menu.js';
import { clearInputs } from '../input/keys.js';
import { coop } from '../net/state.js';
import { PRIZES } from '../sim/pickups.js';
import { ROOMS } from '../sim/rooms.js';
import { setMode, world } from '../sim/state.js';
import { selectMapRoom } from '../ui/map.js';
import { setOverlay } from '../ui/overlays.js';
import { pres } from '../ui/state.js';
import { fullscreen } from '../ui/viewport.js';
// CONTESTANT PASS. The main menu carries the live record and one spotlight line, so
// sign-in has an obvious home and a contestant sees their progress before a show starts.
export const GOOGLE_MARK =
  '<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">' +
  '<path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>' +
  '<path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>' +
  '<path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>' +
  '<path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
// One line of host patter per achievement, used when that award is the closest one left.
export const PASS_QUIPS = {
  firstPrize: 'One prize. Any prize. That shelf is embarrassingly empty.',
  toast: 'The bread aisle has noticed you, and it is not comfortable.',
  car: 'One car exists out there. One. Accounting still weeps about it.',
  home: 'Furnish the place. Your guests are sitting on the floor.',
  collector: 'Twelve prizes, one shelf. The warehouse wants its floor back.',
  kills: 'The ratings adore this. Our insurer has stopped returning calls.',
  deaths: 'Wardrobe has given up learning your measurements.',
  airtime: 'Screen time sells sponsorships. Stay on the air.',
  survivor: 'Three untouched minutes. The medics get bored, and that is the dream.',
  secret: 'Some of these doors are only pretending to be walls.',
  driver: 'Board them, do not just wreck them. Motor pool keeps receipts.',
  winner: 'Beat the House once and the whole circuit was worth it.',
};
export function passRemaining(award, value) {
  const left = Math.max(0, award.goal - value);
  return (
    (award.id === 'airtime' || award.id === 'survivor' ? recordDuration(left) : left.toLocaleString('en-US')) + ' to go'
  );
}
export function passFacts() {
  recordRead();
  const data = recordTotals(),
    s = data.stats;
  const scored = recordAwards.map((award) => ({ award, value: Math.min(award.goal, award.value(data) || 0) }));
  const open = scored
    .filter((a) => !data.achievements[a.award.id] && a.value < a.award.goal)
    .sort((a, b) => b.value / b.award.goal - a.value / a.award.goal);
  return {
    data,
    s,
    best: Math.max(s.bestSolo, s.bestCoop),
    levels: CIRCUIT_ROUTE.filter((id) => data.rooms[id]).length,
    secrets: CIRCUIT_ROUTE.filter((id) => data.secrets[ROOMS[id].secret]).length,
    prizeTypes: Object.values(data.prizes).filter((n) => n > 0).length,
    missing: Object.entries(PRIZES)
      .filter(([key]) => !data.prizes[key])
      .map(([, prize]) => prize.name),
    awards: scored.filter((a) => data.achievements[a.award.id] || a.value >= a.award.goal).length,
    next: open[0] || null,
  };
}
// Every line that currently applies, heaviest first. The title screen rotates the top few.
export function passSpotlights(f) {
  const n = (v) => Math.floor(v || 0).toLocaleString('en-US'),
    s = f.s,
    list = [];
  const add = (weight, kicker, line, now, goal) => list.push({ weight, kicker, line, now, goal });
  if (!s.runs)
    add(
      100,
      'No shows on record',
      'Zero shows, zero scars, zero excuses. The audience is warmed up and slightly feral.',
    );
  if (f.next && f.next.value > 0)
    add(
      f.next.value / f.next.award.goal >= 0.5 ? 86 : 52,
      'Almost: ' + f.next.award.name,
      passRemaining(f.next.award, f.next.value) + '. ' + PASS_QUIPS[f.next.award.id],
      f.next.value,
      f.next.award.goal,
    );
  if (f.prizeTypes === 11)
    add(
      92,
      'One prize short',
      'Everything but the ' + f.missing[0] + '. It is in the warehouse. It is waiting. It knows.',
      11,
      12,
    );
  if (f.prizeTypes === 12)
    add(64, 'Prize shelf complete', 'All twelve prizes on one shelf. Management has questions and no answers.', 12, 12);
  if (records.user && records.profile && !records.profile.listed && f.best)
    add(
      74,
      'Your scores are private',
      'The leaderboard does not know you exist. Add your name in Player records and take your place on it.',
    );
  if (s.bestCoop)
    add(
      30,
      'Team best: ' + money(s.bestCoop),
      'Your best team show. The board keeps one row per team and names everyone who was there.',
    );
  if (s.wins)
    add(
      72,
      'You broke the bank' + (s.wins > 1 ? ' x' + n(s.wins) : ''),
      'The House paid out' +
        (s.wins > 1 ? ' ' + n(s.wins) + ' times' : '') +
        '. Legal has asked you, politely, to stop.',
    );
  else if (s.runs >= 3)
    add(
      58,
      'The House is undefeated',
      n(s.runs) + ' shows in and it has not paid out once. It sent a fruit basket.',
      f.levels,
      CIRCUIT_ROUTE.length,
    );
  if (f.secrets && f.secrets < CIRCUIT_ROUTE.length)
    add(
      40,
      'Backstage: ' + f.secrets + ' of ' + CIRCUIT_ROUTE.length + ' secrets',
      'The rest of those doors are still pretending to be walls.',
      f.secrets,
      CIRCUIT_ROUTE.length,
    );
  if (s.kills >= 250) add(34, n(s.kills) + ' takedowns', 'Our stunt budget wept. Our ratings did not.');
  if (s.longestLifeMs >= 120000)
    add(
      32,
      'Longest life: ' + recordDuration(s.longestLifeMs),
      'Not one scratch for ' + recordDuration(s.longestLifeMs) + '. Beat that tonight.',
    );
  if (s.deaths >= 20) add(28, n(s.deaths) + ' lives donated', 'Every single one of them made excellent television.');
  if (f.best)
    add(26, 'Best show: ' + money(f.best), 'Your personal record. Somebody has to beat it, and it should be you.');
  add(1, 'Rookie stripe', 'Nine levels, one route, and a House that is entirely unimpressed so far.');
  return list.sort((a, b) => b.weight - a.weight);
}
export function menuPassChoice() {
  const facts = passFacts(),
    list = passSpotlights(facts),
    top = list.slice(0, Math.min(3, list.length));
  return { facts, spot: top[(menuUI.spot || 0) % top.length] };
}
export function menuPassCard() {
  const card = menuEl('section', 'show-pass');
  card.id = 'showPass';
  card.setAttribute('aria-label', 'Contestant pass');
  const head = menuEl(
    'div',
    'show-pass-head',
    '<span class="show-pass-kicker">CONTESTANT PASS</span><b id="showPassName">LOCAL CONTESTANT</b><span class="show-pass-state" id="showPassState"></span>',
  );
  const stats = menuEl('div', 'show-pass-stats');
  stats.id = 'showPassStats';
  const spot = menuEl('div', 'show-pass-spot', '<b></b><span></span><div class="show-pass-meter"><i></i></div>');
  spot.id = 'showPassSpot';
  const signIn = menuButton(
    'showSignIn',
    '',
    () => {
      void recordLogin();
    },
    'show-button show-signin',
  );
  signIn.innerHTML = GOOGLE_MARK + '<span>Continue with Google</span>';
  signIn.hidden = true;
  card.append(head, stats, spot, signIn);
  return card;
}
export function menuPassSync() {
  const card = $('showPass');
  if (!card) return;
  const choice = menuPassChoice(),
    facts = choice.facts,
    spot = choice.spot,
    n = (v) => Math.floor(v || 0).toLocaleString('en-US');
  const signedIn = !!records.user,
    offer = !signedIn && !!records.client;
  $('showPassName').textContent = signedIn
    ? records.profile?.arcade_name || 'SIGNED-IN CONTESTANT'
    : 'LOCAL CONTESTANT';
  $('showPassState').textContent = signedIn
    ? 'SAVED TO YOUR ACCOUNT'
    : offer
      ? 'NOT SAVED / THIS DEVICE ONLY'
      : 'SAVED IN THIS BROWSER';
  card.classList.toggle('pass-saved', signedIn);
  $('showPassStats').innerHTML = [
    ['BEST SHOW', money(facts.best)],
    ['TAKEDOWNS', n(facts.s.kills)],
    ['CIRCUIT', facts.levels + ' / ' + CIRCUIT_ROUTE.length],
    ['AWARDS', facts.awards + ' / ' + recordAwards.length],
  ]
    .map((pair) => '<div><b>' + escapeHTML(pair[1]) + '</b><span>' + pair[0] + '</span></div>')
    .join('');
  $('showSignIn').hidden = !offer;
  $('showSignIn').disabled = records.busy;
  $('showPassSpot').hidden = offer;
  if (!offer) {
    $('showPassSpot').firstElementChild.textContent = spot.kicker;
    $('showPassSpot').children[1].textContent = spot.line;
    const meter = $('showPassSpot').lastElementChild;
    meter.hidden = !spot.goal;
    if (spot.goal)
      meter.firstElementChild.style.width = Math.max(3, Math.min(100, Math.round((spot.now / spot.goal) * 100))) + '%';
  }
}
export function menuBuildTitle() {
  const card = document.querySelector('#titleOverlay .title-card');
  const keep = {};
  for (const id of ['startBtn', 'titleMap', 'titleBest', 'coopOpen', 'titleRecords', 'howBtn', 'devTitle'])
    keep[id] = $(id);
  const policy = card.querySelector('.policy-links');
  const themeButtons = MENU_THEMES.map((t) => $(t.button) || menuButton(t.button, '', null));
  card.replaceChildren();
  $('titleOverlay').setAttribute('role', 'dialog');
  $('titleOverlay').setAttribute('aria-modal', 'true');
  $('titleOverlay').setAttribute('aria-labelledby', 'menuTitle');
  card.append(menuEl('h1', 'show-sr', 'Big Money Big Prizes TV — The Broadcast Circuit'));
  card.lastElementChild.id = 'menuTitle';
  const art = (c, className) => {
    c.className = className;
    c.setAttribute('aria-hidden', 'true');
    return c;
  };
  card.append(art(showStageArt(), 'show-stage'));
  const splash = menuEl('section', 'show-splash');
  splash.id = 'showSplash';
  splash.setAttribute('aria-label', 'Welcome to the show');
  splash.append(
    art(showLogoArt(true), 'show-splash-logo'),
    menuButton('showEnter', 'Press Start', menuEnterShow, 'show-button show-enter'),
  );
  const main = menuEl('section', 'show-menu');
  main.id = 'showMenu';
  main.hidden = true;
  main.inert = true;
  main.setAttribute('aria-label', 'Main menu');
  main.append(art(showLogoArt(false), 'show-logo'));
  const actions = menuEl('div', 'show-actions');
  keep.startBtn.className = 'show-button show-start';
  keep.startBtn.removeAttribute('style');
  keep.startBtn.textContent = 'Start Show';
  keep.startBtn.type = 'button';
  keep.startBtn.setAttribute('aria-describedby', 'showRouteDescription');
  actions.append(keep.startBtn);
  const description = menuEl('p', 'show-route-note', '9 LEVELS · ONE ROUTE · SECRETS TO EARN');
  description.id = 'showRouteDescription';
  actions.append(description);

  const links = menuEl('nav', 'show-links');
  links.setAttribute('aria-label', 'Game menus');
  for (const [b, label] of [
    [keep.coopOpen, 'Online co-op'],
    [keep.titleMap, 'Circuit map'],
    [keep.titleRecords, 'Player records'],
  ]) {
    b.className = 'show-button';
    b.removeAttribute('style');
    b.textContent = label;
    b.setAttribute('aria-haspopup', 'dialog');
    links.append(b);
  }
  actions.append(menuPassCard(), links);
  main.append(actions);
  const utility = menuEl('nav', 'show-utility');
  utility.setAttribute('aria-label', 'More game menus');
  for (const [b, label] of [
    [keep.howBtn, 'How to play'],
    [menuButton('menuSettingsTitle', '', menuShowSettings), 'Settings'],
    [menuButton('menuFeaturedTitle', '', menuOpenFeatured), 'Featured maps'],
  ]) {
    b.className = 'show-button';
    b.removeAttribute('style');
    b.textContent = label;
    b.setAttribute('aria-haspopup', 'dialog');
    utility.append(b);
  }
  main.append(utility);
  const foot = menuEl('footer', 'show-foot');
  const score = menuEl('span', 'show-best', 'Best ');
  keep.titleBest.removeAttribute('style');
  score.append(keep.titleBest);
  foot.append(score);
  keep.devTitle.className = 'text-button';
  keep.devTitle.textContent = 'Developer tools';
  foot.append(keep.devTitle);
  if (policy) foot.append(policy);
  main.append(foot);
  card.append(splash, main);
  const featured = menuNewOverlay('menuFeaturedOverlay', 'menuFeaturedHeading'),
    dialog = menuEl('article', 'modal-card menu-dialog');
  dialog.append(
    menuHeader(
      'THE BROADCAST CIRCUIT',
      'FEATURED MAPS',
      'menuFeaturedHeading',
      menuButton('menuFeaturedBack', '← Back', menuCloseFeatured),
    ),
  );
  const body = menuEl(
    'div',
    'menu-body',
    '<p class="show-featured-note">Pick a room, learn the rules, then take a practice run. Practice scores and records are not saved.</p>',
  );
  const grid = menuEl('div', 'menu-theme-grid');
  MENU_THEMES.forEach((t, i) => {
    const b = themeButtons[i];
    b.className = 'menu-theme';
    b.removeAttribute('style');
    b.style.setProperty('--theme', t.color);
    b.type = 'button';
    b.setAttribute('aria-label', 'View ' + t.name + ' guide');
    b.setAttribute('aria-haspopup', 'dialog');
    b.innerHTML =
      '<span class="menu-theme-index">MAP ' +
      String(i + 1).padStart(2, '0') +
      '</span><span><strong class="menu-theme-name">' +
      t.name +
      '</strong><span class="menu-theme-kind">' +
      t.kind +
      '</span></span><span class="menu-theme-open">VIEW GUIDE →</span>';
    // Replace the direct shortcuts with guide entry. Geometry used a listener rather than onclick.
    if (t.id === 'geometry') b.removeEventListener('click', beginGeometryPractice);
    b.onclick = () => menuThemeGuide(t.id);
    grid.append(b);
  });
  body.append(grid);
  dialog.append(body);
  featured.append(dialog);
}
export function menuCollapseSplash() {
  menuUI.splash = false;
  $('showSplash').hidden = true;
  $('showSplash').inert = true;
  $('showMenu').hidden = false;
  $('showMenu').inert = false;
}
export function menuEnterShow() {
  if (world.state.mode !== 'title') return;
  menuCollapseSplash();
  $('startBtn').focus({ preventScroll: true });
}

export function menuOpenFeatured() {
  if (world.state.mode !== 'title') return;
  menuUI.featuredReturn = menuSnapshot();
  setMode('featured');
  clearInputs();
  setOverlay('menuFeaturedOverlay');
  $('menuFeaturedBack').focus({ preventScroll: true });
}
export function menuCloseFeatured() {
  if (world.state.mode === 'featured') menuRestore(menuUI.featuredReturn);
}
export function menuBuildThemes() {
  for (const t of MENU_THEMES) {
    const overlay = $(t.overlay) || menuNewOverlay(t.overlay, t.heading);
    overlay.setAttribute('aria-labelledby', t.heading);
    const card = menuEl('article', 'modal-card menu-dialog theme-dialog');
    card.style.setProperty('--theme', t.color);
    const back = menuButton(t.close, '← Back', () => menuThemeGuide(t.id, false));
    card.append(menuHeader('FEATURED THEME MAP / ' + t.name.toUpperCase(), t.title, t.heading, back));
    const body = menuEl(
      'div',
      'menu-body',
      '<div class="theme-intro">' + menuIcon(t.icon) + '<p>' + t.intro + '</p></div>',
    );
    const rules = menuEl('div', 'theme-rule-grid');
    t.rules.forEach(([title, text], i) =>
      rules.append(
        menuEl(
          'section',
          'theme-rule',
          '<span class="theme-rule-number">0' + (i + 1) + '</span><h3>' + title + '</h3><p>' + text + '</p>',
        ),
      ),
    );
    body.append(rules);
    const controls = menuEl(
      'details',
      'menu-details',
      '<summary>Controls + room rules</summary><p>' + t.controls + '</p>',
    );
    body.append(controls);
    if (t.id === 'halo') {
      const options = Object.entries(H_GUNS)
        .map(([key, v]) => '<option value="' + key + '">' + escapeHTML(v.name) + '</option>')
        .join('');
      const loadout = menuEl(
        'details',
        'menu-details',
        '<summary>Starting weapons</summary><div class="halo-loadouts"><label for="haloPrimary">WEAPON ONE<select id="haloPrimary">' +
          options +
          '</select></label><label for="haloSecondary">WEAPON TWO<select id="haloSecondary">' +
          options +
          '</select></label></div>',
      );
      loadout.id = 'menuHaloLoadout';
      body.append(loadout);
    }
    card.append(body);
    const foot = menuEl(
      'footer',
      'menu-footer',
      '<p class="menu-theme-status">Solo practice. Scores and records are not saved.</p>',
    );
    foot.append(menuButton(t.start, 'START PRACTICE →', () => menuStartPractice(t.id), 'primary'));
    card.append(foot);
    overlay.replaceChildren(card);
  }
  $('haloPrimary').value = 'assault';
  $('haloSecondary').value = 'plasmaPistol';
  // Existing pause-guide callbacks now use the same navigation and focus return.
}
export function menuBuildSettings() {
  const overlay = menuNewOverlay('menuSettingsOverlay', 'menuSettingsHeading');
  const card = menuEl('div', 'modal-card menu-dialog');
  card.append(
    menuHeader(
      'GAME OPTIONS',
      'SETTINGS',
      'menuSettingsHeading',
      menuButton('menuSettingsBack', '← Back', menuCloseSettings),
    ),
  );
  const audioPanel = menuEl('section'),
    displayPanel = menuEl('section'),
    controlPanel = menuEl('section');
  const targets = {
    volume: audioPanel,
    musicVolume: audioPanel,
    announcerVolume: audioPanel,
    effects: displayPanel,
    geoGlow: displayPanel,
    showHud: displayPanel,
    autoFullscreen: displayPanel,
    touchAuto: controlPanel,
  };
  const labels = {
    volume: 'Master volume',
    musicVolume: 'Music volume',
    announcerVolume: 'Announcer volume',
    effects: 'Screen shake + flash',
    geoGlow: 'Neon room glow',
    showHud: 'Show score + lives',
    autoFullscreen: 'Full screen on start',
    touchAuto: 'Touch auto-fire + aim assist',
  };
  Object.entries(targets).forEach(([id, panel]) => {
    const input = $(id),
      row = input.closest('.settings');
    row.querySelector('label').textContent = labels[id];
    if (input.type === 'range') {
      const output = menuEl('output');
      output.htmlFor = id;
      output.id = id + 'Readout';
      output.textContent = input.value + '%';
      row.append(output);
      input.addEventListener('input', () => {
        output.textContent = input.value + '%';
        input.setAttribute('aria-valuetext', input.value + ' percent');
      });
    }
    panel.append(row);
  });
  const sound = menuEl('div', 'pause-tools');
  sound.append($('soundBtn'));
  audioPanel.append(
    sound,
    menuEl('p', 'menu-settings-note', 'Press M at any time to mute or unmute. These levels are saved on this device.'),
  );
  const visual = menuEl('div', 'pause-tools');
  const crt = $('crtBtn');
  crt.setAttribute('aria-label', 'Toggle screen scan lines');
  crt.innerHTML = crt.querySelector('svg').outerHTML + ' Scan lines';
  visual.append(crt, menuButton('menuFullscreen', 'Toggle full screen', fullscreen, 'tool'));
  displayPanel.append(visual);
  controlPanel.insertAdjacentHTML(
    'beforeend',
    '<dl class="menu-key-table"><dt>MOVE</dt><dd>W A S D · Left stick</dd><dt>AIM + FIRE</dt><dd>Arrow keys · I J K L · Right stick<br>Or hold the left mouse button.</dd><dt>PERK</dt><dd>Space · ordinary rooms only</dd><dt>CAMERA</dt><dd>Z changes between the full arena and close view.</dd></dl><p class="menu-settings-note">On touch screens, drag on the left to move. Drag on the right to aim and fire.</p>',
  );
  menuTabs(
    card,
    [
      { id: 'menuAudioPanel', label: 'Audio', panel: audioPanel },
      { id: 'menuDisplayPanel', label: 'Display', panel: displayPanel },
      { id: 'menuControlPanel', label: 'Controls', panel: controlPanel },
    ],
    'Settings sections',
  );
  const foot = menuEl('footer', 'menu-footer', '<p>Changes apply at once.</p>');
  foot.append(menuButton('menuSettingsDone', 'DONE', menuCloseSettings, 'primary'));
  card.append(foot);
  overlay.append(card);
}
export function menuBuildPause() {
  const card = document.querySelector('#pauseOverlay .modal-card');
  const keep = {};
  for (const id of [
    'pauseHeading',
    'pauseNote',
    'resumeBtn',
    'pauseMap',
    'pauseHowBtn',
    'pauseRecords',
    'devPause',
    'restartBtn',
    'geoExitPractice',
    'coopLeaveGame',
    'runBoosts',
    'pauseTools',
  ])
    keep[id] = $(id);
  const head = menuEl('header', 'menu-header', '<div><div class="card-eyebrow">CURRENT RUN</div></div>');
  head.firstElementChild.append(keep.pauseHeading, keep.pauseNote);
  card.classList.add('menu-dialog');
  card.replaceChildren(head);
  const body = menuEl('div', 'menu-body'),
    layout = menuEl('div', 'menu-pause-layout'),
    actions = menuEl('section', 'menu-action-list');
  actions.setAttribute('aria-label', 'Pause actions');
  keep.pauseMap.textContent = 'Circuit map';
  keep.pauseHowBtn.textContent = 'How to play';
  keep.pauseRecords.textContent = 'Player records';
  const settings = menuButton('menuPauseSettings', 'Settings', menuShowSettings);
  const roomGuide = menuButton('menuPauseRoomGuide', 'Room guide', () => {
    const t = MENU_THEMES.find((x) => x.id === world.circuit.current);
    if (t) menuThemeGuide(t.id);
  });
  actions.append(keep.pauseMap, roomGuide, keep.pauseHowBtn, settings, keep.pauseRecords);
  const aside = menuEl(
    'aside',
    'menu-run-aside',
    '<h3 class="menu-panel-title">THIS RUN</h3><div id="menuRunScore" class="menu-run-score">$0</div><div id="menuRunMeta" class="menu-run-meta"></div>',
  );
  aside.append(keep.runBoosts);
  layout.append(actions, aside);
  body.append(layout);
  const more = menuEl('details', 'menu-details menu-pause-more', '<summary>Developer tools</summary>');
  keep.devPause.textContent = 'Open playtest tools';
  more.append(keep.devPause);
  body.append(more);
  card.append(body);
  const foot = menuEl('footer', 'menu-footer');
  const exits = menuEl('div', 'menu-pause-exit');
  keep.restartBtn.textContent = 'Restart run';
  exits.append(keep.restartBtn, menuButton('menuPauseHome', 'Main menu', menuAskHome));
  keep.resumeBtn.textContent = 'RESUME GAME →';
  foot.append(exits, keep.resumeBtn);
  card.append(foot);
  // Keep external references valid. These actions are replaced by the common exit action.
  keep.geoExitPractice.hidden = true;
  keep.geoExitPractice.style.display = 'none';
  keep.coopLeaveGame.style.display = 'none';
  card.append(keep.geoExitPractice, keep.coopLeaveGame, keep.pauseTools);
  keep.pauseTools.hidden = true;
  keep.restartBtn.addEventListener(
    'click',
    (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      menuConfirm(
        'RESTART THIS RUN?',
        'Start again from the beginning? This resets the current run and sponsor boosts. Player records will not be deleted.',
        'Restart run',
        menuRestart,
      );
    },
    true,
  );
}
export function menuBuildHelp() {
  const overlay = $('howOverlay'),
    old = overlay.querySelector('.modal-card'),
    pairs = [...old.querySelectorAll('.how-grid dt')].map((dt) => ({
      key: dt.textContent.trim(),
      dt,
      dd: dt.nextElementSibling,
    }));
  const goal = old.querySelector('.how-goal'),
    allPs = [...old.querySelectorAll(':scope > p')];
  const credits = allPs.at(-1),
    life = allPs.find((p) => p.textContent.startsWith('One hit')),
    touch = old.querySelector('.touch-help');
  const back = $('howX');
  back.className = 'secondary';
  back.textContent = '← Back';
  back.setAttribute('aria-label', 'Back');
  const done = $('closeHowBtn');
  done.textContent = 'DONE';
  const card = menuEl('div', 'modal-card menu-dialog');
  card.append(menuHeader('GAME GUIDE', 'HOW TO PLAY', 'howHeading', back));
  const controls = menuEl('section'),
    rules = menuEl('section'),
    rooms = menuEl('section');
  const controlList = menuEl('dl', 'how-grid'),
    ruleList = menuEl('dl', 'how-grid');
  const controlKeys = ['MOVE', 'AIM + FIRE', 'SPACE / PERK', 'TOUCH', 'PAUSE', 'MAP'];
  for (const pair of pairs) {
    if (pair.key === 'SPACE / PERK')
      pair.dd.innerHTML =
        '<ul class="menu-perk-help"><li><b>A · Wipe Pocket</b>Use a stored screen wipe to clear threats.</li><li><b>B · Two-Gun Act</b>Throw your equipped special gun and swap to the stored gun.</li><li><b>C · Pull</b>Collect nearby items instantly. Recharges in 10 seconds.</li><li><b>H · Tactical Roll</b>Roll in your movement direction, or toward your aim. Invulnerable while rolling. Recharges in 3 seconds.</li></ul>';
    if (pair.key === 'MAP')
      pair.dd.innerHTML =
        'Q · Gamepad Select · Pause menu<br>Inspect room rules, exits, and secret clues. Travel through doors during play.';
    (controlKeys.includes(pair.key) ? controlList : ruleList).append(pair.dt, pair.dd);
  }
  controls.append(controlList);
  if (touch) controls.append(touch);
  controls.append(
    menuEl(
      'p',
      'small-print',
      'Press Z to change between the full arena and close view. Change sound and display options in Settings.',
    ),
  );
  if (goal) rules.append(goal);
  rules.append(ruleList);
  if (life) rules.append(life);
  rooms.innerHTML =
    '<p class="small-print">Open a room guide to read its objective and controls. These guides do not start a new run.</p>';
  const roomLinks = menuEl('div', 'menu-action-list');
  MENU_THEMES.forEach((t) => roomLinks.append(menuButton('menuHelp-' + t.id, t.name, () => menuThemeGuide(t.id))));
  rooms.append(roomLinks);
  const about = menuEl('details', 'menu-details', '<summary>Game credits</summary>');
  if (credits) about.append(credits);
  rooms.append(about);
  menuTabs(
    card,
    [
      { id: 'menuHowControls', label: 'Controls', panel: controls },
      { id: 'menuHowRules', label: 'Game rules', panel: rules },
      { id: 'menuHowRooms', label: 'Room guides', panel: rooms },
    ],
    'How to play sections',
  );
  const foot = menuEl('footer', 'menu-footer', '<p>Keyboard, mouse, gamepad, and touch.</p>');
  foot.append(done);
  card.append(foot);
  overlay.replaceChildren(card);
}
export function menuFrameExisting(overlayId, cardSelector, headSelector) {
  const card = document.querySelector('#' + overlayId + ' ' + cardSelector),
    head = card.querySelector(headSelector);
  card.classList.add('menu-dialog');
  head.classList.add('menu-header');
  const body = menuEl('div', 'menu-body');
  for (const child of [...card.children]) if (child !== head) body.append(child);
  card.replaceChildren(head, body);
  return { card, head, body };
}
export function menuBuildMap() {
  const { card, body } = menuFrameExisting('mapOverlay', '.map-card', '.map-head');
  $('mapClose').textContent = '← Back';
  const picker = menuEl(
    'div',
    'menu-map-picker',
    '<label for="menuMapRoom">INSPECT A ROOM</label><select id="menuMapRoom" aria-describedby="menuMapHint"></select><p id="menuMapHint">Inspect a level and its secret requirement. Follow the arrows from 1 to 9.</p>',
  );
  card.insertBefore(picker, body);
  $('menuMapRoom').onchange = (e) => selectMapRoom(e.target.value);
  $('mapDetail').tabIndex = -1;
  $('mapDetail').addEventListener('click', (e) => {
    const button = e.target.closest('[data-map-exit]');
    if (button) {
      selectMapRoom(button.dataset.mapExit);
      $('mapDetail').focus({ preventScroll: true });
    }
  });
}
export function menuMapDetails() {
  const picker = $('menuMapRoom');
  if (!picker) return;
  if (picker.dataset.route !== CIRCUIT_MODE) {
    picker.replaceChildren(
      ...CIRCUIT_ROUTE.map((id, i) => {
        const option = menuEl('option', '', i + 1 + '. ' + escapeHTML(ROOMS[id].name));
        option.value = id;
        return option;
      }),
    );
    picker.dataset.route = CIRCUIT_MODE;
  }
  picker.value = pres.mapSelection;
  const next = circuitNext(pres.mapSelection),
    section = menuEl('section', 'menu-map-exits', '<h3 class="menu-panel-title">NEXT LEVEL · NORTH DOOR</h3>');
  if (next !== 'finish') {
    const button = menuEl(
      'button',
      'secondary',
      '<span>NEXT</span>' + escapeHTML(ROOMS[next].name) + ' <span aria-hidden="true">→</span>',
    );
    button.type = 'button';
    button.dataset.mapExit = next;
    section.append(button);
  } else
    section.append(
      menuEl('p', 'small-print', 'Clear the House, then use the north door to cash out and finish the show.'),
    );
  $('mapDetail').append(section);
}

export function menuBuildRecords() {
  const { card, head, body } = menuFrameExisting('recordsOverlay', '.records-card', '.records-head');
  $('recordsHeading').textContent = 'PLAYER RECORDS';
  $('recordsClose').textContent = '← Back';
  const nav = body.querySelector('.record-nav'),
    account = menuEl(
      'section',
      'record-panel menu-account-panel',
      '<h3 class="menu-panel-title">SAVE ACROSS DEVICES</h3>',
    );
  account.id = 'recordAccount';
  account.setAttribute('aria-label', 'Account and cloud saves');
  account.hidden = true;
  const accountCard = body.querySelector('.record-account'),
    sync = $('recordSync'),
    policies = body.querySelector('.policy-links');
  account.append(accountCard, $('recordProfile'), $('recordFootnote'), policies);
  body.append(account);
  const button = menuButton(
    'recordAccountTab',
    'ACCOUNT',
    () => {
      records.tab = 'account';
      recordCheckpoint();
      recordRender();
    },
    '',
  );
  button.dataset.recordTab = 'account';
  button.setAttribute('aria-pressed', 'false');
  nav.append(button);
  for (const tab of nav.querySelectorAll('button'))
    tab.addEventListener('click', () => {
      body.scrollTop = 0;
    });
  const footer = menuEl('footer', 'menu-footer menu-record-status');
  footer.append(sync);
  card.replaceChildren(head, nav, body, footer);
  $('recordBoardMode').previousSibling.textContent = 'SCOREBOARD';
}
export function menuBuildCoop() {
  const { card, head, body } = menuFrameExisting('coopOverlay', '.coop-card', '.coop-top');
  $('coopHeading').textContent = 'ONLINE CO-OP';
  head.querySelector('.card-eyebrow').textContent = 'PLAY WITH FRIENDS / 2–4 PLAYERS';
  const name = menuEl('div', 'menu-coop-name');
  name.id = 'menuCoopName';
  name.append(
    document.querySelector('label[for="coopName"]'),
    $('coopName'),
    menuEl('p', 'small-print', 'This is the name your teammates will see.'),
  );
  const connect = $('coopConnect'),
    host = menuEl(
      'section',
      'menu-coop-option',
      '<h3>HOST A GAME</h3><p>Create a room and share its code with your friends.</p>',
    ),
    join = menuEl(
      'section',
      'menu-coop-option',
      '<h3>JOIN FRIENDS</h3><p>Enter the room code shared by your host.</p>',
    );
  host.id = 'menuCoopHost';
  const route = $('menuCoopRoute');
  const hostButton = $('coopHost');
  hostButton.textContent = 'CREATE ROOM →';
  host.append(route, hostButton);
  join.append(document.querySelector('label[for="coopCode"]'), document.querySelector('.coop-join'));
  connect.replaceChildren(host, join);
  connect.className = 'menu-coop-options';
  $('coopCode').setAttribute('aria-describedby', 'coopStatus');
  $('coopJoin').textContent = 'JOIN ROOM';
  const room = $('coopRoom'),
    settings = menuEl('div', 'menu-coop-room-settings');
  settings.id = 'menuCoopRoomSettings';
  settings.append(room.querySelector('.coop-perk-choice'));
  room.querySelector('#coopSeats').after(settings);
  const roomActions = menuEl('div', 'menu-coop-room-actions');
  roomActions.append($('coopReady'), $('coopStart'), $('coopLeave'));
  room.append(roomActions);
  const rules = menuEl('details', 'menu-details menu-coop-rules', '<summary>How co-op works</summary>'),
    info = body.querySelector('.coop-info');
  info.querySelector('.coop-live').remove();
  info.querySelector('p').remove();
  rules.append(...info.children);
  const network = $('coopNetwork');
  network.classList.add('menu-details');
  network.querySelector('summary').textContent = 'Advanced connection settings';
  const footer = menuEl('footer', 'menu-footer');
  footer.append($('coopStatus'));
  body.replaceChildren(name, connect, room, rules, network);
  card.append(footer);
  menuLobbySync();
}
export function menuLobbySync() {
  const route = $('menuCoopRoute');
  if (!route) return;
  const connected = coop.players.some((q) => q.connected),
    target = $(connected ? 'menuCoopRoomSettings' : 'menuCoopHost');
  if (route.parentElement !== target) target.prepend(route);
  $('menuCoopName').hidden = connected;
}
export function menuBuildPerks() {
  const perk = $('perkOverlay').querySelector('.perk-card'),
    grid = perk.querySelector('.perk-grid'),
    countdown = $('perkCountdown');
  countdown.setAttribute('aria-live', 'off');
  countdown.setAttribute('role', 'timer');
  countdown.setAttribute('aria-label', 'Time before Wipe Pocket is selected automatically');
  const back = menuButton('menuPerkBack', '← Back', menuHome);
  perk.className = 'perk-card menu-dialog';
  const header = menuHeader('NEW RUN / STARTING PERK', 'CHOOSE A STARTING PERK', 'perkHeading', back);
  header.firstElementChild.querySelector('.card-eyebrow').id = 'menuPerkMode';
  const styles = [
    'CLEAR THREATS',
    'KEEP A RESERVE',
    'GATHER SUPPLIES',
    'KEEP YOUR SPECIAL',
    'FIRE THREE TOGETHER',
    'BUILD YOUR FAVORITE',
    'GROW EVERY BONUS',
    'DODGE THE DANGER',
  ];
  [...grid.children].forEach((button, i) => button.prepend(menuEl('small', 'menu-choice-kicker', styles[i])));
  const body = menuEl('div', 'menu-body');
  body.append(grid);
  const foot = menuEl(
    'footer',
    'menu-footer',
    '<p>Choose with a click, tap, or A–H. Wipe Pocket is the default.<br>Themed rooms disable starting perks; earned sponsor stats stay.</p>',
  );
  foot.append(countdown);
  perk.replaceChildren(header, body, foot);
}
export function menuBuildClasses() {
  const card = document.querySelector('#gClassOverlay .modal-card'),
    grid = card.querySelector('.gclass-grid'),
    timer = $('gClassTimer'),
    status = $('gClassStatus');
  card.classList.add('menu-dialog');
  const head = menuHeader('THE GAUNTLET / CLASS SELECT', 'CHOOSE YOUR CLASS', 'gClassHeading');
  const body = menuEl('div', 'menu-body');
  body.append(grid);
  const foot = menuEl('footer', 'menu-footer');
  foot.append(status, timer);
  card.replaceChildren(head, body, foot);
  timer.setAttribute('aria-label', 'Time before Warrior is selected automatically');
  [...grid.children].forEach((button, i) => button.prepend(menuEl('small', 'menu-choice-kicker', 'PRESS ' + (i + 1))));
}
export function menuBuildResults() {
  const card = document.querySelector('#endOverlay .modal-card'),
    eyebrow = $('endEyebrow'),
    heading = $('endHeading'),
    stats = card.querySelector('.result-stats'),
    rating = card.querySelector('.result-line'),
    note = $('endNote');
  const head = menuEl('header', 'menu-header', '<div></div>');
  head.firstElementChild.append(eyebrow, heading);
  card.classList.add('menu-dialog');
  const score = menuEl('div', 'menu-result-score', '<span>TOTAL WINNINGS</span>');
  score.append($('endScore'));
  const body = menuEl('div', 'menu-body');
  body.append(score, stats, rating, note);
  const actions = menuEl('div', 'menu-result-actions');
  actions.append($('continueBtn'), $('againBtn'));
  const recordBtn = $('endRecords'),
    devBtn = $('devEnd');
  recordBtn.textContent = 'Player records';
  devBtn.textContent = 'Developer tools';
  const links = menuEl('div', 'menu-end-links');
  links.append(recordBtn, menuButton('menuEndHome', 'Main menu', menuHome));
  const more = menuEl('details', 'menu-details menu-result-more', '<summary>Developer tools</summary>');
  more.append(devBtn);
  body.append(more);
  const footer = menuEl('footer', 'menu-footer menu-result-footer');
  footer.append(actions, links);
  card.replaceChildren(head, body, footer);
  $('againBtn').addEventListener(
    'click',
    (e) => {
      if (!menuUI.practice && !dev.active) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      menuRestart();
    },
    true,
  );
}
export function menuBuildDeveloper() {
  const shortcuts = document.querySelector('#dev-panel-quick .dev-shortcuts'),
    buttons = [...shortcuts.children];
  shortcuts.className = 'menu-dev-presets';
  const groups = [
    [
      'ROOMS',
      (button) =>
        button.matches(
          '[data-h-stage="relays"],[data-rob-wave="1"],[data-tilt-start="banks"],[data-gnt-start="dungeon"],[data-start="geometry"]',
        ),
    ],
    ['BOSSES + LATE WAVES', (button) => !button.matches('[data-start="vault"]')],
    ['BONUS ROOM', () => true],
  ];
  for (const [name, matches] of groups) {
    const section = menuEl('section', '', '<h3 class="menu-panel-title">' + name + '</h3>'),
      grid = menuEl('div', 'menu-dev-preset-grid');
    for (const button of buttons.filter((button) => button.parentElement === shortcuts && matches(button)))
      grid.append(button);
    section.append(grid);
    shortcuts.append(section);
  }
  const picker = menuEl(
    'div',
    'menu-dev-section',
    '<label for="menuDevSection">TOOL SECTION</label><select id="menuDevSection"></select>',
  );
  for (const [id, label] of Object.entries(DEV_TABS)) {
    const option = menuEl('option', '', escapeHTML(label));
    option.value = id;
    $('dev-tab-' + id).setAttribute('aria-label', label);
    picker.querySelector('select').append(option);
  }
  picker.querySelector('select').onchange = (e) => {
    dev.query = '';
    $('devSearch').value = '';
    devSelectTab(e.target.value);
  };
  document.querySelector('.dev-main').prepend(picker);
  menuDevSync();
}
export function menuDevSync() {
  if (!$('menuDevSection')) return;
  $('menuDevSection').value = dev.tab;
  $('devEnable').hidden = dev.active || ['title', 'end'].includes(dev.returnMode);
  for (const id of ['devResume', 'devInspect']) $(id).hidden = !dev.active || dev.returnMode === 'end';
  $('devExit').hidden = !dev.active;
}
export function menuBuildOtherScreens() {
  menuBuildMap();
  menuBuildRecords();
  menuBuildCoop();
  menuBuildPerks();
  menuBuildClasses();
  menuBuildResults();
  menuBuildDeveloper();
  const confirm = menuNewOverlay('menuConfirmOverlay', 'menuConfirmHeading'),
    confirmCard = menuEl('div', 'modal-card menu-dialog');
  confirmCard.append(menuHeader('CURRENT RUN', 'LEAVE THIS RUN?', 'menuConfirmHeading'));
  confirmCard.append(menuEl('div', 'menu-body', '<p id="menuConfirmCopy"></p>'));
  const confirmFoot = menuEl('footer', 'menu-footer');
  confirmFoot.append(
    menuButton('menuConfirmCancel', 'Cancel', menuCancelConfirm),
    menuButton('menuConfirmAccept', 'Leave run', menuAcceptConfirm, 'primary'),
  );
  confirmCard.append(confirmFoot);
  confirm.append(confirmCard);
}
