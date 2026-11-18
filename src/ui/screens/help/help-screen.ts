// How to play: controls (every binding and every perk, from the simulation's perk table), the game's rules, and a
// list of the room guides.
import {lineText} from '../../../lang/lang-api.ts';
import {PERK_IDS, PERKS, roomName} from '../../../sim/sim-api.ts';
import {perkLines, perkName} from '../contestants/contestant-words.ts';
import {dialogFrame, menuDetails, menuTabs, termList} from '../../kit/dialog-frame.ts';
import {h, uiButton} from '../../kit/ui-dom.ts';
import type {ScreenCtx, ScreenInstance} from '../../ui-api.ts';
import {guideRooms} from '../guide/guide-screen.ts';
import {HELP_CONTROLS, HELP_CREDITS, HELP_GOAL, HELP_HEALTH, HELP_ROOMS, HELP_RULES, HELP_TOUCH}
  from './help-text.data.ts';
import './help-screen.css';

let lastTab = 0;

// Each perk: its name, what it takes, and what it does (in the player's language, so worked out when shown).
const helpPerks = () => PERK_IDS.map(id => {
  const p = PERKS[id], cost = `${p.slots} slot${p.slots === 1 ? '' : 's'}, ${p.points} points`;
  return [perkName(id), `${perkLines(id).join(' ')} (${cost}.)`] as const;
});

export function helpScreen(ctx: ScreenCtx): ScreenInstance {
  const {doc, view} = ctx;
  const f = dialogFrame(doc, {id: 'help', eyebrow: 'GAME GUIDE', title: 'HOW TO PLAY', width: 820,
    back: () => ctx.pop()});
  const controls = h(doc, 'section', {}, termList(doc, HELP_CONTROLS),
    h(doc, 'h3', {class: 'dlg-panel-title help-perks-title', text: 'PERKS · EQUIP THEM IN YOUR CONTESTANT HUB'}),
    termList(doc, helpPerks(), 'dlg-terms help-perks'),
    view.touch() ? h(doc, 'p', {class: 'dlg-small', text: HELP_TOUCH}) : null);
  const rules = h(doc, 'section', {}, h(doc, 'p', {class: 'help-goal', text: HELP_GOAL}), termList(doc, HELP_RULES),
    h(doc, 'p', {class: 'dlg-small', text: HELP_HEALTH}));
  const list = h(doc, 'div', {class: 'dlg-list'}, ...guideRooms(view.rooms).map(r =>
    uiButton(doc, r.guide?.title ?? lineText(roomName(r.entry)), () => ctx.ui.open('guide', {room: r.id, from: 'help'}),
      {class: 'secondary', id: `helpGuide-${r.id}`, 'aria-haspopup': 'dialog'})));
  const rooms = h(doc, 'section', {}, h(doc, 'p', {class: 'dlg-small', text: HELP_ROOMS}), list,
    menuDetails(doc, 'Game credits', h(doc, 'p', {text: HELP_CREDITS})));
  const tabs = menuTabs(doc, [{id: 'helpControls', label: 'Controls', panel: controls},
    {id: 'helpRules', label: 'Game rules', panel: rules}, {id: 'helpRooms', label: 'Room guides', panel: rooms}],
  'How to play sections', f.body, i => { lastTab = i; }, lastTab);
  f.header.after(tabs.nav);
  f.body.append(controls, rules, rooms);
  const done = uiButton(doc, 'DONE', () => ctx.pop(), {class: 'primary', id: 'helpDone'});
  f.footer.append(h(doc, 'p', {text: 'Keyboard, mouse, gamepad, and touch.'}), done);
  return {root: f.root, label: f.label, back: () => ctx.pop(), primary: () => ctx.pop(), focus: () => done};
}
