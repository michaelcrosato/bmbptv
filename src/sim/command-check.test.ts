// Commands arrive from outside (a co-op guest, a saved session file). One whose kind names a prototype member
// ("constructor", "__proto__") names no command: the check answers null, it never throws.
import {describe, expect, it} from 'vitest';
import {checkCommand} from './commands.ts';
import {checkSession} from './session/session-replay.ts';

const NAMES = ['constructor', '__proto__', 'toString', 'hasOwnProperty', 'valueOf'];

describe('the command check', () => {
  it('a command named after a prototype member is not a command', () => {
    for (const c of NAMES) expect(checkCommand({c, pid: 1})).toBeNull();
    expect(checkCommand({c: 'claimLife', pid: 1})).toEqual({c: 'claimLife', pid: 1});
    expect(checkCommand({c: 7})).toBeNull();
  });

  it('a session file holding one is refused with a reason, not an exception', () => {
    const session = {kind: 'bmbp-session', version: 1, build: 'x', gameplay: 1, seed: 1,
      config: {kind: 'route', players: []}, tuning: {hash: '', values: {}}, testFrom: -1, count: 1, truncated: false,
      steps: [{n: 1, f: [], c: [{c: 'constructor'}]}], prints: []};
    const got = checkSession(session);
    expect(got.ok).toBe(false);
    expect(got.ok ? [] : got.errors.join(' ')).toContain('not a command');
  });
});
