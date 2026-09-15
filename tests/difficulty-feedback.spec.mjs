import { test, expect, run, combat, loadGame } from './helpers/game.mjs';
import { mockSignaling } from './helpers/network.mjs';

test('House phases double projectile cadence and halve telegraphs at each armor break', async ({ game }) => {
  await combat(game);
  const result = await run(game, () => {
    enterCircuitRoom('house');state.phase='boss';p.invuln=999;
    const cadence=[];
    for(const phase of [1,2,3]){
      Object.assign(boss,{phase,transitionT:0,shotT:60,ringT:60,mortarT:60,chargeT:60,addsT:999});
      updateBoss(1);cadence.push(60-boss.shotT);
    }
    boss.phase=1;boss.shotT=0;updateBoss(0);const volley=boss.volleyTell;
    boss.phase=2;boss.volleyTell=0;boss.mortarT=0;updateBoss(0);const mortar=hazards[0].max;
    boss.phase=3;boss.ringT=0;boss.recovery=0;updateBoss(0);const pulse=boss.coreTell;
    updateBoss(pulse-.001);const beforePulse=enemyBullets.length;updateBoss(.0011);const fired=enemyBullets.length-beforePulse;
    boss.coreTell=0;boss.recovery=0;boss.ringT=99;boss.chargeT=0;updateBoss(0);const ram=boss.tell;
    updateBoss(ram-.001);const beforeRam=boss.charge;updateBoss(.0011);
    return {cadence,volley,mortar,pulse,ram,fired,beforeRam,charging:boss.charge>0};
  });
  result.cadence.forEach((n,i)=>expect(n).toBeCloseTo([.75,1.5,3][i]));
  expect(result).toMatchObject({volley:.52,mortar:.75,pulse:.2625,ram:.2875,fired:12,beforeRam:0,charging:true});
});

test('Ringfall recruits block fast shots with 100 HP and die on the hundredth impact', async ({ game }) => {
  await combat(game);
  const result=await run(game,()=>{
    enterCircuitRoom('halo');arcadeDismissRules();state.arcadeInputLock=0;const h=hState();h.ready=0;h.cover=[];h.drops=[];enemies=[];pickups=[];
    const initial=h.marines.map(m=>m.hp),m=h.marines[0];Object.assign(m,{x:400,y:300,saved:true});
    h.marines.slice(1).forEach(q=>Object.assign(q,{x:800,y:450}));Object.assign(p,{x:600,y:300,invuln:0,hShield:75});
    const shot=()=>{enemyBullets=[{x:100,y:300,vx:1200,vy:0,t:1,r:3,type:'hEnemy',hKind:'beam',damage:17,dead:false}];hUpdateShots(.5);};
    for(let i=0;i<10;i++)shot();const tenth={hp:m.hp,dead:m.dead,shield:p.hShield,shots:enemyBullets.length};
    for(let i=10;i<99;i++)shot();const beforeFatal={hp:m.hp,dead:m.dead,shield:p.hShield};
    shot();const fatal={hp:m.hp,dead:m.dead,shield:p.hShield};
    const x=m.x,y=m.y;Object.assign(p,{x:400,y:300});hStep(.1);
    const stopped=m.x===x&&m.y===y&&m.fireT===0;
    Object.assign(p,{x:600,y:300,invuln:0});shot();
    return{initial,tenth,beforeFatal,fatal,stopped,afterCorpse:p.hShield,deaths:h.stats.marineDeaths};
  });
  expect(result).toEqual({initial:[100,100,100],tenth:{hp:90,dead:false,shield:75,shots:0},beforeFatal:{hp:1,dead:false,shield:75},fatal:{hp:0,dead:true,shield:75},stopped:true,afterCorpse:58,deaths:1});
});

