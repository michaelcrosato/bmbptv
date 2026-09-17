import { readFile } from 'node:fs/promises';
import { test, expect, run, combat } from './helpers/game.mjs';

test('starting enemies are present at exact positions before time advances and a layout-only room clears normally',async({game})=>{
  const result=await run(game,()=>{
    const plan=structuredClone(ROOM_BLUEPRINTS.money);Object.assign(plan,{mode:'layout',cap:3,supplies:false,initialEnemies:[{type:'grunt',x:240,y:160,facing:0},{type:'tank',x:700,y:160,facing:180},{type:'zombie',x:480,y:340,facing:270}]});
    roomEditorRun(plan,true,true);
    const atEntry={mode:state.mode,t:state.t,closed:state.encounter.closed,duration:state.encounter.duration,count:state.spawned,total:roomEditor.test.total,doors:doors.map(d=>d.warn),enemies:enemies.map(e=>({type:e.type,x:e.x,y:e.y,heading:e.heading,spawn:e.spawn})),log:structuredClone(roomEditor.test.log)};
    update(5);const paused=state.t;roomEditorStep(1);const stepped={t:state.t,mode:state.mode};
    enemies.forEach(e=>e.dead=true);roomEditorStep(1);return{atEntry,paused,stepped,phase:state.phase,gifts:sponsorGifts.length};
  });
  expect(result.atEntry).toMatchObject({mode:'pause',t:0,closed:true,duration:0,count:3,total:3,doors:[0,0,0,0]});
  expect(result.atEntry.enemies).toEqual([{type:'grunt',x:240,y:160,heading:0,spawn:0},{type:'tank',x:700,y:160,heading:Math.PI,spawn:0},{type:'zombie',x:480,y:340,heading:Math.PI*1.5,spawn:0}]);
  expect(result.atEntry.log.every(e=>e.time===0&&e.side===null)).toBe(true);
  expect(result.paused).toBe(0);expect(result.stepped.t).toBeCloseTo(1/60);expect(result.stepped.mode).toBe('pause');expect(result.phase).toBe('intermission');expect(result.gifts).toBe(3);
});

for(const mode of ['adaptive','schedule'])test(`${mode} arrivals respect the cap occupied by starting enemies and keep their first spawn slot`,async({game})=>{
  const result=await game.evaluate(mode=>window.__gameTest(`(()=>{
    const plan=structuredClone(ROOM_BLUEPRINTS.money);Object.assign(plan,{mode:${JSON.stringify(mode)},cap:2,target:[2,2],duration:5,startDelay:0,warning:0,interval:.1,burst:1,adaptivePace:false,surge:false,avoidPlayer:false,doors:[1],mix:[{type:'grunt',weight:100,from:0}],overrides:[{type:'gunner',at:0,every:0}],initialEnemies:[{type:'zombie',x:240,y:160,facing:0},{type:'zombie',x:700,y:160,facing:180}],waves:[{type:'gunner',at:0,until:0,every:0,count:1,doors:[1]}]});
    roomEditorRun(plan,true);for(let i=0;i<60;i++)updateEncounter(STEP);const full=state.spawned;enemies[0].dead=true;
    for(let i=0;i<60;i++)updateEncounter(STEP);return{full,total:state.spawned,active:hostileCount(),last:roomEditor.test.log.at(-1)};
  })()`),mode);
  expect(result).toMatchObject({full:2,total:3,active:2,last:{type:'gunner',side:1}});
});

test('published starting layouts also apply to normal room entry and do not respawn on a cleared return',async({game})=>{
  await combat(game);
  const result=await run(game,()=>{
    const plan=ROOM_BLUEPRINTS.motor;Object.assign(plan,{mode:'layout',initialEnemies:[{type:'gunner',x:210,y:130,facing:90},{type:'tank',x:740,y:130,facing:180}]});
    enterCircuitRoom('motor');const entry={test:roomEditor.test,types:enemies.map(e=>e.type),positions:enemies.map(e=>[e.x,e.y]),record:!!p.record};
    roomRecord().cleared=true;roomRecord().gift=true;enterCircuitRoom('money');enterCircuitRoom('motor');return{entry,returnCount:enemies.length,phase:state.phase};
  });
  expect(result).toEqual({entry:{test:null,types:['gunner','tank'],positions:[[210,130],[740,130]],record:true},returnCount:0,phase:'exit'});
});

