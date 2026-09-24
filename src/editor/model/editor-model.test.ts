import {describe, expect, it} from 'vitest';
import {createStore, memoryStorage, roomLibraryKey} from '../../persistence/persistence-api.ts';
import {EditHistory} from './edit-history.ts';
import {EditorLibrary} from './editor-library.ts';
import {gameBlueprint, gameBlueprints} from './game-blueprints.ts';
import {DEFAULT_EDITOR_BRUSH, duplicatePlacement, layoutWarnings, placeFormation} from './layout-tools.ts';
import {parseRoomFile, roomFileName, roomFileText} from './room-files.ts';
import {editorPacingExplainer, editorRoomSummary} from './room-preview.ts';
import {editorFieldRange, parseEditorDoors, validateEditorRoom} from './room-rules.ts';
import {cloneEditorRoom, finiteEditorRoom, readEditorRoom, type EditorRoom} from './room-shape.ts';

const money = () => cloneEditorRoom((gameBlueprint('money') as {room: EditorRoom}).room);
const messages = (r: EditorRoom) => validateEditorRoom(r).map(i => i.message);

describe('game blueprints', () => {
  it('builds the 14 ordinary rooms from content, all valid', () => {
    const all = gameBlueprints();
    expect(all.map(b => b.room.id)).toEqual(['money', 'motor', 'dead', 'rotor', 'cross', 'furnace', 'last', 'fanclub',
      'garage', 'coldstore', 'hangar', 'offcamera', 'coldfeed', 'sponsors']);
    for (const b of all) expect(validateEditorRoom(b.room), b.room.id).toEqual([]);
    expect(all.filter(b => b.secret).length).toBe(7);
  });

  it('matches the legacy Money Pit and puts vehicle slots before mix overrides', () => {
    const m = money();
    expect([m.cap, m.duration, m.target, m.burst, m.interval, m.doorBatch, m.cycle]).toEqual([58, 45, [16, 30], 4, 0.8,
      5, 44]);
    expect(m.mix).toEqual([{type: 'runner', weight: 18, from: 15}, {type: 'grunt', weight: 82, from: 0}]);
    const motor = (gameBlueprint('motor') as {room: EditorRoom}).room;
    expect(motor.overrides.slice(0, 2)).toEqual([{type: 'jeep', at: 9, every: 0}, {type: 'tank', at: 20, every: 0}]);
    const furnace = (gameBlueprint('furnace') as {room: EditorRoom}).room;
    expect([furnace.hazard, furnace.hazardInterval]).toEqual(['heat', 5.2]);
  });
});

describe('reading rooms', () => {
  it('reads a version 1 room with no starting enemies and defaults a missing facing', () => {
    const raw = JSON.parse(JSON.stringify(money())) as Record<string, unknown>;
    delete raw.initialEnemies;
    const read = readEditorRoom({...raw, extra: 'dropped'});
    expect(read.ok && read.room.initialEnemies).toEqual([]);
    expect(read.ok && 'extra' in read.room).toBe(false);
    const placed = readEditorRoom({...raw, initialEnemies: [{type: 'grunt', x: 100, y: 100}]});
    expect(placed.ok && placed.room.initialEnemies[0]?.facing).toBe(0);
  });

  it('refuses damaged data with a plain message', () => {
    expect(readEditorRoom(null)).toEqual({ok: false, error: 'This room is damaged: the room is not a room entry.'});
    const read = readEditorRoom({...money(), cap: 'lots'});
    expect(read.ok ? '' : read.error).toBe('This room is damaged: cap is missing or not a number.');
  });

  it('replaces empty numbers in unused sections so a saved room always reads back', () => {
    const r = {...money(), mode: 'schedule', cycle: NaN};
    expect(validateEditorRoom(r)).toEqual([]);
    const text = roomFileText(r), read = parseRoomFile(text, 'room-x');
    expect(read.ok && read.room.cycle).toBe(44);
  });
});

