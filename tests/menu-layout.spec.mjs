import { test, expect, run, combat } from './helpers/game.mjs';

async function fits(page, selector) {
  const bounds=await page.locator(selector).boundingBox();
  const viewport=page.viewportSize();
  expect(bounds,selector+' is visible').toBeTruthy();
  expect(bounds.x,selector+' left').toBeGreaterThanOrEqual(0);
  expect(bounds.y,selector+' top').toBeGreaterThanOrEqual(0);
  expect(bounds.x+bounds.width,selector+' right').toBeLessThanOrEqual(viewport.width+1);
  expect(bounds.y+bounds.height,selector+' bottom').toBeLessThanOrEqual(viewport.height+1);
}

test('records keep every section and save status reachable above a long phone stats list',async({game})=>{
  await game.setViewportSize({width:390,height:844});await run(game,()=>syncViewport());
  await fits(game,'.menu-utility-grid');
  await game.locator('#titleRecords').click();
  await expect(game.locator('#recordStats')).toBeVisible();
  await expect(game.locator('#googleLogin')).toBeHidden();
  await expect(game.locator('#recordStats dt')).toHaveCount(18);
  await game.locator('#recordStats dt').last().scrollIntoViewIfNeeded();
  await fits(game,'#recordsClose');await fits(game,'.record-nav');await fits(game,'#recordSync');
  for(const [label,id]of [['ACCOUNT','recordAccount'],['PRIZE SHELF','recordPrizes'],['ACHIEVEMENTS','recordAchievements'],['LEADERBOARD','recordLeaderboard'],['STATS','recordStats']]){
    await game.getByRole('button',{name:label,exact:true}).click();
    await expect(game.locator('#'+id)).toBeVisible();
    expect(await game.locator('#recordsOverlay .menu-body').evaluate(el=>el.scrollTop)).toBe(0);
    const width=await game.locator('#recordsOverlay .menu-body').evaluate(el=>({visible:el.clientWidth,content:el.scrollWidth}));
    expect(width.content,label+' has no horizontal overflow').toBeLessThanOrEqual(width.visible);
  }
  await game.locator('#recordsClose').click();await expect(game.locator('#titleRecords')).toBeFocused();
});

test('room picker and named exits inspect both circuit modes without moving the player',async({game})=>{
  await game.locator('#titleMap').click();
  await expect(game.locator('#menuMapRoom option')).toHaveCount(19);
  await expect(game.locator('#circuitSvg [data-room]')).toHaveCount(19);
  await expect(game.locator('#circuitSvg .map-link')).toHaveCount(3);
  await game.getByRole('button',{name:'NORTH MOTOR POOL',exact:true}).click();
  await expect(game.locator('#menuMapRoom')).toHaveValue('motor');
  await expect(game.locator('#mapDetail')).toBeFocused();
  expect(await run(game,()=>circuit.current)).toBe('money');
  await game.locator('#menuMapRoom').selectOption('house');
  await expect(game.locator('.menu-map-exits')).toContainText('finish the show');
  await game.locator('#circuitSvg [data-room="money"]').focus();await game.keyboard.press('Enter');
  await expect(game.locator('#circuitSvg [data-room="money"]')).toBeFocused();
  await game.locator('#mapClose').click();
  await game.locator('#linearStart').click();await game.locator('#perkA').click();await game.keyboard.press('p');await game.locator('#pauseMap').click();
  await expect(game.locator('#menuMapRoom option')).toHaveCount(37);
  await game.locator('#menuMapRoom').selectOption('money');
  await expect(game.locator('.menu-map-exits')).toContainText('THE FAN CLUB');
  await game.locator('[data-map-exit="fanclub"]').click();
  await expect(game.locator('#mapDetail')).toContainText('This secret room is included');
  expect(await run(game,()=>({room:circuit.current,index:circuit.linearIndex,mode:state.mode}))).toEqual({room:'money',index:0,mode:'map'});
});

