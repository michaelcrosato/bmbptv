import { $, canvas } from '../core/dom.js';
import { clamp, escapeHTML, money } from '../core/math.js';
import { STORAGE, settings } from '../core/storage.js';
import { audio } from '../audio/audio.js';
import { roomEditor } from '../editor/blueprints.js';
import { dev } from './415-dev-tools-b.js';
import { CIRCUIT_ROUTE } from './480-view-route.js';
import { menuPassSync } from './530-contestant-pass-1.js';
import { keyRoute } from './550-menu-input.js';
import { clearInputs } from '../input/keys.js';
import { coop } from '../net/state.js';
import { updateHUD } from '../render/hud.js';
import { ICONS } from '../render/sprites.js';
import { PRIZES } from '../sim/pickups.js';
import { ROOMS } from '../sim/rooms.js';
import { SECRETS } from '../sim/secrets.js';
import { setMode, world } from '../sim/state.js';
import { coopLocal } from '../sim/team.js';
import { setOverlay } from '../ui/overlays.js';
// PLAYER RECORDS. Per-browser counters only increase. Cloud retries merge by maximum
// per stream, then sum distinct streams: no double counting or last-writer data loss.
// Only loaded when cloud records are enabled (cloud-config.json); not part of this copy. A variable keeps bundlers
// from trying to resolve it.
export const CLOUD_CLIENT_URL = '/cloud-client.js';
export const RECORD_SUM = [
  'runs',
  'wins',
  'aliveMs',
  'deaths',
  'kills',
  'shots',
  'pickups',
  'wipes',
  'vehicles',
  'gifts',
  'continues',
  'prizeValue',
  'winnings',
  'distance',
];
export const RECORD_MAX = ['bestSolo', 'bestCoop', 'longestLifeMs', 'bestChain'];
export const recordUUID = () =>
  typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) =>
        (Number(c) ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (Number(c) / 4)))).toString(16),
      );
export const recordIdOK = (id) =>
  typeof id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
