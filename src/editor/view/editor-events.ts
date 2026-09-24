// What the editor screen does with clicks, field edits and keys. Confirms, tests, downloads and the clipboard go
// through EditorActions (the controller), so this file only ever changes the session and the page.
import {addDraftRow, addDraftFormation, draftPlacedAction, removeDraftRow, setDraftField, draftWaveAction,
  type DraftRowList} from '../model/draft-edits.ts';
import {EDITOR_LIMITS} from '../model/editor-tables.data.ts';
import type {EditorTab} from '../model/editor-session.ts';
import {keptRowsText, roomFileName} from '../model/room-files.ts';
import {edById} from './editor-dom.ts';
import {fieldControlValue, syncFieldControl, type EditorFieldControl} from './editor-fields.ts';
import type {EditorShell} from './editor-shell.ts';

export interface EditorActions {
  back(): void;
  confirm(title: string, copy: string, accept: string, run: () => void): void;
  play(watch: boolean, paused: boolean): void;
  download(name: string, text: string): void;
  copy(text: string): Promise<boolean>;
}

const isTyping = (t: EventTarget | null) => t instanceof Element &&
  !!t.closest('input:not([type=checkbox]):not([type=radio]), select, textarea, [contenteditable=true]');

export class EditorEvents {
  private readonly shell: EditorShell;
  private readonly act: EditorActions;

  constructor(shell: EditorShell, act: EditorActions) {
    this.shell = shell;
    this.act = act;
    const root = shell.root;
    root.addEventListener('input', e => this.field(e));
    root.addEventListener('change', e => this.change(e));
    root.addEventListener('focusout', e => this.left(e));
    root.addEventListener('click', e => this.click(e));
    root.addEventListener('keydown', e => this.key(e));
  }

  private get s() { return this.shell.s; }

  private field(e: Event): void {
    const t = e.target as EditorFieldControl;
    if (t.id === 'reJSON') { this.shell.jsonEdited = true; return; }
    const path = t.dataset?.path;
    // refresh() also shows a re-clamped position after a type change (the panel is not rebuilt: focus stays put).
    if (!path || !setDraftField(this.s, path, fieldControlValue(t))) return;
    this.shell.refresh();
  }

  // Focus left a control: the typing step ends, and a field shows the value as the room reads it ("NS" as "N, S").
  private left(e: FocusEvent): void {
    this.s.history.settle();
    const t = e.target as EditorFieldControl;
    if (t.dataset?.path) syncFieldControl(t, this.s.draft, null);
  }

  private change(e: Event): void {
    const t = e.target as HTMLInputElement | HTMLSelectElement;
    if (t.dataset?.brush) { this.shell.layout.brushChanged(t); return; }
    if (t.id === 'reLibrary') {
      const id = t.value;
      t.value = this.s.selected;
      this.discard(() => { this.s.load(id); this.shell.render(); });
      return;
    }
    if (t.id === 'reImportFile') { void this.importFile(t as HTMLInputElement); return; }
    this.field(e);
  }

  // Run now, or after "Discard edits" when the draft has unsaved changes.
  private discard(run: () => void): void {
    if (!this.s.dirty()) { run(); return; }
    this.act.confirm('DISCARD ROOM CHANGES?', 'Your unsaved edits will be replaced. Saved rooms stay in your library.',
      'Discard edits', run);
  }

  private click(e: Event): void {
    const t = e.target instanceof Element ? e.target.closest<HTMLElement>('button') : null;
    if (!t || !this.shell.root.contains(t)) return;
    const d = t.dataset, sh = this.shell;
    if (d.tab) { sh.setTab(d.tab as EditorTab); return; }
    if (d.placed) {
      draftPlacedAction(this.s, d.placed as 'clear' | 'remove' | 'duplicate');
      this.layoutChanged();
      return;
    }
    if (d.rowAdd || d.rowRemove || d.draftWaveAction) { this.rows(d); return; }
    this.button(t.id);
  }

  // Row buttons. The rows are rebuilt, so focus moves to the matching control of the changed row.
  private rows(d: DOMStringMap): void {
    const sh = this.shell, index = Number(d.index), focus: string[] = [];
    const add = d.rowAdd as DraftRowList | undefined, removeFrom = d.rowRemove as DraftRowList | undefined;
    if (add) {
      if (addDraftRow(this.s, add)) focus.push(`re-${add}-${(this.s.draft[add] as unknown[]).length - 1}-type`);
      focus.push(`re-${add}-add`);
    }
    if (removeFrom && removeDraftRow(this.s, removeFrom, index)) {
      focus.push(`re-${removeFrom}-${index}-remove`, `re-${removeFrom}-${index - 1}-remove`, `re-${removeFrom}-add`);
    }
    const act = d.draftWaveAction as 'duplicate' | 'up' | 'down' | undefined;
    if (act && draftWaveAction(this.s, index, act)) {
      const to = act === 'up' ? index - 1 : index + 1;
      focus.push(act === 'duplicate' ? `re-waves-${to}-type` : `re-waves-${to}-${act}`,
        `re-waves-${to}-${act === 'up' ? 'down' : 'up'}`);
    }
    sh.renderRows();
    sh.refresh();
    if (focus.length) sh.restoreFocus(undefined, ...focus);
  }

