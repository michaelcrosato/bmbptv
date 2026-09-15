import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { test, expect, run, combat } from './helpers/game.mjs';

test('ordinary enemy selections preserve the original two-cycle baseline', async ({ game }) => {
  const samples=[0,.1,.18,.199,.2,.209,.21,.229,.23,.299,.3,.349,.35,.429,.43,.529,.53,.559,.56,.749,.75,.819,.82,.999];
  // Captured from the shipped chooser before moving its rules into editable data.
  const hashes={money:'8c53a7f5d0946991b39fe5ed9833265c67e19732aebba45abe6abdc8270a2cba',motor:'9b182cbbeee898547ffb8f3de96ae296b30fdef2bebbf5b6b38f652b0b7a9b80',dead:'0b993700f5003cd1c32636fd80239e513cf4a35855057806b534793a74f2e7e4',rotor:'8cf6e481e69b5db336b554a80c90adf99f8cda981df3791ad29b2b982dcde4c2',cross:'114ecd9cfa28fd6dd5475a82599dea00fd9dde26b5cd35a3d7ddefcef8a28f54',furnace:'d1172073c358d1348a3f81b75d9974e7f485549b5e96dc5c8106fd2cfa2e2adb',last:'0934d8191fc0c57b233fdd77a003fa8afdcf4c8990476440f2707ad803d6c19e',fanclub:'5fbca3811323fdc44cb96f0d5efcc62d382e859397a36c3590996e695777ef2c',garage:'f1e3b3110d0f9dde72660e59fd4c19bf3a69b3cbf2cf4fa2fe612afae032422c',coldstore:'8fe47107cc2ab7e79bdcf581d352a66938987631e0e7ff741518415d1bd95f75',hangar:'bf67f99dcc11c3c02a97bc75ae3833bca95acdbc16fdf479a2f334d2d7c1158c',offcamera:'aeaeadc5fe59a71ffc0b5ecb570c2cbdcfd8ef32787863a2d8816c0c51bbd294',coldfeed:'f627cc0cf5093c71c95a46964b9803108909eec0c8db3cc385d2a3acd9646fdf',sponsors:'7f312e040e715ec37237aea591b06ed56a3d5100d0326cbb008452586319be2f'};
  const rows=await game.evaluate(samples=>window.__gameTest(`(()=>{
    const samples=${JSON.stringify(samples)},original=Math.random,rows={};
    try{for(const id of Object.keys(ROOM_BLUEPRINTS)){roomEditorClean(ROOM_BLUEPRINTS[id]);rows[id]=[];for(let i=0;i<roomDef(id).count*2;i++)for(const n of samples){Math.random=()=>n;rows[id].push(chooseRoomEnemy(id,i));}}}finally{Math.random=original;}
    return rows;
  })()`),samples);
  expect(Object.keys(rows).sort()).toEqual(Object.keys(hashes).sort());
  for(const [id,types]of Object.entries(rows))expect(createHash('sha256').update(types.join(',')).digest('hex'),id).toBe(hashes[id]);
});

test('a room can be authored, saved, exported, reloaded and imported as a separate draft',async({game})=>{
  await game.locator('#roomEditorTitle').click();await game.locator('#reNew').click();
  await game.locator('#reName').fill('Workshop waves');await game.locator('#reTab-spawning').click();
  await game.locator('#re-cap').fill('5');await game.locator('#re-waves-0-type').selectOption('zombie');
  await game.locator('#re-waves-0-doors').fill('E, W');await game.locator('#reSave').click();
  await expect(game.locator('#reStatus')).toHaveText('Saved on this device.');
  const saved=await run(game,()=>structuredClone(roomEditor.draft));
  expect(saved).toMatchObject({name:'Workshop waves',source:null,mode:'schedule',cap:5,waves:[{type:'zombie',doors:[1,3]}]});
  const downloadPromise=game.waitForEvent('download');await game.locator('#reExport').click();const download=await downloadPromise;
  const raw=await readFile(await download.path(),'utf8'),exported=JSON.parse(raw);
  expect(exported).toEqual({format:'bmbp-room',version:1,room:saved});
  await game.reload();await game.locator('#showEnter').click();await game.locator('#roomEditorTitle').click();
  await game.locator('#reLibrary').selectOption(saved.id);expect(await run(game,()=>roomEditor.draft)).toEqual(saved);
  await game.locator('#reTab-share').click();await game.locator('#reJSON').fill(raw);await game.locator('#reImportJSON').click();
  const imported=await run(game,()=>structuredClone(roomEditor.draft));expect(imported.id).not.toBe(saved.id);expect({...imported,id:saved.id}).toEqual(saved);
  await game.locator('#reSave').click();expect(await run(game,()=>roomEditor.rooms.length)).toBe(2);
});

