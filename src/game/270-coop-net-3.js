import { $ } from '../core/dom.js';
import { STORAGE, coop } from './010-core.js';
import { audio } from './020-audio.js';
import { coopChoosePerk, coopCode, coopLobbyUI, coopOpen, coopSend, coopStatus } from './250-coop-net-1.js';
import { coopBack, coopDisconnect, coopFarewell, coopStartConnection, coopStartMatch } from './260-coop-net-2.js';
import { coopWireTick } from './265-coop-net-b.js';
/**
 * Connection settings a page can preset before the game loads (window.BMBP_NETWORK_DEFAULTS).
 * @typedef {{ signal?: unknown, relay?: unknown }} NetworkDefaults
 */
export function coopSetupUI() {
  const defaults = /** @type {Window & { BMBP_NETWORK_DEFAULTS?: NetworkDefaults }} */ (window).BMBP_NETWORK_DEFAULTS;
  if (defaults && typeof defaults.signal === 'string') {
    $('coopSignal').value = defaults.signal;
    $('coopPrivateRelay').checked = !!defaults.relay;
  }
  try {
    $('coopName').value = localStorage.getItem(STORAGE.coopName) || 'Contestant';
  } catch {
    $('coopName').value = 'Contestant';
  }
  $('coopOpen').onclick = coopOpen;
  $('coopHost').onclick = () => {
    audio.init();
    coopStartConnection('host');
  };
  $('coopJoin').onclick = () => {
    audio.init();
    coopStartConnection('client');
  };
  $('coopBack').onclick = coopBack;
  $('coopLeave').onclick = () => coopDisconnect(true);
  $('coopLeaveGame').onclick = () => coopDisconnect(true);
  $('coopWaitLeave').onclick = () => coopDisconnect(true);
  $('coopPerk').onchange = (/** @type {Event & { target: HTMLSelectElement }} */ e) => {
    if (!coopChoosePerk(e.target.value)) coopLobbyUI();
  };
  $('coopStart').onclick = coopStartMatch;
  $('coopReady').onclick = () => {
    const q = coop.players.find((q) => q.pid === coop.myId);
    if (q) coopSend(coop.hostLink, { t: 'ready', ready: !q.ready });
  };
  $('coopCode').oninput = (/** @type {Event & { target: HTMLInputElement }} */ e) => {
    e.target.value = coopCode(e.target.value);
  };
  $('coopCopy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(coop.code);
      coopStatus('Room code copied. Send it to your friends.');
    } catch {
      coopStatus('Room code: ' + coop.code + '. Select and copy the code.');
    }
  };
  setInterval(coopWireTick, 50);
  window.addEventListener('pagehide', () => {
    coopFarewell();
  });
}
