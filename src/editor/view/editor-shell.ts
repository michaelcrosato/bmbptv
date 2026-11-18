// The editor screen's page: header, library toolbar, tabs with their panels, the preview column and the footer.
// render() rebuilds the forms (load, undo, new room); refresh() updates everything that follows from an edit without
// touching the field being typed in.
import {t, upper} from '../../lang/lang-api.ts';
import {selectDraftPlaced} from '../model/draft-edits.ts';
import {EDITOR_TABS, type EditorSession, type EditorTab} from '../model/editor-session.ts';
import {gameBlueprints} from '../model/game-blueprints.ts';
import {editorTabOfPath} from '../model/room-rules.ts';
import {edButton, edById, edEl, edFieldId, edText} from './editor-dom.ts';
import {markFieldControl, syncFieldControl, type EditorFieldControl} from './editor-fields.ts';
import {EditorLayoutPanel, type EditorLayoutChange} from './editor-layout.ts';
import {editorRoomPanel, editorRows, editorSharePanel, editorSpawningPanel} from './editor-panels.ts';
import {EditorPreview} from './editor-preview.ts';

const TAB_LABELS: Record<EditorTab, string> = {room: 'editor.tabs.room', layout: 'editor.tabs.layout',
  spawning: 'editor.tabs.spawning', share: 'editor.tabs.share'};

export class EditorShell {
  readonly root: HTMLElement;
  readonly layout: EditorLayoutPanel;
  readonly preview: EditorPreview;
  readonly s: EditorSession;
  jsonEdited = false;
  private readonly doc: Document;
  private readonly panels = {} as Record<EditorTab, HTMLElement>;
  private readonly library: HTMLSelectElement;
  private readonly notice: HTMLElement;

  constructor(doc: Document, s: EditorSession, onLayout: (what: EditorLayoutChange) => void) {
    this.doc = doc;
    this.s = s;
    this.layout = new EditorLayoutPanel(doc, s, onLayout);
    this.preview = new EditorPreview(doc);
    this.library = edEl(doc, 'select', {id: 'reLibrary'});
    this.notice = edEl(doc, 'div', {class: 're-library-notice', id: 'reLibraryNotice'});
    for (const tab of EDITOR_TABS) {
      this.panels[tab] = edEl(doc, 'section', {id: `rePanel-${tab}`, class: 're-panel', role: 'tabpanel',
        'aria-labelledby': `reTab-${tab}`, tabindex: -1});
    }
    this.panels.layout.append(this.layout.root);
    this.panels.share.append(editorSharePanel(doc));
    // tabindex -1: a click on plain text inside the editor keeps focus (and so its shortcuts) in the editor.
    this.root = edEl(doc, 'section', {class: 're-shell', id: 'roomEditor', tabindex: -1}, this.header(), this.toolbar(),
      edEl(doc, 'div', {class: 're-scroll'}, edEl(doc, 'div', {class: 're-workspace'}, this.form(), this.preview.root)),
      this.footer());
  }

  private header(): HTMLElement {
    const d = this.doc;
    return edEl(d, 'header', {class: 're-head'},
      edEl(d, 'div', {}, edEl(d, 'p', {class: 're-eyebrow'}, upper(t('editor.eyebrow'))),
        edEl(d, 'h2', {id: 'reHeading'}, upper(t('editor.title'))),
        edEl(d, 'p', {class: 're-subtitle'}, t('editor.subtitle')),
        edEl(d, 'p', {class: 're-subtitle re-pointer', id: 'rePointerNote'}, t('editor.pointer_note'))),
      edButton(d, t('menu.back'), {id: 'reClose', 'aria-label': t('menu.back_spoken')}));
  }

  private toolbar(): HTMLElement {
    const d = this.doc;
    return edEl(d, 'div', {class: 're-toolbar'},
      edEl(d, 'label', {class: 're-library', for: 'reLibrary'}, upper(t('editor.library'))), this.library,
      edButton(d, t('editor.new_room'), {id: 'reNew'}), edButton(d, t('editor.duplicate'), {id: 'reDuplicate'}),
      edButton(d, t('editor.delete'), {id: 'reDelete'}), this.notice);
  }

