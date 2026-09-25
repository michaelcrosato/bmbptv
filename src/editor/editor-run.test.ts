import {describe, expect, it} from 'vitest';
import {demoConfig, newRunWorld, practiceConfig, routeConfig, runPlayer} from '../sim/sim-api.ts';
import {EDITOR_TEST_ROOM, editorRunConfig, runAtStake} from './editor-test-run.ts';
import {gameBlueprint} from './model/game-blueprints.ts';
import {cloneEditorRoom, type EditorRoom} from './model/room-shape.ts';

const money = () => cloneEditorRoom((gameBlueprint('money') as {room: EditorRoom}).room);

describe('editor test runs', () => {
  it('runs a room as an editor test with its own room ID, Deep Pockets and no records', () => {
    const c = editorRunConfig({...money(), entry: 3, mode: 'schedule', cycle: NaN}, true);
    expect(c).toMatchObject({kind: 'editor', startRoom: EDITOR_TEST_ROOM, entry: 3, health: 3, records: false,
      online: false, players: [runPlayer('P1', ['deepPockets'])]});
    expect(c.editorRoom).toMatchObject({id: EDITOR_TEST_ROOM, watch: true, mode: 'schedule', cycle: 44});
  });

  it('asks before ending a run the player can still play on', () => {
    expect(runAtStake(null)).toBe(false);
    expect(runAtStake(newRunWorld(demoConfig(), 1))).toBe(false);
    expect(runAtStake(newRunWorld(editorRunConfig(money(), false), 1))).toBe(false);
    expect(runAtStake(newRunWorld(practiceConfig('money', 'P1'), 1))).toBe(true);
    const show = newRunWorld(routeConfig([runPlayer('P1', ['deepPockets'])]), 1);
    expect(runAtStake(show)).toBe(true);
    // Lost with free credits left: the show can still go back on air.
    show.team.ended = true;
    show.team.win = false;
    show.team.continues = 2;
    expect(runAtStake(show)).toBe(true);
    show.team.continues = 0;
    expect(runAtStake(show)).toBe(false);
    show.team.win = true;
    show.team.continues = 2;
    expect(runAtStake(show)).toBe(false);
  });
});