  private button(id: string): void {
    const s = this.s, sh = this.shell;
    const handlers: Record<string, () => void> = {
      reClose: () => this.act.back(),
      reNew: () => this.discard(() => { s.newRoom(); sh.render(); sh.setTab('room'); sh.focusField('name'); }),
      reDuplicate: () => { s.duplicate(); sh.render(); },
      reDelete: () => this.act.confirm('DELETE SAVED ROOM?', 'Delete this room from your device? Export it first ' +
        `if you want a backup.${s.dirty() ? ' Your unsaved edits to it are lost too.' : ''}`, 'Delete room',
      () => { s.remove(); sh.render('reLibrary'); }),
      reUndo: () => this.history(false), reRedo: () => this.history(true),
      reSave: () => this.save(), reExport: () => this.export(),
      rePlay: () => this.act.play(false, false), reWatch: () => this.act.play(true, false),
      reInspectStart: () => this.act.play(true, true),
      rePlaceCenter: () => { addDraftFormation(s); this.layoutChanged(); },
      reShowIssue: () => sh.showIssue(),
      reCopyJSON: () => { void this.copy(); },
      reImportJSON: () => this.importText(edById<HTMLTextAreaElement>(sh.root, 'reJSON')?.value ?? ''),
      reImportFileButton: () => edById<HTMLInputElement>(sh.root, 'reImportFile')?.click(),
      reKeptDownload: () => this.act.download('unreadable-rooms.json', keptRowsText(s.library.kept)),
      reKeptDrop: () => this.act.confirm('REMOVE UNREADABLE ROOMS?', 'These saved rooms could not be loaded. ' +
        'Download them first if you want to keep a copy.', 'Remove them', () => {
        s.status = s.library.dropKept().message; sh.render();
      }),
      reStartFresh: () => this.act.confirm('START A NEW ROOM LIBRARY?', 'Your saved rooms could not be read. ' +
        'They stay on this device as a backup, and the editor starts an empty library.', 'Start a new library',
      () => { s.status = s.library.startFresh().message; sh.render(); }),
    };
    handlers[id]?.();
  }

  // The selection or the starting layout changed: rebuild the selected enemy's panel, keeping focus in the editor.
  layoutChanged(): void {
    const focus = this.shell.root.ownerDocument.activeElement?.id;
    this.shell.layout.renderSelection();
    this.shell.refresh();
    this.shell.restoreFocus(focus, 'rePlacedList');
  }

  save(): void {
    this.s.save();
    this.shell.render();
  }

  private history(redo: boolean): void {
    if (!(redo ? this.s.redo() : this.s.undo())) return;
    // The button just used may now be disabled: then focus goes to the other history button.
    this.shell.render(redo ? 'reUndo' : 'reRedo');
  }

  private export(): void {
    const text = this.s.exportText();
    if (text) {
      const box = edById<HTMLTextAreaElement>(this.shell.root, 'reJSON');
      if (box) box.value = text;
      this.shell.jsonEdited = false;
      this.act.download(roomFileName(this.s.draft), text);
      this.s.status = 'Room exported. The file contains the complete setup.';
    }
    this.shell.showStatus();
  }

  private async copy(): Promise<void> {
    const text = this.s.exportText(), box = edById<HTMLTextAreaElement>(this.shell.root, 'reJSON');
    if (text && box) { box.value = text; this.shell.jsonEdited = false; }
    const ok = !!text && await this.act.copy(text);
    this.s.status = ok ? 'Room JSON copied.' : 'Use Export to download this room, or select and copy the JSON.';
    this.shell.showStatus();
  }

  private importText(raw: string): void {
    const room = this.s.parseImport(raw);
    if (!room) { this.shell.showStatus(); return; }
    this.discard(() => { this.s.useImport(room); this.shell.render(); this.shell.fillJson(); });
  }

  private async importFile(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (file.size > EDITOR_LIMITS.fileBytes) {
      this.s.status = 'Room files must be smaller than 250 KB.';
      this.shell.showStatus();
      return;
    }
    this.importText(await file.text());
  }

  // Shortcuts: Ctrl/Cmd+S anywhere; Ctrl/Cmd+Z, Y or Shift+Z outside text fields; the canvas keys on the canvas.
  private key(e: KeyboardEvent): void {
    if (e.altKey) return;
    const mod = e.ctrlKey || e.metaKey;
    const stop = () => { e.preventDefault(); e.stopPropagation(); };
    if (mod && e.code === 'KeyS') { stop(); if (!e.repeat) this.save(); return; }
    if (mod && !isTyping(e.target) && (e.code === 'KeyZ' || e.code === 'KeyY')) {
      stop();
      if (!e.repeat) this.history(e.code === 'KeyY' || e.shiftKey);
      return;
    }
    if (e.target === this.shell.layout.canvas && this.shell.layout.key(e)) stop();
  }
}
