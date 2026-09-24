// The pause screen's run panel: your perk (or why it is off), your weapon and vehicle, and every sponsor bonus.
import {BOOSTS, STARTING_PERKS, bonusValue, giftBonusText, perksEnabled, weaponLabel, type BoostId, type Player,
  type Sim} from '../../../sim/sim-api.ts';
import {h} from '../../kit/ui-dom.ts';

const RIDES: Record<string, string> = {jeep: 'JEEP', helicopter: 'HUEY', tank: 'TANK'};
// Only a room with an action (T) is told to use it: Wars of Geometry and the secret rooms have none.
const THEMED_NOTE = {action: 'Themed room: use its room action. Earned sponsor stats stay active.',
  none: 'Themed room: earned sponsor stats stay active.'};

function perkHeading(s: Sim, p: Player): string {
  if (!p.perks.length) return 'NO PERKS EQUIPPED';
  if (!perksEnabled(s)) return 'PERKS DISABLED HERE';
  return p.perks.map(id => `${id} · ${STARTING_PERKS[id].name.toUpperCase()}`).join(' + ');
}

export function boostsPanel(doc: Document, s: Sim, p: Player): HTMLElement {
  const ids = Object.keys(BOOSTS) as BoostId[];
  const double = perksEnabled(s) && p.perks.includes('G');
  const rows = ids.map(id => h(doc, 'div', {class: 'pause-boost-row'}, h(doc, 'span', {text: BOOSTS[id].stat}),
    h(doc, 'strong', {text: giftBonusText(id, bonusValue(s, p, id))})));
  const v = p.vehicle;
  const ride = v ? `${RIDES[v.type] ?? 'RIDE'} · ${v.hp} armor hit${v.hp === 1 ? '' : 's'} left · ` +
    `${Math.ceil(v.ttl)} seconds. E or B to leave.` : '';
  const parked = p.parked ? `Your ${RIDES[p.parked.type] ?? 'RIDE'} waits outside for the next room that allows it ` +
    `(${Math.ceil(p.parked.ttl)} seconds left).` : '';
  return h(doc, 'section', {class: 'pause-boosts', id: 'runBoosts', 'aria-label': 'Perk and bonuses'},
    h(doc, 'h3', {text: perkHeading(s, p)}),
    !perksEnabled(s) ? h(doc, 'p', {text: s.room?.action ? THEMED_NOTE.action : THEMED_NOTE.none}) : null,
    h(doc, 'p', {class: 'pause-weapon', text: weaponLabel(s, p)}),
    ride ? h(doc, 'p', {text: ride}) : null,
    parked ? h(doc, 'p', {text: parked}) : null,
    h(doc, 'h3', {text: `YOUR BONUSES · ${p.bonusCount}${double ? ' · NEXT GIFT ×2' : ''}`}),
    h(doc, 'div', {class: 'pause-boost-rows'}, ...rows),
    h(doc, 'p', {class: 'dlg-small', text: 'Gift bonuses stay through hits and continues. A new run resets them. ' +
      'Your contestant upgrades and Challenge Cards are part of these totals.'}));
}
