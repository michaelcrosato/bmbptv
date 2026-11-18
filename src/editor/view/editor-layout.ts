// The Layout tab: the brush, the arena canvas where starting enemies are placed, selected, dragged and erased, the
// list of placed enemies and the selected enemy's exact fields. Pointer and canvas keys edit the session directly.
import {t} from '../../lang/lang-api.ts';
import {addDraftFormation, moveDraftPlaced, draftPlacedAction, selectDraftPlaced} from '../model/draft-edits.ts';
import {EDITOR_FORMATIONS, EDITOR_TOOLS} from '../model/editor-tables.data.ts';
import type {EditorSession} from '../model/editor-session.ts';
import {placedEnemyAt, layoutWarnings, layoutNudgeStep, type EditorBrush} from '../model/layout-tools.ts';
import {editorEnemyLabel} from '../model/room-shape.ts';
import {edButton, edEl, edOptions, edText, edSvg} from './editor-dom.ts';
import {roomField} from './editor-fields.ts';
import {drawRoomMap, roomMapPoint} from './editor-map.ts';
import {editorChoices, editorEnemyChoices} from './editor-panels.ts';

export type EditorLayoutChange = 'refresh' | 'selection';
interface Drag { id: number; start: {x: number; y: number}; x: number; y: number; key: string }
const ARROWS: Record<string, [number, number]> = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1],
  ArrowDown: [0, 1]};

export class EditorLayoutPanel {
  readonly root: HTMLElement;
  readonly canvas: SVGSVGElement;
  private readonly s: EditorSession;
  private readonly changed: (what: EditorLayoutChange) => void;
  private readonly count: HTMLElement;
  private readonly warning: HTMLElement;
  private readonly said: HTMLElement;
  private readonly list: HTMLSelectElement;
  private readonly selection: HTMLElement;
  private drag: Drag | null = null;
  private drags = 0;

  constructor(doc: Document, s: EditorSession, changed: (what: EditorLayoutChange) => void) {
    this.s = s;
    this.changed = changed;
    this.count = edEl(doc, 'span', {class: 're-badge', id: 'rePlacedCount'});
    this.canvas = edSvg(doc, 'svg', {id: 'reLayout', viewBox: '0 0 960 560', tabindex: 0, role: 'application',
      'aria-label': t('editor.layout.canvas'), 'aria-describedby': 'reLayoutHelp'}) as SVGSVGElement;
    this.warning = edEl(doc, 'p', {class: 're-layout-warning', id: 'reLayoutWarning', role: 'status'});
    this.said = edEl(doc, 'p', {class: 'sr-only', 'aria-live': 'polite'});
    this.list = edEl(doc, 'select', {id: 'rePlacedList'});
    this.selection = edEl(doc, 'div', {id: 'reSelectedFields'});
    const map = edEl(doc, 'div', {class: 're-layout-map'}, this.canvas,
      edEl(doc, 'p', {id: 'reLayoutHelp', class: 're-note'}, t('editor.layout.help')), this.warning, this.said);
    const controls = edEl(doc, 'div', {class: 're-layout-controls'}, this.brushControls(doc),
      edEl(doc, 'div', {class: 're-layout-actions'}, edButton(doc, t('editor.layout.center'), {id: 'rePlaceCenter'}),
        edButton(doc, t('editor.layout.clear'), {id: 'reClearLayout', 'data-placed': 'clear'}),
        edButton(doc, t('editor.layout.inspect'), {id: 'reInspectStart'})),
      edEl(doc, 'div', {class: 're-field'}, edEl(doc, 'label', {for: 'rePlacedList'}, t('editor.layout.select')),
        this.list),
      this.selection);
    this.root = edEl(doc, 'div', {},
      edEl(doc, 'div', {class: 're-layout-heading'}, edEl(doc, 'h3', {class: 're-section-title'},
        t('editor.layout.title')), this.count),
      edEl(doc, 'p', {class: 're-note'}, t('editor.layout.note')),
      edEl(doc, 'div', {class: 're-layout-columns'}, map, controls));
    this.listen();
  }

