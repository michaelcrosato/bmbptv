// RRRR (Room Reward Re-Roll): while sponsor gifts are on offer, a pad near the room's bottom-right corner re-rolls
// the gifts of a contestant who walks onto it: once each time they step on, as many times per run as their RRRR stat.
// The choice clock never runs out right after a re-roll.
import {dist2, keepWhere} from '../../core/core-api.ts';
import {isAlive, tellPlayer} from '../players/player-queries.ts';
import type {Sim} from '../sim-types.ts';
import {COLORS, floatText, sound, spark} from '../world/fx.ts';
import type {Player, World} from '../world/world-types.ts';
import {REROLL_PAD as PAD} from './rewards.data.ts';
import {offerGiftsFor} from './rewards.ts';

// Whether the pad is out: gifts on offer and someone still has a re-roll.
export function rerollPadOpen(w: World): boolean {
  return w.phase === 'intermission' && !w.team.giftChosen && w.team.gifts.length > 0 &&
    w.players.some(p => p.connected && p.rerolls > 0);
}

export function stepRerollPad(s: Sim): void {
  const open = rerollPadOpen(s.w), r2 = PAD.r * PAD.r;
  for (const p of s.w.players) {
    const on = open && isAlive(p) && dist2(p, PAD) < r2;
    if (on && !p.onPad && p.rerolls > 0 && s.w.team.gifts.some(g => g.owner === p.pid)) reroll(s, p);
    p.onPad = on;
  }
}

function reroll(s: Sim, p: Player): void {
  const t = s.w.team;
  keepWhere(t.gifts, g => g.owner !== p.pid);
  offerGiftsFor(s, p);
  p.rerolls--;
  t.giftT = Math.max(t.giftT, PAD.choiceLeft);
  spark(s, PAD.x, PAD.y, COLORS.gold, 24, 140);
  floatText(s, 'RE-ROLL!', PAD.x, PAD.y - 40, COLORS.gold, 1.4);
  sound(s, 'power', p.pid);
  tellPlayer(s, p, `New gifts! ${p.rerolls} re-roll${p.rerolls === 1 ? '' : 's'} left this run.`, 3);
}
