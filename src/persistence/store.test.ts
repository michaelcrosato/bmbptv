import {describe, expect, it} from 'vitest';
import {createStore, memoryStorage, type SaveKey} from './persistence-api.ts';

interface Counter { n: number }
const counterKey = (version = 2): SaveKey<Counter> => ({
  name: 'test-counter', version, maxBytes: 60, defaults: () => ({n: 0}),
  // Version 1 stored a bare number; version 2 stores {n}.
  read: (raw, v) => {
    if (v === 1) return typeof raw === 'number' ? {n: raw} : undefined;
    const n = raw && typeof raw === 'object' ? (raw as {n?: unknown}).n : undefined;
    return typeof n === 'number' ? {n} : undefined;
  },
});

function throwingStorage(): Storage {
  const fail = () => { throw new Error('SecurityError'); };
  return {length: 0, clear: fail, getItem: fail, key: fail, removeItem: fail, setItem: fail};
}

describe('store', () => {
  it('writes an envelope and reads it back', () => {
    const local = memoryStorage(), store = createStore(local, memoryStorage());
    expect(store.save(counterKey(), {n: 5})).toBe(true);
    expect(local.getItem('test-counter')).toBe('{"v":2,"data":{"n":5}}');
    expect(store.load(counterKey())).toEqual({n: 5});
  });

  it('migrates an older version when reading', () => {
    const store = createStore(memoryStorage({'test-counter': '{"v":1,"data":7}'}), null);
    expect(store.load(counterKey())).toEqual({n: 7});
    expect(store.state(counterKey())).toBe('ok');
  });

  it('keeps unreadable data and refuses to write over it', () => {
    const local = memoryStorage({'test-counter': '{"v":2,"data":{"n":"lots"'});
    const store = createStore(local, null);
    expect(store.load(counterKey())).toEqual({n: 0});
    expect(store.state(counterKey())).toBe('unreadable');
    expect(store.problems).toEqual(['test-counter']);
    expect(store.save(counterKey(), {n: 1})).toBe(false);
    expect(store.remove(counterKey())).toBe(false);
    expect(local.getItem('test-counter')).toBe('{"v":2,"data":{"n":"lots"');
  });

  it('checks readability before the first write, even without a load', () => {
    const local = memoryStorage({'test-counter': 'not json'});
    expect(createStore(local, null).save(counterKey(), {n: 1})).toBe(false);
    expect(local.getItem('test-counter')).toBe('not json');
  });

  it('never downgrades data written by a newer version', () => {
    const local = memoryStorage({'test-counter': '{"v":3,"data":{"n":9,"extra":true}}'});
    const store = createStore(local, null);
    expect(store.load(counterKey())).toEqual({n: 0});
    expect(store.state(counterKey())).toBe('newer');
    expect(store.save(counterKey(), {n: 1})).toBe(false);
    expect(local.getItem('test-counter')).toBe('{"v":3,"data":{"n":9,"extra":true}}');
  });

  it('starts fresh only on request, keeping the old text as a backup', () => {
    const local = memoryStorage({'test-counter': 'garbage'}), store = createStore(local, null);
    store.load(counterKey());
    expect(store.quarantine(counterKey())).toBe('test-counter.unreadable');
    expect(local.getItem('test-counter.unreadable')).toBe('garbage');
    expect(store.problems).toEqual([]);
    expect(store.save(counterKey(), {n: 2})).toBe(true);
    // A second bad copy never replaces the first backup.
    local.setItem('test-counter', 'other garbage');
    const again = createStore(local, null);
    again.load(counterKey());
    expect(again.quarantine(counterKey())).toBe('test-counter.unreadable-2');
    expect(local.getItem('test-counter.unreadable')).toBe('garbage');
  });

  it('refuses values over the size limit', () => {
    const local = memoryStorage(), store = createStore(local, null);
    expect(store.save(counterKey(), {n: 1, pad: 'x'.repeat(80)} as Counter)).toBe(false);
    expect(store.state(counterKey())).toBe('tooBig');
    expect(local.getItem('test-counter')).toBeNull();
  });

  it('carries on with defaults when the browser blocks storage', () => {
    const store = createStore(throwingStorage(), throwingStorage());
    expect(store.load(counterKey())).toEqual({n: 0});
    expect(store.save(counterKey(), {n: 1})).toBe(false);
    expect(store.ok).toBe(false);
    expect(store.state(counterKey())).toBe('blocked');
    expect(createStore(null, null).save(counterKey(), {n: 1})).toBe(false);
  });

  it('a browser that gives no storage at all counts as blocked, not as an empty save', () => {
    const store = createStore(null, null);
    expect(store.load(counterKey())).toEqual({n: 0});
    expect(store.state(counterKey())).toBe('blocked');
    expect(store.ok).toBe(false);
    expect(store.problems).toEqual(['test-counter']);
  });

  it('lists a key as a problem only while its last read or write failed', () => {
    const local = memoryStorage(), store = createStore(local, null);
    expect(store.save(counterKey(), {n: 1, pad: 'x'.repeat(80)} as Counter)).toBe(false);
    expect(store.problems).toEqual(['test-counter']);
    expect(store.save(counterKey(), {n: 2})).toBe(true);
    expect(store.problems).toEqual([]);
  });

  it('puts per-tab keys in session storage', () => {
    const local = memoryStorage(), session = memoryStorage(), store = createStore(local, session);
    const tabKey = {...counterKey(), session: true};
    store.save(tabKey, {n: 3});
    expect(session.getItem('test-counter')).not.toBeNull();
    expect(local.getItem('test-counter')).toBeNull();
    expect(store.remove(tabKey)).toBe(true);
    expect(session.getItem('test-counter')).toBeNull();
  });
});
