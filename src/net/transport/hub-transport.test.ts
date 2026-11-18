import {describe, expect, it} from 'vitest';
import type {Link} from '../net-types.ts';
import {NET} from '../protocol/net-limits.ts';
import {HubSim} from './hub-sim.ts';
import {HubTransport} from './hub-transport.ts';

// A host (player 0) and guests on a simulated hub, with the links each side opened and what they heard.
function round(guests: number[], hostLimits?: {maxBytes?: number; ratePerS?: number}) {
  const sim = new HubSim(3), heard: Record<string, string[]> = {}, closed: string[] = [];
  const links = new Map<string, Link>();
  const listen = (name: string, l: Link) => {
    links.set(name, l);
    l.onmessage = text => { (heard[name] ??= []).push(text); };
    l.onclose = () => { closed.push(name); };
  };
  const host = new HubTransport(sim.channel(0), {me: 0, host: 0, limits: hostLimits}, sim.clock);
  host.host('', {link: l => listen(`host<${l.remote}`, l), status: () => undefined});
  const ends = guests.map(id => {
    const t = new HubTransport(sim.channel(id), {me: id, host: 0}, sim.clock);
    t.join('', {link: l => listen(`guest${id}`, l), status: () => undefined});
    return t;
  });
  sim.pump(1);
  return {sim, host, ends, heard, closed, links, fan: host.fanout() as Link,
    at: (ms: number) => sim.pump(sim.now + ms)};
}

describe('the hub transport', () => {
  it('opens a host\'s link to a guest at its first message, and closes it when the hub says the guest left', () => {
    const r = round([1, 2]);
    r.links.get('guest1')!.send('reliable', 'hello from 1');
    r.at(10);
    expect(r.heard['host<1']).toEqual(['hello from 1']);
    expect(r.links.has('host<2')).toBe(false);
    r.sim.leave(1);
    r.at(10);
    expect(r.closed).toEqual(['host<1']);
  });

  it('reaches every guest at once through the fanout, and one guest through its own link', () => {
    const r = round([1, 2]);
    r.links.get('guest1')!.send('reliable', 'hi');
    r.at(10);
    r.fan.send('reliable', 'to everyone');
    r.links.get('host<1')!.send('reliable', 'to one');
    r.at(10);
    expect(r.heard.guest1).toEqual(['to everyone', 'to one']);
    expect(r.heard.guest2).toEqual(['to everyone']);
    expect(r.sim.sent.filter(s => s.from === 0)).toHaveLength(1);    // one hub message carried both
  });

  it('holds the host\'s other messages for the next snapshot, at most a moment', () => {
    const r = round([1]);
    r.links.get('guest1')!.send('reliable', 'hi');
    r.at(10);
    r.links.get('host<1')!.send('reliable', 'pong');
    r.at(NET.hubHoldMs - 20);
    expect(r.sim.sent.filter(s => s.from === 0)).toHaveLength(0);
    r.at(30);
    expect(r.heard.guest1).toEqual(['pong']);
  });

  it('refuses the host\'s snapshot while a message\'s worth still waits, and never a reliable message', () => {
    const r = round([1], {ratePerS: 2});
    const big = 'z'.repeat(12000);
    expect(r.fan.send('fast', big)).toBe(true);
    expect(r.fan.send('fast', big)).toBe(true);
    expect(r.fan.send('fast', big)).toBe(false);
    expect(r.fan.send('reliable', 'events')).toBe(true);
    expect(r.host.stats.refused).toBe(1);
    r.at(5000);
    expect(r.heard.guest1).toEqual([big, big, 'events']);
    expect(r.sim.problems).toEqual([]);
  });

  it('keeps under the limits the hub\'s welcome gives', () => {
    const r = round([1], {maxBytes: 4000, ratePerS: 10});
    for (let i = 0; i < 20; i++) r.fan.send('reliable', 'q'.repeat(3000));
    r.at(10000);
    expect(Math.max(...r.sim.sent.map(s => s.chars))).toBeLessThanOrEqual(4000);
    expect(r.sim.peakRate(0)).toBeLessThanOrEqual(8 + NET.hubBurst);
    expect(r.heard.guest1).toHaveLength(20);
  });

  it('a guest hears only the host, and nothing after the host left', () => {
    const r = round([1, 2]);
    const rogue = r.sim.channel(3);
    rogue.send({n: 1, m: [[-1, 'not the host']]}, {to: 1});
    r.at(10);
    expect(r.heard.guest1).toBeUndefined();
    r.sim.leave(0);
    r.at(10);
    expect(r.closed).toContain('guest1');
  });
});
