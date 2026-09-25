// The net lab's numbers: what a recorded show (net-lab-kit.ts) looked like on each screen, and the report that says
// it in plain words. "Timing error" is how unevenly moving things advance from one drawn frame to the next, in ms of
// motion: 0 is perfectly smooth; at walking speed (205 units/s) each ms is 0.2 units of wobble.
import type {FrameRow, LabOptions, LabRecord} from './net-lab-kit.ts';

export interface Motion { errorMs: number; repeats: number; jumps: number }
export interface Spread { avg: number; p50: number; p95: number; max: number }

export interface LabNumbers {
  seconds: number;
  guestOwn: Motion;          // the guest's own player on its screen
  guestOthers: Motion;       // everyone else on the guest's screen
  hostOwn: Motion;           // the host's World on its screen
  hostGuest: Motion;         // the guest's player on the host's screen
  behind: Spread;            // ms everyone else is drawn behind the host's present, on the guest
  input: Spread;             // ms from a guest's press to the host applying it
  inputLate: number;         // the same, averaged over the last 10 s (it grows when frames pile up)
  stills: number;            // per minute: host steps the guest's player stood still for lack of a frame
  hops: number;              // per minute: host steps that applied two or more of its frames at once
  pulls: number;             // per minute: the guest's own prediction corrected
  pullMax: number;
  guestShot: Spread;         // ms from pressing fire to the first bullet on screen
  guestOffset: number;       // units the bullet's line passes beside the drawn gun
  guestSound: Spread;
  hostShot: Spread;
  hostOffset: number;
  hits: {guest: number; host: number};
  kbps: {down: number; up: number};  // kilobytes a second to the guest and from it
}

const STEP_MS = 1000 / 60;
const avg = (xs: readonly number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

export function spread(xs: readonly number[]): Spread {
  if (!xs.length) return {avg: 0, p50: 0, p95: 0, max: 0};
  const s = [...xs].sort((a, b) => a - b), at = (q: number) => s[Math.min(s.length - 1, Math.floor(s.length * q))];
  return {avg: avg(s), p50: at(0.5) as number, p95: at(0.95) as number, max: s[s.length - 1] as number};
}

// How evenly `key` (a moment in steps) advances against the frames' own times. Frames across a room change, or
// with no moment yet (-1), are left out.
export function motion(rows: readonly FrameRow[], key: 'own' | 'others'): Motion {
  const pairs: {shown: number; dt: number}[] = [];
  const period = (rows.length > 1 ? ((rows[rows.length - 1] as FrameRow).t - (rows[0] as FrameRow).t) /
    (rows.length - 1) : STEP_MS);
  for (let i = 1; i < rows.length; i++) {
    const a = rows[i - 1] as FrameRow, b = rows[i] as FrameRow;
    if (a.room !== b.room || a[key] < 0 || b[key] < 0 || b[key] < a[key]) continue;
    pairs.push({shown: (b[key] - a[key]) * STEP_MS, dt: b.t - a.t});
  }
  const rate = pairs.reduce((n, p) => n + p.shown, 0) / (pairs.reduce((n, p) => n + p.dt, 0) || 1);
  const err = pairs.map(p => p.shown - p.dt * rate);
  return {errorMs: Math.sqrt(avg(err.map(e => e * e))), repeats: pairs.filter(p => p.shown === 0).length /
    (pairs.length || 1), jumps: pairs.filter(p => p.shown > Math.max(p.dt, period) * rate + STEP_MS / 2).length /
    (pairs.length || 1)};
}

export function measure(rec: LabRecord, seconds: number): LabNumbers {
  const perMin = (n: number) => n * 60 / seconds, lastT = rec.inputMs[rec.inputMs.length - 1]?.t ?? 0;
  return {
    seconds,
    guestOwn: motion(rec.guest, 'own'), guestOthers: motion(rec.guest, 'others'),
    hostOwn: motion(rec.host, 'own'), hostGuest: motion(rec.host, 'others'),
    behind: spread(rec.behindMs), input: spread(rec.inputMs.map(r => r.ms)),
    inputLate: avg(rec.inputMs.filter(r => r.t > lastT - 10000).map(r => r.ms)),
    stills: perMin(rec.stills), hops: perMin(rec.hops), pulls: perMin(rec.pulls.length),
    pullMax: Math.max(0, ...rec.pulls),
    guestShot: spread(rec.guestShots.map(s => s.ms)), guestOffset: avg(rec.guestShots.map(s => s.offset)),
    guestSound: spread(rec.guestSounds), hostShot: spread(rec.hostShots.map(s => s.ms)),
    hostOffset: avg(rec.hostShots.map(s => s.offset)), hits: rec.hits,
    kbps: {down: rec.bytes.down / 1024 / seconds, up: rec.bytes.up / 1024 / seconds},
  };
}

const ms = (s: Spread) => `${Math.round(s.avg)} ms on average (half within ${Math.round(s.p50)}, 95% within ` +
  `${Math.round(s.p95)}, worst ${Math.round(s.max)})`;
const pct = (x: number) => `${Math.round(x * 100)}%`;
const smooth = (m: Motion) => `timing error ${m.errorMs.toFixed(1)} ms, ${pct(m.repeats)} of frames repeat, ` +
  `${pct(m.jumps)} jump ahead`;

export function describe(o: LabOptions, n: LabNumbers): string[] {
  return [
    `Network: ${o.pingMs} ms ping, up to ${o.jitterMs} ms jitter, ${pct(o.loss)} loss. Screens: host ${o.hostHz} Hz, ` +
      `guest ${o.guestHz} Hz${o.guestClock !== 1 ? `, guest clock ×${o.guestClock}` : ''}` +
      `${o.hitchEvery ? `, a ${o.hitchMs} ms hitch every ~${o.hitchEvery} s` : ''}. ${n.seconds} s measured.`,
    'GUEST (the player who joined)',
    `  own player:     ${smooth(n.guestOwn)}; corrected ${n.pulls.toFixed(1)}×/min (largest ${n.pullMax.toFixed(1)} u)`,
    `  everyone else:  ${smooth(n.guestOthers)}`,
    `                  drawn ${ms(n.behind)} behind the host`,
    `  own bullets:    appear ${ms(n.guestShot)} after the press, ${n.guestOffset.toFixed(1)} u beside the gun`,
    `  own gun sound:  ${ms(n.guestSound)} after the press`,
    `  hit rate:       ${pct(n.hits.guest)} (host's bot: ${pct(n.hits.host)})`,
    'HOST (the player who opened the room)',
    `  own view:       ${smooth(n.hostOwn)}`,
    `  own bullets:    appear ${ms(n.hostShot)} after the press, ${n.hostOffset.toFixed(1)} u beside the gun`,
    `  guest's player: ${smooth(n.hostGuest)}`,
    `                  stood still ${n.stills.toFixed(1)}×/min for lack of input, ${n.hops.toFixed(1)} hops/min`,
    `  guest's input:  reaches the host ${ms(n.input)} after the press; last 10 s: ${Math.round(n.inputLate)} ms`,
    `DATA: ${n.kbps.down.toFixed(0)} KB/s to the guest, ${n.kbps.up.toFixed(0)} KB/s from it`,
  ];
}
