// The moments' own rules, in the data rooms (no plug-in rooms needed): the table reads as 52in1's hub:moment tags
// must, a moment opens set up and still, ends once with its verdict and holds, its HUD line, and it is recorded and
// replayed like any run. Each moment played with the real rooms: src/rooms/moments-play.test.ts.
import {describe, expect, it} from 'vitest';
import {NEUTRAL_INPUT} from '../../core/core-api.ts';
import {lineText} from '../../lang/lang-api.ts';
import {buildTuningTable} from '../../tuning/tuning-api.ts';
import {checkSession, makeRoomRegistry, makeSim, MOMENT_TABLE, momentConfig, momentDef, momentGoal, momentLasts,
  momentLine, momentVerdict, newRunWorld, replaySession, routeConfig, runPlayer, SessionRecorder, SIM_TUNING, step,
  type SimEvent, type World} from '../sim-api.ts';

const tuning = buildTuningTable(SIM_TUNING, {}), rooms = makeRoomRegistry([]), ctx = {tuning, rooms};
// The session protocol's verbs (tools/hub/session-protocol.md, *Moments*).
const VERBS = ['aim', 'balance', 'block', 'build', 'catch', 'climb', 'collect', 'defeat', 'defend', 'destroy', 'dodge',
  'drift', 'escape', 'find', 'fly', 'hide', 'hit', 'jump', 'land', 'park', 'race', 'reach', 'score', 'shoot', 'sneak',
  'solve', 'steer', 'stop', 'survive', 'throw'];

function run(id: string, steps: number, each: (w: World) => void = () => undefined): {w: World; events: SimEvent[]} {
  const w = newRunWorld(momentConfig(id, 'Ada'), 5), events: SimEvent[] = [];
  for (let i = 0; i < steps && !w.team.ended; i++) {
    each(w);
    events.push(...step(w, [NEUTRAL_INPUT], [], ctx));
  }
  return {w, events};
}

