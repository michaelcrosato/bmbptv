import { test, expect, run, combat, loadGame } from './helpers/game.mjs';
import { localLobby, mockSignaling } from './helpers/network.mjs';

test('all eight perks are available in solo, co-op and developer choices',async({game})=>{
  await game.locator('#startBtn').click();
  await expect(game.locator('#perkOverlay [data-perk]')).toHaveCount(8);
  await expect(game.locator('#coopPerk option')).toHaveCount(8);
  await expect(game.locator('#dev-test-perk option')).toHaveCount(8);
  for(const code of ['D','E','F','G']){
    if(code!=='D')await run(game,()=>startGame());
    await game.keyboard.press(code.toLowerCase());
    expect(await run(game,()=>({perk:state.perk,mode:state.mode,nukes:state.nukes}))).toEqual({perk:code,mode:'play',nukes:0});
    await expect(game.locator('#touchPulse')).toBeDisabled();
  }
});

test('Forever Armed keeps a finite unlimited timer, replaces pickups and resets inventory on death and continue',async({game})=>{
  await combat(game);
  const result=await run(game,()=>{
    state.perk='D';collect(spawnPickup('laser',p.x,p.y));updatePlayer(100);
    const lasting={weapon:p.weapon,time:p.weaponT};updateHUD();const hud=$('compactWeapon').textContent;
    collect(spawnPickup('rocket',p.x,p.y));const replaced=p.weapon;
    p.invuln=p.shield=p.invulnerabilityT=0;hitPlayer();const died={weapon:p.weapon,level:p.weaponLevel,slots:p.weaponSlots.length};
    state.mode='end';continueGame();state.phase='combat';updatePlayer(100);
    return{lasting,hud,replaced,died,continued:{weapon:p.weapon,perk:state.perk,time:p.weaponT}};
  });
  expect(result).toMatchObject({lasting:{weapon:'laser',time:7},replaced:'rocket',died:{weapon:'blaster',level:1,slots:0},continued:{weapon:'spread',perk:'D',time:7}});
  expect(result.hud).toContain('∞');
});

test('Triple Threat refreshes distinct slots, replaces the oldest and fires each gun at its own cadence',async({game})=>{
  await combat(game);
  const result=await run(game,()=>{
    state.perk='E';enemies=[];pickups=[];collect(spawnPickup('spread',p.x,p.y));updatePlayer(1);
    collect(spawnPickup('laser',p.x,p.y));collect(spawnPickup('rapid',p.x,p.y));
    const initial=p.weaponSlots.map(slot=>[slot.type,slot.t]);collect(spawnPickup('spread',p.x,p.y));
    const refreshed=p.weaponSlots.map(slot=>[slot.type,slot.t]);collect(spawnPickup('rocket',p.x,p.y));
    const replaced=p.weaponSlots.map(slot=>slot.type);bullets=[];
    firePlayer(0);for(let i=0;i<12;i++){updatePlayer(STEP);firePlayer(0);}
    const counts=Object.fromEntries(replaced.map(type=>[type,bullets.filter(b=>b.type===type).length]));
    p.weaponSlots[0].t=.01;updatePlayer(.02);const remaining=p.weaponSlots.map(slot=>slot.type);
    const time=p.weaponSlots[0].t;pauseGame();update(10);const paused=p.weaponSlots[0].t;resumeGame();
    p.vehicle={type:'tank',ttl:60,hp:1,vx:0,vy:0,walk:0,entryInvulnT:0};p.fireT=.2;updatePlayer(.01);
    const vehicle={cooldown:p.fireT,time:p.weaponSlots[0].t};p.vehicle=null;updatePlayer(4);
    return{initial,refreshed,replaced,counts,remaining,time,paused,vehicle,expired:{weapon:p.weapon,slots:p.weaponSlots.length}};
  });
  expect(result.initial).toEqual([['spread',2.5],['laser',3.5],['rapid',3.5]]);
  expect(result.refreshed).toEqual([['spread',3.5],['laser',3.5],['rapid',3.5]]);
  expect(result.replaced).toEqual(['laser','rapid','rocket']);
  expect(result.counts).toEqual({laser:3,rapid:4,rocket:1});
  expect(result.remaining).toEqual(['rapid','rocket']);expect(result.paused).toBe(result.time);
  expect(result.vehicle.time).toBe(result.time);expect(result.vehicle.cooldown).toBeCloseTo(.19);
  expect(result.expired).toEqual({weapon:'blaster',slots:0});
});

