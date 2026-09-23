import { $, canvas } from '../core/dom.js';
import { clamp, money } from '../core/math.js';
import { STARTING_PERKS } from '../content/weapons.js';
import { dev } from '../dev/state.js';
import { devClose } from '../dev/tools.js';
import { roomEditor } from '../editor/blueprints.js';
import { roomEditorKeydown } from '../editor/layout.js';
import { roomEditorClose } from '../editor/room-editor.js';
import { closeHow, closeMap, resumeGame } from '../net/dispatch.js';
import { coopBack } from '../net/session.js';
import { coop } from '../net/state.js';
import { closeRecords } from '../records/screen.js';
import { world } from '../sim/state.js';
import { menuCloseFeatured, menuCollapseSplash, menuEnterShow, menuPassSync } from './menu-screens.js';
import { MENU_THEMES, menuCancelConfirm, menuCloseSettings, menuHome, menuThemeGuide, menuUI } from './menu.js';
import { finishPerkSelection } from './perk-choice.js';
import { toggleSound } from './settings.js';
import { pres } from './state.js';
/** @param {string | null} name */
export function menuSync(name) {
  if (!menuUI.ready) return;
  // Direct entries such as an account callback or F8 return to the main menu.
  if (menuUI.splash && name !== 'titleOverlay') {
    menuCollapseSplash();
  }
  menuUI.activeOverlay = name ? $(name) : null;
  for (const overlay of /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll('.overlay'))) {
    const visible = !overlay.classList.contains('hidden');
    overlay.inert = !visible;
    overlay.setAttribute('aria-hidden', String(!visible));
  }
  canvas.inert = !!name;
  if (name === 'titleOverlay') {
    menuUI.spot = (menuUI.spot || 0) + 1;
    menuPassSync();
  }
  if (name === 'pauseOverlay') {
    $('menuRunScore').textContent = money(world.state.score);
    const mode = roomEditor.test
      ? 'ROOM TEST'
      : menuUI.practice
        ? 'SOLO PRACTICE'
        : dev.active
          ? 'DEVELOPER TEST'
          : 'PLAYTEST CIRCUIT';
    $('menuRunMeta').textContent = mode + ' · ' + world.p.lives + ' LIVES';
    const t = MENU_THEMES.find((x) => x.id === world.circuit.current);
    $('menuPauseRoomGuide').hidden = !t;
    if (t) $('menuPauseRoomGuide').textContent = t.title + ' guide';
    $('menuPauseHome').textContent = coop.running ? 'Leave game' : 'Main menu';
  }
  if (name === 'mapOverlay') {
    const note = /** @type {HTMLElement} */ (document.querySelector('#mapOverlay .map-instruction'));
    note.textContent =
      pres.mapReturn === 'title'
        ? 'Select a room to read its rules and secret clues. Start a run to travel through the circuit.'
        : coop.running && coop.role === 'client'
          ? 'Select a room to read its rules. Your team is still playing while this map is open.'
          : 'Select a room to read its rules. Return to the game and use a door to travel. The game is paused.';
  }
  if (name === 'perkOverlay') {
    $('menuPerkMode').textContent =
      (world.geoPractice ? 'WARS OF GEOMETRY / PRACTICE' : 'PLAYTEST CIRCUIT / 9 LEVELS') + ' / STARTING PERK';
    $('menuPerkBack').hidden = coop.running;
  }
}
export function menuActiveOverlay() {
  const overlay = menuUI.activeOverlay;
  return overlay && !overlay.inert && !overlay.classList.contains('hidden') ? overlay : null;
}
/** @param {HTMLElement} root */
export function menuFocusables(root) {
  return [
    .../** @type {NodeListOf<HTMLElement>} */ (
      root.querySelectorAll(
        'button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled),summary,[tabindex]',
      )
    ),
  ].filter((el) => el.tabIndex >= 0 && !el.closest('[hidden],[inert]') && el.getClientRects().length > 0);
}
/** @param {string} direction 'up', 'down', 'left' or 'right' */
export function menuFocusStep(direction) {
  const focused = /** @type {HTMLElement | null} */ (document.activeElement),
    horizontal = direction === 'left' || direction === 'right',
    step = direction === 'right' ? 1 : -1;
  if (horizontal && focused?.matches('[role=tab]')) {
    const tabs = [
        .../** @type {NodeListOf<HTMLElement>} */ (
          /** @type {Element} */ (focused.closest('[role=tablist]')).querySelectorAll('[role=tab]:not(:disabled)')
        ),
      ],
      index = tabs.indexOf(focused);
    const next = tabs[(index + step + tabs.length) % tabs.length];
    next?.click();
    next?.focus({ preventScroll: true });
    return;
  }
  if (horizontal && focused?.matches('input[type=range],select')) {
    const before = /** @type {HTMLInputElement | HTMLSelectElement} */ (focused).value;
    if (focused.matches('select')) {
      const options = [.../** @type {HTMLSelectElement} */ (focused).options].filter((option) => !option.disabled);
      const index = options.indexOf(/** @type {HTMLSelectElement} */ (focused).selectedOptions[0]);
      /** @type {HTMLSelectElement} */ (focused).value =
        options[clamp(index + step, 0, options.length - 1)]?.value ?? before;
    } else /** @type {HTMLInputElement} */ (focused).stepUp(step);
    if (/** @type {HTMLInputElement | HTMLSelectElement} */ (focused).value !== before) {
      focused.dispatchEvent(new Event('input', { bubbles: true }));
      focused.dispatchEvent(new Event('change', { bubbles: true }));
    }
    return;
  }
  const root = menuActiveOverlay();
  if (!root) return;
  const list = menuFocusables(root);
  if (!list.length) return;
  const current = /** @type {HTMLElement} */ (document.activeElement);
  if (!list.includes(current)) {
    list[0].focus();
    return;
  }
  const r = current.getBoundingClientRect(),
    cx = r.x + r.width / 2,
    cy = r.y + r.height / 2;
  let target = null,
    best = Infinity;
  for (const node of list) {
    if (node === current) continue;
    const rect = node.getBoundingClientRect(),
      dx = rect.x + rect.width / 2 - cx,
      dy = rect.y + rect.height / 2 - cy;
    const primary = direction === 'left' ? -dx : direction === 'right' ? dx : direction === 'up' ? -dy : dy,
      secondary = ['left', 'right'].includes(direction) ? Math.abs(dy) : Math.abs(dx);
    if (primary <= 3) continue;
    const score = primary + secondary * 3;
    if (score < best) {
      best = score;
      target = node;
    }
  }
  if (target) {
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
}
export function menuBack() {
  if (world.state.mode === 'roomEditor') {
    roomEditorClose();
    return;
  }
  if (world.state.mode === 'featured') {
    menuCloseFeatured();
    return;
  }
  if (world.state.mode === 'menuSettings') {
    menuCloseSettings();
    return;
  }
  if (world.state.mode === 'menuConfirm') {
    menuCancelConfirm();
    return;
  }
  const t = MENU_THEMES.find((x) => x.overlay === world.state.mode);
  if (t) {
    menuThemeGuide(t.id, false);
    return;
  }
  if (world.state.mode === 'help') closeHow();
  else if (world.state.mode === 'map') closeMap();
  else if (world.state.mode === 'records') closeRecords();
  else if (world.state.mode === 'pause') resumeGame();
  else if (world.state.mode === 'lobby') coopBack();
  else if (world.state.mode === 'dev') devClose();
  else if (world.state.mode === 'perk' && !coop.running) menuHome();
  else if (world.state.mode === 'end') menuHome();
}
export function menuDefaultAction() {
  const overlay = menuActiveOverlay();
  if (!overlay) return;
  if (world.state.mode === 'title') {
    (menuUI.splash ? $('showEnter') : $('startBtn')).click();
    return;
  }
  if (world.state.mode === 'pause') {
    resumeGame();
    return;
  }
  if (world.state.mode === 'end') {
    const continued = $('continueBtn');
    (continued.getClientRects().length && !continued.disabled ? continued : $('againBtn')).click();
    return;
  }
  const primary = [.../** @type {NodeListOf<HTMLButtonElement>} */ (overlay.querySelectorAll('.primary'))].find(
    (el) => el.getClientRects().length && !el.disabled && !el.closest('[hidden]'),
  );
  if (primary) primary.click();
  else menuBack();
}
/** @param {KeyboardEvent} e */
export function menuKeydown(e) {
  if (!menuUI.ready) return;
  const overlay = menuActiveOverlay();
  if (!overlay) return;
  const target = e.target instanceof Element ? e.target : null;
  if (world.state.mode === 'roomEditor' && !e.altKey && roomEditorKeydown(e, target)) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Tab') {
    const list = menuFocusables(overlay),
      i = list.indexOf(/** @type {HTMLElement} */ (document.activeElement));
    e.stopImmediatePropagation();
    if (!list.length) {
      e.preventDefault();
      overlay.tabIndex = -1;
      overlay.focus();
      return;
    }
    if (e.shiftKey && i <= 0) {
      e.preventDefault();
      /** @type {HTMLElement} */ (list.at(-1)).focus();
    } else if (!e.shiftKey && (i < 0 || i === list.length - 1)) {
      e.preventDefault();
      list[0].focus();
    }
    return;
  }
  // Keep the existing developer and class-select shortcuts.
  if (world.state.mode === 'dev' || world.state.mode === 'classChoice' || e.code === 'F8' || e.code === 'F9') return;
  // A held activation key must not trigger a newly focused menu action.
  if (
    e.repeat &&
    ['Enter', 'Space'].includes(e.code) &&
    !target?.closest('input,select,textarea,[contenteditable=true]')
  ) {
    e.preventDefault();
    e.stopImmediatePropagation();
    return;
  }
  if (world.state.mode === 'title' && menuUI.splash && ['Enter', 'Space'].includes(e.code)) {
    e.preventDefault();
    e.stopImmediatePropagation();
    menuEnterShow();
    return;
  }
  if (target?.matches('[role=tab]') && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
  if (e.code === 'Escape') {
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!e.repeat) menuBack();
    return;
  }
  if (world.state.mode === 'perk' && e.code.startsWith('Key') && Object.hasOwn(STARTING_PERKS, e.code.slice(3))) {
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!e.repeat) finishPerkSelection(e.code.slice(-1));
    return;
  }
  if (target?.closest('input,select,textarea,[contenteditable=true]')) {
    e.stopImmediatePropagation();
    return;
  }
  if (target?.closest('[data-room]')) return;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
    e.preventDefault();
    e.stopImmediatePropagation();
    menuFocusStep(e.code.slice(5).toLowerCase());
    return;
  }
  if (e.code === 'KeyM') {
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!e.repeat) toggleSound();
    return;
  }
  if (e.code === 'KeyP' && world.state.mode === 'pause') {
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!e.repeat) resumeGame();
    return;
  }
  if (e.code === 'KeyQ' && world.state.mode === 'map') {
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!e.repeat) closeMap();
    return;
  }
  if (e.code === 'Enter' && !target?.closest('button,a,summary')) {
    e.preventDefault();
    if (!e.repeat) {
      if (world.state.mode === 'title') menuDefaultAction();
      else if (world.state.mode === 'pause') resumeGame();
      else if (world.state.mode === 'end') menuDefaultAction();
    }
  }
  // Native button activation remains intact. Do not send menu keys to the arena.
  e.stopImmediatePropagation();
}