test('timed waves warn, arrive at their times, alternate doors, and retain capped arrivals past the deadline',async({game})=>{
  const result=await run(game,()=>{
    const plan=structuredClone(ROOM_BLUEPRINTS.money);Object.assign(plan,{name:'TIMED ZOMBIE ROOM',mode:'schedule',duration:3,cap:2,warning:.5,supplies:false,waves:[{at:1,every:1,until:3,type:'zombie',count:3,doors:[1,3]}]});
    roomEditorRun(plan,true);
    const initialWarnings=doors.map(d=>d.warn),banner=state.banner.text;
    updateEncounter(.6);const warned=[doors[1].warn>0,doors[3].warn>0],early=state.spawned;
    updateEncounter(.39);const before=state.spawned;updateEncounter(.01);
    const first={spawned:state.spawned,types:enemies.map(e=>e.type),sides:roomEditor.test.log.map(e=>e.side),queued:state.encounter.queue.reduce((n,b)=>n+b.left,0)};
    updateEncounter(2);const deadline={closed:state.encounter.closed,queued:state.encounter.queue.reduce((n,b)=>n+b.left,0),elapsed:state.encounter.elapsed};
    const caps=[];while(state.encounter.queue.length){for(const e of enemies)e.dead=true;updateEncounter(STEP);caps.push(hostileCount());}
    return{initialWarnings,banner,warned,early,before,first,deadline,caps,closed:state.encounter.closed,total:state.spawned,sides:roomEditor.test.log.map(e=>e.side),types:[...new Set(roomEditor.test.log.map(e=>e.type))]};
  });
  expect(result).toMatchObject({warned:[true,true],early:0,before:0,first:{spawned:2,types:['zombie','zombie'],sides:[1,3],queued:1},deadline:{closed:false,queued:7,elapsed:3},closed:true,total:9,types:['zombie']});
  expect(result.caps.every(n=>n<=2)).toBe(true);expect(result.sides).toEqual([1,3,1,1,3,1,1,3,1]);
  expect(result.initialWarnings).toEqual([0,0,0,0]);expect(result.banner).toBe('TIMED ZOMBIE ROOM');
});

test('queued waves keep chronological order across rows and log their actual delayed arrival time',async({game})=>{
  const result=await run(game,()=>{
    const plan=structuredClone(ROOM_BLUEPRINTS.money);Object.assign(plan,{mode:'schedule',duration:3,cap:1,supplies:false,waves:[
      {at:3,every:0,until:3,type:'tank',count:1,doors:[3]},
      {at:1,every:1,until:2,type:'zombie',count:1,doors:[1]},
      {at:1,every:0,until:1,type:'gunner',count:1,doors:[2]}
    ]});
    roomEditorRun(plan,true);state.t=3;updateEncounter(3);
    const first=roomEditor.test.log[0];state.phase='combat';p.invuln=999;
    for(let i=0;i<120;i++)update(STEP);
    for(let j=0;j<3;j++){for(const e of enemies)e.dead=true;update(STEP);}
    return{first,log:roomEditor.test.log,closed:state.encounter.closed,elapsed:state.encounter.elapsed};
  });
  expect(result.first).toMatchObject({type:'zombie',side:1,time:3});
  expect(result.log.map(r=>r.type)).toEqual(['zombie','gunner','zombie','tank']);
  expect(result.log.slice(1).every(r=>r.time>5)).toBe(true);expect(result.closed).toBe(true);expect(result.elapsed).toBe(3);
});

