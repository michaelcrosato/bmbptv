import { test, expect, run, combat } from './helpers/game.mjs';

const themes=['powder','haunted','paint','drift','train'];
async function enter(game,id){
  await game.evaluate(id=>window.__gameTest(`enterCircuitRoom(${JSON.stringify(id)}); arcadeDismissRules();state.arcadeInputLock=0; xData().ready=0; xData().stage='objective'; xData().spawnT=999; xData().supplyT=999;`),id);
}

for(const id of themes)test(`${id} starts, renders, pauses and returns from its secret without resetting completion`,async({game},info)=>{
  await combat(game,2);await enter(game,id);
  const result=await run(game,()=>{
    for(let i=0;i<180;i++)update(STEP);render();updateHUD(true);
    const first={id:xData().id,positions:coop.players.map(q=>[q.x,q.y]),time:xData().time};
    pauseGame();update(2);const frozen=xData().time===first.time;resumeGame();
    xFinish();const summary={...roomRecord().xSummary},parent=circuit.current;
    state.giftChosen=true;sponsorGifts=[];enterCircuitRoom(roomDef().secret);enterCircuitRoom(parent);
    render();return{first,frozen,stage:xData().stage,cleared:roomRecord().cleared,summary:roomRecord().xSummary,same:JSON.stringify(summary)===JSON.stringify(roomRecord().xSummary),ports:portalList().length};
  });
  expect(result.first.id).toBe(id);expect(result.first.positions.flat().every(Number.isFinite)).toBe(true);
  expect(result).toMatchObject({frozen:true,stage:'clear',cleared:true,same:true});expect(result.ports).toBeGreaterThan(0);
  await game.screenshot({path:info.outputPath(`${id}-clear.png`)});
});

test('Powder Keg limits personal bombs, chains TNT, and lets pillars and bricks stop cross blasts',async({game})=>{
  await combat(game);await enter(game,'powder');
  const r=await run(game,()=>{
    const x=xData();const planted=[];
    for(const col of[3,5,7,9]){Object.assign(p,xCellCenter(col));p.xCD=0;planted.push(xAction());}
    p.x=120;p.y=424;xDetonate(x.bombs.find(b=>b.cell===3));
    const chain=x.stats.chain;
    x.grid.fill(0);x.bombs=[];x.grid[17+4]=1;x.grid[17+6]=2;
    const bomb={id:++x.nextId,cell:17+5,...xCellCenter(17+5),fuse:0,owner:0};x.bombs.push(bomb);xDetonate(bomb);
    const blast=x.blasts.at(-1).cells;
    return{planted,chain,pillar:x.grid[17+4],brick:x.grid[17+6],stops:!blast.includes(17+3)&&!blast.includes(17+7)};
  });
  expect(r).toEqual({planted:[true,true,true,false],chain:8,pillar:1,brick:0,stops:true});
});

test('Powder Keg opens all magazines and requires three Foreman phases with bomb damage',async({game})=>{
  await combat(game);await enter(game,'powder');
  const r=await run(game,()=>{
    const x=xData();for(const cell of [2*17+2,2*17+14,4*17+8]){
      x.grid[cell-1]=0;const b={id:++x.nextId,cell:cell-1,...xCellCenter(cell-1),owner:0};x.bombs.push(b);xDetonate(b);
    }
    xStep(STEP);const e=xBoss();e.spawn=0;const before=e.hp;damageEnemy(e,10);const armor=before-e.hp,phases=[];
    for(let i=0;i<3;i++){e.xPause=0;damageEnemy(e,9999,false,'powder');phases.push(e.xPhase);}
    const score=state.score;xDefeat(e);return{caches:x.stats.caches,armor,phases,dead:e.dead,clear:roomRecord().cleared,once:score===state.score,gifts:sponsorGifts.length};
  });
  expect(r).toMatchObject({caches:3,armor:.25,phases:[2,3,3],dead:true,clear:true,once:true,gifts:3});
});

