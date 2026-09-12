import { test, expect, run, combat } from './helpers/game.mjs';

test('perk selection freezes play, accepts a choice, and defaults to Wipe Pocket after ten seconds',async({game})=>{
  await game.locator('#startBtn').click();
  await expect(game.locator('#perkOverlay')).toBeVisible();
  const paused=await run(game,()=>{const t=state.t;for(let i=0;i<120;i++)update(STEP);return {elapsed:state.t-t,alive:recordTotals().stats.aliveMs};});
  expect(paused).toEqual({elapsed:0,alive:0});
  await game.locator('#perkB').click();
  expect(await run(game,()=>({mode:state.mode,perk:state.perk,nukes:state.nukes}))).toEqual({mode:'play',perk:'B',nukes:0});
  const fallback=await run(game,()=>{startGame();perkDeadline=performance.now()-1;updatePerkCountdown();return{mode:state.mode,perk:state.perk,nukes:state.nukes,timer:perkTimer};});
  expect(fallback).toEqual({mode:'play',perk:'A',nukes:1,timer:0});
});

test('Two-Gun Act keeps a reserve, throws toward the aim, and equips an unexpired reserve automatically',async({game})=>{
  await combat(game);
  const result=await run(game,()=>{
    state.perk='B';collect(spawnPickup('spread',p.x,p.y));collect(spawnPickup('laser',p.x,p.y));
    const first=[p.weapon,p.storedWeapon];collect(spawnPickup('rocket',p.x,p.y));
    const replaced=[p.weapon,p.storedWeapon];p.aim=0;const used=usePerkAction(),shot=bullets.at(-1);
    const thrown={used,weapon:p.weapon,stored:p.storedWeapon,kind:shot.weaponKind,vx:shot.vx,vy:shot.vy};
    collect(spawnPickup('rapid',p.x,p.y));const reserveTime=p.storedWeaponT;p.weaponT=.01;
    updatePlayer(.02);return{first,replaced,thrown,auto:{weapon:p.weapon,stored:p.storedWeapon,time:p.weaponT},reserveTime};
  });
  expect(result.first).toEqual(['spread','laser']);expect(result.replaced).toEqual(['rocket','laser']);
  expect(result.thrown).toMatchObject({used:true,weapon:'laser',stored:null,kind:'rocket',vy:0});
  expect(result.thrown.vx).toBeGreaterThan(0);
  expect(result.auto).toMatchObject({weapon:'rapid',stored:null});expect(result.auto.time).toBeCloseTo(result.reserveTime);
});

test('Pull is immediate, respects its radius, and its cooldown stops while paused',async({game})=>{
  await combat(game);
  const result=await run(game,()=>{
    state.perk='C';pickups=[];p.x=480;p.y=300;
    const near=spawnPickup('cash',p.x+50,p.y),far=spawnPickup('cash',p.x+100,p.y);
    const used=usePerkAction(),again=usePerkAction();
    const later=spawnPickup('gold',p.x+65,p.y);update(.2);
    const cooldown=state.pullCD;pauseGame();for(let i=0;i<120;i++)update(STEP);
    const paused=state.pullCD;resumeGame();for(let i=0;i<601;i++)update(STEP);
    return{used,again,near:near.collected,far:far.collected,later:later.collected,flash:state.pullT,cooldown,paused,ready:state.pullCD};
  });
  expect(result).toMatchObject({used:true,again:false,near:true,far:false,later:false,flash:0,ready:0});
  expect(result.paused).toBe(result.cooldown);
});

test('gold-star protection resets to six seconds, blocks damage, and expires only during play',async({game})=>{
  await combat(game);
  const result=await run(game,()=>{
    p.invuln=0;collect(spawnPickup('invulnerability',p.x,p.y));updatePlayer(2);
    collect(spawnPickup('invulnerability',p.x,p.y));const refreshed=p.invulnerabilityT;hitPlayer();
    pauseGame();for(let i=0;i<360;i++)update(STEP);const paused=p.invulnerabilityT,lives=state.lives;
    resumeGame();updatePlayer(6);hitPlayer();return{refreshed,paused,lives,expired:p.invulnerabilityT,after:state.lives};
  });
  expect(result).toEqual({refreshed:6,paused:6,lives:3,expired:0,after:2});
});

