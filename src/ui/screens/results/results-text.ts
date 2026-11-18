// The words on the results screen for each kind of run, won or lost, in the player's language (headings, ratings
// and buttons in capitals). Pure, so every case is unit tested.
import {t, upper} from '../../../lang/lang-api.ts';
import type {TeamState, World} from '../../../sim/sim-api.ts';

export interface ResultText {
  eyebrow: string; heading: string; rankLabel: string; rank: string; note: string;
  continueLabel: string; againLabel: string; fullShow: boolean; editor: boolean;
}
export interface ResultFacts { newBest: boolean; storageOk: boolean; role: 'solo' | 'host' | 'guest' }

// A line as the results show it: in capitals.
const cap = (id: string, values?: Record<string, number>): string => upper(t(id, values));

// An S-rank show (PRIME TIME): won with no continues and fewer than three times down. It earns a second Prize Box.
export const primeTime = (t: Pick<TeamState, 'win' | 'usedContinues' | 'deathTotal'>): boolean =>
  t.win && t.usedContinues === 0 && t.deathTotal < 3;

function routeNote(won: boolean, credits: number, f: ResultFacts): string {
  if (f.role === 'guest') return t(!won && credits > 0 ? 'results.guest.continue' : 'results.guest.lobby');
  if (f.newBest) return t(f.storageOk ? 'results.new_best.saved' : 'results.new_best.session');
  if (won) return t('results.won.note');
  return t(credits > 0 ? 'results.lost.credits' : 'results.lost.over');
}

function routeText(w: World, f: ResultFacts): ResultText {
  const team = w.team, won = team.win, credits = Math.max(0, team.continues), guest = f.role === 'guest';
  const rank = primeTime(team) ? 'results.rank.s' : team.usedContinues > 0 ? 'results.rank.b' : 'results.rank.a';
  const lostRank = credits > 0 ? cap('results.credits_left', {count: credits}) : cap('results.no_credits');
  const heading = won ? 'results.route.won.heading' : f.role === 'solo' ? 'results.route.lost.heading' :
    'results.route.team_lost.heading';
  const again = f.role === 'host' ? 'results.again.lobby' : won ? 'results.again.play' : 'results.again.new';
  return {
    eyebrow: cap(won ? 'results.route.won.eyebrow' : 'results.route.lost.eyebrow'),
    heading: cap(heading),
    rankLabel: cap(won ? 'results.route.won.rank_label' : credits > 0 ? 'results.route.credits.rank_label' :
      'results.route.over.rank_label'),
    rank: won ? cap(rank) : lostRank,
    note: routeNote(won, credits, f),
    continueLabel: !won && credits > 0 && !guest ? cap('results.continue', {count: credits}) : '',
    againLabel: guest ? '' : cap(again),
    fullShow: false, editor: false,
  };
}

// Dev Mode's map tour: its own words, and restarting plays every map again.
const tourText = (won: boolean): ResultText => ({
  eyebrow: cap(won ? 'results.tour.won.eyebrow' : 'results.tour.lost.eyebrow'),
  heading: cap(won ? 'results.tour.won.heading' : 'results.try_again'), rankLabel: cap('results.dev_test'),
  rank: cap('results.no_record'), note: t('results.tour.note'), continueLabel: '',
  againLabel: cap('results.tour.again'), fullShow: true, editor: false});

// A run that saves nothing: practice, a Dev Mode test, an editor test.
function testText(kind: 'practice' | 'dev' | 'editor', won: boolean): ResultText {
  const ids = {
    practice: {heading: 'results.room_cleared', label: 'results.practice.rank_label', again: 'results.practice.again'},
    dev: {heading: 'results.dev.won.heading', label: 'results.dev_test', again: 'results.dev.again'},
    editor: {heading: 'results.room_cleared', label: 'results.editor.rank_label', again: 'results.editor.again'},
  }[kind];
  return {eyebrow: cap(`results.${kind}.${won ? 'won' : 'lost'}.eyebrow`),
    heading: cap(won ? ids.heading : 'results.try_again'), rankLabel: cap(ids.label), rank: cap('results.no_record'),
    note: t(`results.${kind}.note`), continueLabel: '', againLabel: cap(ids.again), fullShow: kind !== 'editor',
    editor: kind === 'editor'};
}

export function resultText(w: World, f: ResultFacts): ResultText {
  const won = w.team.win;
  switch (w.config.kind) {
    case 'practice': case 'editor': return testText(w.config.kind, won);
    case 'dev': return w.config.tour ? tourText(won) : testText('dev', won);
    default: return routeText(w, f);
  }
}
