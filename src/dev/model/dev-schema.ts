// The panel's model, generated from the tuning declarations plus Dev Mode's own options: tabs in a fixed order (new
// tabs follow), groups in declaration order, and a search over labels, keys, help, groups and tabs.
import {hasLine, t} from '../../lang/lang-api.ts';
import type {TuningDecl} from '../../tuning/tuning-api.ts';
import {ADVANCED_GROUPS, DEV_TABS, GROUP_NOTES, GROUP_TITLES, PRESETS_TAB, QUICK_GROUP_ORDER} from
  '../dev-text.data.ts';

export interface DevGroup { id: string; tab: string; title: string; note: string; open: boolean; fields: TuningDecl[] }
export interface DevTab { id: string; label: string; groups: DevGroup[] }

const GENERAL = 'General';
// A group named after a room or an enemy (room:<id>, enemy:<type>, from the game's tuning) shows that thing's name.
const groupName = (group: string): string => {
  const m = /^(room|enemy):(\w+)$/.exec(group), id = m ? `${m[1]}.${(m[2] ?? '').toLowerCase()}.name` : '';
  return id && hasLine(id) ? t(id) : group;
};
// A tab's name: the fixed list, else the name given for it (a plug-in room's name), else its id in words.
const tabLabel = (id: string, names: Readonly<Record<string, string>>) => DEV_TABS.find(t => t[0] === id)?.[1] ??
  names[id] ?? id.replace(/[-_.]/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
const quickRank = (g: DevGroup) => {
  const i = QUICK_GROUP_ORDER.indexOf(g.title);
  return i < 0 ? QUICK_GROUP_ORDER.length : i;
};

// A plug-in room's tab reads like the other tabs: "PAINT THE TOWN" -> "Paint the Town".
export const roomTabName = (name: string): string => name.toLowerCase().split(' ').map((w, i) =>
  i > 0 && ['the', 'of', 'a', 'and'].includes(w) ? w : (w[0] ?? '').toUpperCase() + w.slice(1)).join(' ');

// Dev Mode's options come first; a declaration whose key repeats an earlier one is skipped. names: labels for tabs
// the fixed list does not know (plug-in rooms' tabs, by room id).
export function buildDevSchema(own: readonly TuningDecl[], decls: readonly TuningDecl[],
  names: Readonly<Record<string, string>> = {}): DevTab[] {
  const seen = new Set<string>(), tabs = new Map<string, DevTab>(), groups = new Map<string, DevGroup>();
  for (const [id, label] of DEV_TABS) tabs.set(id, {id, label, groups: []});
  for (const d of [...own, ...decls]) {
    if (seen.has(d.key)) continue;
    seen.add(d.key);
    const tabId = d.tab || 'misc', named = d.group || GENERAL, title = GROUP_TITLES[named] ?? groupName(named);
    const gid = `${tabId}/${title}`;
    let tab = tabs.get(tabId);
    if (!tab) { tab = {id: tabId, label: tabLabel(tabId, names), groups: []}; tabs.set(tabId, tab); }
    let group = groups.get(gid);
    if (!group) {
      group = {id: gid, tab: tabId, title, note: GROUP_NOTES[title] ?? '', open: false, fields: []};
      groups.set(gid, group);
      tab.groups.push(group);
    }
    group.fields.push(d);
  }
  const known = DEV_TABS.map(t => t[0]);
  const extra = [...tabs.values()].filter(t => !known.includes(t.id)).sort((a, b) => a.label.localeCompare(b.label));
  const list = [...known.map(id => tabs.get(id) as DevTab), ...extra];
  const quick = tabs.get('quick');
  if (quick) quick.groups.sort((a, b) => quickRank(a) - quickRank(b));
  for (const tab of list) tab.groups.forEach((g, i) => { g.open = i < 3 && !ADVANCED_GROUPS.includes(g.title); });
  return [...list, {id: PRESETS_TAB[0], label: PRESETS_TAB[1], groups: []}];
}

// The words a search matches for one field.
function haystack(d: TuningDecl, tab: string, group: string): string {
  return [d.label, d.key, d.help ?? '', group, tab, d.unit ?? ''].join(' ').toLowerCase();
}

// Fields matching every word of the query, in panel order, with their group.
export function searchDev(tabs: readonly DevTab[], query: string): {group: DevGroup; field: TuningDecl}[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const out: {group: DevGroup; field: TuningDecl}[] = [];
  for (const tab of tabs) {
    for (const group of tab.groups) {
      for (const field of group.fields) {
        const text = haystack(field, tab.label, group.title);
        if (words.every(w => text.includes(w))) out.push({group, field});
      }
    }
  }
  return out;
}

export function fieldCount(tabs: readonly DevTab[]): number {
  return tabs.reduce((n, t) => n + t.groups.reduce((m, g) => m + g.fields.length, 0), 0);
}