test('sponsor gifts choose one team default after ten seconds and pause stops the countdown',async({game})=>{
  await combat(game,2);
  const result=await run(game,()=>{
    enemies=[];clearWave();update(4);const left=state.giftChoiceLeft;
    pauseGame();update(20);const paused=state.giftChoiceLeft;resumeGame();update(6.1);
    const chosen=state.giftChosen;update(20);
    return{left,paused,chosen,gifts:coop.players.map(q=>q.record.stats.gifts),boosts:Object.values(state.boosts).reduce((a,b)=>a+b,0),ports:portalList().length};
  });
  expect(result.left).toBeCloseTo(6);expect(result.paused).toBe(result.left);expect(result.chosen).toBe(true);
  expect(result.gifts.reduce((a,b)=>a+b,0)).toBe(1);expect(result.boosts).toBe(1);expect(result.ports).toBeGreaterThan(0);
});

test('all 27 linear rooms include secrets and lead to cash out through actual door transitions',async({game})=>{
  const result=await run(game,()=>{
    startRoute('linear');finishPerkSelection('A');const visited=[];
    for(const id of LINEAR_ROUTE){
      if(circuit.current!==id)throw new Error('Wrong room: '+circuit.current+' instead of '+id);
      if(state.gClassChoice?.active)gChoiceSelect('warrior');
      if(state.phase==='intro')state.phase='combat';
      // Set up a cleared room; exercise the real portal and transition code.
      finishRoom();state.phase=SECRETS[id]?'secretExit':'exit';state.giftChosen=true;sponsorGifts=[];enemies=[];
      circuit.doorLock=0;p.deadT=0;state.lives=3;coopSave();p.x=doors[0].x;p.y=BOUNDS.t;
      const port=portalList();visited.push({id,count:port.length,next:port[0]?.to});
      checkDoors(STEP);if(state.mode==='end')break;
      for(let i=0;i<100&&state.phase==='transition';i++)update(STEP);
    }
    return{visited,unique:new Set(visited.map(q=>q.id)).size,win:state.win,mode:state.mode,secrets:Object.values(p.record.secrets).filter(Boolean).length};
  });
  expect(result.visited).toHaveLength(27);expect(result.unique).toBe(27);expect(result.visited.every(q=>q.count===1)).toBe(true);
  expect(result.visited.at(-1).next).toBe('finish');expect(result).toMatchObject({win:true,mode:'end',secrets:13});
});

test('Gauntlet class selection waits for the team, rejects stale choices, and freezes combat timers',async({game})=>{
  await combat(game,2);
  const result=await run(game,()=>{
    enterCircuitRoom('gauntlet');const token=state.gClassChoice.token,time=state.gauntlet.time,protection=p.invuln;
    const stale=gChoiceAccept(coop.players[1],'elf','old-token');
    gChoiceAccept(coop.players[0],'wizard',token);const waiting=state.mode;
    update(2);const frozen={world:state.gauntlet.time-time,protection:p.invuln-protection,left:state.gClassChoice.left};
    gChoiceAccept(coop.players[1],'elf',token);
    return{stale,waiting,frozen,mode:state.mode,heroes:coop.players.map(q=>q.gHero),active:state.gClassChoice.active};
  });
  expect(result).toEqual({stale:false,waiting:'classChoice',frozen:{world:0,protection:0,left:8},mode:'play',heroes:['wizard','elf'],active:false});
});

