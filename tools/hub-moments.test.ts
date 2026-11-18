// index.html's hub:moment tags (AI Hub Session Protocol v1, *Moments*) are the game's moments: the hub reads each
// one with its own parser (tools/hub/round.js), and the ids, verbs, seconds and goals match the simulation's table
// (src/sim/moments/moments.data.ts) and the goals' English lines; hub:multiplayer offers moments to 1-4 players.
import {readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';
import {lineText} from '../src/lang/lang-api.ts';
import {ROOM_SIMS} from '../src/rooms/room-sims.ts';
import {DATA_ROOMS} from '../src/content/content-api.ts';
import {MOMENT_TABLE, momentGoal} from '../src/sim/sim-api.ts';

// The hub's own parsers, from its vendored (untyped) JavaScript.
interface HubRound {
  parseMoments(list: string[]): {moments: {id: string; verb: string; seconds: number; goal: string}[];
    problems: string[]};
  parseMultiplayer(text: string): {modes: {key: string; seats: [number, number]}[]; problems: string[]};
}
const {parseMoments, parseMultiplayer} = await import(new URL('./hub/round.js', import.meta.url).href) as HubRound;
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const tags = (name: string): string[] =>
  [...html.matchAll(new RegExp(`<meta name="hub:${name}" content="([^"]*)">`, 'g'))].map(m => m[1] as string);

describe('the page\'s moments', () => {
  it('read as 52in1 reads them, and are the simulation\'s moments, goals in English', () => {
    const {moments, problems} = parseMoments(tags('moment'));
    expect(problems).toEqual([]);
    expect(moments).toEqual(MOMENT_TABLE.map(m => ({id: m.id, verb: m.verb, seconds: m.seconds,
      goal: lineText(momentGoal(m))})));
  });

  it('are offered in hub:multiplayer, for one to four players, beside every other mode', () => {
    const {modes, problems} = parseMultiplayer(tags('multiplayer')[0] ?? '');
    expect(problems).toEqual([]);
    expect(modes.map(m => `${m.key} ${m.seats.join('-')}`)).toEqual(['parallel 1-4', 'shared-world co-op 1-4',
      'moments 1-4', 'same-screen co-op 2-4']);
  });

  it('each opens in a room the game has', () => {
    const rooms = new Set([...DATA_ROOMS.map(r => r.id), ...ROOM_SIMS.map(r => r.id)]);
    for (const m of MOMENT_TABLE) expect(rooms).toContain(m.room);
  });
});
