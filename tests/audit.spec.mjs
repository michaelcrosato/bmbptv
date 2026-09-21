import { test, expect, run, combat } from './helpers/game.mjs';

test.describe('Ringfall touch perks',()=>{
  test.use({hasTouch:true,viewport:{width:390,height:844}});

  test('Ringfall hides Two-Gun controls and retains its ordinary touch weapon swap',async({game})=>{
    await combat(game);
    await run(game,()=>{state.perk='B';enterCircuitRoom('halo');arcadeDismissRules();state.arcadeInputLock=0;hState().ready=0;enemies=[];bullets=[];setInputMode(true);updateHUD();});
    const before=await run(game,()=>({slot:p.hSlot,gun:hGun().id,reserve:p.storedWeapon}));
    expect(before.reserve).toBeNull();
    await expect(game.locator('#touchPulse')).toBeHidden();
    await game.locator('#compactWeapon').tap();
    const swapped=await run(game,()=>({slot:p.hSlot,shots:bullets.filter(b=>b.hThrown).length,perk:usePerkAction()}));
    expect(swapped).toEqual({slot:1-before.slot,shots:0,perk:false});
  });

  test('a normal Ringfall swap never enables a starting-perk throw',async({game})=>{
    await combat(game);
    const result=await run(game,()=>{
      state.perk='B';enterCircuitRoom('halo');arcadeDismissRules();state.arcadeInputLock=0;hState().ready=0;bullets=[];
      hAction('swap');const slot=p.hSlot;updateHUD();
      const blocked={used:usePerkAction(),disabled:$('touchPulse').disabled,shots:bullets.length,cooldown:p.hThrowCD||0};
      updatePlayer(.21);const used=usePerkAction();
      return{slot,blocked,used,after:p.hSlot,shots:bullets.length};
    });
    expect(result.blocked).toEqual({used:false,disabled:true,shots:0,cooldown:0});
    expect(result.used).toBe(false);expect(result.after).toBe(result.slot);expect(result.shots).toBe(0);
  });
});

test('perk availability follows lives, cooldowns, and vehicle restrictions',async({game})=>{
  await combat(game);
  const result=await run(game,()=>{
    const check=()=>{updateHUD();return{disabled:$('touchPulse').disabled,used:usePerkAction()};};
    state.nukeCD=.5;const wipe=check();state.nukeCD=0;
    state.perk='C';state.lives=0;const out=check();state.lives=3;p.deadT=.3;const dying=check();p.deadT=0;
    state.perk='B';const empty=check();p.storedWeapon='laser';p.storedWeaponT=7;p.storedWeaponMax=7;
    p.vehicle={type:'tank',ttl:60};const driving=check();p.vehicle=null;
    const ready=check();return{wipe,out,dying,empty,driving,ready,weapon:p.weapon};
  });
  for(const key of ['wipe','out','dying','empty','driving'])expect(result[key],key).toEqual({disabled:true,used:false});
  expect(result.ready).toEqual({disabled:false,used:true});expect(result.weapon).toBe('laser');
});

test('snapshots preserve thrown gun identity and reflected Tilt shots for guests',async({game})=>{
  await combat(game,2);
  const result=await run(game,()=>{
    state.perk='B';collect(spawnPickup('rocket',p.x,p.y));collect(spawnPickup('laser',p.x,p.y));usePerkAction();
    const gun=bullets.find(b=>b.type==='tossed');
    const tossed=coopUnpackRows(JSON.parse(coopSnapshot()).bullets,COOP_FIELDS.bullets).find(b=>b.type==='tossed');
    enterCircuitRoom('tilt');arcadeDismissRules();state.arcadeInputLock=0;bullets=[];tState().balls=[];
    Object.assign(p,{weapon:'blaster',fireT:0});firePlayer(0);
    const shot=bullets[0];shot.x=BOUNDS.r+1;tShotWall(shot);
    const expected={type:shot.type,tBounces:shot.tBounces,vx:shot.vx};
    const packet=JSON.parse(coopSnapshot());coop.role='client';coop.lastSnapshot=-1;coopReceiveState(packet);render();updateHUD();
    return{thrown:gun.weaponKind,received:tossed.weaponKind,expected,accepted:coop.lastSnapshot===packet.seq,guest:{type:bullets[0].type,tBounces:bullets[0].tBounces,vx:bullets[0].vx}};
  });
  expect(result.thrown).toBe('rocket');expect(result.received).toBe('rocket');expect(result.accepted).toBe(true);
  expect(result.guest.tBounces).toBe(1);expect(result.guest).toEqual(result.expected);
});