test('Gauntlet generators unlock the gate and the King keeps all three phases before awarding one gift',async({game})=>{
  await combat(game);
  const result=await run(game,()=>{
    enterCircuitRoom('gauntlet');gChoiceSelect('warrior');
    for(const e of [...enemies])if(e.type==='gGenerator'){e.spawn=0;damageEnemy(e,100000,true);}
    for(const item of pickups.filter(q=>q.type==='gKey'))collect(item);
    p.x=480;p.y=323;gStep(STEP);const king=enemies.find(e=>e.type==='gWarden'),phases=[];
    for(let i=0;i<3;i++){king.spawn=0;king.gPause=0;damageEnemy(king,100000,true);if(!king.dead)gKing(king,STEP);phases.push(king.gPhase);}
    sponsorGifts.forEach(g=>g.lock=0);const chosen=chooseSponsorGift(sponsorGifts[0]);
    return{destroyed:state.gauntlet.destroyed,gate:state.gauntlet.gate,phases,dead:king.dead,chosen,gifts:p.record.stats.gifts,ports:portalList().map(q=>q.to)};
  });
  expect(result).toMatchObject({destroyed:4,gate:true,phases:[2,3,3],dead:true,chosen:true,gifts:1});expect(result.ports).toContain('last');
});

test('TILT requires three full assaults and the target banks before its three-phase steel-ball boss',async({game})=>{
  await combat(game);
  const result=await run(game,()=>{
    enterCircuitRoom('tilt');const t=tState();t.targets.fill(true);t.banks.fill(true);tMultiball();const before=t.stage;
    for(let i=0;i<200&&!t.assault.done;i++){enemies=[];tAssaultStep(4);}
    const total=t.assault.totalSpawned,stage=t.stage;t.multiT=0;tStep(STEP);
    const engine=enemies.find(e=>e.type==='tEngine');engine.spawn=0;engine.tPause=0;engine.tOpen=true;
    const hp=engine.hp;damageEnemy(engine,100000,true,'normal');const protectedHP=engine.hp;
    const phases=[];for(let i=0;i<3;i++){engine.tPause=0;engine.tOpen=true;damageEnemy(engine,100000,true,'pinball');phases.push(engine.tPhase);}
    sponsorGifts.forEach(g=>g.lock=0);chooseSponsorGift(sponsorGifts[0]);
    return{before,total,stage,hp,protectedHP,phases,dead:engine.dead,ports:portalList().map(q=>q.to)};
  });
  expect(result).toMatchObject({before:'banks',total:576,stage:'multiball',phases:[2,3,3],dead:true});
  expect(result.protectedHP).toBe(result.hp);expect(result.ports).toContain('last');
});

test('Robotron rescues count once, Hulks survive shots, and five rescue windows finish the room',async({game})=>{
  await combat(game);
  const result=await run(game,()=>{
    enterCircuitRoom('robotron');const r=rState();r.ready=0;
    const human=r.humans[0];rRescue(human,p);rRescue(human,p);const once=r.rescued;
    const hulk=spawnEnemy('rHulk');hulk.spawn=0;damageEnemy(hulk,100000);const immortal=!hulk.dead;
    for(let wave=1;wave<=5;wave++){
      for(const h of r.humans)if(h.status==='alive')rRescue(h,p);
      enemies=[];r.ready=0;rStep(STEP);if(r.stage!=='rescue')throw new Error('Missing rescue window');
      rStep(6.1);
    }
    sponsorGifts.forEach(g=>g.lock=0);chooseSponsorGift(sponsorGifts[0]);
    return{once,immortal,stage:r.stage,waves:r.history.length,rescued:r.rescued,ports:portalList().map(q=>q.to)};
  });
  expect(result).toMatchObject({once:1,immortal:true,stage:'clear',waves:5});expect(result.rescued).toBeGreaterThanOrEqual(18);expect(result.ports).toContain('sanctuary');
});

