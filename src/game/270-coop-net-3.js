function coopSetupUI() {
  const defaults = window.BMBP_NETWORK_DEFAULTS;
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
  $('coopPerk').onchange = (e) => {
    if (!coopChoosePerk(e.target.value)) coopLobbyUI();
  };
  $('coopStart').onclick = coopStartMatch;
  $('coopReady').onclick = () => {
    const q = coop.players.find((q) => q.pid === coop.myId);
    if (q) coopSend(coop.hostLink, { t: 'ready', ready: !q.ready });
  };
  $('coopCode').oninput = (e) => {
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
