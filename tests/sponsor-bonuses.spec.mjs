import { test, expect, run, combat } from './helpers/game.mjs';

test('every luck bracket rolls the specified tier odds, including the shared 99 boundary',async({game})=>{
  const results=await run(game,()=>{
    const cases=[
      [0,[65,20,10,4,1]],[1,[55,30,10,4,1]],[10,[55,30,10,4,1]],
      [11,[40,40,15,4,1]],[25,[40,40,15,4,1]],[26,[25,50,20,4,1]],[45,[25,50,20,4,1]],
      [46,[20,45,25,8,2]],[70,[20,45,25,8,2]],[71,[15,40,30,12,3]],[98,[15,40,30,12,3]],
      [99,[5,20,50,20,5]],[100,[5,20,50,20,5]]
    ];
    return cases.map(([luck,expected])=>{
      const counts=[0,0,0,0,0];for(let n=0;n<10000;n++)counts[rollBonusTier(luck,(n+.5)/10000)-1]++;
      const boundaries=[];let total=0;
      for(let i=0;i<4;i++){total+=expected[i];boundaries.push([rollBonusTier(luck,total/100-1e-8),rollBonusTier(luck,total/100+1e-8)]);}
      return{luck,expected,counts,boundaries};
    });
  });
  for(const row of results){
    expect(row.counts,`luck ${row.luck}`).toEqual(row.expected.map(n=>n*100));
    expect(row.boundaries,`luck ${row.luck} boundaries`).toEqual([[1,2],[2,3],[3,4],[4,5]]);
  }
});

test('all eight bonuses grant exact tier values personally and luck caps at 100',async({game})=>{
  await combat(game,2);
  const result=await run(game,()=>{
    const [host,guest]=coop.players;const rows={};
    for(const type of Object.keys(BOOSTS)){
      rows[type]=[];
      for(let tier=1;tier<=5;tier++){
        guest.bonuses={};guest.bonusCount=0;
        const applied=grantGiftStat(type,tier,guest);
        rows[type].push({applied,value:guest.bonuses[type],count:guest.bonusCount});
      }
    }
    guest.bonuses={luck:95};const capped=grantGiftStat('luck',5,guest),again=grantGiftStat('luck',5,guest);
    return{rows,host:host.bonuses,luck:guest.bonuses.luck,capped,again};
  });
  const percentages=[.1,.15,.25,.4,.6];
  const expected={damage:percentages,rate:percentages,ammo:[1,1.5,2.5,4,6],speed:percentages,
    prize:[.2,.3,.5,.8,1.2],specialization:percentages,luck:[5,10,15,25,40],magnet:[.2,.3,.5,.75,1]};
  for(const [type,values]of Object.entries(expected))expect(result.rows[type],type).toEqual(values.map(value=>({applied:value,value,count:1})));
  expect(Object.values(result.host).every(value=>value===0)).toBe(true);
  expect(result).toMatchObject({luck:100,capped:5,again:0});
});