test('Specialist gives all six specials three effective levels and refreshes at the cap',async({game})=>{
  await combat(game);
  const result=await run(game,()=>{
    state.perk='F';enemies=[];pickups=[];p.x=300;p.y=220;const effects={};
    for(const type of ['spread','rapid','laser','minigun','flame','rocket']){
      resetWeaponInventory();effects[type]=[];
      for(let level=1;level<=3;level++){
        collect(spawnPickup(type,p.x,p.y));bullets=[];enemies=[];p.fireT=0;
        const muzzle=playerMuzzle();
        if(type==='minigun')for(const x of [400,500,600])Object.assign(spawnEnemy('grunt'),{x,y:muzzle.y,r:4,hp:100,maxHp:100,spawn:0});
        if(type==='flame')for(const d of [205,245])Object.assign(spawnEnemy('grunt'),{x:muzzle.x+d,y:muzzle.y,r:4,hp:100,maxHp:100,spawn:0});
        firePlayer(0);
        if(type==='rocket'){
          const b=bullets[0];for(const d of [60,75])Object.assign(spawnEnemy('grunt'),{x:b.x,y:b.y+d,r:4,hp:100,maxHp:100,spawn:0});
          b.t=0;updateBullets(0);effects[type].push(enemies.map(e=>e.hp<100));
        }else if(type==='minigun'||type==='flame')effects[type].push(enemies.filter(e=>e.hp<100).length);
        else effects[type].push(bullets.length);
        p.weaponT=1;
      }
    }
    collect(spawnPickup('rocket',p.x,p.y));const capped={level:p.weaponLevel,time:p.weaponT};
    collect(spawnPickup('spread',p.x,p.y));const changed=p.weaponLevel;updatePlayer(8);
    return{effects,capped,changed,expired:{weapon:p.weapon,level:p.weaponLevel}};
  });
  expect(result.effects).toEqual({spread:[5,7,9],rapid:[1,2,3],laser:[1,2,3],minigun:[1,2,3],flame:[0,1,2],rocket:[[false,false],[true,false],[true,true]]});
  expect(result.capped).toEqual({level:3,time:7});expect(result.changed).toBe(1);expect(result.expired).toEqual({weapon:'blaster',level:1});
});

