import { readFile } from 'node:fs/promises';
import { test, expect, run } from './helpers/game.mjs';

async function section(game,id){
  if(await game.locator('#menuDevSection').isVisible())await game.locator('#menuDevSection').selectOption(id);
  else await game.locator('#dev-tab-'+id).click();
}

test('the automatic Dev tour plays every main and secret room once and saves no career progress',async({game})=>{
  const result=await run(game,()=>{
    const saved=JSON.stringify({rows:records.rows,streams:records.streams});
    Object.assign(dev.values,{'player.god':true,'tour.delay':.1,'gnt.skipClassChoice':true});
    devStartAll();const route=[...DEV_TOUR_ROUTE],visited=[],stuck=[];
    for(const id of route){
      if(circuit.current!==id||state.mode!=='play'){stuck.push({expected:id,actual:circuit.current,phase:state.phase,mode:state.mode});break;}
      visited.push(id);arcadeDismissRules();state.arcadeInputLock=0;devAction('finishRoom');
      for(let i=0;i<1200&&circuit.current===id&&state.mode==='play';i++){
        if(state.phase==='intermission'&&sponsorGifts.length)devAction('gift');
        update(STEP);
      }
      if(circuit.current===id&&state.mode!=='end'){stuck.push({id,phase:state.phase,wait:dev.tour.wait});break;}
    }
    return {route,rooms:Object.keys(devRoomChoices),visited,stuck,mode:state.mode,won:state.win,tour:dev.tour,recordsUnchanged:saved===JSON.stringify({rows:records.rows,streams:records.streams}),recordRun:records.run,normal:[...CIRCUIT_ROUTE]};
  });
  expect(result.stuck).toEqual([]);expect(result.route).toHaveLength(37);
  expect(new Set(result.route).size).toBe(37);expect([...result.route].sort()).toEqual(result.rooms.sort());
  expect(result.visited).toEqual(result.route);expect(result.mode).toBe('end');expect(result.won).toBe(true);
  expect(result.tour).toMatchObject({active:false,index:36,finished:true});
  expect(result.recordsUnchanged).toBe(true);expect(result.recordRun).toBeNull();expect(result.normal).toHaveLength(9);
  await expect(game.locator('#endEyebrow')).toHaveText('MAP TOUR COMPLETE');
});

test('tour countdown waits for gifts and inspection, supports jumps and refill, and restarts from the first map',async({game})=>{
  const result=await run(game,()=>{
    Object.assign(dev.values,{'player.god':true,'tour.delay':2,'gnt.skipClassChoice':true});devStartAll();
    arcadeDismissRules();state.arcadeInputLock=0;devAction('finishRoom');
    for(let i=0;i<30;i++)update(STEP);
    const gift={room:circuit.current,phase:state.phase,wait:dev.tour.wait};devAction('gift');
    for(let i=0;i<180&&state.phase==='intermission';i++)update(STEP);
    update(STEP);devInspect();const before=dev.tour.wait;devAdvance(60);const after=dev.tour.wait;
    devResume();for(let i=0;i<150&&circuit.current==='money';i++)update(STEP);
    const advanced=circuit.current;
    devEnterRoom('halo');const jump={index:dev.tour.index,id:DEV_TOUR_ROUTE[dev.tour.index],next:devTourNextId()};
    arcadeDismissRules();state.arcadeInputLock=0;p.deadT=0;state.lives=1;dev.values['tour.refill']=true;devTourNext();
    const refill={room:circuit.current,lives:state.lives};menuRestart();const restart={room:circuit.current,index:dev.tour.index};
    devStart('paint');const single=dev.tour;devExit();
    return {gift,before,after,advanced,firstSecret:ROOMS.money.secret,jump,refill,restart,single,active:dev.active,tour:dev.tour};
  });
  expect(result.gift).toEqual({room:'money',phase:'intermission',wait:null});
  expect(result.before).toBeGreaterThan(0);expect(result.after).toBe(result.before);expect(result.advanced).toBe(result.firstSecret);
  expect(result.jump.id).toBe('halo');expect(result.jump.next).toBe('reclaimer');
  expect(result.refill).toEqual({room:'reclaimer',lives:3});expect(result.restart).toEqual({room:'money',index:0});
  expect(result.single).toBeNull();expect(result.active).toBe(false);expect(result.tour).toBeNull();
});

