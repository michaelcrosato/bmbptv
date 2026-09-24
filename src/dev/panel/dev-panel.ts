// The Dev Mode panel (F8): a full-screen dialog with a tab sidebar (a choice list on narrow screens), search, the
// tab's tools and generated settings, and the footer's test buttons and status line. Keys inside it never reach the
// game. It is a view: the controller (dev-mode.ts) decides what every button does.
import type {TuningDecl} from '../../tuning/tuning-api.ts';
import {devButton, devEl, devShield} from './dev-dom.ts';
import {fieldRow, groupBox, type FieldHost} from './dev-fields.ts';
import {presetTools, type PresetHost} from './dev-preset-box.ts';
import {searchDev, type DevTab} from '../model/dev-schema.ts';
import {DEV_TEXT, TOOL_TEXT} from '../dev-text.data.ts';
import {entityGroup, groupShown, hasTools, toolsFor, type ToolHost} from './dev-tools.ts';

// Controls the panel draws again (after an action, a value or a run changes) are found again by these attributes, so
// keyboard focus stays on the same control instead of falling back to the page.
const FOCUS_ATTRS = ['data-action', 'data-start', 'data-foot', 'data-preset', 'data-preset-action', 'data-tab',
  'data-reset-group'];
function focusQuery(el: Element | null): string | null {
  if (!(el instanceof HTMLElement)) return null;
  if (el.id) return `#${CSS.escape(el.id)}`;
  for (const a of FOCUS_ATTRS) {
    const v = el.getAttribute(a);
    if (v !== null) return `[${a}="${CSS.escape(v)}"]`;
  }
  return null;
}

export interface PanelHost extends FieldHost, ToolHost, PresetHost {
  readonly tabs: readonly DevTab[];
  close(): void;
  startTest(): void;
  enable(): void;
  resume(): void;
  inspect(): void;
  endTest(): void;
  startLabel(): string;
  state(): {active: boolean; solo: boolean; ended: boolean; running: boolean};
}

export class DevPanel {
  readonly root: HTMLElement;
  private readonly doc: Document;
  private readonly t: PanelHost;
  private readonly content: HTMLElement;
  private readonly tabList: HTMLElement;
  private readonly tabSelect: HTMLSelectElement;
  private readonly find: HTMLInputElement;
  private readonly statusLine: HTMLElement;
  private readonly side: HTMLElement;
  private readonly foot: HTMLElement;
  private readonly openGroups = new Map<string, boolean>();
  private tab = 'quick';
  private focusBack: Element | null = null;

  constructor(doc: Document, t: PanelHost) {
    this.doc = doc;
    this.t = t;
    this.content = devEl(doc, 'div', {class: 'dev-content', role: 'tabpanel', id: 'dmContent', tabindex: '-1'});
    this.tabList = devEl(doc, 'div', {class: 'dev-tabs', role: 'tablist', 'aria-orientation': 'vertical',
      'aria-label': DEV_TEXT.section});
    this.tabSelect = devEl(doc, 'select', {class: 'dev-tab-select', 'aria-label': DEV_TEXT.section}) as
      HTMLSelectElement;
    this.tabSelect.addEventListener('change', () => this.selectTab(this.tabSelect.value));
    this.find = devEl(doc, 'input', {id: 'dmFind', type: 'search', placeholder: DEV_TEXT.findHint, autocomplete: 'off',
      spellcheck: 'false'}) as HTMLInputElement;
    this.find.addEventListener('input', () => this.keepFocus(() => this.renderContent()));
    this.statusLine = devEl(doc, 'p', {class: 'dev-status', role: 'status', 'aria-live': 'polite'},
      DEV_TEXT.readyStatus);
    this.side = devEl(doc, 'div', {class: 'dev-side-notes'});
    this.foot = devEl(doc, 'div', {class: 'dev-buttons'});
    this.root = this.shell();
    this.root.addEventListener('keydown', e => this.key(e));
    devShield(this.root);
    doc.body.append(this.root);
  }

  private shell(): HTMLElement {
    const doc = this.doc;
    const head = devEl(doc, 'header', {class: 'dev-head'}, devEl(doc, 'div', {},
      devEl(doc, 'p', {class: 'dev-eyebrow'}, DEV_TEXT.eyebrow), devEl(doc, 'h2', {id: 'dmTitle'}, DEV_TEXT.title),
      devEl(doc, 'p', {class: 'dev-state', id: 'dmState'})),
    devButton(doc, DEV_TEXT.back, () => this.t.close(), {class: 'dev-back', 'aria-label': DEV_TEXT.closeLabel}));
    const search = devEl(doc, 'div', {class: 'dev-search'}, devEl(doc, 'label', {for: 'dmFind', class: 'dev-sr'},
      DEV_TEXT.findLabel), this.find, devButton(doc, DEV_TEXT.clear, () => { this.find.value = ''; this.renderContent();
      this.find.focus(); }, {'aria-label': DEV_TEXT.clearLabel}));
    const body = devEl(doc, 'div', {class: 'dev-body'},
      devEl(doc, 'nav', {class: 'dev-side'}, this.tabSelect, this.tabList, this.side),
      devEl(doc, 'div', {class: 'dev-main'}, search, this.content));
    const foot = devEl(doc, 'footer', {class: 'dev-foot'}, devEl(doc, 'p', {class: 'dev-note'}, DEV_TEXT.footNote),
      this.foot, this.statusLine);
    return devEl(doc, 'section', {class: 'dev-panel', id: 'dmPanel', role: 'dialog', 'aria-modal': 'true',
      'aria-labelledby': 'dmTitle', hidden: ''}, devEl(doc, 'div', {class: 'dev-shell'}, head,
      devEl(doc, 'p', {class: 'dev-network', id: 'dmNetwork', hidden: ''}, DEV_TEXT.network), body, foot));
  }

