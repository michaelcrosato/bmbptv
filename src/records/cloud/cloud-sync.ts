// Syncing a signed-in contestant's record (legacy recordSync, 4436-4469): pull every device stream of the account,
// merge by max, upload local streams the service has not acknowledged, send team shows not yet acknowledged, and
// read the profile. An auth change during a sync (epoch) stops it. Team-show acknowledgements are saved with the
// entries, so a reload never resends another contestant's shows (legacy bug 3).
import {isRecordId} from '../../persistence/persistence-api.ts';
import {progressClean, progressMerge, progressSignature} from '../tally/progress.ts';
import {RECORD_LIMITS} from '../records.data.ts';
import type {RecordsLedger} from '../tally/records-ledger.ts';
import {teamAcked, teamSignature} from '../tally/team-runs.ts';
import type {CloudClient} from './cloud-client.ts';
import {DEVICE_ROWS, PLAYER_ROWS, SAVED_PROGRESS, type DeviceRow, type ProfileRow} from './cloud-contract.ts';

export interface SyncJob {
  ledger: RecordsLedger;
  client: CloudClient;
  owner: string;
  acks: Record<string, string>;     // device id -> signature the service acknowledged (reset on auth change)
  current(): boolean;               // false once the auth epoch changed: stop quietly
}

const UPLOADS_AT_ONCE = 4;

export async function fetchDevices(client: CloudClient, owner: string): Promise<DeviceRow[]> {
  const rows: DeviceRow[] = [];
  for (let offset = 0; offset < 100_000; offset += RECORD_LIMITS.devicePage) {
    const page = await client.select('bmbp_devices', {select: 'device_id,progress', player_id: `eq.${owner}`,
      order: 'device_id.asc', offset: String(offset), limit: String(RECORD_LIMITS.devicePage)}, DEVICE_ROWS);
    rows.push(...page);
    if (page.length < RECORD_LIMITS.devicePage) break;
  }
  return rows;
}

function pull(job: SyncJob, remote: readonly DeviceRow[]): void {
  const rows = job.ledger.rows;
  for (const row of remote) {
    if (!isRecordId(row.device_id)) continue;
    const clean = progressClean(row.progress);
    job.acks[row.device_id] = progressSignature(clean);
    const mine = rows[row.device_id];
    rows[row.device_id] = {owner: job.owner, local: mine?.local ?? false,
      progress: progressMerge(mine?.progress, clean)};
  }
}

async function upload(job: SyncJob, id: string): Promise<void> {
  const row = job.ledger.rows[id];
  if (!row) return;
  const payload = progressClean(row.progress), signature = progressSignature(payload);
  if (signature === job.acks[id] || !job.current()) return;
  const data = await job.client.rpc('bmbp_save_progress', {expected_player: job.owner, device: id, progress: payload},
    SAVED_PROGRESS);
  const now = job.ledger.rows[id]; // re-read: a merge from another tab may have replaced the row meanwhile
  if (!job.current() || !now) return;
  now.progress = progressMerge(now.progress, data);
  job.acks[id] = progressSignature(progressClean(data));
}

async function sendTeams(job: SyncJob): Promise<void> {
  for (const [id, team] of Object.entries(job.ledger.teams)) {
    if (team.owner !== job.owner || teamAcked(team) || !job.current()) continue;
    const sent = teamSignature(team);
    await job.client.rpc('bmbp_save_team_run', {expected_player: job.owner, run: id, score: team.score,
      players: team.seats, won: team.won}, null);
    if (!job.current()) return;
    const now = job.ledger.teams[id];
    if (now) now.ack = sent;
  }
}

// Returns the account's profile row (null when it has none yet), or undefined when the sync went stale.
export async function syncRecords(job: SyncJob): Promise<ProfileRow | null | undefined> {
  const [remote, profiles] = await Promise.all([fetchDevices(job.client, job.owner),
    job.client.select('bmbp_players', {select: 'arcade_name,listed', id: `eq.${job.owner}`}, PLAYER_ROWS)]);
  if (!job.current()) return undefined;
  job.ledger.load();
  pull(job, remote);
  const mine = Object.keys(job.ledger.rows).filter(id => job.ledger.rows[id]?.owner === job.owner);
  for (let i = 0; i < mine.length; i += UPLOADS_AT_ONCE) {
    await Promise.all(mine.slice(i, i + UPLOADS_AT_ONCE).map(id => upload(job, id)));
    if (!job.current()) return undefined;
  }
  await sendTeams(job);
  if (!job.current()) return undefined;
  job.ledger.persist();
  return profiles[0] ?? null;
}
