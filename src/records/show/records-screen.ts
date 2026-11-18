// What the Player records screen shows: the stats tiles and groups, the prize shelf, the awards and how they save,
// as plain text in the player's language the UI lays out (legacy recordRender, 4364-4390).
import {CIRCUIT_ROUTE} from '../../content/content-api.ts';
import {formatMoney, t} from '../../lang/lang-api.ts';
import {awardCards} from '../tally/awards.ts';
import {routeLevels, routeSecrets} from './pass.ts';
import {prizeName, recordDuration, wholeText} from '../records-format.ts';
import {RECORD_PRIZES, RECORD_SECRET_KEYS} from '../records.data.ts';
import type {PrizeCard, Progress, RecordsScreen, SaveView, StatGroup, StatTile} from '../records-types.ts';

const tile = (label: string, value: string): StatTile => ({label: t(label), value});
const ofTotal = (n: number, total: number) => t('records.of_total', {n, total});

export function heroTiles(r: Progress): StatTile[] {
  const types = RECORD_PRIZES.filter(p => (r.prizes[p.key] ?? 0) > 0).length;
  return [tile('records.hero.alive', recordDuration(r.stats.aliveMs)),
    tile('records.hero.deaths', wholeText(r.stats.deaths)), tile('records.hero.kills', wholeText(r.stats.kills)),
    tile('records.hero.prize_types', ofTotal(types, RECORD_PRIZES.length))];
}

export function statGroups(r: Progress): StatGroup[] {
  const s = r.stats, n = wholeText, route = CIRCUIT_ROUTE.length;
  const secretRooms = RECORD_SECRET_KEYS.filter(k => r.secrets[k]).length;
  return [
    {title: t('records.groups.history'), rows: [tile('records.stats.runs', n(s.runs)),
      tile('records.stats.wins', n(s.wins)), tile('records.stats.longest_life', recordDuration(s.longestLifeMs)),
      tile('records.stats.continues', n(s.continues))]},
    {title: t('records.groups.combat'), rows: [tile('records.stats.shots', n(s.shots)),
      tile('records.stats.best_chain', n(s.bestChain)), tile('records.stats.wipes', n(s.wipes)),
      tile('records.stats.vehicles', n(s.vehicles)),
      tile('records.stats.distance', t('records.px', {distance: Math.max(0, Math.floor(s.distance || 0))}))]},
    {title: t('records.groups.winnings'), rows: [tile('records.stats.best_solo', formatMoney(s.bestSolo)),
      tile('records.stats.best_coop', formatMoney(s.bestCoop)), tile('records.stats.winnings', formatMoney(s.winnings)),
      tile('records.stats.prize_value', formatMoney(s.prizeValue)),
      tile('records.stats.toasters', n(r.prizes.toaster ?? 0))]},
    {title: t('records.groups.circuit'), rows: [tile('records.stats.levels', ofTotal(routeLevels(r), route)),
      tile('records.stats.secrets', ofTotal(routeSecrets(r), route)),
      tile('records.stats.secret_rooms', ofTotal(secretRooms, RECORD_SECRET_KEYS.length)), // "Backstage pass"
      tile('records.stats.pickups', n(s.pickups)), tile('records.stats.gifts', n(s.gifts))]},
  ];
}

export function prizeCards(r: Progress): PrizeCard[] {
  return RECORD_PRIZES.map(p => {
    const count = r.prizes[p.key] ?? 0;
    return {key: p.key, name: prizeName(p.key), each: t('records.prize_each', {money: formatMoney(p.value)}),
      rare: p.rare, tag: p.rare ? t('records.prize_rare') : '', count,
      label: count ? t('records.prize_count', {count}) : t('records.prize_none')};
  });
}

export function recordsScreen(r: Progress, save: SaveView, coopGuest: boolean): RecordsScreen {
  return {
    hero: heroTiles(r), groups: statGroups(r),
    howCounted: {summary: t('records.how_counted_summary'), text: t('records.how_counted')},
    prizes: prizeCards(r),
    awards: awardCards(r, percent => t('records.award_percent', {percent}), t('records.award_done')),
    save, footnote: coopGuest ? t('records.footnote_guest') : t('records.footnote'),
  };
}