test('Haunted Hotel requires weakening, exclusive tethers, sustained trap contact and capture credit',async({game})=>{
  await combat(game,2);await enter(game,'haunted');
  const r=await run(game,()=>{
    const e=xSpawn('xWisp',180,180);e.spawn=0;p.x=180;p.y=248;p.aim=-Math.PI/2;
    const healthy=xAction();damageEnemy(e,9999,false,'wipe');const weak={hp:e.hp,dead:e.dead};
    const tether=xAction();coopWith(coop.players[1],()=>{p.x=180;p.y=248;p.aim=-Math.PI/2;});
    const other=coopWith(coop.players[1],()=>xAction());
    for(let i=0;i<20;i++)xStep(STEP);const premature=e.dead;for(let i=0;i<20;i++)xStep(STEP);
    const captured=e.dead;const before=state.kills;xCapture(e,0);
    return{healthy,weak,tether,other,premature,captured,once:before===state.kills,captures:xData().stats.captures,mask:xData().stats.trapMask,tetherAfter:coop.players[0].xTether,credits:coop.players.map(q=>q.record.stats.kills)};
  });
  expect(r).toMatchObject({healthy:false,weak:{hp:1,dead:false},tether:true,other:false,premature:false,captured:true,once:true,captures:1,mask:1,tetherAfter:-1,credits:[1,0]});
});

test('Haunted Hotel counts unique swing victims and releases a disconnected owner',async({game})=>{
  await combat(game,2);await enter(game,'haunted');
  const r=await run(game,()=>{
    const q=coop.players[1];q.x=400;q.y=300;q.aim=0;const e=xSpawn('xWisp',450,300);e.spawn=0;e.xWeak=7;
    coopWith(q,()=>xAction());
    for(let i=0;i<4;i++){const victim=xSpawn('xBellhop',455,300+i);victim.spawn=0;}
    for(let i=0;i<25;i++){q.aim=i%2?.7:-.7;xStep(STEP);}
    const count=xData().stats.swingBest;q.connected=false;xStep(STEP);
    return{count,released:e.xHeld===-1};
  });
  expect(r.count).toBe(4);expect(r.released).toBe(true);
});

test('the Night Porter survives guns through all phases and must be captured to finish',async({game})=>{
  await combat(game);await enter(game,'haunted');
  const r=await run(game,()=>{
    xData().stats.captures=9;xStep(STEP);const e=xBoss(),phases=[];e.spawn=0;
    for(let i=0;i<3;i++){e.xPause=0;damageEnemy(e,99999);phases.push(e.xPhase);}
    const gunDead=e.dead;e.x=180;e.y=180;p.x=180;p.y=248;p.aim=-Math.PI/2;xAction();for(let i=0;i<40;i++)xStep(STEP);
    return{phases,gunDead,dead:e.dead,clear:roomRecord().cleared,captures:xData().stats.captures};
  });
  expect(r).toEqual({phases:[2,3,3],gunDead:false,dead:true,clear:true,captures:10});
});

test('all seven ink weapons paint and Triple Threat leaves only the equipped ink attack',async({game})=>{
  await combat(game);await enter(game,'paint');
  const r=await run(game,()=>{
    p.x=200;p.y=400;state.perk='D';const guns=[];
    for(const type of Object.keys(WEAPONS)){
      xData().paint.fill(0);bullets=[];p.weapon=type;p.weaponT=7;p.fireT=0;p.inkCharge=.72;firePlayer(0,true);if(type==='laser')inkPlayerTick(0,{firing:false,angle:0});for(let i=0;i<20;i++)updateBullets(STEP);
      guns.push({type,paint:xPaintShare()});
    }
    state.perk='E';resetWeaponInventory();for(const id of['rapid','spread','laser'])collect(spawnPickup(id,p.x,p.y));
    xData().paint.fill(0);bullets=[];p.fireT=0;p.inkCharge=.72;firePlayer(0,true);inkPlayerTick(0,{firing:false,angle:0});updateBullets(.2);
    return{guns,types:[...new Set(bullets.map(b=>b.inkKind))],slots:p.weaponSlots.length,weapon:p.weapon,paint:xPaintShare()};
  });
  expect(r.guns).toHaveLength(7);expect(r.guns.every(q=>q.paint>0)).toBe(true);
  expect(r.types).toEqual([]);expect(r.slots).toBe(0);expect(r.weapon).toBe('laser');expect(r.paint).toBeGreaterThan(0);
});