export const recordNumber = (n) => (Number.isFinite(n) ? Math.floor(clamp(n, 0, 9e12)) : 0);
export const recordAwards = [
  {
    id: 'firstPrize',
    name: 'A fabulous prize!',
    detail: 'Pick up your first merchandise prize.',
    goal: 1,
    value: (r) => Object.values(r.prizes).reduce((a, b) => a + b, 0),
  },
  { id: 'toast', name: 'Breakfast club', detail: 'Take home 10 toasters.', goal: 10, value: (r) => r.prizes.toaster },
  { id: 'car', name: 'A brand new car!', detail: 'Find the rare car prize.', goal: 1, value: (r) => r.prizes.car },
  {
    id: 'home',
    name: 'House furnished',
    detail: 'Collect a dishwasher, fridge, and couch.',
    goal: 3,
    value: (r) => ['dishwasher', 'fridge', 'couch'].filter((k) => r.prizes[k] > 0).length,
  },
  {
    id: 'collector',
    name: 'Everything must go',
    detail: 'Find all 12 merchandise prizes.',
    goal: 12,
    value: (r) => Object.values(r.prizes).filter((n) => n > 0).length,
  },
  {
    id: 'kills',
    name: 'Ratings through the roof',
    detail: 'Kill 1,000 enemies.',
    goal: 1000,
    value: (r) => r.stats.kills,
  },
  {
    id: 'deaths',
    name: 'Still under warranty',
    detail: 'Lose 25 lives. Keep coming back.',
    goal: 25,
    value: (r) => r.stats.deaths,
  },
  {
    id: 'airtime',
    name: 'Regular programming',
    detail: 'Spend 30 minutes alive on air.',
    goal: 1800000,
    value: (r) => r.stats.aliveMs,
  },
  {
    id: 'survivor',
    name: 'Uninterrupted broadcast',
    detail: 'Stay alive for 3 minutes in one life.',
    goal: 180000,
    value: (r) => r.stats.longestLifeMs,
  },
  {
    id: 'secret',
    name: 'Backstage pass',
    detail: 'Discover 3 different secret rooms.',
    goal: 3,
    value: (r) => Object.values(r.secrets).filter(Boolean).length,
  },
  { id: 'driver', name: 'Company car', detail: 'Board 10 enemy vehicles.', goal: 10, value: (r) => r.stats.vehicles },
  {
    id: 'winner',
    name: 'You broke the bank',
    detail: 'Cash out after beating the House.',
    goal: 1,
    value: (r) => r.stats.wins,
  },
];
export function recordEmpty() {
  return {
    stats: Object.fromEntries([...RECORD_SUM, ...RECORD_MAX].map((k) => [k, 0])),
    prizes: {},
    rooms: {},
    secrets: {},
    achievements: {},
  };
}
export function recordClean(value) {
  const result = recordEmpty();
  if (!value || typeof value !== 'object') return result;
  const allowed = {
    stats: [...RECORD_SUM, ...RECORD_MAX],
    prizes: Object.keys(PRIZES),
    rooms: [...Object.keys(ROOMS), ...Object.keys(SECRETS)],
    secrets: Object.keys(SECRETS),
    achievements: recordAwards.map((a) => a.id),
  };
  for (const [section, keys] of Object.entries(allowed))
    for (const key of keys)
      result[section][key] = Math.min(
        ['rooms', 'secrets', 'achievements'].includes(section) ? 1 : 9e12,
        recordNumber(value[section]?.[key]),
      );
  return result;
}
export function recordMerge(a, b) {
  const merged = recordClean(a),
    next = recordClean(b);
  for (const section of Object.keys(merged))
    for (const key of Object.keys(next[section]))
      merged[section][key] = Math.max(merged[section][key] || 0, next[section][key]);
  return merged;
}
export const records = {
  rows: {},
  streams: {},
  acks: {},
  teams: {},
  teamAcks: {},
  user: null,
  profile: null,
  client: null,
  initPromise: null,
  busy: false,
  epoch: 0,
  run: null,
  tab: 'stats',
  returnMode: /** @type {Mode} */ ('title'),
  focus: null,
  storageOK: true,
  renderSignature: '',
  observedEnd: '',
  status: 'Progress saves on this device.',
  error: false,
  boardRequest: 0,
};
// A team show is one shared result. Every contestant who played it sends their own
// membership, so a board row can never name somebody who was not there.
export const RECORD_TEAM_LIMIT = 40;
export function recordTeamClean(value) {
  const result = {};
  if (!value || typeof value !== 'object') return result;
  for (const [id, entry] of Object.entries(value)) {
    if (Object.keys(result).length >= RECORD_TEAM_LIMIT) break;
    if (!recordIdOK(id) || !entry || typeof entry !== 'object') continue;
    const score = recordNumber(entry.score),
      seats = Math.floor(clamp(recordNumber(entry.seats), 2, 4));
    if (score > 0) result[id] = { score, seats, won: !!entry.won };
  }
  return result;
}
export function recordTeamMerge(a, b) {
  const merged = recordTeamClean(a);
  for (const [id, entry] of Object.entries(recordTeamClean(b))) {
    const old = merged[id];
    merged[id] = old
      ? { score: Math.max(old.score, entry.score), seats: Math.max(old.seats, entry.seats), won: old.won || entry.won }
      : entry;
  }
  const ids = Object.keys(merged);
  for (const id of ids.slice(0, Math.max(0, ids.length - RECORD_TEAM_LIMIT))) delete merged[id];
  return merged;
}
export function recordTeamRun() {
  if (world.state.recordMode !== 'coop' || !(world.state.teamSeats >= 2)) return;
  const id = world.state.recordId,
    score = recordNumber(world.state.score);
  if (!recordIdOK(id) || score <= 0) return;
  records.teams = recordTeamMerge(records.teams, {
    [id]: { score, seats: world.state.teamSeats, won: !!world.state.win },
  });
}
export function recordRead() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE.records) || '{}');
    if (!saved || saved.version !== 1 || !saved.rows || typeof saved.rows !== 'object') return;
    records.teams = recordTeamMerge(records.teams, saved.teams);
    for (const [id, row] of Object.entries(saved.rows)) {
      if (!recordIdOK(id) || !row || !(row.owner === 'guest' || recordIdOK(row.owner))) continue;
      const old = records.rows[id];
      records.rows[id] = {
        owner: old?.owner && old.owner !== 'guest' ? old.owner : row.owner,
        progress: recordMerge(old?.progress, row.progress),
      };
    }
  } catch {
    records.storageOK = false;
  }
}
export function recordPersist() {
  recordRead();
  try {
    localStorage.setItem(STORAGE.records, JSON.stringify({ version: 1, rows: records.rows, teams: records.teams }));
    records.storageOK = true;
  } catch {
    records.storageOK = false;
  }
}
export function recordOwner() {
  return records.user?.id || 'guest';
}
export function recordStream() {
  const owner = recordOwner();
  let id = records.streams[owner];
  if (!id || records.rows[id]?.owner !== owner) {
    id = recordUUID();
    records.streams[owner] = id;
    records.rows[id] = { owner, progress: recordEmpty() };
  }
  return id;
}
export function recordTotals(owner = recordOwner()) {
  const total = recordEmpty();
  for (const row of Object.values(records.rows))
    if (row.owner === owner) {
      const data = recordClean(row.progress);
      for (const key of RECORD_SUM) total.stats[key] += data.stats[key];
      for (const key of RECORD_MAX) total.stats[key] = Math.max(total.stats[key], data.stats[key]);
      for (const [key, n] of Object.entries(data.prizes)) total.prizes[key] = (total.prizes[key] || 0) + n;
      for (const section of ['rooms', 'secrets', 'achievements'])
        for (const [key, n] of Object.entries(data[section]))
          total[section][key] = Math.max(total[section][key] || 0, n);
    }
  return recordClean(total);
}
export function recordRunProgress() {
  const data = recordEmpty();
  data.stats.runs = 1;
  return data;
}
export function recordBegin() {
  if (world.geoPractice || dev.active || roomEditor.test) {
    records.run = null;
    world.p.record = null;
    return;
  }
  world.p.record = recordRunProgress();
  world.p.lifeMs = 0;
  world.state.recordId = recordUUID();
  world.state.recordMode = coop.starting || coop.role === 'host' ? 'coop' : 'solo';
  world.state.teamSeats = 0;
  records.run =
    coop.role === 'client' ? null : { id: world.state.recordId, device: recordStream(), last: recordEmpty() };
  if (records.run) recordCheckpoint();
}
export function recordPlayer(pid, pl = world.p) {
  return coop.running ? coop.players.find((q) => q.pid === pid) || pl : pl;
}
export function recordBump(key, n = 1, q = world.p) {
  if (world.state.mode === 'play' && q?.record) q.record.stats[key] = (q.record.stats[key] || 0) + n;
}
export function recordTeamSet(section, key, pl = world.p) {
  if (world.state.mode !== 'play') return;
  for (const q of coop.running ? coop.players.filter((q) => q.connected) : [pl])
    if (q.record) q.record[section][key] = 1;
}
export function recordAlive(dt, pl = world.p) {
  if (world.state.mode !== 'play' || !pl.record || pl.deadT > 0 || pl.lives <= 0) return;
  const ms = dt * 1000;
  pl.lifeMs = (pl.lifeMs || 0) + ms;
  recordBump('aliveMs', ms, pl);
  pl.record.stats.longestLifeMs = Math.max(pl.record.stats.longestLifeMs, pl.lifeMs);
}
export function recordCheckpoint() {
  if (dev.active || world.state?.devTest) return;
  if (!records.run || !world.state?.recordId || world.state.recordId !== records.run.id) return;
  const q = coop.running ? coopLocal() : world.p;
  if (!q?.record) return;
  recordRead();
  const row = records.rows[records.run.device];
  if (!row) return;
  const now = recordClean(q.record),
    before = records.run.last;
  now.stats.winnings = recordNumber(world.state.score);
  now.stats[world.state.recordMode === 'coop' ? 'bestCoop' : 'bestSolo'] = recordNumber(world.state.score);
  now.stats.continues = recordNumber(world.state.usedContinues);
  now.stats.wins = world.state.win ? 1 : 0;
  // Counters use a per-run baseline, so continues, repeated endings and saves are idempotent.
  for (const key of RECORD_SUM)
    row.progress.stats[key] = (row.progress.stats[key] || 0) + Math.max(0, now.stats[key] - before.stats[key]);
  for (const key of RECORD_MAX) row.progress.stats[key] = Math.max(row.progress.stats[key] || 0, now.stats[key]);
  for (const [key, n] of Object.entries(now.prizes))
    row.progress.prizes[key] = (row.progress.prizes[key] || 0) + Math.max(0, n - (before.prizes[key] || 0));
  for (const section of ['rooms', 'secrets'])
    for (const [key, n] of Object.entries(now[section]))
      row.progress[section][key] = Math.max(row.progress[section][key] || 0, n);
  records.run.last = recordMerge(before, now);
  if (world.state.mode === 'end') recordTeamRun();
  const total = recordTotals(row.owner),
    unlocked = [];
  for (const award of recordAwards)
    if (!total.achievements[award.id] && (award.value(total) || 0) >= award.goal) {
      row.progress.achievements[award.id] = 1;
      unlocked.push(award.name);
    }
  recordPersist();
  if (unlocked.length && world.state.mode === 'play') {
    $('recordToast').innerHTML =
      '<b>ACHIEVEMENT UNLOCKED</b>' +
      escapeHTML(unlocked[0]) +
      (unlocked.length > 1 ? ' + ' + (unlocked.length - 1) + ' more' : '');
    $('recordToast').hidden = false;
    clearTimeout(records.toastTimer);
    records.toastTimer = setTimeout(() => ($('recordToast').hidden = true), 4500);
  }
}
export function recordObserveClient() {
  if (!recordIdOK(world.state.recordId) || !coopLocal()?.record) return;
  if (!records.run || records.run.id !== world.state.recordId)
    records.run = { id: world.state.recordId, device: recordStream(), last: recordEmpty() };
  const endKey = world.state.mode === 'end' ? world.state.recordId + ':' + (world.state.usedContinues || 0) : '';
  if (endKey && records.observedEnd !== endKey) {
    records.observedEnd = endKey;
    recordCheckpoint();
    void recordSync();
  }
}
export function recordDuration(ms) {
  const seconds = Math.floor(ms / 1000),
    hours = Math.floor(seconds / 3600);
  return hours
    ? hours + 'h ' + Math.floor((seconds % 3600) / 60) + 'm'
    : Math.floor(seconds / 60) + 'm ' + (seconds % 60) + 's';
}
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
    n = (v) => Math.floor(v || 0).toLocaleString('en-US');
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
          CIRCUIT_ROUTE.filter((id) => data.secrets[ROOMS[id].secret]).length + ' / ' + CIRCUIT_ROUTE.length,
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
  for (const button of document.querySelectorAll('[data-record-tab]'))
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
export async function recordInit() {
  if (records.initPromise) return records.initPromise;
  records.initPromise = (async () => {
    if (location.protocol === 'file:') {
      recordStatus('Offline copy · your record saves here. Google sign-in is available on the hosted game.');
      return;
    }
    try {
      const response = await fetch('/cloud-config.json', { cache: 'no-store', signal: AbortSignal.timeout(8000) });
      if (!response.ok) throw new Error('config');
      const config = await response.json();
      if (!config.enabled) {
        recordStatus('Your record saves here. Google sign-in is not connected on this copy yet.');
        return;
      }
      const { createClient } = await import(/* @vite-ignore */ CLOUD_CLIENT_URL);
      records.client = createClient(config.url, config.key, {
        auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true, autoRefreshToken: true },
        global: {
          fetch: (url, options = {}) =>
            fetch(url, { ...options, signal: options.signal || AbortSignal.timeout(12000) }),
        },
      });
      records.client.auth.onAuthStateChange((_event, session) => {
        setTimeout(() => {
          void recordAuth(session);
        }, 0);
      });
      const { data, error } = await records.client.auth.getSession();
      if (error) throw error;
      await recordAuth(data.session);
      if (new URL(location.href).searchParams.has('code')) {
        const clean = new URL(location.href);
        clean.searchParams.delete('code');
        history.replaceState(null, '', clean.pathname + clean.search + clean.hash);
      }
    } catch {
      recordStatus('Could not connect to player records. Your progress is kept here; retry when online.', true);
      records.initPromise = null;
    }
  })();
  return records.initPromise;
}
export async function recordAuth(session) {
  const user = session?.user || null;
  if (records.user?.id === user?.id) {
    if (!user) recordRenderAccount();
    return;
  }
  recordCheckpoint();
  records.epoch++;
  records.user = user;
  records.profile = null;
  records.acks = {};
  if (user) {
    recordRead();
    for (const row of Object.values(records.rows)) if (row.owner === 'guest') row.owner = user.id;
    recordPersist();
    recordStatus('Signed in · syncing your player record…');
    await recordSync();
    try {
      if (sessionStorage.getItem(STORAGE.openRecord)) {
        sessionStorage.removeItem(STORAGE.openRecord);
        if (world.state.mode === 'title') openRecords();
      }
    } catch {}
  } else recordStatus('Signed out · new runs save as a local contestant.');
  if (world.state.mode === 'records') recordRender();
}
export async function recordFetchDevices(owner) {
  const rows = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await records.client
      .from('bmbp_devices')
      .select('device_id,progress')
      .eq('player_id', owner)
      .order('device_id')
      .range(offset, offset + 499);
    if (error) return { data: null, error };
    rows.push(...data);
    if (data.length < 500) return { data: rows, error: null };
  }
}
export async function recordSync() {
  if (!records.client || !records.user || records.busy) return;
  records.busy = true;
  recordRenderAccount();
  const epoch = records.epoch,
    owner = records.user.id;
  try {
    recordCheckpoint();
    const [{ data: remote, error }, { data: profiles, error: profileError }] = await Promise.all([
      recordFetchDevices(owner),
      records.client.from('bmbp_players').select('arcade_name,listed').eq('id', owner),
    ]);
    if (error || profileError) throw error || profileError;
    if (epoch !== records.epoch) return;
    for (const row of remote || []) {
      if (!recordIdOK(row.device_id)) continue;
      const clean = recordClean(row.progress);
      records.acks[row.device_id] = JSON.stringify(clean);
      records.rows[row.device_id] = { owner, progress: recordMerge(records.rows[row.device_id]?.progress, clean) };
    }
    records.profile = profiles?.[0] || null;
    for (const [id, row] of Object.entries(records.rows)) {
      if (row.owner !== owner) continue;
      const payload = recordClean(row.progress),
        signature = JSON.stringify(payload);
      if (signature === records.acks[id]) continue;
      if (epoch !== records.epoch) return;
      const { data, error } = await records.client.rpc('bmbp_save_progress', {
        expected_player: owner,
        device: id,
        progress: payload,
      });
      if (error) throw error;
      if (epoch !== records.epoch) return;
      records.rows[id] = { owner, progress: recordMerge(records.rows[id]?.progress, data) };
      records.acks[id] = JSON.stringify(recordClean(data));
    }
    for (const [id, entry] of Object.entries(records.teams)) {
      const signature = JSON.stringify(entry);
      if (records.teamAcks[id] === signature) continue;
      if (epoch !== records.epoch) return;
      const { error: teamError } = await records.client.rpc('bmbp_save_team_run', {
        expected_player: owner,
        run: id,
        score: entry.score,
        players: entry.seats,
        won: entry.won,
      });
      if (teamError) throw teamError;
      if (epoch !== records.epoch) return;
      records.teamAcks[id] = signature;
    }
    if (!records.profile)
      records.profile = { arcade_name: 'CONTESTANT ' + owner.slice(0, 4).toUpperCase(), listed: false };
    if (document.activeElement !== $('recordName')) $('recordName').value = records.profile.arcade_name;
    if (document.activeElement !== $('recordPublic')) $('recordPublic').checked = records.profile.listed;
    recordPersist();
    recordStatus('Cloud record synced · offline play will sync when you return.');
  } catch {
    if (epoch === records.epoch) recordStatus('Sync is waiting. Your progress is kept here; retry when online.', true);
  } finally {
    records.busy = false;
    recordRenderAccount();
    if (world.state.mode === 'records') recordRender();
    if (epoch !== records.epoch && records.user) void recordSync();
  }
}
export async function recordLogin() {
  if (!records.client) return;
  recordCheckpoint();
  recordPersist();
  try {
    sessionStorage.setItem(STORAGE.openRecord, '1');
    const { error } = await records.client.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: location.origin + location.pathname, scopes: 'openid email profile' },
    });
    if (error) throw error;
  } catch {
    recordStatus('Google sign-in did not start. Retry when you are online.', true);
  }
}
export async function recordLogout() {
  recordCheckpoint();
  await recordSync();
  const { error } = await records.client.auth.signOut({ scope: 'local' });
  if (error) {
    recordStatus('Could not sign out. Try again.', true);
    return;
  }
  await recordAuth(null);
}
export async function recordSaveProfile(event) {
  event.preventDefault();
  if (!records.user || !records.client) return;
  const name = $('recordName').value.trim();
  if (!/^[A-Za-z0-9 _.-]{2,20}$/.test(name)) {
    recordStatus('Choose 2–20 letters, numbers, spaces, dots, dashes, or underscores.', true);
    return;
  }
  const epoch = records.epoch,
    { data, error } = await records.client.rpc('bmbp_set_profile', {
      expected_player: records.user.id,
      arcade_name: name,
      listed: $('recordPublic').checked,
    });
  if (epoch !== records.epoch) return;
  if (error) {
    recordStatus('Your arcade name could not be saved. Try again.', true);
    return;
  }
  records.profile = data;
  recordStatus(
    'Arcade name saved. ' + (data.listed ? 'Your best scores are on the leaderboard.' : 'Your scores are private.'),
  );
  recordRender();
  if (records.tab === 'leaderboard') void recordBoard();
}
export async function recordJoinBoard() {
  if (!records.client || !records.user || !records.profile) return;
  const { data, error } = await records.client.rpc('bmbp_set_profile', {
    expected_player: records.user.id,
    arcade_name: records.profile.arcade_name,
    listed: true,
  });
  if (error) {
    recordStatus('Your name could not be added. Try again.', true);
    return;
  }
  records.profile = data;
  recordStatus('You are on the leaderboard. Team shows you played now name you.');
  recordRender();
  void recordBoard();
}
export async function recordBoard() {
  const request = ++records.boardRequest,
    mode = $('recordBoardMode').value,
    team = mode === 'coop';
  $('recordBoardRows').textContent = '';
  $('recordBoardWho').textContent = team ? 'TEAM' : 'CONTESTANT';
  $('recordBoardNote').textContent = team
    ? 'One row for each team’s best show, naming the contestants who played it. A teammate who keeps their scores private is counted but never named. Continues are allowed.'
    : 'One best score per contestant. Continues are allowed.';
  $('recordBoardJoin').hidden = !(records.user && records.profile && !records.profile.listed);
  if (!records.client) {
    const best = recordTotals().stats[team ? 'bestCoop' : 'bestSolo'];
    $('recordBoardStatus').textContent =
      'The global leaderboard is not connected on this copy yet. ' +
      (best ? 'Your local best is below.' : 'Play a show to set your first local score.');
    if (best)
      $('recordBoardRows').innerHTML =
        '<tr><td>—</td><td>' +
        (team ? 'YOUR TEAM · THIS DEVICE' : 'YOU · THIS DEVICE') +
        '</td><td>' +
        money(best) +
        '</td></tr>';
    return;
  }
  $('recordBoardStatus').textContent = 'Tuning in to the leaderboard…';
  try {
    const { data, error } = await records.client.rpc('bmbp_leaderboard', { board: mode });
    if (error) throw error;
    if (request !== records.boardRequest) return;
    const rows = Array.isArray(data) ? data : [];
    $('recordBoardStatus').textContent = rows.length
      ? team
        ? 'Top 50 team shows · all time'
        : 'Top 50 contestants · all time'
      : team
        ? 'No team shows on this board yet. Play a show with friends and set the first one.'
        : 'No scores on this board yet. Join the leaderboard and set the first one.';
    $('recordBoardRows').innerHTML = rows
      .map(
        (row) =>
          '<tr class="' +
          (row.is_you ? 'record-me' : '') +
          '"><td>' +
          recordNumber(row.rank) +
          '</td><td>' +
          escapeHTML(row.arcade_name) +
          (row.is_you ? ' · YOU' : '') +
          '</td><td>' +
          money(recordNumber(row.score)) +
          '</td></tr>',
      )
      .join('');
  } catch {
    if (request === records.boardRequest)
      $('recordBoardStatus').textContent = 'The leaderboard is unavailable right now. Try Refresh when you are online.';
  }
}
export function recordSetup() {
  recordRead();
  if (!Object.keys(records.rows).length && settings.best > 0) {
    const id = recordStream();
    records.rows[id].progress.stats.bestSolo = settings.best;
    recordPersist();
  }
  for (const [parent, id] of [
    ['.title-card', 'titleRecords'],
    ['#pauseOverlay .modal-card', 'pauseRecords'],
    ['#endOverlay .modal-card', 'endRecords'],
  ]) {
    const button = document.createElement('button');
    button.id = id;
    button.className = 'secondary record-launch';
    button.textContent = 'PLAYER RECORD + LEADERBOARD';
    button.addEventListener('click', openRecords);
    const target = document.querySelector(parent);
    target.insertBefore(
      button,
      target.querySelector('.card-bottom') || target.querySelector('#restartBtn') || target.querySelector('#endNote'),
    );
  }
  const toast = document.createElement('div');
  toast.id = 'recordToast';
  toast.className = 'record-toast';
  toast.hidden = true;
  toast.setAttribute('role', 'status');
  document.querySelector('.screen-wrap').append(toast);
  $('recordsClose').onclick = closeRecords;
  $('googleLogin').onclick = () => {
    void recordLogin();
  };
  $('googleLogout').onclick = () => {
    void recordLogout().catch(() => recordStatus('Could not sign out. Try again.', true));
  };
  $('recordProfile').onsubmit = (event) => {
    void recordSaveProfile(event).catch(() => recordStatus('Profile could not be saved. Try again.', true));
  };
  $('recordRetry').onclick = () => {
    if (records.client) void recordSync();
    else void recordInit();
  };
  for (const button of document.querySelectorAll('[data-record-tab]'))
    button.onclick = () => {
      recordCheckpoint();
      records.tab = button.dataset.recordTab;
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
