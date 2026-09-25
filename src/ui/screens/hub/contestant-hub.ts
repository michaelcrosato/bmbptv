// The contestant hub: the selected contestant's Prize Money, the five paired stats with their sliders, the
// independent upgrades, perks and Challenge Cards, in four tabs, and START THE SHOW. Every change is read against
// the saved contestant first (another tab may have banked a show) and saved at once. From the co-op lobby the main
// button goes back to the lobby instead.
import {money} from '../../../core/core-api.ts';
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
const NOT_SAVED = 'This browser could not save that. Check that site storage is allowed.';

const shows = (n: number) => `${n} SHOW${n === 1 ? '' : 'S'}`;
function moneyLine(c: Contestant): string {
  return c.veteran ? 'VETERAN (TEST) · EVERYTHING UNLOCKED · BANKS NO PRIZE MONEY' :
    `PRIZE MONEY ${money(c.money)} · ${shows(c.runs)} · ${money(c.earned)} WON IN ALL`;
}

// Why an item cannot be bought now.
function whyNot(c: Contestant, item: ShopItem, what: string): string {
  const price = priceOf(c, item);
  if (c.veteran) return 'The Veteran has everything already.';
  if (maxedOut(c, item)) return `${what}: already bought.`;
  if (price === null) return `${what}: locked until both sides reach level 3.`;
  return `Not enough Prize Money: ${money(price)} needed, ${money(c.money)} in the bank.`;
}

function panels(doc: Document, ops: HubOps & {perk(id: PerkId): void; card(id: CardId): void}): HubRow[] {
  const stats = STAT_PAIRS.map(p => pairRow(doc, p, ops));
  const solos = (Object.keys(SOLO_TABLE) as SoloId[]).map(id => soloRow(doc, id, ops));
  const group = (rows: HubRow[], cls: string, note: string): HubRow => ({
    root: h(doc, 'section', {class: cls}, h(doc, 'p', {class: 'hub-use', text: note}), ...rows.map(r => r.root)),
    sync: c => rows.forEach(r => r.sync(c))});
  return [group(stats, 'hub-stats', 'Buy each side up to level 3. With both sides at 3 the slider opens: slide ' +
    'toward the stat you want more of; the other side pays for it.'),
  group(solos, 'hub-solos', 'Upgrades of their own: more perk slots and points, a Challenge Card slot, and a ' +
    'Discount on everything.'), perksPanel(doc, ops), cardsPanel(doc, ops)];
}

export function contestantHub(ctx: ScreenCtx, arg?: unknown): ScreenInstance {
  const {doc, actions, view} = ctx, lobby = !!(arg as HubArgs | undefined)?.lobby;
  let cur = pickedContestant(view.contestants());
  const f = dialogFrame(doc, {id: 'hub', eyebrow: 'CONTESTANT HUB', title: cur?.name ?? 'NO CONTESTANT',
    note: cur ? moneyLine(cur) : 'Choose a contestant first.', width: 900, back: () => ctx.pop(), cls: 'hub-dlg'});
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
    setText(status, !next ? fail(c) : saved ? done(next) : NOT_SAVED);
    sync(saved ? next : c);
  };
  const buy = (item: ShopItem, what: string) => change(c => buyItem(c, item), c => whyNot(c, item, what),
    c => `Bought ${itemName(c, item)}. ${money(c.money)} left.`);
  const rows = panels(doc, {
    buy,
    slide: (pair, pos) => change(c => setSlider(c, pair, pos), () => '', () => ''),
    perk: id => (cur?.perks.includes(id) ? change(c => toggleEquip(c, id), c => perkProblem(c, id),
      c => (c.equipped.includes(id) ? `Equipped ${perkName(id)}.` : `Took off ${perkName(id)}.`)) :
      buy({kind: 'perk', id}, perkName(id))),
    card: id => (cur?.cards.includes(id) ? change(c => toggleCard(c, id), c => cardProblem(c, id),
      c => (c.chosen.includes(id) ? 'Card picked for the next show.' : 'Card put back.')) :
      buy({kind: 'card', id}, 'This card')),
  });
  const [stats, solos, perks, cards] = rows.map(r => r.root) as [HTMLElement, HTMLElement, HTMLElement, HTMLElement];
  const tabs = menuTabs(doc, [{id: 'hubStats', label: 'Stats', panel: stats},
    {id: 'hubUpgrades', label: 'Upgrades', panel: solos}, {id: 'hubPerks', label: 'Perks', panel: perks},
    {id: 'hubCards', label: 'Cards', panel: cards}], 'Contestant hub sections', f.body, i => { lastTab = i; }, lastTab);
  f.header.after(tabs.nav);
  f.body.append(stats, solos, perks, cards);
  const main = lobby ? uiButton(doc, 'BACK TO THE LOBBY', () => ctx.pop(), {class: 'primary', id: 'hubLobby'}) :
    uiButton(doc, 'START THE SHOW', () => { actions.unlockAudio(); actions.startShow(); },
      {class: 'primary hub-start', id: 'hubStart'});
  main.disabled = !cur;
  f.footer.classList.add('hub-footer');
  f.footer.append(status, main);
  if (cur) sync(cur);
  return {root: f.root, label: f.label, focus: () => (cur ? main : f.backButton), back: () => ctx.pop(),
    primary: () => main.click(), tick: follow};
}
