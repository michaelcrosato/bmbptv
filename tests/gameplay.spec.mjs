import { test, expect, run, combat } from './helpers/game.mjs';

test('an in-flight kill can save the last life before game over', async ({ game }) => {
  await combat(game);
  const result = await run(game, () => {
    state.score=249900;state.lives=1;p.invuln=0;
    Object.assign(spawnEnemy('grunt'),{x:700,y:350,hp:1,spawn:0,speed:0});
    bullets=[{x:689,y:350,px:689,py:350,vx:680,vy:0,t:1.7,r:3,type:'blaster',damage:1,dead:false,hitIds:new Set()}];
    hitPlayer();
    for(let i=0;i<120;i++)update(STEP);
    return {mode:state.mode,lives:state.lives,score:state.score,deathWait:state.deathWait};
  });
  expect(result).toMatchObject({ mode: 'play', lives: 1, score: 250000, deathWait: 0 });
});

test('losing the last life still ends the run and continue restores play', async ({ game }) => {
  await combat(game);
  const result = await run(game, () => {
    state.lives=1;p.invuln=0;hitPlayer();
    for(let i=0;i<120;i++)update(STEP);
    const ended=state.mode,continues=state.continues;
    continueGame();
    return {ended,mode:state.mode,lives:state.lives,spent:continues-state.continues};
  });
  expect(result).toEqual({ ended: 'end', mode: 'play', lives: 3, spent: 1 });
});

test('movement is normalized and pause freezes simulation', async ({ game }) => {
  await combat(game);
  const result = await run(game, () => {
    p.y=250;keys.add('KeyD');keys.add('KeyS');const x=p.x,y=p.y;
    updatePlayer(1);clearInputs();const distance=Math.hypot(p.x-x,p.y-y);
    pauseGame();const t=state.t;for(let i=0;i<120;i++)update(STEP);
    return {distance,elapsed:state.t-t};
  });
  expect(result.distance).toBeCloseTo(205);
  expect(result.elapsed).toBe(0);
});

test('Wipe Pocket stores a pickup in an empty slot and detonates the next pickup', async ({ game }) => {
  await combat(game);
  const result = await run(game, () => {
    const first=useNuke(),second=useNuke();
    const contact=spawnPickup('nuke',p.x,p.y);collect(contact);
    const stored=state.nukes,wipes=p.record.stats.wipes;
    collect(spawnPickup('nuke',p.x,p.y));
    return {first,second,collected:contact.collected,stored,nukes:state.nukes,wipes:p.record.stats.wipes-wipes};
  });
  expect(result).toEqual({ first: true, second: false, collected: true, stored: 1, nukes: 1, wipes: 1 });
});

test('every timed combat room gives exactly one gift and exposes its exits', async ({ game }) => {
  const rooms = await run(game, () => Object.keys(ENCOUNTERS));
  expect(rooms).toHaveLength(15);
  for (const id of rooms) {
    await combat(game);
    const result = await game.evaluate(id => window.__gameTest(`(() => {
      enterCircuitRoom(${JSON.stringify(id)});arcadeDismissRules();state.arcadeInputLock=0;state.encounter.closed=true;enemies=[];update(STEP);
      const phase=state.phase;sponsorGifts.forEach(g=>g.lock=0);const gift=sponsorGifts[0];
      return {phase,chosen:chooseSponsorGift(gift),duplicate:chooseSponsorGift(gift),ports:portalList().length};
    })()`), id);
    expect(result, id).toMatchObject({ phase: 'intermission', chosen: true, duplicate: false });
    expect(result.ports, id).toBeGreaterThan(0);
  }
});

test('door transitions get a fresh timer and complete at the destination', async ({ game }) => {
  await combat(game);
  const result = await run(game, () => {
    state.phase='exit';state.phaseT=10;circuit.doorLock=0;p.x=doors[0].x;p.y=BOUNDS.t;
    transition('motor',0);update(STEP);const first=circuit.current;
    for(let i=0;i<90;i++)update(STEP);
    return {first,last:circuit.current};
  });
  expect(result).toEqual({ first: 'money', last: 'motor' });
});

test('large hits cannot skip House phases and victory opens cash out', async ({ game }) => {
  await combat(game);
  const result = await run(game, () => {
    enterCircuitRoom('house');arcadeDismissRules();state.arcadeInputLock=0;state.phase='boss';const phases=[];
    for(let i=0;i<3;i++){damageBoss(1e6);phases.push(boss.phase);boss.transitionT=0;}
    p.invuln=999;for(let i=0;i<420;i++)update(STEP);
    sponsorGifts.forEach(g=>g.lock=0);chooseSponsorGift(sponsorGifts[0]);
    return {phases,ports:portalList().map(q=>q.to)};
  });
  expect(result.phases).toEqual([2,3,3]);
  expect(result.ports).toContain('finish');
});

