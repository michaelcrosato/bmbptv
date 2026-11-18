// The contestant hub: the selected contestant's Prize Money, the five paired stats with their sliders, the
// independent upgrades, perks and Challenge Cards, in four tabs, and START THE SHOW. Every change is read against
// the saved contestant first (another tab may have banked a show) and saved at once. From the co-op lobby the main
// button goes back to the lobby instead.
import {formatMoney, t, upper} from '../../../lang/lang-api.ts';
import {SOLO_TABLE, STAT_PAIRS, type CardId, type PerkId, type SoloId} from '../../../sim/sim-api.ts';
import {dialogFrame, menuTabs} from '../../kit/dialog-frame.ts';
import {h, setText, uiButton} from '../../kit/ui-dom.ts';
import type {ScreenCtx, ScreenInstance} from '../../ui-api.ts';
import {pickedContestant, withPicked, type Contestant} from '../contestants/contestant-model.ts';
import {buyItem, maxedOut, perkProblem, priceOf, setSlider, toggleCard, toggleEquip, cardProblem,
  type ShopItem} from '../contestants/contestant-shop.ts';
import {itemName, perkName} from '../contestants/contestant-words.ts';
import {cardsPanel, perksPanel} from './hub-picks.ts';
import {pairRow, soloRow, type HubOps, type HubRow} from './hub-stats.ts';
import './hub.css';

export interface HubArgs { lobby?: boolean }         // opened for the co-op lobby: the main button returns there

let lastTab = 0; // the tab last used, for this page

function moneyLine(c: Contestant): string {
  return upper(c.veteran ? t('hub.veteran_line') : t('hub.money_line', {money: formatMoney(c.money), count: c.runs,
    earned: formatMoney(c.earned)}));
}

// The hub's heading: the contestant's name as typed, or the Veteran's own.
const heading = (c: Contestant | null): string =>
  (!c ? upper(t('hub.no_contestant')) : c.veteran ? upper(t('roster.veteran.name')) : c.name);

// Why an item cannot be bought now.
function whyNot(c: Contestant, item: ShopItem, what: string): string {
  const price = priceOf(c, item);
  if (c.veteran) return t('hub.why.veteran');
  if (maxedOut(c, item)) return t('hub.why.bought', {what});
  if (price === null) return t('hub.why.locked', {what});
  return t('hub.why.money', {price: formatMoney(price), money: formatMoney(c.money)});
}

function panels(doc: Document, ops: HubOps & {perk(id: PerkId): void; card(id: CardId): void}): HubRow[] {
  const stats = STAT_PAIRS.map(p => pairRow(doc, p, ops));
  const solos = (Object.keys(SOLO_TABLE) as SoloId[]).map(id => soloRow(doc, id, ops));
  const group = (rows: HubRow[], cls: string, note: string): HubRow => ({
    root: h(doc, 'section', {class: cls}, h(doc, 'p', {class: 'hub-use', text: note}), ...rows.map(r => r.root)),
    sync: c => rows.forEach(r => r.sync(c))});
  return [group(stats, 'hub-stats', t('hub.stats_note')), group(solos, 'hub-solos', t('hub.solos_note')),
    perksPanel(doc, ops), cardsPanel(doc, ops)];
}

export function contestantHub(ctx: ScreenCtx, arg?: unknown): ScreenInstance {
  const {doc, actions, view} = ctx, lobby = !!(arg as HubArgs | undefined)?.lobby;
  let cur = pickedContestant(view.contestants());
  const f = dialogFrame(doc, {id: 'hub', eyebrow: upper(t('hub.eyebrow')), title: heading(cur),
    note: cur ? moneyLine(cur) : t('hub.choose_first'), width: 900, back: () => ctx.pop(), cls: 'hub-dlg'});
  f.note.id = 'hubMoney';
  const status = h(doc, 'p', {class: 'hub-status', id: 'hubStatus', role: 'status', 'aria-live': 'polite'});
  let shown = '';
  const sync = (c: Contestant) => {
    cur = c;
    shown = JSON.stringify(c);
    setText(f.note, moneyLine(c));
    rows.forEach(r => r.sync(c));
  };
  // Follows the saved contestant while open (Prize Money banked in another tab, say).
  const follow = () => {
    const c = pickedContestant(view.contestants());
    if (c && JSON.stringify(c) !== shown) sync(c);
  };
  // Apply a change to the saved contestant; the status line says what happened (done) or why nothing did (fail).
  const change = (op: (c: Contestant) => Contestant | null, fail: (c: Contestant) => string,
    done: (c: Contestant) => string) => {
    const r = view.contestants(), c = pickedContestant(r);
    if (!c) return;
    const next = op(c);
    const saved = next && actions.saveContestants(withPicked(r, next));
    setText(status, !next ? fail(c) : saved ? done(next) : t('hub.not_saved'));
    sync(saved ? next : c);
  };
  const buy = (item: ShopItem, what: string) => change(c => buyItem(c, item), c => whyNot(c, item, what),
    c => t('hub.bought', {what: itemName(c, item), money: formatMoney(c.money)}));
  const rows = panels(doc, {
    buy,
    slide: (pair, pos) => change(c => setSlider(c, pair, pos), () => '', () => ''),
    perk: id => (cur?.perks.includes(id) ? change(c => toggleEquip(c, id), c => perkProblem(c, id),
      c => t(c.equipped.includes(id) ? 'hub.equipped' : 'hub.took_off', {perk: perkName(id)})) :
      buy({kind: 'perk', id}, perkName(id))),
    card: id => (cur?.cards.includes(id) ? change(c => toggleCard(c, id), c => cardProblem(c, id),
      c => t(c.chosen.includes(id) ? 'hub.card_picked' : 'hub.card_back')) :
      buy({kind: 'card', id}, t('hub.this_card'))),
  });
  const [stats, solos, perks, cards] = rows.map(r => r.root) as [HTMLElement, HTMLElement, HTMLElement, HTMLElement];
  const tabs = menuTabs(doc, [{id: 'hubStats', label: t('hub.tabs.stats'), panel: stats},
    {id: 'hubUpgrades', label: t('hub.tabs.upgrades'), panel: solos},
    {id: 'hubPerks', label: t('hub.tabs.perks'), panel: perks},
    {id: 'hubCards', label: t('hub.tabs.cards'), panel: cards}], t('hub.sections'), f.body, i => { lastTab = i; },
  lastTab);
  f.header.after(tabs.nav);
  f.body.append(stats, solos, perks, cards);
  const main = lobby ? uiButton(doc, upper(t('hub.back_to_lobby')), () => ctx.pop(),
    {class: 'primary', id: 'hubLobby'}) :
    uiButton(doc, upper(t('hub.start')), () => { actions.unlockAudio(); actions.startShow(); },
      {class: 'primary hub-start', id: 'hubStart'});
  main.disabled = !cur;
  f.footer.classList.add('hub-footer');
  f.footer.append(status, main);
  if (cur) sync(cur);
  return {root: f.root, label: f.label, focus: () => (cur ? main : f.backButton), back: () => ctx.pop(),
    primary: () => main.click(), tick: follow};
}