test('four contestants get personal rolls and cannot collect or duplicate another contestant’s choice',async({game})=>{
  await combat(game,4);
  const result=await run(game,()=>{
    coop.players[0].bonuses={luck:100};const random=Math.random;Math.random=()=>.5;
    enemies=[];clearWave();Math.random=random;
    const initial=sponsorGifts.map(g=>({owner:g.owner,tier:g.tier,index:g.index}));
    const hostGift=sponsorGifts.find(g=>g.owner===0),guestGift=sponsorGifts.find(g=>g.owner===1);
    const locked=chooseSponsorGift(hostGift);sponsorGifts.forEach(g=>g.lock=0);
    const foreign=chooseSponsorGift(guestGift),forged=chooseSponsorGift({...hostGift});
    const accepted=chooseSponsorGift(hostGift),duplicate=chooseSponsorGift(hostGift);
    const waiting={phase:state.phase,chosen:state.giftChosen,remaining:sponsorGifts.length,records:coop.players.map(q=>q.record.stats.gifts)};
    const claims=[];for(const q of coop.players.slice(1))coopWith(q,()=>claims.push(chooseSponsorGift(sponsorGifts.find(g=>g.owner===q.pid))));
    return{initial,locked,foreign,forged,accepted,duplicate,waiting,claims,
      final:{phase:state.phase,chosen:state.giftChosen,remaining:sponsorGifts.length,records:coop.players.map(q=>q.record.stats.gifts),counts:coop.players.map(q=>q.bonusCount)}};
  });
  expect(result.initial).toHaveLength(12);
  for(let owner=0;owner<4;owner++)expect(result.initial.filter(g=>g.owner===owner)).toEqual([0,1,2].map(index=>({owner,index,tier:owner===0?3:1})));
  expect(result).toMatchObject({locked:false,foreign:false,forged:false,accepted:true,duplicate:false,claims:[true,true,true],
    waiting:{phase:'intermission',chosen:false,remaining:9,records:[1,0,0,0]},
    final:{phase:'exit',chosen:true,remaining:0,records:[1,1,1,1],counts:[1,1,1,1]}});
});

test('timeout preserves a prior selection and grants disconnected and out-of-lives contestants their own default',async({game})=>{
  await combat(game,4);
  const result=await run(game,()=>{
    enemies=[];clearWave();const first=sponsorGifts.find(g=>g.owner===0);Object.assign(first,{type:'ammo',tier:5,lock:0});chooseSponsorGift(first);
    coop.players[1].lives=0;coop.players[1].deadT=0;coop.players[2].connected=false;
    const defaults=sponsorGifts.filter(g=>g.index===0).map(g=>({owner:g.owner,type:g.type,value:BOOSTS[g.type].tiers[g.tier-1]}));
    update(10.1);const after=coop.players.map(q=>({bonuses:structuredClone(q.bonuses),count:q.bonusCount,gifts:q.record.stats.gifts}));update(10);
    return{defaults,after,final:coop.players.map(q=>({bonuses:q.bonuses,count:q.bonusCount,gifts:q.record.stats.gifts})),phase:state.phase,remaining:sponsorGifts.length};
  });
  expect(result.after[0]).toEqual({bonuses:{ammo:6},count:1,gifts:1});
  for(const choice of result.defaults)expect(result.after[choice.owner]).toEqual({bonuses:{[choice.type]:choice.value},count:1,gifts:1});
  expect(result.final).toEqual(result.after);expect(result.phase).toBe('exit');expect(result.remaining).toBe(0);
});

test('the personal bonus summary expands below money and lives and retains its state through updates',async({game},info)=>{
  await combat(game,2);
  await run(game,()=>{
    const [host,guest]=coop.players;
    host.bonuses={damage:.25,rate:.15,ammo:2.5,speed:.4,prize:.8,specialization:.6,luck:25,magnet:1};host.bonusCount=8;
    guest.bonuses={damage:9,luck:100};guest.bonusCount=2;pickupSpecialWeapon('minigun');grantInvulnerability();updateHUD(true);
  });
  const summary=game.locator('#hudBonuses');
  await expect(summary).toBeVisible();await expect(summary).not.toHaveAttribute('open','');
  const summaryBox=await summary.boundingBox(),scoreBox=await game.locator('#compactScore').boundingBox(),livesBox=await game.locator('#compactLives').boundingBox();
  expect(summaryBox.y).toBeGreaterThanOrEqual(Math.max(scoreBox.y+scoreBox.height,livesBox.y+livesBox.height));
  const weaponBox=await game.locator('#compactWeapon').boundingBox(),protectionBox=await game.locator('#compactProtection').boundingBox();
  expect(summaryBox.y).toBeGreaterThanOrEqual(Math.max(weaponBox.y+weaponBox.height,protectionBox.y+protectionBox.height));
  await summary.locator('summary').click();await expect(summary).toHaveAttribute('open','');
  for(const value of ['25%','15%','2.5','40%','80%','60%','25','100%'])await expect(summary).toContainText(value);
  await expect(summary).not.toContainText('900%');
  await run(game,()=>{state.score+=500;updateHUD(true);});
  await expect(summary).toHaveAttribute('open','');
  await run(game,()=>render());await game.screenshot({path:info.outputPath('personal-bonuses-desktop.png')});
  await game.setViewportSize({width:390,height:844});await run(game,()=>{syncViewport();adaptiveLayout();updateHUD(true);});
  const box=await summary.boundingBox();expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(391);
  const mobileWeapon=await game.locator('#compactWeapon').boundingBox(),mobileProtection=await game.locator('#compactProtection').boundingBox();
  expect(box.y).toBeGreaterThanOrEqual(Math.max(mobileWeapon.y+mobileWeapon.height,mobileProtection.y+mobileProtection.height));
  await run(game,()=>render());await game.screenshot({path:info.outputPath('personal-bonuses-mobile.png')});
  await summary.locator('summary').click();await expect(summary).not.toHaveAttribute('open','');
});

