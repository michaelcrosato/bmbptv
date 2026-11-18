// Record values as the player's language writes them: whole numbers grouped its way, and durations.
import {formatNumber, t} from '../lang/lang-api.ts';

// "1h 5m" from an hour up, otherwise "4m 12s" (legacy recordDuration), in the language's own words.
export function recordDuration(ms: number): string {
  const seconds = Math.floor(Math.max(0, ms) / 1000), hours = Math.floor(seconds / 3600);
  return hours ? t('records.duration.hm', {h: hours, m: Math.floor(seconds % 3600 / 60)})
    : t('records.duration.ms', {m: Math.floor(seconds / 60), s: seconds % 60});
}

export const wholeText = (n: number): string => formatNumber(Math.max(0, Math.floor(n || 0)));

// An award's or a prize's own line, by its id (ids are lowercased in line ids).
export const awardLine = (id: string, part: 'name' | 'detail' | 'quip'): string =>
  t(`records.award.${id.toLowerCase()}.${part}`);
export const prizeName = (key: string): string => t(`prize.${key.toLowerCase()}.name`);
