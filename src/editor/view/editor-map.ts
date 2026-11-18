// The room map (the preview and the Layout canvas): the arena at game scale, the four door plates lit when they bring
// enemies in, the player entry, and every starting enemy with its facing.
import {
  EDITOR_DOOR_LETTERS, EDITOR_DOOR_PLATES, EDITOR_ENEMIES, EDITOR_ENTRY_POINTS,
} from '../model/editor-tables.data.ts';
import {t} from '../../lang/lang-api.ts';
import {editorLitDoors} from '../model/room-preview.ts';
import {editorEnemyLabel, editorEnemyRadius, type EditorRoom, type EditorPlacedEnemy} from '../model/room-shape.ts';
import {edSvg} from './editor-dom.ts';

const GRID = (() => {
  let d = '';
  for (let x = 40; x < 940; x += 40) d += `M${x} 24V536`;
  for (let y = 40; y < 530; y += 40) d += `M14 ${y}H946`;
  return d;
})();

export function roomAccent(room: EditorRoom): string {
  return /^#[0-9a-f]{6}$/i.test(room.color) ? room.color : '#69e3d1';
}

function doorPlates(doc: Document, room: EditorRoom): SVGElement[] {
  const lit = editorLitDoors(room), accent = roomAccent(room);
  return EDITOR_DOOR_PLATES.map(([x, y, a], i) => edSvg(doc, 'g', {transform: `translate(${x} ${y}) rotate(${a})`,
    class: lit.has(i) ? 're-door re-door-lit' : 're-door'},
  edSvg(doc, 'rect', {x: -44, y: -12, width: 88, height: 24, fill: lit.has(i) ? accent : '#47616b'}),
  edSvg(doc, 'text', {y: 7, 'font-size': 20, 'text-anchor': 'middle', fill: '#071920', text: EDITOR_DOOR_LETTERS[i]})));
}

function entryMarker(doc: Document, room: EditorRoom): SVGElement | null {
  const p = EDITOR_ENTRY_POINTS[room.entry];
  if (!p) return null;
  return edSvg(doc, 'g', {class: 're-entry'},
    edSvg(doc, 'circle', {cx: p.x, cy: p.y, r: 26, fill: '#f4da8322', stroke: '#f4da83', 'stroke-dasharray': '5 4'}),
    edSvg(doc, 'text', {x: p.x, y: p.y + 6, 'font-size': 18, 'text-anchor': 'middle', fill: '#ffe8a7', text: 'P'}));
}

export function editorEnemyMarker(doc: Document, e: EditorPlacedEnemy, i: number, interactive: boolean,
  selected: boolean): SVGElement {
  const spec = (EDITOR_ENEMIES as Record<string, {abbr: string; color: string}>)[e.type];
  const color = spec?.color ?? '#eeeeee', a = (Number.isFinite(e.facing) ? e.facing : 0) * Math.PI / 180;
  return edSvg(doc, 'g', {'data-enemy': interactive ? i : undefined, transform: `translate(${e.x} ${e.y})`,
    class: selected ? 're-marker re-marker-selected' : 're-marker'},
  edSvg(doc, 'title', {text: t('editor.map.enemy', {enemy: editorEnemyLabel(e.type), n: i + 1, x: e.x, y: e.y})}),
  interactive ? edSvg(doc, 'circle', {r: 27, fill: 'transparent'}) : null,
  edSvg(doc, 'path', {d: `M0 0L${Math.cos(a) * 33} ${Math.sin(a) * 33}`, stroke: color, 'stroke-width': 3}),
  edSvg(doc, 'circle', {r: Math.max(15, editorEnemyRadius(e.type)), fill: color,
    stroke: selected ? '#ffffff' : '#071920',
    'stroke-width': selected ? 5 : 2}),
  edSvg(doc, 'text', {y: 5, 'text-anchor': 'middle', fill: '#071920', 'font-size': 14, 'font-weight': 'bold',
    text: spec?.abbr ?? '?'}));
}

// Redraw the whole map into an <svg viewBox="0 0 960 560">.
export function drawRoomMap(svg: SVGElement, room: EditorRoom, interactive: boolean, selected: number): void {
  const doc = svg.ownerDocument;
  const markers = edSvg(doc, 'g', {class: 're-markers'}, ...room.initialEnemies.map((e, i) =>
    Number.isFinite(e.x) && Number.isFinite(e.y)
      ? editorEnemyMarker(doc, e, i, interactive, interactive && i === selected) : null));
  svg.replaceChildren(
    edSvg(doc, 'rect', {x: 12, y: 22, width: 936, height: 516, rx: 6, fill: '#102731', stroke: roomAccent(room),
      'stroke-width': 3}),
    edSvg(doc, 'path', {d: GRID, stroke: '#29454e', 'stroke-width': 1}),
    ...doorPlates(doc, room), entryMarker(doc, room) ?? '', markers);
}

// A point on the map in arena coordinates, from a pointer event.
export function roomMapPoint(svg: SVGSVGElement, clientX: number, clientY: number): {x: number; y: number} {
  const ctm = svg.getScreenCTM();
  if (!ctm) return {x: 480, y: 280};
  const p = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
  return {x: p.x, y: p.y};
}