test('Ringfall captures relays, preserves Zealot phases, extracts, and restores the normal loadout on exit',async({game})=>{
  await combat(game);
  const result=await run(game,()=>{
    p.weapon='laser';p.weaponT=5;enterCircuitRoom('halo');const h=hState();h.ready=0;
    for(const relay of h.relays){enemies=[];h.drops=[];p.x=relay.x;p.y=relay.y;hStep(4.1);}
    enemies=[];h.drops=[];hStep(STEP);const hunters=enemies.filter(e=>e.type==='hHunter').length;
    h.ready=0;for(const e of [...enemies]){e.spawn=0;hDamage(e,100000,'wipe');}hStep(STEP);
    h.ready=0;const zealot=enemies.find(e=>e.type==='hZealot'),phases=[];
    for(let i=0;i<3;i++){zealot.spawn=0;zealot.hPhaseT=0;hDamage(zealot,100000,'wipe');phases.push(zealot.hPhase);}
    enemies=[];h.drops=[];hStep(STEP);h.ready=0;p.x=480;p.y=300;hStep(12.1);
    const stage=h.stage;enterCircuitRoom('last');
    return{captured:h.relays.filter(r=>r.captured).length,hunters,phases,stage,weapon:p.weapon,haloGuns:p.hGuns};
  });
  expect(result).toEqual({captured:3,hunters:2,phases:[2,3,3],stage:'clear',weapon:'laser',haloGuns:null});
});

test('practice and developer tests never save scores or career records and settings cannot enable tests on reload',async({game})=>{
  await combat(game);
  const result=await run(game,()=>{
    collect(spawnPickup('toaster',p.x,p.y));recordCheckpoint();const before=recordTotals(),oldBest=best;
    devStart('money');collect(spawnPickup('car',p.x,p.y));addScore(999999);endRun(true);recordCheckpoint();
    const after=recordTotals();devExit();
    routeChoice.mode='linear';beginGeometryPractice();finishPerkSelection('A');state.phase='exit';
    const ports=portalList().map(q=>q.to);addScore(999999);endRun(true);recordCheckpoint();
    const practice=recordTotals();leaveGeometryPractice();
    return{before,after,practice,ports,bestUnchanged:best===oldBest};
  });
  expect(result.after).toEqual(result.before);expect(result.practice).toEqual(result.before);expect(result.ports).toEqual(['finish']);expect(result.bestUnchanged).toBe(true);
  await game.reload();expect(await run(game,()=>({active:dev.active,mode:state.mode}))).toEqual({active:false,mode:'title'});
});

test('camera switches and viewport changes preserve world state and project controls through the visible camera',async({game})=>{
  await combat(game,2);
  const before=await run(game,()=>{
    enterCircuitRoom('tilt');state.arenaSize={kind:'shared',w:960,h:560};
    return JSON.stringify({players:coop.players.map(q=>[q.x,q.y]),balls:state.tilt.balls,doors:doors.map(q=>[q.x,q.y]),bounds:BOUNDS});
  });
  await game.setViewportSize({width:390,height:844});
  const result=await run(game,()=>{
    syncViewport();cameraChoices.portrait='all';adaptiveLayout();cameraLayout(performance.now()+1500);
    const pos=worldToScreen(p.x,p.y),roundTrip=screenToWorld(pos.x,pos.y);
    const up=worldVector(0,-1),screenUp=screenVector(up.x,up.y);
    return{world:JSON.stringify({players:coop.players.map(q=>[q.x,q.y]),balls:state.tilt.balls,doors:doors.map(q=>[q.x,q.y]),bounds:BOUNDS}),pos,roundTrip,player:{x:p.x,y:p.y},screenUp,rotation:view.rotation,width:view.w,height:view.h};
  });
  expect(result.world).toBe(before);expect(result.roundTrip.x).toBeCloseTo(result.player.x);expect(result.roundTrip.y).toBeCloseTo(result.player.y);
  expect(result.screenUp.x).toBeCloseTo(0);expect(result.screenUp.y).toBeCloseTo(-1);expect(result.rotation).toBeCloseTo(Math.PI/2);
  expect(result.pos.x).toBeGreaterThan(0);expect(result.pos.x).toBeLessThan(result.width);expect(result.pos.y).toBeGreaterThan(0);expect(result.pos.y).toBeLessThan(result.height);
});
