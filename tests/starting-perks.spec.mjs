import { test, expect, run, combat, loadGame } from './helpers/game.mjs';
import { mockSignaling } from './helpers/network.mjs';

test('all seven perks are available in solo, co-op and developer choices',async({game})=>{
  await game.locator('#startBtn').click();
  await expect(game.locator('#perkOverlay [data-perk]')).toHaveCount(7);
  await expect(game.locator('#coopPerk option')).toHaveCount(7);
  await expect(game.locator('#dev-test-perk option')).toHaveCount(7);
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

test('Double Deal applies every shared gift twice only to its owner, regardless of collector',async({game})=>{
  await combat(game,2);
  const result=await run(game,()=>{
    const [host,guest]=coop.players;enemies=[];pickups=[];
    coopWith(host,()=>{state.perk='B';collect(spawnPickup('blaster',p.x,p.y));collect(spawnPickup('laser',p.x,p.y));collect(spawnPickup('rocket',p.x,p.y));p.weaponT=2;});
    coopWith(guest,()=>{state.perk='G';collect(spawnPickup('blaster',p.x,p.y));p.weaponT=2;});
    // Give the Double Deal contestant an ordinary special to measure the time gift too.
    coopWith(guest,()=>{collect(spawnPickup('laser',p.x,p.y));p.weaponT=2;});
    const accepted=[];
    for(const [i,type] of ['damage','rate','speed','ammo','magnet'].entries())coopWith(coop.players[i%2],()=>{
      state.phase='intermission';state.giftChosen=false;sponsorGifts=[{type,lock:0,x:480,y:280,sponsor:'TEST'}];const gift=sponsorGifts[0];accepted.push(chooseSponsorGift(gift),chooseSponsorGift(gift));
    });
    const times=coop.players.map(q=>[q.weaponT,q.weaponMax]),reserve=host.storedWeaponT;
    const power=coop.players.map(q=>coopWith(q,()=>{resetWeaponInventory();p.fireT=0;firePlayer(0);return{damage:bullets.at(-1).damage,cooldown:p.fireT};}));
    const movement=coop.players.map(q=>coopWith(q,()=>{p.x=200+p.pid*500;p.y=300;p.input={...coopBlankInput(),mx:1};p.inputAt=performance.now();if(p.pid===0)keys.add('KeyD');const x=p.x;coopBase.updatePlayer(.1);keys.delete('KeyD');return p.x-x;}));
    host.x=200;guest.x=700;const cash=[spawnPickup('cash',280,300),spawnPickup('cash',780,300)];updateItems(.1);
    coopWith(guest,()=>refreshBoostPanel());
    const attraction=cash.map((item,i)=>item.x<[280,780][i]);enterCircuitRoom('halo');hState().ready=0;
    const charge=coop.players.map(q=>coopWith(q,()=>{p.hGuns[0]=hNewGun('plasmaPistol');p.hSlot=0;p.hSwapCD=p.fireT=0;firePlayer(0);return p.fireT;}));
    return{accepted,times,reserve,power,movement,attraction,charge,boosts:state.boosts,gifts:coop.players.reduce((sum,q)=>sum+q.record.stats.gifts,0),panel:$('runBoosts').textContent};
  });
  expect(result.accepted).toEqual([true,false,true,false,true,false,true,false,true,false]);
  expect(result.times).toEqual([[2.875,7.875],[3.75,8.75]]);expect(result.reserve).toBe(7.875);
  expect(result.power[0].damage).toBeCloseTo(1.2);expect(result.power[1].damage).toBeCloseTo(1.4);
  expect(result.power[0].cooldown).toBeCloseTo(.105/1.06);expect(result.power[1].cooldown).toBeCloseTo(.105/1.12);
  expect(result.movement[0]).toBeCloseTo(21.525);expect(result.movement[1]).toBeCloseTo(22.55);
  expect(result.charge[0]).toBeCloseTo(.05/1.06);expect(result.charge[1]).toBeCloseTo(.05/1.12);
  expect(result.attraction).toEqual([false,true]);expect(result.boosts).toEqual({damage:1,rate:1,speed:1,ammo:1,magnet:1});expect(result.gifts).toBe(5);
  for(const value of ['DOUBLE BENEFIT','40%','12%','10%','25%','35'])expect(result.panel).toContain(value);
});

test('Ringfall keeps unlimited ammunition for every weapon, including bursts, charge and sword energy',async({game})=>{
  await combat(game);
  const guns=await run(game,()=>{
    state.perk='D';enterCircuitRoom('halo');hState().ready=0;hState().racks=[];enemies=[];const results=[];
    for(const id of Object.keys(H_GUNS)){
      const gun=hNewGun(id);p.hGuns=[gun];p.hSlot=0;p.fireT=p.hSwapCD=0;
      const before=gun.ammo;for(let i=0;i<90;i++){hPlayerTick(STEP,{firing:true});p.fireT=Math.max(0,p.fireT-STEP);firePlayer(0);}
      hPlayerTick(STEP,{firing:false});results.push({id,before,after:gun.ammo,reload:gun.reload});
    }
    updateHUD();return results;
  });
  expect(guns).toHaveLength(10);for(const gun of guns){expect(gun.after,gun.id).toBe(gun.before);expect(gun.reload,gun.id).toBe(0);}
  await expect(game.locator('#compactWeapon')).toContainText('∞');
});

test('Ringfall links three half magazines with independent bursts, charge, reload and replacement',async({game})=>{
  await combat(game);
  const result=await run(game,()=>{
    state.perk='E';collect(spawnPickup('laser',p.x,p.y));collect(spawnPickup('rapid',p.x,p.y));const saved=JSON.stringify(p.weaponSlots);
    enterCircuitRoom('halo');const h=hState();h.ready=0;h.cover=[];h.racks=[];enemies=[];
    h.racks.push({id:++uid,x:p.x,y:p.y,gun:'battle',t:0});hAction('take');h.racks=[];p.hSwapCD=0;p.fireT=0;
    const magazines=p.hGuns.map(gun=>[gun.id,gun.ammo]);
    for(let i=0;i<75;i++){hPlayerTick(STEP,{firing:true});p.fireT=Math.max(0,p.fireT-STEP);firePlayer(0);}
    const fired=[...new Set(bullets.map(b=>b.hWeapon))],charged=bullets.some(b=>b.hKind==='overcharge');
    p.hSwapCD=0;for(const gun of p.hGuns){gun.ammo=0;gun.charge=gun.burst=0;}hPlayerTick(STEP,{firing:false});const reloading=p.hGuns.every(gun=>gun.reload>0);
    hPlayerTick(3,{firing:false});const refilled=p.hGuns.map(gun=>gun.ammo);
    h.racks=[{id:++uid,x:p.x,y:p.y,gun:'shotgun',t:0}];hAction('take');const replaced=p.hGuns.map(gun=>gun.id);
    p.hSwapCD=0;const selected=hAction('slot-1'),slot=p.hSlot;
    const duplicate=p.hGuns[0];duplicate.ammo=1;h.racks=[{id:++uid,x:p.x,y:p.y,gun:duplicate.id,t:0}];hAction('take');
    const refreshed={count:p.hGuns.length,ammo:duplicate.ammo,racks:h.racks.length};updateHUD();
    enterCircuitRoom('last');return{magazines,fired,charged,reloading,refilled,replaced,selected,slot,refreshed,restored:JSON.stringify(p.weaponSlots)===saved};
  });
  expect(result.magazines).toEqual([['assault',16],['plasmaPistol',50],['battle',18]]);
  expect(result.fired.sort()).toEqual(['assault','battle','plasmaPistol']);expect(result.charged).toBe(true);expect(result.reloading).toBe(true);expect(result.refilled).toEqual([16,50,18]);
  expect(result.replaced).toEqual(['plasmaPistol','battle','shotgun']);expect(result).toMatchObject({selected:true,slot:1,refreshed:{count:3,ammo:50,racks:0},restored:true});
});

test('Ringfall Specialist upgrades all ten guns and consumes each duplicate rack once',async({game})=>{
  await combat(game);
  const effects=await run(game,()=>{
    state.perk='F';enterCircuitRoom('halo');const h=hState();h.ready=0;h.cover=[];h.racks=[];enemies=[];const result={};
    for(const id of Object.keys(H_GUNS)){
      p.hGuns=[hNewGun(id)];p.hSlot=0;result[id]=[];
      for(let level=1;level<=3;level++){
        if(level>1){h.racks=[{id:++uid,x:p.x,y:p.y,gun:id,t:0}];hAction('take');if(hAction('take'))throw new Error('Duplicate rack was reused');}
        const gun=hGun();p.hSwapCD=p.fireT=0;gun.burst=gun.charge=gun.heat=0;bullets=[];enemies=[];
        if(id==='sword')Object.assign(spawnEnemy('hGrunt'),{x:p.x+105,y:p.y,hp:100,maxHp:100,spawn:0,hShield:0});
        firePlayer(0);
        if(id==='assault')result[id].push(p.fireT);
        else if(id==='battle')result[id].push(gun.burst);
        else if(id==='plasmaRifle')result[id].push(gun.heat);
        else if(id==='plasmaPistol'){let steps=1;while(!bullets.length&&steps<30){p.fireT=0;firePlayer(0);steps++;}result[id].push(steps);}
        else if(id==='needler'||id==='shotgun')result[id].push(bullets.length);
        else if(id==='sword')result[id].push(enemies[0].hp<100);
        else result[id].push(bullets[0].damage);
        if(gun.level!==level)throw new Error('Wrong level for '+id);
      }
    }
    return result;
  });
  expect(effects.battle).toEqual([3,4,5]);expect(effects.needler).toEqual([1,2,3]);expect(effects.shotgun).toEqual([8,10,12]);expect(effects.sword).toEqual([false,true,true]);
  for(const id of ['assault','plasmaPistol','plasmaRifle']){expect(effects[id][1],id).toBeLessThan(effects[id][0]);expect(effects[id][2],id).toBeLessThan(effects[id][1]);}
  for(const id of ['magnum','sniper','rocket']){expect(effects[id][1],id).toBeGreaterThan(effects[id][0]);expect(effects[id][2],id).toBeGreaterThan(effects[id][1]);}
});

test('Ringfall gifts extend suspended inventories and each contestant keeps their perk through a team continue',async({game})=>{
  await combat(game,4);
  const result=await run(game,()=>{
    const perks=['B','E','F','G'];
    for(const q of coop.players)coopWith(q,()=>{state.perk=perks[p.pid];collect(spawnPickup('laser',p.x,p.y));collect(spawnPickup(state.perk==='F'?'laser':'rocket',p.x,p.y));});
    enterCircuitRoom('halo');hState().ready=0;enemies=[];pickups=[];
    for(const q of coop.players)for(const gun of q.hGuns)gun.ammo=1;
    state.phase='intermission';state.giftChosen=false;sponsorGifts=[{type:'ammo',lock:0,x:480,y:280,sponsor:'TEST'}];chooseSponsorGift(sponsorGifts[0]);
    const rounds=coop.players.map(q=>q.hGuns.map(gun=>gun.ammo));enterCircuitRoom('last');
    const restored=coop.players.map(q=>({time:q.weaponT,max:q.weaponMax,level:q.weaponLevel,slots:q.weaponSlots.map(slot=>slot.t),stored:q.storedWeaponT}));
    enterCircuitRoom('halo');state.phase='combat';hState().ready=0;enemies=[];
    for(const q of coop.players)coopWith(q,()=>{if(state.perk==='F')hGun().level=3;p.hHP=1;p.hShield=0;p.invuln=p.shield=p.invulnerabilityT=0;state.lives=1;hitPlayer(1000);});
    const died=coop.players.map(q=>({slots:q.weaponSlots.length,level:q.weaponLevel,gunLevel:q.hGuns[0].level}));
    endRun(false);continueGame();coopSave();
    return{rounds,restored,died,continued:coop.players.map(q=>({perk:q.perk,lives:q.lives,health:q.hHP,guns:q.hGuns.length,weapon:q.hOriginal.weapon,level:q.hOriginal.weaponLevel,slots:q.hOriginal.weaponSlots.length}))};
  });
  expect(result.rounds).toEqual([[5,14],[3,7],[5,14],[9,26]]);
  expect(result.restored).toEqual([
    {time:7.875,max:7.875,level:1,slots:[],stored:7.875},
    {time:3.9375,max:3.9375,level:1,slots:[3.9375,3.9375],stored:0},
    {time:7.875,max:7.875,level:2,slots:[],stored:0},
    {time:8.75,max:8.75,level:1,slots:[],stored:0},
  ]);
  expect(result.died).toEqual(Array.from({length:4},()=>({slots:0,level:1,gunLevel:1})));
  expect(result.continued).toEqual(['B','E','F','G'].map(perk=>({perk,lives:3,health:100,guns:2,weapon:'spread',level:1,slots:perk==='E'?1:0})));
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
  for(const tab of tabs)await run(tab,()=>{const read=coopReadOptions;coopReadOptions=()=>({...read(),iceServers:[]});coopOpen();});
  await run(page,()=>coopStartConnection('host'));const code=await run(page,()=>coop.code);
  await page.locator('#coopPerk').selectOption('D');
  for(const [i,tab] of tabs.slice(1).entries()){
    await tab.locator('#coopCode').fill(code);await run(tab,()=>coopStartConnection('client'));
    await expect.poll(()=>run(tab,()=>coop.myId)).toBe(i+1);await tab.locator('#coopPerk').selectOption(['E','F','G'][i]);await tab.locator('#coopReady').click();
  }
  await expect(page.locator('#coopStart')).toBeEnabled();await page.locator('#coopStart').click();
  for(const tab of tabs)await expect.poll(()=>run(tab,()=>coop.running)).toBe(true);
  await run(page,()=>{
    state.phase='combat';startEncounter('money');enemies=[];pickups=[];
    for(const q of coop.players)coopWith(q,()=>{p.invuln=999;collect(spawnPickup('laser',p.x,p.y));if(state.perk==='E'){collect(spawnPickup('rapid',p.x,p.y));collect(spawnPickup('rocket',p.x,p.y));}if(state.perk==='F'){collect(spawnPickup('laser',p.x,p.y));collect(spawnPickup('laser',p.x,p.y));}});
    state.phase='intermission';state.giftChosen=false;sponsorGifts=[{type:'ammo',lock:0,x:480,y:280,sponsor:'TEST'}];chooseSponsorGift(sponsorGifts[0]);
  });
  await expect.poll(()=>run(tabs[1],()=>p.weaponSlots.map(slot=>[slot.type,slot.t]))).toEqual([['laser',3.9375],['rapid',3.9375],['rocket',3.9375]]);
  await expect.poll(()=>run(tabs[2],()=>p.weaponLevel)).toBe(3);
  await expect.poll(()=>run(tabs[3],()=>({perk:state.perk,time:p.weaponT}))).toEqual({perk:'G',time:8.75});
  expect(await run(page,()=>({perks:coop.players.map(q=>q.perk),time:p.weaponT,packet:new TextEncoder().encode(coopSnapshot()).length}))).toMatchObject({perks:['D','E','F','G'],time:7.875});
  await run(page,()=>{state.phase='combat';for(const q of coop.players)coopWith(q,()=>firePlayer(0));});
  await expect.poll(()=>run(tabs[2],()=>bullets.filter(b=>b.type==='laser'&&b.weaponLevel===3).length)).toBe(3);
  await run(page,()=>enterCircuitRoom('halo'));
  await expect.poll(()=>run(tabs[1],()=>p.hGuns?.map(gun=>gun.ammo))).toEqual([18,56]);
  await expect.poll(()=>run(tabs[3],()=>p.hGuns?.map(gun=>gun.ammo))).toEqual([40,125]);
  for(const tab of tabs)await run(tab,()=>{render();updateHUD(true);});
  await run(page,()=>coopLinkClose([...coop.links.values()].find(link=>link.pid===2)));
  await run(tabs[2],()=>{if(coop.hostLink)coopLinkClose(coop.hostLink);});
  await expect.poll(()=>run(tabs[2],()=>coop.hostLink?.accepted),{timeout:15000}).toBe(true);
  await expect.poll(()=>run(tabs[2],()=>state.perk)).toBe('F');
  expect(await run(page,()=>new TextEncoder().encode(coopSnapshot()).length)).toBeLessThan(65536);
  expect(errors).toEqual([]);
});
