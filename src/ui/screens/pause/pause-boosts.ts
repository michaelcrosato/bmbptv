// The pause screen's run panel: your perk (or why it is off), your weapon and vehicle, and every sponsor bonus.
import {lineText, t, upper} from '../../../lang/lang-api.ts';
import {BOOSTS, boostStat, bonusValue, giftBonusText, perksEnabled, vehicleName, weaponLabel, type BoostId,
  type Player, type Sim, type VehicleType} from '../../../sim/sim-api.ts';
import {perkName} from '../contestants/contestant-words.ts';
import {h} from '../../kit/ui-dom.ts';

const ride = (type: VehicleType): string => lineText(vehicleName(type));
function perkHeading(s: Sim, p: Player): string {
  if (!p.perks.length) return upper(t('pause.no_perks'));
  if (!perksEnabled(s)) return upper(t('pause.perks_off'));
  return p.perks.map(perkName).reduce((first, second) => t('pause.perk_join', {first, second}));
}

export function boostsPanel(doc: Document, s: Sim, p: Player): HTMLElement {
  const ids = Object.keys(BOOSTS) as BoostId[];
  const rows = ids.map(id => h(doc, 'div', {class: 'pause-boost-row'}, h(doc, 'span', {text: lineText(boostStat(id))}),
    h(doc, 'strong', {text: lineText(giftBonusText(id, bonusValue(s, p, id)))})));
  const v = p.vehicle;
  const rideLine = v ? t('pause.ride', {vehicle: ride(v.type), count: v.hp, seconds: Math.ceil(v.ttl)}) : '';
  const parked = p.parked ? t('pause.parked', {vehicle: ride(p.parked.type), seconds: Math.ceil(p.parked.ttl)}) : '';
  // Only a room with an action (T) is told to use it: Wars of Geometry and the secret rooms have none.
  return h(doc, 'section', {class: 'pause-boosts', id: 'runBoosts', 'aria-label': t('pause.boosts')},
    h(doc, 'h3', {text: perkHeading(s, p)}),
    !perksEnabled(s) ? h(doc, 'p', {text: t(s.room?.action ? 'pause.themed.action' : 'pause.themed.none')}) : null,
    h(doc, 'p', {class: 'pause-weapon', text: lineText(weaponLabel(s, p))}),
    rideLine ? h(doc, 'p', {text: rideLine}) : null,
    parked ? h(doc, 'p', {text: parked}) : null,
    h(doc, 'h3', {text: upper(t('pause.your_bonuses', {count: p.bonusCount}))}),
    h(doc, 'div', {class: 'pause-boost-rows'}, ...rows),
    h(doc, 'p', {class: 'dlg-small', text: t('pause.bonus_note')}));
}
