import { test, expect, loadGame, run, combat } from './helpers/game.mjs';
import { cloudHarness } from './helpers/cloud.mjs';

// A record that leaves exactly one achievement close to done, so the spotlight is predictable.
const seed=`
  const id=recordStream();
  Object.assign(records.rows[id].progress.stats,{runs:14,kills:1284,bestSolo:820000,deaths:31,longestLifeMs:205000});
  records.rows[id].progress.prizes.toaster=8;
  recordPersist();menuUI.spot=0;menuPassSync();
`;

test('the main menu pass carries the record and one spotlight objective',async({game})=>{
  const pass=game.locator('#showPass');
  await expect(pass).toBeVisible();
  await expect(game.locator('#showPassName')).toHaveText('LOCAL CONTESTANT');
  await expect(game.locator('#showPassStats div')).toHaveCount(4);
  await expect(pass).toContainText('BEST SHOW');
  await expect(pass).toContainText('0 / 9');

  await game.evaluate(code=>window.__gameTest(code),seed);
  await expect(game.locator('#showPassStats')).toContainText('$820,000');
  await expect(game.locator('#showPassStats')).toContainText('1,284');
  await expect(game.locator('#showPassStats')).toContainText('4 / 12');
  await expect(game.locator('#showPassSpot')).toContainText('Almost: Breakfast club');
  await expect(game.locator('#showPassSpot')).toContainText('2 to go');
  expect(await game.locator('#showPassSpot i').evaluate(el=>el.style.width)).toBe('80%');

  // Each return to the title moves to the next of the three strongest lines.
  await game.evaluate(()=>window.__gameTest('menuUI.spot=1;menuPassSync();'));
  await expect(game.locator('#showPassSpot')).toContainText('The House is undefeated');
  await expect(game.locator('#showPassSpot')).toContainText('14 shows');
  await game.evaluate(()=>window.__gameTest('menuUI.spot=2;menuPassSync();'));
  await expect(game.locator('#showPassSpot')).toContainText('1,284 takedowns');
});

test('the pass follows a finished run back to the title',async({game})=>{
  await combat(game);
  await run(game,()=>{collect(spawnPickup('car',p.x,p.y));state.score=41000;endRun(true);});
  await game.locator('#menuEndHome').click();
  await expect(game.locator('#titleOverlay')).toBeVisible();
  await expect(game.locator('#showPassStats')).toContainText('$41,000');
  await expect(game.locator('#showPassSpot')).not.toBeEmpty();
});

test('an unconnected copy keeps the record local and offers no sign-in',async({game})=>{
  await expect(game.locator('#showSignIn')).toBeHidden();
  await expect(game.locator('#showPassState')).toHaveText('SAVED IN THIS BROWSER');
  await expect(game.locator('#showPassSpot')).toBeVisible();
});

test('the main menu offers Google sign-in and starts the redirect',async({page})=>{
  const cloud=await cloudHarness();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
    await cloud.install(page);await loadGame(page);
    const signIn=page.getByRole('button',{name:'Continue with Google'});
    await expect(signIn).toBeEnabled();
    await expect(page.locator('#showPassState')).toHaveText('NOT SAVED / THIS DEVICE ONLY');
    // The pass trades its spotlight for the call to action while a record is unprotected.
    await expect(page.locator('#showPassSpot')).toBeHidden();
    await expect(page.locator('#showPassStats div')).toHaveCount(4);
    const box=await signIn.boundingBox(),start=await page.locator('#startBtn').boundingBox();
    expect(box.width,'the call to action spans the menu column').toBeGreaterThan(start.width*.9);
    await signIn.click();
    await page.waitForURL('https://records-test.supabase.co/auth/v1/authorize**');
    expect(new URL(page.url()).searchParams.get('provider')).toBe('google');
    expect(errors).toEqual([]);
  }finally{await page.close();await cloud.close();}
});

