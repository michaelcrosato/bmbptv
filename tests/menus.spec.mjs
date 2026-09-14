import { test, expect, loadGame, run, combat } from './helpers/game.mjs';

test('the splash opens the menu and Start Show uses the fixed playtest circuit',async({page})=>{
  await loadGame(page,{splash:true});
  await expect(page.locator('#startBtn')).toBeHidden();
  await page.keyboard.press('Tab');await expect(page.locator('#showEnter')).toBeFocused();
  await page.keyboard.press('Enter');await expect(page.locator('#startBtn')).toBeFocused();
  await expect(page.locator('#showSplash')).toBeHidden();
  await expect(page.locator('#linearStart,#showPathing')).toHaveCount(0);
  await expect(page.locator('#showRouteDescription')).toContainText('9 LEVELS · ONE ROUTE');
  await expect(page.locator('body')).toHaveAttribute('data-mode','title');
  await page.locator('#titleMap').click();await expect(page.locator('#menuMapRoom option')).toHaveCount(9);await page.locator('#mapClose').click();
  await page.locator('#startBtn').press('Enter');
  await expect(page.locator('#menuPerkMode')).toContainText('PLAYTEST CIRCUIT / 9 LEVELS');
  await page.locator('#perkB').click();
  expect(await run(page,()=>({mode:state.mode,route:circuit.mode,perk:state.perk}))).toEqual({mode:'play',route:'circuit',perk:'B'});
  await page.keyboard.press('p');await page.locator('#menuPauseHome').click();await page.locator('#menuConfirmAccept').click();
  await expect(page.locator('#startBtn')).toBeFocused();await expect(page.locator('#showSplash')).toBeHidden();
  await page.locator('#startBtn').click();
  await expect(page.locator('#menuPerkMode')).toContainText('PLAYTEST CIRCUIT / 9 LEVELS');
});

test('holding controller Start on the splash cannot also start a run',async({page})=>{
  await loadGame(page,{splash:true});
  const result=await run(page,()=>{
    const original=navigator.getGamepads,pad={connected:true,axes:[0,0],buttons:Array.from({length:16},()=>({pressed:false}))};
    Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad]});
    try{
      pad.buttons[9].pressed=true;for(let i=0;i<8;i++)pollPadMenu();
      const first={mode:state.mode,splash:$('showSplash').hidden,menu:$('showMenu').hidden};
      pad.buttons[9].pressed=false;pollPadMenu();pad.buttons[9].pressed=true;pollPadMenu();
      return{first,second:state.mode};
    }finally{Object.defineProperty(navigator,'getGamepads',{configurable:true,value:original});}
  });
  expect(result).toEqual({first:{mode:'title',splash:true,menu:false},second:'perk'});
});

test('settings preserve focus, keyboard tabs, edited values, and the paused simulation',async({game})=>{
  await combat(game);await game.keyboard.press('p');await game.locator('#menuPauseSettings').click();
  await expect(game.locator('#menuSettingsOverlay')).toBeVisible();
  await game.locator('#menuAudioPanelTab').focus();await game.keyboard.press('ArrowRight');
  await expect(game.locator('#menuDisplayPanelTab')).toBeFocused();
  await expect(game.locator('#menuDisplayPanel')).toBeVisible();
  await game.locator('#showHud').uncheck();
  const frozen=await run(game,()=>{const t=state.t,lives=state.lives;for(let i=0;i<120;i++)update(STEP);return{elapsed:state.t-t,lost:lives-state.lives,hidden:!showHud};});
  expect(frozen).toEqual({elapsed:0,lost:0,hidden:true});
  await game.keyboard.press('Escape');await expect(game.locator('#menuPauseSettings')).toBeFocused();
  await expect(game.locator('#pauseOverlay')).toBeVisible();await game.locator('#resumeBtn').click();
  await expect(game.locator('#game')).toBeFocused();await expect(game.locator('body')).toHaveClass(/hide-hud/);
  expect(await game.evaluate(()=>JSON.parse(localStorage.getItem('bmbp-tv-v1')).showHud)).toBe(false);
});

test('F8 works from the title and pause menu, and focus returns after closing the tools',async({game})=>{
  await game.locator('#startBtn').focus();await game.keyboard.press('F8');
  await expect(game.locator('#devOverlay')).toBeVisible();await game.keyboard.press('Escape');
  await expect(game.locator('#startBtn')).toBeFocused();
  await combat(game);await game.keyboard.press('p');await game.keyboard.press('F8');
  await expect(game.locator('#devOverlay')).toBeVisible();await game.keyboard.press('F8');
  await expect(game.locator('#pauseOverlay')).toBeVisible();await expect(game.locator('#resumeBtn')).toBeFocused();
});

test('room guides return to their launching dialog without starting or losing a run',async({game})=>{
  await game.locator('#menuFeaturedTitle').click();await game.locator('#gntTry').click();await expect(game.locator('#gntGuideStart')).toBeVisible();
  await game.keyboard.press('Escape');await expect(game.locator('#gntTry')).toBeFocused();
  await game.keyboard.press('Escape');await expect(game.locator('#menuFeaturedTitle')).toBeFocused();
  await combat(game);await game.keyboard.press('p');await game.locator('#pauseHowBtn').click();
  await game.locator('#menuHowRoomsTab').click();await game.locator('#menuHelp-halo').click();
  await expect(game.locator('#haloGuide')).toBeVisible();await expect(game.locator('#haloGuideStart')).toBeHidden();
  await game.keyboard.press('Escape');await expect(game.locator('#menuHelp-halo')).toBeFocused();
  await expect(game.locator('#menuHowRooms')).toBeVisible();await game.keyboard.press('Escape');
  await expect(game.locator('#pauseOverlay')).toBeVisible();expect(await run(game,()=>circuit.current)).toBe('money');
});