for(const viewport of [{width:390,height:844},{width:667,height:375}]){
  test(`perk, class and result actions fit a ${viewport.width} by ${viewport.height} screen`,async({game},testInfo)=>{
    await game.setViewportSize(viewport);await run(game,()=>syncViewport());
    await game.locator('#startBtn').click();
    await fits(game,'#perkOverlay .menu-header');await fits(game,'#perkOverlay .menu-footer');
    await expect(game.locator('#perkOverlay [data-perk]')).toHaveCount(7);
    await game.locator('#perkG').scrollIntoViewIfNeeded();await fits(game,'#perkG');
    await fits(game,'#perkOverlay .menu-footer');
    const perkWidth=await game.locator('#perkOverlay .menu-body').evaluate(el=>({visible:el.clientWidth,content:el.scrollWidth}));
    expect(perkWidth.content).toBeLessThanOrEqual(perkWidth.visible);
    await game.screenshot({path:testInfo.outputPath('seven-perks.png')});
    await game.locator('#perkG').click();expect(await run(game,()=>state.perk)).toBe('G');
    await combat(game);await run(game,()=>enterCircuitRoom('gauntlet'));
    await fits(game,'#gClassOverlay .menu-header');await fits(game,'#gClassOverlay .menu-footer');
    await expect(game.locator('#gClassOverlay button')).toHaveCount(4);
    const width=await game.locator('#gClassOverlay .menu-body').evaluate(el=>({visible:el.clientWidth,content:el.scrollWidth}));
    expect(width.content).toBeLessThanOrEqual(width.visible);
    await game.screenshot({path:testInfo.outputPath('class-selection.png')});
    await game.locator('#gClass-wizard').click();expect(await run(game,()=>state.mode)).toBe('play');
    await combat(game);await run(game,()=>{state.score=12345678;state.continues=2;endRun(false);});
    await fits(game,'#endOverlay .menu-header');await fits(game,'#endOverlay .menu-footer');
    await fits(game,'#continueBtn');await fits(game,'#menuEndHome');
    await game.screenshot({path:testInfo.outputPath('results.png')});
    await game.locator('#continueBtn').click();
    expect(await run(game,()=>({mode:state.mode,score:state.score,credits:state.continues}))).toEqual({mode:'play',score:12345678,credits:1});
    await run(game,()=>endRun(true));await expect(game.locator('#continueBtn')).toBeHidden();
    await game.locator('#menuEndHome').click();await expect(game.locator('#titleOverlay')).toBeVisible();
  });
}

test('phone developer sections clear search and preserve every launch preset',async({game})=>{
  await game.setViewportSize({width:390,height:844});await run(game,()=>syncViewport());
  await game.locator('#devTitle').click();
  await fits(game,'#menuDevSection');await fits(game,'#devStart');
  await expect(game.locator('.menu-dev-presets button')).toHaveCount(15);
  await expect(game.locator('#devEnable')).toBeHidden();await expect(game.locator('#devResume')).toBeHidden();
  await game.locator('#menuDevSection').selectOption('player');
  await expect(game.locator('#dev-panel-player')).toBeVisible();
  await game.locator('#devSearch').fill('grenade');
  await expect(game.locator('#devSearchNote')).toContainText('matching settings');
  await game.locator('#menuDevSection').selectOption('weapons');
  await expect(game.locator('#devSearch')).toHaveValue('');
  await expect(game.locator('#dev-panel-weapons')).toBeVisible();
  await game.locator('#menuDevSection').selectOption('quick');
  await game.locator('.menu-dev-presets [data-start="geometry"]').click();
  await expect(game.locator('#devOverlay')).toBeHidden();
  await game.keyboard.press('F8');await expect(game.locator('#devExit')).toBeVisible();
  await expect(game.locator('#devResume')).toBeEnabled();
  await fits(game,'#devStart');await fits(game,'#devExit');
});