for (const lives of [2, 3]) {
  test(`House secret uses the ${lives} lives remaining at defeat, before the jackpot`, async ({ game }) => {
    await combat(game);
    const result = await game.evaluate(lives => window.__gameTest(`(() => {
      enterCircuitRoom('house');arcadeDismissRules();state.arcadeInputLock=0;state.phase='boss';state.lives=${lives};state.score=200000;state.extraAt=250000;
      boss.phase=3;boss.hp=1;boss.transitionT=0;damageBoss(1);
      p.invuln=999;for(let i=0;i<190;i++)update(STEP);
      return {lives:state.lives,unlocked:roomRecord().secretUnlocked};
    })()`), lives);
    expect(result).toEqual({ lives: lives + 1, unlocked: lives >= 3 });
  });
}

test('co-op damage, bombs and movement are personal; extra lives are shared', async ({ game }) => {
  await combat(game, 2);
  const result = await run(game, () => {
    const guest=coop.players[1],a=p.x,b=guest.x;
    keys.add('KeyD');coopPrepareMotion(guest);
    coopAcceptMotion(guest,{motionEpoch:guest.motionEpoch,commands:Array.from({length:6},(_,i)=>[i+1,-1,0,0,false])});
    for(let i=0;i<6;i++)updatePlayer(STEP);clearInputs();const movement=[p.x-a,guest.x-b];
    coopWith(guest,()=>{useNuke();p.invuln=0;hitPlayer();});
    const personal=[state.lives,state.nukes,guest.lives,guest.nukes];
    addScore(250000);coopSave();
    return {movement,personal,lives:coop.players.map(q=>q.lives)};
  });
  expect(result.movement[0]).toBeCloseTo(20.5);
  expect(result.movement[1]).toBeCloseTo(-20.5);
  expect(result.personal).toEqual([3,1,2,0]);
  expect(result.lives).toEqual([4,3]);
});

test('co-op exits require all surviving players at the same door', async ({ game }) => {
  await combat(game, 2);
  const result = await run(game, () => {
    state.phase='exit';circuit.doorLock=0;Object.assign(p,{x:doors[0].x,y:BOUNDS.t});
    Object.assign(coop.players[1],{x:850,y:280});checkDoors(STEP);const first=state.phase;
    Object.assign(coop.players[1],{x:doors[0].x,y:BOUNDS.t});checkDoors(STEP);
    return {first,second:state.phase};
  });
  expect(result).toEqual({ first: 'exit', second: 'transition' });
});

test('vehicle armor absorbs a hit and expired vehicles eject without costing a life',async({game})=>{
  await combat(game);
  const result=await run(game,()=>{
    const ride=()=>Object.assign(spawnEnemy('tank'),{x:p.x,y:p.y,claimable:true,spawn:0});
    const boarded=boardVehicle(ride());p.invuln=0;hitPlayer();
    const entryProtected=p.vehicle!==null;
    updateTimedProtection(1.5);hitPlayer();
    const afterHit={lives:state.lives,onFoot:p.vehicle===null,radius:p.r};
    boardVehicle(ride());p.vehicle.ttl=.01;updateExpansion(.02);
    return {boarded,entryProtected,afterHit,afterExpiry:{lives:state.lives,onFoot:p.vehicle===null,radius:p.r}};
  });
  expect(result).toEqual({boarded:true,entryProtected:true,afterHit:{lives:3,onFoot:true,radius:10},afterExpiry:{lives:3,onFoot:true,radius:10}});
});

test('host rejects invalid and stale inputs and clamps valid movement',async({game})=>{
  await combat(game,2);
  const result=await run(game,()=>{
    const guest=coop.players[1],link={accepted:true,pid:1,seq:0,action:0};
    coopPrepareMotion(guest);const motionEpoch=guest.motionEpoch;
    coopMessage(link,{t:'input',seq:1,motionEpoch,commands:[[1,NaN,0,0,true]]});const rejected=link.seq===0;
    coopMessage(link,{t:'input',seq:2,motionEpoch,commands:[[1,100,100,100,true]]});const accepted={...guest.input};
    coopMessage(link,{t:'input',seq:1,motionEpoch,commands:[[1,-1,0,0,false]]});
    const staleIgnored=guest.input.mx===accepted.mx;
    coopMessage(link,{t:'damage',amount:999999});
    return {rejected,staleIgnored,length:Math.hypot(accepted.mx,accepted.my),lives:guest.lives};
  });
  expect(result).toMatchObject({rejected:true,staleIgnored:true,lives:3});
  expect(result.length).toBeCloseTo(1);
});
