import {describe, expect, it} from 'vitest';
import {lineText} from '../../lang/lang-api.ts';
import {demoConfig} from '../run/run-config.ts';
import {airSteps, broadcastSim, showEvents, voiceNames} from './broadcast-test-kit.ts';
import {endShowVoice, lineSteps, pumpVoice, say, stopVoice} from './voice-schedule.ts';
import {VOICE_CLIPS} from './voice.data.ts';

const GO = 'announcer/go';

describe('starting lines', () => {
  it('a forced cue starts at once with its clips, rate, length and caption', () => {
    const s = broadcastSim();
    expect(say(s, 'intro', true)).toBe(true);
    const [v] = showEvents(s, 'voice');
    expect(v).toMatchObject({clip: 'intro', clips: [GO, GO, GO], rate: 1, gap: 0.14, kind: 'announcer', steps: 107});
    expect(v?.caption && lineText(v.caption)).toBe('Go! Go! Go!');
    const caption = showEvents(s, 'caption')[0];
    expect([caption && lineText(caption.text), caption?.spoken]).toEqual(['Go! Go! Go!', true]);
    expect(lineText(showEvents(s, 'a11y')[0]?.text ?? {id: ''})).toBe('Go! Go! Go!');
    expect(s.w.broadcast.voice.ends).toBe(s.w.tick + 107);
  });

  it('host recordings play at 0.94 speed and count their slower length', () => {
    const s = broadcastSim();
    say(s, 'deadAir', true);
    const v = showEvents(s, 'voice')[0];
    expect(v).toMatchObject({kind: 'host', rate: 0.94, steps: 172});
    expect(v?.caption && lineText(v.caption)).toBe('Dead air! The audience wants your brains!');
  });

  it('joined cues count their clips plus 0.14 s gaps', () => {
    const luck = VOICE_CLIPS['announcer/good-luck']!.seconds, need = VOICE_CLIPS['announcer/youll-need-it']!.seconds;
    expect(lineSteps(['announcer/good-luck', 'announcer/youll-need-it'])).toBe(Math.ceil((luck + need + 0.14) * 60));
    expect(lineSteps(['voices/warranty'])).toBe(104);
  });

  it('the title demo is silent', () => {
    const s = broadcastSim([], demoConfig());
    expect(say(s, 'intro', true)).toBe(false);
    expect(s.events).toEqual([]);
  });

  it('variants rotate in order through the run', () => {
    const s = broadcastSim();
    say(s, 'wave', true);
    airSteps(s, 200);
    say(s, 'wave', true);
    expect(showEvents(s, 'voice').map(e => e.clips.length)).toEqual([2, 1]);
  });
});

describe('the queue', () => {
  it('the next line starts 0.1 s (6 steps) after the last one ends', () => {
    const s = broadcastSim();
    say(s, 'wave', true);
    const ends = s.w.broadcast.voice.ends;
    expect(say(s, 'boss', true)).toBe(true);
    airSteps(s, ends + 5 - s.w.tick);
    expect(voiceNames(s)).toEqual(['wave']);
    airSteps(s, 1);
    expect(voiceNames(s)).toEqual(['wave', 'boss']);
  });

  it('higher priority waits first, then the oldest request', () => {
    const s = broadcastSim();
    say(s, 'intro', true);
    say(s, 'boarded', true);   // 2
    say(s, 'bonus', true);     // 3
    say(s, 'fanGift', true);   // 2, later
    expect(s.w.broadcast.voice.queue.map(j => j.name)).toEqual(['bonus', 'boarded', 'fanGift']);
    airSteps(s, 1200);         // the 2s wait 2.6 s at most, and intro plus bonus take longer
    expect(voiceNames(s)).toEqual(['intro', 'bonus']);
  });

  it('an optional line is refused while the air is busy or was busy moments ago', () => {
    const s = broadcastSim();
    say(s, 'intro', true);
    expect(say(s, 'killerDeal')).toBe(false);
    airSteps(s, 107);                         // intro has ended
    expect(say(s, 'killerDeal')).toBe(false); // within 1.25 s of the end
    airSteps(s, 75);
    expect(say(s, 'killerDeal')).toBe(false); // 3.8 s since the start not reached yet (182 < 228)
    airSteps(s, 46);
    expect(say(s, 'killerDeal')).toBe(true);
  });

  it('an optional line never repeats the same clips within 10 s', () => {
    const s = broadcastSim();
    expect(say(s, 'bigPrizes')).toBe(true);
    airSteps(s, 400);
    expect(say(s, 'prize')).toBe(false);      // its first variant is "Big prizes!" again
    airSteps(s, 200);
    expect(say(s, 'prize')).toBe(true);
  });

  it('refuses a line that is already playing or waiting, unless it is repeatable (which merges)', () => {
    const s = broadcastSim();
    say(s, 'wave', true);
    expect(say(s, 'wave', true)).toBe(false);
    say(s, 'boss', true);
    expect(say(s, 'boss', true)).toBe(false);
    expect(say(s, 'powerup', true)).toBe(true);
    expect(say(s, 'powerup', true)).toBe(true);
    expect(s.w.broadcast.voice.queue.filter(j => j.name === 'powerup')).toHaveLength(1);
  });

  it('keeps three waiting lines: a more important one evicts the least important, the latest on ties', () => {
    const s = broadcastSim();
    say(s, 'intro', true);
    say(s, 'boarded', true);
    say(s, 'fanGift', true);
    say(s, 'sponsorGift', true);
    expect(say(s, 'shield', true)).toBe(false);          // priority 2 cannot evict a 2
    expect(s.w.broadcast.voice.variants.shield).toBeUndefined();
    expect(say(s, 'boardReady', true)).toBe(true);       // 3 evicts the later 2
    expect(s.w.broadcast.voice.queue.map(j => j.name)).toEqual(['boardReady', 'boarded', 'fanGift']);
  });

  it('a request the queue cannot take changes nothing (not even the variant turn)', () => {
    const s = broadcastSim();
    say(s, 'death', true);
    say(s, 'death', true);                               // a second cheer waits behind the first
    say(s, 'nuke', true);
    say(s, 'powerup', true);                             // three repeatable lines wait: none is optional
    const queue = s.w.broadcast.voice.queue.map(j => j.name);
    expect(say(s, 'vehicleLost', true)).toBe(false);
    expect(s.w.broadcast.voice.queue.map(j => j.name)).toEqual(queue);
    expect(s.w.broadcast.voice.variants.vehicleLost).toBeUndefined();
    expect(showEvents(s, 'voiceStop')).toHaveLength(0);
  });

  it('"Ten seconds!" waits at most 0.45 s (27 steps), so it is never said late', () => {
    const s = broadcastSim();
    s.w.phase = 'bonus';
    say(s, 'death', true);
    say(s, 'tenSeconds', true);
    airSteps(s, 27);
    expect(s.w.broadcast.voice.queue.map(j => j.name)).toEqual(['tenSeconds']);
    airSteps(s, 1);
    expect(s.w.broadcast.voice.queue).toHaveLength(0);
  });

  it('a waiting line expires (priority 2 after 2.6 s)', () => {
    const s = broadcastSim();
    say(s, 'deadAir', true);                             // 172 steps
    say(s, 'boarded', true);
    airSteps(s, 157);
    expect(s.w.broadcast.voice.queue).toHaveLength(0);
    airSteps(s, 400);
    expect(voiceNames(s)).toEqual(['deadAir']);
  });
});