  private brushControls(doc: Document): HTMLElement {
    const b = this.s.brush;
    const pick = (id: string, key: keyof EditorBrush, label: string, choices: Record<string, string>) =>
      edEl(doc, 'div', {class: 're-field'}, edEl(doc, 'label', {for: id}, label),
        edEl(doc, 'select', {id, 'data-brush': key}, ...edOptions(doc, choices, String(b[key]))));
    const num = (id: string, key: keyof EditorBrush, label: string, min: number, max: number) =>
      edEl(doc, 'div', {class: 're-field'}, edEl(doc, 'label', {for: id}, label),
        edEl(doc, 'input', {id, type: 'number', min, max, step: 1, 'data-brush': key, value: String(b[key])}));
    const snap = edEl(doc, 'input', {id: 'reSnap', type: 'checkbox', 'data-brush': 'snap'});
    snap.checked = b.snap;
    return edEl(doc, 'div', {class: 're-brush-grid'},
      pick('reLayoutTool', 'tool', t('editor.brush.tool'), editorChoices(EDITOR_TOOLS)),
      pick('reBrushEnemy', 'type', t('editor.brush.enemy'), editorEnemyChoices()),
      pick('reFormation', 'formation', t('editor.brush.formation'), editorChoices(EDITOR_FORMATIONS)),
      num('reFormationCount', 'count', t('editor.brush.count'), 1, 40),
      num('reFormationSpacing', 'spacing', t('editor.brush.spacing'), 32, 160),
      edEl(doc, 'label', {class: 're-check', for: 'reSnap'}, snap, t('editor.brush.snap')));
  }

  private listen(): void {
    const c = this.canvas;
    c.addEventListener('pointerdown', e => this.pointerDown(e));
    c.addEventListener('pointermove', e => this.pointerMove(e));
    const end = (e: PointerEvent) => {
      if (this.drag?.id !== e.pointerId) return;
      this.drag = null;
      this.s.history.settle();
    };
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
    this.list.addEventListener('change', () => {
      selectDraftPlaced(this.s, Number(this.list.value));
      this.changed('selection');
    });
  }

  private pointerDown(e: PointerEvent): void {
    if (e.button !== 0) return;
    e.preventDefault();
    this.canvas.focus({preventScroll: true});
    const q = roomMapPoint(this.canvas, e.clientX, e.clientY), hit = placedEnemyAt(this.s.draft, q.x, q.y);
    if (hit >= 0) {
      selectDraftPlaced(this.s, hit);
      if (this.s.brush.tool === 'erase') { draftPlacedAction(this.s, 'remove'); this.changed('selection'); return; }
      const row = this.s.draft.initialEnemies[hit];
      if (row) this.drag = {id: e.pointerId, start: q, x: row.x, y: row.y, key: `drag:${++this.drags}`};
      try { this.canvas.setPointerCapture(e.pointerId); } catch { /* capture is optional */ }
      this.announce();
    } else if (this.s.brush.tool === 'place') {
      addDraftFormation(this.s, q.x, q.y);
    } else {
      selectDraftPlaced(this.s, -1);
    }
    this.changed('selection');
  }

  private pointerMove(e: PointerEvent): void {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    e.preventDefault();
    const q = roomMapPoint(this.canvas, e.clientX, e.clientY);
    if (moveDraftPlaced(this.s, d.x + q.x - d.start.x, d.y + q.y - d.start.y, d.key, this.s.brush.snap, true)) {
      this.changed('refresh');
    }
  }

