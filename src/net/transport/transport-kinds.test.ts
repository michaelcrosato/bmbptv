// The connection settings check, and the two-tab BroadcastChannel link (Node has BroadcastChannel too).
import {describe, expect, it} from 'vitest';
import {NetGuest} from '../guest/net-guest.ts';
import {NetHost} from '../host/net-host.ts';
import type {NetSettings} from '../net-types.ts';
import {OPTION_ERRORS, readOptions} from './net-options.ts';
import {tabTransport} from './tab-channel.ts';

const base: NetSettings = {signal: '', relay: false, turn: '', turnUser: '', turnPass: '', turnOnly: false};
const error = (s: Partial<NetSettings>, page = 'https:', rtc = true) => {
  const got = readOptions({...base, ...s}, page, rtc);
  return got.ok ? '' : got.error;
};

describe('connection settings', () => {
  it('uses the public service by default, with STUN, and TURN when given', () => {
    const got = readOptions({...base, turn: 'turns:relay.example.com:443', turnUser: 'u', turnPass: 'p',
      turnOnly: true}, 'https:', true);
    expect(got.ok && got.options.signal).toBe('wss://0.peerjs.com/peerjs');
    expect(got.ok && got.options.iceServers).toHaveLength(2);
    expect(got.ok && got.options.iceTransportPolicy).toBe('relay');
  });

  it('explains every bad setting in a sentence, never with the browser\'s own error text', () => {
    expect(error({signal: 'not a url'})).toBe(OPTION_ERRORS.protocol);
    expect(error({signal: 'https://example.com'})).toBe(OPTION_ERRORS.protocol);
    expect(error({signal: 'wss://user:pw@example.com'})).toBe(OPTION_ERRORS.protocol);
    expect(error({signal: 'ws://example.com'})).toBe(OPTION_ERRORS.secure);
    expect(error({signal: 'ws://example.com'}, 'http:')).toBe('');
    expect(error({turn: 'relay.example.com'})).toBe(OPTION_ERRORS.turn);
    expect(error({turnOnly: true})).toBe(OPTION_ERRORS.turnOnly);
    expect(error({relay: true})).toBe(OPTION_ERRORS.publicRelay);
    expect(error({}, 'https:', false)).toBe(OPTION_ERRORS.noRtc);
    expect(error({signal: 'wss://mine.example/peerjs', relay: true}, 'https:', false)).toBe('');
  });

  it('links tabs of one browser for "local:"', () => {
    const got = readOptions({...base, signal: 'local:'}, 'https:', false);
    expect(got.ok && got.options.kind).toBe('tabs');
  });
});

describe('the two-tab link', () => {
  it('seats a guest with the host of its code', async () => {
    const now = () => performance.now();
    const host = new NetHost(tabTransport('bmbp-test'), 'b', {now, world: () => null, mode: () => 'play',
      music: () => 0, changed: () => undefined, notice: () => undefined});
    const guest = new NetGuest(tabTransport('bmbp-test'), 'b', {now,
      ctx: () => ({tuning: {values: {}, decls: {}, hash: ''}, rooms: {get: () => undefined, all: () => []}}),
      changed: () => undefined, started: () => undefined, toLobby: () => undefined});
    host.open('Host', 'TABS2345');
    guest.join('TABS2345', 'Guest', 'G'.repeat(24));
    for (let i = 0; i < 40 && guest.pid < 0; i++) await new Promise(r => setTimeout(r, 25));
    expect(guest.pid).toBe(1);
    expect(host.lobby().seats).toHaveLength(2);
    host.close();
    guest.close();
    await new Promise(r => setTimeout(r, 250));
  });
});
