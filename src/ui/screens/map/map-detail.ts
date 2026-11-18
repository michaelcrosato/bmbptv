// The map's detail panel for one level: its rules, who attacks, its optional secret (clue, rules, live state) and the
// next level through the north door.
import type {RoomEntry} from '../../../content/content-api.ts';
import {lineText, t, upper} from '../../../lang/lang-api.ts';
import {roomChallenge, roomClue, roomName, roomSpawn} from '../../../sim/sim-api.ts';
import {h, uiButton} from '../../kit/ui-dom.ts';
import {ROUTE} from './map-clues.ts';
import type {MapData} from './map-screen.ts';

function secretState(data: MapData, id: string): string {
  const r = data.record(id);
  if (r?.secretVisited) return upper(t('map.detail.visited'));
  if (r?.secretUnlocked) return upper(t('map.detail.unlocked'));
  if (r?.visited) return data.clue(id) || upper(t('map.detail.locked'));
  return upper(t('map.detail.locked'));
}

const name = (e: RoomEntry): string => lineText(roomName(e));

export function mapDetail(doc: Document, data: MapData, id: string, go: (next: string) => void): Node[] {
  const i = ROUTE.indexOf(id), entry = data.entry(id), spawn = roomSpawn(entry), clue = roomClue(entry);
  const out: Node[] = [h(doc, 'h3', {class: 'map-detail-title', text: t('map.detail.title', {level: i + 1,
    room: name(entry)})}),
    h(doc, 'p', {text: lineText(roomChallenge(entry))}),
    h(doc, 'p', {class: 'map-spawn', text: spawn ? lineText(spawn) : ''})];
  if (entry.secret) {
    const secret = data.entry(entry.secret);
    out.push(h(doc, 'div', {class: 'map-secret-box'},
      h(doc, 'strong', {text: upper(t('map.detail.secret', {room: name(secret)}))}),
      clue ? h(doc, 'p', {text: lineText(clue)}) : null,
      h(doc, 'p', {class: 'dlg-small', text: t('map.detail.rules')}),
      h(doc, 'p', {class: 'dlg-small', text: t('map.detail.return')}),
      h(doc, 'p', {class: 'map-secret-state', text: secretState(data, id)})));
  }
  const next = ROUTE[i + 1];
  const exits = h(doc, 'div', {class: 'map-exits'}, h(doc, 'h4', {text: upper(t('map.detail.next_level'))}));
  if (next) {
    exits.append(uiButton(doc, upper(t('map.detail.next', {room: name(data.entry(next))})), () => go(next),
      {class: 'secondary', 'data-map-exit': next}));
  } else exits.append(h(doc, 'p', {class: 'dlg-small', text: t('map.detail.finish')}));
  out.push(exits);
  return out;
}
