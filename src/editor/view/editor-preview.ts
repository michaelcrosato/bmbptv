// The preview column: the room's name and origin, its map, the arrival timeline with a summary, and the last test's
// spawn log. It redraws after every edit, valid or not, so the player always sees what they are building.
import {EDITOR_DOOR_NAMES} from '../model/editor-tables.data.ts';
import type {EditorLastTest} from '../model/editor-session.ts';
import {gameBlueprint} from '../model/game-blueprints.ts';
import {editorRoomSummary} from '../model/room-preview.ts';
import {editorEnemyLabel, type EditorRoom} from '../model/room-shape.ts';
import {edEl, edText, edSvg} from './editor-dom.ts';
import {roomAccent, drawRoomMap} from './editor-map.ts';

const ok = (n: number) => Number.isFinite(n);

// The chart is drawn 600 units wide into a column about 280 pixels wide, so its words are drawn large (24 units is
// about 11 pixels on screen) and the plot sits below the top label.
function timelineParts(doc: Document, room: EditorRoom): SVGElement[] {
  const accent = roomAccent(room), txt = (x: number, y: number, text: string, size: number, fill: string,
    anchor = 'middle') => edSvg(doc, 'text', {x, y, 'font-size': size, fill, 'text-anchor': anchor, text});
  if (room.mode === 'layout') {
    const n = room.initialEnemies.length;
    return [txt(300, 72, `${n} ${n === 1 ? 'enemy' : 'enemies'} ready at entry`, 34, accent),
      txt(300, 116, 'No later arrivals', 24, '#bcd4cb')];
  }
  const parts = [edSvg(doc, 'path', {d: 'M28 130H570M28 36V130', stroke: '#638179', fill: 'none'}),
    txt(28, 160, '0s', 22, '#adc9bf', 'start'), txt(570, 160, `${ok(room.duration) ? room.duration : '?'}s`, 22,
      '#adc9bf', 'end')];
  if (room.mode === 'adaptive' && ok(room.cap) && room.cap > 0 && room.target.every(ok)) {
    const y = (n: number) => 128 - Math.min(1, n / room.cap) * 88, [a, b] = room.target as [number, number];
    parts.push(edSvg(doc, 'path', {d: `M28 128L28 ${y(a)}L570 ${y(b)}V128Z`, fill: accent, opacity: 0.22}),
      edSvg(doc, 'path', {d: `M28 ${y(a)}L570 ${y(b)}`, stroke: accent, 'stroke-width': 4, fill: 'none'}),
      txt(28, 24, `${a} → ${b} target / ${room.cap} cap`, 24, '#e2e9d6', 'start'));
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
    edEl(doc, 'td', {}, `${r.time.toFixed(2)}s`), edEl(doc, 'td', {}, editorEnemyLabel(r.type)),
    edEl(doc, 'td', {}, r.side === null ? `Placed · ${Math.round(r.x)}, ${Math.round(r.y)}`
      : EDITOR_DOOR_NAMES[r.side] ?? '')));
  return edEl(doc, 'table', {},
    edEl(doc, 'thead', {}, edEl(doc, 'tr', {}, edEl(doc, 'th', {}, 'Time'), edEl(doc, 'th', {}, 'Enemy'),
      edEl(doc, 'th', {}, 'Arrival'))),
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
      'aria-label': 'Room entry doors and player start'});
    this.timeline = edSvg(doc, 'svg', {id: 'reTimeline', viewBox: '0 0 600 165', role: 'img',
      'aria-label': 'Enemy arrival timeline'});
    this.summary = edEl(doc, 'div', {class: 're-summary', id: 'reSummary'});
    this.historyName = edEl(doc, 'div', {class: 're-summary'});
    this.log = edEl(doc, 'div', {class: 're-log', id: 'reLog', tabindex: 0, 'aria-label': 'Recent enemy spawns'});
    this.history = edEl(doc, 'section', {class: 're-preview-card', id: 'reHistory', hidden: true},
      edEl(doc, 'h3', {}, 'LAST TEST · RECENT SPAWNS'), this.historyName, this.log);
    this.root = edEl(doc, 'aside', {class: 're-preview', 'aria-label': 'Room preview'},
      edEl(doc, 'section', {class: 're-preview-card'}, edEl(doc, 'h3', {}, 'ROOM PREVIEW'), this.name, this.badge,
        this.map, edEl(doc, 'p', {class: 're-note'}, 'Lit doors spawn enemies. Gold marks the player entry.')),
      edEl(doc, 'section', {class: 're-preview-card'}, edEl(doc, 'h3', {}, 'ARRIVAL TIMELINE'), this.timeline,
        this.summary),
      this.history);
  }

  update(room: EditorRoom): void {
    const doc = this.root.ownerDocument;
    edText(this.name, room.name.trim() || 'UNNAMED ROOM');
    const source = gameBlueprint(room.source);
    edText(this.badge, source ? `Based on ${source.room.name}` : 'New room');
    drawRoomMap(this.map, room, false, -1);
    this.timeline.replaceChildren(...timelineParts(doc, room));
    this.summary.replaceChildren(...editorRoomSummary(room).lines.map(line => edEl(doc, 'p', {}, line)));
  }

  showTest(last: EditorLastTest | null): void {
    this.history.hidden = !last;
    if (!last) return;
    edText(this.historyName, `${last.name} · ${last.total} spawned`);
    this.log.replaceChildren(logTable(this.root.ownerDocument, last));
  }
}
