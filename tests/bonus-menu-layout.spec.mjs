import { test, expect, run, combat } from './helpers/game.mjs';

test('personal bonuses expand below the loadout and protection on phones and short screens',async({game})=>{
  await combat(game);
  await run(game,()=>{
    for(const type of Object.keys(BOOSTS))grantGiftStat(type,5);
    grantInvulnerability();updateHUD(true);render();
  });
  for(const viewport of [{width:390,height:844},{width:667,height:375}]){
    await game.setViewportSize(viewport);
    await run(game,()=>{syncViewport();adaptiveLayout();updateHUD(true);render();});
    const details=game.locator('#hudBonuses'),toggle=details.locator('summary');
    const bounds=await toggle.boundingBox();
    for(const selector of ['#compactScore','#compactLives','#compactWeapon','#compactProtection']){
      const above=await game.locator(selector).boundingBox();
      expect(bounds.y,selector).toBeGreaterThanOrEqual(above.y+above.height);
    }
    if(await game.evaluate(()=>matchMedia('(pointer:coarse)').matches))expect(bounds.height).toBeGreaterThanOrEqual(44);
    await toggle.click();await expect(details).toHaveAttribute('open','');
    await expect(details.locator('.boost-row')).toHaveCount(8);
    await expect(details).toContainText('Weapon duration+6.0s');
    await expect(details).toContainText('Luck+40');
    await details.locator('.boost-row').last().scrollIntoViewIfNeeded();
    const panel=await details.boundingBox();
    expect(panel.x).toBeGreaterThanOrEqual(0);expect(panel.x+panel.width).toBeLessThanOrEqual(viewport.width);
    expect(panel.y+panel.height).toBeLessThanOrEqual(viewport.height);
    await run(game,()=>{state.score+=500;updateHUD(true);});
    await expect(details).toHaveAttribute('open','');
    await toggle.click();await expect(details).not.toHaveAttribute('open','');
  }
});
