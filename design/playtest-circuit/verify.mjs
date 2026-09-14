import { chromium, expect } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const out=new URL('./qa/',import.meta.url);await mkdir(out,{recursive:true});
const browser=await chromium.launch(),errors=[],captures=[];
const route=['money','motor','dead','rotor','cross','furnace','last','vault','house'];
try{
  for(const [name,width,height]of [['desktop',1280,720],['phone',390,844],['small-phone',320,568],['landscape',667,375]]){
    const context=await browser.newContext({viewport:{width,height},hasTouch:width<700}),page=await context.newPage();
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error'&&m.text().includes('Game loop'))errors.push(m.text());});
    await page.addInitScript(()=>localStorage.setItem('bmbp-tv-v1',JSON.stringify({muted:true,autoFullscreen:false})));
    await page.goto('http://127.0.0.1:3000/');await page.locator('#showEnter').click();await page.evaluate(()=>document.fonts.ready);
    const capture=async state=>{
      const file=name+'-'+state+'.png';await page.mouse.move(0,0);await page.screenshot({path:fileURLToPath(new URL(file,out))});
      expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
      captures.push({file,width,height});
    };
    await expect(page.locator('#linearStart,#showPathing')).toHaveCount(0);
    await expect(page.locator('#showRouteDescription')).toContainText('9 LEVELS · ONE ROUTE');await capture('menu');
    await page.locator('#titleMap').click();await expect(page.locator('#mapHeading')).toHaveText('CIRCUIT / 9 LEVELS');
    expect(await page.locator('#menuMapRoom option').evaluateAll(els=>els.map(el=>el.value))).toEqual(route);
    expect(await page.locator('#circuitSvg [data-room]').evaluateAll(els=>els.map(el=>el.dataset.room))).toEqual(route);
    await expect(page.locator('#circuitSvg .map-link')).toHaveCount(8);await expect(page.locator('#circuitSvg .secret-dot')).toHaveCount(9);
    await capture('map-route');
    const labels=await page.locator('#circuitSvg .map-node').evaluateAll(nodes=>nodes.map(node=>{
      const r=node.querySelector('rect').getBBox(),t=node.querySelector('.map-name').getBBox();
      return {room:node.dataset.room,fits:t.x>=r.x&&t.x+t.width<=r.x+r.width};
    }));expect(labels.every(q=>q.fits)).toBe(true);
    await page.locator('#menuMapRoom').selectOption('house');await expect(page.locator('.menu-map-exits')).toContainText('cash out');await capture('map-details');
    await page.locator('#mapClose').click();await page.locator('#coopOpen').click();
    await expect(page.locator('#coopRouteMode')).toHaveCount(0);await expect(page.locator('#coopRouteNote')).toContainText('9 normal levels, one route');
    expect(await page.evaluate(()=>typeof window.__gameTest)).toBe('undefined');await context.close();
  }
  const context=await browser.newContext({offline:true,viewport:{width:1280,height:720}}),page=await context.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>localStorage.setItem('bmbp-tv-v1',JSON.stringify({muted:true,autoFullscreen:false})));
  await page.goto(new URL('../../bmbptv.html',import.meta.url).href);await page.locator('#showEnter').click();await page.locator('#titleMap').click();
  await expect(page.locator('#circuitSvg [data-room]')).toHaveCount(9);await page.locator('#mapClose').click();
  await page.locator('#startBtn').click();await expect(page.locator('#menuPerkMode')).toContainText('PLAYTEST CIRCUIT / 9 LEVELS');await page.locator('#perkA').click();
  await expect(page.locator('body')).toHaveClass(/arcade-entrance/);await expect(page.locator('body')).not.toHaveClass(/arcade-entrance/,{timeout:15000});
  await page.locator('#touchPause').click();await page.locator('#pauseMap').click();
  await expect(page.locator('#circuitSvg [data-room="money"]')).toContainText('YOU ARE HERE');
  expect(await page.evaluate(()=>typeof window.__gameTest)).toBe('undefined');expect(errors).toEqual([]);
  const sourceSha256=createHash('sha256').update(await readFile(new URL('../../bmbptv.html',import.meta.url))).digest('hex');
  const result={passed:true,sourceSha256,route,captures,offline:{protocol:'file:',map:true,start:true,testHooks:false},errors};
  await writeFile(new URL('review.json',out),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
}finally{await browser.close();}
