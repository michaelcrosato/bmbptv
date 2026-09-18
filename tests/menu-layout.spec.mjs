import { test, expect, loadGame, run, combat } from './helpers/game.mjs';

async function fits(page, selector) {
  const bounds=await page.locator(selector).boundingBox();
  const viewport=page.viewportSize();
  expect(bounds,selector+' is visible').toBeTruthy();
  expect(bounds.x,selector+' left').toBeGreaterThanOrEqual(0);
  expect(bounds.y,selector+' top').toBeGreaterThanOrEqual(0);
  expect(bounds.x+bounds.width,selector+' right').toBeLessThanOrEqual(viewport.width+1);
  expect(bounds.y+bounds.height,selector+' bottom').toBeLessThanOrEqual(viewport.height+1);
}

test('Dev diagnostics and map-tour controls fit phones and short landscape screens',async({game},info)=>{
  await run(game,()=>{Object.assign(dev.values,{'inspect.stats':true,'inspect.size':'large','inspect.room':true,'player.god':true});devStartAll();arcadeDismissRules();state.arcadeInputLock=0;});
  for(const viewport of [{width:320,height:568},{width:390,height:844},{width:667,height:375}]){
    await game.setViewportSize(viewport);
    for(const position of ['top-left','top-right','bottom-left','bottom-right']){
      await game.evaluate(position=>window.__gameTest(`dev.values['inspect.position']=${JSON.stringify(position)};syncViewport();devUpdateBadge();render();`),position);
      await fits(game,'#devInspectBar');await fits(game,'#devDiagToggle');await fits(game,'#devTourNext');await fits(game,'#devDiagnostics');
      const panel=await game.locator('#devDiagnostics').evaluate(el=>({w:el.clientWidth,sw:el.scrollWidth,h:el.clientHeight,sh:el.scrollHeight}));expect(panel.sw).toBeLessThanOrEqual(panel.w);expect(panel.h).toBeGreaterThan(40);
    }
    await game.screenshot({path:info.outputPath('dev-diagnostics-'+viewport.width+'.png')});
  }
  await game.locator('#devDiagToggle').click();await expect(game.locator('#devDiagnostics')).toBeHidden();
  await game.locator('#devTourNext').click();
  // devTourNext() returns silently unless a dev session is active, the tour is running
  // and the game is in play, so a bare read of the room says only that nothing moved.
  // Poll, which also covers a click the runner delivers before the page settles, and
  // report every guard so a failure here explains itself.
  await expect.poll(()=>run(game,()=>({room:circuit.current,mode:state.mode,dev:dev.active,tour:!!dev.tour?.active,solo:devSessionAllowed()})),
    {message:'NEXT MAP advances the map tour'}).toMatchObject({room:'fanclub'});
});

for(const viewport of [{width:320,height:568},{width:390,height:844},{width:667,height:375}]){
  test(`the show entrance and arcade instructions fit ${viewport.width} by ${viewport.height}`,async({game},info)=>{
    await game.setViewportSize(viewport);await run(game,()=>syncViewport());await combat(game,4);
    await run(game,()=>{arcadeBeginEntrance();update(.5);render();});
    const stage=await run(game,()=>{const layout=arcadeStageLayout();return{pixelCanvas:arcadeLocal.stage instanceof HTMLCanvasElement,seats:coop.players.map(q=>arcadeStageScreenPosition(q,layout)),width:layout.w};});
    expect(stage.pixelCanvas).toBe(true);expect(stage.seats).toHaveLength(4);
    expect(stage.seats.every(q=>q.x>24&&q.x<stage.width-24)).toBe(true);
    await expect(game.locator('.compact-hud')).toBeHidden();await fits(game,'#touchPause');
    await game.screenshot({path:info.outputPath('responsive-entrance.png')});
    await run(game,()=>{enterCircuitRoom('haunted');render();});
    await fits(game,'.arcade-rule-card');await fits(game,'#arcadeRuleGo');
    const content=await game.locator('.arcade-rule-card').evaluate(el=>({w:el.clientWidth,sw:el.scrollWidth,h:el.clientHeight,sh:el.scrollHeight}));
    expect(content.sw).toBeLessThanOrEqual(content.w);expect(content.sh).toBeLessThanOrEqual(content.h);
    await game.screenshot({path:info.outputPath('responsive-rules.png')});
    await game.locator('#arcadeRuleGo').click();await expect(game.locator('#arcadeRules')).toBeHidden();
    await run(game,()=>{state.arcadeInputLock=0;state.perk='H';touch.used=true;document.body.classList.add('touch-mode');updateHUD(true);render();});
    await fits(game,'#arcadePrompt');await fits(game,'#exitVehicle');await expect(game.locator('#touchPulse')).toBeHidden();
    expect(await run(game,()=>usePerkAction())).toBe(false);
    await run(game,()=>{enterCircuitRoom('last');arcadeDismissRules();state.arcadeInputLock=0;updateHUD(true);render();});
    await fits(game,'#touchPulse');await game.locator('#touchPulse').click();
    expect(await run(game,()=>p.rollCD)).toBe(3);
  });
}

