import { test, expect, run, combat, loadGame } from './helpers/game.mjs';
import { localLobby, mockSignaling } from './helpers/network.mjs';

async function readyRoom(game,id){
  await game.evaluate(id=>window.__gameTest(`
    enterCircuitRoom(${JSON.stringify(id)});
    if(state.gClassChoice?.active)gChoiceFinish();
    arcadeDismissRules();state.arcadeInputLock=0;
    if(isX()){xData().ready=0;xData().stage='objective';xData().spawnT=999;xData().supplyT=999;}
    if(isHalo())hState().ready=0;
    state.banner=null;enemies=[];bullets=[];enemyBullets=[];pickups=[];
    updateHUD(true);render();
  `),id);
}

test('contestants leave their pixel booth down the aisle and through the right door before combat',async({game},info)=>{
  await game.locator('#startBtn').click();await game.locator('#perkH').click();
  const first=await run(game,()=>{update(.5);render();return{entrance:state.entrance.active,x:p.x,y:p.y,t:state.t,phase:state.phase,shots:bullets.length,roll:usePerkAction()};});
  expect(first).toEqual({entrance:true,x:156,y:256,t:0,phase:'intro',shots:0,roll:false});
  await game.screenshot({path:info.outputPath('show-entrance.png')});
  const next=await run(game,()=>{
    pauseGame();update(4);const paused=state.entrance.t;resumeGame();
    update(.6);const down={x:p.x,y:p.y,aim:p.aim};update(.6);const right={x:p.x,y:p.y,aim:p.aim};
    update(CONTESTANT_STAGE.duration-state.entrance.t-.05);const offscreen=p.x;
    update(.1);render();return{paused,down,right,offscreen,phase:state.phase,active:state.entrance.active,room:circuit.current,entry:circuit.entry,x:p.x,time:roomRecord().time};
  });
  expect(next.paused).toBe(.5);expect(next.down.x).toBe(first.x);expect(next.down.y).toBeGreaterThan(first.y);expect(next.down.aim).toBe(Math.PI/2);
  expect(next.right.x).toBeGreaterThan(first.x);expect(next.right.y).toBe(410);expect(next.right.aim).toBe(0);expect(next.offscreen).toBeGreaterThan(960);
  expect(next).toMatchObject({active:false,phase:'combat',room:'money',entry:3,x:109,time:0});
});

test('all four contestants use the entrance and arrive together',async({game})=>{
  await combat(game,4);
  const result=await run(game,()=>{
    arcadeBeginEntrance();const booths=coop.players.map(q=>[q.x,q.y]);update(CONTESTANT_STAGE.duration-.05);const departed=coop.players.map(q=>q.x);
    update(.1);const packet=JSON.parse(coopSnapshot());
    return{booths,departed,active:state.entrance.active,phase:state.phase,positions:coop.players.map(q=>[q.x,q.y]),shared:packet.world.entrance.active,valid:packet.players.every(coopInventoryValid)};
  });
  expect(result.booths).toEqual([[156,256],[372,256],[588,256],[804,256]]);
  expect(result.departed.every(x=>x>960)).toBe(true);expect(result).toMatchObject({active:false,shared:false,phase:'combat',valid:true});
  expect(result.positions.every(([x,y])=>x<170&&y>190&&y<370)).toBe(true);
});

test('room instructions freeze combat, movement, challenge time and personal cooldowns',async({game},info)=>{
  await combat(game);
  const result=await run(game,()=>{
    state.perk='H';p.rollCD=2;enterCircuitRoom('haunted');const before={t:state.t,x:p.x,y:p.y,roomTime:roomRecord().time,cooldown:p.rollCD};
    keys.add('KeyD');update(2);render();return{before,after:{t:state.t,x:p.x,y:p.y,roomTime:roomRecord().time,cooldown:p.rollCD},brief:state.roomBriefing.id,action:xAction(),perk:usePerkAction(),shots:bullets.length};
  });
  expect(result.after).toEqual(result.before);expect(result).toMatchObject({brief:'haunted',action:false,perk:false,shots:0});
  await expect(game.locator('#arcadeRules')).toBeVisible();await expect(game.locator('#arcadeRuleTitle')).toHaveText('TETHER A SPIRIT');
  await game.screenshot({path:info.outputPath('haunted-rules.png')});
  await game.locator('#arcadeRuleGo').click();
  const after=await run(game,()=>{for(let i=0;i<20;i++)update(STEP);render();return{brief:state.roomBriefing,roomTime:roomRecord().time,cooldown:p.rollCD};});
  expect(after.brief).toBeNull();expect(after.roomTime).toBeGreaterThan(0);expect(after.cooldown).toBe(2);
});