test('a signed-in contestant sees their pass saved to the account',async({page})=>{
  const cloud=await cloudHarness();
  try{
    await cloud.install(page,{session:true});await loadGame(page);
    await expect(page.locator('#showPassState')).toHaveText('SAVED TO YOUR ACCOUNT');
    await expect(page.locator('#showPassName')).not.toHaveText('LOCAL CONTESTANT');
    await expect(page.getByRole('button',{name:'Continue with Google'})).toBeHidden();
    await expect(page.locator('#showPassSpot')).toBeVisible();
    await page.locator('#titleRecords').click();
    await page.getByRole('button',{name:'ACCOUNT',exact:true}).click();
    await page.locator('#recordName').fill('TOAST BARON');await page.locator('#recordProfile button').click();
    await expect(page.locator('#recordSync')).toContainText('Arcade name saved');
    await page.locator('#recordsClose').click();
    await expect(page.locator('#showPassName')).toHaveText('TOAST BARON');
  }finally{await page.close();await cloud.close();}
});

for(const viewport of [{width:1440,height:900},{width:1280,height:720},{width:1920,height:1080}]){
  test(`the pass clears the utility row at ${viewport.width} by ${viewport.height}`,async({game})=>{
    await game.setViewportSize(viewport);await run(game,()=>syncViewport());
    const layout=await game.evaluate(()=>{
      const box=sel=>document.querySelector(sel).getBoundingClientRect();
      const lines=el=>{const range=document.createRange();range.selectNodeContents(el);return range.getClientRects().length;};
      return{gap:box('.show-utility').top-box('.show-actions').bottom,
        links:[...document.querySelector('.show-links').children].map(el=>[el.id,lines(el)])};
    });
    expect(layout.gap,'the action stack ends above the utility row').toBeGreaterThan(0);
    for(const [id,lines] of layout.links)expect(lines,id+' keeps its label on one line').toBe(1);
  });
}

// A full record gives the pass its tallest state: four tiles, a wrapped spotlight
// line and a meter. The pass and the three main menu links stay on the first
// screen of a common phone. Utility and footer rows may sit below it, and the
// exact fold depends on the platform's fallback for the menu font.
test('a full record keeps the pass and the menu links on the first phone screen',async({game})=>{
  await game.setViewportSize({width:390,height:844});await run(game,()=>syncViewport());
  await game.evaluate(code=>window.__gameTest(code),seed);
  const rows=await game.evaluate(()=>Object.fromEntries(['.show-pass','.show-links'].map(sel=>[sel,Math.round(document.querySelector(sel).getBoundingClientRect().bottom)])));
  for(const [sel,bottom] of Object.entries(rows))expect(bottom,sel+' stays on the first screen').toBeLessThanOrEqual(844);
});

for(const viewport of [{width:320,height:568},{width:390,height:844},{width:667,height:375}]){
  test(`the pass stays readable at ${viewport.width} by ${viewport.height}`,async({game},info)=>{
    await game.setViewportSize(viewport);await run(game,()=>syncViewport());
    await game.evaluate(code=>window.__gameTest(code),seed);
    const pass=game.locator('#showPass');
    await pass.scrollIntoViewIfNeeded();
    const size=await pass.evaluate(el=>({visible:el.clientWidth,content:el.scrollWidth}));
    expect(size.content,'the pass has no horizontal overflow').toBeLessThanOrEqual(size.visible);
    const bounds=await pass.boundingBox();
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.x+bounds.width).toBeLessThanOrEqual(viewport.width+1);
    for(const id of ['startBtn','coopOpen','titleMap','titleRecords']){
      await game.locator('#'+id).scrollIntoViewIfNeeded();
      const b=await game.locator('#'+id).boundingBox();
      expect(b.x+b.width,id+' stays on screen').toBeLessThanOrEqual(viewport.width+1);
      const fit=await game.locator('#'+id).evaluate(el=>el.scrollWidth<=el.clientWidth);
      expect(fit,id+' label fits its button').toBe(true);
    }
    await game.screenshot({path:info.outputPath('contestant-pass.png')});
  });
}
