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

test('expanded bonuses leave developer diagnostics usable in every corner',async({game})=>{
  await run(game,()=>{
    Object.assign(dev.values,{'inspect.stats':true,'inspect.size':'large','inspect.room':true,'player.god':true});
    devStartAll();arcadeDismissRules();state.arcadeInputLock=0;
    for(const type of Object.keys(BOOSTS))grantGiftStat(type,5);
    grantInvulnerability();updateHUD(true);
  });
  for(const viewport of [{width:390,height:844},{width:700,height:320},{width:600,height:320}]){
    await game.setViewportSize(viewport);
    await run(game,()=>{syncViewport();adaptiveLayout();updateHUD(true);devUpdateBadge();render();});
    const details=game.locator('#hudBonuses');
    await details.locator('summary').click();
    for(const position of ['top-left','top-right','bottom-left','bottom-right']){
      await game.evaluate(position=>window.__gameTest(`dev.values['inspect.position']=${JSON.stringify(position)};devUpdateBadge();render();`),position);
      const bonus=await details.boundingBox(),bar=await game.locator('#devInspectBar').boundingBox();
      const panel=await game.locator('#devDiagnostics').boundingBox();
      const overlaps=(a,b)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
      expect(overlaps(bar,bonus),position+' toolbar clear of bonuses').toBe(false);
      expect(overlaps(panel,bonus),position+' diagnostics clear of bonuses').toBe(false);
      for(const selector of ['#arenaView','#touchPause']){
        const control=await game.locator(selector).boundingBox();
        expect(overlaps(bar,control),position+' toolbar clear of '+selector).toBe(false);
        expect(overlaps(panel,control),position+' diagnostics clear of '+selector).toBe(false);
      }
      expect(panel.y,position+' diagnostics below toolbar').toBeGreaterThanOrEqual(bar.y+bar.height);
      expect(panel.x).toBeGreaterThanOrEqual(0);
      expect(panel.x+panel.width).toBeLessThanOrEqual(viewport.width);
      expect(panel.y+panel.height).toBeLessThanOrEqual(viewport.height);
      expect(panel.height).toBeGreaterThan(40);
      const overflow=await game.locator('#devDiagnostics').evaluate(el=>({width:el.clientWidth,scrollWidth:el.scrollWidth}));
      expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.width);
    }
    await details.locator('summary').click();
    await run(game,()=>{devUpdateBadge();render();});
    expect(await game.locator('#devDiagnostics').evaluate(el=>getComputedStyle(el).bottom)).not.toBe('auto');
  }
});