test('an exported game-room edit can be shipped as the shared editor and normal-run definition',async({game})=>{
  await game.locator('#roomEditorTitle').click();await game.locator('#reName').fill('Updated Money Pit');
  await game.locator('#re-arena').selectOption('rotor');await game.locator('#re-weapon').selectOption('none');
  await game.locator('#reTab-spawning').click();await game.locator('#re-mode').selectOption('schedule');
  await game.locator('#re-duration').fill('3');await game.locator('#re-cap').fill('3');
  await game.locator('#re-waves-0-type').selectOption('tank');await game.locator('#re-waves-0-count').fill('3');
  await game.locator('#re-waves-0-doors').fill('W');await game.locator('#re-waves-0-every').fill('0');
  await game.locator('#re-waves-0-at').fill('1');await game.locator('#re-waves-0-until').fill('1');
  await game.locator('#reSave').click();
  const downloadPromise=game.waitForEvent('download');await game.locator('#reExport').click();const download=await downloadPromise;
  const exported=JSON.parse(await readFile(await download.path(),'utf8'));expect(exported.room.source).toBe('money');
  const source=await readFile(new URL('../bmbptv.html',import.meta.url),'utf8');
  const published=source.replace('const SHIPPED_ROOM_BLUEPRINTS={};',()=>`const SHIPPED_ROOM_BLUEPRINTS=${JSON.stringify({money:exported.room})};`).replace('/*TEST_HOOK*/','window.__gameTest=code=>eval(code);');
  await game.route('http://127.0.0.1:3108/',route=>route.fulfill({status:200,contentType:'text/html; charset=utf-8',body:published}));
  await game.reload();await game.locator('#showEnter').click();await game.locator('#roomEditorTitle').click();
  await expect(game.locator('#reName')).toHaveValue('Updated Money Pit');
  expect(await run(game,()=>roomEditor.draft)).toEqual({...exported.room,id:'money',source:'money'});
  await game.locator('#reClose').click();await game.locator('#startBtn').click();await game.locator('#perkA').click();
  const result=await run(game,()=>{p.invuln=999;for(let i=0;i<500;i++)update(STEP);return{test:roomEditor.test,types:enemies.filter(e=>!e.dead).map(e=>e.type),name:roomDef().name,arena:roomDef().theme,closed:state.encounter.closed,record:!!p.record};});
  expect(result).toEqual({test:null,types:['tank','tank','tank'],name:'Updated Money Pit',arena:'rotor',closed:true,record:true});
});

test('adaptive edits drive real enemy choices, door batches, warnings, caps and duration',async({game})=>{
  const result=await run(game,()=>{
    const plan=structuredClone(ROOM_BLUEPRINTS.money);Object.assign(plan,{duration:4,cap:4,target:[4,4],burst:1,interval:.1,startDelay:0,warning:.1,surge:false,adaptivePace:false,avoidPlayer:false,doors:[1,3],doorBatch:2,cycle:4,mix:[{type:'zombie',weight:100,from:0}],overrides:[{type:'jeep',at:1,every:2}]});
    roomEditorRun(plan,true);for(let i=0;i<120;i++)updateEncounter(STEP);
    const full={types:enemies.map(e=>e.type),doors:roomEditor.test.log.map(e=>e.side),active:hostileCount(),target:state.encounter.target};
    updateEncounter(4);return{full,closed:state.encounter.closed,queued:state.encounter.pending.length,elapsed:state.encounter.elapsed};
  });
  expect(result).toEqual({full:{types:['zombie','jeep','zombie','jeep'],doors:[1,1,3,3],active:4,target:4},closed:true,queued:0,elapsed:4});
});

