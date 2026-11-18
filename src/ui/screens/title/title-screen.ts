// The title: the show's stage (curtains, the host, the podium) with the logo, Start Show, the contestant pass, the
// game menus and the footer (best show, Developer tools, PRIVACY and TERMS). The canvas demo plays behind it.
import {money} from '../../../core/core-api.ts';
import {t} from '../../../lang/lang-api.ts';
import {enterImmersive} from '../../kit/immersive.ts';
import {canvasImage, h, setText, uiButton} from '../../kit/ui-dom.ts';
import type {ScreenCtx, ScreenInstance, ShowArt} from '../../ui-api.ts';
import {ContestantPass} from './contestant-pass.ts';
import './title-screen.css';

function logo(doc: Document, art: ShowArt): HTMLElement {
  return canvasImage(doc, art.menuLogo, 'show-logo') ?? h(doc, 'p', {class: 'show-logo show-logo-text',
    'aria-hidden': 'true'}, h(doc, 'span', {text: 'BIG MONEY'}), ' ', h(doc, 'span', {text: 'BIG PRIZES'}), ' ',
  h(doc, 'b', {text: 'TV'}));
}

function stage(doc: Document, art: ShowArt): HTMLElement {
  return canvasImage(doc, art.stage, 'show-stage') ?? h(doc, 'div', {class: 'show-stage show-stage-fallback',
    'aria-hidden': 'true'});
}

const ROUTE_NOTE = '9 LEVELS · ONE ROUTE · SECRETS TO EARN';

// A title-menu button in the show style. Menus that open a dialog say so to screen readers.
function showButton(doc: Document, label: string, run: () => void, id: string, dialog = true): HTMLButtonElement {
  return uiButton(doc, label, run, {class: 'show-button', id, 'aria-haspopup': dialog ? 'dialog' : undefined});
}

export function titleScreen(ctx: ScreenCtx): ScreenInstance {
  const {doc, actions, view, ui, records} = ctx;
  const art = ctx.showArt?.() ?? {};
  const open = (id: 'map' | 'records' | 'help' | 'settings' | 'featured') => () => {
    actions.unlockAudio();
    ui.open(id, {from: 'title'});
  };
  const start = uiButton(doc, 'Start Show', () => {
    actions.unlockAudio();
    enterImmersive(doc, view, actions);
    actions.openContestants();
  },
    {class: 'show-button show-start', id: 'startBtn', 'aria-describedby': 'showRouteDescription'});
  // Same-screen co-op: two to four players on this device, each with their own controller (plan 6).
  const together = showButton(doc, t('together.title_button'), () => {
    actions.unlockAudio();
    actions.openTogether();
  }, 'togetherBtn');
  const pass = records ? new ContestantPass(doc, records) : null;
  const best = h(doc, 'b', {id: 'titleBest'});
  // PLAY TOGETHER leads the row, so Down from Start Show still lands on the map in the middle.
  const links = h(doc, 'nav', {class: 'show-links', 'aria-label': 'Game menus'}, together,
    showButton(doc, 'Circuit map', open('map'), 'titleMap'),
    showButton(doc, 'Player records', open('records'), 'titleRecords'));
  const utility = h(doc, 'nav', {class: 'show-utility', 'aria-label': 'More game menus'},
    showButton(doc, 'How to play', open('help'), 'howBtn'),
    showButton(doc, 'Settings', open('settings'), 'titleSettings'),
    showButton(doc, 'Featured maps', open('featured'), 'titleFeatured'),
    showButton(doc, 'Room editor', () => actions.openEditor(), 'titleEditor', false));
  const policy = doc.getElementById('policyLinks'); // PRIVACY and TERMS (index.html): they sit in the title's footer
  for (const b of policy?.querySelectorAll<HTMLElement>('[data-policy]') ?? []) {
    b.onclick = () => ui.open('privacy', {section: b.dataset.policy, from: 'title'});
  }
  const foot = h(doc, 'footer', {class: 'show-foot'}, h(doc, 'span', {class: 'show-best'}, 'Best ', best),
    uiButton(doc, 'Developer tools', () => actions.openDev(), {class: 'text-button', id: 'devTitle'}), policy);
  const menu = h(doc, 'section', {class: 'show-menu', id: 'showMenu', 'aria-label': 'Main menu'}, logo(doc, art),
    h(doc, 'div', {class: 'show-actions'}, start,
      h(doc, 'p', {class: 'show-route-note', id: 'showRouteDescription', text: ROUTE_NOTE}),
      pass?.root, links), utility, foot);
  const card = h(doc, 'article', {class: 'title-card'},
    h(doc, 'h1', {class: 'sr-only', id: 'titleHeading', text: 'Big Money Big Prizes TV — The Broadcast Circuit'}),
    stage(doc, art), menu);
  if (art.paper) {
    const tile = canvasImage(doc, art.paper, '');
    if (tile) card.style.setProperty('--show-paper', `url("${tile.src}")`);
  }
  const refresh = () => setText(best, money(Math.max(records?.best() ?? 0, view.settings().best)));
  refresh();
  const unsubscribe = records?.subscribe(() => { pass?.update(); refresh(); });
  return {
    root: card, label: 'titleHeading', focus: () => start, primary: () => start.click(),
    dispose: () => {
      unsubscribe?.();
      if (policy && card.contains(policy)) doc.getElementById('stage')?.append(policy);
    },
  };
}