test('player shots hit the first recruit, sniper rounds stop, and Marine fire stays allied', async ({ game }) => {
  await combat(game);
  const result=await run(game,()=>{
    enterCircuitRoom('halo');const h=hState();h.ready=0;h.cover=[];enemies=[];
    const [m,second,third]=h.marines;Object.assign(m,{x:300,y:300});Object.assign(second,{x:400,y:300});Object.assign(third,{x:800,y:450});
    const enemy=hSpawn('hGrunt',550,300,0,0);enemy.hp=100;const before=enemy.hp;
    const shoot=(kind,weapon='assault')=>{bullets=[{x:100,y:300,vx:1200,vy:0,t:1,r:2,type:'hShot',hKind:kind,hWeapon:weapon,weaponLevel:3,damage:1,owner:0,hitIds:new Set(),dead:false}];hUpdateShots(.5);};
    shoot('kinetic');shoot('kinetic','sniper');const blocked={first:m.hp,second:second.hp,enemy:enemy.hp};
    shoot('marine');const allied={first:m.hp,second:second.hp,enemy:enemy.hp};
    m.hp=1;shoot('kinetic');Object.assign(p,{x:m.x,y:m.y});hStep(.1);
    return{before,blocked,allied,deadUnrallied:m.dead&&!m.saved,rallied:h.stats.marines};
  });
  expect(result).toMatchObject({before:100,blocked:{first:98,second:100,enemy:100},allied:{first:98,second:100,enemy:99},deadUnrallied:true,rallied:0});
});

test('cover and nearer enemies occlude recruits, while one explosion costs one hit per recruit', async ({ game }) => {
  await combat(game);
  const result=await run(game,()=>{
    enterCircuitRoom('halo');const h=hState();h.ready=0;enemies=[];
    const [m,m2,m3]=h.marines;Object.assign(m,{x:400,y:300});Object.assign(m2,{x:450,y:300});Object.assign(m3,{x:800,y:450});
    const shoot=(hostile=false,kind='kinetic')=>{
      const b={x:100,y:300,vx:1200,vy:0,t:1,r:3,type:hostile?'hEnemy':'hShot',hKind:kind,hWeapon:'assault',damage:1,owner:0,hitIds:new Set(),dead:false};
      if(hostile)enemyBullets=[b];else bullets=[b];hUpdateShots(.5);
    };
    h.cover=[{x:280,y:300,w:20,h:100}];shoot();shoot(true);const cover=m.hp;
    h.cover=[];const enemy=hSpawn('hGrunt',250,300,0,0);enemy.hp=100;shoot();const behindEnemy=m.hp;
    enemies=[];shoot(false,'rocket');const rocket=[m.hp,m2.hp];
    shoot(true,'fuel');const fuel=[m.hp,m2.hp];
    h.cover=[{x:425,y:300,w:10,h:100}];hBlast(400,300,96,1000,'frag');
    return{cover,behindEnemy,rocket,fuel,blast:[m.hp,m2.hp,m3.hp]};
  });
  expect(result).toEqual({cover:100,behindEnemy:100,rocket:[99,99],fuel:[98,98],blast:[97,98,100]});
});

test('Ringfall snapshots and cleared-room returns preserve recruit health and casualties', async ({ game }) => {
  await combat(game,2);
  const result=await run(game,()=>{
    enterCircuitRoom('halo');const h=hState();h.ready=0;
    h.marines[0].saved=true;for(let i=0;i<100;i++)hHitMarine(h.marines[0]);hHitMarine(h.marines[1]);
    const packet=JSON.parse(coopSnapshot());
    const sent=packet.world.halo.marines.map(m=>[m.hp,m.dead,m.saved]);
    hFinish();enterCircuitRoom('last');enterCircuitRoom('halo');
    return{sent,returned:hState().marines.map(m=>[m.hp,m.dead,m.saved]),unlocked:roomRecord().secretUnlocked};
  });
  expect(result.sent).toEqual([[0,true,true],[99,false,false],[100,false,false]]);
  expect(result.returned).toEqual(result.sent);expect(result.unlocked).toBe(false);
});