describe('validation', () => {
  it('names the field, the row and one-based slots', () => {
    const r = money();
    (r.mix[0] as {from: number}).from = 60;
    r.target = [80, 30];
    expect(messages(r)).toEqual(['Early target count must be a whole number from 1 to 58.',
      'Enemy mix row 1: From slot must be a whole number from 1 to 44.']);
    expect(validateEditorRoom(r).map(i => i.path)).toEqual(['target.0', 'mix.0.from']);
  });

  it('checks only what the spawn mode uses', () => {
    const r = {...money(), mode: 'schedule', target: [500, 500], mix: []};
    expect(validateEditorRoom(r)).toEqual([]);
    expect(messages({...r, mode: 'adaptive'}))
      .toContain('At least one enemy mix row needs a positive weight from slot 1.');
  });

  it('needs someone to fight in "starting enemies only" and timed waves', () => {
    expect(messages({...money(), mode: 'layout'})).toEqual([
      'Place at least one starting enemy on the Layout tab, or choose another spawning mode.']);
    expect(messages({...money(), mode: 'schedule', waves: []})).toEqual([
      'Add a wave or a starting enemy, so the room has someone to fight.']);
    const placed = {...money(), mode: 'layout', initialEnemies: [{type: 'grunt', x: 300, y: 300, facing: 90}]};
    expect(validateEditorRoom(placed)).toEqual([]);
  });

  it('limits starting enemies by radius and cap', () => {
    const r = {...money(), mode: 'layout', cap: 1, initialEnemies: [{type: 'tank', x: 12, y: 300, facing: 0},
      {type: 'grunt', x: 300, y: 300, facing: 0}]};
    expect(messages(r)).toEqual([
      'Starting enemies exceed the maximum active enemies. Raise the cap or remove a placement.',
      'Starting enemy 1: X position must be a number from 30 to 930.']);
    expect(editorFieldRange(r, 'initialEnemies.0.x')).toMatchObject({min: 30, max: 930});
  });

  it('checks timed waves: repeat spacing, doors and the enemy total', () => {
    const wave = {type: 'grunt', at: 0, every: 0.05, until: 10, count: 200, doors: [0, -1]};
    const r = {...money(), mode: 'schedule', duration: 30, waves: [wave]};
    expect(messages(r)).toEqual(['Wave 1: Repeated waves must be at least 0.1 seconds apart.',
      'Wave 1: Door order: use at least one door, written N, E, S or W, separated by commas.',
      'A timed room can bring at most 10,000 enemies.']);
  });
});

describe('door lists', () => {
  it('reads one letter per door, door words and separators (legacy read "NESW" as North only)', () => {
    expect(parseEditorDoors('NESW')).toEqual([0, 1, 2, 3]);
    expect(parseEditorDoors('n, s')).toEqual([0, 2]);
    expect(parseEditorDoors('North west')).toEqual([0, 3]);
    expect(parseEditorDoors('NS; E')).toEqual([0, 2, 1]);
    expect(parseEditorDoors('N, up')).toEqual([0, -1]);
    expect(parseEditorDoors('  ')).toEqual([]);
  });

  it('allows at most 16 doors, and a saved room always reads back', () => {
    const many = Array.from({length: 17}, (_, i) => i % 4);
    expect(messages({...money(), doors: many})).toEqual(['Door order: use at most 16 doors.']);
    const wave = {type: 'grunt', at: 0, every: 0, until: 0, count: 4, doors: many};
    expect(messages({...money(), mode: 'schedule', waves: [wave]}))
      .toEqual(['Wave 1: Door order: use at most 16 doors.']);
    // A long door list in a section the mode does not use is cut on save, so the room still loads.
    const hidden = {...money(), waves: [wave]};
    expect(validateEditorRoom(hidden)).toEqual([]);
    const read = parseRoomFile(roomFileText(hidden), 'room-x');
    expect(read.ok && read.room.waves[0]?.doors).toEqual(many.slice(0, 16));
  });
});

describe('room files', () => {
  it('round-trips a room as a new draft', () => {
    const text = roomFileText(money());
    expect(JSON.parse(text)).toMatchObject({format: 'bmbp-room', version: 3});
    const read = parseRoomFile(text, 'room-new');
    expect(read.ok && read.room).toEqual({...money(), id: 'room-new'});
    expect(roomFileName(money())).toBe('the-money-pit.room.json');
  });

  it('reads legacy version 1 and 2 exports and refuses anything else', () => {
    const legacy: Record<string, unknown> = {...JSON.parse(JSON.stringify(money())) as object, id: 'room-abc'};
    delete legacy.initialEnemies;
    const v1 = parseRoomFile(JSON.stringify({format: 'bmbp-room', version: 1, room: legacy}), 'room-1');
    expect(v1.ok && v1.room.initialEnemies).toEqual([]);
    expect(parseRoomFile(JSON.stringify({format: 'bmbp-room', version: 2, room: money()}), 'room-2').ok).toBe(true);
    expect(parseRoomFile('{', 'x')).toEqual({ok: false, error: 'This is not valid room JSON.'});
    expect(parseRoomFile(JSON.stringify({format: 'bmbp-room', version: 9, room: {}}), 'x')).toEqual({ok: false,
      error: 'Choose a BMBP room export (version 1, 2 or 3).'});
    expect(parseRoomFile(' '.repeat(250001), 'x'))
      .toEqual({ok: false, error: 'Room files must be smaller than 250 KB.'});
  });
});

describe('layout brush', () => {
  it('places a ring clockwise from the top, like the legacy editor', () => {
    const got = placeFormation({...DEFAULT_EDITOR_BRUSH, formation: 'ring', count: 6}, money());
    expect(got.ok && got.enemies.map(e => [e.x, e.y])).toEqual([[480, 220], [532, 250], [532, 310], [480, 340],
      [428, 310], [428, 250]]);
  });

  it('keeps a grid inside the arena and respects the cap', () => {
    const got = placeFormation({...DEFAULT_EDITOR_BRUSH, formation: 'grid', count: 5}, money(), 20, 20);
    expect(got.ok && got.enemies.map(e => [e.x, e.y])).toEqual([[23, 33], [83, 33], [143, 33], [23, 93], [83, 93]]);
    const full = placeFormation({...DEFAULT_EDITOR_BRUSH, formation: 'row', count: 5}, {...money(), cap: 4});
    expect(full).toEqual({ok: false,
      message: 'This formation exceeds the 4 enemy cap. Raise Maximum active enemies in Spawning first.'});
  });

  it('duplicates away from walls and warns about the entry and overlaps', () => {
    expect(duplicatePlacement({type: 'grunt', x: 937, y: 527, facing: 0})).toMatchObject({x: 917, y: 507});
    const r = {...money(), initialEnemies: [{type: 'grunt', x: 480, y: 440, facing: 0},
      {type: 'grunt', x: 485, y: 440, facing: 0}]};
    expect(layoutWarnings(r)).toEqual(['Enemies are close to the player entry.',
      'Some starting enemies overlap; they may separate as play begins.']);
  });
});

