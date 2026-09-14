import { test, expect, run, combat, loadGame } from './helpers/game.mjs';
import { mockSignaling } from './helpers/network.mjs';

const route=['money','motor','dead','rotor','cross','furnace','last','vault','house'];
const secrets=['fanclub','garage','coldstore','hangar','offcamera','coldfeed','sponsors','goldroom','winners'];

// Supply completion results, then use the game's real unlock, door, transition,
// return, record and snapshot code. Challenge boundaries are checked separately.
async function installDriver(page){
  await run(page,()=>{
    const qualified={money:{kills:160,chain:80,time:60},motor:{vehicles:16,chain:80,time:75},dead:{fire:200,chain:120,time:75},rotor:{air:18,chain:100,time:90},cross:{kills:240,chain:120,time:90},furnace:{fire:220,chain:120,time:95},last:{score:150000,vehicles:24,chain:120,time:105},vault:{prizes:230,vaultPerfect:true,vaultSecondsLeft:3},house:{livesAtDefeat:3,time:90}};
    window.__circuitDriver={
      clear(earn){
        arcadeDismissRules();if(state.entrance)state.entrance.active=false;state.arcadeInputLock=0;state.freeze=0;
        state.mode='play';state.phase='combat';
        const before=roomRecord().secretUnlocked;
        if(earn)Object.assign(roomRecord(),qualified[circuit.current]);else roomRecord().damageHits=1;
        finishRoom();roomRecord().gift=true;state.giftChosen=true;
        state.phase=SECRETS[circuit.current]?'secretExit':circuit.current==='house'?'victoryExit':circuit.current==='vault'?'bonusEnd':'exit';
        enemies=[];enemyBullets=[];hazards=[];sponsorGifts=[];boss=null;
        return {before,unlocked:roomRecord().secretUnlocked,ports:portalList().map(q=>({side:q.side,to:q.to,kind:q.kind}))};
      },
      cross(side){
        const port=portalList().find(q=>q.side===side);if(!port)throw Error('No portal on side '+side);
        const pos=[{x:doors[0].x,y:BOUNDS.t},{x:BOUNDS.r,y:doors[1].y},{x:doors[2].x,y:BOUNDS.b},{x:BOUNDS.l,y:doors[3].y}][side];
        for(const q of coop.running?coop.players:[p])Object.assign(q,pos,{deadT:0,invuln:999,lives:3});
        state.lives=3;coopSave();circuit.doorLock=0;checkDoors(STEP);
        if(state.phase!=='transition')throw Error('Door did not start travel to '+port.to);
        for(let i=0;i<110&&state.phase==='transition';i++)update(STEP);
        return {room:circuit.current,mode:state.mode,win:state.win};
      }
    };
  });
}

for(const players of [1,4])for(const secretMode of ['missed','earned but skipped','earned and visited']){
  test(`${players===1?'solo':'four-player co-op'} completes all nine levels with secrets ${secretMode}`,async({game})=>{
    await combat(game,players);await installDriver(game);
    const visited=[];
    for(const [i,id]of route.entries()){
      expect(await run(game,()=>circuit.current)).toBe(id);
      const clear=await game.evaluate(earn=>window.__circuitDriver.clear(earn),secretMode!=='missed');
      expect(clear.before,id+' is never auto-unlocked').toBe(false);
      expect(clear.unlocked).toBe(secretMode!=='missed');
      const main={side:0,to:route[i+1]||'finish',kind:'route'};
      expect(clear.ports).toEqual(secretMode==='missed'?[main]:[main,{side:3,to:secrets[i],kind:'secret'}]);
      visited.push(id);
      if(secretMode==='earned and visited'){
        expect((await game.evaluate(()=>window.__circuitDriver.cross(3))).room).toBe(secrets[i]);visited.push(secrets[i]);
        const secret=await game.evaluate(()=>window.__circuitDriver.clear(false));
        expect(secret.ports).toEqual([{side:2,to:id,kind:'return'}]);
        expect((await game.evaluate(()=>window.__circuitDriver.cross(2))).room).toBe(id);visited.push(id);
        expect(await run(game,()=>portalList().map(q=>({side:q.side,to:q.to,kind:q.kind})))).toEqual([main]);
        expect(await run(game,()=>roomRecord().cleared&&roomRecord().gift&&roomRecord().secretVisited)).toBe(true);
      }
      const after=await game.evaluate(()=>window.__circuitDriver.cross(0));
      if(i<8)expect(after.room).toBe(route[i+1]);else expect(after).toMatchObject({mode:'end',win:true});
    }
    const result=await run(game,()=>({path:circuit.path,records:coop.running?coop.players.map(q=>q.record):[p.record],mode:circuit.mode}));
    expect(result.path).toEqual(visited);expect(result.mode).toBe('circuit');
    for(const record of result.records){expect(Object.keys(record.rooms).filter(id=>route.includes(id))).toEqual(route);expect(Object.keys(record.secrets)).toEqual(secretMode==='earned and visited'?secrets:[]);}
  });
}

