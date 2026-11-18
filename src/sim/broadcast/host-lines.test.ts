import {describe, expect, it} from 'vitest';
import {announce, stepBroadcast} from './broadcast.ts';
import {airSteps, broadcastSim, showEvents, voiceNames} from './broadcast-test-kit.ts';
import {hostLine, hostPool, prizeLine, remindExit, roomStartVoice, streakLine, vehicleIntro} from './host-lines.ts';
import {say} from './voice-schedule.ts';
import {HOST_POOLS} from './voice.data.ts';

describe('host pacing', () => {
  it('unforced quips keep a 7 s gap; forced ones do not', () => {
    const s = broadcastSim();
    expect(hostLine(s, 'cleanup')).toBe(true);
    airSteps(s, 400);
    expect(hostLine(s, 'overtime')).toBe(false);        // 6.7 s after the last quip
    expect(hostLine(s, 'boarded', true)).toBe(true);    // forced: plays, and restarts the gap
    airSteps(s, 400);
    expect(hostLine(s, 'overtime')).toBe(false);
    airSteps(s, 21);
    expect(hostLine(s, 'overtime')).toBe(true);
  });

  it('the host gap is tunable', () => {
    const s = broadcastSim([], undefined, {'show.hostGap': 2});
    hostLine(s, 'cleanup');
    airSteps(s, 240);
    expect(hostLine(s, 'overtime')).toBe(true);
  });

  it('an announcement keeps unforced quips quiet until a second after its banner', () => {
    const s = broadcastSim();
    announce(s, {id: 'wave.clear.sub'}, {id: 'wave.clear.caption'}, '', 2.5);  // banner capped at 2.2 s
    expect(hostLine(s, 'cleanup')).toBe(false);
    airSteps(s, 191);
    expect(hostLine(s, 'cleanup')).toBe(false);
    airSteps(s, 1);
    expect(hostLine(s, 'cleanup')).toBe(true);
  });

  it('unknown lines are refused', () => {
    expect(hostLine(broadcastSim(), 'nope', true)).toBe(false);
  });
});

describe('quip decks', () => {
  it('deal every quip of a pool once before any repeats, in a seeded order', () => {
    const s = broadcastSim([], undefined, {'show.hostGap': 0});
    const dealt: string[] = [];
    for (let i = 0; i < 6; i++) {
      airSteps(s, 700);
      expect(hostPool(s, 'prizes')).toBe(true);
      dealt.push(s.w.broadcast.voice.playing!.name);
    }
    expect([...dealt].sort()).toEqual([...(HOST_POOLS.prizes ?? [])].sort());
    const again = broadcastSim([], undefined, {'show.hostGap': 0});
    for (let i = 0; i < 6; i++) { airSteps(again, 700); hostPool(again, 'prizes'); }
    expect(again.w.broadcast.decks).toEqual(s.w.broadcast.decks);
  });

  it('a quip that could not play stays on top for next time', () => {
    const s = broadcastSim();
    say(s, 'intro', true);
    hostPool(s, 'streak');                                // refused: the air is busy
    const top = s.w.broadcast.decks.streak!.at(-1);
    expect(s.w.broadcast.decks.streak).toHaveLength(5);
    airSteps(s, 300);
    expect(hostPool(s, 'streak')).toBe(true);
    expect(s.w.broadcast.voice.playing!.name).toBe(top);
  });

  it('streaks pick the zombie deck for zombie kills', () => {
    const s = broadcastSim();
    streakLine(s, 'zrunner');
    expect(['zombieLine', 'graveyard', 'reunion']).toContain(voiceNames(s)[0]);
  });
});

describe('show moments', () => {
  it('a rare prize always gets "Big prizes!"; a common one falls back to an announcer reaction', () => {
    const s = broadcastSim();
    expect(prizeLine(s, true)).toBe(true);
    expect(voiceNames(s)).toEqual(['bigPrizes']);
    const t = broadcastSim();
    t.w.broadcast.voice.lastHost = t.w.tick;             // the host is resting
    expect(prizeLine(t, false)).toBe(true);
    expect(voiceNames(t)).toEqual(['prize']);
  });

  it('introduces each vehicle type once per run, and retries when the host was busy', () => {
    const s = broadcastSim();
    say(s, 'intro', true);
    say(s, 'bonus', true);
    say(s, 'boss', true);
    say(s, 'luckNeed', true);                            // the queue is full of more important lines
    expect(vehicleIntro(s, 'tank')).toBe(false);
    expect(s.w.broadcast.introduced.tank).toBeUndefined();
    airSteps(s, 2000);
    expect(vehicleIntro(s, 'tank')).toBe(true);
    airSteps(s, 2000);
    expect(vehicleIntro(s, 'tank')).toBe(false);
    expect(voiceNames(s).filter(n => n === 'tankline')).toHaveLength(1);
  });

  it('zombie rooms open with "Dead air!"', () => {
    expect(roomStartVoice('dead')).toBe('deadAir');
    expect(roomStartVoice('money')).toBe('wave');
  });
});

describe('announcements and captions', () => {
  it('an announcement tells screen readers its text, and its voice adds a spoken subtitle only', () => {
    const s = broadcastSim();
    const name = {id: 'room.money.name'}, cash = {id: 'room.money.challenge'}, sub = {id: 'wave.clear.sub'};
    announce(s, name, cash, 'wave', 3, sub);
    expect(showEvents(s, 'banner')[0]).toMatchObject({text: name, sub, duration: 2.2});
    expect(showEvents(s, 'a11y').map(e => e.text)).toEqual([cash]);
    const spoken = {id: 'host.cue.two', values: {first: {id: 'host.good_luck.caption'},
      second: {id: 'host.youll_need_it.caption'}}};
    expect(showEvents(s, 'caption').map(e => [e.text, e.spoken ?? false])).toEqual([[cash, false], [spoken, true]]);
    expect(s.w.broadcast.caption).toEqual(cash);
    expect(s.w.broadcast.captionT).toBe(5);
  });

  it('banners count down with the step and captions fade', () => {
    const s = broadcastSim();
    announce(s, {id: 'wave.clear.sub'}, {id: 'wave.clear.caption'});
    for (let i = 0; i < 131; i++) { s.w.tick++; stepBroadcast(s); }
    expect(s.w.broadcast.banner?.text).toEqual({id: 'wave.clear.sub'});
    for (let i = 0; i < 2; i++) { s.w.tick++; stepBroadcast(s); }
    expect(s.w.broadcast.banner).toBeNull();
    expect(s.w.broadcast.captionT).toBeCloseTo(5 - 133 / 60, 6);
  });

  it('the exit reminder says "Go!" while the caption shows what to do, for the line plus 3 s', () => {
    const s = broadcastSim();
    const prompt = {id: 'circuit.idle.exit'};
    expect(remindExit(s, prompt)).toBe(true);
    expect(voiceNames(s)).toEqual(['idleGo']);
    expect(s.w.broadcast.caption).toEqual(prompt);
    expect(s.w.broadcast.captionT).toBeCloseTo(31 / 60 + 3, 6);
    expect(showEvents(s, 'a11y').map(e => e.text)).toEqual([prompt]);
  });
});