test('tour doors follow the tour through secret rooms and the House; death and continue retain the position',async({game})=>{
  const result=await run(game,()=>{
    Object.assign(dev.values,{'player.god':true,'tour.delay':15});devStartAll();
    const travels=[];
    for(const id of [ROOMS.money.secret,'house']){
      devEnterRoom(id);arcadeDismissRules();state.arcadeInputLock=0;state.phase='secretExit';roomRecord().cleared=true;
      const port=portalList()[0],expected=devTourNextId();p.x=doors[port.side].x;p.y=BOUNDS.t;transition(port.to,port.side);
      for(let i=0;i<360&&circuit.current===id;i++)update(STEP);
      travels.push({port,next:circuit.current,expected,index:dev.tour.index});
    }
    devEnterRoom('cross');const index=dev.tour.index;endRun(false);continueGame();
    return {doors:travels,index,after:dev.tour.index,room:circuit.current,mode:state.mode,active:dev.tour.active,records:records.run};
  });
  for(const row of result.doors){expect(row.port.side).toBe(0);expect(row.port.to).toBe(row.expected);expect(row.next).toBe(row.expected);}
  expect(result.after).toBe(result.index);expect(result.room).toBe('cross');expect(result.mode).toBe('play');expect(result.active).toBe(true);expect(result.records).toBeNull();
});

test('the Diagnostics section selects fields, position, text size and a key; held keys and editing cannot double-toggle',async({game})=>{
  await game.keyboard.press('F8');await section(game,'diagnostics');
  await game.locator('#dev-inspect-stats').check();await game.locator('#dev-inspect-movement').check();
  await game.locator('#dev-inspect-perks').uncheck();await game.locator('#dev-inspect-timing').uncheck();
  await game.locator('#dev-inspect-key').selectOption('F7');await game.locator('#dev-inspect-position').selectOption('bottom-right');await game.locator('#dev-inspect-size').selectOption('large');
  await section(game,'quick');await game.locator('#dev-test-mode').selectOption('all');
  await expect(game.locator('#devStart')).toHaveText('PLAY ALL 37 MAPS');await game.locator('#devStart').click();
  await run(game,()=>{arcadeDismissRules();state.arcadeInputLock=0;devUpdateBadge();});
  const panel=game.locator('#devDiagnostics');await expect(panel).toBeVisible();
  await expect(panel).toHaveAttribute('data-position','bottom-right');await expect(panel).toHaveAttribute('data-size','large');
  expect(await panel.locator('[data-diagnostic]').evaluateAll(els=>els.map(el=>el.dataset.diagnostic))).toEqual(['player','movement','weapons']);
  await game.keyboard.down('F7');await game.keyboard.down('F7');await game.keyboard.up('F7');await expect(panel).toBeHidden();
  await game.keyboard.press('F7');await expect(panel).toBeVisible();
  await game.keyboard.press('Control+F7');await expect(panel).toBeVisible();
  await game.locator('#devDiagToggle').click();await expect(panel).toBeHidden();await expect(game.locator('#devDiagToggle')).toHaveAttribute('aria-pressed','false');
  await game.locator('#devDiagToggle').click();await expect(panel).toBeVisible();
  await game.keyboard.press('F9');await expect(game.locator('#devDock')).toBeVisible();await expect(panel).toBeVisible();
  await game.keyboard.press('F8');await game.locator('#devSearch').fill('health');await game.keyboard.press('F7');
  expect(await run(game,()=>dev.values['inspect.stats'])).toBe(true);
  await game.locator('#devClose').click();await game.keyboard.press('F7');await expect(panel).toBeHidden();
});

