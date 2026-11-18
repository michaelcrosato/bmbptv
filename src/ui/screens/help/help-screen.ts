// How to play: controls (every binding and every perk, from the simulation's perk table), the game's rules, and a
// list of the room guides. Its words are lines (help.lines.data.ts), shown in the player's language.
import {lineText, t, upper} from '../../../lang/lang-api.ts';
import {PERK_IDS, PERKS, roomName} from '../../../sim/sim-api.ts';
import {perkLines, perkName} from '../contestants/contestant-words.ts';
import {dialogFrame, menuDetails, menuTabs, termList} from '../../kit/dialog-frame.ts';
import {h, uiButton} from '../../kit/ui-dom.ts';
import type {ScreenCtx, ScreenInstance} from '../../ui-api.ts';
import {guideRooms} from '../guide/guide-screen.ts';
import './help-screen.css';

let lastTab = 0;

// The rows of each table, by the middle part of their line ids (help.keys.move.term, help.keys.move.text...).
const ROWS = {
  keys: ['move', 'aim', 'perk', 'room', 'vehicle', 'pause', 'map', 'camera', 'sound'],
  controls: ['move', 'aim', 'touch', 'room', 'leave', 'pause', 'map', 'camera', 'sound', 'menus'],
  rules: ['contestants', 'perks', 'cards', 'reroll', 'themed_route', 'themed_rooms', 'invulnerability', 'bingo',
    'board', 'vehicles', 'gifts', 'doors', 'attacks', 'guns'],
} as const;

// A table's rows as [term, text], the terms in capitals.
export function helpRows(table: keyof typeof ROWS): (readonly [string, string])[] {
  return ROWS[table].map(row => [upper(t(`help.${table}.${row}.term`)), t(`help.${table}.${row}.text`)] as const);
}

// Each perk: its name, what it takes, and what it does (in the player's language, so worked out when shown).
const helpPerks = () => PERK_IDS.map(id => {
  const p = PERKS[id];
  return [perkName(id), t('help.perk_text', {text: perkLines(id).join(' '), count: p.slots, points: p.points})] as
    const;
});

export function helpScreen(ctx: ScreenCtx): ScreenInstance {
  const {doc, view} = ctx;
  const f = dialogFrame(doc, {id: 'help', eyebrow: upper(t('help.eyebrow')), title: upper(t('help.title')), width: 820,
    back: () => ctx.pop()});
  const controls = h(doc, 'section', {}, termList(doc, helpRows('controls')),
    h(doc, 'h3', {class: 'dlg-panel-title help-perks-title', text: upper(t('help.perks_title'))}),
    termList(doc, helpPerks(), 'dlg-terms help-perks'),
    view.touch() ? h(doc, 'p', {class: 'dlg-small', text: t('help.touch')}) : null);
  const rules = h(doc, 'section', {}, h(doc, 'p', {class: 'help-goal', text: t('help.goal')}),
    termList(doc, helpRows('rules')), h(doc, 'p', {class: 'dlg-small', text: t('help.health')}));
  const list = h(doc, 'div', {class: 'dlg-list'}, ...guideRooms(view.rooms).map(r =>
    uiButton(doc, lineText(r.guide?.title ?? roomName(r.entry)), () => ctx.ui.open('guide', {room: r.id, from: 'help'}),
      {class: 'secondary', id: `helpGuide-${r.id}`, 'aria-haspopup': 'dialog'})));
  const rooms = h(doc, 'section', {}, h(doc, 'p', {class: 'dlg-small', text: t('help.rooms')}), list,
    menuDetails(doc, t('help.credits_title'), h(doc, 'p', {text: t('help.credits')})));
  const tabs = menuTabs(doc, [{id: 'helpControls', label: t('help.tabs.controls'), panel: controls},
    {id: 'helpRules', label: t('help.tabs.rules'), panel: rules},
    {id: 'helpRooms', label: t('help.tabs.rooms'), panel: rooms}],
  t('help.sections'), f.body, i => { lastTab = i; }, lastTab);
  f.header.after(tabs.nav);
  f.body.append(controls, rules, rooms);
  const done = uiButton(doc, upper(t('menu.done')), () => ctx.pop(), {class: 'primary', id: 'helpDone'});
  f.footer.append(h(doc, 'p', {text: t('help.devices')}), done);
  return {root: f.root, label: f.label, back: () => ctx.pop(), primary: () => ctx.pop(), focus: () => done};
}