test('Paint the Town boosts movement, requires painted press holds, and exposes the Director through its floor',async({game})=>{
  await combat(game);await enter(game,'paint');
  const r=await run(game,()=>{
    const x=xData();p.x=192;p.y=168;const plain=xMotion({mx:1,my:0},200,.1).dx;xStep(4);const unpainted=x.pads[0].progress;
    xPaintDisk(p.x,p.y,60,1);const painted=xMotion({mx:1,my:0},200,.1).dx;
    for(const pad of x.pads){p.x=pad.x;p.y=pad.y;xPaintDisk(p.x,p.y,60,1);xStep(3.9);if(pad.done)throw Error('Press captured too early');xStep(.11);}
    const e=xBoss();e.spawn=0;const before=e.hp;damageEnemy(e,10);const armored=before-e.hp;
    xPaintDisk(e.x,e.y,50,1);const exposed=e.hp;damageEnemy(e,10);const damage=exposed-e.hp;
    const phases=[];for(let i=0;i<3;i++){e.xPause=0;damageEnemy(e,99999);phases.push(e.xPhase);}
    return{plain,painted,unpainted,presses:x.pads.filter(q=>q.done).length,armored,damage,phases,clear:roomRecord().cleared};
  });
  expect(r).toMatchObject({plain:20,painted:27,unpainted:0,presses:3,damage:10,phases:[2,3,3],clear:true});expect(r.armored).toBeCloseTo(.6);
});

test('Star Drift keeps inertia and recoil, brakes once per cooldown, and releases cargo on death',async({game})=>{
  await combat(game);await enter(game,'drift');
  const r=await run(game,()=>{
    xMotion({mx:1,my:0},240,.1);const thrust=p.xVX;xMotion({mx:0,my:0},240,.1);const coast=p.xVX;xWeaponFire('rocket',0);const recoil=p.xVX;
    const used=xAction(),again=xAction(),stopped=p.xVX;p.xCargo=3;xPlayerDeath(p);
    const cargo={held:p.xCargo,dropped:xData().salvage.length};pauseGame();update(10);const cooldown=p.xCD;resumeGame();xStep(3.6);
    return{thrust,coast,recoil,used,again,stopped,cargo,cooldown,ready:p.xCD,brakes:xData().stats.brakes};
  });
  expect(r.thrust).toBe(51);expect(r.coast).toBeGreaterThan(49);expect(r.recoil).toBeCloseTo(r.coast-25);
  expect(r).toMatchObject({used:true,again:false,stopped:0,cargo:{held:0,dropped:3},cooldown:3.5,ready:0,brakes:1});
});

test('Star Drift supplies 24 salvage, carries three, and defeats the shielded Collector through three phases',async({game})=>{
  await combat(game);await enter(game,'drift');
  const r=await run(game,()=>{
    const x=xData();while(x.rocks.length)xBreakRock(x.rocks[0]);const total=x.salvage.length;
    for(const s of x.salvage)Object.assign(s,{x:200,y:400,vx:0,vy:0});p.x=200;p.y=400;xStep(STEP);const carry=p.xCargo;
    for(let i=0;i<4;i++){p.x=480;p.y=280;xStep(STEP);p.x=200;p.y=400;xStep(STEP);}
    const e=xBoss();e.spawn=0;const shields=x.satellites.length,before=e.hp;damageEnemy(e,10);const armored=before-e.hp;
    for(const s of x.satellites)xHitSurface({target:s,kind:'satellite'},999,0);
    const phases=[];for(let i=0;i<3;i++){e.xPause=0;damageEnemy(e,99999);phases.push(e.xPhase);}
    return{total,carry,delivered:x.stats.delivered,shields,armored,phases,clear:roomRecord().cleared};
  });
  expect(r).toMatchObject({total:24,carry:3,delivered:12,shields:3,phases:[2,3,3],clear:true});expect(r.armored).toBeCloseTo(.35);
});

test('High Noon vaults to another moving roof, carries the passenger and counts return trips',async({game})=>{
  await combat(game);await enter(game,'train');
  const r=await run(game,()=>{
    const x=xData();p.x=220;p.y=344;p.aim=-Math.PI/2;
    const used=xAction(),destination=p.xLeap.car,again=xAction();
    for(let i=0;i<25;i++){xMove(p,0,0,STEP);xStep(STEP);}
    const land=xCarAt(p.x,p.y).id,offset=p.x-x.cars.find(c=>c.id===land).x;
    xStep(.3);const carried=Math.abs(p.x-x.cars.find(c=>c.id===land).x-offset)<.001;
    p.xCD=0;p.aim=Math.PI/2;xAction();for(let i=0;i<25;i++){xMove(p,0,0,STEP);xStep(STEP);}
    p.xCD=0;p.aim=-Math.PI/2;xAction();for(let i=0;i<25;i++){xMove(p,0,0,STEP);xStep(STEP);}
    return{used,again,destination,land,carried,vaults:x.stats.vaults,finite:Number.isFinite(p.x+p.y)};
  });
  expect(r).toEqual({used:true,again:false,destination:3,land:3,carried:true,vaults:2,finite:true});
});

