import { $ } from '../../core/dom.js';
import { H_GUNS } from './data.js';
import { hGuide } from './dev.js';
import { hLocal } from './render.js';
import { hAction, isHalo } from './room.js';
import { world } from '../../game/018-state.js';
import { dev } from '../../game/415-dev-tools-b.js';
import { devStart } from '../../game/420-dev-tools-2.js';
import { devButton } from '../../game/425-dev-tools-b.js';
import { keyRoute } from '../../game/550-menu-input.js';
export function hPollPad() {
  if (!isHalo() || world.state.mode !== 'play') {
    hLocal.pad = {};
    return;
  }
  let pad;
  try {
    pad = [...(navigator.getGamepads?.() || [])].find((q) => q?.connected);
  } catch {
    return;
  }
  if (!pad) return;
  for (const [index, action] of /** @type {[number, string][]} */ ([
    [3, 'swap'],
    [2, 'reload'],
    [4, 'grenade'],
    [5, 'melee'],
    [12, 'type'],
    [13, 'take'],
  ])) {
    const pressed = !!pad.buttons[index]?.pressed;
    if (pressed && !hLocal.pad[index]) hAction(action);
    hLocal.pad[index] = pressed;
  }
}
export function hSetup() {
  const wrap = $('screenWrap');
  const guide = document.createElement('div');
  guide.id = 'haloGuide';
  guide.className = 'overlay hidden';
  guide.setAttribute('role', 'dialog');
  guide.setAttribute('aria-modal', 'true');
  guide.setAttribute('aria-labelledby', 'haloHeading');
  const options = Object.entries(H_GUNS)
    .map(([k, v]) => '<option value="' + k + '">' + v.name + '</option>')
    .join('');
  wrap.append(guide);
  const title = document.createElement('button');
  title.id = 'haloTry';
  title.className = 'secondary halo-launch';
  title.textContent = 'TRY HALO / RINGFALL';
  $('startBtn').after(title);
  title.onclick = () => hGuide();
  const tools = document.createElement('div');
  tools.className = 'dev-custom dev-actions';
  tools.innerHTML =
    '<div class="dev-shortcuts">' +
    [
      ['relays', 'FULL MISSION'],
      ['hunters', 'HUNTER PAIR'],
      ['zealot', 'SILENT JUDGMENT'],
      ['extract', 'EXTRACTION'],
    ]
      .map(([id, label]) => '<button data-h-stage="' + id + '">' + label + '</button>')
      .join('') +
    '</div><label for="haloDevWeapon">EQUIP ACTIVE SLOT</label><select id="haloDevWeapon">' +
    options +
    '</select>' +
    [
      ['equip', 'EQUIP WEAPON'],
      ['refill', 'RESTORE + REFILL'],
      ['armor', 'BREAK PLAYER SHIELD'],
      ['shields', 'STRIP ENEMY SHIELDS'],
      ['relays', 'CAPTURE ALL RELAYS'],
      ['rally', 'RALLY ALL MARINES'],
      ['squad', 'CALL A SQUAD'],
      ['phase2', 'BOSS PHASE 2'],
      ['phase3', 'BOSS PHASE 3'],
      ['finish', 'COMPLETE MISSION'],
    ]
      .map(([id, label]) => devButton('halo-' + id, label))
      .join('');
  $('dev-panel-halo').prepend(tools);
  $('dev-panel-quick')
    .querySelector('.dev-shortcuts')
    .insertAdjacentHTML(
      'afterbegin',
      '<button data-h-stage="relays">RINGFALL</button><button data-h-stage="hunters">HUNTERS</button><button data-h-stage="zealot">HALO / ZEALOT</button>',
    );
  $('devOverlay').addEventListener(
    'click',
    /** @param {MouseEvent} e */ (e) => {
      /** @type {HTMLElement | null} */
      const b = /** @type {Element} */ (e.target).closest('[data-h-stage]');
      if (b) {
        dev.values['halo.startStage'] = b.dataset.hStage;
        devStart('halo');
      }
    },
  );
  keyRoute(
    /** @param {KeyboardEvent} e */ (e) => {
      if (
        !isHalo() ||
        world.state.mode !== 'play' ||
        /** @type {Element} */ (e.target).closest?.('input,select,textarea')
      )
        return;
      /** @type {Record<string, string>} */
      const actions = { KeyR: 'reload', KeyX: 'swap', KeyT: 'grenade', KeyG: 'type', KeyF: 'melee', KeyE: 'take' };
      if (actions[e.code]) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!e.repeat) hAction(actions[e.code]);
      }
    },
  );
}
