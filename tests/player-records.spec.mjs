import { test, expect, run, combat } from './helpers/game.mjs';

test('all merchandise has the same footprint, real rewards, and the car is rare',async({game})=>{
  await combat(game);
  const result=await run(game,()=>{
    const sizes=Object.fromEntries(Object.keys(PRIZES).map(k=>[k,[ICONS[k].width,ICONS[k].height]]));
    const counts={};for(let i=0;i<10000;i++){const type=pickPrize(()=>i/10000);counts[type]=(counts[type]||0)+1;}
    const items=Object.keys(PRIZES).map(type=>spawnPickup(type,p.x,p.y));
    for(const item of items){collect(item);collect(item);}
    recordCheckpoint();recordCheckpoint();
    return{sizes,counts,totals:recordTotals(),score:state.score,expected:Object.values(PRIZES).reduce((s,q)=>s+q.value,0)};
  });
  expect(Object.keys(result.sizes)).toHaveLength(12);
  for(const size of Object.values(result.sizes))expect(size).toEqual([16,16]);
  expect(result.counts.car).toBe(100);
  for(const [key,count]of Object.entries(result.counts))if(key!=='car')expect(count).toBeGreaterThan(result.counts.car);
  expect(result.score).toBe(result.expected);
  expect(result.totals.stats).toMatchObject({pickups:12,prizeValue:result.expected,runs:1});
  expect(result.totals.prizes).toMatchObject({toaster:1,car:1,dvd:1,knives:1});
  expect(result.totals.achievements).toMatchObject({car:1,collector:1,home:1});
});

test('vault keeps 230 reachable prizes and offers the expanded merchandise pool',async({game})=>{
  const result=await run(game,()=>{
    resetRun(false);startVault();
    return{count:pickups.length,positions:new Set(pickups.map(q=>q.x+','+q.y)).size,types:[...new Set(pickups.map(q=>q.type))],gifts:pickups.filter(q=>q.type==='gift').length};
  });
  expect(result.count).toBe(230);expect(result.positions).toBe(230);expect(result.gifts).toBe(5);
  expect(result.types.filter(t=>!['cash','gold','gift','tv','toaster'].includes(t)).length).toBeGreaterThan(5);
});

test('alive time ignores demo, pauses, respawns and repeated saves; continues keep one run',async({game})=>{
  const demo=await run(game,()=>{for(let i=0;i<100;i++)update(STEP);recordCheckpoint();return recordTotals().stats.runs;});
  expect(demo).toBe(0);
  await combat(game);
  const result=await run(game,()=>{
    updatePlayer(2);recordCheckpoint();pauseGame();for(let i=0;i<120;i++)update(STEP);recordCheckpoint();
    const paused=recordTotals().stats.aliveMs;resumeGame();state.lives=1;p.invuln=0;hitPlayer();
    updatePlayer(.25);endRun(false);recordCheckpoint();continueGame();p.deadT=0;updatePlayer(1);recordCheckpoint();recordCheckpoint();
    return{paused,total:recordTotals().stats};
  });
  expect(result.paused).toBe(2000);
  expect(result.total).toMatchObject({runs:1,aliveMs:3000,longestLifeMs:2000,deaths:1,continues:1,wins:0});
});

test('new runs and reloads retain stats and achievements without replaying the previous run',async({game})=>{
  await combat(game);
  await run(game,()=>{collect(spawnPickup('car',p.x,p.y));endRun(true);recordCheckpoint();endRun(true);resetRun(false);recordCheckpoint();});
  await game.reload();
  const result=await run(game,()=>recordTotals());
  expect(result.stats).toMatchObject({runs:2,wins:1,pickups:1,bestSolo:20000});
  expect(result.prizes.car).toBe(1);expect(result.achievements).toMatchObject({winner:1,car:1});
  await game.locator('#showEnter').click();await game.locator('#titleRecords').click();await game.getByRole('button',{name:'PRIZE SHELF',exact:true}).click();
  await expect(game.locator('#recordPrizes')).toContainText('1 COLLECTED');
  await game.keyboard.press('Escape');await expect(game.locator('#titleOverlay')).toBeVisible();
});

