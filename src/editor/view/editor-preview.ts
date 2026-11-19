// The preview column: the room's name and origin, its map, the arrival timeline with a summary, and the last test's
// spawn log. It redraws after every edit, valid or not, so the player always sees what they are building.
import {t, textDirection, upper} from '../../lang/lang-api.ts';
import {EDITOR_DOOR_NAMES} from '../model/editor-tables.data.ts';
import type {EditorLastTest} from '../model/editor-session.ts';
import {gameBlueprint} from '../model/game-blueprints.ts';
import {editorRoomSummary} from '../model/room-preview.ts';
import {editorEnemyLabel, type EditorRoom} from '../model/room-shape.ts';
import {edEl, edText, edSvg} from './editor-dom.ts';
import {roomAccent, drawRoomMap} from './editor-map.ts';

const ok = (n: number) => Number.isFinite(n);

// The chart is drawn 600 units wide into a column about 280 pixels wide, so its words are drawn large (24 units is
// about 11 pixels on screen) and the plot sits below the top label. Labels are pinned to the chart's left or right
// edge whichever way the language runs (an SVG's start and end swap sides right to left, which sent them off it).
function timelineParts(doc: Document, room: EditorRoom): SVGElement[] {
  const rtl = textDirection() === 'rtl', side = {left: rtl ? 'end' : 'start', middle: 'middle',
    right: rtl ? 'start' : 'end'} as const;
  const accent = roomAccent(room), txt = (x: number, y: number, text: string, size: number, fill: string,
    pin: keyof typeof side = 'middle') => edSvg(doc, 'text', {x, y, 'font-size': size, fill, 'text-anchor': side[pin],
    text});
  if (room.mode === 'layout') {
    const n = room.initialEnemies.length;
    return [txt(300, 72, t('editor.preview.ready', {count: n}), 34, accent),
      txt(300, 116, t('editor.preview.no_later'), 24, '#bcd4cb')];
  }
  const parts = [edSvg(doc, 'path', {d: 'M28 130H570M28 36V130', stroke: '#638179', fill: 'none'}),
    txt(28, 160, t('editor.preview.seconds', {seconds: 0}), 22, '#adc9bf', 'left'),
    txt(570, 160, t('editor.preview.seconds', {seconds: ok(room.duration) ? room.duration : '?'}), 22, '#adc9bf',
      'right')];
  if (room.mode === 'adaptive' && ok(room.cap) && room.cap > 0 && room.target.every(ok)) {
    const y = (n: number) => 128 - Math.min(1, n / room.cap) * 88, [a, b] = room.target as [number, number];
    parts.push(edSvg(doc, 'path', {d: `M28 128L28 ${y(a)}L570 ${y(b)}V128Z`, fill: accent, opacity: 0.22}),
      edSvg(doc, 'path', {d: `M28 ${y(a)}L570 ${y(b)}`, stroke: accent, 'stroke-width': 4, fill: 'none'}),
      txt(28, 24, t('editor.preview.target', {early: a, late: b, cap: room.cap}), 24, '#e2e9d6', 'left'));
  } else if (room.mode === 'schedule' && ok(room.duration) && room.duration > 0) {
    for (const d of editorRoomSummary(room).dots) {
      if (d.t >= 0 && d.t <= room.duration) {
        parts.push(edSvg(doc, 'circle', {cx: 28 + d.t / room.duration * 542, cy: 44 + (d.row % 6) * 16, r: 6,
          fill: accent}));
      }
    }
  }
  return parts;
}

function logTable(doc: Document, last: EditorLastTest): HTMLTableElement {
  const rows = last.log.slice().reverse().map(r => edEl(doc, 'tr', {},
    edEl(doc, 'td', {}, t('editor.preview.seconds', {seconds: r.time.toFixed(2)})),
    edEl(doc, 'td', {}, editorEnemyLabel(r.type)),
    edEl(doc, 'td', {}, r.side === null ? t('editor.preview.placed', {x: Math.round(r.x), y: Math.round(r.y)})
      : t(EDITOR_DOOR_NAMES[r.side] ?? 'editor.door.0'))));
  return edEl(doc, 'table', {},
    edEl(doc, 'thead', {}, edEl(doc, 'tr', {}, edEl(doc, 'th', {}, t('editor.preview.time')),
      edEl(doc, 'th', {}, t('editor.preview.enemy')), edEl(doc, 'th', {}, t('editor.preview.arrival')))),
    edEl(doc, 'tbody', {}, ...rows));
}

export class EditorPreview {
  readonly root: HTMLElement;
  private readonly name: HTMLElement;
  private readonly badge: HTMLElement;
  private readonly map: SVGElement;
  private readonly timeline: SVGElement;
  private readonly summary: HTMLElement;
  private readonly history: HTMLElement;
  private readonly historyName: HTMLElement;
  private readonly log: HTMLElement;

  constructor(doc: Document) {
    this.name = edEl(doc, 'p', {class: 're-preview-name', id: 'rePreviewName'});
    this.badge = edEl(doc, 'span', {class: 're-badge', id: 'reSource'});
    this.map = edSvg(doc, 'svg', {id: 'reArena', viewBox: '0 0 960 560', role: 'img',
      'aria-label': t('editor.preview.doors_spoken')});
    this.timeline = edSvg(doc, 'svg', {id: 'reTimeline', viewBox: '0 0 600 165', role: 'img',
      'aria-label': t('editor.preview.timeline_spoken')});
    this.summary = edEl(doc, 'div', {class: 're-summary', id: 'reSummary'});
    this.historyName = edEl(doc, 'div', {class: 're-summary'});
    this.log = edEl(doc, 'div', {class: 're-log', id: 'reLog', tabindex: 0,
      'aria-label': t('editor.preview.log_spoken')});
    this.history = edEl(doc, 'section', {class: 're-preview-card', id: 'reHistory', hidden: true},
      edEl(doc, 'h3', {}, upper(t('editor.preview.last_test'))), this.historyName, this.log);
    this.root = edEl(doc, 'aside', {class: 're-preview', 'aria-label': t('editor.preview.spoken')},
      edEl(doc, 'section', {class: 're-preview-card'}, edEl(doc, 'h3', {}, upper(t('editor.preview.title'))), this.name,
        this.badge, this.map, edEl(doc, 'p', {class: 're-note'}, t('editor.preview.note'))),
      edEl(doc, 'section', {class: 're-preview-card'}, edEl(doc, 'h3', {}, upper(t('editor.preview.timeline'))),
        this.timeline, this.summary),
      this.history);
  }

  update(room: EditorRoom): void {
    const doc = this.root.ownerDocument;
    edText(this.name, room.name.trim() || upper(t('editor.preview.unnamed')));
    const source = gameBlueprint(room.source);
    edText(this.badge, source ? t('editor.preview.based_on', {room: source.room.name}) : t('editor.preview.new'));
    drawRoomMap(this.map, room, false, -1);
    this.timeline.replaceChildren(...timelineParts(doc, room));
    this.summary.replaceChildren(...editorRoomSummary(room).lines.map(line => edEl(doc, 'p', {}, line)));
  }

  showTest(last: EditorLastTest | null): void {
    this.history.hidden = !last;
    if (!last) return;
    edText(this.historyName, t('editor.preview.spawned', {room: last.name, count: last.total}));
    this.log.replaceChildren(logTable(this.root.ownerDocument, last));
  }
}
