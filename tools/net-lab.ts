#!/usr/bin/env node
// `npm run net-lab [-- --ping 30 --jitter 4 --loss 0.5 --host-hz 60 --guest-hz 144 --clock 1.0002 --hitch 5:120
// --seconds 30 --seed 1 --hub 1]`: plays a co-op show between a host and a guest over a simulated network, with the
// real session, snapshot, prediction and frame-loop code, and reports how it looks and feels on each screen. Loss is a
// percentage; --hitch 5:120 is a 120 ms frame every 5 s or so; --hub 1 plays it as a 52in1 round, over the hub's
// session channel and its limits (jitter then goes either way, on every message).
import {LAB_DEFAULTS, NetLab, type LabOptions} from './net-lab-kit.ts';
import {describe, measure} from './net-lab-measure.ts';

const FLAGS: Record<string, (o: LabOptions, v: string) => void> = {
  '--ping': (o, v) => { o.pingMs = Number(v); },
  '--jitter': (o, v) => { o.jitterMs = Number(v); },
  '--loss': (o, v) => { o.loss = Number(v) / 100; },
  '--host-hz': (o, v) => { o.hostHz = Number(v); },
  '--guest-hz': (o, v) => { o.guestHz = Number(v); },
  '--clock': (o, v) => { o.guestClock = Number(v); },
  '--hitch': (o, v) => {
    const [every, ms] = v.split(':').map(Number);
    o.hitchEvery = every ?? 0;
    o.hitchMs = ms ?? 0;
  },
  '--seconds': (o, v) => { o.seconds = Number(v); },
  '--seed': (o, v) => { o.seed = Number(v); },
  '--hub': (o, v) => { o.hub = v !== '0'; },
};

const o: LabOptions = {...LAB_DEFAULTS};
const args = process.argv.slice(2);
for (let i = 0; i < args.length; i += 2) {
  const set = FLAGS[args[i] as string], value = args[i + 1];
  if (!set || value === undefined || Number.isNaN(Number(value.split(':')[0]))) {
    console.log(`unknown or incomplete option ${args[i]}; options: ${Object.keys(FLAGS).join(' ')}`);
    process.exit(1);
  }
  set(o, value);
}
const started = Date.now();
const rec = new NetLab(o).run();
for (const line of describe(o, measure(rec, o.seconds))) console.log(line);
console.log(`(${((Date.now() - started) / 1000).toFixed(1)} s to run)`);