test('instructions auto start, do not replay on a cleared return, and prompts explain contextual actions',async({game})=>{
  await combat(game);
  const result=await run(game,()=>{
    enterCircuitRoom('haunted');update(4.6);state.arcadeInputLock=0;
    const e=xSpawn('xWisp',p.x+50,p.y);e.xWeak=7;e.spawn=0;arcadeHUD();const weak=$('arcadePrompt').textContent;
    xAction();arcadeHUD();const held=$('arcadePrompt').textContent;
    xFinish();enterCircuitRoom('lostfound');enterCircuitRoom('haunted');
    return{weak,held,brief:state.roomBriefing,stage:xData().stage};
  });
  expect(result.weak).toContain('TETHER THE GLOWING SPIRIT');expect(result.held).toContain('RELEASE');expect(result).toMatchObject({brief:null,stage:'clear'});
});

test('acknowledging a rule with the perk key cannot also spend the perk',async({game})=>{
  await combat(game);await run(game,()=>{enterCircuitRoom('train');state.perk='H';p.rollT=p.rollCD=0;render();});
  await game.keyboard.down('Space');await game.keyboard.down('Space');
  expect(await run(game,()=>({brief:state.roomBriefing,roll:p.rollT,cd:p.rollCD}))).toEqual({brief:null,roll:0,cd:0});
  await game.keyboard.up('Space');
});

test('Tactical Roll follows movement, blocks damage during the roll and recharges in exactly three seconds',async({game})=>{
  await combat(game);
  const result=await run(game,()=>{
    state.perk='H';p.invuln=p.shield=p.invulnerabilityT=0;p.aim=-Math.PI/2;p.x=400;p.y=300;keys.add('KeyD');
    const first=usePerkAction(),again=usePerkAction(),aim=p.rollAim,cd=p.rollCD,life=state.lives,hits=roomRecord().damageHits;
    updatePlayer(.1);hitPlayer(999);const protectedState={life:state.lives,hits:roomRecord().damageHits,x:p.x};
    updatePerkTimers(.39);hitPlayer();const after=state.lives;
    p.deadT=0;updatePerkTimers(2.609);const early=canUsePerkAction();updatePerkTimers(.002);const ready=canUsePerkAction();
    return{first,again,aim,cd,life,hits,protectedState,after,early,ready};
  });
  expect(result).toMatchObject({first:true,again:false,aim:0,cd:3,life:3,hits:0,protectedState:{life:3,hits:0,x:456},after:2,early:false,ready:true});
});

for(const id of ['gauntlet','halo','paint','tilt','robotron','geometry'])test(`Tactical Roll is disabled for the ${id} damage system`,async({game})=>{
  await combat(game);await readyRoom(game,id);
  const result=await run(game,()=>{
    state.perk='H';state.phase='combat';p.invuln=p.shield=p.invulnerabilityT=0;p.rollCD=p.rollT=0;
    const before={lives:state.lives,hp:p.gHP,haloHP:p.hHP,haloShield:p.hShield,hits:roomRecord().damageHits};
    const used=usePerkAction();hitPlayer(500);render();
    return{used,before,after:{lives:state.lives,hp:p.gHP,haloHP:p.hHP,haloShield:p.hShield,hits:roomRecord().damageHits}};
  });
  expect(result.used).toBe(false);expect(result.after.hits).toBeGreaterThan(result.before.hits);expect(result.after.lives).toBeLessThan(result.before.lives);
});