  isOpen(): boolean { return !this.root.hidden; }
  focusFirst(): void { this.root.querySelector<HTMLElement>('.dev-back')?.focus(); }

  show(): void {
    this.focusBack = this.doc.activeElement;
    this.root.hidden = false;
    this.render();
    this.root.querySelector<HTMLElement>('.dev-back')?.focus();
  }

  // focus: 'back' returns it to where it was before the panel opened, 'game' to the arena, 'keep' leaves it (a screen
  // that just opened, such as the results, focuses itself).
  hide(focus: 'back' | 'game' | 'keep' = 'back'): void {
    if (this.root.hidden) return;
    this.root.hidden = true;
    const back = this.focusBack as HTMLElement | null;
    if (focus === 'keep') return;
    if (focus === 'back' && back?.isConnected && typeof back.focus === 'function') back.focus();
    else (this.doc.getElementById('game') as HTMLElement | null)?.focus();
  }

  status(text: string): void { this.statusLine.textContent = text; }

  selectTab(id: string): void {
    this.tab = id;
    this.find.value = '';
    this.render();
    this.tabList.querySelector<HTMLElement>(`[data-tab="${id}"]`)?.focus();
  }

  // Everything that can change after a value, a run or a preset changes.
  render(): void {
    if (this.root.hidden) return;
    this.keepFocus(() => {
      const st = this.t.state();
      const stateLine = this.doc.getElementById('dmState');
      if (stateLine) stateLine.textContent = st.active ? DEV_TEXT.stateOn : DEV_TEXT.stateOff;
      const net = this.doc.getElementById('dmNetwork');
      if (net) net.hidden = st.solo;
      this.renderTabs();
      this.renderSide();
      this.renderContent();
    });
  }

  // Draw again, then put focus back on the same control (the same one of its kind, counted in page order). A control
  // that goes away (a setting's reset button) names where focus goes instead (data-refocus: an element id).
  private keepFocus(draw: () => void): void {
    const active = this.doc.activeElement, inside = !!active && this.root.contains(active);
    const query = inside ? focusQuery(active) : null;
    const index = query ? [...this.root.querySelectorAll(query)].indexOf(active as Element) : -1;
    const instead = inside && active instanceof HTMLElement ? active.dataset.refocus : undefined;
    draw();
    if (!inside || this.root.contains(this.doc.activeElement)) return;
    const all = query ? [...this.root.querySelectorAll<HTMLElement>(query)] : [];
    const next = all[Math.max(0, Math.min(index, all.length - 1))] ??
      (instead ? this.doc.getElementById(instead) : null) ?? this.root.querySelector<HTMLElement>('.dev-back');
    next?.focus();
  }

  private visibleTabs(): DevTab[] {
    return this.t.tabs.filter(tab => tab.groups.length || hasTools(tab.id) || tab.id === 'presets');
  }

  private renderTabs(): void {
    const doc = this.doc, tabs = this.visibleTabs();
    if (!tabs.some(t => t.id === this.tab)) this.tab = tabs[0]?.id ?? 'quick';
    this.tabList.replaceChildren(...tabs.map((tab, i) => {
      const b = devButton(doc, '', () => this.selectTab(tab.id), {role: 'tab', 'data-tab': tab.id,
        id: `dmTab-${tab.id}`, 'aria-selected': String(tab.id === this.tab), 'aria-controls': 'dmContent',
        tabindex: tab.id === this.tab ? '0' : '-1'});
      b.append(devEl(doc, 'span', {class: 'dev-num', 'aria-hidden': 'true'}, String(i + 1).padStart(2, '0')),
        tab.label);
      return b;
    }));
    this.content.setAttribute('aria-labelledby', `dmTab-${this.tab}`);
    this.tabSelect.replaceChildren(...tabs.map(tab => new Option(tab.label, tab.id, false, tab.id === this.tab)));
    this.tabSelect.value = this.tab;
  }

  private renderSide(): void {
    const n = this.t.values.changedCount();
    this.side.replaceChildren(devEl(this.doc, 'p', {class: 'dev-changed'}, `${n}${n === 1 ? DEV_TEXT.changedOne :
      DEV_TEXT.changed}`), devEl(this.doc, 'p', {class: 'dev-note'}, DEV_TEXT.savedNote),
    devEl(this.doc, 'p', {class: 'dev-note'}, DEV_TEXT.keys));
  }