test('menu actions remain clickable when the pointer rests on their lower edge',async({game})=>{
  await combat(game);await game.keyboard.press('p');
  await game.locator('#pauseHowBtn').click();await game.locator('#closeHowBtn').click();
  const resume=game.locator('#resumeBtn'),bounds=await resume.boundingBox();
  await game.mouse.move(bounds.x+bounds.width/2,bounds.y+bounds.height/2);
  // Measure after the existing 100ms hover transition has finished.
  await game.waitForTimeout(150);
  expect(await resume.boundingBox()).toEqual(bounds);
  // Closing one menu can leave the pointer at the edge of the next action.
  // Moving the hovered button makes it repeatedly leave and re-enter the pointer.
  const border=await resume.evaluate(el=>({x:el.clientLeft,y:el.clientTop}));
  const point={x:bounds.width/2,y:bounds.height-.5};
  const position={x:point.x-border.x,y:point.y-border.y};
  await game.mouse.move(bounds.x+point.x,bounds.y+point.y);
  await resume.click({position,timeout:5000});
  await expect(game.locator('body')).toHaveAttribute('data-mode','play');
});

test('a round trip through all pause menus preserves the active HUD nodes and styles',async({game})=>{
  await combat(game);
  const hud=()=>{
    const nodes=['compactScore','compactLives','timer','weaponText','round','touchPause'].map(id=>document.getElementById(id)).filter(Boolean);
    return nodes.map(el=>{const style=getComputedStyle(el),r=el.getBoundingClientRect();return {id:el.id,html:el.innerHTML,font:style.font,color:style.color,x:r.x,y:r.y,width:r.width,height:r.height};});
  };
  const before=await game.evaluate(hud);
  await run(game,()=>{window.__hudNodes=['compactScore','compactLives','timer','round'].map(id=>$(id));});
  await game.keyboard.press('p');
  for(const [open,close]of [['pauseMap','mapClose'],['pauseHowBtn','closeHowBtn'],['menuPauseSettings','menuSettingsDone'],['pauseRecords','recordsClose']]){
    await game.locator('#'+open).click();await game.locator('#'+close).click();
  }
  await game.locator('#resumeBtn').click();
  expect(await game.evaluate(hud)).toEqual(before);
  expect(await run(game,()=>window.__hudNodes.every(el=>el===$(el.id)))).toBe(true);
});

for(const viewport of [{width:390,height:844},{width:667,height:375}]){
  test(`revival explanation and life claim fit a ${viewport.width} by ${viewport.height} screen`,async({game},testInfo)=>{
    await game.setViewportSize(viewport);await combat(game,2);
    await run(game,()=>{
      syncViewport();state.lives=1;p.invuln=0;hitPlayer();state.freeze=0;
      state.t=p.outSince+30;updateHUD(true);render();
    });
    await fits(game,'#coopRevive');await fits(game,'#coopClaimLife');
    await expect(game.locator('#coopClaimLife')).toBeEnabled();
    const width=await game.locator('#coopRevive').evaluate(el=>({content:el.scrollWidth,visible:el.clientWidth}));
    expect(width.content).toBeLessThanOrEqual(width.visible);
    await game.screenshot({path:testInfo.outputPath('revival-ready.png')});
    await game.locator('#coopClaimLife').click();
    await expect(game.locator('#coopReviveTitle')).toContainText('RETURNING');
    expect(await run(game,()=>coop.players.map(coopLife))).toEqual([1,2]);
    await run(game,()=>{updatePlayer(.9);updateHUD(true);});
    await expect(game.locator('#coopRevive')).toBeHidden();
    await run(game,()=>{
      enterCircuitRoom('halo');hState().ready=0;hHitMarine(hState().marines[0]);
      hState().marines[1].saved=true;for(let i=0;i<100;i++)hHitMarine(hState().marines[1]);
      cameraLayout(performance.now()+1500);updateHUD(true);render();
    });
    await game.screenshot({path:testInfo.outputPath('ringfall-recruit-health.png')});
  });
}