test('roll cooldowns pause, stay personal, respect vehicles and reject malformed snapshots',async({game})=>{
  await combat(game,2);
  const result=await run(game,()=>{
    const [a,b]=coop.players;for(const q of coop.players)coopWith(q,()=>{state.perk='H';p.rollCD=p.rollT=0;});
    const used=coopWith(a,()=>usePerkAction()),ready=coopWith(b,()=>canUsePerkAction());pauseGame();update(10);const paused=a.rollCD;resumeGame();
    b.vehicle={type:'jeep'};const riding=coopWith(b,()=>canUsePerkAction());b.vehicle=null;
    const packet=JSON.parse(coopSnapshot()),valid=packet.players.every(coopInventoryValid);packet.players[0].rollT=4;const bad=coopInventoryValid(packet.players[0]);
    return{used,ready,paused,riding,valid,bad};
  });
  expect(result).toEqual({used:true,ready:true,paused:3,riding:false,valid:true,bad:false});
});

test('Paint the Town swaps in an ink loadout and restores the original gun timers on exit',async({game})=>{
  await combat(game);
  await run(game,()=>{state.perk='B';collect(spawnPickup('minigun',p.x,p.y));collect(spawnPickup('rocket',p.x,p.y));p.weaponT=4.2;});
  await readyRoom(game,'paint');
  const result=await run(game,()=>{
    const initial={weapon:specialWeaponLabel(),backup:p.themeOriginal.weapon};
    collect(spawnPickup('rocket',p.x,p.y));updateHUD();const label=$('compactWeapon').textContent,caption=state.caption;
    enterCircuitRoom('drift');const next=currentPerk();enterCircuitRoom('last');return{initial,label,caption,next,weapon:p.weapon,time:p.weaponT,reserve:p.storedWeapon,stored:p.themeOriginal};
  });
  expect(result.initial).toEqual({weapon:'SPLATTERSHOT',backup:'minigun'});expect(result.label).toContain('SPLAT ROLLER');expect(result.caption).toContain('SPLAT ROLLER');expect(result.caption).not.toMatch(/rocket|minigun/i);
  expect(result).toMatchObject({weapon:'minigun',time:4.2,reserve:'rocket',stored:null,next:null});
});

test('all seven ink weapons have ink-only attacks, and paint defeats the Director through three phases',async({game},info)=>{
  await combat(game);await readyRoom(game,'paint');
  const result=await run(game,()=>{
    state.perk='D';p.x=190;p.y=340;const fired=[];
    for(const type of Object.keys(INK_WEAPONS)){
      xData().paint.fill(0);xData().paintVersion++;p.weapon=type;p.fireT=0;p.inkCharge=.8;bullets=[];shotLines=[];flames=[];
      firePlayer(0);if(type==='laser')inkPlayerTick(0,{firing:false,angle:0});for(let i=0;i<18;i++)updateBullets(STEP);
      fired.push({name:inkWeaponName(type),paint:xPaintShare(),types:[...new Set(bullets.map(b=>b.type))],flames:flames.length,lines:shotLines.length});
    }
    for(const pad of xData().pads){p.x=pad.x;p.y=pad.y;xPaintDisk(p.x,p.y,60,1);xStep(4.01);}
    const e=xBoss();e.spawn=0;xPaintDisk(e.x,e.y,58,1);const phases=[];
    for(let i=0;i<3;i++){e.xPause=0;damageEnemy(e,9999,false,'ink');phases.push(e.xPhase);}
    render();return{fired,phases,clear:roomRecord().cleared};
  });
  expect(result.fired).toHaveLength(7);expect(result.fired.every(w=>w.paint>0&&w.flames===0&&w.types.every(t=>t==='inkShot'))).toBe(true);
  expect(result.fired.find(w=>w.name==='SPLAT CHARGER').lines).toBe(1);expect(result).toMatchObject({phases:[2,3,3],clear:true});
  await game.screenshot({path:info.outputPath('paint-cel-shaded.png')});
});

test('ink opponents use Splatoon weapons and Squid Roll starts only on friendly ink',async({game})=>{
  await combat(game);await readyRoom(game,'paint');
  const result=await run(game,()=>{
    p.x=420;p.y=320;xData().paint.fill(0);xData().paintVersion++;p.xCD=0;
    const dry=xAction();xPaintDisk(p.x,p.y,45,1);const inked=xAction();
    const e=xSpawn('xDirector',200,200);e.spawn=0;e.heading=0;
    for(let phase=1;phase<=3;phase++){e.xPhase=phase;inkEnemyAttack(e,p);}
    return{dry,inked,kinds:[...new Set(enemyBullets.map(b=>b.inkKind))],types:[...new Set(enemyBullets.map(b=>b.type))],pink:xData().paint.includes(2)};
  });
  expect(result).toMatchObject({dry:false,inked:true,types:['paint'],pink:true});expect(result.kinds.sort()).toEqual(['brella','slosher']);
});

