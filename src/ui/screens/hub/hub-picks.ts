// The hub's PERKS and CARDS panels. A perk card says what the perk takes (slots and points) and does; pressing it
// unlocks the perk (Prize Money), then equips or takes it off. The line above says how many slots and points are used
// and that one Space-bar perk is worn at a time. A Challenge Card unlocks, then is picked for the next show, up to
// the card slots; each says what it does.
import {formatMoney, t, upper} from '../../../lang/lang-api.ts';
import {PERK_IDS, PERKS, soloValue, type CardId, type PerkId} from '../../../sim/sim-api.ts';
import {h, setAttr, setText, uiButton} from '../../kit/ui-dom.ts';
import {CARD_IDS, type Contestant} from '../contestants/contestant-model.ts';
import {cardProblem, perkProblem, perkUse, priceOf} from '../contestants/contestant-shop.ts';
import {cardLines, cardName, perkLines, perkName} from '../contestants/contestant-words.ts';
import type {HubRow} from './hub-stats.ts';

export interface PickOps { perk(id: PerkId): void; card(id: CardId): void }

// What pressing a card does now (its bottom line), and whether it can do anything (greyed when not).
interface PickState { owned: boolean; price: number | null; picked: boolean; problem: string }
function stateLine(p: PickState, verb: 'EQUIP' | 'PICK'): string {
  if (!p.owned) return upper(p.price === null ? t('hub.locked') : t('hub.unlock', {price: formatMoney(p.price)}));
  if (p.picked) return upper(t(verb === 'EQUIP' ? 'hub.equipped_state' : 'hub.picked_state'));
  return p.problem || upper(t(verb === 'EQUIP' ? 'hub.press_equip' : 'hub.press_pick'));
}
const stuck = (p: PickState, c: Contestant): boolean =>
  !p.owned ? p.price === null || p.price > c.money : !p.picked && !!p.problem;

function showState(root: HTMLElement, line: HTMLElement, c: Contestant, p: PickState, verb: 'EQUIP' | 'PICK'): void {
  setText(line, stateLine(p, verb));
  setAttr(root, 'aria-pressed', String(p.picked));
  setAttr(root, 'aria-disabled', stuck(p, c) ? 'true' : null);
}

function perkCard(doc: Document, id: PerkId, ops: PickOps): HubRow {
  const perk = PERKS[id], state = h(doc, 'small', {class: 'hub-pick-state', id: `hubPerkState-${id}`});
  const kicker = upper(t('hub.perk_kicker', {kind: t(perk.action ? 'hub.perk_kind_action' : 'hub.perk_kind'),
    slots: t('hub.slots', {count: perk.slots}), points: t('hub.points', {count: perk.points})}));
  const root = uiButton(doc, [h(doc, 'small', {class: 'hub-kicker', text: kicker}), h(doc, 'b', {text: perkName(id)}),
    ...perkLines(id).map(line => h(doc, 'span', {text: line})), state],
  () => ops.perk(id), {class: 'hub-pick', id: `hubPerk-${id}`, 'data-perk': id});
  return {root, sync: c => showState(root, state, c, {owned: c.perks.includes(id),
    price: priceOf(c, {kind: 'perk', id}), picked: c.equipped.includes(id), problem: perkProblem(c, id)}, 'EQUIP')};
}

function challengeCard(doc: Document, id: CardId, ops: PickOps): HubRow {
  const state = h(doc, 'small', {class: 'hub-pick-state', id: `hubCardState-${id}`});
  const root = uiButton(doc, [h(doc, 'b', {text: cardName(id)}),
    ...cardLines(id).map(line => h(doc, 'span', {text: line})), state],
  () => ops.card(id), {class: 'hub-pick hub-card', id: `hubCard-${id}`, 'data-card': id});
  return {root, sync: c => showState(root, state, c, {owned: c.cards.includes(id),
    price: priceOf(c, {kind: 'card', id}), picked: c.chosen.includes(id), problem: cardProblem(c, id)}, 'PICK')};
}

// A panel: a line of what is in use, then the cards.
function panel(doc: Document, lineId: string, rows: HubRow[], line: (c: Contestant) => string): HubRow {
  const head = h(doc, 'p', {class: 'hub-use', id: lineId});
  return {root: h(doc, 'section', {}, head, h(doc, 'div', {class: 'hub-picks'}, ...rows.map(r => r.root))),
    sync: c => { setText(head, line(c)); rows.forEach(r => r.sync(c)); }};
}

export function perksPanel(doc: Document, ops: PickOps): HubRow {
  return panel(doc, 'hubPerkUse', PERK_IDS.map(id => perkCard(doc, id, ops)), c => upper(t('hub.perk_use', {
    slots: perkUse(c, 'slots'), max_slots: soloValue(c.build, 'perkSlots'), points: perkUse(c, 'points'),
    max_points: soloValue(c.build, 'perkPoints')})));
}

export function cardsPanel(doc: Document, ops: PickOps): HubRow {
  return panel(doc, 'hubCardUse', CARD_IDS.map(id => challengeCard(doc, id, ops)), c =>
    upper(t('hub.card_use', {used: c.chosen.length, max: soloValue(c.build, 'cardSlots')})));
}
