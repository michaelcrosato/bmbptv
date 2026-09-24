import {afterEach, describe, expect, it, vi} from 'vitest';
import {OPTION_ERRORS} from '../transport/net-options.ts';
import {LOBBY_TEXT} from './lobby-view.ts';
import {NetSession} from './net-session.ts';
import type {NetSettings, SessionHooks} from './session-types.ts';

const hooks: SessionHooks = {
  world: () => null, mode: () => 'play', music: () => 0, ctx: () => { throw new Error('not in a run'); },
  notice: () => undefined, started: () => undefined, toLobby: () => undefined, seatToken: () => 'T'.repeat(24),
  pageProtocol: () => 'https:',
};
const settings = (signal: string): NetSettings =>
  ({signal, relay: false, turn: '', turnUser: '', turnPass: '', turnOnly: false});

describe('the lobby\'s own status lines', () => {
  afterEach(() => { vi.useRealTimers(); });

  it('keeps a problem on screen, and lets a passing line fade', () => {
    vi.useFakeTimers({toFake: ['performance']});
    const s = new NetSession('build', hooks);
    s.joinShow('abc', 'Ann', settings(''));
    expect(s.state()).toMatchObject({role: 'none', status: LOBBY_TEXT.badCode, error: true});
    vi.advanceTimersByTime(60000);
    expect(s.state().status).toBe(LOBBY_TEXT.badCode);
    s.say('Room code copied. Send it to your friends.');
    vi.advanceTimersByTime(5000);
    expect(s.state()).toMatchObject({status: 'Room code copied. Send it to your friends.', error: false});
    vi.advanceTimersByTime(2000);
    expect(s.state().status).toBe('');
  });

  it('explains a bad connection setting in words, never the browser\'s exception', () => {
    const s = new NetSession('build', hooks);
    s.hostShow('Ann', settings('not a url'));
    expect(s.state()).toMatchObject({status: OPTION_ERRORS.protocol, error: true});
    s.hostShow('Ann', settings('ws://example.com/peerjs'));
    expect(s.state()).toMatchObject({status: OPTION_ERRORS.secure, error: true});
    s.end(true);
  });
});
