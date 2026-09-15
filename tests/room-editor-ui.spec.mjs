import { test, expect, run } from './helpers/game.mjs';

async function fits(page,selector){
  const box=await page.locator(selector).boundingBox(),view=page.viewportSize();
  expect(box,selector+' is visible').toBeTruthy();expect(box.x).toBeGreaterThanOrEqual(-1);expect(box.y).toBeGreaterThanOrEqual(-1);
  expect(box.x+box.width).toBeLessThanOrEqual(view.width+1);expect(box.y+box.height).toBeLessThanOrEqual(view.height+1);
}

for(const viewport of [{width:320,height:568},{width:390,height:844},{width:667,height:375},{width:1280,height:800}]){
  test(`room creation and spawn controls fit ${viewport.width} by ${viewport.height}`,async({game},info)=>{
    await game.setViewportSize(viewport);await run(game,()=>syncViewport());
    await game.locator('#roomEditorTitle').scrollIntoViewIfNeeded();await fits(game,'#roomEditorTitle');await game.locator('#roomEditorTitle').click();
    await game.locator('#reNew').click();await game.locator('#reName').fill('MY SMALL ARENA');
    for(const selector of ['#reClose','#reLibrary','#reNew','#reSave','#rePlay','#reWatch','#reExport'])await fits(game,selector);
    const body=await game.locator('.re-scroll').evaluate(el=>({h:el.clientHeight,w:el.clientWidth,sw:el.scrollWidth}));expect(body.h).toBeGreaterThanOrEqual(80);expect(body.sw).toBeLessThanOrEqual(body.w+1);
    await game.locator('#reTab-spawning').click();await game.locator('#re-waves-0-type').selectOption('gunner');await game.locator('#re-waves-0-doors').fill('E, W');
    await game.locator('[data-re-add="waves"]').click();await game.locator('#re-waves-1-count').fill('2');
    await game.locator('#re-waves-1-at').fill('4');await game.locator('#re-waves-1-until').fill('4');
    await game.locator('#reSave').click();await expect(game.locator('#reStatus')).toHaveText('Saved on this device.');
    await game.locator('#re-waves-1-type').scrollIntoViewIfNeeded();await fits(game,'#re-waves-1-type');await fits(game,'#reSave');
    const overflow=await game.locator('.re-scroll').evaluate(el=>el.scrollWidth>el.clientWidth+1);expect(overflow).toBe(false);
    await game.screenshot({path:info.outputPath('room-editor-'+viewport.width+'.png')});
    await game.locator('#reWatch').click();await run(game,()=>{for(let i=0;i<125;i++)update(STEP);updateHUD(true);render();});
    await expect(game.locator('#reTestStats')).toContainText('4 spawned');await fits(game,'#reTestEdit');
    await expect(game.locator('#arcadeRules')).toBeHidden();await game.locator('#reTestEdit').click();
    await expect(game.locator('#reHistory')).toBeAttached();expect(await run(game,()=>roomEditor.lastTest.log.every(e=>e.type==='gunner'&&[1,3].includes(e.side)))).toBe(true);
  });
}

test('room editor keyboard navigation traps focus, switches tabs, and restores the launcher',async({game})=>{
  await game.locator('#roomEditorTitle').click();await expect(game.locator('#reClose')).toBeFocused();
  await game.keyboard.press('Shift+Tab');await expect(game.locator('#rePlay')).toBeFocused();await game.keyboard.press('Tab');await expect(game.locator('#reClose')).toBeFocused();
  await game.locator('#reTab-room').focus();await game.keyboard.press('ArrowRight');await expect(game.locator('#reTab-spawning')).toBeFocused();await expect(game.locator('#rePanel-spawning')).toBeVisible();
  await game.keyboard.press('End');await expect(game.locator('#reTab-share')).toBeFocused();await expect(game.locator('#rePanel-share')).toBeVisible();
  await game.keyboard.press('Escape');await expect(game.locator('#roomEditorOverlay')).toBeHidden();await expect(game.locator('#roomEditorTitle')).toBeFocused();
});

test('committed dropdown changes survive saving and control the next room test',async({game})=>{
  await game.locator('#roomEditorTitle').click();await game.locator('#reNew').click();
  const select=async(selector,value)=>game.locator(selector).evaluate((el,value)=>{el.value=value;el.dispatchEvent(new Event('change',{bubbles:true}));},value);
  await select('#re-arena','rotor');await select('#re-entry','1');await select('#re-weapon','none');
  await game.locator('#reTab-spawning').click();await select('#re-waves-0-type','gunner');await game.locator('#reSave').click();
  expect(await run(game,()=>({arena:roomEditor.draft.arena,entry:roomEditor.draft.entry,weapon:roomEditor.draft.weapon,type:roomEditor.draft.waves[0].type}))).toEqual({arena:'rotor',entry:1,weapon:'none',type:'gunner'});
  await game.locator('#reWatch').click();await run(game,()=>{for(let i=0;i<120;i++)update(STEP);});
  expect(await run(game,()=>enemies.map(e=>e.type))).toEqual(['gunner','gunner','gunner','gunner']);
});