test('weapon diagnostics agree with actual standard and themed firing without mutating the simulation',async({game})=>{
  const result=await run(game,()=>{
    Object.assign(dev.values,{'player.god':true,'gnt.skipClassChoice':true,'player.fireRate':1.7,'player.damage':2,'boost.damage':2,'boost.rate':3});devStart('money');
    arcadeDismissRules();state.arcadeInputLock=0;state.phase='combat';const rows=[];
    for(const id of Object.keys(WEAPONS)){
      devEquip(id);dev.values['weapon.'+id+'.damage']=1.5;p.fireT=0;p.aim=0;bullets=[];enemies=[];
      const muzzle=playerMuzzle(),target=Object.assign(spawnEnemy('grunt'),{x:muzzle.x+60,y:muzzle.y,hp:1000,maxHp:1000,spawn:0});
      const stats=devWeaponStats()[0];firePlayer(0);
      rows.push({name:id,expected:stats.interval,actual:p.fireT,multiplier:stats.damageMultiplier,base:stats.baseDamage,damage:stats.damage,actualDamage:bullets[0]?.damage??1000-target.hp,burn:stats.burnDamage,actualBurn:target.burnDmg});
    }
    const themed=[];
    for(const id of ['gauntlet','robotron','halo','paint']){
      devEnterRoom(id);devLoadout();arcadeDismissRules();state.arcadeInputLock=0;state.phase='combat';p.fireT=0;bullets=[];
      if(id==='gauntlet')devEquip('blaster');if(id==='robotron'){devEquip('blaster');rState().stage='wave';rState().ready=0;}
      if(id==='halo'){hState().ready=0;hState().stage='relays';p.hSlot=0;}
      if(id==='paint')devEquip('blaster');
      const stats=devWeaponStats()[0];firePlayer(0);
      themed.push({id,expected:stats.interval,actual:p.fireT,damage:stats.damage,shotDamage:bullets.at(-1)?.damage,multiplier:stats.damageMultiplier,perk:currentPerk()});
    }
    devEquip('laser');const charger=devWeaponStats()[0];
    const snapshot=JSON.stringify({state,p,bullets,enemies}),random=Math.random;let unchanged;
    try{Math.random=()=>{throw new Error('Diagnostics consumed randomness');};for(let i=0;i<20;i++){devDiagnosticSections();devSnapshot();}unchanged=snapshot===JSON.stringify({state,p,bullets,enemies});}finally{Math.random=random;}
    return {rows,themed,charger,unchanged,input:devDiagnosticSections().find(s=>s.id==='input').values};
  });
  const defaults={blaster:1,spread:1,rapid:1,laser:1.6,rocket:5.5,minigun:1.12,flame:.62};
  for(const row of result.rows){expect(row.actual,row.name).toBeCloseTo(row.expected,8);expect(row.multiplier).toBeCloseTo(4.2);expect(row.base,row.name).toBe(defaults[row.name]);expect(row.damage).toBeCloseTo(defaults[row.name]*4.2);expect(row.actualDamage,row.name).toBeCloseTo(row.damage,8);if(row.name==='flame')expect(row.actualBurn).toBeCloseTo(row.burn,8);}
  for(const row of result.themed){expect(row.actual,row.id).toBeCloseTo(row.expected,8);expect(row.multiplier).toBeCloseTo(2.8);expect(row.perk).toBeNull();if(row.damage!==undefined)expect(row.shotDamage,row.id).toBeCloseTo(row.damage,8);}
  expect(result.charger).toMatchObject({family:'Paint',name:'SPLAT CHARGER',interval:null});expect(result.unchanged).toBe(true);expect(result.input).toContainEqual(['Aim','0.0°']);
});

test('base damage tuning matches hits, Specialist rockets, burns and the House, and stays local to tests',async({game})=>{
  const result=await run(game,()=>{
    Object.assign(dev.values,{'player.god':true,'player.damage':2,'boost.damage':2,'test.perk':'F','weapon.flame.burnDamage':3,'weapon.flame.burnPower':.5,'weapon.flame.bossDamage':4});devStart('money');
    arcadeDismissRules();state.arcadeInputLock=0;state.phase='combat';p.x=400;p.y=350;p.aim=0;
    const rows=[];
    for(const id of Object.keys(WEAPONS))for(const base of [2.75,0]){
      devEquip(id);p.weaponLevel=3;p.fireT=0;enemies=[];bullets=[];dev.values['weapon.'+id+'.baseDamage']=base;dev.values['weapon.'+id+'.damage']=1.5;
      const muzzle=playerMuzzle(),target=Object.assign(spawnEnemy('grunt'),{x:muzzle.x+60,y:muzzle.y,hp:1000,maxHp:1000,spawn:0});
      const stats=devWeaponStats()[0];firePlayer(0);
      rows.push({id,base,stats,actual:bullets[0]?.damage??1000-target.hp,burn:target.burnDmg});
    }
    devEnterRoom('house');devEquip('flame');state.phase='boss';boss.transitionT=0;p.x=boss.x-60;p.y=boss.y;p.aim=0;p.fireT=0;
    const before=boss.hp,flame=devWeaponStats()[0];firePlayer(0);const houseHit=before-boss.hp;
    devEnterRoom('money');devEquip('rocket');state.phase='combat';p.fireT=0;bullets=[];state.boosts.damage=0;state.perk='A';dev.active=false;firePlayer(0);const normal=bullets[0].damage;
    dev.active=true;coop.running=true;p.fireT=0;bullets=[];firePlayer(0);const online=bullets[0].damage;coop.running=false;
    return {rows,flame,houseHit,normal,online};
  });
  for(const row of result.rows){
    const multiplier=4.2*(row.id==='rocket'?1.5:1);
    expect(row.stats.baseDamage).toBe(row.base);expect(row.stats.damage).toBeCloseTo(row.base*multiplier,8);expect(row.actual,row.id).toBeCloseTo(row.stats.damage,8);
    if(row.id==='flame'){expect(row.stats.burnDamage).toBeCloseTo(6.3);expect(row.burn).toBeCloseTo(row.stats.burnDamage);}
  }
  expect(result.flame.baseBossDamage).toBe(4);expect(result.flame.bossDamage).toBeCloseTo(16.8);expect(result.houseHit).toBeCloseTo(result.flame.bossDamage);
  expect(result.normal).toBe(5.5);expect(result.online).toBe(5.5);
});

