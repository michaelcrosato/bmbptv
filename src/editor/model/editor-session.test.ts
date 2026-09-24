import {describe, expect, it} from 'vitest';
import {createStore, memoryStorage, roomLibraryKey, type Store} from '../../persistence/persistence-api.ts';
import {
  addDraftFormation, addDraftRow, draftPlacedAction, draftWaveAction, moveDraftPlaced, removeDraftRow,
  selectDraftPlaced, setDraftField,
} from './draft-edits.ts';
import {EditorSession} from './editor-session.ts';
import {roomFileText} from './room-files.ts';

function session(store: Store = createStore(memoryStorage(), memoryStorage())) {
  let id = 0, clock = 0;
  const s = new EditorSession({store, newId: () => `room-${++id}`, now: () => clock});
  return {s, tick: (ms: number) => { clock += ms; }};
}

describe('editor session', () => {
  it('opens on the Money Pit as a game default, and a save makes a copy', () => {
    const {s} = session();
    expect([s.draft.id, s.marker(), s.isGameRoom()]).toEqual(['money', 'GAME DEFAULT', true]);
    setDraftField(s, 'name', 'PIT REMIX');
    expect(s.marker()).toBe('UNSAVED CHANGES');
    expect(s.save()).toBe(true);
    expect([s.draft.id, s.selected, s.draft.source, s.marker(), s.status]).toEqual(['room-1', 'room-1', 'money',
      'SAVED LOCALLY', 'Saved on this device.']);
    // Undo after the save keeps the copy's ID: it never turns back into the game room.
    expect(s.undo()).toBe(true);
    expect([s.draft.id, s.draft.name]).toEqual(['room-1', 'THE MONEY PIT']);
  });

  it('starts a new room as timed waves and refuses to save an invalid one', () => {
    const {s} = session();
    s.newRoom();
    expect([s.draft.mode, s.draft.name, s.draft.source, s.marker()]).toEqual(['schedule', 'MY NEW ROOM', null,
      'UNSAVED CHANGES']);
    setDraftField(s, 'name', '   ');
    expect(s.save()).toBe(false);
    expect(s.status).toBe('Enter a room name (up to 48 characters).');
    expect(s.library.rooms).toEqual([]);
  });

  it('duplicates with unsaved edits and deletes saved rooms only', () => {
    const {s} = session();
    setDraftField(s, 'cap', 70);
    s.duplicate();
    expect([s.draft.id, s.draft.name, s.draft.cap, s.isSaved()]).toEqual(['room-1', 'THE MONEY PIT COPY', 70, false]);
    expect(s.remove().ok).toBe(false);
    s.save();
    expect(s.remove()).toEqual({ok: true, message: 'Room deleted from this device.'});
    expect([s.draft.id, s.library.rooms.length]).toEqual(['money', 0]);
  });

  it('imports a file as a new draft that never overwrites a saved room', () => {
    const {s} = session();
    s.save();
    const text = roomFileText(s.draft);
    const room = s.parseImport(text);
    expect(room?.id).toBe('room-2');
    if (room) s.useImport(room);
    expect([s.selected, s.baseline, s.status])
      .toEqual(['room-2', '', 'Imported as a new draft. Save to keep this room.']);
    expect(s.parseImport('nope')).toBeNull();
    expect(s.status).toBe('This is not valid room JSON.');
  });

  it('coalesces typing in one field into one undo step', () => {
    const {s, tick} = session();
    setDraftField(s, 'name', 'A');
    tick(200);
    setDraftField(s, 'name', 'AB');
    tick(200);
    setDraftField(s, 'name', 'ABC');
    s.undo();
    expect(s.draft.name).toBe('THE MONEY PIT');
    expect(s.history.canUndo).toBe(false);
  });

  it('shows the library notice when saved rooms could not be loaded', () => {
    const store = createStore(memoryStorage({[roomLibraryKey.name]: JSON.stringify({v: 1,
      data: {rooms: [{version: 2, room: {id: 'room-x'}}, {version: 2, room: {id: 'room-y'}}]}})}), memoryStorage());
    const {s} = session(store);
    expect(s.status).toBe('2 saved rooms could not be loaded. They stay saved on this device.');
  });
});

describe('draft edits', () => {
  it('adds, removes and reorders rows, with limits', () => {
    const {s} = session();
    expect(addDraftRow(s, 'mix')).toBe(true);
    expect(s.draft.mix.at(-1)).toEqual({type: 'grunt', weight: 10, from: 0});
    expect(removeDraftRow(s, 'mix', 2)).toBe(true);
    s.draft.waves.push({type: 'runner', at: 5, every: 0, until: 5, count: 2, doors: [1]});
    expect(draftWaveAction(s, 1, 'up')).toBe(true);
    expect(s.draft.waves[0]?.type).toBe('runner');
    expect(s.status).toBe('Wave order updated. Earlier rows win ties at the same time.');
    expect(draftWaveAction(s, 0, 'up')).toBe(false);
    for (let i = 0; i < 40; i++) addDraftRow(s, 'waves');
    expect(s.status).toBe('Maximum 40 rows.');
  });

  it('places, moves, duplicates and removes starting enemies', () => {
    const {s} = session();
    expect(addDraftFormation(s)).toBe(true);
    expect([s.placed, s.draft.initialEnemies[0]]).toEqual([0, {type: 'grunt', x: 480, y: 280, facing: 90}]);
    moveDraftPlaced(s, 500, 300, 'drag:1', true, true);
    moveDraftPlaced(s, 520, 320, 'drag:1', true, true);
    s.history.settle();
    expect(s.draft.initialEnemies[0]).toMatchObject({x: 520, y: 320});
    s.undo();
    expect(s.draft.initialEnemies[0]).toMatchObject({x: 480, y: 280});
    expect(draftPlacedAction(s, 'duplicate')).toBe(true);
    expect(s.draft.initialEnemies[1]).toMatchObject({x: 500, y: 300});
    // A new type is kept inside the arena for its radius.
    selectDraftPlaced(s, 0);
    s.draft.initialEnemies[0] = {type: 'grunt', x: 23, y: 33, facing: 0};
    setDraftField(s, 'initialEnemies.0.type', 'tank');
    expect(s.draft.initialEnemies[0]).toMatchObject({type: 'tank', x: 30, y: 40});
    expect(draftPlacedAction(s, 'remove')).toBe(true);
    expect(draftPlacedAction(s, 'clear')).toBe(true);
    expect(s.status).toBe('Starting layout cleared. Undo restores it.');
    expect(s.placed).toBe(-1);
  });
});