test('High Noon collects all cargo, exposes the boiler after volleys and keeps three finale phases',async({game})=>{
  await combat(game);await enter(game,'train');
  const r=await run(game,()=>{
    const x=xData();xStep(STEP);for(const item of x.bags){p.x=item.x;p.y=item.y;xStep(.001);}
    const e=xBoss();e.spawn=0;
    for(let i=0;i<100;i++){updateEnemies(STEP);xStep(STEP);const car=x.cars.find(c=>c.id===4);if(Math.abs(e.x-car.x)>.01||e.y!==car.y)throw Error('Engine lost its carriage');}
    e.xWindup=0;e.xOpen=0;const hp=e.hp;damageEnemy(e,10);const armor=hp-e.hp;
    xEnemyAttack(e,p);const opened=e.xOpen,phases=[];for(let i=0;i<3;i++){e.xPause=0;damageEnemy(e,99999);phases.push(e.xPhase);}
    return{bags:x.stats.bags,bonds:x.stats.bonds,armor,opened,phases,clear:roomRecord().cleared};
  });
  expect(r).toMatchObject({bags:3,bonds:6,opened:1.4,phases:[2,3,3],clear:true});expect(r.armor).toBeCloseTo(.4);
});

test('new theme snapshots preserve mechanic fields and fit the WebRTC packet budget',async({game})=>{
  await combat(game,4);
  const r=await run(game,()=>{
    const rows=[];
    for(const id of X_IDS){
      enterCircuitRoom(id);arcadeDismissRules();state.arcadeInputLock=0;xData().ready=0;xWave();xAwaken();for(let i=0;i<60;i++)update(STEP);coopSave();
      const packet=JSON.parse(coopSnapshot()),bytes=new TextEncoder().encode(JSON.stringify(packet)).length;
      const valid=xSnapshotValid(packet);packet.world.experiment.id='bad';const invalid=xSnapshotValid(packet);
      rows.push({id,bytes,valid,invalid,fields:coopUnpackRows(packet.enemies,COOP_FIELDS.enemies).every(e=>Number.isFinite(e.xPhase)&&Number.isFinite(e.xVX))});
    }
    return rows;
  });
  expect(r).toHaveLength(5);for(const row of r){expect(row).toMatchObject({valid:true,invalid:false,fields:true});expect(row.bytes,row.id+' packet').toBeLessThan(65536);}
});

test('Splat Charger impacts expose the Director and completion judges final paint coverage',async({game})=>{
  await combat(game);await enter(game,'paint');
  const r=await run(game,()=>{
    xAwaken();const e=xBoss();e.spawn=0;e.x=480;e.y=220;p.x=480;p.y=400;p.weapon='laser';p.fireT=0;p.inkCharge=.8;
    const hp=e.hp;inkPlayerTick(0,{firing:false,angle:-Math.PI/2});const actual=hp-e.hp;
    const x=xData();x.paint.fill(1);x.stats.paintBest=1;x.paint.fill(2);xFinish();
    return{actual,final:roomRecord().xSummary.paintBest,murals:roomRecord().xSummary.murals,unlocked:roomRecord().secretUnlocked};
  });
  expect(r.actual).toBeCloseTo(10);expect(r).toMatchObject({final:0,murals:0,unlocked:false});
});

test('owned wreckage credits a kill once and stationary debris cannot defeat enemies',async({game})=>{
  await combat(game,2);await enter(game,'drift');
  const r=await run(game,()=>{
    const x=xData(),rock=x.rocks[0];Object.assign(rock,{x:200,y:200,vx:0,vy:0,owner:1});
    const e=xSpawn('xDrone',200,200);e.spawn=0;xStep(.001);const stationary=e.dead;
    rock.vx=100;xStep(.001);xStep(.001);
    return{stationary,dead:e.dead,kills:x.stats.rockKills,credits:coop.players.map(q=>q.record.stats.kills)};
  });
  expect(r).toEqual({stationary:false,dead:true,kills:1,credits:[0,1]});
});

test('clear gifts remain reachable and developer spawns respect each theme',async({game})=>{
  const r=await run(game,()=>{
    const rows=[];
    for(const id of X_IDS){
      devStart(id);devAction('finishRoom');
      rows.push({id,clear:xData().stage==='clear',gifts:sponsorGifts.every(g=>xPositionSafe(g.x,g.y,12))});
    }
    devStart('money');const count=enemies.length;dev.enemy='xPorter';devAction('spawn');const blocked=enemies.length===count;
    devStart('haunted');devAction('spawn');render();return{rows,blocked,finale:xData().stage};
  });
  expect(r.blocked).toBe(true);expect(r.finale).toBe('boss');for(const row of r.rows)expect(row).toMatchObject({clear:true,gifts:true});
});