test('a held controller trigger rolls once, and a roll stops at an ordinary room wall',async({game})=>{
  await combat(game);
  const result=await run(game,()=>{
    state.perk='H';p.x=BOUNDS.r-5;p.y=300;p.rollCD=p.rollT=0;padPrevious={};
    const buttons=Array.from({length:16},(_,i)=>({pressed:i===6}));
    Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[{connected:true,axes:[1,0,0,0],buttons}]});
    inputVector();const first=p.rollCD;
    for(let i=0;i<20;i++){updatePlayer(STEP);updatePerkTimers(STEP);}
    const safe=Number.isFinite(p.x),inside=p.x<=BOUNDS.r;
    updatePerkTimers(3);inputVector();const held=p.rollCD;
    buttons[6].pressed=false;inputVector();buttons[6].pressed=true;inputVector();
    return{first,safe,inside,held,repressed:p.rollCD};
  });
  expect(result).toEqual({first:3,safe:true,inside:true,held:0,repressed:3});
});

test('Gauntlet vitality drain continues with Tactical Roll selected',async({game})=>{
  await combat(game);await readyRoom(game,'gauntlet');
  const result=await run(game,()=>{
    state.perk='H';p.invuln=p.invulnerabilityT=p.shield=0;p.gHP=70;p.rollCD=p.rollT=0;
    const used=usePerkAction();gStep(.2);const rolling=p.gHP;
    updatePerkTimers(.4);gStep(.2);return{used,rolling,after:p.gHP};
  });
  expect(result.used).toBe(false);expect(result.rolling).toBeLessThan(70);expect(result.after).toBeLessThan(result.rolling);
});

test('Splat Charger holds its shot until release, and Long Show extends both ink and suspended inventory',async({game})=>{
  await combat(game);
  await run(game,()=>{state.perk='B';collect(spawnPickup('minigun',p.x,p.y));p.weaponT=4;});
  await readyRoom(game,'paint');
  const result=await run(game,()=>{
    collect(spawnPickup('laser',p.x,p.y));p.x=190;p.y=340;
    keys.add('ArrowRight');for(let i=0;i<60;i++)updatePlayer(STEP);
    const held={charge:p.inkCharge,shots:shotLines.length};keys.clear();updatePlayer(STEP);
    const released={charge:p.inkCharge,shots:shotLines.length};
    const before={ink:p.weaponT,original:p.themeOriginal.weaponT};const delta=grantGiftStat('ammo',1);extendWeaponGift(p,p,false,delta);
    refreshBoostPanel();const labels=$('runBoosts').textContent;
    p.x=600;p.y=120;p.fireT=0;p.inkCharge=.72;inkPlayerTick(0,{firing:false,angle:-Math.PI/2});
    const boundary={end:shotLines.at(-1).ey,wall:BOUNDS.t};
    return{held,released,before,after:{ink:p.weaponT,original:p.themeOriginal.weaponT},labels,boundary};
  });
  expect(result.held).toEqual({charge:.72,shots:0});expect(result.released).toEqual({charge:0,shots:1});
  expect(result.after.ink-result.before.ink).toBeCloseTo(1);expect(result.after.original-result.before.original).toBeCloseTo(1);
  expect(result.labels).toContain('SPLAT CHARGER');expect(result.labels).not.toMatch(/minigun|rocket launcher/i);
  expect(result.boundary.end).toBeCloseTo(result.boundary.wall);
});

