import { test, expect, run, combat, loadGame } from './helpers/game.mjs';
import { mockSignaling } from './helpers/network.mjs';

for(const viewport of [{width:1280,height:720},{width:390,height:844}])for(const mode of ['all','near']){
  test(`minigun reaches the expanded arena edges in ${viewport.width} ${mode} view`,async({game})=>{
    await combat(game);await game.setViewportSize(viewport);
    const result=await game.evaluate(mode=>window.__gameTest(`(()=>{
      syncViewport();cameraChoices[cameraAxis()]='${mode}';adaptiveLayout();cameraLayout(performance.now()+1500);
      const hits=[];p.weapon='minigun';
      for(const [from,to] of [[[30,50],[930,50]],[[930,520],[30,520]],[[30,520],[30,40]],[[930,40],[930,520]],[[30,40],[930,520]]]){
        enemies=[];Object.assign(p,{x:from[0],y:from[1],fireT:0});
        const target=Object.assign(spawnEnemy('grunt'),{x:to[0],y:to[1],hp:100,maxHp:100,spawn:0});
        const screen=worldToScreen(target.x,target.y),aim=screenToWorld(screen.x,screen.y);
        firePlayer(aimFromPlayer(aim.x,aim.y));hits.push(target.hp<100);
      }
      enemies=[];p.x=480;p.y=280;
      const ends=[];for(const a of [0,Math.PI,-Math.PI/2,Math.PI/2]){p.fireT=0;firePlayer(a);const line=shotLines.at(-1);ends.push([line.ex,line.ey]);}
      return{hits,ends};
    })()`),mode);
    expect(result.hits).toEqual([true,true,true,true,true]);
    for(const [i,point] of [[948,280],[12,280],[480,22],[480,538]].entries()){
      expect(result.ends[i][0]).toBeCloseTo(point[0]);expect(result.ends[i][1]).toBeCloseTo(point[1]);
    }
  });
}

test('minigun follows world size and still stops at dungeon walls or a test range limit',async({game})=>{
  await combat(game);
  const result=await run(game,()=>{
    const bounds={...BOUNDS};let reached;
    try{
      BOUNDS.r=1948;enemies=[];Object.assign(p,{x:30,y:50,weapon:'minigun',fireT:0});
      const target=Object.assign(spawnEnemy('grunt'),{x:1920,y:50,hp:100,maxHp:100,spawn:0});
      firePlayer(0);reached=target.hp<100;
    }finally{Object.assign(BOUNDS,bounds);}
    enterCircuitRoom('gauntlet');gChoiceSelect('warrior');enemies=[];pickups=[];
    Object.assign(p,{x:200,y:190,weapon:'minigun',fireT:0});
    const target=Object.assign(spawnEnemy('gGrunt'),{x:400,y:190,hp:100,maxHp:100,spawn:0});
    firePlayer(0);const wall=shotLines.at(-1).ex;
    dev.active=true;dev.values['weapon.minigun.range']=50;p.fireT=0;firePlayer(0);const limited=shotLines.at(-1).ex;dev.active=false;
    return{reached,wall,limited,behindWall:target.hp};
  });
  expect(result).toEqual({reached:true,wall:288,limited:250,behindWall:100});
});

test('Tilt boss reinforcements are reduced to 29 in each phase',async({game})=>{
  await combat(game);
  const counts=await run(game,()=>{
    enterCircuitRoom('tilt');tSkipBoss();const engine=enemies.find(e=>e.type==='tEngine'),counts=[];
    engine.spawn=0;engine.tPause=0;
    for(const phase of [1,2,3]){
      engine.tPhase=phase;let count=0;
      for(let i=0;i<20;i++){enemies=[engine];tAssaultStep(5);count+=enemies.length-1;}
      counts.push(count);
    }
    return counts;
  });
  expect(counts).toEqual([29,29,29]);
});

