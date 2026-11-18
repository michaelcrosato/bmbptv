// Results: the winnings, takedowns, prizes and air time, a show rating (won) or the credits left (lost), the
// contestant's banked Prize Money and Prize Box, and Save replay, then BACK ON AIR (spend a free credit), a new run of
// the same kind, player records and the main menu.
// Practice, Dev and editor runs say plainly that nothing was saved to the records. Focus starts on the main action.
import {clockText, SEAT_COLORS} from '../../../core/core-api.ts';
import {formatMoney, formatNumber, t, upper} from '../../../lang/lang-api.ts';
import type {Records} from '../../../records/records-api.ts';
import type {World} from '../../../sim/sim-api.ts';
import {dialogFrame, menuDetails} from '../../kit/dialog-frame.ts';
import {replaySaver} from '../../kit/replay-save.ts';
import {h, setHidden, setText, uiButton} from '../../kit/ui-dom.ts';
import type {RunBank, ScreenCtx, ScreenInstance, TeamResult} from '../../ui-api.ts';
import {resultText, type ResultText} from './results-text.ts';
import './results-screen.css';

export interface ResultsArgs { newBest?: boolean; bank?: RunBank | null; team?: readonly TeamResult[] }

// A same-screen show: every player in their seat colour, their takedowns, and what their contestant banked.
function teamLines(doc: Document, team: readonly TeamResult[] = []): HTMLElement {
  const banked = (b: RunBank | null) => (b ? t('together.results.banked', {money: formatMoney(b.earned),
    balance: formatMoney(b.balance)}) : t('together.results.standard'));
  const prizes = (b: RunBank | null) => (b?.prizes.length ?
    h(doc, 'small', {text: t('together.results.prizes', {prizes: b.prizes.join(' · ')})}) : null);
  const row = (m: TeamResult) => h(doc, 'li', {'data-pid': m.pid, style: `--seat:${SEAT_COLORS[m.pid] ?? '#fff'}`},
    h(doc, 'b', {text: t('together.seat.tag', {n: m.pid + 1})}), h(doc, 'strong', {text: m.name}),
    h(doc, 'span', {text: t('together.results.kills', {count: m.kills})}), h(doc, 'span', {text: banked(m.bank)}),
    prizes(m.bank));
  return h(doc, 'section', {class: 'result-team', id: 'endTeam', 'aria-labelledby': 'endTeamTitle',
    hidden: !team.length}, h(doc, 'h3', {class: 'dlg-panel-title', id: 'endTeamTitle',
    text: t('together.results.title')}), h(doc, 'ol', {}, ...team.map(row)));
}

// The contestant's Prize Money after this show, and what the Prize Boxes held (hidden without a contestant).
function bankLines(doc: Document, bank: RunBank | null | undefined): HTMLElement {
  const line = !bank ? '' : upper(bank.veteran ? t('results.bank.veteran') :
    t('results.bank.line', {earned: formatMoney(bank.earned), balance: formatMoney(bank.balance)}));
  const prizes = bank?.prizes.length ? upper(t('results.prize_box', {prizes: listed(bank.prizes)})) : '';
  return h(doc, 'div', {class: 'result-bank', hidden: !bank}, h(doc, 'p', {id: 'endBank', text: line}),
    prizes ? h(doc, 'p', {id: 'endPrizeBox', text: prizes}) : null);
}

const listed = (names: readonly string[]): string =>
  names.length ? names.reduce((first, second) => t('results.list_join', {first, second})) : '';

function stats(doc: Document, w: World): HTMLElement {
  const cell = (value: string, label: string, id: string) =>
    h(doc, 'div', {}, h(doc, 'b', {id, text: value}), h(doc, 'span', {text: label}));
  return h(doc, 'div', {class: 'result-stats'}, cell(formatNumber(w.team.kills), upper(t('results.takedowns')),
    'endKills'), cell(formatNumber(w.team.prizes), upper(t('results.prizes')), 'endPrizes'),
  cell(clockText(w.t), upper(t('results.air_time')), 'endTime'));
}

