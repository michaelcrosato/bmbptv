// The tool boxes shown above a tab's settings: test actions, the room tour, room shortcuts, pickups and vehicles,
// equipping, manual spawns, opening rooms, the boss and effect tests. Every game change is a recorded command.
import {lineText} from '../../lang/lang-api.ts';
import {devEnemyCatalog, roomName as roomNameLine, roomShort, weaponName, type AnyRoomSim, type WeaponId} from
  '../../sim/sim-api.ts';
import type {DevHost} from '../dev-api.ts';
import {devBox, devButton, devEl, devLabelled, devSelect} from './dev-dom.ts';
import {devRoomOptions} from '../model/dev-options.ts';
import {DOOR_CHOICES, PICKUP_CHOICES, QUICK_ACTIONS, QUICK_NOTE, STATUS, TOOL_TEXT, TOUR_BOX, VEHICLE_CHOICES} from
  '../dev-text.data.ts';
import type {DevSettings} from '../model/dev-settings.ts';

export interface ToolHost {
  readonly host: DevHost;
  readonly values: DevSettings;
  readonly picks: Map<string, string>;  // the tools' choices (weapon, enemy, count...), kept while the page is open
  act(action: string, arg?: string): void;
  redraw(): void;
  start(opts?: {room?: string; all?: boolean; practice?: string}): void;
  loadoutArg(): string;
  clearEffects(): void;
  tourCount(): number;
  readouts(): [string, string][];      // a snapshot of the test (room, timers, counts), shown on the Effects tab
  openEditor(): void;
}

const WEAPONS: readonly WeaponId[] = ['blaster', 'spread', 'rapid', 'rocket', 'laser', 'minigun', 'flame'];

// The panel draws its tools again after every action, so each choice is remembered: spawning five tanks twice needs
// one choice, not two. A choice that changes which settings show (weapon, enemy, room) draws the tab again.
function remember<T extends HTMLSelectElement | HTMLInputElement>(t: ToolHost, name: string, el: T, redraw = false): T {
  const saved = t.picks.get(name);
  if (saved !== undefined && (el instanceof HTMLInputElement || [...el.options].some(o => o.value === saved))) {
    el.value = saved;
  }
  el.addEventListener('change', () => { t.picks.set(name, el.value); if (redraw) t.redraw(); });
  return el;
}

// Which weapon, enemy type or room a tab's picker shows now: the remembered choice, else a sensible first pick.
function picked(tab: string, t: ToolHost): string {
  const w = t.host.world(), here = w?.circuit.current ?? '';
  if (tab === 'weapons') return t.picks.get('weapon') ?? t.values.str('test.weapon');
  if (tab === 'enemies') {
    return t.picks.get('enemy') ?? devEnemyCatalog(t.host.rooms).find(e => e.room === here)?.type ?? 'grunt';
  }
  return t.picks.get('room') ?? (here || t.values.str('test.room'));
}

// The Weapons, Enemies and Rooms tabs hold one group per weapon, enemy type or room ("weapon.rocket.*"): only the one
// the tab's picker chooses shows, open, as in the legacy panel. Groups for all of them ("weapon.durationScale") and
// the search results always show.
const ENTITY_PREFIX: Readonly<Record<string, string>> = {weapons: 'weapon', enemies: 'enemy', rooms: 'room'};
export function entityGroup(tab: string, keys: readonly string[]): string | null {
  const parts = (keys[0] ?? '').split('.');
  return ENTITY_PREFIX[tab] && parts.length >= 3 && parts[0] === ENTITY_PREFIX[tab] ? parts[1] ?? null : null;
}
export function groupShown(tab: string, keys: readonly string[], t: ToolHost): boolean {
  const id = entityGroup(tab, keys);
  return id === null || id === picked(tab, t);
}
const actionRow = (doc: Document, t: ToolHost, rows: readonly (readonly [string, string, string?])[]) =>
  devEl(doc, 'div', {class: 'dev-actions'}, ...rows.map(([id, label, arg]) =>
    devButton(doc, label, () => t.act(id, arg ?? ''), {'data-action': id})));
// A room's own test actions for the panel (its choice-screen answers are commands, not tools).
const roomActions = (room: AnyRoomSim) => room.devActions.filter(a => !a.id.startsWith('choice:'))
  .map(a => [a.id, a.label] as const);

