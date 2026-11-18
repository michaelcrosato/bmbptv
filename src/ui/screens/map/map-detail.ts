// The map's detail panel for one level: its rules, who attacks, its optional secret (clue, rules, live state) and the
// next level through the north door.
import type {RoomEntry} from '../../../content/content-api.ts';
import {lineText} from '../../../lang/lang-api.ts';
import {roomChallenge, roomClue, roomName, roomSpawn} from '../../../sim/sim-api.ts';
import {h, uiButton} from '../../kit/ui-dom.ts';
import {ROUTE} from './map-clues.ts';
import type {MapData} from './map-screen.ts';

const SECRET_RULES = 'Finish without going down, using a wipe or continuing. Meet the room requirement to open ' +
  'its west purple door.';
const SECRET_RETURN = 'Return here after the secret, then take the north door to continue the circuit.';

function secretState(data: MapData, id: string): string {
  const r = data.record(id);
  if (r?.secretVisited) return 'VISITED';
  if (r?.secretUnlocked) return 'UNLOCKED · WEST PURPLE DOOR';
  if (r?.visited) return data.clue(id) || 'LOCKED · MEET THE REQUIREMENT';
  return 'LOCKED · MEET THE REQUIREMENT';
}

const name = (e: RoomEntry): string => lineText(roomName(e));

export function mapDetail(doc: Document, data: MapData, id: string, go: (next: string) => void): Node[] {
  const i = ROUTE.indexOf(id), entry = data.entry(id), spawn = roomSpawn(entry), clue = roomClue(entry);
  const out: Node[] = [h(doc, 'h3', {class: 'map-detail-title', text: `${i + 1}. ${name(entry)}`}),
    h(doc, 'p', {text: lineText(roomChallenge(entry))}),
    h(doc, 'p', {class: 'map-spawn', text: spawn ? lineText(spawn) : ''})];
  if (entry.secret) {
    const secret = data.entry(entry.secret);
    out.push(h(doc, 'div', {class: 'map-secret-box'},
      h(doc, 'strong', {text: `OPTIONAL SECRET: ${name(secret)}`}),
      clue ? h(doc, 'p', {text: lineText(clue)}) : null,
      h(doc, 'p', {class: 'dlg-small', text: SECRET_RULES}), h(doc, 'p', {class: 'dlg-small', text: SECRET_RETURN}),
      h(doc, 'p', {class: 'map-secret-state', text: secretState(data, id)})));
  }
  const next = ROUTE[i + 1];
  const exits = h(doc, 'div', {class: 'map-exits'}, h(doc, 'h4', {text: 'NEXT LEVEL · NORTH DOOR'}));
  if (next) {
    exits.append(uiButton(doc, `NEXT ${name(data.entry(next))} →`, () => go(next),
      {class: 'secondary', 'data-map-exit': next}));
  } else exits.append(h(doc, 'p', {class: 'dlg-small', text: 'Clear the House, then use the north door to cash out ' +
    'and finish the show.'}));
  out.push(exits);
  return out;
}