// The awards this show unlocked, named on the results (the toast may have gone by, or never shown at the very end).
// It follows the records, so an award saved as the show ended still appears.
function runAwards(doc: Document, records: Records | undefined): {el: HTMLElement; dispose(): void} {
  const list = h(doc, 'span', {id: 'endAwards'});
  const el = h(doc, 'p', {class: 'result-awards'}, h(doc, 'b', {text: upper(t('results.awards'))}), ' ', list);
  const sync = () => {
    const names = records?.runAwards().map(a => a.name) ?? [];
    setText(list, listed(names));
    setHidden(el, !names.length);
  };
  sync();
  return {el, dispose: records?.subscribe(sync) ?? (() => undefined)};
}

function buttons(ctx: ScreenCtx, r: ResultText): {main: HTMLButtonElement | null; row: HTMLElement} {
  const {doc, actions} = ctx;
  const cont = r.continueLabel ? uiButton(doc, r.continueLabel, () => actions.continueRun(),
    {class: 'primary', id: 'continueBtn'}) : null;
  const again = r.againLabel ? uiButton(doc, r.againLabel, () => actions.playAgain(),
    {class: cont ? 'secondary' : 'primary', id: 'againBtn'}) : null;
  const full = r.fullShow ? uiButton(doc, upper(t('results.full_show')), () => actions.openContestants(),
    {class: 'secondary', id: 'fullShowBtn'}) : null;
  const editor = r.editor ? uiButton(doc, t('results.back_to_editor'), () => actions.openEditor(),
    {class: 'secondary', id: 'endEditor'}) : null;
  return {main: cont ?? again, row: h(doc, 'div', {class: 'result-actions'}, cont, again, full, editor)};
}

export function resultsScreen(ctx: ScreenCtx, arg?: unknown): ScreenInstance {
  const {doc, actions, view} = ctx;
  const w = view.world() as World;
  const settings = view.settings(), role = view.coopRole?.() ?? 'solo';
  const args = arg as ResultsArgs | undefined;
  const newBest = args?.newBest ??
    (w.config.records && w.team.score > 0 && w.team.score >= settings.best);
  const r = resultText(w, {newBest, storageOk: view.storageOk?.() ?? true, role});
  const f = dialogFrame(doc, {id: 'results', eyebrow: r.eyebrow, title: r.heading, width: 680});
  const awards = runAwards(doc, w.config.records ? ctx.records : undefined);
  const replay = replaySaver(ctx, 'endReplay');
  f.eyebrow.id = 'endEyebrow';
  f.body.append(h(doc, 'div', {class: 'result-score'}, h(doc, 'span', {text: upper(t('results.total'))}),
    h(doc, 'p', {class: 'result-total', id: 'endScore', text: formatMoney(w.team.score)})), stats(doc, w),
  h(doc, 'div', {class: 'result-line'}, h(doc, 'span', {id: 'endRankLabel', text: r.rankLabel}),
    h(doc, 'b', {id: 'endRank', text: r.rank})),
  h(doc, 'p', {class: 'result-note', id: 'endNote', text: r.note}), bankLines(doc, args?.bank),
  teamLines(doc, args?.team), awards.el,
  h(doc, 'div', {class: 'result-replay', hidden: !replay.button}, replay.button, replay.note),
  menuDetails(doc, t('menu.dev_tools'), uiButton(doc, t('menu.dev_tools'), () => actions.openDev(),
    {class: 'secondary', id: 'devEnd'})));
  const {main, row} = buttons(ctx, r);
  const home = () => (role === 'solo' ? actions.toTitle() : ctx.ui.open('confirm', {
    title: upper(t('results.leave.title')), copy: t('results.leave.copy'), accept: t('menu.leave_game'),
    run: () => actions.toTitle()}));
  f.footer.classList.add('result-footer');
  f.footer.append(row, h(doc, 'div', {class: 'result-links'},
    uiButton(doc, t('menu.player_records'), () => ctx.ui.open('records', {from: 'results'}),
      {class: 'secondary', id: 'endRecords'}),
    uiButton(doc, t('menu.main_menu'), home, {class: 'secondary', id: 'endHome'})));
  const said = t(w.team.win ? 'results.said.won' : 'results.said.lost', {money: formatMoney(w.team.score)});
  ctx.ui.say(args?.bank && !args.bank.veteran ?
    t('results.said.balance', {said, balance: formatMoney(args.bank.balance)}) : said);
  return {root: f.root, label: f.label, focus: () => main, back: home, primary: () => main?.click(),
    dispose: awards.dispose};
}