  // Canvas keys (focus on the canvas). True when used; arrow keys never move focus off the canvas.
  key(e: KeyboardEvent): boolean {
    const mod = e.ctrlKey || e.metaKey, s = this.s, row = s.draft.initialEnemies[s.placed];
    if (mod && e.code === 'KeyD') {
      if (!e.repeat && draftPlacedAction(s, 'duplicate')) this.changed('selection');
      return true;
    }
    if (e.code === 'Delete' || e.code === 'Backspace') {
      if (!e.repeat && draftPlacedAction(s, 'remove')) this.changed('selection');
      return true;
    }
    const dir = ARROWS[e.code];
    if (!dir || mod) return false;
    if (!row) {
      if (s.draft.initialEnemies.length) { selectDraftPlaced(s, 0); this.changed('selection'); this.announce(); }
      return true;
    }
    const step = layoutNudgeStep(e.shiftKey, s.brush.snap);
    if (moveDraftPlaced(s, row.x + dir[0] * step, row.y + dir[1] * step, 'nudge', false)) {
      this.changed('refresh');
      this.announce();
    }
    return true;
  }

  // The draft was replaced (undo, load): a drag in progress no longer applies.
  cancelDrag(): void {
    if (!this.drag) return;
    this.drag = null;
    this.s.history.settle();
  }

  brushChanged(input: HTMLInputElement | HTMLSelectElement): void {
    const key = input.dataset.brush as keyof EditorBrush, b = this.s.brush as unknown as Record<string, unknown>;
    b[key] = key === 'snap' ? (input as HTMLInputElement).checked : key === 'count' || key === 'spacing'
      ? Number(input.value) : input.value;
    this.update(this.s.valid);
  }

  private announce(): void {
    const row = this.s.draft.initialEnemies[this.s.placed];
    edText(this.said, row ? t('editor.layout.selected_spoken', {enemy: editorEnemyLabel(row.type),
      n: this.s.placed + 1, x: row.x, y: row.y}) : '');
  }

  renderSelection(): void {
    const doc = this.root.ownerDocument, s = this.s, i = s.placed, row = s.draft.initialEnemies[i];
    if (!row) {
      this.selection.replaceChildren(edEl(doc, 'p', {class: 're-note'}, t('editor.layout.pick_note')));
      return;
    }
    const r = s.draft;
    this.selection.replaceChildren(edEl(doc, 'h3', {class: 're-section-title'},
      t('editor.layout.selected', {n: i + 1})),
      edEl(doc, 'div', {class: 're-grid'},
        roomField(doc, r, `initialEnemies.${i}.type`, t('editor.field.selected_type'), 'select', editorEnemyChoices()),
        roomField(doc, r, `initialEnemies.${i}.facing`, t('editor.field.facing')),
        roomField(doc, r, `initialEnemies.${i}.x`, t('editor.field.x')),
        roomField(doc, r, `initialEnemies.${i}.y`, t('editor.field.y'))),
      edEl(doc, 'div', {class: 're-layout-actions'},
        edButton(doc, t('editor.layout.duplicate'), {id: 'reDuplicatePlaced', 'data-placed': 'duplicate'}),
        edButton(doc, t('editor.layout.remove'), {id: 'reRemovePlaced', 'data-placed': 'remove'})));
  }

  // Redraw the canvas, the count, the list and the warnings (always, even while the room has errors).
  update(canPlay: boolean): void {
    const doc = this.root.ownerDocument, s = this.s, r = s.draft, rows = r.initialEnemies;
    drawRoomMap(this.canvas, r, true, s.placed);
    edText(this.count, t('editor.layout.count', {count: rows.length, cap: Number.isFinite(r.cap) ? r.cap : '?'}));
    this.list.replaceChildren(edEl(doc, 'option', {value: -1}, t('editor.layout.choose')), ...rows.map((e, i) =>
      edEl(doc, 'option', {value: i}, t('editor.layout.option', {n: i + 1, enemy: editorEnemyLabel(e.type), x: e.x,
        y: e.y}))));
    this.list.value = String(s.placed);
    const q = (id: string) => this.root.querySelector<HTMLButtonElement | HTMLInputElement>(`#${id}`);
    const single = s.brush.formation === 'single';
    for (const id of ['reFormationCount', 'reFormationSpacing']) { const c = q(id); if (c) c.disabled = single; }
    const clear = q('reClearLayout'), inspect = q('reInspectStart');
    if (clear) clear.disabled = !rows.length;
    if (inspect) inspect.disabled = !canPlay;
    edText(this.warning, layoutWarnings(r).join(' '));
  }
}
