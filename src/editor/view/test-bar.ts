// The room test's bar over the arena: live numbers, pause and frame stepping, back to the editor, restart. It sits in
// the page's tab order after the game canvas. The end-of-test panel is the editor screen's own card.
import {edButton, edEl, edText} from './editor-dom.ts';
import './test-bar.css';

export interface EditorTestBarState {
  mode: string;                      // the app mode ('play', 'paused', ...)
  watch: boolean; time: number; active: number; spawned: number; queued: number;
}

export interface EditorTestBarActions {
  pause(): void; resume(): void; frame(): void; second(): void; edit(): void; restart(): void; end(): void;
}

export class EditorTestBar {
  readonly root: HTMLElement;
  private readonly stats: HTMLElement;
  private readonly pause: HTMLButtonElement;
  private readonly steps: HTMLButtonElement[];

  constructor(doc: Document, parent: HTMLElement, act: EditorTestBarActions) {
    this.stats = edEl(doc, 'span', {id: 'reTestStats', class: 're-test-stats'});
    this.pause = edButton(doc, 'Pause', {id: 'reTestPause'});
    const frame = edButton(doc, '+1 frame', {id: 'reTestFrame', title: 'Advance the paused test by one frame'});
    const second = edButton(doc, '+1 second', {id: 'reTestSecond',
      title: 'Advance the paused test by one second of game time'});
    this.steps = [frame, second];
    this.root = edEl(doc, 'div', {id: 'reTestBar', class: 're-test-bar', role: 'region', 'aria-label': 'Room test',
      hidden: true}, this.stats,
    edEl(doc, 'div', {class: 're-test-tools'}, this.pause, frame, second,
      edButton(doc, 'Edit room', {id: 'reTestEdit'}),
      edButton(doc, 'Restart', {id: 'reTestRestart'}), edButton(doc, 'End test + edit', {id: 'reTestEnd'})));
    this.pause.addEventListener('click', () => (this.pause.dataset.paused === 'true' ? act.resume() : act.pause()));
    frame.addEventListener('click', () => act.frame());
    second.addEventListener('click', () => act.second());
    const on = (id: string, run: () => void) => this.root.querySelector(`#${id}`)?.addEventListener('click', run);
    on('reTestEdit', () => act.edit());
    on('reTestRestart', () => act.restart());
    on('reTestEnd', () => act.end());
    parent.append(this.root);
  }

  // null hides the bar (no test, or a screen covers the game).
  show(st: EditorTestBarState | null): void {
    const visible = !!st && (st.mode === 'play' || st.mode === 'paused');
    if (this.root.hidden === visible) this.root.hidden = !visible;
    if (!st || !visible) return;
    const paused = st.mode === 'paused';
    edText(this.stats, `${st.watch ? 'WATCHING' : 'ROOM TEST'} · ${st.time.toFixed(1)}s · ${st.active} active · ` +
      `${st.spawned} spawned${st.queued ? ` · ${st.queued} queued` : ''}${paused ? ' · PAUSED' : ''}`);
    edText(this.pause, paused ? 'Resume' : 'Pause');
    this.pause.dataset.paused = String(paused);
    for (const b of this.steps) if (b.disabled === paused) b.disabled = !paused;
  }

  focusPause(): void { this.pause.focus({preventScroll: true}); }

  remove(): void { this.root.remove(); }
}
