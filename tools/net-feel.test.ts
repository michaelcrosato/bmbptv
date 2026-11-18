// How online co-op feels, measured by the net lab (net-lab-kit.ts) with the real session, snapshot, prediction and
// frame-loop code: a guest and a host at 30 ms ping on common screens. The limits hold with some margin; `npm run
// net-lab` prints the full report for any network.
import {describe, expect, it} from 'vitest';
import {NetLab, type LabOptions} from './net-lab-kit.ts';
import {measure} from './net-lab-measure.ts';

const lab = (o: Partial<LabOptions>) => measure(new NetLab({seconds: 20, ...o}).run(), o.seconds ?? 20);

// Simulated time: a busy machine may take longer, so the guard against hangs is generous (plan 0.4).
const SLOW = {timeout: 60_000};

describe('online co-op at 30 ms ping', SLOW, () => {
  it('draws everyone else about 60 ms behind the host, and the guest\'s input reaches the host in about 40', () => {
    const n = lab({});
    expect(n.behind.avg).toBeLessThan(80);
    expect(n.input.avg).toBeLessThan(55);
    expect(n.pulls).toBe(0);                          // the guest's own player is never pulled back
  });

  it('lets the guest see and hear its own shots as it fires, from its gun', () => {
    const n = lab({});
    expect(n.guestSound.max).toBe(0);                 // the same frame as the trigger
    expect(n.guestShot.p50).toBe(0);                  // (a first shot that hits point-blank never shows)
    expect(n.guestOffset).toBeLessThan(4);
  });

  it('moves everything evenly on 60, 144 and 165 Hz screens, for the host and the guest', () => {
    for (const [hostHz, guestHz] of [[60.02, 59.97], [144, 165]] as const) {
      const n = lab({hostHz, guestHz});
      for (const m of [n.hostOwn, n.hostGuest, n.guestOwn, n.guestOthers]) {
        expect(m.errorMs).toBeLessThan(1.5);
        expect(m.repeats).toBeLessThan(0.01);
      }
    }
  });

  it('lets the guest\'s input delay settle back after page stalls instead of adding up', () => {
    const n = lab({hitchEvery: 4, hitchMs: 120, seconds: 30});
    expect(n.inputLate).toBeLessThan(100);
  });
});
