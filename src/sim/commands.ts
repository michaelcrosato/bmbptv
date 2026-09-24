// Commands: the only way menus, tools and the network change the game besides input frames. They arrive with a
// step's input, are checked like network data, and are recorded in sessions.
import {arr, INPUT_FRAME_SCHEMA, num, obj, oneOf, str, type InputFrame, type Schema} from '../core/core-api.ts';

export type Command =
  | {c: 'continue'}                                   // spend a free credit after the show ends
  | {c: 'claimLife'; pid: number}                     // an out player takes a spare life from a teammate
  | {c: 'choice'; pid: number; id: string}            // a room's choice screen (the Gauntlet class choice)
  | {c: 'ready'; pid: number}                         // this player is ready: ends a rule card or skips the walk-on
  | {c: 'gift'; pid: number; index: number}           // pick a sponsor gift from the gift panel
  | {c: 'join'; pid: number; name: string}            // co-op: a player joined or rejoined this slot
  | {c: 'leave'; pid: number}                         // co-op: a player left; their vehicle stays behind
  | {c: 'moves'; pid: number; frames: InputFrame[]}    // co-op: a guest's older frames in a catch-up step (movement)
  | {c: 'dev'; action: string; arg: string}           // a Dev Mode action (solo only)
  | {c: 'tune'; key: string; value: string};          // a Dev Mode tuning change (value as JSON text)

const pid = num({min: 0, max: 3, int: true});
const SCHEMAS: Record<Command['c'], Schema<Command>> = {
  continue: obj({c: oneOf('continue')}) as Schema<Command>,
  claimLife: obj({c: oneOf('claimLife'), pid}) as Schema<Command>,
  choice: obj({c: oneOf('choice'), pid, id: str({max: 24, pattern: /^[\w-]+$/})}) as Schema<Command>,
  ready: obj({c: oneOf('ready'), pid}) as Schema<Command>,
  gift: obj({c: oneOf('gift'), pid, index: num({min: 0, max: 8, int: true})}) as Schema<Command>,
  join: obj({c: oneOf('join'), pid, name: str({max: 20})}) as Schema<Command>,
  leave: obj({c: oneOf('leave'), pid}) as Schema<Command>,
  moves: obj({c: oneOf('moves'), pid, frames: arr(INPUT_FRAME_SCHEMA, {max: 4})}) as Schema<Command>,
  dev: obj({c: oneOf('dev'), action: str({max: 40, pattern: /^[\w.:-]+$/}), arg: str({max: 80})}) as Schema<Command>,
  tune: obj({c: oneOf('tune'), key: str({max: 60, pattern: /^[\w.-]+$/}), value: str({max: 80})}) as Schema<Command>,
};

// A command from outside (network, a saved session): the checked copy, or null.
export function checkCommand(value: unknown): Command | null {
  if (typeof value !== 'object' || value === null) return null;
  const c = (value as {c?: unknown}).c;
  // Own entries only: {c: 'constructor'} names no command (a prototype member is not a schema).
  if (typeof c !== 'string' || !Object.hasOwn(SCHEMAS, c)) return null;
  const schema = SCHEMAS[c as Command['c']];
  const errors: string[] = [];
  return schema.check(value, 'command', errors) ?? null;
}

export const MAX_COMMANDS_PER_STEP = 8;
