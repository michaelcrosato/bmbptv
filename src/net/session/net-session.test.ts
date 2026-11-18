import {afterEach, describe, expect, it, vi} from 'vitest';
import {LoopbackHub} from '../transport/loopback.ts';
import {LOBBY_TEXT} from './lobby-view.ts';
import {NetSession} from './net-session.ts';
import type {SessionHooks} from './session-types.ts';

const hooks: SessionHooks = {
  world: () => null, mode: () => 'play', music: () => 0, ctx: () => { throw new Error('not in a run'); },
  notice: () => undefined, started: () => undefined, toLobby: () => undefined, seatToken: () => 'T'.repeat(24),
  words: text => text.id,
};

describe('the session\'s own status lines', () => {
  afterEach(() => { vi.useRealTimers(); });

  it('keeps a problem on screen, and lets a passing line fade', () => {
    vi.useFakeTimers({toFake: ['performance']});
    const s = new NetSession('build', hooks);
    s.joinShow('abc', 'Ann', new LoopbackHub(1).transport());
    expect(s.state()).toMatchObject({role: 'none', status: LOBBY_TEXT.badCode, error: true});
    vi.advanceTimersByTime(60000);
    expect(s.state().status).toBe(LOBBY_TEXT.badCode);
    s.say('Room code copied. Send it to your friends.');
    vi.advanceTimersByTime(5000);
    expect(s.state()).toMatchObject({status: 'Room code copied. Send it to your friends.', error: false});
    vi.advanceTimersByTime(2000);
    expect(s.state().status).toBe('');
  });
});

describe('the transport', () => {
  it('hosts on the transport the app hands it: the game opens no connection of its own', () => {
    const hub = new LoopbackHub(2), s = new NetSession('build', hooks);
    s.hostShow('Ann', hub.transport());
    hub.pump(1);
    expect(s.state()).toMatchObject({role: 'host', phase: 'lobby'});
    expect(s.state().code).toMatch(/^[A-Z0-9]+$/);
    s.end(true);
  });
});