const secretCases=[
  ['powder',{time:180,xSummary:{bossDead:true,chain:8,caches:3}},[['xSummary.bossDead',false],['xSummary.chain',7],['xSummary.caches',2]]],
  ['haunted',{time:210,xSummary:{bossDead:true,captures:10,trapMask:7,swingBest:4}},[['xSummary.bossDead',false],['xSummary.captures',9],['xSummary.trapMask',3],['xSummary.swingBest',3]]],
  ['paint',{time:180,xSummary:{bossDead:true,paintBest:.9,murals:5}},[['xSummary.bossDead',false],['xSummary.paintBest',.899],['xSummary.murals',4]]],
  ['drift',{time:180,xSummary:{bossDead:true,delivered:20,rockKills:4,brakes:3}},[['xSummary.bossDead',false],['xSummary.delivered',19],['xSummary.rockKills',3],['xSummary.brakes',4]]],
  ['train',{time:150,xSummary:{bossDead:true,bags:3,bonds:6,vaults:6}},[['xSummary.bossDead',false],['xSummary.bags',2],['xSummary.bonds',5],['xSummary.vaults',5]]],
  ['money',{kills:160,chain:80,time:60},[['kills',159],['chain',79]]],
  ['motor',{vehicles:16,chain:80,time:75},[['vehicles',15],['chain',79]]],
  ['dead',{fire:200,chain:120,time:75},[['fire',199],['chain',119]]],
  ['rotor',{air:18,chain:100,time:90},[['air',17],['chain',99]]],
  ['cross',{kills:240,chain:120,time:90},[['kills',239],['chain',119]]],
  ['furnace',{fire:220,chain:120,time:95},[['fire',219],['chain',119]]],
  ['last',{score:150000,vehicles:24,chain:120,time:105},[['score',149999],['vehicles',23],['chain',119]]],
  ['gauntlet',{gChests:4,time:150,gSummary:{bossDead:true,foodLost:0,potionsUsed:0}},[['gChests',3],['gSummary.foodLost',1],['gSummary.potionsUsed',1],['gSummary.bossDead',false]]],
  ['robotron',{rSaved:37,rSummary:{history:[1,2,3,4,5],total:37,lost:0,missed:0,converted:0,empUsed:0}},[['rSaved',36],['rSummary.lost',1],['rSummary.missed',1],['rSummary.converted',1],['rSummary.empUsed',1],['rSummary.history',[1,2,3,4]]]],
  ['tilt',{tCircuits:3,damageHits:3,tSummary:{drains:0,overheats:0,engineDown:true}},[['tCircuits',2],['tSummary.drains',1],['tSummary.overheats',1],['tSummary.engineDown',false]]],
  ['halo',{hBoss:true,hMarines:3,time:180,damageHits:3,hSummary:{marines:[{saved:true,dead:false,hp:80},{saved:true,dead:false,hp:80},{saved:true,dead:false,hp:80}]}},[['hBoss',false],['hSummary.marines.0.hp',79],['hSummary.marines.1.dead',true],['hSummary.marines.2.saved',false]]],
  ['vault',{prizes:230,vaultPerfect:true,vaultSecondsLeft:3},[['prizes',229],['vaultPerfect',false],['vaultSecondsLeft',2.999]]],
  ['house',{livesAtDefeat:3,time:90},[['livesAtDefeat',2]]],
];

for(const [id,qualified,misses] of secretCases){
  test(`${id} secret requires completion and every boundary of its harder challenge`, async ({ game }) => {
    await combat(game);
    const result=await game.evaluate(({id,qualified,misses})=>window.__gameTest(`(() => {
      const id=${JSON.stringify(id)},qualified=${JSON.stringify(qualified)},misses=${JSON.stringify(misses)};
      circuit.current=id;const fresh=()=>{delete circuit.records[id];return Object.assign(roomRecord(id),JSON.parse(JSON.stringify(qualified)));};
      let r=fresh();checkSecret();const premature=r.secretUnlocked;finishRoom();const success=r.secretUnlocked;
      const failures=[];
      for(const [key,value]of [...misses,['deaths',1],['wipes',1],['continues',1],['damageHits',(qualified.damageHits||0)+1],...(qualified.time?[['time',qualified.time+.01]]:[])]){
        r=fresh();const path=key.split('.');let target=r;while(path.length>1)target=target[path.shift()];target[path[0]]=value;
        finishRoom();failures.push({key,unlocked:r.secretUnlocked});
      }
      r=fresh();r.deaths=1;finishRoom();r.deaths=0;checkSecret();const late=r.secretUnlocked;
      return {premature,success,failures,late};
    })()`),{id,qualified,misses});
    expect(result.premature).toBe(false);expect(result.success).toBe(true);
    expect(result.failures.filter(q=>q.unlocked)).toEqual([]);expect(result.late).toBe(false);
  });
}

