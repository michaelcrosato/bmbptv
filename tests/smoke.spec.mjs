import { test, expect } from '@playwright/test';

async function openTitle(page) {
  await page.goto('/');
  await expect(page.locator('#showSplash')).toBeVisible();
  await page.locator('#showEnter').click();
  await expect(page.locator('#showMenu')).toBeVisible();
}

async function startShow(page) {
  await page.locator('#startBtn').click();
  await expect(page.locator('#perkOverlay')).toBeVisible();
  await page.locator('#perkA').click();
  await expect(page.locator('body')).toHaveAttribute('data-mode','play');
}

test('the shipped Dev damage-number toggle saves without starting a test',async({page},info)=>{
  await openTitle(page);await page.keyboard.press('F8');
  const section=async()=>{if(await page.locator('#menuDevSection').isVisible())await page.locator('#menuDevSection').selectOption('diagnostics');else await page.locator('#dev-tab-diagnostics').click();};
  await section();const toggle=page.getByLabel('Floating damage numbers',{exact:false});
  await expect(toggle).toBeChecked();await toggle.uncheck();await page.screenshot({path:info.outputPath('damage-number-toggle.png')});
  await page.reload();await page.locator('#showEnter').click();await page.keyboard.press('F8');await section();
  await expect(toggle).not.toBeChecked();await expect(page.locator('#devEnabled')).toContainText('TOOLS OFF');
  await toggle.check();await page.locator('#devClose').click();await expect(page.locator('#showMenu')).toBeVisible();
});

test('the shipped map tour exposes configurable diagnostics and touch-friendly inspection controls',async({page},info)=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const clickAcrossFrames=async locator=>{
    await locator.hover();await page.mouse.down();
    // A held center press must survive the live toolbar's render updates.
    try{await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));}
    finally{await page.mouse.up();}
  };
  await page.addInitScript(()=>localStorage.setItem('bmbp-tv-v1',JSON.stringify({muted:true,autoFullscreen:false})));
  await openTitle(page);await page.keyboard.press('F8');
  await page.locator('#dev-player-god').check();
  if(await page.locator('#menuDevSection').isVisible())await page.locator('#menuDevSection').selectOption('diagnostics');
  else await page.locator('#dev-tab-diagnostics').click();
  await page.locator('#dev-inspect-stats').check();await page.locator('#dev-inspect-key').selectOption('F6');
  if(await page.locator('#menuDevSection').isVisible())await page.locator('#menuDevSection').selectOption('quick');
  else await page.locator('#dev-tab-quick').click();
  await page.locator('[data-action="tourStart"]').click();
  await expect(page.locator('#devTourProgress')).toContainText('Map 1 / 37');await expect(page.locator('#devDiagnostics')).toBeVisible();
  await page.keyboard.press('F6');await expect(page.locator('#devDiagnostics')).toBeHidden();
  await clickAcrossFrames(page.locator('#devDiagToggle'));
  await expect(page.locator('#devDiagToggle')).toHaveAttribute('aria-pressed','true');await expect(page.locator('#devDiagnostics')).toBeVisible();
  await expect(page.locator('#devDiagnostics [data-diagnostic="weapons"]')).toContainText('Weapon inventory');
  await clickAcrossFrames(page.locator('#devTourNext'));await expect(page.locator('#devTourProgress')).toContainText('Map 2 / 37');
  await page.keyboard.press('F9');await expect(page.locator('#devDock')).toBeVisible();
  await page.locator('#devStepOne').press('Shift+Tab');await expect(page.locator('#devDiagnostics')).toBeFocused();
  await page.keyboard.press('Shift+Tab');await expect(page.locator('#devTourNext')).toBeFocused();
  await page.keyboard.press('Shift+Tab');await expect(page.locator('#devDiagToggle')).toBeFocused();
  await page.locator('#devStepOne').click();
  await expect(page.locator('#devDiagnostics')).toBeVisible();await page.screenshot({path:info.outputPath('dev-tour-inspection.png')});
  expect(await page.evaluate(()=>typeof window.__gameTest)).toBe('undefined');expect(errors).toEqual([]);
});

