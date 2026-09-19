import { test, expect, run, combat } from './helpers/game.mjs';

async function diagnostics(game){
  if(await game.locator('#menuDevSection').isVisible())await game.locator('#menuDevSection').selectOption('diagnostics');
  else await game.locator('#dev-tab-diagnostics').click();
}

test('actual weapon hits, blasts and burns show their applied damage in local tests',async({game})=>{
  const result=await run(game,()=>{
    Object.assign(dev.values,{'player.god':true,'spawn.stop':true,'inspect.stats':false});devStart('money');
    arcadeDismissRules();state.arcadeInputLock=0;state.phase='combat';p.x=400;p.y=350;p.aim=0;
    const rows=[];
    for(const id of Object.keys(WEAPONS)){
      devEquip(id);p.fireT=0;enemies=[];bullets=[];floaters=[];
      const muzzle=playerMuzzle(),target=Object.assign(spawnEnemy('grunt'),{x:muzzle.x+60,y:muzzle.y,hp:1000,maxHp:1000,spawn:0,speed:0});
      buildGrid();firePlayer(0);for(let i=0;i<30;i++)updateBullets(STEP);
      rows.push({id,lost:1000-target.hp,numbers:floaters.filter(f=>f.damage).map(f=>Number(f.text))});
      if(id==='flame'){
        floaters=[];target.burnTick=0;const before=target.hp;updateEnemies(.2);
        rows.push({id:'burn',lost:before-target.hp,numbers:floaters.filter(f=>f.damage).map(f=>Number(f.text))});
      }
    }
    floaters=[];enemies=[];const zombie=Object.assign(spawnEnemy('zbrute'),{hp:100,maxHp:100,spawn:0});damageEnemy(zombie,2,false,'fire');
    const fire={lost:100-zombie.hp,text:floaters.find(f=>f.damage)?.text};
    floaters=[];const target=Object.assign(spawnEnemy('grunt'),{hp:.75,spawn:0});damageEnemy(target,999);
    const lethal={dead:target.dead,text:floaters.find(f=>f.damage)?.text};
    return {rows,fire,lethal,stats:dev.values['inspect.stats']};
  });
  for(const row of result.rows){expect(row.lost,row.id).toBeGreaterThan(0);expect(row.numbers.length,row.id).toBeGreaterThan(0);expect(row.numbers.reduce((a,b)=>a+b,0),row.id).toBeCloseTo(row.lost,2);}
  expect(result.fire).toEqual({lost:3,text:'3'});expect(result.lethal).toEqual({dead:true,text:'0.75'});expect(result.stats).toBe(false);
});

test('blocked hits are silent and bosses show armor-adjusted, phase-limited health loss',async({game})=>{
  const result=await run(game,()=>{
    Object.assign(dev.values,{'player.god':true,'spawn.stop':true,'gnt.skipClassChoice':true});devStart('money');arcadeDismissRules();state.arcadeInputLock=0;
    const numbers=()=>floaters.filter(f=>f.damage).map(f=>f.text),blocked=[];
    for(const patch of [{spawn:1},{dead:true,spawn:0},{claimable:true,spawn:0}]){
      floaters=[];const e=Object.assign(spawnEnemy('grunt'),patch);damageEnemy(e,10);blocked.push(numbers());
    }
    floaters=[];damageEnemy(Object.assign(spawnEnemy('grunt'),{spawn:0}),0);blocked.push(numbers());
    devEnterRoom('robotron');arcadeDismissRules();rState().ready=0;rState().stage='wave';
    floaters=[];damageEnemy(Object.assign(spawnEnemy('rHulk'),{spawn:0}),50);blocked.push(numbers());
    devEnterRoom('gauntlet');arcadeDismissRules();floaters=[];
    damageEnemy(Object.assign(spawnEnemy('gDeath'),{spawn:0}),50);blocked.push(numbers());
    devEnterRoom('tilt');arcadeDismissRules();const engine=Object.assign(spawnEnemy('tEngine'),{spawn:0,tPause:0,tOpen:false,tPhase:1,hp:90,maxHp:90});
    floaters=[];damageEnemy(engine,90,false,'pinball');blocked.push(numbers());engine.tOpen=true;damageEnemy(engine,90,false,'normal');blocked.push(numbers());
    damageEnemy(engine,90,false,'pinball');const tilt={hp:engine.hp,text:numbers()};
    devEnterRoom('powder');arcadeDismissRules();state.phase='combat';const foreman=Object.assign(xSpawn('xForeman',480,220),{spawn:0});
    floaters=[];damageEnemy(foreman,10);const armor=numbers();floaters=[];foreman.hp=foreman.maxHp;damageEnemy(foreman,999,false,'powder');const phase=numbers();
    floaters=[];damageEnemy(foreman,99,false,'powder');blocked.push(numbers());
    devEnterRoom('haunted');arcadeDismissRules();state.phase='combat';const ghost=Object.assign(xSpawn('xWisp',480,220),{spawn:0,hp:6});
    floaters=[];damageEnemy(ghost,999);const haunted={hp:ghost.hp,text:numbers()};floaters=[];damageEnemy(ghost,2);blocked.push(numbers());
    devEnterRoom('house');arcadeDismissRules();state.phase='boss';boss.transitionT=0;boss.maxHp=90;boss.hp=90;boss.phase=1;
    floaters=[];damageBoss(999);const house={hp:boss.hp,text:numbers()};floaters=[];damageBoss(99);blocked.push(numbers());
    return {blocked,tilt,armor,phase,haunted,house};
  });
  expect(result.blocked.every(a=>a.length===0)).toBe(true);
  expect(result.tilt).toEqual({hp:60,text:['30']});expect(result.armor).toEqual(['0.25']);expect(result.phase).toEqual(['60']);
  expect(result.haunted).toEqual({hp:1,text:['5']});expect(result.house).toEqual({hp:60,text:['30']});
});