test('compact mixed enemy rows preserve populated fields across all eleven themes',async({game})=>{
  await combat(game);
  const result=await run(game,()=>{
    const all=[];
    for(const [room,kinds]of [['money',['grunt','runner','gunner','tank','mine','jeep','helicopter','zombie','zrunner','zbrute']],['geometry',Object.keys(GEO_SPECS)],['gauntlet',Object.keys(G_SPECS)],['tilt',Object.keys(T_SPECS)],['robotron',Object.keys(R_SPECS)],['halo',Object.keys(H_SPECS)],...X_IDS.map((id,i)=>[id,Object.keys(X_SPECS).slice(i*3,i*3+3)])]){
      enterCircuitRoom(room);if(state.gClassChoice?.active)gChoiceSelect('warrior');enemies=[];
      for(const type of kinds){
        const e=spawnEnemy(type);Object.assign(e,{x:480.1234,y:260.5678,spawn:0,lock:null});
        if(type==='geoBlackhole')Object.assign(e,{geoActive:true,geoOwner:2,geoEat:7});
        if(type==='gWarden')Object.assign(e,{gPhase:3,gPause:.75,gAction:'spell',gWindup:.5,gSummon:4});
        if(type==='tEngine')Object.assign(e,{tPhase:3,tOpen:true,tOwner:2});
        if(type==='rBrain')Object.assign(e,{rTarget:123,rHuman:456,rStun:.8});
        if(type==='hZealot')Object.assign(e,{hPhase:3,hShield:0,hEnraged:true,hGrenadeT:1.2,hEvade:-1});
        all.push(e);
      }
    }
    // Trailing empty fields were already omitted; interior nulls must survive.
    const expected=all.map(q=>Object.fromEntries(Object.entries(q).filter(([k,v])=>COOP_FIELDS.enemies.includes(k)&&(v!=null||k==='lock')).map(([k,v])=>[k,typeof v==='number'?Math.round(v*100)/100:v])));
    const rows=JSON.parse(JSON.stringify(coopPackRows(all,COOP_FIELDS.enemies))),received=coopUnpackRows(rows,COOP_FIELDS.enemies);
    return{expected,received,properties:received.reduce((sum,q)=>sum+Object.keys(q).length,0),oldProperties:all.length*COOP_FIELDS.enemies.length};
  });
  expect(result.expected).toHaveLength(61);expect(result.received).toHaveLength(result.expected.length);
  for(const [i,expected]of result.expected.entries())expect(result.received[i],expected.type).toMatchObject(expected);
  expect(result.received.find(q=>q.type==='grunt')).not.toHaveProperty('hEvade');
  expect(result.properties).toBeLessThan(result.oldProperties/2);
});

test('a row with another room schema is rejected before advancing the snapshot',async({game})=>{
  await combat(game,2);
  const result=await run(game,()=>{
    enterCircuitRoom('tilt');enemies=[];spawnEnemy('tMite');const packet=JSON.parse(coopSnapshot());
    packet.enemies[0].length=97;packet.enemies[0].fill(null,40);packet.world.score=123456;
    coop.role='client';const before={seq:coop.lastSnapshot,score:state.score};coopReceiveState(packet);
    return{before,after:{seq:coop.lastSnapshot,score:state.score}};
  });
  expect(result.after).toEqual(result.before);
});

test('send and receive enforce the UTF-8 byte limit and count accepted bytes',async({game})=>{
  const result=await run(game,()=>{
    const sent=[],dc={label:'bmbp-control',readyState:'open',bufferedAmount:0,send(str){sent.push(str);}},link={closed:false,countAt:performance.now(),count:0,lastHeard:0};
    coopBindChannel(link,dc);const stats={...coop.stats};
    const packet=text=>JSON.stringify({t:'audit',text}),unicode=packet('玩家😀'),boundary=packet('x'.repeat(65000-packet('').length)),oversized=packet('😀'.repeat(20000));
    const accepted=[coopSend(link,unicode),coopSend(link,boundary),coopSend(link,oversized)];
    for(const data of [unicode,boundary,oversized])dc.onmessage({data});
    return{accepted,sent:sent.length,bytesSent:coop.stats.sent-stats.sent,bytesReceived:coop.stats.received-stats.received,unicode,oversizedCharacters:oversized.length};
  });
  expect(result.accepted).toEqual([true,true,false]);expect(result.sent).toBe(2);
  expect(result.oversizedCharacters).toBeLessThan(65000);
  const bytes=65000+Buffer.byteLength(result.unicode,'utf8');
  expect(result.bytesSent).toBe(bytes);expect(result.bytesReceived).toBe(bytes);
});

test('snapshot cosmetic trimming uses actual UTF-8 bytes without losing enemies',async({game})=>{
  await combat(game,4);
  const result=await run(game,()=>{
    for(const q of coop.players)q.name='玩家😀😀😀';enemies=[];const enemy=spawnEnemy('grunt');
    particles=Array.from({length:80},()=>({x:200,y:200,vx:20,vy:20,t:.5,max:1,c:'#ffffff',size:2,gravity:10}));
    const now=performance.now;performance.now=()=>1234;coop.frameSeq=0;
    try{
      // Keep clock, record cadence and sequence width identical across both snapshots.
      const original=coopSnapshot(true);state.caption+='x'.repeat(57001-new TextEncoder().encode(original).length);
      const expected=JSON.parse(original);expected.seq=2;expected.world.caption=state.caption;
      const untrimmed=JSON.stringify(expected),raw=coopSnapshot(true),packet=JSON.parse(raw);
      return{untrimmedBytes:new TextEncoder().encode(untrimmed).length,untrimmedCharacters:untrimmed.length,
        bytes:new TextEncoder().encode(raw).length,reported:coop.packetBytes,particles:packet.particles.length,enemies:packet.enemies.length,id:packet.enemies[0][0],originalId:enemy.id};
    }finally{performance.now=now;}
  });
  expect(result.untrimmedBytes).toBe(57001);expect(result.untrimmedCharacters).toBeLessThan(57000);
  expect(result.bytes).toBeLessThan(57000);expect(result.reported).toBe(result.bytes);
  expect(result.particles).toBe(0);expect(result.enemies).toBe(1);expect(result.id).toBe(result.originalId);
});
