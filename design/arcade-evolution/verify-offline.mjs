import { chromium, expect } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const out=new URL('./qa/',import.meta.url);await mkdir(out,{recursive:true});
const browser=await chromium.launch(),errors=[];
try{
  const context=await browser.newContext({offline:true,viewport:{width:1280,height:720}}),page=await context.newPage();
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&m.text().includes('Game loop'))errors.push(m.text());});
  await page.addInitScript(()=>localStorage.setItem('bmbp-tv-v1',JSON.stringify({muted:true,autoFullscreen:false})));
  await page.goto(new URL('../../bmbptv.html',import.meta.url).href);await page.locator('#showEnter').click();
  await page.locator('#startBtn').click();await page.locator('#perkH').click();await expect(page.locator('body')).toHaveClass(/arcade-entrance/);
  await expect(page.locator('body')).not.toHaveClass(/arcade-entrance/,{timeout:15000});
  await page.keyboard.press('Space');await expect(page.locator('body')).toHaveAttribute('data-mode','play');
  await page.screenshot({path:fileURLToPath(new URL('offline-first-room.png',out))});
  await page.locator('#touchPause').click();await expect(page.locator('#runBoosts')).toContainText('Tactical Roll');
  await page.reload();await page.locator('#showEnter').click();await page.locator('#menuFeaturedTitle').click();
  await page.locator('#paintTry').click();await page.locator('#paintGuideStart').click();
  await expect(page.locator('#arcadeRules')).toBeVisible();await page.locator('#arcadeRuleGo').click();
  await expect(page.locator('#compactWeapon')).toContainText('SLOSHER');await page.keyboard.down('ArrowRight');
  await expect(page.locator('#arcadePrompt')).toContainText('SQUID ROLL');await page.keyboard.up('ArrowRight');
  await page.screenshot({path:fileURLToPath(new URL('offline-paint-room.png',out))});
  expect(await page.evaluate(()=>typeof window.__gameTest)).toBe('undefined');expect(errors).toEqual([]);
  const result={passed:true,protocol:'file:',offline:true,flow:['splash','perk H','show entrance','first room','roll','pause','Paint practice','rules','ink combat'],errors};
  await writeFile(new URL('offline-check.json',out),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
}finally{await browser.close();}