test('player record sections fit the screen and return to the paused game',async({page,browserName})=>{
  // Linux WebKit completes each menu action, but the full flow can exceed 60s.
  if(browserName==='webkit')test.setTimeout(90_000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>localStorage.setItem('bmbp-tv-v1',JSON.stringify({muted:true,autoFullscreen:false})));
  await openTitle(page);await page.locator('#titleRecords').click();
  await expect(page.getByRole('heading',{name:'PLAYER RECORDS',exact:true})).toBeVisible();
  for(const [name,id]of [['PRIZE SHELF','recordPrizes'],['ACHIEVEMENTS','recordAchievements'],['LEADERBOARD','recordLeaderboard'],['STATS','recordStats']]){
    await page.getByRole('button',{name,exact:true}).click();await expect(page.locator('#'+id)).toBeVisible();
    const size=await page.locator('.records-card').evaluate(el=>({client:el.clientWidth,scroll:el.scrollWidth}));
    expect(size.scroll).toBeLessThanOrEqual(size.client);
  }
  await page.locator('#recordsClose').click();await startShow(page);await page.locator('#touchPause').click();
  await page.locator('#pauseRecords').click();await expect(page.locator('#recordStats')).toContainText('Shows started');
  await page.locator('#recordsClose').click();await expect(page.locator('#pauseOverlay')).toBeVisible();
  await page.locator('#resumeBtn').click();await expect(page.locator('body')).toHaveAttribute('data-mode','play');
  expect(errors).toEqual([]);
});

test('the shipped page starts, renders, pauses, opens help and resumes',async({page})=>{
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>localStorage.setItem('bmbp-tv-v1',JSON.stringify({muted:true,autoFullscreen:false})));
  await openTitle(page);
  await expect(page.locator('#titleOverlay')).toBeVisible();
  expect(await page.evaluate(()=>typeof window.__gameTest)).toBe('undefined');
  await startShow(page);
  await expect(page.locator('body')).toHaveAttribute('data-mode','play');
  await expect(page.locator('canvas').first()).toBeVisible();
  const colors=await page.locator('#game').evaluate(canvas=>{
    const {data}=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height),colors=new Set();
    for(let i=0;i<data.length;i+=64)colors.add(data[i]+','+data[i+1]+','+data[i+2]);
    return colors.size;
  });
  expect(colors,'Canvas contains rendered artwork').toBeGreaterThan(10);
  await page.locator('#touchPause').click();
  await expect(page.locator('#pauseOverlay')).toBeVisible();
  await page.locator('#pauseHowBtn').click();
  await expect(page.locator('#howOverlay')).toBeVisible();
  await page.locator('#closeHowBtn').click();
  await expect(page.locator('#pauseOverlay')).toBeVisible();
  await page.locator('#resumeBtn').click();
  await expect(page.locator('body')).toHaveAttribute('data-mode','play');
  const layout=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth}));
  expect(layout.scroll).toBeLessThanOrEqual(layout.width);
  expect(errors).toEqual([]);
});

for(const saved of ['null','[]','42','"invalid"','{broken','{"best":{"toString":null}}']) {
  test(`invalid save ${saved} recovers to a playable game`,async({page})=>{
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    await page.addInitScript(saved=>localStorage.setItem('bmbp-tv-v1',saved),saved);
    await openTitle(page);
    await startShow(page);
    await expect(page.locator('body')).toHaveAttribute('data-mode','play');
    expect(errors).toEqual([]);
  });
}

test('scores and sound settings survive reload',async({page})=>{
  await page.addInitScript(()=>{
    if(!localStorage.getItem('bmbp-tv-v1'))localStorage.setItem('bmbp-tv-v1',JSON.stringify({best:123456,muted:true,autoFullscreen:false}));
  });
  await openTitle(page);
  await expect(page.locator('#titleBest')).toHaveText('$123,456');
  await expect(page.locator('#soundText')).toHaveText('SOUND OFF');
  await startShow(page);
  await page.keyboard.press('m');
  await page.reload();
  await expect(page.locator('#titleBest')).toHaveText('$123,456');
  await expect(page.locator('#soundText')).toHaveText('SOUND ON');
});

