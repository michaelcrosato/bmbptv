// Player records: stats, the prize shelf and achievements, in tabs, kept on this device. It follows the records
// service while open (another tab's save redraws it). The footer says whether the records save, and offers a fresh
// start when the saved ones cannot be read.
import {t} from '../../../lang/lang-api.ts';
import type {RecordsFrom, RecordsScreen} from '../../../records/records-api.ts';
import {dialogFrame, menuTabs} from '../../kit/dialog-frame.ts';
import {h, setHidden, setText, uiButton} from '../../kit/ui-dom.ts';
import type {ScreenCtx, ScreenInstance} from '../../ui-api.ts';
import {awardsPanel, prizesPanel, recordTabs, statsPanel} from './records-panels.ts';
import './records-dialog.css';

let lastTab = 0;
// Where the records were opened from, by screen id.
const FROM: Record<string, RecordsFrom> = {title: 'title', pause: 'pause', results: 'end', play: 'play'}; // lines-ok

export function recordsDialog(ctx: ScreenCtx, arg?: unknown): ScreenInstance {
  const {doc, view, records} = ctx;
  const f = dialogFrame(doc, {id: 'records', eyebrow: t('records.eyebrow'), title: t('records.heading'), width: 960,
    back: () => ctx.pop(), cls: 'records-dlg'});
  const base = {root: f.root, label: f.label, back: () => ctx.pop(), primary: () => ctx.pop()};
  if (!records) {
    f.body.append(h(doc, 'p', {text: t('records.unavailable')}));
    return base;
  }
  const from = FROM[(arg as {from?: string} | undefined)?.from ?? 'title'] ?? 'title';
  const guest = view.coopRole?.() === 'guest';
  const tabList = recordTabs(), panels = tabList.map(() => h(doc, 'section', {class: 'rec-panel'}));
  const art = ctx.showArt?.();
  const status = h(doc, 'p', {class: 'rec-status', role: 'status'});
  const fresh = uiButton(doc, t('records.buttons.start_fresh'), () => { records.startFresh(); render(); },
    {class: 'secondary', id: 'recStartFresh'});
  const tabs = menuTabs(doc, tabList.map((tab, i) => ({id: tab.id, label: tab.label, panel: panels[i] as HTMLElement})),
    t('records.sections'), f.body, i => { lastTab = i; }, lastTab);
  f.header.after(tabs.nav);
  f.body.append(...panels);
  f.footer.append(status, fresh);
  let sig = '';
  const render = () => {
    const v: RecordsScreen = records.screen(from, guest);
    setText(f.note, t('records.identity_local'));
    f.note.hidden = false;
    setText(status, `${v.save.status}${v.footnote ? ` ${v.footnote}` : ''}`);
    status.classList.toggle('error', v.save.error);
    setHidden(fresh, !v.save.startFresh);
    const next = JSON.stringify([v.hero, v.groups, v.prizes, v.awards]);
    if (next === sig) return;
    sig = next;
    (panels[0] as HTMLElement).replaceChildren(...statsPanel(doc, v));
    (panels[1] as HTMLElement).replaceChildren(...prizesPanel(doc, v, art));
    (panels[2] as HTMLElement).replaceChildren(...awardsPanel(doc, v));
  };
  render();
  const unsubscribe = records.subscribe(render);
  return {...base, focus: () => f.backButton, dispose: unsubscribe};
}