test('Double Deal doubles only personally collected gifts and every contestant retains their own benefits',async({game})=>{
  await combat(game,2);
  const result=await run(game,()=>{
    const [host,guest]=coop.players;enemies=[];pickups=[];
    coopWith(host,()=>{state.perk='B';collect(spawnPickup('blaster',p.x,p.y));collect(spawnPickup('laser',p.x,p.y));collect(spawnPickup('rocket',p.x,p.y));p.weaponT=2;});
    coopWith(guest,()=>{state.perk='G';collect(spawnPickup('blaster',p.x,p.y));p.weaponT=2;});
    coopWith(guest,()=>{collect(spawnPickup('laser',p.x,p.y));p.weaponT=2;});
    const accepted=[];
    for(const type of ['damage','rate','speed','ammo','magnet']){
      state.phase='intermission';state.giftChosen=false;offerSponsorGifts();
      for(const q of coop.players)coopWith(q,()=>{
        const gift=sponsorGifts.find(g=>g.owner===q.pid);Object.assign(gift,{type,tier:1,lock:0});
        accepted.push(chooseSponsorGift(gift),chooseSponsorGift(gift));
      });
    }
    const times=coop.players.map(q=>[q.weaponT,q.weaponMax]),reserve=host.storedWeaponT;
    const power=coop.players.map(q=>coopWith(q,()=>{resetWeaponInventory();p.fireT=0;firePlayer(0);return{damage:bullets.at(-1).damage,cooldown:p.fireT};}));
    for(const q of coop.players){q.x=200+q.pid*500;q.y=300;}
    coopPrepareMotion(guest);coopAcceptMotion(guest,{motionEpoch:guest.motionEpoch,commands:Array.from({length:6},(_,i)=>[i+1,1,0,0,false])});
    const starts=coop.players.map(q=>q.x);keys.add('KeyD');for(let i=0;i<6;i++)updatePlayer(STEP);keys.delete('KeyD');const movement=coop.players.map((q,i)=>q.x-starts[i]);
    host.x=200;guest.x=700;const cash=[spawnPickup('cash',270,300),spawnPickup('cash',770,300)];updateItems(.1);
    coopWith(guest,()=>refreshBoostPanel());
    const attraction=cash.map((item,i)=>item.x<[270,770][i]);enterCircuitRoom('halo');arcadeDismissRules();state.arcadeInputLock=0;hState().ready=0;
    const charge=coop.players.map(q=>coopWith(q,()=>{p.hGuns[0]=hNewGun('plasmaPistol');p.hSlot=0;p.hSwapCD=p.fireT=0;firePlayer(0);return p.fireT;}));
    return{accepted,times,reserve,power,movement,attraction,charge,bonuses:coop.players.map(q=>q.bonuses),gifts:coop.players.reduce((sum,q)=>sum+q.record.stats.gifts,0),panel:$('runBoosts').textContent};
  });
  expect(result.accepted).toEqual(Array.from({length:10},()=>[true,false]).flat());
  expect(result.times).toEqual([[3,8],[4,9]]);expect(result.reserve).toBe(8);
  expect(result.power[0].damage).toBeCloseTo(1.1);expect(result.power[1].damage).toBeCloseTo(1.2);
  expect(result.power[0].cooldown).toBeCloseTo(.105/1.1);expect(result.power[1].cooldown).toBeCloseTo(.105/1.2);
  expect(result.movement[0]).toBeCloseTo(22.55);expect(result.movement[1]).toBeCloseTo(24.6);
  expect(result.charge[0]).toBeCloseTo(.05/1.1);expect(result.charge[1]).toBeCloseTo(.05/1.2);
  expect(result.attraction).toEqual([false,true]);expect(result.bonuses).toEqual([{damage:.1,rate:.1,speed:.1,ammo:1,magnet:.2},{damage:.2,rate:.2,speed:.2,ammo:2,magnet:.4}]);expect(result.gifts).toBe(10);
  for(const value of ['NEXT GIFT ×2','20%','40%','2.0'])expect(result.panel).toContain(value);
});

test('Ringfall consumes ammunition for every weapon even with Forever Armed selected',async({game})=>{
  await combat(game);
  const guns=await run(game,()=>{
    state.perk='D';enterCircuitRoom('halo');arcadeDismissRules();state.arcadeInputLock=0;hState().ready=0;hState().racks=[];enemies=[];const results=[];
    for(const id of Object.keys(H_GUNS)){
      const gun=hNewGun(id);p.hGuns=[gun];p.hSlot=0;p.fireT=p.hSwapCD=0;
      const before=gun.ammo;for(let i=0;i<90;i++){hPlayerTick(STEP,{firing:true});p.fireT=Math.max(0,p.fireT-STEP);firePlayer(0);}
      hPlayerTick(STEP,{firing:false});results.push({id,before,after:gun.ammo,reload:gun.reload});
    }
    updateHUD();return results;
  });
  expect(guns).toHaveLength(10);for(const gun of guns){expect(gun.after,gun.id).toBeLessThan(gun.before);}
  await expect(game.locator('#compactWeapon')).not.toContainText('∞');
});

