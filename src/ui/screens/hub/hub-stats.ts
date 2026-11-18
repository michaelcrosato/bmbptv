// The hub's STATS and UPGRADES rows. A pair: the left stat, the slider and the pair's next upgrade, the right stat;
// each side shows its value and buys its next level. The slider stays greyed out until both sides reach level 3,
// then reaches one step further each way with each of the pair's 4th, 5th and 6th upgrades. An independent upgrade:
// its value, the next one, and BUY. Every row follows the contestant through sync().
import {money} from '../../../core/core-api.ts';
import {SOLO_TABLE, sliderRange, soloValue, statValue, type PairId, type SoloId,
  type StatId} from '../../../sim/sim-api.ts';
import {h, setAttr, setText, uiButton} from '../../kit/ui-dom.ts';
import type {Contestant} from '../contestants/contestant-model.ts';
import {maxedOut, priceOf, TOP_LEVEL, type ShopItem} from '../contestants/contestant-shop.ts';
import {pairName, soloName, soloText, statName, statText, tierName} from '../contestants/contestant-words.ts';

export interface HubOps {
  buy(item: ShopItem, what: string): void;
  slide(pair: PairId, pos: number): void;
}
export interface HubRow { root: HTMLElement; sync(c: Contestant): void }

// A BUY button: the price (or MAX, or LOCKED); greyed (but still focusable, to say why) when it cannot be bought.
function buyButton(doc: Document, id: string, item: ShopItem, what: string, ops: HubOps):
  {button: HTMLButtonElement; sync(c: Contestant, label: string): void} {
  const button = uiButton(doc, '', () => ops.buy(item, what), {class: 'secondary hub-buy', id});
  return {button, sync: (c, label) => {
    const price = priceOf(c, item), top = maxedOut(c, item);
    setText(button, top ? 'MAX' : price === null ? `${label} · LOCKED` : `${label} · ${money(price)}`);
    setAttr(button, 'aria-disabled', price === null || price > c.money ? 'true' : null);
    setAttr(button, 'aria-label', top ? `${what}: bought` : price === null ? `${what}: locked` :
      `Buy ${what} for ${money(price)}`);
  }};
}

function side(doc: Document, stat: StatId, ops: HubOps): HubRow {
  const value = h(doc, 'b', {class: 'hub-value', id: `hubValue-${stat}`});
  const level = h(doc, 'span', {class: 'hub-level', id: `hubLevel-${stat}`});
  const buy = buyButton(doc, `hubBuy-${stat}`, {kind: 'level', stat}, `${statName(stat)} next level`, ops);
  const root = h(doc, 'div', {class: 'hub-side'}, h(doc, 'span', {class: 'hub-stat', text: statName(stat)}), value,
    level, buy.button);
  return {root, sync: c => {
    const lv = c.build.levels[stat];
    setText(value, statText(stat, statValue(c.build, stat)));
    setText(level, `LEVEL ${lv}/${TOP_LEVEL}`);
    buy.sync(c, `LV ${Math.min(TOP_LEVEL, lv + 1)}`);
  }};
}

export function pairRow(doc: Document, pair: {id: PairId; left: StatId; right: StatId}, ops: HubOps): HubRow {
  const left = side(doc, pair.left, ops), right = side(doc, pair.right, ops), id = pair.id;
  const slider = h(doc, 'input', {type: 'range', id: `hubSlider-${id}`, min: -1, max: 1, step: 1, value: 0,
    'aria-label': `Slider between ${statName(pair.left)} and ${statName(pair.right)}`});
  slider.addEventListener('input', () => ops.slide(id, Number(slider.value)));
  const reach = h(doc, 'span', {class: 'hub-reach', id: `hubReach-${id}`});
  const tier = buyButton(doc, `hubTier-${id}`, {kind: 'tier', pair: id}, `${pairName(id)} next upgrade`, ops);
  const root = h(doc, 'section', {class: 'hub-pair', 'data-pair': id, 'aria-label': pairName(id)}, left.root,
    h(doc, 'div', {class: 'hub-mid'}, slider, reach, tier.button), right.root);
  return {root, sync: c => {
    left.sync(c);
    right.sync(c);
    const range = sliderRange(c.build, id), pos = c.build.sliders[id];
    // Nothing to slide yet (locked, or open with no 4th upgrade): disabled, the knob in the middle.
    const still = range < 1;
    slider.disabled = still;
    slider.min = String(still ? -1 : -range);
    slider.max = String(still ? 1 : range);
    if (slider.value !== String(still ? 0 : pos)) slider.value = String(still ? 0 : pos);
    setAttr(slider, 'aria-valuetext', `${statName(pair.left)} ${statText(pair.left, statValue(c.build, pair.left))}, ` +
      `${statName(pair.right)} ${statText(pair.right, statValue(c.build, pair.right))}`);
    setText(reach, range < 0 ? 'SLIDER LOCKED · BOTH SIDES TO LEVEL 3' : range === 0 ?
      'SLIDER OPEN · THE 4TH UPGRADE MOVES IT' : `SLIDE ${range} STEP${range === 1 ? '' : 'S'} EITHER WAY`);
    tier.sync(c, tierName(c.build.tiers[id]));
  }};
}

export function soloRow(doc: Document, id: SoloId, ops: HubOps): HubRow {
  const t = SOLO_TABLE[id];
  const value = h(doc, 'b', {class: 'hub-value', id: `hubSolo-${id}`});
  const next = h(doc, 'span', {class: 'hub-level', id: `hubNext-${id}`});
  const buy = buyButton(doc, `hubBuy-${id}`, {kind: 'solo', id}, `${soloName(id)} upgrade`, ops);
  const root = h(doc, 'div', {class: 'hub-solo', 'data-solo': id},
    h(doc, 'span', {class: 'hub-stat', text: soloName(id)}), value, next, buy.button);
  return {root, sync: c => {
    const lv = c.build.solo[id], nextValue = t.values[lv + 1];
    setText(value, soloText(id, soloValue(c.build, id)));
    setText(next, nextValue === undefined ? 'AT THE TOP' : `NEXT ${soloText(id, nextValue)}`);
    buy.sync(c, 'BUY');
  }};
}
