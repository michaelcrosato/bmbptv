// Garage Sale Weapons (a Challenge Card): each shot of a contestant's gun on foot, their own or a special, has a small
// chance to jam it. A jammed gun won't fire until the player presses any buttons three times (a trigger press counts).
import type {InputFrame} from '../../core/core-api.ts';
import {cardOn} from '../contestant/challenge-cards.ts';
import {CARD_RULES} from '../contestant/challenge-cards.data.ts';
import {tellPlayer} from '../players/player-queries.ts';
import {COLORS, floatText, sound} from '../world/fx.ts';
import {rand, type Sim} from '../world/sim-context.ts';
import type {Player} from '../world/world-types.ts';
import {WEAPON_TEXT} from './weapons.data.ts';

// After a shot on foot: maybe the gun jams.
export function rollJam(s: Sim, p: Player): void {
  if (p.vehicle || !cardOn(s, 'garageSale') || rand(s, 'jams') >= CARD_RULES.jamChance) return;
  p.jam = CARD_RULES.jamPresses;
  floatText(s, 'JAMMED!', p.x, p.y - 30, COLORS.pink, 1.3);
  sound(s, 'warning', p.pid);
  tellPlayer(s, p, WEAPON_TEXT.jamCaption, 3);
}

// Presses while jammed: every button press this frame, plus pulling the trigger again.
export function clearJam(s: Sim, p: Player, input: InputFrame, last: InputFrame): void {
  const presses = input.action + input.exit + input.room + bits(input.extra) + (input.fire && !last.fire ? 1 : 0);
  if (!presses) return;
  p.jam = Math.max(0, p.jam - presses);
  sound(s, 'click', p.pid);
  if (p.jam === 0) floatText(s, WEAPON_TEXT.unjammed, p.x, p.y - 30, COLORS.cyan, 1);
}

function bits(n: number): number {
  let count = 0;
  for (let v = n; v > 0; v >>= 1) count += v & 1;
  return count;
}
