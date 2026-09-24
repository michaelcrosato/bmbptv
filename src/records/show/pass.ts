// The contestant pass on the title menu: the live record in four numbers, plus one spotlight line of host patter.
// Every line that applies is weighed; the title rotates through the top three, one step per title visit, starting
// with the heaviest (the legacy counter moved by two per visit, so a new player never saw the top line). The
// spotlight now shows next to the sign-in offer instead of being replaced by it.
import {CIRCUIT_ROUTE} from '../../content/content-api.ts';
import {money} from '../../core/core-api.ts';
import {awardsDoneCount, nextAward, type Award} from '../tally/awards.ts';
import {fillText, recordDuration, wholeText} from '../records-format.ts';
import {AWARDS, PASS_QUIPS, RECORD_LIMITS, RECORD_PRIZES, ROUTE_SECRETS} from '../records.data.ts';
import {RECORDS_TEXT} from '../records-text.data.ts';
import type {AccountView, PassSpot, PassView, Progress} from '../records-types.ts';

const T = RECORDS_TEXT, S = RECORDS_TEXT.spot;

export interface PassFacts {
  total: Progress; best: number; levels: number; secrets: number; prizeTypes: number; missing: string[];
  awards: number; next: {award: Award; value: number} | null;
}
export interface PassAccount {
  signedIn: boolean; name: string | null; online: boolean; busy: boolean; listed: boolean | null;
  storage?: AccountView['storage'];   // whether this browser can save the records (ok when left out)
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
    missing: RECORD_PRIZES.filter(p => !total.prizes[p.key]).map(p => p.name),
    awards: awardsDoneCount(total), next: nextAward(total)};
}

function remaining(award: Award, value: number): string {
  const left = Math.max(0, award.goal - value);
  const text = award.id === 'airtime' || award.id === 'survivor' ? recordDuration(left) : wholeText(left);
  return fillText(T.pass.remaining, {left: text});
}

function progressSpots(f: PassFacts, add: (w: number, pair: readonly [string, string], vars?: object,
  meter?: [number, number]) => void): void {
  const route = CIRCUIT_ROUTE.length;
  if (f.next && f.next.value > 0) {
    const {award, value} = f.next;
    add(value / award.goal >= 0.5 ? 86 : 52, S.almost, {award: award.name, left: remaining(award, value),
      quip: PASS_QUIPS[award.id] ?? ''}, [value, award.goal]);
  }
  if (f.prizeTypes === RECORD_PRIZES.length - 1) add(92, S.oneShort, {prize: f.missing[0] ?? ''}, [11, 12]);
  if (f.prizeTypes === RECORD_PRIZES.length) add(64, S.shelfDone, {}, [12, 12]);
  if (f.secrets && f.secrets < route) add(40, S.backstage, {n: f.secrets, total: route}, [f.secrets, route]);
}

// Every line that applies, heaviest first; equal weights keep this order.
export function passSpotlights(f: PassFacts, account: PassAccount): Spot[] {
  const s = f.total.stats, list: Spot[] = [];
  const add = (weight: number, pair: readonly [string, string], vars: object = {}, meter?: [number, number]) => {
    const v = vars as Record<string, string | number>;
    list.push({weight, kicker: fillText(pair[0], v), line: fillText(pair[1], v),
      ...(meter ? {now: meter[0], goal: meter[1]} : {})});
  };
  if (!s.runs) add(100, S.noShows);
  progressSpots(f, add);
  if (account.signedIn && account.listed === false && f.best) add(74, S.private);
  if (s.bestCoop) add(30, S.teamBest, {money: money(s.bestCoop)});
  if (s.wins) add(72, s.wins > 1 ? S.winMany : S.winOnce, {n: wholeText(s.wins)});
  else if (s.runs >= 3) add(58, S.undefeated, {n: wholeText(s.runs)}, [f.levels, CIRCUIT_ROUTE.length]);
  if (s.kills >= 250) add(34, S.takedowns, {n: wholeText(s.kills)});
  if (s.longestLifeMs >= 120000) add(32, S.longest, {time: recordDuration(s.longestLifeMs)});
  if (s.deaths >= 20) add(28, S.donated, {n: wholeText(s.deaths)});
  if (f.best) add(26, S.bestShow, {money: money(f.best)});
  add(1, S.rookie);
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

// Where the pass says the record is kept. Saved records that cannot be used stop saving, even when signed in.
function passState(account: PassAccount): {state: string; saved: boolean} {
  const storage = account.storage ?? 'ok';
  if (storage === 'unreadable' || storage === 'newer') return {state: T.pass.stateHeld, saved: false};
  if (account.signedIn) return {state: T.pass.stateSaved, saved: true};
  if (storage === 'blocked') return {state: T.pass.statePage, saved: false};
  return {state: account.online ? T.pass.stateDeviceOnly : T.pass.stateBrowser, saved: false};
}

export function passView(total: Progress, account: PassAccount, visit: number): PassView {
  const f = passFacts(total), storage = account.storage ?? 'ok';
  const name = account.signedIn ? account.name || T.identitySignedIn : T.identityLocal;
  const held = storage === 'ok' || (storage === 'blocked' && account.signedIn) ? null : S[storage];
  return {name, ...passState(account),
    stats: [{label: T.pass.best, value: money(f.best)}, {label: T.pass.kills, value: wholeText(total.stats.kills)},
      {label: T.pass.circuit, value: fillText(T.ofTotal, {n: f.levels, total: CIRCUIT_ROUTE.length})},
      {label: T.pass.awards, value: fillText(T.ofTotal, {n: f.awards, total: AWARDS.length})}],
    spot: held ? {kicker: held[0], line: held[1], meter: null} : passSpot(passSpotlights(f, account), visit),
    signIn: {show: account.online && !account.signedIn, disabled: account.busy}};
}
