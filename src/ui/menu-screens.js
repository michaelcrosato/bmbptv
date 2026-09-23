import { $ } from '../core/dom.js';
import { escapeHTML, money } from '../core/math.js';
import { H_GUNS } from '../rooms/halo/data.js';
import { devSelectTab } from '../dev/panel.js';
import { DEV_TABS, dev } from '../dev/state.js';
import { clearInputs } from '../input/keys.js';
import { coop } from '../net/state.js';
import { recordAwards, recordDuration, recordLogin, recordRead, recordTotals, records } from '../records/records.js';
import { showLogoArt, showStageArt } from '../render/title-art.js';
import { CIRCUIT_MODE, CIRCUIT_ROUTE, circuitNext } from '../sim/circuit.js';
import { PRIZES } from '../sim/pickups.js';
import { ROOMS } from '../sim/rooms.js';
import { setMode, world } from '../sim/state.js';
import { selectMapRoom } from './map.js';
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
  menuTabsWire,
  menuTemplate,
  menuThemeGuide,
  menuUI,
} from './menu.js';
import { setOverlay } from './overlays.js';
import { pres } from './state.js';
import { fullscreen } from './viewport.js';
/** @typedef {import('../records/records.js').RecordAward} RecordAward */
// CONTESTANT PASS. The main menu carries the live record and one spotlight line, so
// sign-in has an obvious home and a contestant sees their progress before a show starts.
// One line of host patter per achievement, used when that award is the closest one left.
/** @type {Record<string, string>} */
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
/**
 * @param {RecordAward} award
 * @param {number} value
 */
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
    secrets: CIRCUIT_ROUTE.filter((id) => data.secrets[/** @type {string} */ (ROOMS[id].secret)]).length,
    prizeTypes: Object.values(data.prizes).filter((n) => n > 0).length,
    missing: Object.entries(PRIZES)
      .filter(([key]) => !data.prizes[key])
      .map(([, prize]) => prize.name),
    awards: scored.filter((a) => data.achievements[a.award.id] || a.value >= a.award.goal).length,
    next: open[0] || null,
  };
}
/** The contestant pass's facts (passFacts). @typedef {ReturnType<typeof passFacts>} PassFacts */
/** A progress meter under a spotlight line: now out of goal, or neither. @typedef {{ now: number, goal: number } | { now?: undefined, goal?: undefined }} PassMeter */
/** One spotlight line on the title screen. @typedef {{ weight: number, kicker: string, line: string } & PassMeter} PassSpotlight */
// Every line that currently applies, heaviest first. The title screen rotates the top few.
/** @param {PassFacts} f */
export function passSpotlights(f) {
  const n = (/** @type {number | undefined} */ v) => Math.floor(v || 0).toLocaleString('en-US'),
    s = f.s,
    list = /** @type {PassSpotlight[]} */ ([]);
  /** @type {(weight: number, kicker: string, line: string, now?: number, goal?: number) => number} */
  const add = (weight, kicker, line, now, goal) =>
    list.push(/** @type {PassSpotlight} */ ({ weight, kicker, line, now, goal }));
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
export function menuPassSync() {
  const card = $('showPass');
  if (!card) return;
  const choice = menuPassChoice(),
    facts = choice.facts,
    spot = choice.spot,
    n = (/** @type {number | undefined} */ v) => Math.floor(v || 0).toLocaleString('en-US');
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
// The title screen is written in index.html: this draws its art and wires its buttons. The featured maps grid
// (cloned by menuTemplatesSetup) gets one button per MENU_THEMES entry: the room modules made theirs, the rest are
// made here.
export function menuBuildTitle() {
  const card = /** @type {HTMLElement} */ (document.querySelector('#titleOverlay .title-card'));
  showStageArt(/** @type {HTMLCanvasElement} */ (card.querySelector('.show-stage')));
  showLogoArt(true, /** @type {HTMLCanvasElement} */ (card.querySelector('.show-splash-logo')));
  showLogoArt(false, /** @type {HTMLCanvasElement} */ (card.querySelector('.show-logo')));
  $('showEnter').addEventListener('click', menuEnterShow);
  $('showSignIn').addEventListener('click', () => {
    void recordLogin();
  });
  $('menuSettingsTitle').addEventListener('click', menuShowSettings);
  $('menuFeaturedTitle').addEventListener('click', menuOpenFeatured);
  const featured = $('menuFeaturedOverlay');
  // WHY: moved behind the room and dev overlays added since boot began: equal z-index, so later siblings paint on top.
  $('screenWrap').append(featured);
  $('menuFeaturedBack').addEventListener('click', menuCloseFeatured);
  const grid = featured.querySelector('.menu-theme-grid');
  MENU_THEMES.forEach((t, i) => {
    const b = $(t.button) || menuButton(t.button, '', null);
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
    b.onclick = () => menuThemeGuide(t.id);
    grid.append(b);
  });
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
    // index.html #themeGuideTemplate, filled from MENU_THEMES.
    const card = menuTemplate('themeGuideTemplate');
    card.style.setProperty('--theme', t.color);
    const [eyebrow, heading] = card.querySelector('.menu-header > div').children;
    eyebrow.textContent = 'FEATURED THEME MAP / ' + t.name.toUpperCase();
    heading.id = t.heading;
    heading.textContent = t.title;
    const back = card.querySelector('.menu-header > button');
    back.id = t.close;
    back.addEventListener('click', () => menuThemeGuide(t.id, false));
    const intro = card.querySelector('.theme-intro');
    intro.insertAdjacentHTML('afterbegin', menuIcon(t.icon));
    intro.lastElementChild.textContent = t.intro;
    const rules = card.querySelector('.theme-rule-grid');
    t.rules.forEach(([title, text], i) =>
      rules.append(
        menuEl(
          'section',
          'theme-rule',
          '<span class="theme-rule-number">0' + (i + 1) + '</span><h3>' + title + '</h3><p>' + text + '</p>',
        ),
      ),
    );
    card.querySelector('.menu-details p').textContent = t.controls;
    if (t.id === 'halo') {
      const loadout = menuTemplate('haloLoadoutTemplate');
      const options = Object.entries(H_GUNS)
        .map(([key, v]) => '<option value="' + key + '">' + escapeHTML(v.name) + '</option>')
        .join('');
      for (const select of loadout.querySelectorAll('select')) select.innerHTML = options;
      card.querySelector('.menu-body').append(loadout);
    }
    const start = card.querySelector('.menu-footer > button');
    start.id = t.start;
    start.addEventListener('click', () => menuStartPractice(t.id));
    overlay.replaceChildren(card);
  }
  $('haloPrimary').value = 'assault';
  $('haloSecondary').value = 'plasmaPistol';
  // Existing pause-guide callbacks now use the same navigation and focus return.
}
// The settings screen is index.html's #menuSettingsTemplate, already in the page (menuTemplatesSetup).
export function menuBuildSettings() {
  const overlay = $('menuSettingsOverlay');
  // WHY: moved behind the room and dev overlays added since boot began: equal z-index, so later siblings paint on top.
  $('screenWrap').append(overlay);
  $('menuSettingsBack').addEventListener('click', menuCloseSettings);
  for (const output of overlay.querySelectorAll('output')) {
    const input = output.previousElementSibling;
    output.textContent = input.value + '%';
    input.addEventListener('input', () => {
      output.textContent = input.value + '%';
      input.setAttribute('aria-valuetext', input.value + ' percent');
    });
  }
  $('menuFullscreen').addEventListener('click', fullscreen);
  $('menuSettingsDone').addEventListener('click', menuCloseSettings);
  menuTabsWire(overlay.firstElementChild);
}
// The pause and help screens are written in their final form in index.html; this wires their buttons.
export function menuBuildPause() {
  $('menuPauseRoomGuide').addEventListener('click', () => {
    const t = MENU_THEMES.find((x) => x.id === world.circuit.current);
    if (t) menuThemeGuide(t.id);
  });
  $('menuPauseSettings').addEventListener('click', menuShowSettings);
  $('menuPauseHome').addEventListener('click', menuAskHome);
  $('restartBtn').addEventListener(
    'click',
    (/** @type {MouseEvent} */ e) => {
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
  menuTabsWire($('howOverlay').firstElementChild);
  const roomLinks = $('menuHowRooms').querySelector('.menu-action-list');
  MENU_THEMES.forEach((t) => roomLinks.append(menuButton('menuHelp-' + t.id, t.name, () => menuThemeGuide(t.id))));
}
// The map, records and co-op screens are written in index.html; these wire the parts the menu module owns.
export function menuBuildMap() {
  $('menuMapRoom').onchange = (/** @type {Event & { target: HTMLSelectElement }} */ e) => selectMapRoom(e.target.value);
  $('mapDetail').addEventListener('click', (/** @type {MouseEvent & { target: Element }} */ e) => {
    const button = /** @type {HTMLElement | null} */ (e.target.closest('[data-map-exit]'));
    if (button) {
      selectMapRoom(/** @type {string} */ (button.dataset.mapExit));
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
  const next = /** @type {string} */ (circuitNext(pres.mapSelection)),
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
  const body = $('recordsOverlay').querySelector('.menu-body');
  for (const tab of $('recordsOverlay').querySelectorAll('.record-nav button'))
    tab.addEventListener('click', () => {
      body.scrollTop = 0;
    });
}
export function menuBuildCoop() {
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
  $('menuPerkBack').addEventListener('click', menuHome);
}
export function menuBuildClasses() {
  const card = /** @type {HTMLElement} */ (document.querySelector('#gClassOverlay .modal-card')),
    grid = /** @type {HTMLElement} */ (card.querySelector('.gclass-grid')),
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
  $('menuEndHome').addEventListener('click', menuHome);
  $('againBtn').addEventListener(
    'click',
    (/** @type {MouseEvent} */ e) => {
      if (!menuUI.practice && !dev.active) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      menuRestart();
    },
    true,
  );
}
export function menuBuildDeveloper() {
  const shortcuts = /** @type {HTMLElement} */ (document.querySelector('#dev-panel-quick .dev-shortcuts')),
    buttons = [...shortcuts.children];
  shortcuts.className = 'menu-dev-presets';
  /** @type {[string, (button: Element) => boolean][]} */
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
    /** @type {HTMLSelectElement} */ (picker.querySelector('select')).append(option);
  }
  /** @type {HTMLSelectElement} */ (picker.querySelector('select')).onchange = (e) => {
    dev.query = '';
    $('devSearch').value = '';
    devSelectTab(/** @type {HTMLSelectElement} */ (e.target).value);
  };
  /** @type {HTMLElement} */ (document.querySelector('.dev-main')).prepend(picker);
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
  $('screenWrap').append(menuTemplate('menuConfirmTemplate'));
  $('menuConfirmCancel').addEventListener('click', menuCancelConfirm);
  $('menuConfirmAccept').addEventListener('click', menuAcceptConfirm);
}
