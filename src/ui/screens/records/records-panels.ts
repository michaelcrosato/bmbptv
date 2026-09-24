// Player records panels built from the records service's view: the stats tiles and groups, the prize shelf and the
// awards. Plain text in, elements out.
import {RECORDS_TEXT, type AwardCard, type PrizeCard, type RecordsScreen} from '../../../records/records-api.ts';
import {menuDetails} from '../../kit/dialog-frame.ts';
import {canvasImage, h} from '../../kit/ui-dom.ts';
import type {ShowArt} from '../../ui-api.ts';

export function statsPanel(doc: Document, v: RecordsScreen): Node[] {
  const hero = h(doc, 'div', {class: 'rec-hero'}, ...v.hero.map(t =>
    h(doc, 'div', {}, h(doc, 'b', {text: t.value}), h(doc, 'span', {text: t.label}))));
  const groups = h(doc, 'div', {class: 'rec-groups'}, ...v.groups.map(g => h(doc, 'section', {},
    h(doc, 'h3', {class: 'dlg-panel-title', text: g.title}),
    h(doc, 'dl', {class: 'rec-stat-list'}, ...g.rows.map(r =>
      h(doc, 'div', {}, h(doc, 'dt', {text: r.label}), h(doc, 'dd', {text: r.value})))))));
  return [hero, groups, menuDetails(doc, v.howCounted.summary, h(doc, 'p', {text: v.howCounted.text}))];
}

function prizeCard(doc: Document, p: PrizeCard, art: ShowArt | undefined): HTMLElement {
  const icon = canvasImage(doc, art?.prizeIcon?.(p.key) ?? undefined, 'rec-prize-icon') ??
    h(doc, 'span', {class: 'rec-prize-icon rec-prize-letter', text: p.name.charAt(0), 'aria-hidden': 'true'});
  return h(doc, 'article', {class: `rec-prize${p.rare ? ' rare' : ''}${p.count ? '' : ' uncollected'}`}, icon,
    h(doc, 'h3', {text: p.name}), h(doc, 'p', {text: p.each}),
    p.tag ? h(doc, 'span', {class: 'rec-tag', text: p.tag}) : null,
    h(doc, 'strong', {text: p.label}));
}

export function prizesPanel(doc: Document, v: RecordsScreen, art: ShowArt | undefined): Node[] {
  return [h(doc, 'div', {class: 'rec-grid'}, ...v.prizes.map(p => prizeCard(doc, p, art)))];
}

function awardCard(doc: Document, a: AwardCard): HTMLElement {
  return h(doc, 'article', {class: `rec-award${a.done ? ' unlocked' : ''}`}, h(doc, 'h3', {text: a.name}),
    h(doc, 'p', {text: a.detail}),
    h(doc, 'progress', {max: a.goal, value: Math.min(a.goal, a.value), 'aria-label': `${a.name} progress`}),
    h(doc, 'strong', {text: a.label}));
}

export function awardsPanel(doc: Document, v: RecordsScreen): Node[] {
  return [h(doc, 'div', {class: 'rec-grid'}, ...v.awards.map(a => awardCard(doc, a)))];
}

export const RECORD_TABS = [
  {id: 'recStats', label: RECORDS_TEXT.tabs.stats}, {id: 'recPrizes', label: RECORDS_TEXT.tabs.prizes},
  {id: 'recAwards', label: RECORDS_TEXT.tabs.achievements}, {id: 'recBoard', label: RECORDS_TEXT.tabs.leaderboard},
  {id: 'recAccount', label: RECORDS_TEXT.tabs.account},
] as const;
