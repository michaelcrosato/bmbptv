// Featured maps: every themed room as a card (number, name, kind, colour). A card opens that room's guide, where
// a practice run starts.
import {lineText} from '../../../lang/lang-api.ts';
import {roomName} from '../../../sim/sim-api.ts';
import {dialogFrame} from '../../kit/dialog-frame.ts';
import {h, roomIcon, uiButton} from '../../kit/ui-dom.ts';
import type {ScreenCtx, ScreenInstance} from '../../ui-api.ts';
import {guideRooms} from '../guide/guide-screen.ts';

export function featuredScreen(ctx: ScreenCtx): ScreenInstance {
  const {doc, view} = ctx;
  const f = dialogFrame(doc, {id: 'featured', eyebrow: 'THE BROADCAST CIRCUIT', title: 'FEATURED MAPS', width: 1000,
    back: () => ctx.pop()});
  const cards = guideRooms(view.rooms).map((r, i) => {
    const name = lineText(r.guide?.title ?? roomName(r.entry));
    const b = uiButton(doc, '', () => ctx.ui.open('guide', {room: r.id, from: 'featured'}), {
      class: 'featured-card', id: `featured-${r.id}`, 'aria-label': `View ${name} guide`, 'aria-haspopup': 'dialog',
    });
    b.style.setProperty('--theme', r.entry.color);
    const span = (cls: string, text: string) => h(doc, 'span', {class: cls, text});
    b.append(roomIcon(doc, r.id), span('featured-index', `MAP ${String(i + 1).padStart(2, '0')}`),
      span('featured-name', name), span('featured-kind', r.guide ? lineText(r.guide.subtitle) : ''),
      span('featured-open', 'VIEW GUIDE →'));
    return b;
  });
  f.body.append(h(doc, 'p', {class: 'featured-note', text: 'Pick a room, learn the rules, then take a practice run. ' +
    'Practice winnings and records are not saved.'}), h(doc, 'div', {class: 'featured-grid'}, ...cards));
  if (!cards.length) f.body.append(h(doc, 'p', {text: 'No featured maps are on this copy of the show yet.'}));
  return {root: f.root, label: f.label, focus: () => cards[0] ?? f.backButton, back: () => ctx.pop(),
    primary: () => ctx.pop()};
}