function quickTools(doc: Document, t: ToolHost): HTMLElement[] {
  const needsLoadout = ['loadout', 'restart', 'heal'];
  const arg = (id: string) => (needsLoadout.includes(id) ? t.loadoutArg() : id === 'jump' ?
    t.values.str('test.room') : '');
  const current = devEl(doc, 'div', {class: 'dev-actions'}, ...QUICK_ACTIONS.map(([id, label]) =>
    devButton(doc, label, () => t.act(id, arg(id)), {'data-action': id})));
  const out = [
    devBox(doc, TOUR_BOX.title, TOUR_BOX.note, devButton(doc, `PLAY ALL ${t.tourCount()} MAPS`,
      () => t.start({all: true}), {class: 'dev-primary', 'data-start': 'tour'})),
    devBox(doc, TOOL_TEXT.current, QUICK_NOTE, current),
  ];
  const w = t.host.world(), room = w ? t.host.rooms.get(w.circuit.current) : undefined;
  if (w?.config.kind === 'dev' && room) {
    const rows = roomActions(room);
    out.push(devBox(doc, TOOL_TEXT.roomTools + lineText(roomNameLine(room.entry)), rows.length ? ''
      : TOOL_TEXT.roomToolsNone,
      actionRow(doc, t, rows)));
  }
  const shortcuts = t.host.rooms.all().flatMap(r => r.practice.map(p => devButton(doc,
    `${lineText(roomShort(r.entry))} · ${lineText(p.label)}`,
    () => t.start({room: r.id, practice: p.id}), {'data-start': `${r.id}:${p.id}`, title: lineText(p.detail)})));
  if (shortcuts.length) out.push(devBox(doc, TOOL_TEXT.shortcuts, TOOL_TEXT.shortcutsNote, devEl(doc, 'div',
    {class: 'dev-actions'}, ...shortcuts)));
  return out;
}

function playerTools(doc: Document, t: ToolHost): HTMLElement[] {
  const pickup = remember(t, 'pickup', devSelect(doc, PICKUP_CHOICES, 'shield'));
  const vehicle = remember(t, 'vehicle', devSelect(doc, VEHICLE_CHOICES, 'jeep'));
  return [devBox(doc, TOOL_TEXT.pickups, '',
    devEl(doc, 'div', {class: 'dev-row'}, devLabelled(doc, TOOL_TEXT.pickupType, pickup, 'dmPickup'),
      devButton(doc, TOOL_TEXT.place, () => t.act('pickup', pickup.value), {'data-action': 'pickup'})),
    actionRow(doc, t, [['collect', TOOL_TEXT.collectAll], ['invulnerability', TOOL_TEXT.grant],
      ['clearProtection', TOOL_TEXT.clearProtection]]),
    devEl(doc, 'div', {class: 'dev-row'}, devLabelled(doc, TOOL_TEXT.vehicle, vehicle, 'dmVehicle'),
      devButton(doc, TOOL_TEXT.board, () => t.act('board', vehicle.value), {'data-action': 'board'})))];
}

function weaponTools(doc: Document, t: ToolHost): HTMLElement[] {
  const pick = remember(t, 'weapon', devSelect(doc, WEAPONS.map(id => [id, lineText(weaponName(id))] as const),
    picked('weapons', t)), true);
  return [devBox(doc, TOOL_TEXT.weapon, '', devEl(doc, 'div', {class: 'dev-row'},
    devLabelled(doc, TOOL_TEXT.weapon, pick, 'dmWeapon'),
    devButton(doc, TOOL_TEXT.equip, () => t.act('equip', pick.value), {'data-action': 'equip'})))];
}

function enemyTools(doc: Document, t: ToolHost): HTMLElement[] {
  const types = devEnemyCatalog(t.host.rooms).map(e => [e.type, e.room
    ? `${lineText(e.name)} (${roomName(t, e.room)})` :
    lineText(e.name)] as const);
  const type = remember(t, 'enemy', devSelect(doc, types, picked('enemies', t)), true);
  const door = remember(t, 'door', devSelect(doc, DOOR_CHOICES, '-1'));
  const count = remember(t, 'count', devEl(doc, 'input', {type: 'number', min: '1', max: '50', step: '1',
    value: '1'}) as HTMLInputElement);
  return [devBox(doc, TOOL_TEXT.spawnBox, TOOL_TEXT.spawnNote,
    devEl(doc, 'div', {class: 'dev-row'}, devLabelled(doc, TOOL_TEXT.enemyType, type, 'dmEnemy'),
      devLabelled(doc, TOOL_TEXT.count, count, 'dmSpawnCount'),
      devLabelled(doc, TOOL_TEXT.door, door, 'dmSpawnDoor')),
    devEl(doc, 'div', {class: 'dev-actions'},
      devButton(doc, TOOL_TEXT.spawn, () => t.act('spawn', `${type.value}:${count.value || 1}:${door.value}`),
        {class: 'dev-primary', 'data-action': 'spawn'}),
      devButton(doc, TOOL_TEXT.removeAll, () => t.act('clearEnemies'), {'data-action': 'clearEnemies'}),
      devButton(doc, TOOL_TEXT.applyEnemies, () => t.act('applyEnemies'), {'data-action': 'applyEnemies'})))];
}