test('malformed theme snapshots cannot advance the sequence or replace the live world',async({game})=>{
  await combat(game,2);await enter(game,'paint');
  const r=await run(game,()=>{
    const original=JSON.parse(coopSnapshot());coop.role='client';
    const bad=[q=>q.world.experiment.paint.pop(),q=>q.world.experiment.stencils=null,q=>q.world.experiment.pads[0].x=null,q=>q.players[1].xLeap={t:1},q=>q.players[0].xCargo=4];
    const before=coop.lastSnapshot,world=state.experiment;
    const rejected=bad.map(change=>{const q=structuredClone(original);change(q);coopReceiveState(q);return coop.lastSnapshot===before&&state.experiment===world;});
    coopReceiveState(original);render();return{rejected,accepted:coop.lastSnapshot===original.seq};
  });
  expect(r).toEqual({rejected:[true,true,true,true,true],accepted:true});
});

test('keyboard and controller room actions activate once and aim correctly in every new theme',async({game})=>{
  await combat(game);
  for(const id of themes){
    await enter(game,id);
    await run(game,()=>{p.aim=-Math.PI/2;if(isX()&&circuit.current==='haunted'){const e=xSpawn('xWisp',p.x,p.y-68);e.spawn=0;e.xWeak=7;}});
    await game.keyboard.press('t');
    expect(await run(game,()=>p.xCD),'keyboard action '+id).toBeGreaterThan(0);
    await enter(game,id);
    const result=await run(game,()=>{
      p.aim=-Math.PI/2;if(circuit.current==='haunted'){const e=xSpawn('xWisp',p.x,p.y-68);e.spawn=0;e.xWeak=7;}
      const original=navigator.getGamepads,pad={connected:true,axes:[0,0],buttons:Array.from({length:16},()=>({pressed:false}))};
      Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad]});
      try{pollPadMenu();pad.buttons[3].pressed=true;for(let i=0;i<4;i++)pollPadMenu();return{used:p.xCD>0,tether:circuit.current!=='haunted'||p.xTether>=0};}
      finally{Object.defineProperty(navigator,'getGamepads',{configurable:true,value:original});}
    });
    expect(result,id).toEqual({used:true,tether:true});
  }
});

test.describe('theme touch actions',()=>{
  test.use({hasTouch:true,viewport:{width:390,height:844}});
  test('the shared room button works for all five themes and releases a tether',async({game})=>{
    await combat(game);
    for(const id of themes){
      await enter(game,id);
      await run(game,()=>{p.aim=-Math.PI/2;if(circuit.current==='haunted'){const e=xSpawn('xWisp',p.x,p.y-68);e.spawn=0;e.xWeak=7;}setInputMode(true);updateHUD(true);});
      await expect(game.locator('#exitVehicle')).toBeVisible();await game.locator('#exitVehicle').tap();
      expect(await run(game,()=>p.xCD),id).toBeGreaterThan(0);
      if(id==='haunted'){await game.locator('#exitVehicle').tap();expect(await run(game,()=>p.xTether)).toBe(-1);}
    }
  });
});

test('death and continue retain each finale and restore a safe protected player',async({game})=>{
  await combat(game);
  const r=await run(game,()=>X_IDS.map(id=>{
    enterCircuitRoom(id);arcadeDismissRules();state.arcadeInputLock=0;state.continues=2;xData().ready=0;xAwaken();const chief=xBoss();chief.spawn=0;chief.xPhase=3;
    state.lives=1;p.invuln=0;p.invulnerabilityT=0;p.shield=0;hitPlayer();endRun(false);continueGame();
    return{id,boss:enemies.includes(chief),phase:chief.xPhase,protected:timedProtection(p),safe:xPositionSafe(p.x,p.y,p.r),lives:state.lives};
  }));
  for(const row of r)expect(row).toMatchObject({boss:true,phase:3,protected:6,safe:true,lives:3});
});

test('direct theme practice exits cleanly and cannot save career progress',async({game})=>{
  const r=await run(game,()=>{
    const before=recordTotals();menuStartPractice('powder');xFinish();state.phase='exit';state.giftChosen=true;sponsorGifts=[];
    const exits=portalList().map(q=>q.to);addScore(999999);endRun(true);recordCheckpoint();const after=recordTotals();
    devExit();return{exits,same:JSON.stringify(before)===JSON.stringify(after),mode:state.mode};
  });
  expect(r).toEqual({exits:['finish'],same:true,mode:'title'});
});