  private renderFoot(st: {active: boolean; solo: boolean; ended: boolean; running: boolean}): void {
    const doc = this.doc, t = this.t;
    const b = (label: string, run: () => void, id: string, disabled: boolean, primary = false) => {
      const el = devButton(doc, label, run, {'data-foot': id, class: primary ? 'dev-primary' : ''});
      el.disabled = disabled;
      return el;
    };
    const canRun = st.active && !st.ended;
    this.foot.replaceChildren(b(t.startLabel(), () => t.startTest(), 'start', !st.solo, true),
      b(DEV_TEXT.enable, () => t.enable(), 'enable', !st.solo || st.active || !st.running),
      b(DEV_TEXT.resume, () => t.resume(), 'resume', !canRun), b(DEV_TEXT.inspect, () => t.inspect(), 'inspect',
        !canRun), b(DEV_TEXT.end, () => t.endTest(), 'end', !st.active));
    for (const el of this.root.querySelectorAll<HTMLButtonElement>('[data-action], [data-start]')) {
      el.disabled = !st.solo;
    }
  }

  private renderContent(): void {
    const doc = this.doc, query = this.find.value.trim();
    const scroll = this.content.scrollTop;
    if (query) {
      const hits = searchDev(this.t.tabs, query);
      const note = hits.length ? `${hits.length}${hits.length === 1 ? TOOL_TEXT.matchingOne : TOOL_TEXT.matching}` :
        DEV_TEXT.noMatch;
      this.content.replaceChildren(devEl(doc, 'p', {class: 'dev-note', 'aria-live': 'polite'}, note),
        ...hits.map(({group, field}) => fieldRow(doc, field, this.t, `${this.tabLabel(group.tab)} › ${group.title}.`)));
    } else {
      const tab = this.t.tabs.find(x => x.id === this.tab);
      const tools = this.tab === 'presets' ? presetTools(doc, this.t) : toolsFor(this.tab, doc, this.t);
      const shown = (tab?.groups ?? []).filter(g => groupShown(this.tab, g.fields.map(f => f.key), this.t));
      const groups = shown.map(g => groupBox(doc, g, this.t, this.openGroups.get(g.id) ??
        (g.open || entityGroup(this.tab, g.fields.map(f => f.key)) !== null)));
      this.content.replaceChildren(...tools, ...groups);
    }
    this.content.scrollTop = scroll;
    this.renderFoot(this.t.state());
  }

  // After one value changed: refresh only its row, its group heading and the counts, keeping focus in place.
  refreshField(d: TuningDecl): void {
    const active = this.doc.activeElement;
    this.renderSide();
    this.renderFoot(this.t.state());               // the start button follows the test mode
    const row = this.content.querySelector<HTMLElement>(`[data-key="${CSS.escape(d.key)}"]`);
    const group = row?.closest('details');
    if (row && group && !this.find.value.trim()) {
      const g = this.t.tabs.flatMap(t => t.groups).find(x => x.id === group.getAttribute('data-group'));
      if (g) { group.replaceWith(groupBox(this.doc, g, this.t, true)); }
    } else if (row) {
      const hit = searchDev(this.t.tabs, this.find.value).find(r => r.field.key === d.key);
      const where = hit ? `${this.tabLabel(hit.group.tab)} › ${hit.group.title}.` : '';
      row.replaceWith(fieldRow(this.doc, d, this.t, where));
    }
    const again = active?.id ? this.doc.getElementById(active.id) : null;
    (again as HTMLElement | null)?.focus();
  }

  groupToggled(id: string, open: boolean): void { this.openGroups.set(id, open); }

  private tabLabel(id: string): string { return this.t.tabs.find(t => t.id === id)?.label ?? id; }

  private key(e: KeyboardEvent): void {
    e.stopPropagation();
    if (e.key === 'Escape' || e.code === 'F8') { e.preventDefault(); this.t.close(); return; }
    if (e.code === 'F9') { e.preventDefault(); this.t.inspect(); return; }
    if (e.key === 'Tab') { this.trap(e); return; }
    const target = e.target as HTMLElement;
    if (target.getAttribute('role') !== 'tab') return;
    const tabs = this.visibleTabs(), i = tabs.findIndex(t => t.id === this.tab);
    const move: Record<string, number> = {ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1,
      Home: 0, End: tabs.length - 1};
    if (!(e.key in move)) return;
    e.preventDefault();
    const next = tabs[((move[e.key] ?? 0) + tabs.length) % tabs.length];
    if (next) this.selectTab(next.id);
  }

  private trap(e: KeyboardEvent): void {
    const items = [...this.root.querySelectorAll<HTMLElement>('button, input, select, summary, [tabindex="0"]')]
      .filter(el => !(el as HTMLButtonElement).disabled && el.offsetParent !== null);
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && this.doc.activeElement === first) { e.preventDefault(); last?.focus(); }
    else if (!e.shiftKey && this.doc.activeElement === last) { e.preventDefault(); first?.focus(); }
  }
}