test('all four contestants can reach their three rewards in Powder Keg, Paint the Town and High Noon',async({game})=>{
  await combat(game,4);
  const rows=await run(game,()=>{
    const rows=[];for(const room of ['powder','paint','train']){
      enterCircuitRoom(room);arcadeDismissRules();state.arcadeInputLock=0;xFinish();
      rows.push({room,gifts:sponsorGifts.map(g=>({owner:g.owner,index:g.index,x:g.x,y:g.y,safe:xPositionSafe(g.x,g.y,12)}))});
    }
    return rows;
  });
  for(const row of rows){
    expect(row.gifts,row.room).toHaveLength(12);
    const positions=row.gifts.filter(g=>g.owner===0).map(({index,x,y,safe})=>({index,x,y,safe}));
    for(let owner=0;owner<4;owner++)expect(row.gifts.filter(g=>g.owner===owner).map(({index,x,y,safe})=>({index,x,y,safe})),`${row.room} player ${owner}`).toEqual(positions);
    expect(row.gifts.every(g=>g.safe),row.room).toBe(true);
  }
});

test('snapshots accept twelve personal choices and reject malformed ownership, tiers and totals',async({game})=>{
  await combat(game,4);
  const result=await run(game,()=>{
    enemies=[];clearWave();const packet=JSON.parse(coopSnapshot());
    coop.role='client';coop.myId=1;coop.lastSnapshot=-1;const initial=coop.lastSnapshot;
    const invalid=[];
    for(const fields of [{owner:4},{owner:-1},{tier:0},{tier:6},{tier:1.5},{type:'unknown'}]){
      const changed=structuredClone(packet);Object.assign(changed.gifts[0],fields);coopReceiveState(changed);invalid.push(coop.lastSnapshot===initial);
    }
    const oversized=structuredClone(packet);oversized.gifts.push({...oversized.gifts[0]});coopReceiveState(oversized);invalid.push(coop.lastSnapshot===initial);
    for(const bonuses of [{damage:-1},{rate:Infinity},{ammo:'6'},{luck:101},{unknown:1}]){
      const changed=structuredClone(packet);changed.players[1].bonuses=bonuses;coopReceiveState(changed);invalid.push(coop.lastSnapshot===initial);
    }
    coopReceiveState(packet);return{invalid,accepted:coop.lastSnapshot===packet.seq,gifts:sponsorGifts.length};
  });
  expect(result.invalid).toEqual(Array(12).fill(true));expect(result.accepted).toBe(true);expect(result.gifts).toBe(12);
});

