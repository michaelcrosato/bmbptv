// The words on the results screen for each kind of run, won or lost. Pure, so every case is unit tested.
import type {TeamState, World} from '../../../sim/sim-api.ts';

export interface ResultText {
  eyebrow: string; heading: string; rankLabel: string; rank: string; note: string;
  continueLabel: string; againLabel: string; fullShow: boolean; editor: boolean;
}
export interface ResultFacts { newBest: boolean; storageOk: boolean; role: 'solo' | 'host' | 'guest' }

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

// An S-rank show (PRIME TIME): won with no continues and fewer than three times down. It earns a second Prize Box.
export const primeTime = (t: Pick<TeamState, 'win' | 'usedContinues' | 'deathTotal'>): boolean =>
  t.win && t.usedContinues === 0 && t.deathTotal < 3;

function routeText(w: World, f: ResultFacts): ResultText {
  const t = w.team, won = t.win, credits = Math.max(0, t.continues);
  const saved = f.storageOk ? 'Saved on this device.' : 'Saved for this session only.';
  const best = f.newBest ? `NEW BEST WINNINGS · ${saved}` : '';
  const rank = primeTime(t) ? 'S · PRIME TIME' : t.usedContinues > 0 ? 'B · CROWD FAVORITE' : 'A · MAIN EVENT';
  const guest = f.role === 'guest';
  const lostNote = credits > 0 ? 'Continue from this room, or start a new run.' : 'Start a new run and take another ' +
    'shot at the House.';
  return {
    eyebrow: won ? 'BROADCAST COMPLETE' : 'SIGNAL LOST',
    heading: won ? 'YOU BROKE THE BANK.' : f.role === 'solo' ? 'OFF THE AIR.' : 'TEAM DOWN.',
    rankLabel: won ? 'SHOW RATING' : credits > 0 ? 'THE SHOW IS NOT OVER' : "THAT'S THE SHOW",
    rank: won ? rank : credits > 0 ? `${plural(credits, 'FREE CREDIT', 'FREE CREDITS')} LEFT` : 'NO FREE CREDITS LEFT',
    note: guest ? `The host can ${!won && credits > 0 ? 'continue or ' : ''}return the team to the lobby.` :
      best || (won ? 'All prizes are fictional. The glory is real.' : lostNote),
    continueLabel: !won && credits > 0 && !guest ? `BACK ON AIR · ${plural(credits, 'CREDIT', 'CREDITS')}` : '',
    againLabel: guest ? '' : f.role === 'host' ? 'RETURN TEAM TO LOBBY' : won ? 'PLAY AGAIN' : 'NEW CONTESTANT',
    fullShow: false, editor: false,
  };
}

// Dev Mode's map tour: its own words, and restarting plays every map again.
const tourText = (won: boolean): ResultText => ({eyebrow: won ? 'MAP TOUR COMPLETE' : 'MAP TOUR ENDED',
  heading: won ? 'EVERY MAP AIRED.' : 'TRY ANOTHER RUN.', rankLabel: 'DEVELOPER TEST', rank: 'NO RECORD SAVED',
  note: 'No test winnings or player records were saved. Restart to tour every map again.', continueLabel: '',
  againLabel: 'RESTART TOUR', fullShow: true, editor: false});

export function resultText(w: World, f: ResultFacts): ResultText {
  const won = w.team.win;
  switch (w.config.kind) {
    case 'practice': return {eyebrow: won ? 'PRACTICE COMPLETE' : 'PRACTICE ENDED',
      heading: won ? 'ROOM CLEARED.' : 'TRY ANOTHER RUN.', rankLabel: 'SOLO PRACTICE', rank: 'NO RECORD SAVED',
      note: 'Practice only. Winnings and player records were not saved.', continueLabel: '',
      againLabel: 'PRACTICE AGAIN', fullShow: true, editor: false};
    case 'dev': return w.config.tour ? tourText(won) : {eyebrow: won ? 'DEVELOPER TEST COMPLETE' :
      'DEVELOPER TEST ENDED', heading: won ? 'TEST CLEARED.' : 'TRY ANOTHER RUN.', rankLabel: 'DEVELOPER TEST',
      rank: 'NO RECORD SAVED', note: 'No test scores or player records were saved.', continueLabel: '',
      againLabel: 'RESTART TEST', fullShow: true, editor: false};
    case 'editor': return {eyebrow: won ? 'ROOM TEST COMPLETE' : 'ROOM TEST ENDED',
      heading: won ? 'ROOM CLEARED.' : 'TRY ANOTHER RUN.', rankLabel: 'LOCAL PLAYTEST', rank: 'NO RECORD SAVED',
      note: 'Return to the editor to adjust this room. Test winnings and records are not saved.', continueLabel: '',
      againLabel: 'RESTART ROOM TEST', fullShow: false, editor: true};
    default: return routeText(w, f);
  }
}
