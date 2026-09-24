// The room editor: its screen on the UI's overlay stack, the session that outlives it (until the page reloads), and
// room tests. The app hands it an EditorHost (app/editor-link.ts), the only way it touches the game.
import type {AppMode, ConfirmArgs, ScreenCtx, ScreenInstance} from '../ui/ui-api.ts';
import type {EditorHost} from './editor-api.ts';
import {runAtStake} from './editor-test-run.ts';
import {EditorSession, type EditorLastTest} from './model/editor-session.ts';
import {isBlueprintId} from './model/game-blueprints.ts';
import {finiteEditorRoom} from './model/room-shape.ts';
import {EditorRoomTest} from './room-test.ts';
import {edById} from './view/editor-dom.ts';
import {EditorEvents, type EditorActions} from './view/editor-events.ts';
import {EditorShell} from './view/editor-shell.ts';
import './view/editor.css';

function newRoomId(): string {
  const c = globalThis.crypto;
  if (c?.randomUUID) return `room-${c.randomUUID()}`;
  return `room-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`;
}

export class RoomEditor {
  readonly test: EditorRoomTest;
  private readonly host: EditorHost;
  private session: EditorSession | null = null;
  private shell: EditorShell | null = null;
  private ctx: ScreenCtx | null = null;
  private prevMode: AppMode = 'title';
  private pendingStatus = '';
  private pendingLast: EditorLastTest | null = null;

  constructor(host: EditorHost) {
    this.host = host;
    this.test = new EditorRoomTest(host, {open: status => this.open(status), setLast: last => this.setLast(last)});
    host.ui.register('editor', ctx => this.screen(ctx));
  }

  active(): boolean { return !!this.ctx; }

  open(status = ''): void {
    if (!this.host.solo()) { this.host.ui.say('Room editing is available outside online co-op.'); return; }
    if (this.ctx) return;
    // From a finished test's results: end the test and edit over the title screen, as "End test" does.
    if (this.test.active() && this.host.mode() === 'ended') { this.test.returnToEditor(); return; }
    this.test.snapshot();
    const mode = this.host.mode();
    this.prevMode = mode === 'editor' ? 'title' : mode;
    this.pendingStatus = status;
    this.host.quiet();
    this.host.setMode('editor');
    this.host.ui.open('editor');
    this.test.sync();
  }

  // Back: return to the screen (and mode) the editor was opened from; a paused test plays on.
  close(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    // A confirm on top of the editor closes first, so the screen the editor was opened from stays.
    for (let i = 0; i < 4 && this.host.ui.top() !== 'editor' && this.host.ui.top() !== null; i++) this.host.ui.back();
    if (this.host.ui.top() === 'editor') ctx.pop(); else this.host.ui.close();
    this.ctx = null;
    this.host.setMode(this.prevMode);
    // Back over a running test (no screen left): the game, or the test bar's Resume when the test is paused.
    if (this.host.ui.top() === null && (this.prevMode === 'play' || this.prevMode === 'paused')) this.test.backToTest();
  }

  frame(): void { this.test.frame(); }

  private setLast(last: EditorLastTest): void {
    if (this.session) this.session.lastTest = last; else this.pendingLast = last;
  }

  private sessionFor(): EditorSession {
    if (!this.session) {
      const current = this.host.world()?.circuit.current ?? 'money';
      this.session = new EditorSession({store: this.host.store, newId: newRoomId, now: () => performance.now()},
        isBlueprintId(current) ? current : 'money');
      if (this.pendingLast) this.session.lastTest = this.pendingLast;
    } else {
      this.session.library.refresh();
      if (!this.session.status) this.session.status = this.session.library.notice();
    }
    if (this.pendingStatus) this.session.status = this.pendingStatus;
    this.pendingStatus = '';
    return this.session;
  }

  private screen(ctx: ScreenCtx): ScreenInstance {
    const s = this.sessionFor();
    let events: EditorEvents | null = null;
    const shell = new EditorShell(ctx.doc, s, what => {
      if (what === 'selection') events?.layoutChanged(); else shell.refresh();
    });
    events = new EditorEvents(shell, this.actions());
    shell.render();
    this.shell = shell;
    this.ctx = ctx;
    return {root: shell.root, label: 'reHeading', focus: () => edById<HTMLElement>(shell.root, 'reClose'),
      back: () => this.close(), dispose: () => { if (this.ctx === ctx) this.ctx = null; this.shell = null; }};
  }

  private actions(): EditorActions {
    const doc = this.host.doc;
    return {
      back: () => this.close(),
      confirm: (title, copy, accept, run) =>
        this.host.ui.open('confirm', {title, copy, accept, run} satisfies ConfirmArgs),
      play: (watch, paused) => this.play(watch, paused),
      download: (name, text) => {
        const url = URL.createObjectURL(new Blob([text], {type: 'application/json'}));
        const a = doc.createElement('a');
        a.href = url;
        a.download = name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
      copy: async text => {
        try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
      },
    };
  }

  private play(watch: boolean, paused: boolean): void {
    const s = this.session, shell = this.shell;
    if (!s || !shell) return;
    s.check();
    const say = (text: string) => { s.status = text; shell.showStatus(); };
    if (!s.valid) { say(s.issues[0]?.message ?? ''); return; }
    if (!this.host.solo()) { say('Leave online co-op before starting a local room test.'); return; }
    const room = finiteEditorRoom(s.draft), begin = () => this.test.start(room, watch, paused);
    if (!runAtStake(this.host.world())) { begin(); return; }
    this.host.ui.open('confirm', {title: 'START ROOM TEST?', accept: 'Start room test', run: begin,
      copy: 'This ends your current run and starts a local room test. Test scores and records are not saved.'});
  }
}