test('ink weapon damage telemetry follows projectiles, swings and Charger charge',async({game})=>{
  const rows=await run(game,()=>{
    Object.assign(dev.values,{'player.god':true,'player.damage':2,'boost.damage':2});devStart('paint');arcadeDismissRules();state.arcadeInputLock=0;state.phase='combat';xData().ready=0;
    p.x=480;p.y=400;p.aim=0;const rows=[];
    for(const id of Object.keys(INK_WEAPONS))for(const charge of id==='laser'?[.18,.36,.72]:[0]){
      devEquip(id);p.fireT=0;p.inkCharge=charge;bullets=[];enemies=[];
      const muzzle=playerMuzzle(),target=Object.assign(spawnEnemy('grunt'),{x:muzzle.x+40,y:muzzle.y,hp:1000,maxHp:1000,spawn:0});
      const stats=devWeaponStats()[0];inkFire(0,false,id==='laser');
      rows.push({id,charge,stats,actual:bullets[0]?.damage??1000-target.hp});
    }
    return rows;
  });
  const bases={blaster:1.4,rapid:.9,spread:3.2,laser:2,rocket:8,minigun:2.3,flame:.72};
  for(const row of rows){expect(row.stats.baseDamage).toBe(bases[row.id]);expect(row.stats.damage).toBeCloseTo((bases[row.id]+(row.id==='laser'?8*row.charge/.72:0))*2.8);expect(row.actual,row.id).toBeCloseTo(row.stats.damage,8);}
});

test('Weapons exposes base damage for every gun and diagnostics show the tuned hit value',async({game},info)=>{
  await game.keyboard.press('F8');await section(game,'weapons');
  for(const [id,value] of Object.entries({blaster:'1',spread:'1',rapid:'1',laser:'1.6',rocket:'5.5',minigun:'1.12',flame:'0.62'})){
    await game.locator('#devWeaponSelect').selectOption(id);
    await expect(game.locator('#dev-weapon-'+id+'-baseDamage')).toBeVisible();await expect(game.locator('#dev-weapon-'+id+'-baseDamage')).toHaveValue(value);
  }
  await expect(game.locator('#dev-weapon-flame-burnDamage')).toHaveValue('2.4');await expect(game.locator('#dev-weapon-flame-bossDamage')).toHaveValue('0.95');
  await game.locator('#devWeaponSelect').selectOption('rocket');await game.locator('#dev-weapon-rocket-baseDamage').fill('7.25');await game.locator('#dev-weapon-rocket-baseDamage').press('Tab');
  await game.locator('#dev-weapon-rocket-damage').fill('2');await game.locator('#dev-weapon-rocket-damage').press('Tab');
  await game.screenshot({path:info.outputPath('weapons-base-damage.png')});
  await section(game,'quick');await game.locator('#dev-test-room').selectOption('money');await game.locator('#dev-test-weapon').selectOption('rocket');
  await section(game,'diagnostics');await game.locator('#dev-inspect-stats').check();await game.locator('#devStart').click();
  await run(game,()=>{arcadeDismissRules();state.arcadeInputLock=0;devUpdateBadge();});
  const firing=game.locator('#devDiagnostics [data-diagnostic="timing"]');
  await expect(firing).toContainText('Base damage7.25 HP');await expect(firing).toContainText('Hit damage14.50 HP');
  await firing.scrollIntoViewIfNeeded();await game.screenshot({path:info.outputPath('diagnostic-damage.png')});
  await game.reload();await game.locator('#showEnter').click();await game.keyboard.press('F8');await section(game,'weapons');await game.locator('#devWeaponSelect').selectOption('rocket');
  await expect(game.locator('#dev-weapon-rocket-baseDamage')).toHaveValue('7.25');await game.locator('[data-reset="weapon-rocket"]').click();await expect(game.locator('#dev-weapon-rocket-baseDamage')).toHaveValue('5.5');
});

