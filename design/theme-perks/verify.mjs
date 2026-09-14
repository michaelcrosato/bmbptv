import { chromium, expect } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { loadGame, combat, run } from '../../tests/helpers/game.mjs';

const out=new URL('./qa/',import.meta.url);await mkdir(out,{recursive:true});
const browser=await chromium.launch(),errors=[],captures=[];
try{
  for(const [name,width,height]of [['desktop',1280,720],['phone',320,568],['landscape',667,375]]){
    const context=await browser.newContext({viewport:{width,height},hasTouch:width<700,baseURL:'http://127.0.0.1:3108'}),page=await context.newPage();
    page.on('pageerror',e=>errors.push(e.message));await loadGame(page);await combat(page);
    await run(page,()=>{
      state.perk='G';
      for(const type of Object.keys(BOOSTS)){
        state.phase='intermission';state.giftChosen=false;sponsorGifts=[{type,lock:0,x:480,y:280,sponsor:'TEST'}];chooseSponsorGift(sponsorGifts[0]);
      }
      enterCircuitRoom('paint');render();
    });
    await expect(page.locator('#arcadePerkRule')).toHaveText('STARTING PERKS OFF · EARNED STATS STAY');
    await page.evaluate(()=>document.fonts.ready);
    const capture=async state=>{
      const file=name+'-'+state+'.png';await page.screenshot({path:fileURLToPath(new URL(file,out))});
      const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);expect(overflow).toBe(false);
      captures.push({file,width,height,overflow});
    };
    await capture('rules');await page.locator('#arcadeRuleGo').click();
    await run(page,()=>{state.arcadeInputLock=0;touch.used=true;document.body.classList.add('touch-mode');updateHUD(true);render();});
    await expect(page.locator('#touchPulse')).toBeHidden();await expect(page.locator('#exitVehicle')).toBeVisible();
    const action=await page.locator('#exitVehicle').boundingBox();expect(action.x+action.width/2).toBeCloseTo(width/2,0);
    await capture('controls');await page.locator('#touchPause').click();
    await expect(page.locator('#runBoosts')).toContainText('STARTING PERKS DISABLED');
    await expect(page.locator('#runBoosts')).toContainText('+40%');
    await capture('earned-stats');await context.close();
  }
  const offline=await browser.newContext({offline:true,viewport:{width:1280,height:720}}),page=await offline.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&m.text().includes('Game loop'))errors.push(m.text());});
  await page.addInitScript(()=>localStorage.setItem('bmbp-tv-v1',JSON.stringify({muted:true,autoFullscreen:false})));
  await page.goto(new URL('../../bmbptv.html',import.meta.url).href);await page.locator('#showEnter').click();
  await page.locator('#startBtn').click();await page.locator('#perkH').click();
  await expect(page.locator('body')).toHaveClass(/arcade-entrance/);await expect(page.locator('body')).not.toHaveClass(/arcade-entrance/,{timeout:15000});
  await page.keyboard.press('Space');await page.locator('#touchPause').click();await expect(page.locator('#runBoosts')).toContainText('Tactical Roll');
  await page.reload();await page.locator('#showEnter').click();await page.locator('#menuFeaturedTitle').click();
  await page.locator('#paintTry').click();await page.locator('#paintGuideStart').click();
  await expect(page.locator('#perkOverlay')).toBeHidden();await expect(page.locator('#arcadePerkRule')).toContainText('STARTING PERKS OFF');
  await page.locator('#arcadeRuleGo').click();await expect(page.locator('#touchPulse')).toBeHidden();
  await page.keyboard.press('Space');await page.keyboard.down('ArrowRight');await expect(page.locator('#arcadePrompt')).toContainText('SQUID ROLL');await page.keyboard.up('ArrowRight');
  await page.locator('#touchPause').click();await expect(page.locator('#runBoosts')).toContainText('STARTING PERKS DISABLED');
  expect(await page.evaluate(()=>typeof window.__gameTest)).toBe('undefined');expect(errors).toEqual([]);
  const result={passed:true,captures,offline:{passed:true,protocol:'file:',testHooks:false},errors};
  await writeFile(new URL('review.json',out),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
}finally{await browser.close();}
