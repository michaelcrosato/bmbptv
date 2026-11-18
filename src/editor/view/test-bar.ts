// The room test's bar over the arena: live numbers, pause and frame stepping, back to the editor, restart. It sits in
// the page's tab order after the game canvas. The end-of-test panel is the editor screen's own card.
import {t, upper} from '../../lang/lang-api.ts';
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
    this.pause = edButton(doc, t('editor.test.pause'), {id: 'reTestPause'});
    const frame = edButton(doc, t('editor.test.frame'), {id: 'reTestFrame', title: t('editor.test.frame_tip')});
    const second = edButton(doc, t('editor.test.second'), {id: 'reTestSecond', title: t('editor.test.second_tip')});
    this.steps = [frame, second];
    this.root = edEl(doc, 'div', {id: 'reTestBar', class: 're-test-bar', role: 'region',
      'aria-label': t('editor.test.region'), hidden: true}, this.stats,
    edEl(doc, 'div', {class: 're-test-tools'}, this.pause, frame, second,
      edButton(doc, t('editor.test.edit'), {id: 'reTestEdit'}),
      edButton(doc, t('editor.test.restart'), {id: 'reTestRestart'}),
      edButton(doc, t('editor.test.end'), {id: 'reTestEnd'})));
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
    let stats = t('editor.test.stats', {mode: upper(t(st.watch ? 'editor.test.watching' : 'editor.test.testing')),
      seconds: st.time.toFixed(1), active: st.active, spawned: st.spawned});
    if (st.queued) stats = t('editor.test.queued', {stats, queued: st.queued});
    if (paused) stats = t('editor.test.paused', {stats});
    edText(this.stats, stats);
    edText(this.pause, t(paused ? 'editor.test.resume' : 'editor.test.pause'));
    this.pause.dataset.paused = String(paused);
    for (const b of this.steps) if (b.disabled === paused) b.disabled = !paused;
  }

  focusPause(): void { this.pause.focus({preventScroll: true}); }

  remove(): void { this.root.remove(); }
}
