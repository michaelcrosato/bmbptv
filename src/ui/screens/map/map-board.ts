// The map board: nine level buttons in a serpentine (three columns, two on narrow screens) joined by arrows. Travelled
// links are green; the level you are in glows; each level has a diamond for its optional secret.
import {lineText, t} from '../../../lang/lang-api.ts';
import {roomName, roomShort} from '../../../sim/sim-api.ts';
import {h} from '../../kit/ui-dom.ts';
import {boardSpot, levelStatus, ROUTE, secretLabel} from './map-clues.ts';
import type {MapData} from './map-screen.ts';

const SVG = 'http://www.w3.org/2000/svg';

function links(doc: Document, data: MapData, cols: number): SVGSVGElement {
  const {w, h: height} = boardSpot(0, cols), half = (cols === 2 ? 180 : 220) * 0.43;
  const svg = doc.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', `0 0 ${w} ${height}`);
  svg.setAttribute('class', `map-links map-links-${cols}`);
  svg.setAttribute('aria-hidden', 'true');
  const defs = doc.createElementNS(SVG, 'defs'), marker = doc.createElementNS(SVG, 'marker');
  const id = `routeArrow${cols}`;
  for (const [k, v] of Object.entries({id, viewBox: '0 0 10 10', refX: '9', refY: '5', markerWidth: '5',
    markerHeight: '5', orient: 'auto-start-reverse'})) marker.setAttribute(k, v);
  const tip = doc.createElementNS(SVG, 'path');
  tip.setAttribute('d', 'M 0 0 L 10 5 L 0 10 z');
  marker.append(tip);
  defs.append(marker);
  svg.append(defs);
  const path = data.sim?.w.circuit.path ?? [];
  ROUTE.slice(0, -1).forEach((from, i) => {
    const to = ROUTE[i + 1] as string, a = boardSpot(i, cols), b = boardSpot(i + 1, cols);
    const dir = Math.sign(b.x - a.x);
    const d = a.x === b.x ? `M ${a.x} ${a.y + 27} L ${b.x} ${b.y - 32}` :
      `M ${a.x + dir * half} ${a.y} L ${b.x - dir * (half + 5)} ${b.y}`;
    const line = doc.createElementNS(SVG, 'path');
    line.setAttribute('d', d);
    const used = path.some((id, j) => id === from && path[j + 1] === to);
    line.setAttribute('class', used ? 'map-link used' : 'map-link');
    line.setAttribute('marker-end', `url(#${id})`);
    svg.append(line);
  });
  return svg;
}

export interface MapBoard { root: HTMLElement; select(id: string): void; button(id: string): HTMLElement | null }

export function mapBoard(doc: Document, data: MapData, onSelect: (id: string) => void): MapBoard {
  const nodes = ROUTE.map((id, i) => {
    const entry = data.entry(id), rec = data.record(id), clue = data.clue(id);
    const here = data.main === id, inSecret = here && data.here !== id;
    const status = levelStatus(i, rec, here, inSecret), secret = entry.secret ? secretLabel(rec, clue) : '';
    const cls = `map-node${here ? ' current' : ''}${rec?.cleared ? ' cleared' : ''}`;
    const b = h(doc, 'button', {type: 'button', class: cls,
      'data-room': id,
      'aria-label': t(secret ? 'map.node_spoken_secret' : 'map.node_spoken', {level: i + 1,
        room: lineText(roomName(entry)), status, secret})},
    h(doc, 'span', {class: 'map-name', text: t('map.option', {level: i + 1, room: lineText(roomShort(entry))})}),
    h(doc, 'span', {class: 'map-status', text: status}),
    secret ? h(doc, 'i', {class: `map-secret${rec?.secretUnlocked || rec?.secretVisited ? ' open' : ''}`,
      title: t('map.secret_tip', {room: lineText(roomName(data.entry(entry.secret ?? ''))), secret})}) : null);
    for (const cols of [3, 2]) {
      const s = boardSpot(i, cols);
      b.style.setProperty(`--x${cols}`, `${(s.x / s.w) * 100}%`);
      b.style.setProperty(`--y${cols}`, `${(s.y / s.h) * 100}%`);
    }
    b.addEventListener('click', () => onSelect(id));
    return b;
  });
  const root = h(doc, 'div', {class: 'map-board', role: 'group', 'aria-label': t('map.board')},
    links(doc, data, 3), links(doc, data, 2),
  ...nodes);
  return {
    root,
    select: id => nodes.forEach(n => n.classList.toggle('selected', n.dataset.room === id)),
    button: id => nodes.find(n => n.dataset.room === id) ?? null,
  };
}