test('Ringfall uses two full magazines and ordinary duplicate pickups with E or F selected',async({game})=>{
  await combat(game);
  const result=await run(game,()=>{
    const rows=[];
    for(const code of ['E','F']){
      state.perk=code;enterCircuitRoom('halo');arcadeDismissRules();state.arcadeInputLock=0;hState().ready=0;enemies=[];
      const magazines=p.hGuns.map(g=>g.ammo);
      hState().racks=[{id:++uid,x:p.x,y:p.y,gun:'battle',t:0}];if(!hAction('take'))throw Error('Battle rack was not collected');hState().racks=[];p.hSwapCD=p.fireT=0;bullets=[];
      for(let i=0;i<75;i++){hPlayerTick(STEP,{firing:true});p.fireT=Math.max(0,p.fireT-STEP);firePlayer(0);}
      const fired=[...new Set(bullets.map(b=>b.hWeapon))];
      for(const id of Object.keys(H_GUNS)){
        p.hGuns=[hNewGun(id),hNewGun('assault')];p.hSlot=0;hGun().ammo=1;
        hState().racks=[{id:++uid,x:p.x,y:p.y,gun:id,t:0}];p.hSwapCD=0;if(!hAction('take'))throw Error('Duplicate rack was not collected');
        if(hGun().level!==1||hGunLevel(hGun())!==1||hGun().ammo!==H_GUNS[id].mag)throw Error('Starting perk changed '+id);
      }
      rows.push({code,magazines,fired,count:p.hGuns.length,level:hGunLevel(hGun())});
    }
    return rows;
  });
  expect(result).toEqual(['E','F'].map(code=>({code,magazines:[32,100],fired:['battle'],count:2,level:1})));
});

test('Ringfall gifts extend suspended inventories and each contestant keeps their perk through a team continue',async({game})=>{
  await combat(game,4);
  const result=await run(game,()=>{
    const perks=['B','E','F','G'];
    for(const q of coop.players)coopWith(q,()=>{state.perk=perks[p.pid];collect(spawnPickup('laser',p.x,p.y));collect(spawnPickup(state.perk==='F'?'laser':'rocket',p.x,p.y));});
    enterCircuitRoom('halo');arcadeDismissRules();state.arcadeInputLock=0;hState().ready=0;enemies=[];pickups=[];
    for(const q of coop.players)for(const gun of q.hGuns)gun.ammo=1;
    state.phase='intermission';state.giftChosen=false;offerSponsorGifts();
    for(const q of coop.players)coopWith(q,()=>{const gift=sponsorGifts.find(g=>g.owner===q.pid);Object.assign(gift,{type:'ammo',tier:1,lock:0});chooseSponsorGift(gift);});
    const rounds=coop.players.map(q=>q.hGuns.map(gun=>gun.ammo));enterCircuitRoom('last');
    const restored=coop.players.map(q=>({time:q.weaponT,max:q.weaponMax,level:q.weaponLevel,slots:q.weaponSlots.map(slot=>slot.t),stored:q.storedWeaponT}));
    enterCircuitRoom('halo');arcadeDismissRules();state.arcadeInputLock=0;state.phase='combat';hState().ready=0;enemies=[];
    for(const q of coop.players)coopWith(q,()=>{if(state.perk==='F')hGun().level=3;p.hHP=1;p.hShield=0;p.invuln=p.shield=p.invulnerabilityT=0;state.lives=1;hitPlayer(1000);});
    const died=coop.players.map(q=>({slots:q.weaponSlots.length,level:q.weaponLevel,gunLevel:q.hGuns[0].level}));
    endRun(false);continueGame();coopSave();
    return{rounds,restored,died,continued:coop.players.map(q=>({perk:q.perk,lives:q.lives,health:q.hHP,guns:q.hGuns.length,weapon:q.hOriginal.weapon,level:q.hOriginal.weaponLevel,slots:q.hOriginal.weaponSlots.length}))};
  });
  expect(result.rounds).toEqual([[6,15],[6,15],[6,15],[6,15]]);
  expect(result.restored).toEqual([
    {time:8,max:8,level:1,slots:[],stored:8},
    {time:4,max:4,level:1,slots:[4,4],stored:0},
    {time:8,max:8,level:2,slots:[],stored:0},
    {time:8,max:8,level:1,slots:[],stored:0},
  ]);
  expect(result.died).toEqual(Array.from({length:4},()=>({slots:0,level:1,gunLevel:1})));
  expect(result.continued).toEqual(['B','E','F','G'].map(perk=>({perk,lives:3,health:100,guns:2,weapon:'spread',level:1,slots:0})));
});

