// Team tuning: the revive time, the team-out delay and Dev Mode's simulated team size for solo tests.
import {defineTuning, type TuningDecl} from '../../tuning/tuning-api.ts';

export const TEAM_RULES_TUNING = defineTuning('team', {
  reviveTime: {type: 'num', def: 5, min: 0.5, max: 60, step: 0.5, unit: 's', label: 'Revive time',
    tab: 'player', group: 'Co-op team rules',
    help: 'Seconds a teammate stands over a downed contestant to revive them.'},
  outDelay: {type: 'num', def: 1.1, min: 0, max: 10, step: 0.1, unit: 's', label: 'Team-out delay',
    tab: 'player', group: 'Co-op team rules', help: 'The show ends this long after the whole team is out.'},
});
export const TEST_TEAM_TUNING = defineTuning('test', {
  healthScale: {type: 'num', def: 1, min: 1, max: 4, step: 1, unit: 'players', label: 'Simulated team health',
    tab: 'quick', group: 'Test controls', help: 'Solo tests: enemy and House health as if this many players.'},
});
export const TEAM_KEYS = {...TEAM_RULES_TUNING.keys, testHealthScale: TEST_TEAM_TUNING.keys.healthScale};

export const TEAM_TUNING: readonly TuningDecl[] = [...TEAM_RULES_TUNING.decls, ...TEST_TEAM_TUNING.decls];
