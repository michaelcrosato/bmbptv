import { $, canvas } from '../core/dom.js';
import { escapeHTML, money } from '../core/math.js';
import { STORAGE, settings } from '../core/storage.js';
import { audio } from '../audio/audio.js';
import { clearInputs, keyRoute } from '../input/keys.js';
import { coop } from '../net/state.js';
import {
  recordAwards,
  recordBoard,
  recordCheckpoint,
  recordDuration,
  recordInit,
  recordJoinBoard,
  recordLogin,
  recordLogout,
  recordPersist,
  recordRead,
  recordSaveProfile,
  recordStream,
  recordSync,
  recordTotals,
  records,
} from './records.js';
import { updateHUD } from '../render/hud.js';
import { ICONS } from '../render/sprites.js';
import { CIRCUIT_ROUTE } from '../sim/circuit.js';
import { PRIZES } from '../sim/pickups.js';
import { ROOMS } from '../sim/rooms.js';
import { setMode, world } from '../sim/state.js';
import { menuPassSync } from '../ui/menu-screens.js';
import { menuTemplate } from '../ui/menu.js';
import { setOverlay } from '../ui/overlays.js';
/**
 * @param {string} text
 * @param {boolean} [error]
 */
export function recordStatus(text, error = false) {
  records.status = text;
  records.error = error;
  recordRenderAccount();
}
export function recordRenderAccount() {
  $('recordIdentity').textContent = records.user
    ? records.profile?.arcade_name || 'SIGNED-IN CONTESTANT'
    : 'LOCAL CONTESTANT';
  $('recordSync').textContent = records.storageOK
    ? records.status
    : 'Browser storage is unavailable. Progress lasts only for this open page.';
  $('googleLogin').hidden = !!records.user;
  $('googleLogin').disabled = !records.client || records.busy;
  $('googleLogout').hidden = !records.user;
  $('googleLogout').disabled = records.busy;
  $('recordRetry').hidden = !records.error;
  $('recordProfile').hidden = !records.user;
  menuPassSync();
  $('recordPrivacy').textContent = records.user
    ? 'Only your chosen arcade name and best scores are public when you join the leaderboard. Google details stay private.'
    : records.returnMode === 'pause'
      ? 'Sign-in returns to the title screen. This run’s stats are saved before you leave.'
      : 'Sign in to carry your stats, collection, and achievements between devices.';
}
export function recordRender() {
  recordRead();
  recordRenderAccount();
  const data = recordTotals(),
    s = data.stats,
    n = /** @param {number} v */ (v) => Math.floor(v || 0).toLocaleString('en-US');
  /** @type {[title: string, stats: [label: string, value: string][]][]} */
  const groups = [
    [
      'SHOW HISTORY',
      [
        ['Shows started', n(s.runs)],
        ['House victories', n(s.wins)],
        ['Longest life', recordDuration(s.longestLifeMs)],
        ['Continues used', n(s.continues)],
      ],
    ],
    [
      'COMBAT',
      [
        ['Shots fired', n(s.shots)],
        ['Best kill chain', n(s.bestChain)],
        ['Screen wipes used', n(s.wipes)],
        ['Vehicles boarded', n(s.vehicles)],
        ['Distance travelled', n(s.distance) + ' px'],
      ],
    ],
    [
      'WINNINGS + PRIZES',
      [
        ['Best solo show', money(s.bestSolo)],
        ['Best co-op team show', money(s.bestCoop)],
        ['Lifetime winnings', money(s.winnings)],
        ['Prize shelf value', money(s.prizeValue)],
        ['Toasters taken home', n(data.prizes.toaster)],
      ],
    ],
    [
      'CIRCUIT PROGRESS',
      [
        ['Levels cleared', CIRCUIT_ROUTE.filter((id) => data.rooms[id]).length + ' / ' + CIRCUIT_ROUTE.length],
        [
          'Secrets discovered',
          CIRCUIT_ROUTE.filter((id) => data.secrets[/** @type {string} */ (ROOMS[id].secret)]).length +
            ' / ' +
            CIRCUIT_ROUTE.length,
        ],
        ['Pickups grabbed', n(s.pickups)],
        ['Sponsor gifts chosen', n(s.gifts)],
      ],
    ],
  ];
  const signature = JSON.stringify(data);
  if (records.renderSignature !== signature) {
    records.renderSignature = signature;
    $('recordStats').innerHTML =
      '<div class="record-hero">' +
      [
        ['TIME ALIVE', recordDuration(s.aliveMs)],
        ['TIMES KILLED', n(s.deaths)],
        ['ENEMIES KILLED', n(s.kills)],
        ['PRIZE TYPES', Object.values(data.prizes).filter((v) => v > 0).length + ' / 12'],
      ]
        .map(([label, value]) => '<div><b>' + value + '</b><span>' + label + '</span></div>')
        .join('') +
      '</div><div class="menu-record-groups">' +
      groups
        .map(
          ([title, stats]) =>
            '<section><h3 class="menu-panel-title">' +
            title +
            '</h3><dl class="record-stat-list">' +
            stats.map(([label, value]) => '<div><dt>' + label + '</dt><dd>' + value + '</dd></div>').join('') +
            '</dl></section>',
        )
        .join('') +
      '</div><details class="menu-details"><summary>How stats are counted</summary><p>Stats count active play, including co-op. Kills, lives, shots and pickups are yours; winnings, room discoveries and kill chains are shared in co-op. Menus, time waiting to respawn and the title demo do not add time alive. Boarding a vehicle counts separately from killing it.</p></details>';
    $('recordPrizes').innerHTML = Object.entries(PRIZES)
      .map(
        ([key, prize]) =>
          '<article class="record-prize ' +
          (prize.rare ? 'rare ' : '') +
          (data.prizes[key] ? '' : 'uncollected') +
          '"><img alt="" src="' +
          ICONS[key].toDataURL() +
          '"><h3>' +
          escapeHTML(prize.name) +
          '</h3><p>' +
          money(prize.value) +
          ' each</p>' +
          (prize.rare ? '<span class="prize-tag">RARE · 1% OF PRIZE DROPS</span>' : '') +
          '<strong>' +
          (data.prizes[key] ? n(data.prizes[key]) + ' COLLECTED' : 'NOT FOUND YET') +
          '</strong></article>',
      )
      .join('');
    $('recordAchievements').innerHTML = recordAwards
      .map((award) => {
        const value = award.value(data) || 0,
          done = !!data.achievements[award.id] || value >= award.goal;
        return (
          '<article class="record-achievement ' +
          (done ? 'unlocked' : '') +
          '"><h3>' +
          escapeHTML(award.name) +
          '</h3><p>' +
          award.detail +
          '</p><progress aria-label="' +
          escapeHTML(award.name) +
          '" max="' +
          award.goal +
          '" value="' +
          Math.min(award.goal, value) +
          '"></progress><p><strong>' +
          (done ? 'UNLOCKED' : Math.min(100, Math.floor((value / award.goal) * 100)) + '% COMPLETE') +
          '</strong></p></article>'
        );
      })
      .join('');
  }
  for (const [tab, id] of Object.entries({
    stats: 'recordStats',
    prizes: 'recordPrizes',
    achievements: 'recordAchievements',
    leaderboard: 'recordLeaderboard',
    account: 'recordAccount',
  }))
    if ($(id)) $(id).hidden = records.tab !== tab;
  for (const button of /** @type {NodeListOf<HTMLButtonElement>} */ (document.querySelectorAll('[data-record-tab]')))
    button.setAttribute('aria-pressed', String(button.dataset.recordTab === records.tab));
  const accountTab = $('recordAccountTab');
  if (accountTab) {
    accountTab.classList.toggle('menu-needs-attention', !!records.error);
    accountTab.title = records.error ? 'Account: cloud sync needs attention' : 'Account and cloud saves';
  }
  $('recordFootnote').textContent =
    coop.running && coop.role === 'client'
      ? 'Your team is still playing while this record is open.'
      : 'Lifetime stats, discoveries, and achievements survive new runs. Sponsor boosts last for their current run.';
}
export function openRecords() {
  if (!['title', 'pause', 'end', 'play'].includes(world.state.mode)) return;
  recordCheckpoint();
  records.returnMode = world.state.mode;
  records.focus = document.activeElement;
  if (coop.running && coop.role === 'client') coop.localMenu = 'records';
  setMode('records');
  clearInputs();
  audio.stopVoice();
  setOverlay('recordsOverlay');
  recordRender();
  $('recordsClose').focus({ preventScroll: true });
  void recordSync();
  if (records.tab === 'leaderboard') void recordBoard();
}
export function closeRecords() {
  if (world.state.mode !== 'records') return;
  const mode = records.returnMode;
  let next = mode;
  if (coop.running && coop.role === 'client') {
    coop.localMenu = mode === 'pause' ? 'pause' : null;
    if (coop.remoteMode === 'end') next = 'end';
  }
  setMode(next);
  clearInputs();
  setOverlay(
    next === 'title' ? 'titleOverlay' : next === 'pause' ? 'pauseOverlay' : next === 'end' ? 'endOverlay' : null,
  );
  (records.focus?.isConnected ? records.focus : canvas).focus({ preventScroll: true });
  updateHUD(true);
}
export function recordSetup() {
  recordRead();
  if (!Object.keys(records.rows).length && settings.best > 0) {
    const id = recordStream();
    records.rows[id].progress.stats.bestSolo = settings.best;
    recordPersist();
  }
  for (const id of ['titleRecords', 'pauseRecords', 'endRecords']) $(id).addEventListener('click', openRecords);
  $('screenWrap').append(menuTemplate('recordToastTemplate'));
  $('recordsClose').onclick = closeRecords;
  $('googleLogin').onclick = () => {
    void recordLogin();
  };
  $('googleLogout').onclick = () => {
    void recordLogout().catch(() => recordStatus('Could not sign out. Try again.', true));
  };
  $('recordProfile').onsubmit = /** @param {SubmitEvent} event */ (event) => {
    void recordSaveProfile(event).catch(() => recordStatus('Profile could not be saved. Try again.', true));
  };
  $('recordRetry').onclick = () => {
    if (records.client) void recordSync();
    else void recordInit();
  };
  for (const button of /** @type {NodeListOf<HTMLButtonElement>} */ (document.querySelectorAll('[data-record-tab]')))
    button.onclick = () => {
      recordCheckpoint();
      records.tab = /** @type {string} */ (button.dataset.recordTab);
      recordRender();
      if (records.tab === 'leaderboard') void recordBoard();
    };
  $('recordBoardRefresh').onclick = () => {
    void recordBoard();
  };
  $('recordBoardMode').onchange = () => {
    void recordBoard();
  };
  $('recordBoardJoin').onclick = () => {
    void recordJoinBoard().catch(() => recordStatus('Your name could not be added. Try again.', true));
  };
  keyRoute((event) => {
    if (world.state.mode !== 'records' || event.code === 'Tab') return;
    if (event.code === 'Escape') {
      event.preventDefault();
      closeRecords();
    }
    event.stopImmediatePropagation();
  });
  setInterval(() => {
    recordCheckpoint();
    if (world.state.mode === 'records') recordRender();
  }, 5000);
  setInterval(() => {
    void recordSync();
  }, 30000);
  window.addEventListener('pagehide', () => {
    recordCheckpoint();
    recordPersist();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      recordCheckpoint();
      void recordSync();
    }
  });
  window.addEventListener('online', () => {
    if (records.client) void recordSync();
    else void recordInit();
  });
  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE.records) {
      recordRead();
      if (world.state.mode === 'records') recordRender();
    }
  });
  void recordInit();
}
