import { test, expect, run, loadGame } from './helpers/game.mjs';
import { mockSignaling, localLobby } from './helpers/network.mjs';
import { cloudHarness, cloudGuest } from './helpers/cloud.mjs';

// Each contestant needs their own browser storage, so the guest gets their own context.
// One signaling relay serves both.
async function secondContestant(browser,context){
  const guestContext=await browser.newContext({baseURL:'http://127.0.0.1:3108'});
  const guest=await guestContext.newPage();
  await mockSignaling(context,guestContext);
  return {guest,guestContext};
}

const listAs=(tab,name)=>tab.evaluate(name=>window.__gameTest(
  `(async()=>{await records.client.rpc('bmbp_set_profile',{expected_player:records.user.id,arcade_name:${JSON.stringify(name)},listed:true});await recordSync();})()`),name);

async function readBoard(tab,which){
  return tab.evaluate(which=>window.__gameTest(`(async()=>{
    const {data}=await records.client.rpc('bmbp_leaderboard',{board:${JSON.stringify(which)}});
    return (data||[]).map(row=>row.arcade_name+' :: '+row.score);
  })()`),which);
}

async function playTeamShow(page,guest,score){
  for(const tab of [page,guest])await localLobby(tab);
  await run(page,()=>coopStartConnection('host'));
  const code=await run(page,()=>coop.code);
  await guest.locator('#coopCode').fill(code);
  await run(guest,()=>coopStartConnection('client'));
  await expect.poll(()=>run(guest,()=>coop.myId)).toBe(1);
  await guest.locator('#coopReady').click();
  await expect(page.locator('#coopStart')).toBeEnabled();
  await page.locator('#coopStart').click();
  await expect.poll(()=>run(guest,()=>coop.running)).toBe(true);
  await run(page,()=>{arcadeEntranceStep(CONTESTANT_STAGE.duration);state.arcadeInputLock=0;state.phase='combat';startEncounter('money');for(const q of coop.players)q.invuln=999;});
  await expect.poll(()=>run(guest,()=>state.phase==='combat'&&!arcadeInputBlocked())).toBe(true);
  // Give the guest a takedown of their own so per-seat stats are exercised too.
  await run(guest,()=>{coop.testInput={mx:0,my:0,angle:0,firing:true};for(let i=0;i<20;i++)coopFrame(STEP);coopWireTick();});
  await expect.poll(()=>run(page,()=>coop.players[1].input?.firing)).toBe(true);
  await run(page,()=>{for(let i=0;i<20;i++)update(STEP);});
  // Records ride every tenth packet; a seat keeps the one it was last sent.
  const carried=await run(page,()=>{
    const sent=[];for(let i=0;i<10;i++)sent.push(JSON.parse(coopSnapshot()).players[0].record!==undefined);
    return sent.filter(Boolean).length;
  });
  expect(carried,'records ride a tenth of the packets').toBe(1);
  await expect.poll(()=>run(guest,()=>!!coopLocal().record)).toBe(true);
  await page.evaluate(score=>window.__gameTest(`state.score=${score};endRun(true);`),score);
  await expect.poll(()=>run(guest,()=>coop.remoteMode)).toBe('end');
}

test('a team show is one board row that names everyone who played it',async({browser,context,page})=>{
  test.setTimeout(120_000);
  const cloud=await cloudHarness();const errors=[];let guestContext;
  try{
    await cloud.install(page,{session:true});
    const made=await secondContestant(browser,context);guestContext=made.guestContext;
    const guest=made.guest;
    await cloud.install(guest,{session:true,user:cloudGuest});
    for(const tab of [page,guest])tab.on('pageerror',error=>errors.push(error.message));
    await loadGame(page);await loadGame(guest);
    for(const tab of [page,guest])await expect.poll(()=>run(tab,()=>records.user?.id)).toBeTruthy();
    await listAs(page,'HOST ONE');await listAs(guest,'GUEST TWO');

    await playTeamShow(page,guest,30000);

    // Every contestant keeps the team score on their own record, never as a solo score.
    for(const tab of [page,guest]){
      await expect.poll(()=>run(tab,()=>recordTotals().stats.bestCoop)).toBe(30000);
      const stats=await run(tab,()=>recordTotals().stats);
      expect(stats.bestSolo,'a team show is never a solo score').toBe(0);
      expect(stats.runs,'each contestant counts one show').toBe(1);
    }

    // Shots belong to the seat that fired them, not to whoever is simulating.
    const shots=await Promise.all([page,guest].map(tab=>run(tab,()=>recordTotals().stats.shots)));
    expect(shots[1],'the guest keeps the shots they fired').toBeGreaterThan(0);
    expect(shots[0],'the host is not credited with a teammate\'s shots').toBe(0);

    await run(page,async()=>{await recordSync();});
    await run(guest,async()=>{await recordSync();});
    await expect.poll(()=>readBoard(page,'coop')).toEqual(['GUEST TWO + HOST ONE :: 30000']);
    expect(await readBoard(page,'solo'),'a team show never reaches the solo board').toEqual([]);
    expect(errors).toEqual([]);
  }finally{await guestContext?.close();await cloud.close();}
});