test('challenge hits include armor and vitality, ignore protection, and count fatal Halo hits once', async ({ game }) => {
  await combat(game);
  const result=await run(game,()=>{
    p.invuln=0;p.shield=5;hitPlayer();hitPlayer();const shield=roomRecord().damageHits;
    p.invuln=0;p.vehicle={type:'tank',hp:2,entryInvulnT:0};hitPlayer();const armor=roomRecord().damageHits;
    p.vehicle=null;grantInvulnerability();p.invuln=0;hitPlayer();const protectedHits=roomRecord().damageHits;
    enterCircuitRoom('gauntlet');gChoiceSelect('warrior');arcadeDismissRules();state.arcadeInputLock=0;p.invuln=0;p.invulnerabilityT=0;p.shield=0;hitPlayer(10);const vitality=roomRecord().damageHits;
    enterCircuitRoom('halo');arcadeDismissRules();state.arcadeInputLock=0;hState().ready=0;p.hShield=0;p.hHP=10;p.invuln=0;p.invulnerabilityT=0;hitPlayer(100);
    return{shield,armor,protectedHits,vitality,halo:roomRecord().damageHits,deaths:roomRecord().deaths};
  });
  expect(result).toEqual({shield:1,armor:2,protectedHits:2,vitality:1,halo:1,deaths:1});
});

test('three Tilt circuits must belong to one ball and each circuit requires all three bumpers again', async ({ game }) => {
  await combat(game);
  const result=await run(game,()=>{
    enterCircuitRoom('tilt');enemies=[];const t=tState();t.balls=[];const b=tServe();
    const bumper=(ball,i)=>{const s=T_BUMPERS[i];Object.assign(ball,{x:s.x+s.r+ball.r-.1,y:s.y,vx:-10,vy:0,hitCD:0});tStep(.001);};
    for(const i of [0,1,2])bumper(b,i);const first={count:roomRecord().tCircuits,mask:b.mask};
    const second=tServe();for(const i of [0,1,2])bumper(second,i);const split=roomRecord().tCircuits;
    for(let lap=0;lap<2;lap++)for(const i of [0,1,2])bumper(b,i);
    return{first,split,final:roomRecord().tCircuits,unlocked:roomRecord().secretUnlocked};
  });
  expect(result).toEqual({first:{count:1,mask:0},split:1,final:3,unlocked:false});
});

for(const remaining of [2.999,3])test(`Vault requires an actual 230-prize sweep and three spare seconds (${remaining}s)`,async({game})=>{
  await combat(game);
  const result=await game.evaluate(remaining=>window.__gameTest(`(() => {
    enterCircuitRoom('vault');arcadeDismissRules();state.arcadeInputLock=0;for(const item of [...pickups])collect(item);pickups=pickups.filter(i=>!i.collected);
    state.bonusT=${remaining};finishPrizeRoom();return{prizes:roomRecord().prizes,unlocked:roomRecord().secretUnlocked};
  })()`),remaining);
  expect(result).toEqual({prizes:230,unlocked:remaining>=3});
});