test('the smallest phone keeps Press Start and the main menu controls reachable',async({page})=>{
  await page.setViewportSize({width:320,height:568});await loadGame(page,{splash:true});
  await fits(page,'#showEnter');
  const label=await page.locator('#showEnter').evaluate(el=>({client:el.clientWidth,scroll:el.scrollWidth}));
  expect(label.scroll).toBeLessThanOrEqual(label.client);
  await page.locator('#showEnter').click();
  for(const id of ['startBtn','showRouteDescription','coopOpen','titleMap','titleRecords','howBtn','menuSettingsTitle','menuFeaturedTitle']){
    await page.locator('#'+id).scrollIntoViewIfNeeded();await fits(page,'#'+id);
  }
  await page.locator('#menuFeaturedTitle').click();await fits(page,'#menuFeaturedBack');
  await expect(page.locator('#menuFeaturedOverlay .menu-theme')).toHaveCount(10);
});

for(const key of ['Enter','Space']){
  test(`holding ${key} on the splash opens only the main menu`,async({page})=>{
    await loadGame(page,{splash:true});
    await page.keyboard.down(key);await page.keyboard.down(key);await page.keyboard.up(key);
    await expect(page.locator('#showMenu')).toBeVisible();await expect(page.locator('#perkOverlay')).toBeHidden();
    await page.locator('#startBtn').press('Enter');await expect(page.locator('#perkOverlay')).toBeVisible();
  });
}

test('records keep every section and save status reachable above a long phone stats list',async({game})=>{
  await game.setViewportSize({width:390,height:844});await run(game,()=>syncViewport());
  await fits(game,'.show-utility');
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

test('the map shows one nine-level path and earned secret clues without moving the player',async({game})=>{
  await game.locator('#titleMap').click();
  const route=['money','motor','dead','rotor','cross','furnace','last','vault','house'];
  expect(await game.locator('#menuMapRoom option').evaluateAll(els=>els.map(el=>el.value))).toEqual(route);
  expect(await game.locator('#circuitSvg [data-room]').evaluateAll(els=>els.map(el=>el.dataset.room))).toEqual(route);
  await expect(game.locator('#circuitSvg .map-link')).toHaveCount(8);
  await expect(game.locator('#circuitSvg .secret-dot')).toHaveCount(9);
  expect(await game.locator('#circuitSvg .map-link').evaluateAll(els=>els.map(el=>[el.dataset.from,el.dataset.to]))).toEqual(route.slice(0,-1).map((id,i)=>[id,route[i+1]]));
  await game.getByRole('button',{name:'NEXT MOTOR POOL',exact:true}).click();
  await expect(game.locator('#menuMapRoom')).toHaveValue('motor');
  await expect(game.locator('#mapDetail')).toBeFocused();
  expect(await run(game,()=>circuit.current)).toBe('money');
  await game.locator('#menuMapRoom').selectOption('house');
  await expect(game.locator('.menu-map-exits')).toContainText('finish the show');
  await game.locator('#circuitSvg [data-room="money"]').focus();await game.keyboard.press('Enter');
  await expect(game.locator('#circuitSvg [data-room="money"]')).toBeFocused();
  await game.locator('#mapClose').click();
  await game.locator('#startBtn').click();await game.locator('#perkA').click();await game.keyboard.press('p');await game.locator('#pauseMap').click();
  await expect(game.locator('#menuMapRoom option')).toHaveCount(9);
  await game.locator('#menuMapRoom').selectOption('money');
  await expect(game.locator('.menu-map-exits')).toContainText('MOTOR POOL');
  await expect(game.locator('#mapDetail')).toContainText('OPTIONAL SECRET: THE FAN CLUB');
  await expect(game.locator('.secret-state')).not.toContainText('UNLOCKED');
  expect(await run(game,()=>({room:circuit.current,route:circuit.mode,mode:state.mode}))).toEqual({room:'money',route:'circuit',mode:'map'});
  await run(game,()=>{state.mode='play';enterCircuitRoom('fanclub');openMap();});
  await expect(game.locator('#menuMapRoom')).toHaveValue('money');
  await expect(game.locator('#circuitSvg [data-room="money"]')).toContainText('IN SECRET ROOM');
  await expect(game.locator('#mapDetail')).toContainText('Return here after the secret');
  await run(game,()=>{state.mode='play';enterCircuitRoom('paint');arcadeDismissRules();openMap();});
  await expect(game.locator('#circuitSvg .current')).toHaveCount(0);
  await expect(game.locator('#menuMapRoom option')).toHaveCount(9);
  await expect(game.locator('#circuitTrail')).toContainText('ONE ROUTE · 9 NORMAL LEVELS');
});

for(const viewport of [{width:390,height:844},{width:667,height:375}]){
  test(`perk, class and result actions fit a ${viewport.width} by ${viewport.height} screen`,async({game},testInfo)=>{
    await game.setViewportSize(viewport);await run(game,()=>syncViewport());
    await game.locator('#startBtn').click();
    await fits(game,'#perkOverlay .menu-header');await fits(game,'#perkOverlay .menu-footer');
    await expect(game.locator('#perkOverlay [data-perk]')).toHaveCount(8);
    await game.locator('#perkH').scrollIntoViewIfNeeded();await fits(game,'#perkH');
    await fits(game,'#perkOverlay .menu-footer');
    const perkWidth=await game.locator('#perkOverlay .menu-body').evaluate(el=>({visible:el.clientWidth,content:el.scrollWidth}));
    expect(perkWidth.content).toBeLessThanOrEqual(perkWidth.visible);
    await game.screenshot({path:testInfo.outputPath('eight-perks.png')});
    await game.locator('#perkH').click();expect(await run(game,()=>state.perk)).toBe('H');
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
