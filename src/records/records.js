import { $ } from '../core/dom.js';
import { clamp, escapeHTML, money } from '../core/math.js';
import { STORAGE } from '../core/storage.js';
import { dev } from '../dev/state.js';
import { roomEditor } from '../editor/blueprints.js';
import { coop } from '../net/state.js';
import { openRecords, recordRender, recordRenderAccount, recordStatus } from './screen.js';
import { PRIZES } from '../sim/pickups.js';
import { ROOMS } from '../sim/rooms.js';
import { SECRETS } from '../sim/secrets.js';
import { world } from '../sim/state.js';
import { coopLocal } from '../sim/team.js';
// PLAYER RECORDS. Per-browser counters only increase. Cloud retries merge by maximum
// per stream, then sum distinct streams: no double counting or last-writer data loss.
/**
 * A contestant's counters, section by section (key -> count; rooms, secrets and achievements are 0 or 1).
 * @typedef {{
 *   [section: string]: Record<string, number>,
 *   stats: Record<string, number>,
 *   prizes: Record<string, number>,
 *   rooms: Record<string, number>,
 *   secrets: Record<string, number>,
 *   achievements: Record<string, number>,
 * }} RecordProgress
 */
/** One stream of progress (one browser, or one cloud device row) and the contestant it belongs to. @typedef {{ owner: string, progress: RecordProgress }} RecordRow */
/** A team show's shared result. @typedef {{ score: number, seats: number, won: boolean }} RecordTeamEntry */
/** The run being counted: its id, the stream it adds to, and what was already added. @typedef {{ id: string, device: string, last: RecordProgress }} RecordRun */
/** @typedef {{ id: string, name: string, detail: string, goal: number, value: (r: RecordProgress) => number }} RecordAward */
/** The signed-in cloud account (only its id is used). @typedef {{ id: string }} CloudUser */
/** A cloud sign-in session. @typedef {{ user?: CloudUser | null }} CloudSession */
/** The player's leaderboard profile. @typedef {{ arcade_name: string, listed: boolean }} RecordProfile */
/**
 * The records subsystem's state.
 * @typedef {object} PlayerRecords
 * @property {Record<string, RecordRow>} rows Stream id -> row.
 * @property {Record<string, string>} streams Owner -> this browser's stream id.
 * @property {Record<string, string>} acks Stream id -> the progress JSON the cloud last confirmed.
 * @property {Record<string, RecordTeamEntry>} teams Run id -> team show.
 * @property {Record<string, string>} teamAcks Run id -> the team show JSON the cloud last confirmed.
 * @property {CloudUser | null} user
 * @property {RecordProfile | null} profile
 * @property {any} client The cloud client from /cloud-client.js (not in this copy, so untyped), or null.
 * @property {Promise<void> | null} initPromise
 * @property {boolean} busy
 * @property {number} epoch
 * @property {RecordRun | null} run
 * @property {string} tab
 * @property {Mode} returnMode
 * @property {Element | null} focus
 * @property {boolean} storageOK
 * @property {string} renderSignature
 * @property {string} observedEnd
 * @property {string} status
 * @property {boolean} error
 * @property {number} boardRequest
 * @property {ReturnType<typeof setTimeout>} [toastTimer]
 */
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
export const recordIdOK = /** @param {unknown} id A saved or remote value that should be a UUID */ (id) =>
  typeof id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
export const recordNumber = /** @param {unknown} n A saved or remote value that should be a count */ (n) =>
  Number.isFinite(n) ? Math.floor(clamp(/** @type {number} */ (n), 0, 9e12)) : 0;
/** @type {RecordAward[]} */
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
/** @returns {RecordProgress} */
export function recordEmpty() {
  return {
    stats: Object.fromEntries([...RECORD_SUM, ...RECORD_MAX].map((k) => [k, 0])),
    prizes: {},
    rooms: {},
    secrets: {},
    achievements: {},
  };
}
/** @param {Partial<RecordProgress> | null | undefined} value Saved, remote or in-run progress (maybe partial or missing) */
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
/**
 * @param {Partial<RecordProgress> | null | undefined} a
 * @param {Partial<RecordProgress> | null | undefined} b
 */
export function recordMerge(a, b) {
  const merged = recordClean(a),
    next = recordClean(b);
  for (const section of Object.keys(merged))
    for (const key of Object.keys(next[section]))
      merged[section][key] = Math.max(merged[section][key] || 0, next[section][key]);
  return merged;
}
/** @type {PlayerRecords} */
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
/** @param {Record<string, Partial<RecordTeamEntry>> | null | undefined} value Saved or new team shows (run id -> result) */
export function recordTeamClean(value) {
  /** @type {Record<string, RecordTeamEntry>} */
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
/**
 * @param {Record<string, Partial<RecordTeamEntry>> | null | undefined} a
 * @param {Record<string, Partial<RecordTeamEntry>> | null | undefined} b
 */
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
/** @param {number} pid */
export function recordPlayer(pid, pl = world.p) {
  return coop.running ? coop.players.find((q) => q.pid === pid) || pl : pl;
}
/** @param {string} key A stats key (RECORD_SUM, RECORD_MAX) */
export function recordBump(key, n = 1, q = world.p) {
  if (world.state.mode === 'play' && q?.record) q.record.stats[key] = (q.record.stats[key] || 0) + n;
}
/**
 * @param {string} section 'rooms' or 'secrets'
 * @param {string} key
 */
export function recordTeamSet(section, key, pl = world.p) {
  if (world.state.mode !== 'play') return;
  for (const q of coop.running ? coop.players.filter((q) => q.connected) : [pl])
    if (q.record) q.record[section][key] = 1;
}
/** @param {number} dt */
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
/** @param {number} ms */
export function recordDuration(ms) {
  const seconds = Math.floor(ms / 1000),
    hours = Math.floor(seconds / 3600);
  return hours
    ? hours + 'h ' + Math.floor((seconds % 3600) / 60) + 'm'
    : Math.floor(seconds / 60) + 'm ' + (seconds % 60) + 's';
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
          /**
           * @param {RequestInfo | URL} url
           * @param {RequestInit} [options]
           */
          fetch: (url, options = {}) =>
            fetch(url, { ...options, signal: options.signal || AbortSignal.timeout(12000) }),
        },
      });
      records.client.auth.onAuthStateChange(
        /**
         * @param {string} _event
         * @param {CloudSession | null} session
         */
        (_event, session) => {
          setTimeout(() => {
            void recordAuth(session);
          }, 0);
        },
      );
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
/** @param {CloudSession | null} session The cloud sign-in session, or null when signed out */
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
/** @param {string} owner */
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
/** @param {SubmitEvent} event */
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
