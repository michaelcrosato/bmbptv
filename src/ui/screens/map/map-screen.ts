// The circuit map: nine levels on a serpentine board with arrows from 1 to 9, your progress, each secret's state,
// and a detail panel with the room's rules, its secret clue and live progress. Opening it from play holds the game.
// Every level is a real button, so keys, the pad and touch all select it.
import {DATA_ROOMS, type RoomEntry} from '../../../content/content-api.ts';
import {lineText, t, upper} from '../../../lang/lang-api.ts';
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


export function mapScreen(ctx: ScreenCtx, arg?: unknown): ScreenInstance {
  const {doc, view} = ctx;
  const from = (arg as MapArgs | undefined)?.from ?? 'title';
  const f = dialogFrame(doc, {id: 'map', eyebrow: upper(t('map.eyebrow')), title: upper(t('map.title')), width: 1080,
    note: t('map.note'), back: () => ctx.pop(), cls: 'map-dlg'});
  const data = mapData(ctx, view.world());
  let selected = data.main ?? 'money';
  const detail = h(doc, 'section', {class: 'map-detail', id: 'mapDetail', tabindex: -1, 'aria-live': 'polite'});
  const picker = h(doc, 'select', {id: 'mapRoom', 'aria-describedby': 'mapPickerHint'},
    ...ROUTE.map((id, i) => h(doc, 'option', {value: id,
      text: t('map.option', {level: i + 1, room: lineText(roomName(data.entry(id)))})})));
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
  f.header.after(h(doc, 'div', {class: 'map-picker'}, h(doc, 'label', {for: 'mapRoom', text: upper(t('map.picker'))}),
    picker, h(doc, 'p', {id: 'mapPickerHint', text: t('map.picker_hint')})));
  f.body.append(h(doc, 'div', {class: 'map-layout'}, h(doc, 'div', {class: 'map-left'}, board.root, trail,
    h(doc, 'p', {class: 'map-key'}, h(doc, 'span', {text: upper(t('map.key.arrows'))}),
      h(doc, 'span', {text: upper(t('map.key.green'))}), h(doc, 'span', {text: upper(t('map.key.diamond'))}))),
  detail));
  const instruction = h(doc, 'p', {class: 'map-instruction'});
  const role = view.coopRole?.() ?? 'solo';
  const kind = view.world()?.config.kind;
  setText(instruction, t(`map.instruction.${from === 'title' ? 'title' : role !== 'solo' ? role :
    kind === 'route' ? 'run' : 'practice'}`));
  f.footer.append(instruction);
  select(selected);
  return {root: f.root, label: f.label, focus: () => board.button(selected), back: () => ctx.pop(),
    primary: () => ctx.pop()};
}
