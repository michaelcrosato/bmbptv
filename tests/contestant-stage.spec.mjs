import { test, expect, run, combat, loadGame } from './helpers/game.mjs';
import { localLobby, mockSignaling } from './helpers/network.mjs';

test('the stage reuses the ordinary pixel sprite and keeps disconnected booth numbers stable',async({game})=>{
  await combat(game,4);
  const art=await run(game,()=>{
    arcadeBeginEntrance();render();const g=arcadeLocal.stage.getContext('2d'),draw=g.drawImage,images=[];
    try{g.drawImage=function(image,...args){images.push(image);return draw.call(this,image,...args);};render();}
    finally{g.drawImage=draw;}
    return{ordinarySprites:images.length===4&&images.every(image=>spriteCache.player.includes(image)),pixels:arcadeLocal.stage.width,smoothing:g.imageSmoothingEnabled};
  });
  expect(art).toEqual({ordinarySprites:true,pixels:480,smoothing:false});
  const before=await run(game,()=>{
    coop.players[1].connected=false;arcadeBeginEntrance();update(1.3);
    return coop.players.filter(q=>q.connected).map(q=>({pid:q.pid,x:q.x,y:q.y}));
  });
  expect(before.map(q=>[q.pid,q.x])).toEqual([[0,156],[2,588],[3,804]]);
  for(const viewport of [{width:390,height:844},{width:667,height:375},{width:1440,height:810}]){
    await game.setViewportSize(viewport);
    const after=await run(game,()=>{syncViewport();render();return{players:coop.players.filter(q=>q.connected).map(q=>({pid:q.pid,x:q.x,y:q.y})),booths:arcadeStageLayout().booths.length};});
    expect(after).toEqual({players:before,booths:4});
  }
});

test('four native co-op clients share the booth, downward run, right exit and first room on different screens',async({context,page},info)=>{
  test.setTimeout(90_000);await mockSignaling(context);
  const guests=await Promise.all(Array.from({length:3},()=>context.newPage())),tabs=[page,...guests],errors=[];
  const sizes=[{width:1440,height:810},{width:390,height:844},{width:320,height:568},{width:667,height:375}];
  for(const [i,tab]of tabs.entries()){
    tab.on('pageerror',e=>errors.push(e.message));await tab.setViewportSize(sizes[i]);await loadGame(tab);
    await localLobby(tab);
  }
  await run(page,()=>coopStartConnection('host'));const code=await run(page,()=>coop.code);
  for(const [i,guest]of guests.entries()){
    await guest.locator('#coopCode').fill(code);await run(guest,()=>coopStartConnection('client'));
    await expect.poll(()=>run(guest,()=>coop.myId)).toBe(i+1);await guest.locator('#coopReady').click();
  }
  await page.locator('#coopStart').click();
  const positions=tab=>run(tab,()=>coop.players.map(q=>{const {x,y}=coopRenderPosition(q);return[q.pid,Math.round(x*10)/10,Math.round(y*10)/10];}));
  const authoritativePositions=tab=>run(tab,()=>coop.players.map(q=>{const {x,y}=coopAuthoritativePosition(q);return[q.pid,Math.round(x*10)/10,Math.round(y*10)/10];}));
  const advanceGuestPresentation=()=>Promise.all(guests.map(guest=>run(guest,()=>{
    // RAF is paused by loadGame. Run normal guest frames through the received
    // history, then let local reconciliation settle below tenth-pixel precision.
    const motion=coop._remoteMotion,backlog=Math.max(0,(motion?.latest||0)-(motion?.time||0))/1000;
    const frames=Math.ceil((backlog/.9+1)/STEP);
    for(let frame=0;frame<frames;frame++)coopFrame(STEP);
  })));
  const expectPositions=async expected=>{
    for(const tab of tabs)await expect.poll(()=>authoritativePositions(tab)).toEqual(expected);
    await advanceGuestPresentation();
    for(const tab of tabs)expect(await positions(tab)).toEqual(expected);
  };
  for(const tab of tabs){
    await expect.poll(()=>run(tab,()=>state.entrance?.active)).toBe(true);
  }
  await expectPositions([[0,156,256],[1,372,256],[2,588,256],[3,804,256]]);
  await run(page,()=>update(1.3));
  await expectPositions([[0,156,376],[1,372,349],[2,588,322],[3,804,295]]);
  await guests[0].keyboard.down('d');await guests[0].keyboard.press('Space');await run(guests[0],()=>coopFrame(STEP));
  expect(await run(guests[0],()=>({blocked:arcadeInputBlocked(),roll:p.rollT,shots:bullets.length}))).toEqual({blocked:true,roll:0,shots:0});
  await guests[0].keyboard.up('d');
  await run(page,()=>{pauseGame();update(10);});expect(await run(page,()=>state.entrance.t)).toBe(1.3);
  await run(page,()=>{resumeGame();update(.8);});
  await expectPositions([[0,362,410],[1,551,410],[2,740,410],[3,929,410]]);
  await run(guests[1],()=>render());await guests[1].screenshot({path:info.outputPath('native-four-player-phone-door.png')});
  await run(page,()=>update(CONTESTANT_STAGE.duration-state.entrance.t-.05));
  for(const tab of tabs)await expect.poll(async()=>(await authoritativePositions(tab)).every(q=>q[1]>960)).toBe(true);
  await advanceGuestPresentation();
  for(const tab of tabs)expect((await positions(tab)).every(q=>q[1]>960)).toBe(true);
  await run(page,()=>update(.1));
  for(const tab of tabs){
    await expect.poll(()=>run(tab,()=>({active:state.entrance?.active,room:circuit.current,phase:state.phase}))).toEqual({active:false,room:'money',phase:'combat'});
    expect((await positions(tab)).every(([,x,y])=>x<170&&y>190&&y<370)).toBe(true);
    expect(await run(tab,()=>state.t)).toBe(0);
  }
  expect(errors).toEqual([]);
});