test('a teammate who keeps scores private is counted, and can add their name later',async({browser,context,page})=>{
  test.setTimeout(120_000);
  const cloud=await cloudHarness();let guestContext;
  try{
    await cloud.install(page,{session:true});
    const made=await secondContestant(browser,context);guestContext=made.guestContext;
    const guest=made.guest;
    await cloud.install(guest,{session:true,user:cloudGuest});
    await loadGame(page);await loadGame(guest);
    for(const tab of [page,guest])await expect.poll(()=>run(tab,()=>records.user?.id)).toBeTruthy();
    await listAs(page,'HOST ONE');

    await playTeamShow(page,guest,41000);
    await run(page,async()=>{await recordSync();});
    await run(guest,async()=>{await recordSync();});

    // The guest never opted in, so the show still appears with the team counted.
    await expect.poll(()=>readBoard(page,'coop')).toEqual(['HOST ONE + 1 MORE :: 41000']);

    // The guest can join from the board itself, without hunting for the account tab.
    await run(guest,()=>openRecords());
    await guest.getByRole('button',{name:'LEADERBOARD',exact:true}).click();
    await expect(guest.locator('#recordBoardWho')).toHaveText('CONTESTANT');
    await guest.locator('#recordBoardMode').selectOption('coop');
    await expect(guest.locator('#recordBoardWho')).toHaveText('TEAM');
    await expect(guest.locator('#recordBoardJoin')).toBeVisible();
    await guest.locator('#recordBoardJoin').click();
    await expect(guest.locator('#recordBoardJoin')).toBeHidden();
    await expect.poll(()=>readBoard(page,'coop')).toEqual([expect.stringContaining('HOST ONE')]);
    const row=(await readBoard(page,'coop'))[0];
    expect(row,'the team row now names both contestants').not.toContain('MORE');
    expect(row).toContain('CONTESTANT BBBB');
  }finally{await guestContext?.close();await cloud.close();}
});

test('a guest who leaves mid-show keeps the score they played for',async({browser,context,page})=>{
  test.setTimeout(120_000);
  const cloud=await cloudHarness();let guestContext;
  try{
    await cloud.install(page,{session:true});
    const made=await secondContestant(browser,context);guestContext=made.guestContext;
    const guest=made.guest;
    await cloud.install(guest,{session:true,user:cloudGuest});
    await loadGame(page);await loadGame(guest);
    for(const tab of [page,guest])await expect.poll(()=>run(tab,()=>records.user?.id)).toBeTruthy();
    await listAs(page,'HOST ONE');await listAs(guest,'GUEST TWO');

    for(const tab of [page,guest])await localLobby(tab);
    await run(page,()=>coopStartConnection('host'));
    const code=await run(page,()=>coop.code);
    await guest.locator('#coopCode').fill(code);
    await run(guest,()=>coopStartConnection('client'));
    await expect.poll(()=>run(guest,()=>coop.myId)).toBe(1);
    await guest.locator('#coopReady').click();
    await page.locator('#coopStart').click();
    await expect.poll(()=>run(guest,()=>coop.running)).toBe(true);
    await run(page,()=>{arcadeEntranceStep(CONTESTANT_STAGE.duration);state.arcadeInputLock=0;});

    // The team banks $18,000, the guest drops out, and the host finishes at $60,000.
    await run(page,()=>{state.score=18000;coopBroadcast(coopSnapshot());});
    await expect.poll(()=>run(guest,()=>state.score)).toBe(18000);
    await run(guest,()=>{recordCheckpoint();});
    await run(guest,()=>coopDisconnect(true));
    await run(page,()=>{state.score=60000;endRun(true);});

    const left=await run(guest,()=>recordTotals().stats);
    expect(left.bestCoop,'a contestant keeps the show as it stood when they left').toBe(18000);
    expect(left.bestSolo,'their team play is never a solo score').toBe(0);
    expect(await run(page,()=>recordTotals().stats.bestCoop),'the host keeps the finished show').toBe(60000);

    // Only the contestants who were there at the end enter that show on the board.
    await run(page,async()=>{await recordSync();});
    await run(guest,async()=>{await recordSync();});
    await expect.poll(()=>readBoard(page,'coop')).toEqual(['HOST ONE + 1 MORE :: 60000']);
  }finally{await guestContext?.close();await cloud.close();}
});