test('starting layouts survive save, download, import, and reload with version 2 exports',async({game})=>{
  await game.locator('#roomEditorTitle').click();await game.locator('#reNew').click();await game.locator('#reTab-layout').click();
  await game.locator('#reBrushEnemy').selectOption('tank');await game.locator('#reFormation').selectOption('row');await game.locator('#reFormationCount').fill('3');await game.locator('#rePlaceCenter').click();
  await game.locator('#re-initialEnemies-2-facing').fill('225');await game.locator('#reSave').click();
  const saved=await run(game,()=>structuredClone(roomEditor.draft));expect(saved.initialEnemies).toHaveLength(3);
  const pending=game.waitForEvent('download');await game.locator('#reExport').click();const file=await pending,raw=await readFile(await file.path(),'utf8');
  expect(JSON.parse(raw)).toEqual({format:'bmbp-room',version:2,room:saved});
  await game.reload();await game.locator('#showEnter').click();await game.locator('#roomEditorTitle').click();await game.locator('#reLibrary').selectOption(saved.id);
  expect(await run(game,()=>roomEditor.draft.initialEnemies)).toEqual(saved.initialEnemies);
  await game.locator('#reTab-share').click();await game.locator('#reJSON').fill(raw);await game.locator('#reImportJSON').click();
  expect(await run(game,()=>roomEditor.draft.initialEnemies)).toEqual(saved.initialEnemies);
  await game.locator('#reTab-layout').click();await game.locator('#reInspectStart').click();await expect(game.locator('#pauseOverlay')).toBeVisible();
  expect(await run(game,()=>enemies.map(e=>({type:e.type,x:e.x,y:e.y,facing:e.heading*180/Math.PI})))).toEqual(saved.initialEnemies);
  await game.locator('#reTestFrame').click();expect(await run(game,()=>state.t)).toBeCloseTo(1/60);
  await game.locator('#rePauseReturn').click();await expect(game.locator('#reLog')).toContainText('Placed');
});

test('version 1 saved rooms and files upgrade without losing existing spawn settings',async({game})=>{
  const legacy=await run(game,()=>{const room=structuredClone(ROOM_BLUEPRINTS.motor);delete room.initialEnemies;room.id='room-legacy';room.name='Legacy garage';localStorage.setItem(ROOM_EDITOR_KEY,JSON.stringify({version:1,rooms:[room]}));return room;});
  await game.reload();await game.locator('#showEnter').click();await game.locator('#roomEditorTitle').click();await game.locator('#reLibrary').selectOption('room-legacy');
  expect(await run(game,()=>roomEditor.draft)).toEqual({...legacy,initialEnemies:[]});
  await game.locator('#reTab-share').click();await game.locator('#reJSON').fill(JSON.stringify({format:'bmbp-room',version:1,room:legacy}));await game.locator('#reImportJSON').click();
  expect(await run(game,()=>roomEditor.draft.initialEnemies)).toEqual([]);await game.locator('#reSave').click();
  expect(await run(game,()=>JSON.parse(localStorage.getItem(ROOM_EDITOR_KEY)).version)).toBe(2);
});

test('placement imports reject boss enemies, off-arena centers, invalid facing and counts above the cap',async({game})=>{
  const rejected=await run(game,()=>{
    const mutations=[p=>p.initialEnemies[0].type='hZealot',p=>p.initialEnemies[0].x=12,p=>p.initialEnemies[0].y=538,p=>p.initialEnemies[0].x=Infinity,p=>p.initialEnemies[0].facing=-1,p=>p.initialEnemies[0].facing=361,p=>p.initialEnemies=Array(201).fill(p.initialEnemies[0]),p=>{p.cap=1;p.initialEnemies.push({...p.initialEnemies[0]});}];
    return mutations.map(change=>{const p=structuredClone(ROOM_BLUEPRINTS.money);p.mode='layout';p.initialEnemies=[{type:'tank',x:480,y:280,facing:0}];change(p);try{roomEditorClean(p);return false;}catch{return true;}});
  });expect(rejected).toEqual(Array(8).fill(true));
});

