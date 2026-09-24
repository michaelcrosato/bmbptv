// Player records: stats, the prize shelf, achievements, the leaderboard and the account, in tabs. It follows the
// records service while open (a sync or another tab's save redraws it), and the leaderboard loads when shown.
import {RECORDS_TEXT, type RecordsFrom, type RecordsScreen} from '../../../records/records-api.ts';
import {dialogFrame, menuTabs} from '../../kit/dialog-frame.ts';
import {h, setText} from '../../kit/ui-dom.ts';
import type {ScreenCtx, ScreenInstance} from '../../ui-api.ts';
import {AccountPanel, BoardPanel} from './records-account.ts';
import {awardsPanel, prizesPanel, RECORD_TABS, statsPanel} from './records-panels.ts';
import './records-dialog.css';

let lastTab = 0;
const FROM: Record<string, RecordsFrom> = {title: 'title', pause: 'pause', results: 'end', play: 'play'};

export function recordsDialog(ctx: ScreenCtx, arg?: unknown): ScreenInstance {
  const {doc, view, records} = ctx;
  const f = dialogFrame(doc, {id: 'records', eyebrow: RECORDS_TEXT.eyebrow, title: RECORDS_TEXT.heading, width: 960,
    back: () => ctx.pop(), cls: 'records-dlg'});
  const base = {root: f.root, label: f.label, back: () => ctx.pop(), primary: () => ctx.pop()};
  if (!records) {
    f.body.append(h(doc, 'p', {text: 'Player records are not available on this copy of the show.'}));
    return base;
  }
  const from = FROM[(arg as {from?: string} | undefined)?.from ?? 'title'] ?? 'title';
  const guest = view.coopRole?.() === 'guest';
  const panels = RECORD_TABS.map(() => h(doc, 'section', {class: 'rec-panel'}));
  const art = ctx.showArt?.();
  const board = new BoardPanel(doc, records), account = new AccountPanel(doc, records, () => render());
  (panels[3] as HTMLElement).append(board.root);
  (panels[4] as HTMLElement).append(account.root);
  const status = h(doc, 'p', {class: 'rec-status', role: 'status'});
  const tabs = menuTabs(doc, RECORD_TABS.map((t, i) => ({id: t.id, label: t.label, panel: panels[i] as HTMLElement})),
    'Player records sections', f.body, i => { lastTab = i; if (i === 3) board.load(); }, lastTab);
  f.header.after(tabs.nav);
  f.body.append(...panels);
  f.footer.append(status);
  let sig = '';
  const render = () => {
    const v: RecordsScreen = records.screen(from, guest);
    setText(f.note, v.account.identity);
    f.note.hidden = false;
    setText(status, `${v.account.status}${v.footnote ? ` ${v.footnote}` : ''}`);
    status.classList.toggle('error', v.account.error);
    const accountTab = tabs.nav.children[4] as HTMLElement;
    accountTab.title = v.accountTabTitle;
    accountTab.classList.toggle('needs-attention', v.attention);
    account.update(v.account);
    const next = JSON.stringify([v.hero, v.groups, v.prizes, v.awards]);
    if (next === sig) return;
    sig = next;
    (panels[0] as HTMLElement).replaceChildren(...statsPanel(doc, v));
    (panels[1] as HTMLElement).replaceChildren(...prizesPanel(doc, v, art));
    (panels[2] as HTMLElement).replaceChildren(...awardsPanel(doc, v));
  };
  render();
  if (tabs.selected() === 3) board.load();
  const unsubscribe = records.subscribe(render);
  void records.sync().catch(() => undefined);
  return {...base, focus: () => f.backButton, dispose: unsubscribe};
}