test('ordinary encounters can supply the new counts before their real arrival deadline',async({game})=>{
  await combat(game);
  const result=await run(game,()=>{
    const rows=[];
    for(const id of ['money','motor','dead','rotor','cross','furnace','last']){
      enterCircuitRoom(id);state.phase='combat';enemies=[];state.spawned=0;startEncounter(id);
      for(let i=0;i<7000&&!state.encounter.closed;i++){
        updateEncounter(STEP);
        for(const e of enemies){e.killedBy='fire';creditEnemy(e);}enemies=[];
      }
      const r=roomRecord();Object.assign(r,{cleared:true,time:state.encounter.elapsed});
      rows.push({id,kills:r.kills,vehicles:r.vehicles,air:r.air,fire:r.fire,possible:conditionMet(id)});
    }
    return rows;
  });
  expect(result.filter(row=>!row.possible)).toEqual([]);
});

test('revival countdown pauses, Space claims one spare life, and respawn grants full protection',async({game})=>{
  await combat(game,2);
  await run(game,()=>{state.lives=1;p.invuln=0;hitPlayer();state.freeze=0;updateHUD(true);});
  await expect(game.locator('#coopRevive')).toBeVisible();
  await expect(game.locator('#coopReviveInfo')).toContainText('next room');
  await expect(game.locator('#coopReviveInfo')).toContainText('$250,000');
  await expect(game.locator('#coopClaimLife')).toBeDisabled();
  const paused=await run(game,()=>{update(10);pauseGame();update(100);return coopLifeWait();});
  expect(paused).toBeCloseTo(20);
  await expect(game.locator('#coopRevive')).toBeHidden();
  await run(game,()=>{resumeGame();state.t=p.outSince+29.999;updateHUD(true);});
  await game.keyboard.press('Space');expect(await run(game,()=>state.lives)).toBe(0);
  await run(game,()=>{state.t=p.outSince+30;updateHUD(true);});
  await expect(game.locator('#coopClaimLife')).toBeEnabled();await game.keyboard.press('Space');
  expect(await run(game,()=>coop.players.map(coopLife))).toEqual([1,2]);
  await expect(game.locator('#coopReviveTitle')).toContainText('RETURNING');
  await game.keyboard.press('Space');expect(await run(game,()=>coop.players.map(coopLife))).toEqual([1,2]);
  const revived=await run(game,()=>{updatePlayer(.86);updateHUD(true);return {protection:p.invulnerabilityT,outSince:p.outSince};});
  expect(revived).toEqual({protection:6,outSince:null});await expect(game.locator('#coopRevive')).toBeHidden();
});

test('host rejects stale life claims, never takes the last life, and preserves automatic revivals',async({game})=>{
  await combat(game,3);
  const result=await run(game,()=>{
    const guest=coop.players[1],link={accepted:true,pid:1,seq:0,action:0};
    const down=()=>coopWith(guest,()=>{state.lives=1;p.invuln=0;p.invulnerabilityT=0;p.shield=0;p.deadT=0;hitPlayer();state.t=p.outSince+30;});
    down();const old=guest.outSerial;
    coopMessage(link,{t:'action',seq:1,action:'claimLife',outSerial:old});const first=coop.players.map(coopLife);
    down();coopMessage(link,{t:'action',seq:2,action:'claimLife',outSerial:old});const stale=guest.lives;
    coopMessage(link,{t:'action',seq:3,action:'claimLife'});const missing=guest.lives;
    state.lives=1;coop.players[2].lives=1;
    coopMessage(link,{t:'action',seq:4,action:'claimLife',outSerial:guest.outSerial});const protectedLast=coop.players.map(coopLife);
    coop.players[2].lives=5;coop.players[2].connected=false;
    const disconnected=coopWith(guest,()=>coopClaimLife());
    coop.players[2].connected=true;coop.players[2].deadT=.5;
    const respawning=coopWith(guest,()=>coopClaimLife());
    coop.players[2].deadT=0;
    coopMessage(link,{t:'action',seq:5,action:'claimLife',outSerial:guest.outSerial});const richest=coop.players.map(coopLife);
    down();addScore(state.extraAt-state.score);coopSave();const scoreRevive={lives:guest.lives,deadT:guest.deadT,outSince:guest.outSince};
    down();placeAtEntry(2);const doorRevive={lives:guest.lives,protection:guest.invulnerabilityT,outSince:guest.outSince};
    return{first,stale,missing,protectedLast,disconnected,respawning,richest,scoreRevive,doorRevive};
  });
  expect(result).toEqual({first:[2,1,3],stale:0,missing:0,protectedLast:[1,0,1],disconnected:false,respawning:false,richest:[1,1,4],scoreRevive:{lives:1,deadT:.85,outSince:null},doorRevive:{lives:1,protection:6,outSince:null}});
});

