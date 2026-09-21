import { test, expect, run, loadGame } from './helpers/game.mjs';
import { installNetworkDoubles, localLobby, mockSignaling } from './helpers/network.mjs';

test('canceling a pending connection cannot tear down the next successful lobby', async ({ game }) => {
  await installNetworkDoubles(game);
  const result=await run(game,async()=>{
    coopOpen();const first=coopStartConnection('host');
    coopDisconnect(true);coopOpen();const second=coopStartConnection('host');
    await window.__network.sockets[1].open();await second;
    await window.__network.advance(15000);await first;
    return {role:coop.role,ready:coop.signalReady,players:coop.players.length,socket:coop.ws?.readyState};
  });
  expect(result).toEqual({role:'host',ready:true,players:1,socket:1});
});

test('leaving a pending connection settles it and cancels its timers', async ({ game }) => {
  await installNetworkDoubles(game);
  const result=await run(game,async()=>{
    coopOpen();let settled=false;
    coopStartConnection('host').then(()=>{settled=true;});coopDisconnect(true);
    for(let i=0;i<10;i++)await Promise.resolve();
    return {settled,timers:window.__network.timers.size,role:coop.role};
  });
  expect(result).toEqual({settled:true,timers:0,role:'solo'});
});

for(const relay of [false,true]) {
  test(`${relay?'relay':'WebRTC'} recovery retries after an unanswered handshake and stops on leave`,async({game})=>{
    await installNetworkDoubles(game);
    const result=await game.evaluate(relay=>window.__gameTest(`(async()=>{
      coop.options=coopReadOptions();coop.options.relay=${relay};
      coop.role='client';coop.code='TEST1234';coop.running=true;coop.signalReady=true;
      window.__relayHello=0;
      coop.ws={readyState:1,send(raw){const packet=JSON.parse(raw);if(packet.type==='RELAY'&&packet.payload.t==='hello')window.__relayHello++;},close(){}};
      coopDisconnected({});await window.__network.advance(60000);
      const waiting=state.mode,attempts=${relay?'window.__relayHello':'window.__network.peers.length'};
      const retriesPending=window.__network.timers.size>0;
      coopDisconnect(true);await window.__network.advance(120000);
      return {waiting,attempts,retriesPending,timersAfterLeave:window.__network.timers.size,role:coop.role};
    })()`),relay);
    expect(result.waiting).toBe('netwait');
    expect(result.attempts).toBeGreaterThanOrEqual(2);
    expect(result.retriesPending).toBe(true);
    expect(result.timersAfterLeave).toBe(0);
    expect(result.role).toBe('solo');
  });
}

test('signaling retries survive repeated outages and stop on leave',async({game})=>{
  await installNetworkDoubles(game);
  const result=await run(game,async()=>{
    coopOpen();const start=coopStartConnection('host');await window.__network.sockets[0].open();await start;
    window.__network.sockets[0].close();await window.__network.advance(60000);
    const attempts=window.__network.sockets.length;
    coopDisconnect(true);await window.__network.advance(120000);
    return {attempts,afterLeave:window.__network.sockets.length,timers:window.__network.timers.size};
  });
  expect(result.attempts).toBeGreaterThanOrEqual(3);
  expect(result.afterLeave).toBe(result.attempts);
  expect(result.timers).toBe(0);
});

test('an explicit signaling failure leaves the lobby ready for a new attempt',async({game})=>{
  await installNetworkDoubles(game);
  const result=await run(game,async()=>{
    coopOpen();const start=coopStartConnection('host');
    window.__network.sockets[0].onerror();await start;
    return {role:coop.role,hostDisabled:$('coopHost').disabled,joinDisabled:$('coopJoin').disabled,timers:window.__network.timers.size};
  });
  expect(result).toEqual({role:'solo',hostDisabled:false,joinDisabled:false,timers:0});
});

test('an offer finishing after leave cannot send through a new room',async({game})=>{
  await installNetworkDoubles(game);
  const result=await run(game,async()=>{
    let resolveOffer,localDescriptions=0;
    RTCPeerConnection.prototype.createOffer=()=>new Promise(resolve=>{resolveOffer=resolve;});
    RTCPeerConnection.prototype.setLocalDescription=async()=>{localDescriptions++;};
    coop.role='client';coop.code='TEST1234';coop.options=coopReadOptions();coop.signalReady=true;
    const pending=coopConnectHost();coopDisconnect(true);coopOpen();
    const newRoom=coopStartConnection('host');await window.__network.sockets[0].open();await newRoom;
    resolveOffer({type:'offer',sdp:'stale'});await pending;
    return {localDescriptions,role:coop.role,peers:coop.links.size};
  });
  expect(result).toEqual({localDescriptions:0,role:'host',peers:0});
});

test('late channel events from a closed link cannot replace a newer connection',async({game})=>{
  await installNetworkDoubles(game);
  const result=await run(game,async()=>{
    coop.role='client';coop.code='TEST1234';coop.options=coopReadOptions();coop.signalReady=true;
    await coopConnectHost();const old=coop.hostLink;coopLinkClose(old,true);
    await coopConnectHost();const current=coop.hostLink;
    old.control.onopen();
    return {newLinkPreserved:coop.hostLink===current,links:coop.links.size};
  });
  expect(result).toEqual({newLinkPreserved:true,links:1});
});