test('prize value and pickup attraction use only the collecting contestant’s bonuses',async({game})=>{
  await combat(game,2);
  const result=await run(game,()=>{
    const [host,guest]=coop.players;host.bonuses={prize:.5,magnet:1};guest.bonuses={};enemies=[];pickups=[];
    const payouts=[];for(const q of coop.players)coopWith(q,()=>{
      state.mult=1;const before=state.score,record=p.record.stats.prizeValue;
      collect(spawnPickup('cash',p.x,p.y));collect(spawnPickup('toaster',p.x,p.y));
      payouts.push({score:state.score-before,prizeValue:p.record.stats.prizeValue-record});
    });
    host.x=200;host.y=300;guest.x=650;guest.y=300;pickups=[];
    const items=['cash','laser','invulnerability'].flatMap((type,i)=>[spawnPickup(type,host.x+100,host.y+i*5),spawnPickup(type,guest.x+100,guest.y+i*5)]);
    const before=items.map(item=>item.x);updateItems(.05);
    return{payouts,toaster:PRIZES.toaster.value,attraction:items.map((item,i)=>item.x<before[i])};
  });
  expect(result.payouts).toEqual([{score:Math.round(750+result.toaster*1.5),prizeValue:Math.round(result.toaster*1.5)},{score:500+result.toaster,prizeValue:result.toaster}]);
  expect(result.attraction).toEqual([true,false,true,false,true,false]);
});

test('specialization adds guaranteed spread pairs and rolls only the fractional remainder per shot',async({game})=>{
  await combat(game);
  const rows=await run(game,()=>{
    enemies=[];pickups=[];pickupSpecialWeapon('spread');const random=Math.random,rows=[];
    for(const [bonus,roll]of [[0,.1],[.25,.24],[.25,.25],[1,.99],[2.25,.1],[2.25,.8]]){
      p.bonuses={specialization:bonus};Math.random=()=>roll;p.fireT=0;bullets=[];firePlayer(0);rows.push(bullets.length);
    }
    Math.random=random;return rows;
  });
  expect(rows).toEqual([5,7,5,7,11,9]);
});

test('specialization changes Gatling cadence and duration, flame reach, laser width and rocket blast area',async({game})=>{
  await combat(game);
  const result=await run(game,()=>{
    p.x=300;p.y=230;enemies=[];pickups=[];const rows=[];
    for(const specialization of [0,1]){
      p.bonuses={specialization,ammo:2.5,rate:.25};resetWeaponInventory('minigun');firePlayer(0);
      const row={gatlingTime:p.weaponT,gatlingInterval:p.fireT};
      resetWeaponInventory('flame');enemies=[];const muzzle=playerMuzzle();
      for(const distance of [200,350])Object.assign(spawnEnemy('grunt'),{x:muzzle.x+distance,y:muzzle.y,r:1,hp:100,maxHp:100,spawn:0});
      firePlayer(0);row.flame=enemies.map(e=>e.hp<100);
      resetWeaponInventory('laser');bullets=[];enemies=[];firePlayer(0);const laser=bullets[0];row.laserRadius=laser.r;
      const edge=Object.assign(spawnEnemy('grunt'),{x:laser.x,y:laser.y+5.5,r:1,hp:100,maxHp:100,spawn:0});buildGrid();updateBullets(0);row.laserHit=edge.hp<100;
      resetWeaponInventory('rocket');bullets=[];enemies=[];firePlayer(0);const rocket=bullets[0];
      for(const distance of [0,80,90])Object.assign(spawnEnemy('grunt'),{x:rocket.x,y:rocket.y+distance,r:1,hp:100,maxHp:100,spawn:0});
      // An already-fired rocket retains its owner's blast bonus even if the active loadout changes.
      p.bonuses.specialization=0;buildGrid();updateBullets(0);row.rocket=enemies.map(e=>e.hp<100);rows.push(row);
    }
    return{rows,baseInterval:WEAPONS.minigun.rate};
  });
  expect(result.rows[0]).toMatchObject({gatlingTime:9.5,flame:[false,false],laserRadius:3,laserHit:false,rocket:[true,false,false]});
  expect(result.rows[1]).toMatchObject({gatlingTime:19,flame:[true,false],laserRadius:6,laserHit:true,rocket:[true,true,false]});
  expect(result.rows[0].gatlingInterval).toBeCloseTo(result.baseInterval/1.25);
  expect(result.rows[1].gatlingInterval).toBeCloseTo(result.baseInterval/1.25/2);
});

