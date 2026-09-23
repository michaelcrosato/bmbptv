import { $ } from '../../core/dom.js';
import { rGuide } from './dev.js';
import { isRobotron, rEMP } from './room.js';
import { devButton } from '../../dev/panel.js';
import { dev } from '../../dev/state.js';
import { devStart } from '../../dev/tools.js';
import { keyRoute } from '../../input/keys.js';
import { world } from '../../sim/state.js';
export function rSetup() {
  const wrap = $('screenWrap');
  const guide = document.createElement('div');
  guide.id = 'robGuide';
  guide.className = 'overlay';
  guide.hidden = true;
  guide.setAttribute('role', 'dialog');
  guide.setAttribute('aria-modal', 'true');
  guide.setAttribute('aria-labelledby', 'robHeading');
  wrap.append(guide);
  const title = document.createElement('button');
  title.id = 'robTry';
  title.className = 'secondary rob-launch';
  title.textContent = 'TRY ROBOTRON / LAST HUMAN';
  $('tiltTry').after(title);
  title.onclick = () => rGuide();
  const tools = document.createElement('div');
  tools.className = 'dev-custom dev-actions';
  tools.innerHTML =
    '<button data-rob-wave="1">START ROOM</button><button data-rob-wave="3">BRAIN WAVE</button><button data-rob-wave="4">TANK WAVE</button><button data-rob-wave="5">FINAL WAVE</button>' +
    [
      ['emp', 'FILL EMP'],
      ['pulse', 'USE EMP'],
      ['human', 'ADD HUMAN'],
      ['save', 'RESCUE ALL'],
      ['convert', 'CONVERT HUMAN'],
      ['hulk', 'ADD HULK'],
      ['clearWave', 'CLEAR ROBOTS'],
      ['next', 'NEXT WAVE'],
      ['restartWave', 'RESTART WAVE'],
      ['finish', 'COMPLETE ROOM'],
    ]
      .map(([k, v]) => devButton('rob-' + k, v))
      .join('');
  $('dev-panel-robotron').prepend(tools);
  $('dev-panel-quick')
    .querySelector('.dev-shortcuts')
    .insertAdjacentHTML(
      'afterbegin',
      '<button data-rob-wave="1">ROBOTRON</button><button data-rob-wave="3">BRAIN DRAIN</button><button data-rob-wave="5">LAST HUMAN</button>',
    );
  $('devOverlay').addEventListener('click', (/** @type {MouseEvent} */ e) => {
    const b = /** @type {HTMLElement | null} */ (/** @type {Element} */ (e.target).closest('[data-rob-wave]'));
    if (b) {
      dev.values['rob.startWave'] = b.dataset.robWave;
      devStart('robotron');
    }
  });
  keyRoute((/** @type {KeyboardEvent} */ e) => {
    if (
      isRobotron() &&
      world.state.mode === 'play' &&
      e.code === 'KeyT' &&
      !e.repeat &&
      !(/** @type {Element} */ (e.target).closest('input,select,textarea'))
    ) {
      e.preventDefault();
      e.stopImmediatePropagation();
      rEMP();
    }
  });
}
