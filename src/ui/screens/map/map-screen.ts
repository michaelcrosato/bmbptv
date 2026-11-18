// The circuit map: nine levels on a serpentine board with arrows from 1 to 9, your progress, each secret's state,
// and a detail panel with the room's rules, its secret clue and live progress. Opening it from play holds the game.
// Every level is a real button, so keys, the pad and touch all select it.
import {DATA_ROOMS, type RoomEntry} from '../../../content/content-api.ts';
import {lineText} from '../../../lang/lang-api.ts';
import {circuitMain, makeSim, roomEntry, roomName, secretStatus, type RoomRecord, type Sim,
  type World} from '../../../sim/sim-api.ts';
import {dialogFrame} from '../../kit/dialog-frame.ts';
import {h, setText} from '../../kit/ui-dom.ts';
import type {ScreenCtx, ScreenInstance} from '../../ui-api.ts';
import {mapBoard} from './map-board.ts';
import {ROUTE, trailLine} from './map-clues.ts';
import {mapDetail} from './map-detail.ts';
import './map-screen.css';

export interface MapArgs { from?: 'title' | 'pause' | 'play' | 'results' }

export interface MapData {
  sim: Sim | null;                                   // null on the title (no run)
  entry(id: string): RoomEntry;
  record(id: string): RoomRecord | undefined;        // read only: the map never creates records
  clue(id: string): string;
  main: string | null;                               // the route level you are in (or whose secret you are in)
  here: string | null;
}

export function mapData(ctx: ScreenCtx, world: World | null): MapData {
  const run = world && world.config.kind !== 'demo' ? world : null;
  const sim = world ? makeSim(world, ctx.view.tuning(), ctx.view.rooms) : null;
  const entry = (id: string): RoomEntry => (sim ? roomEntry(sim, id) : DATA_ROOMS.find(r => r.id === id) ??
    ctx.view.rooms.get(id)?.entry ?? (DATA_ROOMS[0] as RoomEntry));
  const record = (id: string) => run?.circuit.records[id];
  const here = run?.circuit.current ?? null;
  // On the themed route the board of nine levels has no "you are here".
  const main = here && sim && run?.circuit.route.every((id, i) => id === ROUTE[i]) ? circuitMain(sim, here) : null;
  const clue = (id: string) => (sim && run ? secretStatus(sim, id).map(lineText).join(' / ') : '');
  return {sim: run ? sim : null, entry, record, clue, main: main && ROUTE.includes(main) ? main : null, here};
}

const PICKER_HINT = 'Inspect a level and its secret requirement. Follow the arrows from 1 to 9.';
const INSTRUCTION = {
  title: 'Select a room to read its rules and secret clues. Start a run to travel through the circuit.',
  guest: 'Combat continues while this map is open. Return to the arena to move. All survivors must use the same ' +
    'exit.',
  host: 'The whole team is paused. All survivors must use the same door to travel. Q or Escape closes the map.',
  run: 'Select a room to read its rules. Return to the game and use a door to travel. The game is paused.',
  practice: 'A practice run stays in its room. Start the show from the main menu to travel the circuit. The game is ' +
    'paused.',
};

export function mapScreen(ctx: ScreenCtx, arg?: unknown): ScreenInstance {
  const {doc, view} = ctx;
  const from = (arg as MapArgs | undefined)?.from ?? 'title';
  const f = dialogFrame(doc, {id: 'map', eyebrow: 'BMBP / STUDIO ROUTE', title: 'THE BROADCAST CIRCUIT', width: 1080,
    note: 'One route through every normal level. Earn optional secret rooms.', back: () => ctx.pop(), cls: 'map-dlg'});
  const data = mapData(ctx, view.world());
  let selected = data.main ?? 'money';
  const detail = h(doc, 'section', {class: 'map-detail', id: 'mapDetail', tabindex: -1, 'aria-live': 'polite'});
  const picker = h(doc, 'select', {id: 'mapRoom', 'aria-describedby': 'mapPickerHint'},
    ...ROUTE.map((id, i) => h(doc, 'option', {value: id, text: `${i + 1}. ${lineText(roomName(data.entry(id)))}`})));
  const select = (id: string, focusDetail = false) => {
    selected = id;
    picker.value = id;
    board.select(id);
    detail.replaceChildren(...mapDetail(doc, data, id, next => select(next, true)));
    if (focusDetail) detail.focus({preventScroll: true});
  };
  const board = mapBoard(doc, data, id => select(id));
  picker.addEventListener('change', () => select(picker.value));
  const secrets = ROUTE.map(id => data.entry(id).secret);
  const trail = h(doc, 'p', {class: 'map-trail', text: trailLine(data.sim ? data.sim.w.circuit.records : null,
    data.main, secrets)});
  f.header.after(h(doc, 'div', {class: 'map-picker'}, h(doc, 'label', {for: 'mapRoom', text: 'INSPECT A ROOM'}), picker,
    h(doc, 'p', {id: 'mapPickerHint', text: PICKER_HINT})));
  f.body.append(h(doc, 'div', {class: 'map-layout'}, h(doc, 'div', {class: 'map-left'}, board.root, trail,
    h(doc, 'p', {class: 'map-key'}, h(doc, 'span', {text: 'ARROWS: LEVEL ORDER'}),
      h(doc, 'span', {text: 'GREEN: YOUR PROGRESS'}), h(doc, 'span', {text: 'DIAMOND: OPTIONAL SECRET'}))), detail));
  const instruction = h(doc, 'p', {class: 'map-instruction'});
  const role = view.coopRole?.() ?? 'solo';
  const kind = view.world()?.config.kind;
  setText(instruction, from === 'title' ? INSTRUCTION.title : role !== 'solo' ? INSTRUCTION[role] :
    kind === 'route' ? INSTRUCTION.run : INSTRUCTION.practice);
  f.footer.append(instruction);
  select(selected);
  return {root: f.root, label: f.label, focus: () => board.button(selected), back: () => ctx.pop(),
    primary: () => ctx.pop()};
}
