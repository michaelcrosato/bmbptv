// The pause screen's run panel: your perk (or why it is off), your weapon and vehicle, and every sponsor bonus.
import {lineText} from '../../../lang/lang-api.ts';
import {BOOSTS, boostStat, bonusValue, giftBonusText, perksEnabled, vehicleName, weaponLabel, type BoostId,
  type Player, type Sim, type VehicleType} from '../../../sim/sim-api.ts';
import {perkName} from '../contestants/contestant-words.ts';
import {h} from '../../kit/ui-dom.ts';

const ride = (type: VehicleType): string => lineText(vehicleName(type));
// Only a room with an action (T) is told to use it: Wars of Geometry and the secret rooms have none.
const THEMED_NOTE = {action: 'Themed room: use its room action. Earned sponsor stats stay active.',
  none: 'Themed room: earned sponsor stats stay active.'};

function perkHeading(s: Sim, p: Player): string {
  if (!p.perks.length) return 'NO PERKS EQUIPPED';
  if (!perksEnabled(s)) return 'PERKS DISABLED HERE';
  return p.perks.map(perkName).join(' + ');
}

export function boostsPanel(doc: Document, s: Sim, p: Player): HTMLElement {
  const ids = Object.keys(BOOSTS) as BoostId[];
  const rows = ids.map(id => h(doc, 'div', {class: 'pause-boost-row'}, h(doc, 'span', {text: lineText(boostStat(id))}),
    h(doc, 'strong', {text: lineText(giftBonusText(id, bonusValue(s, p, id)))})));
  const v = p.vehicle;
  const rideLine = v ? `${ride(v.type)} · ${v.hp} armor hit${v.hp === 1 ? '' : 's'} left · ` +
    `${Math.ceil(v.ttl)} seconds. E or B to leave.` : '';
  const parked = p.parked ? `Your ${ride(p.parked.type)} waits outside for the next room that allows it ` +
    `(${Math.ceil(p.parked.ttl)} seconds left).` : '';
  return h(doc, 'section', {class: 'pause-boosts', id: 'runBoosts', 'aria-label': 'Perk and bonuses'},
    h(doc, 'h3', {text: perkHeading(s, p)}),
    !perksEnabled(s) ? h(doc, 'p', {text: s.room?.action ? THEMED_NOTE.action : THEMED_NOTE.none}) : null,
    h(doc, 'p', {class: 'pause-weapon', text: lineText(weaponLabel(s, p))}),
    rideLine ? h(doc, 'p', {text: rideLine}) : null,
    parked ? h(doc, 'p', {text: parked}) : null,
    h(doc, 'h3', {text: `YOUR BONUSES · ${p.bonusCount}`}),
    h(doc, 'div', {class: 'pause-boost-rows'}, ...rows),
    h(doc, 'p', {class: 'dlg-small', text: 'Gift bonuses stay through hits and continues. A new run resets them. ' +
      'Your contestant upgrades, Challenge Cards and perks are part of these totals.'}));
}