  private form(): HTMLElement {
    const d = this.doc;
    const tabs = edEl(d, 'div', {class: 're-tabs', role: 'tablist', 'aria-label': t('editor.sections')},
      ...EDITOR_TABS.map(tab => edButton(d, t(TAB_LABELS[tab]), {id: `reTab-${tab}`, role: 'tab', 'data-tab': tab,
        'aria-controls': `rePanel-${tab}`})));
    const history = edEl(d, 'div', {class: 're-history-controls'},
      edButton(d, t('editor.undo'), {id: 'reUndo', disabled: true, 'aria-label': t('editor.undo_spoken')}),
      edButton(d, t('editor.redo'), {id: 'reRedo', disabled: true, 'aria-label': t('editor.redo_spoken')}),
      edEl(d, 'small', {}, t('editor.shortcuts')));
    return edEl(d, 'div', {class: 're-form', id: 'reForm'}, tabs, history, ...EDITOR_TABS.map(t => this.panels[t]));
  }

  private footer(): HTMLElement {
    const d = this.doc;
    return edEl(d, 'footer', {class: 're-foot'},
      edEl(d, 'div', {class: 're-messages'}, edEl(d, 'span', {id: 'reDirty', class: 're-dirty'}),
        edEl(d, 'div', {id: 'reStatus', role: 'status'}),
        edEl(d, 'div', {class: 're-validation-line'}, edEl(d, 'span', {id: 'reValidation', role: 'status'}),
          edButton(d, t('editor.show_issue'), {id: 'reShowIssue', class: 're-link', hidden: true}))),
      edEl(d, 'div', {class: 're-actions'}, edButton(d, t('editor.export'), {id: 'reExport'}),
        edButton(d, t('editor.save'), {id: 'reSave'}), edButton(d, t('editor.watch'), {id: 'reWatch'}),
        edButton(d, t('editor.play'), {id: 'rePlay', class: 're-primary'})));
  }

  // Rebuild every form from the draft, keeping focus on the same control when it still exists (else on `fallback`).
  render(fallback?: string): void {
    const active = this.doc.activeElement, focus = active?.id, r = this.s.draft;
    const inside = !active || active === this.doc.body || this.root.contains(active);
    this.renderLibrary();
    this.panels.room.replaceChildren(editorRoomPanel(this.doc, r));
    this.panels.spawning.replaceChildren(editorSpawningPanel(this.doc, r));
    this.renderRows();
    this.layout.cancelDrag();
    this.layout.renderSelection();
    this.setTab(this.s.tab);
    if (!this.jsonEdited) this.fillJson();
    this.refresh();
    if (inside) this.restoreFocus(focus, fallback);
  }

  // Focus the control with this id if it can take focus, else the first fallback that can, else the editor itself, so
  // a rebuilt or disabled button never leaves the keyboard (and the editor's shortcuts) on the page body.
  restoreFocus(id: string | undefined, ...fallbacks: (string | undefined)[]): void {
    for (const key of [id, ...fallbacks]) {
      const e = key ? edById<HTMLElement>(this.root, key) : null;
      if (e && !(e as HTMLButtonElement).disabled && e.getClientRects().length > 0) {
        if (this.doc.activeElement !== e) e.focus({preventScroll: true});
        return;
      }
    }
    if (!this.root.contains(this.doc.activeElement)) this.root.focus({preventScroll: true});
  }

  renderRows(): void {
    for (const list of ['mix', 'overrides', 'waves'] as const) {
      this.root.querySelector(`[data-rows="${list}"]`)?.replaceChildren(...editorRows(this.doc, this.s.draft, list));
    }
  }

  fillJson(): void {
    const box = edById<HTMLTextAreaElement>(this.root, 'reJSON'), text = this.s.valid ? this.s.exportText() : null;
    if (box) box.value = text ?? '';
    this.jsonEdited = false;
  }

  private renderLibrary(): void {
    const d = this.doc, s = this.s, lib = s.library, opt = (value: string, label: string, disabled = false) =>
      edEl(d, 'option', {value, disabled}, label);
    const groups = [edEl(d, 'optgroup', {label: t('editor.lib.game')}, ...gameBlueprints().map(b =>
      opt(b.room.id, b.secret ? t('editor.lib.secret', {room: b.room.name}) : b.room.name))),
    edEl(d, 'optgroup', {label: t('editor.lib.mine')}, ...lib.rooms.map(r => opt(r.id, r.name)))];
    if (lib.kept.length) {
      groups.push(edEl(d, 'optgroup', {label: t('editor.lib.kept')}, ...lib.kept.map((_, i) =>
        opt(`kept-${i}`, t('editor.lib.unreadable', {n: i + 1}), true))));
    }
    const known = gameBlueprints().some(b => b.room.id === s.selected) || !!lib.find(s.selected);
    if (!known) groups.push(opt(s.selected, t('editor.lib.draft', {room: s.draft.name})));
    this.library.replaceChildren(...groups);
    this.library.value = s.selected;
    this.notice.replaceChildren(...(lib.kept.length ? [edButton(d, t('editor.lib.download'), {id: 'reKeptDownload'}),
      edButton(d, t('editor.lib.remove'), {id: 'reKeptDrop'})] : []),
    ...(lib.locked === 'unreadable' ? [edButton(d, t('editor.lib.fresh'), {id: 'reStartFresh'})] : []));
  }