test('co-op bullets, delayed fire kills, pickups and deaths credit their actual player',async({game})=>{
  await combat(game,2);
  const result=await run(game,()=>{
    const host=coop.players[0],guest=coop.players[1];
    enemies=[];pickups=[];
    coopWith(guest,()=>{collect(spawnPickup('toaster',p.x,p.y));p.weapon='blaster';p.fireT=0;firePlayer(0);p.invuln=0;hitPlayer();});
    const target=Object.assign(spawnEnemy('grunt'),{x:700,y:350,hp:1,spawn:0,speed:0});
    bullets=[{owner:1,x:689,y:350,px:689,py:350,vx:680,vy:0,t:1.7,r:3,type:'blaster',damage:1,dead:false,hitIds:new Set()}];
    buildGrid();updateBullets(STEP);
    const burning=Object.assign(spawnEnemy('grunt'),{x:150,y:130,hp:.1,spawn:0,burnT:1,burnTick:0,burnDmg:1,burnOwner:1});
    updateEnemies(STEP);recordCheckpoint();
    return{host:host.record,guest:guest.record,local:recordTotals(),targetDead:target.dead,burningDead:burning.dead};
  });
  expect(result.targetDead).toBe(true);expect(result.burningDead).toBe(true);
  expect(result.guest.stats).toMatchObject({kills:2,shots:1,deaths:1,pickups:1});
  expect(result.guest.prizes.toaster).toBe(1);
  expect(result.host.stats).toMatchObject({kills:0,shots:0,deaths:0,pickups:0});
  expect(result.local.stats.kills).toBe(0);
});

test('cloud counters merge devices and guest adoption cannot leak to another account',async({game})=>{
  await combat(game);
  const result=await run(game,()=>{
    collect(spawnPickup('toaster',p.x,p.y));recordCheckpoint();
    const first='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',second='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
    recordAuth({user:{id:first}});recordCheckpoint();
    const device=records.run.device,same=recordMerge(records.rows[device].progress,records.rows[device].progress);
    const remote=recordEmpty();remote.stats.kills=40;remote.stats.bestSolo=10000;remote.prizes.car=1;
    records.rows['cccccccc-cccc-4ccc-8ccc-cccccccccccc']={owner:first,progress:remote};
    const mine=recordTotals();recordAuth(null);recordAuth({user:{id:second}});
    const theirs=recordTotals();resetRun(false);recordBump('kills',2);recordCheckpoint();
    return{same:same.prizes.toaster,mine:mine.prizes,theirs:theirs.prizes,first:recordTotals(first).stats,second:recordTotals(second).stats};
  });
  expect(result.same).toBe(1);expect(result.mine).toMatchObject({toaster:1,car:1});
  expect(result.theirs.toaster||0).toBe(0);expect(result.first.kills).toBe(40);expect(result.second.kills).toBe(2);
});

test('corrupt record data and blocked storage cannot prevent play',async({game})=>{
  const result=await run(game,()=>{
    localStorage.setItem(RECORD_KEY,'{"version":1,"rows":{"wrong":{"owner":"guest","progress":null}}}');recordRead();
    const original=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw new Error('blocked');};
    try{resetRun(false);collect(spawnPickup('dvd',p.x,p.y));recordCheckpoint();openRecords();return{mode:state.mode,storage:records.storageOK,text:$('recordSync').textContent,dvd:recordTotals().prizes.dvd};}
    finally{Storage.prototype.setItem=original;}
  });
  expect(result).toMatchObject({mode:'records',storage:false,dvd:1});expect(result.text).toContain('open page');
});

test('a finished co-op run stays on the team board after returning to the lobby',async({game})=>{
  await combat(game,2);
  const result=await run(game,()=>{state.score=30000;endRun(false);coopReturnLobby();recordCheckpoint();return recordTotals().stats;});
  expect(result.bestCoop).toBe(30000);expect(result.bestSolo).toBe(0);expect(result.runs).toBe(1);
});

test('gamepad back closes a player record without resuming through the pause menu',async({game})=>{
  await combat(game);
  const result=await run(game,()=>{
    pauseGame();openRecords();
    const original=navigator.getGamepads;Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[{connected:true,buttons:Array.from({length:10},(_,i)=>({pressed:i===1}))}]});
    try{pollPadMenu();return{mode:state.mode,paused:!$('pauseOverlay').classList.contains('hidden')};}
    finally{Object.defineProperty(navigator,'getGamepads',{configurable:true,value:original});}
  });
  expect(result).toEqual({mode:'pause',paused:true});
});