test('editing a running test pauses time and applies a new draft only when played again',async({game})=>{
  await game.locator('#roomEditorTitle').click();await game.locator('#reNew').click();await game.locator('#reWatch').click();
  await run(game,()=>{for(let i=0;i<120;i++)update(STEP);updateHUD(true);});
  await game.locator('#reTestEdit').click();
  const before=await run(game,()=>state.t);await run(game,()=>update(10));expect(await run(game,()=>state.t)).toBe(before);
  await game.locator('#reTab-spawning').click();await game.locator('#re-waves-0-type').selectOption('tank');
  await game.locator('#reClose').click();expect(await run(game,()=>roomSpawnPlan().waves[0].type)).toBe('grunt');
  await game.locator('#reTestEdit').click();await game.locator('#rePlay').click();
  expect(await run(game,()=>({type:roomSpawnPlan().waves[0].type,watch:roomEditor.test.watch,t:state.t}))).toEqual({type:'tank',watch:false,t:0});
  await game.locator('#touchPause').click();await game.locator('#reTestStep').click();
  expect(await run(game,()=>state.mode)).toBe('pause');expect(await run(game,()=>state.t)).toBeCloseTo(1);
  await game.locator('#rePauseReturn').click();await expect(game.locator('#roomEditorOverlay')).toBeVisible();
  await expect(game.locator('#reHistory')).toBeVisible();await expect(game.locator('#reLog')).toContainText('Tank');
});

test('room tests complete through their exit, restart, and leave career records and normal defaults intact',async({game})=>{
  const baseline=await run(game,()=>({records:JSON.stringify({rows:records.rows,streams:records.streams}),plan:JSON.stringify(ROOM_BLUEPRINTS.money)}));
  await game.locator('#roomEditorTitle').click();await game.locator('#reNew').click();await game.locator('#reSave').click();await game.locator('#rePlay').click();
  const result=await run(game,()=>{
    addScore(50000);recordBump('kills',30);enemies=[];state.encounter.closed=true;clearWave();sponsorGifts[0].lock=0;chooseSponsorGift(sponsorGifts[0]);
    for(let i=0;i<240;i++)update(STEP);
    const port=portalList()[0];p.x=doors[0].x;p.y=BOUNDS.t;circuit.doorLock=0;checkDoors(STEP);
    for(let i=0;i<100&&state.mode==='play';i++)update(STEP);
    recordCheckpoint();return{port,mode:state.mode,win:state.win,record:records.run,pRecord:p.record,records:JSON.stringify({rows:records.rows,streams:records.streams})};
  });
  expect(result).toMatchObject({port:{to:'finish',side:0},mode:'end',win:true,record:null,pRecord:null,records:baseline.records});
  await expect(game.locator('#endEyebrow')).toHaveText('ROOM TEST COMPLETE');await game.locator('#againBtn').click();
  expect(await run(game,()=>roomEditor.test.plan.name)).toBe('MY NEW ROOM');
  await run(game,()=>endRun(false));await game.locator('#menuEndHome').click();
  expect(await run(game,()=>roomEditor.test)).toBeNull();await game.locator('#startBtn').click();await game.locator('#perkA').click();
  expect(await run(game,()=>({plan:JSON.stringify(ROOM_BLUEPRINTS.money),custom:roomEditor.test,name:roomDef().name}))).toEqual({plan:baseline.plan,custom:null,name:'THE MONEY PIT'});
});

