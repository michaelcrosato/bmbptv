// The local player's input while a menu is open over live play (a 52in1 round never pauses: its map opens over the
// show): the player stands still behind it, keeping their aim, rather than walking on unseen.
import {NEUTRAL_INPUT, type InputFrame} from '../../core/core-api.ts';

export function behindMenu(frame: InputFrame, menuOpen: boolean): InputFrame {
  return menuOpen ? {...NEUTRAL_INPUT, aim: frame.aim} : frame;
}