test('every formation fits near boundaries as a group, refuses overflow and restores in one undo',async({game})=>{
  const results=await run(game,()=>{
    roomEditorOpen();roomEditorNew();const rows=[];
    for(const formation of ['single','row','column','grid','ring']){
      roomEditor.draft.initialEnemies=[];roomEditorResetHistory();Object.assign(roomEditor.brush,{formation,count:6,spacing:60,type:'tank'});roomEditorAddFormation(12,22);
      const positions=structuredClone(roomEditor.draft.initialEnemies),valid=!!roomEditorClean(roomEditor.draft);roomEditorHistory();const undone=roomEditor.draft.initialEnemies.length;roomEditorHistory(true);
      rows.push({formation,positions,valid,undone,restored:JSON.stringify(positions)===JSON.stringify(roomEditor.draft.initialEnemies)});
    }
    Object.assign(roomEditor.brush,{formation:'row',count:40,spacing:160});roomEditor.draft.cap=200;const beforeRejected=JSON.stringify(roomEditor.draft);roomEditorAddFormation();
    return{rows,rejected:beforeRejected===JSON.stringify(roomEditor.draft),status:roomEditor.status};
  });
  for(const row of results.rows){expect(row.valid).toBe(true);expect(row.undone).toBe(0);expect(row.restored).toBe(true);expect(row.positions).toHaveLength(row.formation==='single'?1:6);expect(new Set(row.positions.map(e=>e.x+','+e.y)).size).toBe(row.positions.length);}
  expect(results.rejected).toBe(true);expect(results.status).toContain('does not fit');
});

test('undo and redo cover form edits and placements across saves without duplicating saved rooms',async({game})=>{
  await game.locator('#roomEditorTitle').click();await game.locator('#reTab-layout').click();await game.locator('#rePlaceCenter').click();
  await game.locator('#re-initialEnemies-0-x').fill('250');await game.locator('#reSave').click();const id=await run(game,()=>roomEditor.draft.id);
  await game.locator('#reUndo').click();expect(await run(game,()=>roomEditor.draft.initialEnemies[0].x)).toBe(480);
  await game.locator('#reSave').click();expect(await run(game,()=>roomEditor.rooms.length)).toBe(1);expect(await run(game,()=>roomEditor.draft.id)).toBe(id);
  await game.locator('#reRedo').click();expect(await run(game,()=>roomEditor.draft.initialEnemies[0].x)).toBe(250);
  await game.locator('#reUndo').click();await game.locator('#reUndo').click();expect(await run(game,()=>roomEditor.draft.initialEnemies)).toEqual([]);
  await game.locator('#reRedo').click();await game.locator('#reClearLayout').click();await game.locator('#reUndo').click();expect(await run(game,()=>roomEditor.draft.initialEnemies.length)).toBe(1);
  await game.locator('#reTab-room').click();await game.locator('#reName').fill('Different name');await game.locator('#reUndo').click();await expect(game.locator('#reName')).toHaveValue('THE MONEY PIT');
  await game.locator('#reName').fill('New branch');await expect(game.locator('#reRedo')).toBeDisabled();
});

test('waves can be duplicated, reordered and removed with undo preserving all settings',async({game})=>{
  await game.locator('#roomEditorTitle').click();await game.locator('#reNew').click();await game.locator('#reTab-spawning').click();
  await game.locator('#re-waves-0-type').selectOption('gunner');await game.locator('#re-waves-0-count').fill('7');
  const first=await run(game,()=>structuredClone(roomEditor.draft.waves[0]));await game.getByRole('button',{name:'Duplicate wave 1',exact:true}).click();
  expect(await run(game,()=>roomEditor.draft.waves)).toEqual([first,first]);await game.locator('#re-waves-1-type').selectOption('zombie');
  await game.getByRole('button',{name:'Move wave 2 earlier',exact:true}).click();expect(await run(game,()=>roomEditor.draft.waves.map(w=>w.type))).toEqual(['zombie','gunner']);
  await game.locator('#reUndo').click();expect(await run(game,()=>roomEditor.draft.waves.map(w=>w.type))).toEqual(['gunner','zombie']);
  await game.getByRole('button',{name:'Remove wave 1',exact:true}).click();await game.locator('#reUndo').click();expect(await run(game,()=>roomEditor.draft.waves[0])).toEqual(first);
});