test('two players join, move, pause, reconnect and return to the lobby over native WebRTC',async({context,page})=>{
  test.setTimeout(60_000);
  await mockSignaling(context);
  const guest=await context.newPage(),errors=[];
  for(const tab of [page,guest])tab.on('pageerror',error=>errors.push(error.message));
  await loadGame(page);await loadGame(guest);
  // Host candidates suffice for this local test; no external STUN/TURN requests are needed.
  for(const tab of [page,guest])await localLobby(tab);
  await run(page,()=>coopStartConnection('host'));
  const code=await run(page,()=>coop.code);
  await guest.locator('#coopCode').fill(code);
  await run(guest,()=>coopStartConnection('client'));
  await expect.poll(()=>run(guest,()=>coop.myId)).toBe(1);
  await guest.locator('#coopReady').click();
  await expect(page.locator('#coopStart')).toBeEnabled();
  await page.locator('#coopStart').click();
  await expect.poll(()=>run(guest,()=>coop.running)).toBe(true);
  await run(page,()=>{arcadeEntranceStep(CONTESTANT_STAGE.duration);state.arcadeInputLock=0;state.phase='combat';startEncounter('money');for(const q of coop.players)q.invuln=999;});
  await expect.poll(()=>run(guest,()=>state.phase==='combat'&&!arcadeInputBlocked())).toBe(true);
  const before=await run(page,()=>coop.players[1].x);
  await run(guest,()=>{coop.testInput={mx:-1,my:0,angle:0,firing:true};for(let i=0;i<12;i++)coopFrame(STEP);coopWireTick();});
  await expect.poll(()=>run(page,()=>coop.players[1].input?.mx)).toBe(-1);
  await run(page,()=>{for(let i=0;i<12;i++)update(STEP);});
  const after=await run(page,()=>coop.players[1].x);
  expect(after).toBeLessThan(before-30);
  await expect.poll(()=>run(guest,()=>coop.lastSnapshot)).toBeGreaterThan(0);
  await run(guest,()=>pauseGame());await guest.locator('#menuPauseSettings').click();
  const snapshot=await run(guest,()=>coop.lastSnapshot);
  await expect.poll(()=>run(guest,()=>coop.lastSnapshot)).toBeGreaterThan(snapshot);
  await expect(guest.locator('#menuSettingsOverlay')).toBeVisible();
  expect(await run(guest,()=>state.mode)).toBe('menuSettings');
  await guest.locator('#menuSettingsDone').click();await guest.locator('#resumeBtn').click();
  await expect.poll(()=>run(guest,()=>state.mode)).toBe('play');
  await run(page,()=>pauseGame());
  await expect.poll(()=>run(guest,()=>state.mode)).toBe('netwait');
  await run(page,()=>resumeGame());
  await expect.poll(()=>run(guest,()=>state.mode)).toBe('play');
  // Drop both sides so the host marks the seat disconnected before the guest reclaims it.
  await run(page,()=>coopLinkClose([...coop.links.values()][0]));
  await run(guest,()=>{if(coop.hostLink)coopLinkClose(coop.hostLink);});
  await expect.poll(()=>run(guest,()=>coop.hostLink?.accepted),{timeout:15000}).toBe(true);
  await expect.poll(()=>run(guest,()=>state.mode)).toBe('play');
  expect(await run(page,()=>coop.players.filter(q=>q.connected).length)).toBe(2);
  await run(page,()=>enterCircuitRoom('gauntlet'));
  await expect(guest.locator('#gClassOverlay')).toBeVisible();
  await page.locator('#gClass-wizard').click();await guest.locator('#gClass-elf').click();
  await expect.poll(()=>run(page,()=>coop.players.map(q=>q.gHero))).toEqual(['wizard','elf']);
  await expect.poll(()=>run(guest,()=>state.mode)).toBe('play');
  for(const id of ['tilt','robotron','halo','geometry','powder','haunted','paint','drift','train']){
    await page.evaluate(id=>window.__gameTest(`enterCircuitRoom('${id}'); for(const q of coop.players)q.invuln=999;`),id);
    await expect.poll(()=>run(guest,()=>circuit.current)).toBe(id);
    await run(guest,()=>{render();updateHUD(true);});
    if(['powder','haunted','paint','drift','train'].includes(id)){
      await run(page,()=>{
        arcadeDismissRules();state.arcadeInputLock=0;xData().ready=0;const q=coop.players[1];q.aim=-Math.PI/2;q.xCD=0;
        if(circuit.current==='haunted'){const e=xSpawn('xWisp',q.x,q.y-68);e.spawn=0;e.xWeak=7;}
      });
      await expect.poll(()=>run(guest,()=>xData().ready)).toBe(0);
      await guest.keyboard.press('t');
      await expect.poll(()=>run(page,()=>coop.players[1].xCD)).toBeGreaterThan(0);
      const host=await run(page,()=>({stage:xData().stage,stats:xData().stats,tether:coop.players[1].xTether}));
      await expect.poll(()=>run(guest,()=>({stage:xData().stage,stats:xData().stats,tether:p.xTether}))).toEqual(host);
      expect(await run(page,()=>coop.players[0].xCD),'guest action leaves host cooldown independent').toBe(0);
    }
    const packet=await run(page,()=>new TextEncoder().encode(coopSnapshot()).length);
    expect(packet,'WebRTC packet for '+id).toBeLessThan(65536);
  }
  await run(page,()=>coopReturnLobby());
  await expect.poll(()=>run(guest,()=>state.mode)).toBe('lobby');
  expect(errors).toEqual([]);
});
