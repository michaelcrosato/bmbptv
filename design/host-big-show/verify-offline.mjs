import { chromium, expect } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const browser=await chromium.launch();
const errors=[];
try{
  const context=await browser.newContext({offline:true,viewport:{width:1280,height:720}});
  const page=await context.newPage();
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>localStorage.setItem('bmbp-tv-v1',JSON.stringify({muted:true,autoFullscreen:false})));
  await page.goto(new URL('../../bmbptv.html',import.meta.url).href);
  const artwork=await page.evaluate(async()=>{
    await document.fonts.ready;
    await Promise.all([...document.querySelectorAll('#titleOverlay img')].map(img=>img.decode()));
    return{images:document.querySelectorAll('#titleOverlay img').length,fontLoaded:document.fonts.check('20px Showtime')};
  });
  expect(artwork.fontLoaded).toBe(true);
  await page.locator('#showEnter').click();await page.locator('#linearStart').click();await page.locator('#startBtn').click();
  await expect(page.locator('#menuPerkMode')).toContainText('LINEAR MODE / 37 ROOMS');
  await page.locator('#perkA').click();await expect(page.locator('body')).toHaveAttribute('data-mode','play');
  await page.locator('#touchPause').click();await expect(page.locator('#pauseOverlay')).toBeVisible();
  await page.screenshot({path:fileURLToPath(new URL('./qa/offline-file-game.png',import.meta.url))});
  expect(errors).toEqual([]);
  const result={passed:true,protocol:'file:',network:'offline',artwork,flow:'splash > menu > linear > perk > play > pause',errors};
  await writeFile(new URL('./qa/offline-file-check.json',import.meta.url),JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify(result));
}finally{await browser.close();}