test('an out-of-lives host can use the gamepad perk trigger without a movement update',async({game})=>{
  await combat(game,2);
  const result=await run(game,()=>{
    state.lives=1;p.invuln=0;hitPlayer();state.t=p.outSince+30;
    const old=Object.getOwnPropertyDescriptor(navigator,'getGamepads');
    const pad={connected:true,axes:[0,0,0,0],buttons:Array.from({length:16},(_,i)=>({pressed:i===6}))};
    Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad]});
    try{padPrevious={};pollPadMenu();pollPadMenu();return coop.players.map(coopLife);}
    finally{if(old)Object.defineProperty(navigator,'getGamepads',old);else delete navigator.getGamepads;}
  });
  expect(result).toEqual([1,2]);
});

test('a native WebRTC guest sees its wait, keeps it after reconnect, and can claim only one life',async({context,page})=>{
  test.setTimeout(60_000);await mockSignaling(context);
  const guest=await context.newPage();const errors=[];
  for(const tab of [page,guest]){tab.on('pageerror',e=>errors.push(e.message));await loadGame(tab,{manual:tab===page});await run(tab,()=>{const read=coopReadOptions;coopReadOptions=()=>({...read(),iceServers:[]});coopOpen();});}
  await page.locator('#coopHost').click();
  await expect(page.locator('#coopRoomCode')).not.toHaveText('--------');const code=await page.locator('#coopRoomCode').innerText();
  await guest.locator('#coopCode').fill(code);await guest.locator('#coopJoin').click();
  await expect(guest.locator('#coopReady')).toBeVisible();await guest.locator('#coopReady').click();
  await expect(page.locator('#coopStart')).toBeEnabled();await page.locator('#coopStart').click();
  await expect.poll(()=>run(guest,()=>coop.running)).toBe(true);
  await run(page,()=>{arcadeEntranceStep(CONTESTANT_STAGE.duration);state.arcadeInputLock=0;state.phase='combat';startEncounter('money');coopWith(coop.players[1],()=>{state.lives=1;p.invuln=0;hitPlayer();});state.freeze=0;});
  await expect(guest.locator('#coopRevive')).toBeVisible();await expect(guest.locator('#coopClaimLife')).toBeDisabled();
  const before=await run(guest,()=>({since:p.outSince,serial:p.outSerial}));
  await run(page,()=>coopLinkClose([...coop.links.values()].find(l=>l.pid===1)));
  await run(guest,()=>{if(coop.hostLink)coopLinkClose(coop.hostLink);});
  await expect.poll(()=>run(guest,()=>coop.hostLink?.accepted),{timeout:15000}).toBe(true);
  await expect.poll(()=>run(guest,()=>({since:p.outSince,serial:p.outSerial}))).toEqual(before);
  await run(page,()=>{state.t=coop.players[1].outSince+30;});
  await expect(guest.locator('#coopClaimLife')).toBeEnabled();await guest.locator('#coopClaimLife').click();
  await expect.poll(()=>run(page,()=>coop.players.map(coopLife))).toEqual([2,1]);
  await expect(guest.locator('#coopReviveTitle')).toContainText('RETURNING');
  await run(guest,()=>coopSend(coop.hostLink,{t:'action',seq:++coop.actionSeq,action:'claimLife',outSerial:p.outSerial}));
  await run(page,()=>{updatePlayer(.86);coopSave();});await expect(guest.locator('#coopRevive')).toBeHidden();
  expect(await run(page,()=>coop.players.map(coopLife))).toEqual([2,1]);expect(errors).toEqual([]);
});