test('a locked secret and retired branches cannot be entered through doors',async({game})=>{
  await combat(game);await installDriver(game);await game.evaluate(()=>window.__circuitDriver.clear(false));
  const result=await run(game,()=>{
    const blocked=[];
    for(const [to,side]of [['fanclub',3],['dead',1],['powder',2]]){
      const d=doors[side];p.x=side===3?BOUNDS.l:side===1?BOUNDS.r:d.x;p.y=side===2?BOUNDS.b:d.y;
      blocked.push(transition(to,side));
    }
    return{blocked,room:circuit.current,phase:state.phase,ports:portalList().map(q=>q.to)};
  });
  expect(result).toEqual({blocked:[false,false,false],room:'money',phase:'exit',ports:['motor']});
});

test('career circuit progress uses nine levels and nine secrets while preserving older discoveries',async({game})=>{
  await combat(game);
  const stored=await run(game,()=>{
    for(const id of ['money','motor','fanclub','halo','reclaimer'])p.record.rooms[id]=1;
    p.record.secrets.fanclub=1;p.record.secrets.reclaimer=1;recordCheckpoint();openRecords();return recordTotals();
  });
  await expect(game.locator('#recordStats dt').filter({hasText:/^Levels cleared$/}).locator('..')).toContainText('2 / 9');
  await expect(game.locator('#recordStats dt').filter({hasText:/^Secrets discovered$/}).locator('..')).toContainText('1 / 9');
  expect(stored.rooms.halo).toBe(1);expect(stored.rooms.reclaimer).toBe(1);expect(stored.secrets.reclaimer).toBe(1);
});

test('native WebRTC shares the fixed route and every earned secret return',async({context,page})=>{
  test.setTimeout(90_000);await mockSignaling(context);const guest=await context.newPage(),errors=[];
  for(const tab of [page,guest]){
    tab.on('pageerror',e=>errors.push(e.message));await loadGame(tab);
    await run(tab,()=>{const read=coopReadOptions;coopReadOptions=()=>({...read(),iceServers:[]});});
    await tab.locator('#coopOpen').click();
    await expect(tab.locator('#coopRouteMode')).toHaveCount(0);
  }
  await page.locator('#coopHost').click();await expect(page.locator('#coopRoom')).toBeVisible();
  const code=await run(page,()=>coop.code);await guest.locator('#coopCode').fill(code);await guest.locator('#coopJoin').click();
  await expect(guest.locator('#coopReady')).toBeEnabled();await guest.locator('#coopReady').click();
  await expect(page.locator('#coopStart')).toBeEnabled();await page.locator('#coopStart').click();
  await expect.poll(()=>run(guest,()=>coop.running)).toBe(true);await installDriver(page);
  for(const [i,id]of route.entries()){
    expect(await run(page,()=>circuit.current)).toBe(id);
    await page.evaluate(()=>window.__circuitDriver.clear(true));
    for(const [side,expected]of [[3,secrets[i]],[2,id],[0,route[i+1]||'house']]){
      if(side===2)await page.evaluate(()=>window.__circuitDriver.clear(false));
      await page.evaluate(side=>window.__circuitDriver.cross(side),side);
      await run(page,()=>{coopSave();coopBroadcast(coopSnapshot());});
      await expect.poll(()=>run(guest,()=>circuit.current)).toBe(expected);
      expect(await run(guest,()=>({mode:circuit.mode,ports:portalList().map(q=>q.to)}))).toEqual(await run(page,()=>({mode:circuit.mode,ports:portalList().map(q=>q.to)})));
    }
  }
  await expect.poll(()=>run(guest,()=>state.win&&state.mode==='end')).toBe(true);
  expect(await run(guest,()=>circuit.path)).toEqual(await run(page,()=>circuit.path));
  expect(await run(guest,()=>Object.keys(p.record.secrets))).toEqual(secrets);
  expect(errors).toEqual([]);
});