test('boss hints follow actual damage windows and stay visible on a phone',async({game},testInfo)=>{
  await combat(game);await game.setViewportSize({width:390,height:844});
  const result=await run(game,()=>{
    syncViewport();enterCircuitRoom('tilt');tSkipBoss();state.banner=null;
    const engine=enemies.find(e=>e.type==='tEngine');engine.spawn=0;engine.tPause=0;engine.tOpen=false;
    const hp=engine.hp;damageEnemy(engine,12,false,'pinball');updateHUD();const closed={hint:$('bossHint').textContent,hp:engine.hp};
    engine.tOpen=true;damageEnemy(engine,12,false,'normal');const bulletsBlocked=engine.hp===hp;
    damageEnemy(engine,12,false,'pinball');grantInvulnerability();updateHUD();render();
    return{hp,closed,bulletsBlocked,open:{hint:$('bossHint').textContent,hp:engine.hp}};
  });
  expect(result.closed.hp).toBe(result.hp);expect(result.closed.hint).toMatch(/CATCH A BALL.*WAIT/);
  expect(result.bulletsBlocked).toBe(true);expect(result.open.hp).toBeLessThan(result.hp);
  await expect(game.locator('#bossHint')).toHaveText('CORE OPEN / LAUNCH A STEEL BALL');
  const bounds=await game.locator('#bossHint').boundingBox();
  expect(bounds.x).toBeGreaterThanOrEqual(0);expect(bounds.x+bounds.width).toBeLessThanOrEqual(390);
  expect(bounds.y).toBeGreaterThan(110);expect(bounds.height).toBeLessThan(50);
  await game.screenshot({path:testInfo.outputPath('tilt-boss-hint.png')});
  await run(game,()=>pauseGame());await expect(game.locator('#bossHint')).toBeHidden();
  const other=await run(game,()=>{
    resumeGame();enterCircuitRoom('gauntlet');gChoiceSelect('warrior');gSkipToBoss();
    const king=enemies.find(e=>e.type==='gWarden');king.spawn=0;king.gPause=0;updateHUD();const kingHint=$('bossHint').textContent;
    king.gPause=1;updateHUD();const kingWait=$('bossHint').textContent;
    enterCircuitRoom('halo');hBoss();hState().ready=0;const zealot=enemies.find(e=>e.type==='hZealot');zealot.spawn=0;zealot.hPhaseT=0;
    updateHUD();const shield=$('bossHint').textContent;zealot.hShield=0;updateHUD();const unshielded=$('bossHint').textContent;
    enterCircuitRoom('house');state.phase='boss';boss.transitionT=0;updateHUD();const house=$('bossHint').textContent;
    boss.transitionT=1;updateHUD();const houseWait=$('bossHint').textContent;
    enterCircuitRoom('money');updateHUD();return{kingHint,kingWait,shield,unshielded,house,houseWait,hidden:$('bossHint').hidden};
  });
  expect(other).toMatchObject({kingHint:'SHOOT THE KING / DODGE THE SPELLS',kingWait:'PHASE CHANGE / WAIT TO ATTACK',shield:'BREAK THE SHIELD WITH PLASMA',unshielded:'SHIELD DOWN / FIRE NOW',house:'SHOOT THE HOUSE / KEEP MOVING',houseWait:'PHASE CHANGE / WAIT TO ATTACK',hidden:true});
});

for(const room of ['money','geometry','gauntlet','tilt','robotron','halo']){
  test(`${room} respawn grants a full gold star after the death animation`,async({game})=>{
    await combat(game);
    const result=await game.evaluate(room=>window.__gameTest(`(()=>{
      enterCircuitRoom('${room}');if(state.gClassChoice?.active)gChoiceSelect('warrior');
      state.phase='combat';state.freeze=0;enemies=[];enemyBullets=[];pickups=[];
      p.invuln=0;p.shield=0;p.invulnerabilityT=0;if(isGauntlet())p.gHP=1;if(isHalo()){hState().ready=0;p.hShield=0;p.hHP=1;}
      const pickupsBefore=p.record.stats.pickups;hitPlayer(1000);const died=state.lives;
      updatePlayer(.4);const during=p.invulnerabilityT;updatePlayer(.5);const spawned=p.invulnerabilityT;
      p.invuln=0;hitPlayer(1000);const protectedLives=state.lives;
      pauseGame();update(3);const paused=p.invulnerabilityT;resumeGame();updatePlayer(6);
      p.invuln=0;p.shield=0;if(isGauntlet())p.gHP=1;if(isHalo()){p.hShield=0;p.hHP=1;}hitPlayer(1000);
      return{died,during,spawned,protectedLives,paused,after:state.lives,pickups:p.record.stats.pickups-pickupsBefore};
    })()`),room);
    expect(result).toEqual({died:2,during:0,spawned:6,protectedLives:2,paused:6,after:1,pickups:0});
  });
}