test('native co-op disables Tactical Roll in themes and restores it in ordinary rooms',async({context,page})=>{
  test.setTimeout(60_000);await mockSignaling(context);
  const guest=await context.newPage(),errors=[];
  for(const tab of [page,guest]){
    tab.on('pageerror',e=>errors.push(e.message));await loadGame(tab);
    await localLobby(tab);
  }
  await run(page,()=>coopStartConnection('host'));
  await page.locator('#coopPerk').selectOption('H');
  await guest.locator('#coopCode').fill(await run(page,()=>coop.code));await run(guest,()=>coopStartConnection('client'));
  await expect.poll(()=>run(guest,()=>coop.myId)).toBe(1);await guest.locator('#coopPerk').selectOption('H');await guest.locator('#coopReady').click();await page.locator('#coopStart').click();
  await expect.poll(()=>run(guest,()=>state.entrance?.active)).toBe(true);
  await run(page,()=>update(.5));await expect.poll(()=>run(guest,()=>state.entrance.t)).toBe(.5);
  const seats=await run(guest,()=>coop.players.map(q=>({x:q.x,y:q.y,perk:q.perk})));expect(seats).toEqual([{x:156,y:256,perk:'H'},{x:372,y:256,perk:'H'}]);
  await run(page,()=>{update(CONTESTANT_STAGE.duration);enterCircuitRoom('paint');});
  await expect.poll(()=>run(guest,()=>state.roomBriefing?.id)).toBe('paint');await run(guest,()=>render());
  const stopped=await run(page,()=>{const t=state.t;update(1);return state.t===t;});expect(stopped).toBe(true);
  await guest.locator('#arcadeRuleGo').click();await expect.poll(()=>run(page,()=>state.roomBriefing)).toBeNull();
  await run(page,()=>{state.arcadeInputLock=0;enemies=[];for(const q of coop.players){q.invuln=q.invulnerabilityT=q.shield=0;}});
  await expect.poll(()=>run(guest,()=>arcadeInputBlocked())).toBe(false);
  await guest.keyboard.down('d');await run(guest,()=>coopFrame(STEP));
  await expect.poll(()=>run(page,()=>coop.players[1].input?.mx)).toBe(1);
  await guest.keyboard.press('Space');
  expect(await run(guest,()=>({allowed:canUsePerkAction(),roll:p.rollT}))).toEqual({allowed:false,roll:0});
  await run(guest,()=>coopAction('perk'));
  await run(page,()=>{update(STEP);coopBroadcast(coopSnapshot());});
  await expect.poll(()=>run(guest,()=>p.rollCD)).toBe(0);
  expect(await run(page,()=>coop.players.map(q=>q.rollT))).toEqual([0,0]);
  await run(page,()=>{enterCircuitRoom('last');arcadeDismissRules();state.arcadeInputLock=0;for(const q of coop.players)q.invuln=q.invulnerabilityT=q.shield=0;});
  await expect.poll(()=>run(guest,()=>circuit.current)).toBe('last');
  await run(guest,()=>coopFrame(STEP));
  await guest.keyboard.press('Space');
  await expect.poll(()=>run(page,()=>coop.players[1].rollCD)).toBe(3);
  const protectedState=await run(page,()=>{
    const q=coop.players[1],before={life:q.lives,hits:roomRecord().damageHits};coopWith(q,()=>hitPlayer(999));
    return{before,after:{life:q.lives,hits:roomRecord().damageHits},hostCD:coop.players[0].rollCD,aim:q.rollAim,authoritativeRoll:q.rollT};
  });
  expect(protectedState.after).toEqual(protectedState.before);expect(protectedState).toMatchObject({hostCD:0,aim:0,authoritativeRoll:.38});
  // The guest has one unacknowledged movement step after the authoritative pose.
  // Reconciliation advances its displayed roll timer by that step exactly once.
  await expect.poll(()=>run(guest,()=>({roll:p.rollT,pending:coop.prediction.pending.length}))).toEqual({roll:.38-1/60,pending:1});
  const rollSnapshot=await run(guest,()=>coop.lastSnapshot);await expect.poll(()=>run(guest,()=>coop.lastSnapshot)).toBeGreaterThan(rollSnapshot);
  expect(await run(guest,()=>p.rollT)).toBeCloseTo(.38-1/60,9);
  await guest.keyboard.up('d');await run(page,()=>{for(const q of coop.players)coopWith(q,()=>updatePerkTimers(3));});
  await expect.poll(()=>run(guest,()=>canUsePerkAction())).toBe(true);
  expect(errors).toEqual([]);
});