describe('interruptions', () => {
  it('a wipe cuts a lower line and speaks on the next step', () => {
    const s = broadcastSim();
    say(s, 'wave', true);
    say(s, 'boss', true);
    expect(say(s, 'nuke', true)).toBe(true);
    expect(showEvents(s, 'voiceStop')).toHaveLength(1);
    expect(s.w.broadcast.voice.queue.map(j => j.name)).toEqual(['nuke']); // the waiting 3 was dropped
    airSteps(s, 1);
    expect(voiceNames(s)).toEqual(['wave', 'nuke']);
  });

  it('a power-up "Yeah!" never cuts in, and waits at most 1.5 s', () => {
    const s = broadcastSim();
    say(s, 'deadAir', true);
    say(s, 'powerup', true);
    expect(showEvents(s, 'voiceStop')).toHaveLength(0);
    airSteps(s, 300);
    expect(voiceNames(s)).toEqual(['deadAir']);
  });

  it('a room change drops waiting lines and cuts the playing one', () => {
    const s = broadcastSim();
    say(s, 'wave', true);
    say(s, 'boss', true);
    s.w.circuit.current = 'motor';
    airSteps(s, 1);
    expect(showEvents(s, 'voiceStop')).toHaveLength(1);
    expect(s.w.broadcast.voice.playing).toBeNull();
    expect(s.w.broadcast.voice.queue).toHaveLength(0);
  });

  it('"Ten seconds!" is dropped if the phase changes before it can start', () => {
    const s = broadcastSim();
    s.w.phase = 'bonus';
    say(s, 'death', true);
    say(s, 'tenSeconds', true);
    s.w.phase = 'bonusEnd';
    airSteps(s, 1);
    expect(s.w.broadcast.voice.queue).toHaveLength(0);
  });

  it('stopVoice silences everything and the next line may start at once', () => {
    const s = broadcastSim();
    say(s, 'wave', true);
    say(s, 'boss', true);
    stopVoice(s);
    expect(say(s, 'luckNeed', true)).toBe(true);
    expect(voiceNames(s)).toEqual(['wave', 'luckNeed']);
  });
});

describe('the end of the show', () => {
  it('a win cuts whatever plays and starts the winner\'s cue', () => {
    const s = broadcastSim();
    say(s, 'deadAir', true);
    endShowVoice(s, true);
    expect(voiceNames(s)).toEqual(['deadAir', 'win']);
  });

  it('a loss starts a waiting crowd cheer now, cutting the line before it', () => {
    const s = broadcastSim();
    say(s, 'nuke', true);
    say(s, 'death', true);         // repeatable lines are never cut, so the cheer waits
    say(s, 'boss', true);
    endShowVoice(s, false);
    expect(voiceNames(s)).toEqual(['nuke', 'death']);
    expect(showEvents(s, 'voiceStop')).toHaveLength(1);
    expect(s.w.broadcast.voice.queue).toHaveLength(0);
  });

  it('a loss lets a playing cheer carry on', () => {
    const s = broadcastSim();
    say(s, 'death', true);
    endShowVoice(s, false);
    pumpVoice(s);
    expect(voiceNames(s)).toEqual(['death']);
    expect(showEvents(s, 'voiceStop')).toHaveLength(0);
  });
});
