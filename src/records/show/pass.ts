// The contestant pass on the title menu: the live record in four numbers, plus one spotlight line of host patter.
// Every line that applies is weighed; the title rotates through the top three, one step per title visit, starting
// with the heaviest (the legacy counter moved by two per visit, so a new player never saw the top line).
import {CIRCUIT_ROUTE} from '../../content/content-api.ts';
import {formatMoney, t, type LineValues} from '../../lang/lang-api.ts';
import {awardsDoneCount, nextAward, type Award} from '../tally/awards.ts';
import {awardLine, prizeName, recordDuration, wholeText} from '../records-format.ts';
import {AWARDS, RECORD_LIMITS, RECORD_PRIZES, ROUTE_SECRETS} from '../records.data.ts';
import type {PassSpot, PassView, Progress, SaveState} from '../records-types.ts';

export interface PassFacts {
  total: Progress; best: number; levels: number; secrets: number; prizeTypes: number; missing: string[];
  awards: number; next: {award: Award; value: number} | null;
}
interface Spot { weight: number; kicker: string; line: string; now?: number; goal?: number }

export function routeLevels(r: Progress): number { return CIRCUIT_ROUTE.filter(id => r.rooms[id]).length; }
export function routeSecrets(r: Progress): number {
  return CIRCUIT_ROUTE.filter(id => r.secrets[ROUTE_SECRETS[id] ?? '']).length;
}

export function passFacts(total: Progress): PassFacts {
  const s = total.stats;
  return {total, best: Math.max(s.bestSolo, s.bestCoop), levels: routeLevels(total), secrets: routeSecrets(total),
    prizeTypes: RECORD_PRIZES.filter(p => (total.prizes[p.key] ?? 0) > 0).length,
    missing: RECORD_PRIZES.filter(p => !total.prizes[p.key]).map(p => prizeName(p.key)),
    awards: awardsDoneCount(total), next: nextAward(total)};
}

// How much is left toward an award: a time for the time awards, else a count.
function remaining(award: Award, value: number): string {
  const left = Math.max(0, award.goal - value);
  return award.id === 'airtime' || award.id === 'survivor' ? recordDuration(left) : wholeText(left);
}

type AddSpot = (w: number, spot: string, vars?: LineValues, meter?: [number, number]) => void;

function progressSpots(f: PassFacts, add: AddSpot): void {
  const route = CIRCUIT_ROUTE.length;
  if (f.next && f.next.value > 0) {
    const {award, value} = f.next;
    add(value / award.goal >= 0.5 ? 86 : 52, 'almost', {award: awardLine(award.id, 'name'),
      left: remaining(award, value), quip: awardLine(award.id, 'quip')}, [value, award.goal]);
  }
  if (f.prizeTypes === RECORD_PRIZES.length - 1) add(92, 'one_short', {prize: f.missing[0] ?? ''}, [11, 12]);
  if (f.prizeTypes === RECORD_PRIZES.length) add(64, 'shelf_done', {}, [12, 12]);
  if (f.secrets && f.secrets < route) add(40, 'backstage', {n: f.secrets, total: route}, [f.secrets, route]);
}

// Every line that applies, heaviest first; equal weights keep this order.
export function passSpotlights(f: PassFacts): Spot[] {
  const s = f.total.stats, list: Spot[] = [];
  const add: AddSpot = (weight, spot, vars = {}, meter) => {
    list.push({weight, kicker: t(`records.spot.${spot}.kicker`, vars), line: t(`records.spot.${spot}.line`, vars),
      ...(meter ? {now: meter[0], goal: meter[1]} : {})});
  };
  if (!s.runs) add(100, 'no_shows');
  progressSpots(f, add);
  if (s.bestCoop) add(30, 'team_best', {money: formatMoney(s.bestCoop)});
  if (s.wins) add(72, 'won', {count: s.wins});
  else if (s.runs >= 3) add(58, 'undefeated', {count: s.runs}, [f.levels, CIRCUIT_ROUTE.length]);
  if (s.kills >= 250) add(34, 'takedowns', {count: s.kills});
  if (s.longestLifeMs >= 120000) add(32, 'longest', {time: recordDuration(s.longestLifeMs)});
  if (s.deaths >= 20) add(28, 'donated', {count: s.deaths});
  if (f.best) add(26, 'best_show', {money: formatMoney(f.best)});
  add(1, 'rookie');
  return list.map((spot, i) => ({spot, i})).sort((a, b) => b.spot.weight - a.spot.weight || a.i - b.i)
    .map(x => x.spot);
}

export function passSpot(list: readonly Spot[], visit: number): PassSpot {
  const top = list.slice(0, Math.min(RECORD_LIMITS.spotlightPool, list.length));
  const spot = top[Math.max(0, Math.floor(visit)) % top.length] as Spot;
  const percent = spot.goal ? Math.round((spot.now ?? 0) / spot.goal * 100) : 0;
  const meter = spot.goal ? Math.max(RECORD_LIMITS.meterMin, Math.min(100, percent)) : null;
  return {kicker: spot.kicker, line: spot.line, meter};
}

// Where the pass says the record is kept. Saved records that cannot be used stop saving.
function passState(storage: SaveState): {state: string; saved: boolean} {
  if (storage === 'unreadable' || storage === 'newer') return {state: t('records.pass.state_held'), saved: false};
  if (storage === 'blocked') return {state: t('records.pass.state_page'), saved: false};
  return {state: t('records.pass.state_browser'), saved: true};
}

export function passView(total: Progress, storage: SaveState, visit: number): PassView {
  const f = passFacts(total), of = (n: number, all: number) => t('records.of_total', {n, total: all});
  const held = storage === 'ok' ? null
    : {kicker: t(`records.spot.${storage}.kicker`), line: t(`records.spot.${storage}.line`), meter: null};
  return {name: t('records.identity_local'), ...passState(storage),
    stats: [{label: t('records.pass.best'), value: formatMoney(f.best)},
      {label: t('records.pass.kills'), value: wholeText(total.stats.kills)},
      {label: t('records.pass.circuit'), value: of(f.levels, CIRCUIT_ROUTE.length)},
      {label: t('records.pass.awards'), value: of(f.awards, AWARDS.length)}],
    spot: held ?? passSpot(passSpotlights(f), visit)};
}
