// The map's detail panel for one level: its rules, who attacks, its optional secret (clue, rules, live state) and the
// next level through the north door.
import {h, uiButton} from '../../kit/ui-dom.ts';
import {ROUTE} from './map-clues.ts';
import type {MapData} from './map-screen.ts';

const SECRET_RULES = 'Finish without losing a life, using a wipe or continuing. Meet the room requirement to open ' +
  'its west purple door.';
const SECRET_RETURN = 'Return here after the secret, then take the north door to continue the circuit.';

function secretState(data: MapData, id: string): string {
  const r = data.record(id);
  if (r?.secretVisited) return 'VISITED';
  if (r?.secretUnlocked) return 'UNLOCKED · WEST PURPLE DOOR';
  if (r?.visited) return data.clue(id) || 'LOCKED · MEET THE REQUIREMENT';
  return 'LOCKED · MEET THE REQUIREMENT';
}

export function mapDetail(doc: Document, data: MapData, id: string, go: (next: string) => void): Node[] {
  const i = ROUTE.indexOf(id), entry = data.entry(id);
  const out: Node[] = [h(doc, 'h3', {class: 'map-detail-title', text: `${i + 1}. ${entry.name}`}),
    h(doc, 'p', {text: entry.challenge}), h(doc, 'p', {class: 'map-spawn', text: entry.spawn})];
  if (entry.secret) {
    const secret = data.entry(entry.secret);
    out.push(h(doc, 'div', {class: 'map-secret-box'},
      h(doc, 'strong', {text: `OPTIONAL SECRET: ${secret.name}`}),
      entry.rule ? h(doc, 'p', {text: entry.rule.clue}) : null,
      h(doc, 'p', {class: 'dlg-small', text: SECRET_RULES}), h(doc, 'p', {class: 'dlg-small', text: SECRET_RETURN}),
      h(doc, 'p', {class: 'map-secret-state', text: secretState(data, id)})));
  }
  const next = ROUTE[i + 1];
  const exits = h(doc, 'div', {class: 'map-exits'}, h(doc, 'h4', {text: 'NEXT LEVEL · NORTH DOOR'}));
  if (next) {
    exits.append(uiButton(doc, `NEXT ${data.entry(next).name} →`, () => go(next),
      {class: 'secondary', 'data-map-exit': next}));
  } else exits.append(h(doc, 'p', {class: 'dlg-small', text: 'Clear the House, then use the north door to cash out ' +
    'and finish the show.'}));
  out.push(exits);
  return out;
}