test('specialization extends only Gatling timers and preserves elapsed time in reserves and suspended linked inventories',async({game})=>{
  await combat(game);
  const result=await run(game,()=>{
    const grant=(type,tier)=>{const delta=grantGiftStat(type,tier);extendWeaponGift(p,p,false,delta,type);};
    state.perk='B';resetWeaponInventory('minigun');pickupSpecialWeapon('spread');p.weaponT=2;p.storedWeaponT=3;
    grant('specialization',5);
    const first={time:p.weaponT,max:p.weaponMax,reserve:p.storedWeaponT,reserveMax:p.storedWeaponMax};
    grant('ammo',3);
    const duration={time:p.weaponT,max:p.weaponMax,reserve:p.storedWeaponT,reserveMax:p.storedWeaponMax};
    enterCircuitRoom('paint');pickupSpecialWeapon('minigun');p.weaponT=3;grant('specialization',4);
    const themed={time:p.weaponT,max:p.weaponMax,saved:p.themeOriginal.weaponT,savedMax:p.themeOriginal.weaponMax,reserve:p.themeOriginal.storedWeaponT};
    coopBase.resetRun(false);state.phase='combat';state.perk='E';resetWeaponInventory('minigun');pickupSpecialWeapon('spread');
    p.weaponSlots[0].t=1;p.weaponSlots[1].t=2;syncTripleLoadout();enterCircuitRoom('paint');pickupSpecialWeapon('minigun');p.weaponT=3;
    grant('specialization',3);grant('ammo',1);
    return{first,duration,themed,linked:{time:p.weaponT,max:p.weaponMax,saved:p.themeOriginal.weaponSlots.map(slot=>({type:slot.type,time:slot.t,max:slot.max}))}};
  });
  for(const [key,value]of Object.entries({time:6.2,max:11.2,reserve:3,reserveMax:7}))expect(result.first[key],`specialization ${key}`).toBeCloseTo(value);
  for(const [key,value]of Object.entries({time:10.2,max:15.2,reserve:5.5,reserveMax:9.5}))expect(result.duration[key],`duration ${key}`).toBeCloseTo(value);
  for(const [key,value]of Object.entries({time:6.8,max:19,saved:14,savedMax:19,reserve:5.5}))expect(result.themed[key],`theme ${key}`).toBeCloseTo(value);
  expect(result.linked).toEqual({time:6,max:10,saved:[{type:'minigun',time:2.5,max:5},{type:'spread',time:2.5,max:4}]});
});

test('all personal totals survive death, room travel and continues, and reset for a new show',async({game})=>{
  await combat(game);
  const result=await run(game,()=>{
    for(const type of Object.keys(BOOSTS))grantGiftStat(type,3);
    const before=structuredClone(p.bonuses),count=p.bonusCount;
    p.invuln=p.shield=p.invulnerabilityT=0;hitPlayer();const death=structuredClone(p.bonuses);
    enterCircuitRoom('last');const room=structuredClone(p.bonuses);
    endRun(false);continueGame();const continued=structuredClone(p.bonuses),continuedCount=p.bonusCount;
    coopBase.resetRun(false);return{before,count,death,room,continued,continuedCount,reset:p.bonuses,resetCount:p.bonusCount};
  });
  expect(result.count).toBe(8);expect(result.continuedCount).toBe(8);
  expect(result.death).toEqual(result.before);expect(result.room).toEqual(result.before);expect(result.continued).toEqual(result.before);
  expect(Object.values(result.reset).every(value=>value===0)).toBe(true);expect(result.resetCount).toBe(0);
});