test('canceling an exit preserves the run, and confirming it checkpoints records once',async({game})=>{
  await combat(game);
  const before=await run(game,()=>{const prizes=recordTotals().prizes.toaster+1;collect(spawnPickup('toaster',p.x,p.y));return{score:state.score,prizes};});
  await game.keyboard.press('p');await game.locator('#menuPauseHome').click();
  await expect(game.locator('#menuConfirmCancel')).toBeFocused();await game.keyboard.press('Escape');
  await expect(game.locator('#menuPauseHome')).toBeFocused();expect(await run(game,()=>state.score)).toBe(before.score);
  await game.locator('#menuPauseHome').click();await game.locator('#menuConfirmAccept').click();
  await expect(game.locator('#titleOverlay')).toBeVisible();await expect(game.locator('#startBtn')).toBeFocused();
  expect(await run(game,()=>recordTotals().prizes.toaster)).toBe(before.prizes);
  await game.reload();expect(await run(game,()=>recordTotals().prizes.toaster)).toBe(before.prizes);
});

test('controller navigation can change tabs, sliders, checkboxes and loadouts without activating Done',async({game})=>{
  const result=await run(game,()=>{
    const original=navigator.getGamepads,pad={connected:true,axes:[0,0],buttons:Array.from({length:16},()=>({pressed:false}))};
    Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad]});
    const press=index=>{pad.buttons[index].pressed=true;pollPadMenu();pad.buttons[index].pressed=false;pollPadMenu();};
    try{
      menuShowSettings();$('menuAudioPanelTab').focus();press(15);const tab=$('menuDisplayPanelTab').getAttribute('aria-selected');
      $('showHud').focus();press(0);const hud=showHud;
      $('menuAudioPanelTab').click();$('volume').focus();const before=volume;press(15);press(0);const setting={mode:state.mode,changed:volume>before,readout:$('volumeReadout').textContent};
      press(1);menuThemeGuide('halo');$('menuHaloLoadout').open=true;$('haloPrimary').focus();const gun=$('haloPrimary').value;press(15);press(0);
      return{tab,hud,setting,loadoutChanged:$('haloPrimary').value!==gun,mode:state.mode};
    }finally{Object.defineProperty(navigator,'getGamepads',{configurable:true,value:original});}
  });
  expect(result).toMatchObject({tab:'true',hud:false,setting:{mode:'menuSettings',changed:true},loadoutChanged:true,mode:'haloGuide'});
});

test('a held controller button crosses only one menu boundary',async({game})=>{
  await combat(game);
  const result=await run(game,()=>{
    const original=navigator.getGamepads,pad={connected:true,axes:[0,0],buttons:Array.from({length:16},()=>({pressed:false}))};
    Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad]});
    try{
      pad.buttons[9].pressed=true;for(let i=0;i<8;i++)pollPadMenu();const paused=state.mode;
      pad.buttons[9].pressed=false;pollPadMenu();openRecords();pad.buttons[1].pressed=true;
      for(let i=0;i<8;i++)pollPadMenu();return{paused,back:state.mode};
    }finally{Object.defineProperty(navigator,'getGamepads',{configurable:true,value:original});}
  });
  expect(result).toEqual({paused:'pause',back:'pause'});
});

test('Tab stays in the visible dialog and wraps in both directions',async({game})=>{
  await game.locator('#menuSettingsTitle').click();await game.locator('#menuSettingsBack').focus();
  await game.keyboard.press('Shift+Tab');await expect(game.locator('#menuSettingsDone')).toBeFocused();
  await game.keyboard.press('Tab');await expect(game.locator('#menuSettingsBack')).toBeFocused();
  expect(await game.locator('#titleOverlay').evaluate(el=>el.inert)).toBe(true);
  await game.keyboard.press('Escape');await expect(game.locator('#menuSettingsTitle')).toBeFocused();
});

test('settings keep Back and Done reachable on a short landscape screen',async({game},testInfo)=>{
  await game.setViewportSize({width:667,height:375});
  await run(game,()=>syncViewport());
  await game.locator('#menuSettingsTitle').click();
  for(const id of ['menuAudioPanel','menuDisplayPanel','menuControlPanel']){
    await game.locator('#'+id+'Tab').click();
    for(const button of ['menuSettingsBack','menuSettingsDone']){
      const bounds=await game.locator('#'+button).boundingBox();
      expect(bounds.y).toBeGreaterThanOrEqual(0);expect(bounds.y+bounds.height).toBeLessThanOrEqual(375);
    }
  }
  await game.screenshot({path:testInfo.outputPath('short-settings.png')});
});

test('stable HUD updates preserve nodes while changed values and room labels still refresh',async({game})=>{
  await combat(game);
  const result=await run(game,()=>{
    updateHUD();adaptiveLayout();const watcher=new MutationObserver(()=>{});
    watcher.observe(document.body,{subtree:true,childList:true});for(let i=0;i<100;i++){adaptiveLayout();updateHUD();}
    const replacements=watcher.takeRecords().length;watcher.disconnect();
    collect(spawnPickup('cash',p.x,p.y));state.lives=2;state.t=63;updateHUD();
    const changed={score:$('compactScore').textContent,lives:$('compactLives').textContent,time:$('timer').textContent};
    enterCircuitRoom('vault');updateHUD();const vault=$('round').textContent;
    enterCircuitRoom('money');updateHUD();return{replacements,changed,vault,room:$('round').textContent};
  });
  expect(result.replacements).toBe(0);expect(result.changed).toEqual({score:'$500',lives:'2',time:'01:03'});
  expect(result.vault).toMatch(/s$/);expect(result.room).toContain('/ MAP');
});
