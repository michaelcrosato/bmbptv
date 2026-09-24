// The UI root: overlay manager, key routing for menus, the HUD and the live region.
// OWNER: wave-1 agent "ui". This is the walking skeleton: a plain title, perk, pause and results screen.
import {money} from '../core/core-api.ts';
import {makeSim, STARTING_PERKS, weaponLabel, type SimEvent, type World} from '../sim/sim-api.ts';
import type {AppMode, ScreenId, Ui, UiAction, UiDeps} from './ui-api.ts';
import './styles/base.css';

type Child = Node | string;
export function el(doc: Document, tag: string, attrs: Record<string, string> = {}, ...kids: Child[]): HTMLElement {
  const e = doc.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  for (const k of kids) e.append(k);
  return e;
}

export function createUi(deps: UiDeps): Ui {
  const {doc, actions, view} = deps;
  const overlay = doc.getElementById('overlays') as HTMLElement, hudRoot = doc.getElementById('hud') as HTMLElement;
  const live = doc.getElementById('a11yStatus') as HTMLElement;
  let current: ScreenId | null = null;
  const screens = skeletonScreens(deps);
  const lastHud: Record<string, string> = {};
  const setHud = (key: string, text: string) => {
    if (lastHud[key] === text) return;
    lastHud[key] = text;
    let node = hudRoot.querySelector<HTMLElement>(`[data-hud="${key}"]`);
    if (!node) { node = el(doc, 'span', {'data-hud': key}); hudRoot.append(node); }
    node.textContent = text;
  };
  return {
    open(id, arg) {
      const build = screens[id];
      overlay.replaceChildren();
      current = build ? id : null;
      if (build) { overlay.append(build(arg)); overlay.querySelector<HTMLElement>('button')?.focus(); }
    },
    close() { overlay.replaceChildren(); current = null; },
    top: () => current,
    handle(action: UiAction) {
      if (action === 'back' && current === 'pause') { actions.resume(); return true; }
      if (action === 'pause') {
        if (current === 'pause') actions.resume(); else if (view.mode() === 'play') actions.pause();
        return true;
      }
      if (action === 'mute') { actions.toggleSound(); return true; }
      return false;
    },
    setMode(mode: AppMode) { doc.body.dataset.mode = mode; },
    hud(world: World | null) {
      const p = world?.players[view.localPid()];
      if (!world || !p || world.config.kind === 'demo') { hudRoot.hidden = true; return; }
      hudRoot.hidden = false;
      setHud('score', money(world.team.score));
      setHud('lives', `${p.lives} LIVES`);
      setHud('weapon', weaponLabel(makeSim(world, view.tuning(), view.rooms), p));
    },
    onEvents(events: readonly SimEvent[]) {
      for (const e of events) if (e.k === 'a11y') live.textContent = e.text;
    },
    say(text) { live.textContent = text; },
  };
}

function skeletonScreens(deps: UiDeps): Partial<Record<ScreenId, (arg?: unknown) => HTMLElement>> {
  const {doc, actions, view} = deps;
  const button = (label: string, onClick: () => void, id = '') => {
    const b = el(doc, 'button', id ? {type: 'button', id} : {type: 'button'}, label);
    b.addEventListener('click', () => { actions.unlockAudio(); onClick(); });
    return b;
  };
  return {
    title: () => el(doc, 'section', {class: 'screen title-screen', 'aria-label': 'Title'},
      el(doc, 'h1', {}, 'BIG MONEY BIG PRIZES TV'), button('ENTER THE ARENA', () => actions.openPerks(), 'startBtn')),
    perks: () => el(doc, 'section', {class: 'screen perks-screen', 'aria-label': 'Choose a starting perk'},
      el(doc, 'h2', {}, 'CHOOSE A STARTING PERK'),
      ...Object.entries(STARTING_PERKS).map(([id, perk]) =>
        button(`${id} · ${perk.name.toUpperCase()}`, () => actions.startRoute(id), `perk${id}`))),
    pause: () => el(doc, 'section', {class: 'screen pause-screen', 'aria-label': 'Paused'},
      el(doc, 'h2', {}, 'PAUSED'), button('RESUME', () => actions.resume(), 'resumeBtn'),
      button('QUIT TO TITLE', () => actions.toTitle())),
    results: () => el(doc, 'section', {class: 'screen results-screen', 'aria-label': 'Results'},
      el(doc, 'h2', {}, view.world()?.team.win ? 'YOU BROKE THE BANK.' : 'OFF THE AIR.'),
      el(doc, 'p', {}, money(view.world()?.team.score ?? 0)),
      button('PLAY AGAIN', () => actions.playAgain(), 'againBtn'),
      button('TITLE', () => actions.toTitle())),
  };
}
