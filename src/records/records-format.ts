// Filling text templates and formatting record values the same way in every locale.
import {count} from '../core/core-api.ts';

// Replaces each {name} with its value; unknown names are left as they are.
export function fillText(template: string, vars: Readonly<Record<string, string | number>>): string {
  return template.replace(/\{(\w+)\}/g, (all, name: string) => (name in vars ? String(vars[name]) : all));
}

// "1h 5m" from an hour up, otherwise "4m 12s" (legacy recordDuration).
export function recordDuration(ms: number): string {
  const seconds = Math.floor(Math.max(0, ms) / 1000), hours = Math.floor(seconds / 3600);
  return hours ? `${hours}h ${Math.floor(seconds % 3600 / 60)}m` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}

export const wholeText = (n: number): string => count(Math.max(0, n || 0));