test('diagnostics preserve reserve and linked inventories and explain inactive themed perks',async({game})=>{
  const data=await run(game,()=>{
    Object.assign(dev.values,{'test.perk':'E','test.weapon':'spread','test.stored':'rocket','test.third':'laser'});devStart('money');
    const linked=devWeaponStats();dev.values['test.perk']='B';devLoadout();const reserve=devWeaponStats();
    devEnterRoom('halo');const perks=devDiagnosticSections().find(s=>s.id==='perks'),halo=devWeaponStats();
    return {linked,reserve,perks,halo};
  });
  expect(data.linked).toHaveLength(3);expect(data.linked.every(w=>w.active)).toBe(true);
  expect(data.reserve).toHaveLength(2);expect(data.reserve[1]).toMatchObject({id:'rocket',active:false,family:'Reserve'});
  expect(data.perks.values).toContainEqual(['Effective perk','Disabled in this room']);expect(data.halo).toHaveLength(2);expect(data.halo.filter(w=>w.active)).toHaveLength(1);
});

test('diagnostics and tour settings round-trip through imports and reports without enabling normal or online tests',async({game})=>{
  await game.keyboard.press('F8');await section(game,'presets');
  const settings={version:1,kind:'bmbp-dev-settings',values:{'inspect.stats':true,'inspect.key':'F6','inspect.position':'top-right','inspect.size':'large','inspect.room':true,'test.mode':'all','tour.delay':99,'unknown.setting':'ignored'}};
  await game.locator('#devImportFile').setInputFiles({name:'test-settings.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(settings))});
  expect(await run(game,()=>({active:dev.active,delay:dev.values['tour.delay'],key:dev.values['inspect.key']}))).toEqual({active:false,delay:15,key:'F6'});
  const before=await run(game,()=>JSON.stringify(dev.values));settings.values['inspect.key']='KeyW';
  await game.locator('#devImportFile').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(settings))});
  await expect(game.locator('#devStatus')).toContainText('Import failed');expect(await run(game,()=>JSON.stringify(dev.values))).toBe(before);
  await game.reload();await expect(game.locator('#devInspectBar')).toBeHidden();
  expect(await run(game,()=>({active:dev.active,tour:dev.tour,key:dev.values['inspect.key'],mode:dev.values['test.mode']}))).toEqual({active:false,tour:null,key:'F6',mode:'all'});
  const blocked=await run(game,()=>{coop.role='host';devStartAll();const active=dev.active;coop.role='solo';return active;});expect(blocked).toBe(false);
  await game.locator('#showEnter').click();await game.keyboard.press('F8');await game.locator('#devStart').click();
  await run(game,()=>{arcadeDismissRules();state.arcadeInputLock=0;});await game.keyboard.press('F8');await section(game,'presets');
  const download=game.waitForEvent('download');await game.locator('#devReport').click();const report=JSON.parse(await readFile(await (await download).path(),'utf8'));
  expect(report.tour).toMatchObject({index:0,active:true});expect(report.tour.route).toHaveLength(37);expect(report.diagnostics.some(s=>s.id==='player')).toBe(true);expect(report.weaponStats.length).toBeGreaterThan(0);
  await game.locator('#devExit').click();await game.locator('#startBtn').click();await game.locator('#perkA').click();
  expect(await run(game,()=>({active:dev.active,tour:dev.tour,route:CIRCUIT_ROUTE.length}))).toEqual({active:false,tour:null,route:9});await expect(game.locator('#devDiagnostics')).toBeHidden();
});
