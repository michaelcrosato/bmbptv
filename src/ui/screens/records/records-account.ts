// The records screen's live panels: the leaderboard (fetched when shown) and the account (sign-in, sync status,
// arcade name). Their elements stay put between refreshes, so a name being typed is never replaced.
import {RECORDS_TEXT, type AccountView, type BoardMode, type BoardView,
  type Records} from '../../../records/records-api.ts';
import {h, setHidden, setText, uiButton} from '../../kit/ui-dom.ts';

const T = RECORDS_TEXT;

export class BoardPanel {
  readonly root: HTMLElement;
  private readonly doc: Document;
  private readonly records: Records;
  private readonly mode: HTMLSelectElement;
  private readonly note: HTMLElement;
  private readonly status: HTMLElement;
  private readonly who: HTMLElement;
  private readonly rows: HTMLElement;
  private readonly join: HTMLButtonElement;
  private request = 0;

  constructor(doc: Document, records: Records) {
    this.doc = doc;
    this.records = records;
    this.mode = h(doc, 'select', {id: 'recBoardMode'}, h(doc, 'option', {value: 'solo', text: T.board.solo}),
      h(doc, 'option', {value: 'coop', text: T.board.coop}));
    this.mode.addEventListener('change', () => this.load());
    this.note = h(doc, 'p', {class: 'dlg-small'});
    this.status = h(doc, 'p', {class: 'rec-board-status', role: 'status'});
    this.who = h(doc, 'th', {scope: 'col', text: T.board.contestant});
    this.rows = h(doc, 'tbody');
    this.join = uiButton(doc, T.buttons.join, () => { void records.joinBoard().then(() => this.load()); },
      {class: 'secondary', id: 'recBoardJoin'});
    const table = h(doc, 'table', {class: 'rec-table'}, h(doc, 'thead', {}, h(doc, 'tr', {},
      h(doc, 'th', {scope: 'col', text: T.board.rank}), this.who, h(doc, 'th', {scope: 'col', text: T.board.best}))),
    this.rows);
    this.root = h(doc, 'section', {}, h(doc, 'div', {class: 'rec-board-tools'},
      h(doc, 'label', {for: 'recBoardMode', text: T.board.label}), this.mode,
      uiButton(doc, T.buttons.refresh, () => this.load(), {class: 'secondary', id: 'recBoardRefresh'}), this.join),
    this.note, this.status, table);
  }

  load(): void {
    const id = ++this.request, mode = this.mode.value as BoardMode;
    setText(this.status, T.board.loading);
    void this.records.board(mode).then(v => { if (id === this.request) this.show(v); },
      () => { if (id === this.request) setText(this.status, T.board.error); });
  }

  private show(v: BoardView): void {
    setText(this.who, v.who);
    setText(this.note, v.note);
    setText(this.status, v.status);
    setHidden(this.join, !v.join);
    this.rows.replaceChildren(...v.rows.map(r => h(this.doc, 'tr', {class: r.me ? 'rec-me' : ''},
      h(this.doc, 'td', {text: r.rank}), h(this.doc, 'td', {text: r.name}), h(this.doc, 'td', {text: r.score}))));
  }
}

export class AccountPanel {
  readonly root: HTMLElement;
  private readonly el: Record<'privacy' | 'unsaved', HTMLElement>;
  private readonly buttons: Record<'google' | 'signOut' | 'retry' | 'fresh', HTMLButtonElement>;
  private readonly form: HTMLFormElement;
  private readonly name: HTMLInputElement;
  private readonly listed: HTMLInputElement;

  constructor(doc: Document, records: Records, refresh: () => void) {
    const run = (p: Promise<void>) => { void p.finally(refresh); };
    this.el = {privacy: h(doc, 'p', {class: 'dlg-small'}), unsaved: h(doc, 'p', {class: 'dlg-small',
      text: T.profileUnsaved})};
    this.buttons = {
      google: uiButton(doc, T.buttons.google, () => run(records.signIn()), {class: 'primary', id: 'recSignIn'}),
      signOut: uiButton(doc, T.buttons.signOut, () => run(records.signOut()), {class: 'secondary', id: 'recSignOut'}),
      retry: uiButton(doc, T.buttons.retry, () => run(records.retry()), {class: 'secondary', id: 'recRetry'}),
      fresh: uiButton(doc, T.buttons.startFresh, () => { records.startFresh(); refresh(); }, {class: 'secondary'}),
    };
    this.name = h(doc, 'input', {id: 'recName', maxlength: 20, autocomplete: 'nickname', spellcheck: 'false'});
    this.listed = h(doc, 'input', {type: 'checkbox', id: 'recListed'});
    this.form = h(doc, 'form', {class: 'rec-profile'}, h(doc, 'label', {for: 'recName', text: T.profileName}),
      this.name,
      h(doc, 'label', {class: 'rec-check'}, this.listed, T.profileListed), this.el.unsaved,
      h(doc, 'button', {type: 'submit', class: 'secondary', text: T.buttons.save}));
    this.form.addEventListener('submit', e => { e.preventDefault(); run(records.saveProfile(this.name.value.trim(),
      this.listed.checked)); });
    const links = h(doc, 'nav', {class: 'rec-links', 'aria-label': 'Records policies'},
      h(doc, 'a', {href: 'privacy.html', target: '_blank', rel: 'noopener', text: T.buttons.privacy}),
      h(doc, 'a', {href: 'privacy.html#terms', target: '_blank', rel: 'noopener', text: T.buttons.terms}));
    this.root = h(doc, 'section', {class: 'rec-account'},
      h(doc, 'h3', {class: 'dlg-panel-title', text: T.accountTitle}),
      this.el.privacy, h(doc, 'div', {class: 'dlg-actions'}, ...Object.values(this.buttons)),
      this.form, links);
  }

  update(a: AccountView): void {
    setText(this.el.privacy, a.privacy);
    const b = this.buttons;
    setHidden(b.google, a.signedIn || a.cloud === 'offline' || a.cloud === 'disabled');
    b.google.disabled = !a.canSignIn || a.busy;
    setHidden(b.signOut, !a.signedIn);
    b.signOut.disabled = a.busy;
    setHidden(b.retry, !a.retry);
    setHidden(b.fresh, !a.startFresh);
    setHidden(this.form, !a.profile);
    if (a.profile) {
      const doc = this.form.ownerDocument;
      if (doc.activeElement !== this.name && this.name.value !== a.profile.name) this.name.value = a.profile.name;
      if (doc.activeElement !== this.listed) this.listed.checked = a.profile.listed;
      setHidden(this.el.unsaved, a.profile.saved);
    }
  }
}
