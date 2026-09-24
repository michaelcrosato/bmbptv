// Co-op team shows. A team show is one shared result; every contestant who played it sends their own membership, so a
// leaderboard row can never name somebody who was not there. Each entry now belongs to the contestant who played it
// on this browser (the legacy file had no owner, so another account could claim it), and the online service's
// acknowledgement is saved with it, so a reload never resends it under someone else.
import {newestBySeq, type SavedTeamRun} from '../../persistence/persistence-api.ts';
import {RECORD_LIMITS} from '../records.data.ts';

export type TeamRuns = Record<string, SavedTeamRun>;

// What the online service acknowledged; an entry is sent again only when this changes.
export function teamSignature(t: SavedTeamRun): string { return JSON.stringify([t.owner, t.score, t.seats, t.won]); }
export function teamAcked(t: SavedTeamRun): boolean { return t.ack === teamSignature(t); }

// Two copies of one team show: the best score and seats, won if either won, a named owner over 'guest'.
export function teamMergeEntry(a: SavedTeamRun | undefined, b: SavedTeamRun): SavedTeamRun {
  if (!a) return {...b};
  const merged: SavedTeamRun = {owner: a.owner !== 'guest' ? a.owner : b.owner, score: Math.max(a.score, b.score),
    seats: Math.max(a.seats, b.seats), won: a.won || b.won, seq: Math.max(a.seq, b.seq), ack: ''};
  merged.ack = [a.ack, b.ack].find(ack => ack === teamSignature(merged)) ?? '';
  return merged;
}

// Keeps the 40 newest, plus any older entry not yet acknowledged online (up to the file's own limit).
export function teamTrim(teams: TeamRuns): TeamRuns {
  const ids = Object.keys(teams).sort((x, y) => (teams[y] as SavedTeamRun).seq - (teams[x] as SavedTeamRun).seq);
  const keep: TeamRuns = {};
  ids.forEach((id, i) => {
    const t = teams[id] as SavedTeamRun;
    if (i < RECORD_LIMITS.teams || !teamAcked(t)) keep[id] = t;
  });
  return newestBySeq(keep, RECORD_LIMITS.teams * 2);
}

export function teamMerge(a: TeamRuns, b: TeamRuns): TeamRuns {
  const out: TeamRuns = {};
  for (const [id, t] of Object.entries(a)) out[id] = {...t};
  for (const [id, t] of Object.entries(b)) out[id] = teamMergeEntry(out[id], t);
  return teamTrim(out);
}

// Signing in on this browser: its guest team shows become the account's (the same rule as counter streams).
export function teamClaim(teams: TeamRuns, owner: string): void {
  for (const t of Object.values(teams)) if (t.owner === 'guest') { t.owner = owner; t.ack = ''; }
}
