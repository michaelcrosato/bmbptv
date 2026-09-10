import { test, expect } from '@playwright/test';

test('player record sections fit the screen and return to the paused game',async({page})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>localStorage.setItem('bmbp-tv-v1',JSON.stringify({muted:true,autoFullscreen:false})));
  await page.goto('/');await page.locator('#titleRecords').click();
  await expect(page.getByRole('heading',{name:'YOUR PLAYER RECORD'})).toBeVisible();
  for(const [name,id]of [['PRIZE SHELF','recordPrizes'],['ACHIEVEMENTS','recordAchievements'],['LEADERBOARD','recordLeaderboard'],['STATS','recordStats']]){
    await page.getByRole('button',{name,exact:true}).click();await expect(page.locator('#'+id)).toBeVisible();
    const size=await page.locator('.records-card').evaluate(el=>({client:el.clientWidth,scroll:el.scrollWidth}));
    expect(size.scroll).toBeLessThanOrEqual(size.client);
  }
  await page.locator('#recordsClose').click();await page.locator('#startBtn').click();await page.locator('#touchPause').click();
  await page.locator('#pauseRecords').click();await expect(page.locator('#recordStats')).toContainText('Shows started');
  await page.locator('#recordsClose').click();await expect(page.locator('#pauseOverlay')).toBeVisible();
  await page.locator('#resumeBtn').click();await expect(page.locator('body')).toHaveAttribute('data-mode','play');
  expect(errors).toEqual([]);
});

test('the shipped page starts, renders, pauses, opens help and resumes',async({page})=>{
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>localStorage.setItem('bmbp-tv-v1',JSON.stringify({muted:true,autoFullscreen:false})));
  await page.goto('/');
  await expect(page.locator('#titleOverlay')).toBeVisible();
  expect(await page.evaluate(()=>typeof window.__gameTest)).toBe('undefined');
  await page.locator('#startBtn').click();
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
    await page.goto('/');
    await page.locator('#startBtn').click();
    await expect(page.locator('body')).toHaveAttribute('data-mode','play');
    expect(errors).toEqual([]);
  });
}

test('scores and sound settings survive reload',async({page})=>{
  await page.addInitScript(()=>{
    if(!localStorage.getItem('bmbp-tv-v1'))localStorage.setItem('bmbp-tv-v1',JSON.stringify({best:123456,muted:true,autoFullscreen:false}));
  });
  await page.goto('/');
  await expect(page.locator('#titleBest')).toHaveText('$123,456');
  await expect(page.locator('#soundText')).toHaveText('SOUND OFF');
  await page.locator('#startBtn').click();
  await page.keyboard.press('m');
  await page.reload();
  await expect(page.locator('#titleBest')).toHaveText('$123,456');
  await expect(page.locator('#soundText')).toHaveText('SOUND ON');
});