test('viewing and saving a built-in room never changes the paused run or original definition',async({game})=>{
  await combat(game);await run(game,()=>{state.t=12;pauseGame();});await game.locator('#roomEditorPause').click();
  await game.locator('#reName').fill('Easier Money Pit');await game.locator('#reSave').click();await game.locator('#reClose').click();
  expect(await run(game,()=>({mode:state.mode,t:state.t,name:roomDef().name,custom:roomEditor.test,record:!!p.record}))).toEqual({mode:'pause',t:12,name:'THE MONEY PIT',custom:null,record:true});
  await game.locator('#roomEditorPause').click();await game.locator('#rePlay').click();await expect(game.locator('#menuConfirmOverlay')).toBeVisible();
  await game.locator('#menuConfirmCancel').click();await expect(game.locator('#roomEditorOverlay')).toBeVisible();
  expect(await run(game,()=>state.t)).toBe(12);
});

test('dirty drafts support cancel and discard without losing the selected library entry',async({game})=>{
  await game.locator('#roomEditorTitle').click();await game.locator('#reName').fill('Unsaved room');await game.locator('#reLibrary').selectOption('motor');
  await game.locator('#menuConfirmCancel').click();await expect(game.locator('#reLibrary')).toHaveValue('money');await expect(game.locator('#reName')).toHaveValue('Unsaved room');
  await game.locator('#reLibrary').selectOption('motor');await game.locator('#menuConfirmAccept').click();await expect(game.locator('#reLibrary')).toHaveValue('motor');
  await game.locator('#reDuplicate').click();await game.locator('#reSave').click();await game.locator('#reDelete').click();await game.locator('#menuConfirmAccept').click();
  expect(await run(game,()=>roomEditor.rooms)).toEqual([]);await expect(game.locator('#reLibrary')).toHaveValue('money');
});

test('imports reject special enemies, invalid timing, missing doors and oversized schedules',async({game})=>{
  const errors=await run(game,()=>{
    const mutations=[p=>p.mix[0].type='hZealot',p=>p.waves[0].type='xWisp',p=>p.arena='halo',p=>p.doors=[],p=>p.waves[0].every=-1,p=>p.waves[0].until=700,p=>p.cap=Infinity,p=>p.duration=0,p=>p.waves=Array(41).fill(p.waves[0]),p=>{p.duration=600;p.waves=[{at:0,until:600,every:.1,type:'grunt',count:200,doors:[0]}];}];
    return mutations.map(change=>{const plan=structuredClone(ROOM_BLUEPRINTS.money);change(plan);try{roomEditorClean(plan);return null;}catch(e){return e.message;}});
  });
  expect(errors).toHaveLength(10);expect(errors.every(Boolean)).toBe(true);
  await game.locator('#roomEditorTitle').click();await game.locator('#reTab-share').click();await game.locator('#reJSON').fill('{"format":"wrong","version":1}');await game.locator('#reImportJSON').click();
  await expect(game.locator('#reStatus')).toContainText('BMBP room export');
  expect(await run(game,()=>roomEditor.draft.id)).toBe('money');
});

test('storage failure keeps the draft available for export and reports that it was not saved',async({game})=>{
  await game.locator('#roomEditorTitle').click();await game.locator('#reNew').click();
  await run(game,()=>{Storage.prototype.setItem=function(){throw new DOMException('Full','QuotaExceededError');};});
  await game.locator('#reSave').click();await expect(game.locator('#reStatus')).toContainText('storage is unavailable or full');
  expect(await run(game,()=>({count:roomEditor.rooms.length,dirty:roomEditorDirty(),name:roomEditor.draft.name}))).toEqual({count:0,dirty:true,name:'MY NEW ROOM'});
});

test('online co-op cannot activate a local room override',async({game})=>{
  await combat(game,2);await run(game,()=>pauseGame());await expect(game.locator('#roomEditorPause')).toBeDisabled();
  const result=await run(game,()=>{const before=JSON.stringify(roomDef());roomEditorRun(ROOM_BLUEPRINTS.motor,true);roomEditorOpen();return{same:before===JSON.stringify(roomDef()),test:roomEditor.test,mode:state.mode};});
  expect(result).toEqual({same:true,test:null,mode:'pause'});
});
