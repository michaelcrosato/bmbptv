import { $ } from '../../core/dom.js';
import { tGuide } from './dev.js';
import { tMagnet } from './player.js';
import { isTilt } from './room.js';
import { world } from '../../game/018-state.js';
import { dev } from '../../game/415-dev-tools-b.js';
import { devStart } from '../../game/420-dev-tools-2.js';
import { devButton } from '../../game/425-dev-tools-b.js';
import { keyRoute } from '../../game/550-menu-input.js';
export function tSetup() {
  const wrap = $('screenWrap');
  const guide = document.createElement('div');
  guide.id = 'tiltGuide';
  guide.className = 'overlay hidden';
  guide.setAttribute('role', 'dialog');
  guide.setAttribute('aria-modal', 'true');
  guide.setAttribute('aria-labelledby', 'tiltHeading');
  wrap.append(guide);
  const title = document.createElement('button');
  title.id = 'tiltTry';
  title.className = 'secondary tilt-launch';
  title.textContent = 'TRY TILT / THE PINBALL ROOM';
  $('gntTry').after(title);
  title.onclick = () => tGuide();
  const panel = $('dev-panel-tilt'),
    tools = document.createElement('div');
  tools.className = 'dev-custom dev-actions';
  tools.innerHTML =
    '<button data-tilt-start="banks">START TABLE</button><button data-tilt-start="boss">START TILT ENGINE</button>' +
    [
      ['ball', 'SERVE A BALL'],
      ['magnet', 'CATCH / LAUNCH'],
      ['banks', 'CLEAR TARGET BANKS'],
      ['boss', 'JUMP TO ENGINE'],
      ['cool', 'COOL MAGNET'],
      ['tilt', 'TRIGGER TILT'],
      ['clearBalls', 'CLEAR STEEL BALLS'],
      ['finish', 'COMPLETE ROOM'],
    ]
      .map(([k, v]) => devButton('tilt-' + k, v))
      .join('');
  panel.prepend(tools);
  const quick = $('dev-panel-quick').querySelector('.dev-shortcuts');
  quick.insertAdjacentHTML(
    'afterbegin',
    '<button data-tilt-start="banks">TILT TABLE</button><button data-tilt-start="boss">TILT ENGINE</button>',
  );
  $('devOverlay').addEventListener('click', (/** @type {MouseEvent} */ e) => {
    /** @type {HTMLElement | null} */
    const b = /** @type {Element} */ (e.target).closest('[data-tilt-start]');
    if (b) {
      dev.values['tilt.startStage'] = b.dataset.tiltStart;
      devStart('tilt');
    }
  });
  keyRoute((/** @type {KeyboardEvent} */ e) => {
    if (
      isTilt() &&
      world.state.mode === 'play' &&
      e.code === 'KeyT' &&
      !e.repeat &&
      !(/** @type {Element} */ (e.target).closest('input,select,textarea'))
    ) {
      e.preventDefault();
      e.stopImmediatePropagation();
      tMagnet();
    }
  });
}