test('Ringfall reports shield absorption separately from health and never doubles a hit',async({game})=>{
  const result=await run(game,()=>{
    devStart('halo');arcadeDismissRules();state.arcadeInputLock=0;hState().ready=0;state.phase='combat';
    const target=Object.assign(spawnEnemy('hElite'),{spawn:0,hp:100,maxHp:100,hShield:20,hShieldMax:20});
    const hit=(damage,kind)=>{floaters=[];hDamage(target,damage,kind);return {hp:target.hp,shield:target.hShield,numbers:floaters.filter(f=>f.damage).map(f=>({text:f.text,color:f.color}))};};
    const plasma=hit(2,'plasma'),overcharge=hit(1,'overcharge'),health=hit(2,'precision');
    target.hShield=5;const blast=hit(10,'blast');return {plasma,overcharge,health,blast};
  });
  expect(result.plasma.hp).toBe(100);expect(result.plasma.shield).toBeCloseTo(14.4);expect(result.plasma.numbers).toEqual([{text:'5.6',color:'#83e7ff'}]);
  expect(result.overcharge).toEqual({hp:100,shield:0,numbers:[{text:'14.4',color:'#83e7ff'}]});
  expect(result.health).toEqual({hp:96,shield:0,numbers:[{text:'4',color:'#ffe6a1'}]});
  expect(result.blast.numbers).toEqual([{text:'5',color:'#83e7ff'},{text:'6.43',color:'#ffe6a1'}]);expect(result.blast.hp).toBeCloseTo(96-(10-5/1.4));
});

test('the Diagnostics toggle applies immediately, persists, imports and resets without enabling normal play',async({game})=>{
  await game.keyboard.press('F8');await diagnostics(game);const toggle=game.locator('#dev-inspect-damageNumbers');
  await expect(toggle).toBeChecked();await toggle.uncheck();
  await game.reload();await game.locator('#showEnter').click();await game.keyboard.press('F8');await diagnostics(game);
  await expect(toggle).not.toBeChecked();expect(await run(game,()=>dev.active)).toBe(false);
  await toggle.check();await run(game,()=>{devStart('money');arcadeDismissRules();state.arcadeInputLock=0;const e=Object.assign(spawnEnemy('grunt'),{spawn:0,hp:100,maxHp:100});damageEnemy(e,2);});
  expect(await run(game,()=>floaters.filter(f=>f.damage).length)).toBe(1);
  await game.keyboard.press('F8');await diagnostics(game);await toggle.uncheck();
  expect(await run(game,()=>{damageEnemy(enemies.at(-1),2);return floaters.filter(f=>f.damage).length;})).toBe(0);
  await toggle.check();
  const result=await run(game,()=>{
    damageEnemy(enemies.at(-1),2);const enabled=floaters.filter(f=>f.damage).length;
    devLoadValues({'inspect.damageNumbers':false},'Imported settings');const imported={enabled:dev.values['inspect.damageNumbers'],count:floaters.filter(f=>f.damage).length};
    devResetGroup('damageFeedback');const reset=dev.values['inspect.damageNumbers'];devExit();
    return {enabled,imported,reset,active:dev.active,count:floaters.filter(f=>f.damage).length};
  });
  expect(result).toEqual({enabled:1,imported:{enabled:false,count:0},reset:true,active:false,count:0});
  await combat(game);expect(await run(game,()=>{damageEnemy(Object.assign(spawnEnemy('grunt'),{spawn:0}),1);return floaters.filter(f=>f.damage).length;})).toBe(0);
  await combat(game,2);expect(await run(game,()=>{dev.active=true;damageEnemy(Object.assign(spawnEnemy('grunt'),{spawn:0}),1);dev.active=false;return floaters.filter(f=>f.damage).length;})).toBe(0);
});