describe('edit history', () => {
  it('makes one step of typing in a field until a pause or focus change', () => {
    const h = new EditHistory<{v: number}>(v => ({...v}));
    h.remember({v: 1}, 'name', 0);
    h.remember({v: 2}, 'name', 400);
    h.remember({v: 3}, 'name', 900);
    expect(h.undo({v: 4})).toEqual({v: 1});
    h.remember({v: 1}, 'name', 5000);
    h.remember({v: 2}, 'name', 7000);
    expect(h.undo({v: 3})).toEqual({v: 2});
    expect(h.redo({v: 2})).toEqual({v: 3});
  });

  it('keeps a whole drag as one step and settles on demand', () => {
    const h = new EditHistory<number>(v => v);
    h.rememberGesture(1, 'drag:1');
    h.rememberGesture(2, 'drag:1');
    h.settle();
    h.remember(3, 'x', 0);
    expect([h.undo(4), h.undo(3), h.undo(1)]).toEqual([3, 1, null]);
  });
});

describe('library', () => {
  const store = (rooms?: unknown) => createStore(memoryStorage(rooms === undefined ? {} : {
    [roomLibraryKey.name]: JSON.stringify({v: 1, data: {rooms}})}), memoryStorage());

  it('saves, reloads and keeps rooms it cannot load', () => {
    const damaged = {version: 2, room: {id: 'room-bad', name: 42}};
    const s = store([damaged]);
    const lib = new EditorLibrary(s);
    expect(lib.notice()).toBe('1 saved room could not be loaded. It stays saved on this device.');
    expect(lib.save({...money(), id: 'room-mine', source: 'money'}).ok).toBe(true);
    const again = new EditorLibrary(s);
    expect(again.rooms.map(r => r.id)).toEqual(['room-mine']);
    expect(again.kept).toEqual([damaged]);
  });

  it('never writes over a library it could not read', () => {
    const local = memoryStorage({[roomLibraryKey.name]: '{"v":1,"data":{"rooms":"broken"}}'});
    const lib = new EditorLibrary(createStore(local, memoryStorage()));
    expect(lib.locked).toBe('unreadable');
    expect(lib.save({...money(), id: 'room-a'})).toMatchObject({ok: false});
    expect(local.getItem(roomLibraryKey.name)).toBe('{"v":1,"data":{"rooms":"broken"}}');
  });

  it('re-reads before saving, so another tab\'s room survives', () => {
    const s = store([]);
    const tabA = new EditorLibrary(s), tabB = new EditorLibrary(s);
    tabA.save({...money(), id: 'room-a'});
    tabB.save({...money(), id: 'room-b'});
    expect(new EditorLibrary(s).rooms.map(r => r.id)).toEqual(['room-a', 'room-b']);
  });

  it('keeps game-room IDs and repeated IDs aside, and holds at most 50 rooms', () => {
    const rows = Array.from({length: 50}, (_, i) => ({version: 2, room: {...money(), id: `room-${i}`}}));
    rows[1] = {version: 2, room: money()};
    rows[2] = {version: 2, room: {...money(), id: 'room-0'}};
    const lib = new EditorLibrary(store(rows));
    expect([lib.rooms.length, lib.kept.length]).toEqual([48, 2]);
    expect(lib.save({...money(), id: 'room-new'})).toEqual({ok: false,
      message: 'Your library holds 50 rooms. Export or delete a room to make space.'});
  });
});

describe('previews', () => {
  it('summarises each mode, in the singular where it should', () => {
    const one = {...money(), initialEnemies: [{type: 'grunt', x: 300, y: 300, facing: 0}]};
    expect(editorRoomSummary(one).lines).toEqual(['1 starting enemy.', 'Target enemies on screen, before surges.',
      'Runner: 18% from slot 16', 'Grunt: 82%']);
    const timed = editorRoomSummary({...money(), mode: 'schedule', duration: 30,
      waves: [{type: 'grunt', at: 1, every: 5, until: 26, count: 4, doors: [0, 2]}]});
    expect(timed.lines).toEqual(['0 starting enemies.', '24 enemies in 6 waves.',
      '58 active at once; excess enemies queue.', 'Each dot marks a scheduled wave.']);
    expect(editorPacingExplainer()).toContain('Below 55% of target, groups gain 2 enemies');
    expect(finiteEditorRoom(money())).toEqual(money());
  });
});
