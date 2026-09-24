// What the Player records screen shows: the stats tiles and groups, the prize shelf, the awards and the account panel,
// as plain text the UI lays out (legacy recordRender and recordRenderAccount, 4364-4390).
import {CIRCUIT_ROUTE} from '../../content/content-api.ts';
import {money} from '../../core/core-api.ts';
import {awardCards} from '../tally/awards.ts';
import {routeLevels, routeSecrets} from './pass.ts';
import {fillText, recordDuration, wholeText} from '../records-format.ts';
import {RECORD_PRIZES, RECORD_SECRET_KEYS} from '../records.data.ts';
import {RECORDS_TEXT} from '../records-text.data.ts';
import type {AccountView, PrizeCard, Progress, RecordsScreen, StatGroup, StatTile} from '../records-types.ts';

const T = RECORDS_TEXT, L = RECORDS_TEXT.stats;
const tile = (label: string, value: string): StatTile => ({label, value});
const ofTotal = (n: number, total: number) => fillText(T.ofTotal, {n, total});

export function heroTiles(r: Progress): StatTile[] {
  const types = RECORD_PRIZES.filter(p => (r.prizes[p.key] ?? 0) > 0).length;
  return [tile(T.hero.alive, recordDuration(r.stats.aliveMs)), tile(T.hero.deaths, wholeText(r.stats.deaths)),
    tile(T.hero.kills, wholeText(r.stats.kills)), tile(T.hero.prizeTypes, ofTotal(types, RECORD_PRIZES.length))];
}

export function statGroups(r: Progress): StatGroup[] {
  const s = r.stats, n = wholeText, route = CIRCUIT_ROUTE.length;
  const secretRooms = RECORD_SECRET_KEYS.filter(k => r.secrets[k]).length;
  return [
    {title: T.groups.history, rows: [tile(L.runs, n(s.runs)), tile(L.wins, n(s.wins)),
      tile(L.longestLife, recordDuration(s.longestLifeMs)), tile(L.continues, n(s.continues))]},
    {title: T.groups.combat, rows: [tile(L.shots, n(s.shots)), tile(L.bestChain, n(s.bestChain)),
      tile(L.wipes, n(s.wipes)), tile(L.vehicles, n(s.vehicles)),
      tile(L.distance, fillText(T.px, {n: n(s.distance)}))]},
    {title: T.groups.winnings, rows: [tile(L.bestSolo, money(s.bestSolo)), tile(L.bestCoop, money(s.bestCoop)),
      tile(L.winnings, money(s.winnings)), tile(L.prizeValue, money(s.prizeValue)),
      tile(L.toasters, n(r.prizes.toaster ?? 0))]},
    {title: T.groups.circuit, rows: [tile(L.levels, ofTotal(routeLevels(r), route)),
      tile(L.secrets, ofTotal(routeSecrets(r), route)),
      tile(L.secretRooms, ofTotal(secretRooms, RECORD_SECRET_KEYS.length)), // what "Backstage pass" counts
      tile(L.pickups, n(s.pickups)), tile(L.gifts, n(s.gifts))]},
  ];
}

export function prizeCards(r: Progress): PrizeCard[] {
  return RECORD_PRIZES.map(p => {
    const count = r.prizes[p.key] ?? 0;
    return {key: p.key, name: p.name, each: fillText(T.prizeEach, {money: money(p.value)}), rare: p.rare,
      tag: p.rare ? T.prizeRare : '', count,
      label: count ? fillText(T.prizeCount, {n: wholeText(count)}) : T.prizeNone};
  });
}

export function recordsScreen(r: Progress, account: AccountView, coopGuest: boolean): RecordsScreen {
  return {
    hero: heroTiles(r), groups: statGroups(r),
    howCounted: {summary: T.howCountedSummary, text: T.howCounted},
    prizes: prizeCards(r),
    awards: awardCards(r, n => fillText(T.awardPercent, {n}), T.awardDone),
    account, footnote: coopGuest ? T.footnoteGuest : T.footnote,
    attention: account.error, accountTabTitle: account.error ? T.accountTabAttention : T.accountTabTitle,
  };
}
