// Co-op team shows: one shared result per show, kept for the records (best co-op show, team awards). Every contestant
// who played it on this browser saves their own copy; copies of one show merge.
import {newestBySeq, type SavedTeamRun} from '../../persistence/persistence-api.ts';
import {RECORD_LIMITS} from '../records.data.ts';

export type TeamRuns = Record<string, SavedTeamRun>;

// Two copies of one team show: the best score and seats, won if either won. `ack` belonged to the online records
// (gone since November 2026) and stays empty.
export function teamMergeEntry(a: SavedTeamRun | undefined, b: SavedTeamRun): SavedTeamRun {
  if (!a) return {...b, ack: ''};
  return {owner: a.owner, score: Math.max(a.score, b.score), seats: Math.max(a.seats, b.seats), won: a.won || b.won,
    seq: Math.max(a.seq, b.seq), ack: ''};
}

// Keeps the newest RECORD_LIMITS.teams shows.
export function teamTrim(teams: TeamRuns): TeamRuns {
  return newestBySeq(teams, RECORD_LIMITS.teams);
}

export function teamMerge(a: TeamRuns, b: TeamRuns): TeamRuns {
  const out: TeamRuns = {};
  for (const [id, t] of Object.entries(a)) out[id] = {...t};
  for (const [id, t] of Object.entries(b)) out[id] = teamMergeEntry(out[id], t);
  return teamTrim(out);
}
