// What the app asks of the contestants (ui-api publishes these three): the selected contestant as a show's player,
// the Prize Boxes a finished show earns, and banking it: Prize Money, the boxes opened, the roster written back.
// The Veteran banks nothing.
import type {ContestantRoster} from '../../../persistence/persistence-api.ts';
import {runPlayer, type CardId, type RunPlayer, type TeamState} from '../../../sim/sim-api.ts';
import type {RunBank} from '../../ui-api.ts';
import {primeTime} from '../results/results-text.ts';
import {bankWinnings, openPrizeBox} from './contestant-bank.ts';
import {pickedContestant, withPicked} from './contestant-model.ts';

// A show to bank: winnings not banked yet, whether this is its first bank (a continue banks only the rest, and the
// show counts once), and the Prize Boxes still to open.
export interface ShowResult { amount: number; newRun: boolean; boxes: number }

export function showRun(r: ContestantRoster): {player: RunPlayer; cards: CardId[]} | null {
  const c = pickedContestant(r);
  return c ? {player: runPlayer(c.name, [...c.equipped], c.build), cards: [...c.chosen]} : null;
}

// One Prize Box for a win, a second for an S-rank win.
export const prizeBoxes = (t: Pick<TeamState, 'win' | 'usedContinues' | 'deathTotal'>): number =>
  (t.win ? 1 : 0) + (primeTime(t) ? 1 : 0);

export function settleRoster(r: ContestantRoster, show: ShowResult, rand: () => number):
  {roster: ContestantRoster; bank: RunBank} | null {
  const start = pickedContestant(r);
  if (!start) return null;
  if (start.veteran) return {roster: r, bank: {earned: 0, balance: 0, prizes: [], veteran: true}};
  let c = bankWinnings(start, show.amount, show.newRun);
  const prizes: string[] = [];
  for (let i = 0; i < show.boxes; i++) {
    const got = openPrizeBox(c, rand);
    if (!got) break;
    c = got.contestant;
    prizes.push(got.prize);
  }
  return {roster: withPicked(r, c), bank: {earned: Math.max(0, Math.floor(show.amount)), balance: c.money, prizes,
    veteran: false}};
}
