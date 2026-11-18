// One guide screen for every themed room, built from the room's own guide data: intro, numbered rules, controls,
// and (when opened from the title or featured maps) the practice loadout picker and START PRACTICE.
import {lineText, upper} from '../../../lang/lang-api.ts';
import {roomName, type AnyRoomSim, type RoomRegistry} from '../../../sim/sim-api.ts';
import {FEATURED_ORDER} from '../../kit/room-icons.data.ts';
import {dialogFrame, menuDetails, termList} from '../../kit/dialog-frame.ts';
import {enterImmersive} from '../../kit/immersive.ts';
import {h, roomIcon, uiButton} from '../../kit/ui-dom.ts';
import type {ScreenCtx, ScreenInstance} from '../../ui-api.ts';
import './guide-screen.css';

export interface GuideArgs { room: string; from: 'title' | 'featured' | 'pause' | 'help' }

const STATUS = {
  practice: 'Solo practice. Scores and records are not saved.',
  pause: 'Room guide. Return to your current run when ready.',
  help: 'Room guide. Open a practice run from the main menu.',
};
const chosenLoadout: Record<string, string> = {}; // remembered for this page

// Themed rooms with a guide, in the featured order, then any others by id.
export function guideRooms(rooms: RoomRegistry): AnyRoomSim[] {
  const all = rooms.all().filter(r => r.guide);
  const rank = (id: string) => { const i = FEATURED_ORDER.indexOf(id); return i < 0 ? FEATURED_ORDER.length : i; };
  return [...all].sort((a, b) => rank(a.id) - rank(b.id) || (a.id < b.id ? -1 : 1));
}

function loadoutPicker(doc: Document, room: AnyRoomSim): HTMLElement | null {
  if (room.practice.length < 2) return null;
  chosenLoadout[room.id] ??= room.practice[0]?.id ?? '';
  const group = h(doc, 'fieldset', {class: 'guide-loadouts'}, h(doc, 'legend', {text: 'Practice loadout'}));
  for (const l of room.practice) {
    const id = `loadout-${room.id}-${l.id}`;
    const input = h(doc, 'input', {type: 'radio', name: `loadout-${room.id}`, id, value: l.id,
      checked: chosenLoadout[room.id] === l.id});
    input.addEventListener('change', () => { if (input.checked) chosenLoadout[room.id] = l.id; });
    group.append(h(doc, 'label', {class: 'guide-loadout', for: id}, input,
      h(doc, 'span', {}, h(doc, 'b', {text: lineText(l.label)}),
        h(doc, 'small', {text: `${lineText(l.detail)} · ${l.health} HP`}))));
  }
  return group;
}

export function guideScreen(ctx: ScreenCtx, arg?: unknown): ScreenInstance {
  const {doc, actions, view} = ctx;
  const a = arg as GuideArgs;
  const room = view.rooms.get(a.room);
  const guide = room?.guide;
  const name = upper(room ? lineText(roomName(room.entry)) : a.room);
  const f = dialogFrame(doc, {id: 'guide', eyebrow: `FEATURED THEME MAP / ${name}`,
    title: guide ? lineText(guide.title) : name, note: guide ? lineText(guide.subtitle) : undefined,
    back: () => ctx.pop(), width: 800,
    accent: room?.entry.color, cls: 'guide-dlg'});
  const testing = a.from === 'title' || a.from === 'featured';
  if (room && guide) {
    f.root.style.setProperty('--theme', room.entry.color);
    const rules = guide.sections.map((sec, i) => h(doc, 'section', {class: 'guide-rule'},
      h(doc, 'span', {class: 'guide-rule-n', text: String(i + 1).padStart(2, '0')}),
      h(doc, 'h3', {text: lineText(sec.heading)}), ...sec.lines.map(line => h(doc, 'p', {text: lineText(line)}))));
    // The loadout choice sits right under the rules, above the folded controls, where it is seen before starting.
    const picker = testing ? loadoutPicker(doc, room) : null;
    const intro = h(doc, 'p', {text: lineText(guide.intro)});
    f.body.append(h(doc, 'div', {class: 'guide-intro'}, roomIcon(doc, room.id), intro),
      h(doc, 'div', {class: 'guide-rules'}, ...rules), ...(picker ? [picker] : []),
      menuDetails(doc, 'Controls + room rules', termList(doc, guide.controls.map(([k, v]) =>
        [lineText(k), lineText(v)] as [string, string]))));
  }
  f.footer.append(h(doc, 'p', {class: 'guide-status', text: testing ? STATUS.practice : STATUS[a.from as 'pause']}));
  const label = guide ? lineText(guide.practiceLabel) : 'START PRACTICE';
  const start = testing && room ? uiButton(doc, `${label} →`, () => {
    actions.unlockAudio();
    enterImmersive(doc, view, actions);
    actions.startPractice(room.id, chosenLoadout[room.id] ?? room.practice[0]?.id ?? '');
  }, {class: 'primary', id: 'guideStart'}) : null;
  if (start) f.footer.append(start);
  return {root: f.root, label: f.label, focus: () => start ?? f.backButton, back: () => ctx.pop(),
    primary: () => (start ? start.click() : ctx.pop())};
}
