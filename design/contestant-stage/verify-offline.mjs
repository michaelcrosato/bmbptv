import { chromium, expect } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const out=new URL('./qa/',import.meta.url);await mkdir(out,{recursive:true});
const browser=await chromium.launch(),errors=[];
try{
  const context=await browser.newContext({offline:true,viewport:{width:1280,height:720},recordVideo:{dir:fileURLToPath(new URL('../../test-results/contestant-stage-video/',import.meta.url)),size:{width:1280,height:720}}});
  const page=await context.newPage(),video=page.video();
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>localStorage.setItem('bmbp-tv-v1',JSON.stringify({muted:true,autoFullscreen:false})));
  await page.goto(new URL('../../bmbptv.html',import.meta.url).href);
  await page.locator('#showEnter').click();await page.locator('#startBtn').click();
  await expect(page.locator('#perkOverlay')).toBeVisible();await page.keyboard.press('h');
  await expect(page.locator('body')).toHaveClass(/arcade-entrance/);
  await expect(page.locator('.compact-hud')).toBeHidden();
  await expect(page.locator('#a11yStatus')).toContainText('Four numbered booths');
  await page.screenshot({path:fileURLToPath(new URL('offline-stage.png',out))});
  await expect(page.locator('body')).not.toHaveClass(/arcade-entrance/,{timeout:15000});
  await expect(page.locator('.compact-hud')).toBeVisible();
  await expect(page.locator('body')).toHaveAttribute('data-mode','play');
  await page.screenshot({path:fileURLToPath(new URL('offline-first-room.png',out))});
  await page.locator('#touchPause').click();await expect(page.locator('#runBoosts')).toContainText('Tactical Roll');
  expect(await page.evaluate(()=>typeof window.__gameTest)).toBe('undefined');expect(errors).toEqual([]);
  await context.close();await video.saveAs(fileURLToPath(new URL('solo-entrance.webm',out)));
  const source=await readFile(new URL('../../bmbptv.html',import.meta.url));
  const result={passed:true,sourceSha256:createHash('sha256').update(source).digest('hex'),protocol:'file:',offline:true,privateTestHook:false,realAnimationLoop:true,flow:['splash','main menu','perk H','pixel contestant stage','automatic right-door exit','Money Pit combat','pause'],video:'solo-entrance.webm',errors};
  await writeFile(new URL('offline-check.json',out),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
}finally{await browser.close();}