for(const [button,theme,start] of [['geoPracticeBtn','geometry','geoGuideStart'],['gntTry','gauntlet','gntGuideStart'],['tiltTry','tilt','tiltGuideStart'],['robTry','robotron','robGuideStart'],['haloTry','halo','haloGuideStart'],...['powder','haunted','paint','drift','train'].map(id=>[id+'Try',id,id+'GuideStart'])]) {
  test(`${theme} practice renders and its controls fit the screen`,async({page},testInfo)=>{
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error'&&m.text().includes('Game loop error'))errors.push(m.text());});
    await page.addInitScript(()=>localStorage.setItem('bmbp-tv-v1',JSON.stringify({muted:true,autoFullscreen:false})));
    await openTitle(page);await page.locator('#menuFeaturedTitle').click();await page.locator('#'+button).click();
    await expect(page.locator('#'+start)).toBeVisible();await page.locator('#'+start).click();
    await expect(page.locator('#perkOverlay')).toBeHidden();
    if(theme==='gauntlet')await page.locator('#gClass-elf').click();
    await expect(page.locator('body')).toHaveAttribute('data-mode','play');
    await expect(page.locator('body')).toHaveClass(new RegExp(theme+'-room'));
    await expect(page.locator('#touchPulse')).toBeHidden();
    await expect(page.locator('#arcadePerkRule')).toHaveText('STARTING PERKS OFF · EARNED STATS STAY');
    if(await page.locator('#arcadeRules').isVisible())await page.locator('#arcadeRuleGo').click();
    await page.locator('#arenaView').click();
    await expect(page.locator('#arenaView')).toHaveAttribute('data-view',testInfo.project.name==='mobile-chromium'?'all':'near');
    await page.screenshot({path:testInfo.outputPath('room.png')});
    await page.locator('#touchPause').click();await page.locator('#pauseHowBtn').click();
    await expect(page.locator('#howOverlay')).toBeVisible();
    await page.locator('#closeHowBtn').click();await page.locator('#resumeBtn').click();
    await expect(page.locator('body')).toHaveAttribute('data-mode','play');
    expect(await page.locator('#pauseHeading').textContent()).not.toBe('BROADCAST INTERRUPTED');
    const layout=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth}));
    expect(layout.scroll).toBeLessThanOrEqual(layout.width);expect(errors).toEqual([]);
  });
}

test('settings tabs fit the screen and saved display choices survive reload',async({page},testInfo)=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{if(!localStorage.getItem('bmbp-tv-v1'))localStorage.setItem('bmbp-tv-v1',JSON.stringify({muted:true,autoFullscreen:false}));});
  await openTitle(page);await page.locator('#menuSettingsTitle').click();
  await page.locator('#menuDisplayPanelTab').click();await page.locator('#showHud').uncheck();
  for(const id of ['menuAudioPanel','menuControlPanel','menuDisplayPanel']){
    await page.locator('#'+id+'Tab').click();await expect(page.locator('#'+id)).toBeVisible();
    const layout=await page.locator('#menuSettingsOverlay .menu-body').evaluate(el=>({width:el.clientWidth,scroll:el.scrollWidth}));
    expect(layout.scroll).toBeLessThanOrEqual(layout.width);
  }
  await page.screenshot({path:testInfo.outputPath('settings.png')});
  await page.locator('#menuSettingsDone').click();await expect(page.locator('#menuSettingsTitle')).toBeFocused();
  await page.reload();await page.locator('#showEnter').click();await page.locator('#menuSettingsTitle').click();await page.locator('#menuDisplayPanelTab').click();
  await expect(page.locator('#showHud')).not.toBeChecked();expect(errors).toEqual([]);
});

test('the shipped Tilt boss shows a brief damage hint and hides it when paused',async({page},testInfo)=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>localStorage.setItem('bmbp-tv-v1',JSON.stringify({muted:true,autoFullscreen:false})));
  await openTitle(page);await page.keyboard.press('F8');
  await page.getByRole('button',{name:'TILT ENGINE',exact:true}).click();
  await expect(page.locator('body')).toHaveAttribute('data-mode','play');
  if(await page.locator('#arcadeRules').isVisible())await page.locator('#arcadeRuleGo').click();
  // Use the shipped frame controls: software WebKit renders slower than simulation time.
  await page.keyboard.press('F9');
  for(let i=0;i<9&&!((await page.locator('#bossHint').textContent()).startsWith('CORE OPEN'));i++)await page.locator('#devStepSecond').click();
  await expect(page.locator('#bossHint')).toHaveText('CORE OPEN / LAUNCH A STEEL BALL');
  const hint=await page.locator('#bossHint').boundingBox(),width=page.viewportSize().width;
  expect(hint.x).toBeGreaterThanOrEqual(0);expect(hint.x+hint.width).toBeLessThanOrEqual(width);
  await page.screenshot({path:testInfo.outputPath('boss-hint.png')});
  await page.locator('#devDockResume').click();
  await page.locator('#touchPause').click();await expect(page.locator('#bossHint')).toBeHidden();
  expect(errors).toEqual([]);
});