describe('the moments table', () => {
  it('reads as hub:moment tags must: four to six, ids, verbs, whole seconds 3-30, goals of 60 characters', () => {
    expect(MOMENT_TABLE.length).toBeGreaterThanOrEqual(4);
    expect(MOMENT_TABLE.length).toBeLessThanOrEqual(6);
    expect(new Set(MOMENT_TABLE.map(m => m.id)).size).toBe(MOMENT_TABLE.length);
    for (const m of MOMENT_TABLE) {
      expect(m.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(m.id.length).toBeLessThanOrEqual(24);
      expect(VERBS).toContain(m.verb);
      expect(Number.isInteger(m.seconds) && m.seconds >= 3 && m.seconds <= 30).toBe(true);
      const goal = lineText(momentGoal(m));
      expect(goal.length).toBeGreaterThan(0);
      expect(goal.length).toBeLessThanOrEqual(60);
    }
  });

  it('comes from different parts of the show', () => {
    expect(new Set(MOMENT_TABLE.map(m => m.room)).size).toBe(MOMENT_TABLE.length);
  });
});

describe('a moment run', () => {
  it('is a standard new contestant in the moment\'s room, opening straight in, with no records', () => {
    const c = momentConfig('money-pit-rush', 'Ada');
    expect(c).toMatchObject({kind: 'moment', moment: 'money-pit-rush', startRoom: 'money', entry: 3, health: 3,
      weapon: 'blaster', cards: [], online: false, records: false, skipIntro: true});
    expect(c.players).toEqual([runPlayer('Ada')]);
    expect(momentConfig('no-such-moment', 'Ada').moment).toBe(MOMENT_TABLE[0]?.id);
    expect(routeConfig([runPlayer('Ada')]).moment).toBe('');
  });

  it('waits, set up and still, after its first step: the room ready, the goal as a caption', () => {
    const {w, events} = run('gold-rush', 1);
    expect([w.tick, w.t, w.phase, w.circuit.current, w.pickups.length]).toEqual([1, 0, 'secretBonus', 'goldroom', 40]);
    expect(w.players[0]).toMatchObject({x: 480});
    expect(w.broadcast.banner).toBeNull();
    expect(events.filter(e => e.k === 'banner')).toEqual([]);
    expect(w.broadcast.caption).toEqual({id: 'moment.gold_rush.goal'});
    expect(lineText(momentLine(w) ?? {id: ''})).toBe('MOMENT · Grab all 40 gold bars before the clock runs out · 13s');
  });

  it('a survive moment fails the moment HP is lost, ending the run once', () => {
    const {w, events} = run('money-pit-rush', 60 * 20);
    expect([w.team.ended, w.team.win]).toEqual([true, false]);
    expect(w.players[0]?.hp).toBe(2);
    expect(w.t).toBeLessThan(5);
    expect(events.filter(e => e.k === 'run' && e.what === 'ended')).toEqual([{k: 'run', what: 'ended', won: false}]);
    expect(w.broadcast.caption).toEqual({id: 'moment.failed'});
    const tick = w.tick;
    step(w, [NEUTRAL_INPUT], [], ctx);
    expect(w.tick).toBe(tick);                     // it holds where it ended
  });

  it('a survive moment is cleared by lasting to its last second', () => {
    const {w} = run('money-pit-rush', 60 * 20, x => { const p = x.players[0]; if (p) p.invuln = 99; });
    expect([w.team.ended, w.team.win, w.broadcast.caption]).toEqual([true, true, {id: 'moment.cleared'}]);
    expect(w.t).toBeCloseTo(15, 6);
    expect(momentLasts('money-pit-rush')).toBe(true);
    expect(momentLasts('gold-rush')).toBe(false);
  });

  it('a timed sweep fails when its own clock ends with bars left, before the moment\'s seconds', () => {
    const {w} = run('gold-rush', 60 * 20);
    expect([w.team.ended, w.team.win]).toEqual([true, false]);
    expect(w.t).toBeCloseTo(12, 6);
  });

  it('a contestant who is down has failed, whatever the goal', () => {
    const {w} = run('gold-rush', 2);
    const p = w.players[0];
    if (p) p.hp = 0;
    expect(momentVerdict(makeSim(w, tuning, rooms))).toBe(false);
  });

  it('judges only moment runs', () => {
    const w = newRunWorld(routeConfig([runPlayer('Ada')]), 5);
    expect(momentVerdict(makeSim(w, tuning, rooms))).toBeNull();
    expect(momentLine(w)).toBeNull();
    expect(momentDef('money-pit-rush')?.room).toBe('money');
  });
});

describe('moments in sessions', () => {
  it('are recorded and replayed exactly, like any run', () => {
    const config = momentConfig('money-pit-rush', 'Ada'), w = newRunWorld(config, 7);
    const rec = new SessionRecorder({build: 'test', seed: 7, config, tuning});
    for (let i = 0; i < 600 && !w.team.ended; i++) {
      const frames = [{...NEUTRAL_INPUT, mx: i % 120 < 60 ? 127 : -127, my: 40, aim: (i * 53) % 4096, fire: true}];
      step(w, frames, [], ctx);
      rec.record(frames, [], w);
    }
    const checked = checkSession(JSON.parse(JSON.stringify(rec.session())));
    expect(checked.ok).toBe(true);
    if (!checked.ok) return;
    expect(checked.session.config.moment).toBe('money-pit-rush');
    expect(replaySession(checked.session, SIM_TUNING, rooms)).toMatchObject({ok: true, mismatch: null});
  });

  it('recorded before moments, a run reads as no moment', () => {
    const config = routeConfig([runPlayer('Ada')]), w = newRunWorld(config, 7);
    const rec = new SessionRecorder({build: 'test', seed: 7, config, tuning});
    for (let i = 0; i < 120; i++) { step(w, [NEUTRAL_INPUT], [], ctx); rec.record([NEUTRAL_INPUT], [], w); }
    const old = JSON.parse(JSON.stringify(rec.session())) as {config: Record<string, unknown>};
    delete old.config.moment;
    const checked = checkSession(old);
    expect(checked.ok && checked.session.config.moment).toBe('');
    if (checked.ok) expect(replaySession(checked.session, SIM_TUNING, rooms).ok).toBe(true);
  });
});