  setTab(tab: EditorTab, focus = false): void {
    const changed = this.s.tab !== tab;
    this.s.tab = tab;
    this.root.classList.toggle('re-layout-open', tab === 'layout');
    if (changed) { const sc = this.root.querySelector('.re-scroll'); if (sc) sc.scrollTop = 0; }
    // The room JSON box shows the room as it is now, unless the player is pasting into it.
    if (changed && tab === 'share' && !this.jsonEdited) this.fillJson();
    for (const t of EDITOR_TABS) {
      const b = edById<HTMLButtonElement>(this.root, `reTab-${t}`);
      if (b) { b.setAttribute('aria-selected', String(t === tab)); b.tabIndex = t === tab ? 0 : -1; }
      if (focus && t === tab) b?.focus();
      this.panels[t].hidden = t !== tab;
    }
    if (changed) this.drawVisible();
  }

  // The Layout tab shows the canvas; the others show the preview column. Only the visible one is redrawn.
  private drawVisible(): void {
    const s = this.s;
    if (s.tab === 'layout') { this.layout.update(s.valid); return; }
    this.preview.update(s.draft);
    this.preview.showTest(s.lastTest);
  }

  // After any edit: validation marks, buttons, mode sections, limits, preview and the layout canvas.
  refresh(): void {
    const s = this.s, r = s.draft, focused = this.doc.activeElement;
    const messages = new Map(s.issues.map(i => [i.path, i.message] as const));
    for (const c of this.root.querySelectorAll<EditorFieldControl>('[data-path]')) {
      syncFieldControl(c, r, focused);
      markFieldControl(c, messages.get(c.dataset.path ?? '') ?? '');
    }
    for (const e of this.root.querySelectorAll<HTMLElement>('[data-modes]')) {
      e.hidden = !(e.dataset.modes ?? '').split(' ').includes(r.mode);
    }
    this.enable('re-hazardInterval', r.hazard !== 'none');
    this.enable('re-supplyInterval', r.supplies);
    for (const id of ['reSave', 'rePlay', 'reWatch', 'reExport']) this.enable(id, s.valid);
    this.enable('reUndo', s.history.canUndo);
    this.enable('reRedo', s.history.canRedo);
    this.enable('reDelete', s.isSaved());
    edText(edById(this.root, 'reSave'), t(s.isGameRoom() ? 'editor.save_copy' : 'editor.save'));
    edText(edById(this.root, 'reDirty'), s.marker());
    this.showStatus();
    this.drawVisible();
  }

  showStatus(): void {
    const s = this.s, first = s.issues[0];
    edText(edById(this.root, 'reStatus'), s.status);
    const message = !first ? '' : s.issues.length > 1 ?
      t('editor.more_issues', {issue: first.message, count: s.issues.length - 1}) : first.message;
    edText(edById(this.root, 'reValidation'), message);
    const show = edById<HTMLButtonElement>(this.root, 'reShowIssue');
    if (show) show.hidden = !first;
  }

  focusField(path: string): void { edById<HTMLElement>(this.root, edFieldId(path))?.focus(); }

  // Go to the field of the first problem: its tab, open its section, focus it.
  showIssue(): void {
    const issue = this.s.issues[0];
    if (!issue) return;
    const [list, index] = issue.path.split('.');
    if (list === 'initialEnemies') {
      selectDraftPlaced(this.s, Number(index));
      this.layout.renderSelection();
      this.refresh();
    }
    this.setTab(editorTabOfPath(issue.path));
    const target = edById<HTMLElement>(this.root, edFieldId(issue.path)) ??
      this.root.querySelector<HTMLElement>(`[data-row-add="${list}"]`);
    target?.closest('details')?.setAttribute('open', '');
    (target ?? this.panels[this.s.tab]).focus({preventScroll: false});
  }

  private enable(id: string, on: boolean): void {
    const e = edById<HTMLButtonElement | HTMLInputElement>(this.root, id);
    if (e && e.disabled === on) e.disabled = !on;
  }
}
