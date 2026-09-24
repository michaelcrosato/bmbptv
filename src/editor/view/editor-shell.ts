// The editor screen's page: header, library toolbar, tabs with their panels, the preview column and the footer.
// render() rebuilds the forms (load, undo, new room); refresh() updates everything that follows from an edit without
// touching the field being typed in.
import {selectDraftPlaced} from '../model/draft-edits.ts';
import {EDITOR_TABS, type EditorSession, type EditorTab} from '../model/editor-session.ts';
import {gameBlueprints} from '../model/game-blueprints.ts';
import {editorTabOfPath} from '../model/room-rules.ts';
import {edButton, edById, edEl, edFieldId, edText} from './editor-dom.ts';
import {markFieldControl, syncFieldControl, type EditorFieldControl} from './editor-fields.ts';
import {EditorLayoutPanel, type EditorLayoutChange} from './editor-layout.ts';
import {editorRoomPanel, editorRows, editorSharePanel, editorSpawningPanel} from './editor-panels.ts';
import {EditorPreview} from './editor-preview.ts';

const TAB_LABELS: Record<EditorTab, string> = {room: 'Room', layout: 'Layout', spawning: 'Spawning',
  share: 'Import / export'};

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
      edEl(d, 'div', {}, edEl(d, 'p', {class: 're-eyebrow'}, 'BMBP / BUILD + PLAY'),
        edEl(d, 'h2', {id: 'reHeading'}, 'ROOM EDITOR'),
        edEl(d, 'p', {class: 're-subtitle'}, 'Create rooms. Tune enemy arrivals. Play, watch, and refine.')),
      edButton(d, '← Back', {id: 'reClose', 'aria-label': 'Back'}));
  }

  private toolbar(): HTMLElement {
    const d = this.doc;
    return edEl(d, 'div', {class: 're-toolbar'},
      edEl(d, 'label', {class: 're-library', for: 'reLibrary'}, 'ROOM LIBRARY'), this.library,
      edButton(d, 'New room', {id: 'reNew'}), edButton(d, 'Duplicate', {id: 'reDuplicate'}),
      edButton(d, 'Delete', {id: 'reDelete'}), this.notice);
  }

  private form(): HTMLElement {
    const d = this.doc;
    const tabs = edEl(d, 'div', {class: 're-tabs', role: 'tablist', 'aria-label': 'Room editor sections'},
      ...EDITOR_TABS.map(tab => edButton(d, TAB_LABELS[tab], {id: `reTab-${tab}`, role: 'tab', 'data-tab': tab,
        'aria-controls': `rePanel-${tab}`})));
    const history = edEl(d, 'div', {class: 're-history-controls'},
      edButton(d, '↶ Undo', {id: 'reUndo', disabled: true, 'aria-label': 'Undo'}),
      edButton(d, '↷ Redo', {id: 'reRedo', disabled: true, 'aria-label': 'Redo'}),
      edEl(d, 'small', {}, 'Ctrl/Cmd+Z · Shift+Z to redo · Ctrl/Cmd+S to save'));
    return edEl(d, 'div', {class: 're-form', id: 'reForm'}, tabs, history, ...EDITOR_TABS.map(t => this.panels[t]));
  }

  private footer(): HTMLElement {
    const d = this.doc;
    return edEl(d, 'footer', {class: 're-foot'},
      edEl(d, 'div', {class: 're-messages'}, edEl(d, 'span', {id: 'reDirty', class: 're-dirty'}),
        edEl(d, 'div', {id: 'reStatus', role: 'status'}),
        edEl(d, 'div', {class: 're-validation-line'}, edEl(d, 'span', {id: 'reValidation', role: 'status'}),
          edButton(d, 'Show me', {id: 'reShowIssue', class: 're-link', hidden: true}))),
      edEl(d, 'div', {class: 're-actions'}, edButton(d, 'Export', {id: 'reExport'}),
        edButton(d, 'Save room', {id: 'reSave'}),
        edButton(d, 'Watch spawns', {id: 'reWatch'}), edButton(d, 'Play room', {id: 'rePlay', class: 're-primary'})));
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
    const groups = [edEl(d, 'optgroup', {label: 'Game rooms'}, ...gameBlueprints().map(b =>
      opt(b.room.id, `${b.room.name}${b.secret ? ' · Secret' : ''}`))),
    edEl(d, 'optgroup', {label: 'My saved rooms'}, ...lib.rooms.map(r => opt(r.id, r.name)))];
    if (lib.kept.length) {
      groups.push(edEl(d, 'optgroup', {label: 'Could not load'}, ...lib.kept.map((_, i) =>
        opt(`kept-${i}`, `Unreadable saved room ${i + 1}`, true))));
    }
    const known = gameBlueprints().some(b => b.room.id === s.selected) || !!lib.find(s.selected);
    if (!known) groups.push(opt(s.selected, `${s.draft.name} · Draft`));
    this.library.replaceChildren(...groups);
    this.library.value = s.selected;
    this.notice.replaceChildren(...(lib.kept.length ? [edButton(d, 'Download unreadable rooms', {id: 'reKeptDownload'}),
      edButton(d, 'Remove them', {id: 'reKeptDrop'})] : []),
    ...(lib.locked === 'unreadable' ? [edButton(d, 'Start a new library', {id: 'reStartFresh'})] : []));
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
    edText(edById(this.root, 'reSave'), s.isGameRoom() ? 'Save a copy' : 'Save room');
    edText(edById(this.root, 'reDirty'), s.marker());
    this.showStatus();
    this.drawVisible();
  }

  showStatus(): void {
    const s = this.s, first = s.issues[0];
    edText(edById(this.root, 'reStatus'), s.status);
    const more = s.issues.length > 1 ? ` (${s.issues.length - 1} more)` : '';
    edText(edById(this.root, 'reValidation'), first ? first.message + more : '');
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