test('numbers rise, fade, pause and expire without displacing reward text or surviving room changes',async({game})=>{
  const result=await run(game,()=>{
    Object.assign(dev.values,{'player.god':true,'spawn.stop':true});devStart('money');arcadeDismissRules();state.arcadeInputLock=0;state.phase='combat';
    floaters=[];const target=Object.assign(spawnEnemy('grunt'),{spawn:0,hp:10000,maxHp:10000,speed:0});
    for(let i=0;i<15;i++)floatText('REWARD '+i,200,200);for(let i=0;i<80;i++)damageEnemy(target,.001);
    const capped={total:floaters.length,hits:floaters.filter(f=>f.damage).length,rewards:floaters.filter(f=>!f.damage).length,tiny:floaters.at(-1).text};
    floatText('EXTRA LIFE',200,200);const rewardKept=floaters.some(f=>f.text==='REWARD 0')&&floaters.some(f=>f.text==='EXTRA LIFE');
    const calls=[],original=ctx.fillText;ctx.fillText=function(text,x,y){calls.push({text,x,y,alpha:this.globalAlpha});};
    try{
      floaters=[];damageEnemy(target,1.25);drawDamageNumbers();const first=calls.at(-1);
      pauseGame();const before=floaters[0].t;update(.3);const paused=floaters[0].t;resumeGame();
      updateEffects(.7);drawDamageNumbers();const later=calls.at(-1);updateEffects(.2);const expired=floaters.filter(f=>f.damage).length;
      damageEnemy(target,2);devEnterRoom('motor');return {capped,rewardKept,first,later,before,paused,expired,roomCount:floaters.filter(f=>f.damage).length};
    }finally{ctx.fillText=original;}
  });
  expect(result.capped).toEqual({total:35,hits:20,rewards:15,tiny:'<0.01'});expect(result.rewardKept).toBe(true);
  expect(result.first.text).toBe('1.25');expect(result.later.y).toBeLessThan(result.first.y);expect(result.later.alpha).toBeLessThan(result.first.alpha);
  expect(result.paused).toBe(result.before);expect(result.expired).toBe(0);expect(result.roomCount).toBe(0);
});

test('every room renderer draws readable damage independently of the stats panel',async({game},info)=>{
  const result=await run(game,()=>{
    Object.assign(dev.values,{'player.god':true,'spawn.stop':true,'gnt.skipClassChoice':true,'inspect.stats':false});devStart('money');
    const rooms=['money','geometry','gauntlet','tilt','robotron','halo','powder','haunted','paint','drift','train'],draws=[],original=ctx.fillText;
    ctx.fillText=function(text,x,y){if(text==='7.25')draws.push({room:circuit.current,x,y});return original.call(this,text,x,y);};
    try{for(const id of rooms){devEnterRoom(id);arcadeDismissRules();state.arcadeInputLock=0;floaters=[];floatDamage({x:480,y:280,r:15},7.25);render();}return {rooms,draws};}finally{ctx.fillText=original;}
  });
  expect(result.draws.map(d=>d.room)).toEqual(result.rooms);expect(result.draws.every(d=>Number.isFinite(d.x)&&Number.isFinite(d.y))).toBe(true);
  await run(game,()=>{devEnterRoom('money');arcadeDismissRules();state.arcadeInputLock=0;state.phase='combat';enemies=[];p.x=400;p.y=350;p.aim=0;const e=Object.assign(spawnEnemy('tank'),{x:500,y:350,hp:100,maxHp:100,spawn:0});damageEnemy(e,7.25);updateEffects(.15);damageEnemy(e,1.12);render();});
  await game.screenshot({path:info.outputPath('floating-damage-numbers.png')});
  await game.setViewportSize({width:390,height:844});
  const portrait=await run(game,()=>{
    syncViewport();cameraChoices.portrait='all';adaptiveLayout();cameraMotion.start-=1500;cameraLayout();
    const calls=[],original=ctx.fillText;ctx.fillText=function(text,x,y){if(['7.25','1.12'].includes(text)){const m=this.getTransform(),point=new DOMPoint(x,y).matrixTransform(m),width=this.measureText(text).width;calls.push({text,x:point.x,y:point.y,width:width*m.a,b:m.b,c:m.c});}return original.call(this,text,x,y);};
    try{render();return {width:view.w,rotation:view.rotation,calls};}finally{ctx.fillText=original;}
  });
  expect(portrait.width).toBe(390);expect(Math.abs(portrait.rotation)).toBeCloseTo(Math.PI/2);expect(portrait.calls).toHaveLength(2);
  for(const draw of portrait.calls){expect(draw.b).toBeCloseTo(0);expect(draw.c).toBeCloseTo(0);}
  expect(Math.abs(portrait.calls[0].x-portrait.calls[1].x)).toBeGreaterThan((portrait.calls[0].width+portrait.calls[1].width)/2);
  await game.screenshot({path:info.outputPath('floating-damage-numbers-portrait.png')});
});