test('co-op rejects oversized or invalid perk inventories before applying a snapshot',async({game})=>{
  await combat(game,2);
  const result=await run(game,()=>{
    coopWith(coop.players[1],()=>{state.perk='E';collect(spawnPickup('laser',p.x,p.y));});
    const snapshot=JSON.parse(coopSnapshot());coop.role='client';coop.myId=1;coop.lastSnapshot=-1;
    const initial=coop.lastSnapshot;
    for(const slots of [Array(4).fill({type:'laser',t:1,max:1,fireT:0}),[{type:'unknown',t:1,max:1,fireT:0}],[{type:'constructor',t:1,max:1,fireT:0}],[{type:'laser',t:null,max:1,fireT:0}]]){
      const invalid=structuredClone(snapshot);invalid.players[1].weaponSlots=slots;coopReceiveState(invalid);
      if(coop.lastSnapshot!==initial)throw new Error('Invalid inventory was accepted');
    }
    const invalidGun=structuredClone(snapshot);invalidGun.players[1].hGuns=[{id:'unknown',ammo:1,level:1}];invalidGun.players[1].hSlot=0;coopReceiveState(invalidGun);
    const missingPlayer=structuredClone(snapshot);missingPlayer.players[1]=null;coopReceiveState(missingPlayer);
    const rejected=coop.lastSnapshot===initial;coopReceiveState(snapshot);
    return{rejected,accepted:coop.lastSnapshot===snapshot.seq,perk:state.perk,slots:p.weaponSlots.length};
  });
  expect(result).toEqual({rejected:true,accepted:true,perk:'E',slots:1});
});

