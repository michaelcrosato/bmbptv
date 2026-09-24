// The leaderboard (legacy recordBoard, 4497-4518): the online top 50 for solo or co-op team shows, or, on a copy
// without online records, this device's own best as a single row.
import {money} from '../../core/core-api.ts';
import {recordNumber} from '../tally/progress.ts';
import {RECORDS_TEXT} from '../records-text.data.ts';
import type {BoardMode, BoardView} from '../records-types.ts';
import type {CloudClient} from './cloud-client.ts';
import {BOARD_ROWS} from './cloud-contract.ts';

const B = RECORDS_TEXT.board;

export function boardFrame(mode: BoardMode, join: boolean): BoardView {
  const team = mode === 'coop';
  return {mode, who: team ? B.team : B.contestant, note: team ? B.noteTeam : B.noteSolo, status: B.loading, rows: [],
    join, state: 'ready'};
}

export function localBoard(mode: BoardMode, best: number): BoardView {
  const view = boardFrame(mode, false);
  view.state = 'local';
  view.status = B.notConnected + (best ? B.localBelow : B.localNone);
  const name = mode === 'coop' ? B.rowTeam : B.rowYou;
  if (best) view.rows = [{rank: B.rankNone, name, score: money(best), me: true}];
  return view;
}

export async function onlineBoard(client: CloudClient, mode: BoardMode, join: boolean): Promise<BoardView> {
  const view = boardFrame(mode, join), team = mode === 'coop';
  try {
    const rows = (await client.rpc('bmbp_leaderboard', {board: mode}, BOARD_ROWS)) ?? [];
    view.status = rows.length ? (team ? B.topTeam : B.topSolo) : team ? B.emptyTeam : B.emptySolo;
    view.state = rows.length ? 'ready' : 'empty';
    view.rows = rows.map(r => ({rank: String(recordNumber(r.rank)), name: r.arcade_name + (r.is_you ? B.you : ''),
      score: money(recordNumber(r.score)), me: r.is_you}));
  } catch {
    view.status = B.error;
    view.state = 'error';
  }
  return view;
}
