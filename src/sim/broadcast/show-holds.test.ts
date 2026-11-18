import {describe, expect, it} from 'vitest';
import {NEUTRAL_INPUT, type InputFrame} from '../../core/core-api.ts';
import type {RoomEntry} from '../../content/content-api.ts';
import type {AnyRoomSim, RuleCard} from '../rooms/room-contract.ts';
import {practiceConfig, routeConfig, runPlayer} from '../run/run-config.ts';
import type {Sim} from '../sim-types.ts';
import {stepBroadcast} from './broadcast.ts';
import {broadcastSim, showEvents, voiceNames} from './broadcast-test-kit.ts';
import {say} from './voice-schedule.ts';
import {contestantPose, holdsStep, inputBlocked, ruleCardFor, showReady, showRuleCard, startEntrance,
  stepHold} from './show-holds.ts';

// A rule card's words are lines (the rule card view shows them and reads them out).
const CARD: RuleCard = {title: {id: 'room.powder.card.title'}, tip: null, lines: [{id: 'room.powder.card.step_1'},
  {id: 'room.powder.card.step_2'}, {id: 'room.powder.card.step_3'}]};
const MONEY_PIT = {id: 'room.money.name'};

function room(id: string, card: RuleCard | null, secret?: Partial<RoomEntry>): AnyRoomSim {
  const entry = {id} as RoomEntry;
  return {id, entry, ruleCard: card, secretRoom: secret ? {id: 'x', ...secret} as RoomEntry : null,
  } as unknown as AnyRoomSim;
}

// Steps the World the way the step order does: held steps run stepHold, others end with stepBroadcast.
function run(s: Sim, n: number, frame?: (i: number) => InputFrame): number {
  let held = 0;
  for (let i = 0; i < n; i++) {
    s.w.tick++;
    if (holdsStep(s)) { stepHold(s, [frame?.(i) ?? NEUTRAL_INPUT]); held++; } else stepBroadcast(s);
  }
  return held;
}

const press = {...NEUTRAL_INPUT, room: 1};

describe('the contestants\' walk-on', () => {
  it('holds play for 4.6 s (276 steps) with "Go! Go! Go!", then 9 steps of entry grace', () => {
    const s = broadcastSim();
    startEntrance(s, MONEY_PIT);
    expect(voiceNames(s)).toEqual(['intro']);
    expect(showEvents(s, 'caption')[0]?.text).toEqual({id: 'show.stage.caption', values: {next: MONEY_PIT}});
    expect(run(s, 300)).toBe(276);
    expect(s.w.broadcast.entrance).toBeNull();
    const t = broadcastSim();
    startEntrance(t, MONEY_PIT);
    run(t, 276);
    expect(inputBlocked(t)).toBe(true);
    run(t, 9);
    expect(inputBlocked(t)).toBe(false);
  });

  it('can be skipped with the room key, but only after the 0.9 s opening', () => {
    const s = broadcastSim();
    startEntrance(s, MONEY_PIT);
    expect(run(s, 60, i => (i < 50 ? press : NEUTRAL_INPUT))).toBe(60);
    expect(run(s, 5, () => press)).toBe(1);
  });

  it('in co-op it ends early only when every connected player is ready', () => {
    const s = broadcastSim([], routeConfig([runPlayer('A'), runPlayer('B')]));
    startEntrance(s, MONEY_PIT);
    run(s, 60);
    showReady(s, s.w.players[0]!);
    expect(holdsStep(s)).toBe(true);
    showReady(s, s.w.players[1]!);
    expect(holdsStep(s)).toBe(false);
  });

  it('in co-op it ends at once when the only player not yet ready leaves', () => {
    const s = broadcastSim([], routeConfig([runPlayer('A'), runPlayer('B')]));
    startEntrance(s, MONEY_PIT);
    run(s, 60);
    showReady(s, s.w.players[0]!);
    s.w.players[1]!.connected = false;
    expect(run(s, 5)).toBe(1);
  });

  it('screen readers keep the stage description while "Go! Go! Go!" plays', () => {
    const s = broadcastSim();
    startEntrance(s, MONEY_PIT);
    expect(voiceNames(s)).toEqual(['intro']);
    expect(showEvents(s, 'a11y').map(e => e.text)).toEqual([{id: 'show.stage.a11y'}]);
  });

  it('places contestants on the stage path from the time alone', () => {
    expect(contestantPose(0.9, 0)).toMatchObject({x: 156, y: 256, moving: false, facing: 'down'});
    expect(contestantPose(0.9 + 154 / 300, 0)).toMatchObject({y: 410, facing: 'right', down: 1});
    expect(contestantPose(4.27, 0).gone).toBe(false);
    expect(contestantPose(4.29, 0).gone).toBe(true);
    expect(contestantPose(2.4, 3).gone).toBe(true);
    expect(contestantPose(2.3, 3).across).toBeGreaterThan(0.8);
  });
});