test('co-op revivals and continues grant protection without changing teammates or perks',async({game})=>{
  await combat(game,3);
  const result=await run(game,()=>{
    enemies=[];pickups=[];const guest=coop.players[1];
    coopWith(guest,()=>{state.perk='C';state.lives=1;p.invuln=0;p.shield=0;hitPlayer();});
    const out=guest.lives;placeAtEntry(0);const revival={lives:guest.lives,star:guest.invulnerabilityT,perk:guest.perk,host:p.invulnerabilityT||0};
    for(const q of coop.players)coopWith(q,()=>{state.lives=0;p.deadT=999;p.invulnerabilityT=0;});
    endRun(false);continueGame();coopSave();
    return{out,revival,continued:coop.players.map(q=>({star:q.invulnerabilityT,lives:q.lives,perk:q.perk}))};
  });
  expect(result.out).toBe(0);expect(result.revival).toEqual({lives:1,star:6,perk:'C',host:0});
  expect(result.continued).toEqual([{star:6,lives:3,perk:'A'},{star:6,lives:3,perk:'C'},{star:6,lives:3,perk:'A'}]);
});

test('three players choose separate lobby perks and use them over native WebRTC',async({context,page},testInfo)=>{
  // Three page loads, visible lobby actions, combat, and a native reconnect share this budget.
  test.setTimeout(60_000);
  await mockSignaling(context);const gunner=await context.newPage(),puller=await context.newPage(),tabs=[page,gunner,puller],errors=[];
  for(const tab of tabs){tab.on('pageerror',e=>errors.push(e.message));await loadGame(tab);await run(tab,()=>{const read=coopReadOptions;coopReadOptions=()=>({...read(),iceServers:[]});coopOpen();});}
  await expect(page.locator('#menuCoopHost #coopRouteMode')).toBeVisible();
  await page.locator('#coopRouteMode').selectOption('linear');await page.locator('#coopHost').click();
  await expect(page.locator('#coopRoom')).toBeVisible();const code=await run(page,()=>coop.code);
  await expect(page.locator('#menuCoopRoomSettings #coopRouteMode')).toHaveValue('linear');
  await expect(page.locator('#menuCoopName')).toBeHidden();
  await page.locator('#coopPerk').selectOption('C');await page.locator('#coopPerk').selectOption('A');
  for(const tab of [gunner,puller]){
    await tab.locator('#coopCode').fill(code);await tab.locator('#coopJoin').click();await expect(tab.locator('#coopPerk')).toBeEnabled();
    await expect(tab.locator('#menuCoopRoomSettings #coopRouteMode')).toHaveValue('linear');await expect(tab.locator('#coopRouteMode')).toBeDisabled();
  }
  await gunner.locator('#coopPerk').selectOption('B');await puller.locator('#coopPerk').selectOption('C');
  await expect.poll(()=>run(page,()=>coop.players.map(q=>q.perk))).toEqual(['A','B','C']);
  await gunner.locator('#coopReady').click();await puller.locator('#coopReady').click();await expect(page.locator('#coopStart')).toBeEnabled();
  await page.locator('#coopRouteMode').selectOption('pathing');await expect(page.locator('#coopStart')).toBeDisabled();
  for(const tab of [gunner,puller]){await expect(tab.locator('#coopRouteMode')).toHaveValue('pathing');await tab.locator('#coopReady').click();}
  await expect(page.locator('#coopStart')).toBeEnabled();
  await gunner.locator('#coopPerk').selectOption('A');await expect(page.locator('#coopStart')).toBeDisabled();
  await gunner.locator('#coopPerk').selectOption('B');await gunner.locator('#coopReady').click();await expect(page.locator('#coopStart')).toBeEnabled();
  await puller.setViewportSize({width:390,height:844});await run(puller,()=>syncViewport());await puller.locator('#coopPerk').scrollIntoViewIfNeeded();
  await expect(puller.locator('#coopSeats')).toContainText('Two-Gun Act');
  await puller.screenshot({path:testInfo.outputPath('lobby-perks.png')});
  await page.locator('#coopStart').click();
  for(const [i,tab]of tabs.entries())await expect.poll(()=>run(tab,()=>state.perk)).toBe(['A','B','C'][i]);
  await run(page,()=>{
    state.phase='combat';startEncounter('money');state.supplyT=999;enemies=[];pickups=[];
    coop.players.forEach((q,i)=>{q.x=180+i*280;q.y=300;q.invuln=999;});
    coopWith(coop.players[1],()=>{collect(spawnPickup('spread',p.x,p.y));collect(spawnPickup('laser',p.x,p.y));});
    spawnPickup('gold',coop.players[2].x+50,300);
  });
  await expect.poll(()=>run(gunner,()=>p.storedWeapon)).toBe('laser');
  await gunner.keyboard.press('Space');await puller.keyboard.press('Space');
  await expect.poll(()=>run(page,()=>coop.players[1].weapon)).toBe('laser');
  await expect.poll(()=>run(gunner,()=>bullets.find(b=>b.type==='tossed')?.weaponKind)).toBe('spread');
  await expect.poll(()=>run(page,()=>coop.players[2].pullCD)).toBe(10);
  expect(await run(page,()=>({owner:bullets.find(b=>b.type==='tossed')?.owner,nukes:coop.players.map(q=>q.nukes),pulls:coop.players.map(q=>q.pullCD),prizes:coop.players[2].record.stats.pickups}))).toEqual({owner:1,nukes:[1,0,0],pulls:[0,0,10],prizes:1});
  await page.keyboard.press('Space');expect(await run(page,()=>state.nukes)).toBe(0);
  await run(page,()=>{update(1);pauseGame();update(2);});
  expect(await run(page,()=>coop.players[2].pullCD)).toBeCloseTo(9);await run(page,()=>resumeGame());
  await expect.poll(()=>run(puller,()=>state.pullCD)).toBeCloseTo(9);
  await run(page,()=>{
    coopWith(coop.players[2],()=>{p.invuln=0;p.shield=0;hitPlayer();});
    updatePlayer(.9);coopSave();
  });
  await expect.poll(()=>run(puller,()=>({lives:state.lives,star:p.invulnerabilityT}))).toEqual({lives:2,star:6});
  await run(puller,()=>updateHUD());await expect(puller.locator('#compactProtection')).toContainText('INVULNERABLE');
  await run(page,()=>coopWith(coop.players[2],()=>{p.invuln=0;hitPlayer();}));
  expect(await run(page,()=>coop.players[2].lives)).toBe(2);
  // The host must ignore mid-run loadout changes and unrecognized choices.
  await run(puller,()=>coopSend(coop.hostLink,{t:'perk',perk:'B'}));
  await run(page,()=>coopLinkClose([...coop.links.values()].find(link=>link.pid===2)));
  await run(puller,()=>{if(coop.hostLink)coopLinkClose(coop.hostLink);});
  await expect.poll(()=>run(puller,()=>coop.hostLink?.accepted),{timeout:15000}).toBe(true);
  await expect.poll(()=>run(puller,()=>({perk:state.perk,cooldown:state.pullCD}))).toEqual({perk:'C',cooldown:9});
  await run(page,()=>coopReturnLobby());for(const [i,tab]of tabs.entries())await expect(tab.locator('#coopPerk')).toHaveValue(['A','B','C'][i]);
  await run(puller,()=>coopSend(coop.hostLink,{t:'perk',perk:'invalid'}));
  await puller.locator('#coopReady').click();await expect.poll(()=>run(page,()=>coop.players[2].ready)).toBe(true);
  expect(await run(page,()=>coop.players[2].perk)).toBe('C');expect(errors).toEqual([]);
});