const roomName = (t: ToolHost, id: string) => devRoomOptions(t.host.rooms)[id]?.replace(TOOL_TEXT.secret, '') ?? id;

function roomTools(doc: Document, t: ToolHost): HTMLElement[] {
  const rooms = Object.entries(devRoomOptions(t.host.rooms));
  const pick = remember(t, 'room', devSelect(doc, rooms, picked('rooms', t)), true);
  return [devBox(doc, TOOL_TEXT.roomBox, '', devEl(doc, 'div', {class: 'dev-row'},
    devLabelled(doc, TOOL_TEXT.roomPick, pick, 'dmRoomPick'),
    devButton(doc, TOOL_TEXT.openRoom, () => t.act('jump', pick.value), {'data-action': 'jump'}),
    devButton(doc, TOOL_TEXT.editor, () => t.openEditor(), {'data-start': 'editor'})))];
}

function bossTools(doc: Document, t: ToolHost): HTMLElement[] {
  const phase = remember(t, 'phase', devSelect(doc, [['1', 'Phase 1'], ['2', 'Phase 2'], ['3', 'Phase 3']], '1'));
  return [devBox(doc, TOOL_TEXT.bossBox, '',
    devEl(doc, 'div', {class: 'dev-row'}, devButton(doc, TOOL_TEXT.bossRestart, () => t.start({room: 'house'}),
      {'data-start': 'house'}), devLabelled(doc, TOOL_TEXT.phase, phase, 'dmBossPhase'),
    devButton(doc, TOOL_TEXT.setPhase, () => t.act('phase', phase.value), {'data-action': 'phase'})),
    actionRow(doc, t, [['applyBoss', TOOL_TEXT.applyBoss], ['finishRoom', TOOL_TEXT.defeat]]))];
}

function effectTools(doc: Document, t: ToolHost): HTMLElement[] {
  const rows = t.readouts();
  return [devBox(doc, TOOL_TEXT.effectsBox, '', devEl(doc, 'div', {class: 'dev-actions'},
    devButton(doc, TOOL_TEXT.burst, () => t.act('burst'), {'data-action': 'burst'}),
    devButton(doc, TOOL_TEXT.bigBurst, () => t.act('bigBurst'), {'data-action': 'bigBurst'}),
    devButton(doc, TOOL_TEXT.clearEffects, () => t.clearEffects(), {'data-action': 'clearEffects'}))),
  devBox(doc, TOOL_TEXT.readouts, rows.length ? '' : STATUS.needTestInspect, devEl(doc, 'dl', {class: 'dev-readout'},
    ...rows.flatMap(([k, v]) => [devEl(doc, 'dt', {}, k), devEl(doc, 'dd', {}, v)])))];
}

// A plug-in room's own tab: start the room (at each practice setup) and its test actions.
function roomTabTools(doc: Document, t: ToolHost, room: AnyRoomSim): HTMLElement[] {
  const starts = room.practice.length ? room.practice.map(p => devButton(doc, lineText(p.label),
    () => t.start({room: room.id, practice: p.id}), {'data-start': `${room.id}:${p.id}`, title: lineText(p.detail)})) :
    [devButton(doc, `${TOOL_TEXT.roomStart}: ${lineText(roomShort(room.entry))}`, () => t.start({room: room.id}),
      {'data-start': room.id})];
  const out = [devBox(doc, TOOL_TEXT.roomStart, TOOL_TEXT.roomStartNote, devEl(doc, 'div', {class: 'dev-actions'},
    ...starts))];
  const rows = roomActions(room);
  if (rows.length) out.push(devBox(doc, TOOL_TEXT.roomActions, TOOL_TEXT.roomActionsNote, actionRow(doc, t, rows)));
  return out;
}

const TOOLS: Readonly<Record<string, (doc: Document, t: ToolHost) => HTMLElement[]>> = {
  quick: quickTools, player: playerTools, weapons: weaponTools, enemies: enemyTools, rooms: roomTools,
  boss: bossTools, effects: effectTools,
};

export function toolsFor(tab: string, doc: Document, t: ToolHost): HTMLElement[] {
  const own = Object.hasOwn(TOOLS, tab) ? TOOLS[tab] : undefined, room = t.host.rooms.get(tab);
  if (own) return own(doc, t);
  return room ? roomTabTools(doc, t, room) : [];
}
export const hasTools = (tab: string) => tab in TOOLS;