describe('rule cards', () => {
  it('a themed room\'s card holds play for 4.5 s (270 steps), then 11 steps of grace', () => {
    const s = broadcastSim([room('powder', CARD)], practiceConfig('powder', 'P1'));
    expect(showRuleCard(s, 'powder')).toBe(true);
    expect(run(s, 300)).toBe(270);
    const t = broadcastSim([room('powder', CARD)], practiceConfig('powder', 'P1'));
    showRuleCard(t, 'powder');
    run(t, 270 + 10);
    expect(inputBlocked(t)).toBe(true);
    run(t, 1);
    expect(inputBlocked(t)).toBe(false);
  });

  it('is dismissed by the room key, the action button, or a ready command', () => {
    for (const f of [press, {...NEUTRAL_INPUT, action: 1}]) {
      const s = broadcastSim([room('powder', CARD)], practiceConfig('powder', 'P1'));
      showRuleCard(s, 'powder');
      expect(run(s, 10, () => f)).toBe(1);
    }
    const s = broadcastSim([room('powder', CARD)], practiceConfig('powder', 'P1'));
    showRuleCard(s, 'powder');
    showReady(s, s.w.players[0]!);
    expect(holdsStep(s)).toBe(false);
  });

  it('leaves reading the card out to the rule card view, which shows it in the player\'s language', () => {
    const s = broadcastSim([room('powder', CARD)], practiceConfig('powder', 'P1'));
    showRuleCard(s, 'powder');
    expect(showEvents(s, 'a11y')).toEqual([]);
    expect(s.w.broadcast.briefing?.room).toBe('powder');
  });

  it('themed secret rooms get the fallback card of their kind; other rooms get none', () => {
    const rooms = [room('tilt', null, {id: 'coinreturn', kind: 'secretBonus'}), room('robotron', CARD,
      {id: 'sanctuary', kind: 'lounge'})];
    const s = broadcastSim(rooms);
    expect(ruleCardFor(s.rooms, 'coinreturn')?.title).toEqual({id: 'show.fallback.secret_bonus.title'});
    expect(ruleCardFor(s.rooms, 'sanctuary')?.title).toEqual({id: 'show.fallback.lounge.title'});
    expect(ruleCardFor(s.rooms, 'tilt')).toBeNull();
    expect(ruleCardFor(s.rooms, 'money')).toBeNull();
    expect(showRuleCard(s, 'money')).toBe(false);
  });

  it('Dev Mode\'s "skip introductions" skips cards', () => {
    const s = broadcastSim([room('powder', CARD)], {...practiceConfig('powder', 'P1'), skipIntro: true});
    expect(showRuleCard(s, 'powder')).toBe(false);
  });

  it('the voice schedule keeps running under a card', () => {
    const s = broadcastSim([room('powder', CARD)], practiceConfig('powder', 'P1'));
    say(s, 'wave', true);
    say(s, 'boss', true);
    showRuleCard(s, 'powder');
    expect(run(s, 200)).toBe(200);
    expect(voiceNames(s)).toEqual(['wave', 'boss']);
  });
});