test('four native WebRTC seats retain the new perks, inventories and personal gift benefits',async({context,page})=>{
  test.setTimeout(90_000);
  await mockSignaling(context);const tabs=[page,await context.newPage(),await context.newPage(),await context.newPage()],errors=[];
  for(const tab of tabs)tab.on('pageerror',error=>errors.push(error.message));
  await Promise.all(tabs.map(tab=>loadGame(tab)));
  for(const tab of tabs)await localLobby(tab);
  await run(page,()=>coopStartConnection('host'));const code=await run(page,()=>coop.code);
  await page.locator('#coopPerk').selectOption('D');
  for(const [i,tab] of tabs.slice(1).entries()){
    await tab.locator('#coopCode').fill(code);await run(tab,()=>coopStartConnection('client'));
    await expect.poll(()=>run(tab,()=>coop.myId)).toBe(i+1);await tab.locator('#coopPerk').selectOption(['E','F','G'][i]);await tab.locator('#coopReady').click();
  }
  await expect(page.locator('#coopStart')).toBeEnabled();await page.locator('#coopStart').click();
  for(const tab of tabs)await expect.poll(()=>run(tab,()=>coop.running)).toBe(true);
  await run(page,()=>{
    arcadeEntranceStep(CONTESTANT_STAGE.duration);state.arcadeInputLock=0;state.phase='combat';startEncounter('money');enemies=[];pickups=[];
    for(const q of coop.players)coopWith(q,()=>{p.invuln=999;collect(spawnPickup('laser',p.x,p.y));if(state.perk==='E'){collect(spawnPickup('rapid',p.x,p.y));collect(spawnPickup('rocket',p.x,p.y));}if(state.perk==='F'){collect(spawnPickup('laser',p.x,p.y));collect(spawnPickup('laser',p.x,p.y));}});
    state.phase='intermission';state.giftChosen=false;offerSponsorGifts();
    for(const gift of sponsorGifts)Object.assign(gift,{type:'ammo',tier:1,lock:0});
  });
  for(const tab of tabs)await expect.poll(()=>run(tab,()=>({total:sponsorGifts.length,personal:sponsorGifts.filter(g=>g.owner===coop.myId).length}))).toEqual({total:12,personal:3});
  await run(page,()=>{const guest=coop.players[1],gift=sponsorGifts.find(g=>g.owner===1);guest.x=gift.x;guest.y=gift.y;updateExpansion(0);});
  await expect.poll(()=>run(tabs[1],()=>({count:p.bonusCount,remaining:sponsorGifts.length,phase:state.phase}))).toEqual({count:1,remaining:9,phase:'intermission'});
  for(const tab of [tabs[0],tabs[2],tabs[3]])await expect.poll(()=>run(tab,()=>p.bonusCount)).toBe(0);
  await run(page,()=>{for(const q of coop.players.filter(q=>q.pid!==1))coopWith(q,()=>chooseSponsorGift(sponsorGifts.find(g=>g.owner===q.pid)));});
  await expect.poll(()=>run(tabs[1],()=>p.weaponSlots.map(slot=>[slot.type,slot.t]))).toEqual([['laser',4],['rapid',4],['rocket',4]]);
  await expect.poll(()=>run(tabs[2],()=>p.weaponLevel)).toBe(3);
  await expect.poll(()=>run(tabs[3],()=>({perk:state.perk,time:p.weaponT}))).toEqual({perk:'G',time:9});
  expect(await run(page,()=>({perks:coop.players.map(q=>q.perk),time:p.weaponT}))).toMatchObject({perks:['D','E','F','G'],time:8});
  await run(page,()=>{state.phase='combat';for(const q of coop.players)coopWith(q,()=>firePlayer(0));});
  await expect.poll(()=>run(tabs[2],()=>bullets.filter(b=>b.type==='laser'&&b.weaponLevel===3).length)).toBe(3);
  await run(page,()=>enterCircuitRoom('halo'));
  await expect.poll(()=>run(tabs[1],()=>p.hGuns?.map(gun=>gun.ammo))).toEqual([37,114]);
  await expect.poll(()=>run(tabs[3],()=>p.hGuns?.map(gun=>gun.ammo))).toEqual([41,129]);
  for(const tab of tabs)expect(await run(tab,()=>({perk:currentPerk(),action:canUsePerkAction(),guns:p.hGuns.length,level:hGunLevel(hGun())}))).toEqual({perk:null,action:false,guns:2,level:1});
  await run(page,()=>{
    arcadeDismissRules();state.arcadeInputLock=0;state.phase='intermission';state.giftChosen=false;offerSponsorGifts();
    for(const q of coop.players)coopWith(q,()=>{const gift=sponsorGifts.find(g=>g.owner===q.pid);Object.assign(gift,{type:'ammo',tier:1,lock:0});chooseSponsorGift(gift);});
  });
  await expect.poll(()=>run(tabs[3],()=>({duration:p.bonuses.ammo,ammo:p.hGuns.map(gun=>gun.ammo)}))).toEqual({duration:3,ammo:[46,143]});
  for(const tab of tabs)await run(tab,()=>{render();updateHUD(true);});
  await run(page,()=>coopLinkClose([...coop.links.values()].find(link=>link.pid===2)));
  await run(tabs[2],()=>{if(coop.hostLink)coopLinkClose(coop.hostLink);});
  await expect.poll(()=>run(tabs[2],()=>coop.hostLink?.accepted),{timeout:15000}).toBe(true);
  await expect.poll(()=>run(tabs[2],()=>state.perk)).toBe('F');
  expect(await run(tabs[2],()=>currentPerk())).toBeNull();
  await run(page,()=>enterCircuitRoom('last'));
  await expect.poll(()=>run(tabs[1],()=>({perk:currentPerk(),timers:p.weaponSlots.map(slot=>slot.t)}))).toEqual({perk:'E',timers:[4.5,4.5,4.5]});
  await expect.poll(()=>run(tabs[3],()=>({perk:currentPerk(),duration:p.bonuses.ammo,time:p.weaponT}))).toEqual({perk:'G',duration:3,time:10});
  expect(await run(page,()=>new TextEncoder().encode(coopSnapshot()).length)).toBeLessThan(65536);
  expect(errors).toEqual([]);
});
