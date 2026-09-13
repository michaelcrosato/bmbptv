import { test, expect, loadGame, run, combat } from './helpers/game.mjs';
import { cloudHarness } from './helpers/cloud.mjs';

test('Google redirect uses PKCE, adopts guest records, and restores them on a second device',async({page,browser})=>{
  const cloud=await cloudHarness();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  let second;
  try{
    await cloud.install(page);await loadGame(page);await combat(page);
    await run(page,()=>{collect(spawnPickup('car',p.x,p.y));endRun(true);});
    await page.locator('#endRecords').click();await page.getByRole('button',{name:'ACCOUNT',exact:true}).click();await expect(page.locator('#googleLogin')).toBeEnabled();
    await page.locator('#googleLogin').click();await page.waitForURL('https://records-test.supabase.co/auth/v1/authorize**');
    const authorize=new URL(page.url());expect(authorize.searchParams.get('provider')).toBe('google');
    expect(authorize.searchParams.get('code_challenge_method')).toBe('s256');expect(authorize.searchParams.get('code_challenge')).toBeTruthy();
    expect(authorize.searchParams.get('redirect_to')).toBe('http://127.0.0.1:3108/');
    await page.goto('/?code=test-google-code');
    await expect(page.locator('#recordsOverlay')).toBeVisible();
    await expect(page.locator('#recordSync')).toContainText('Cloud record synced');
    await expect(page.locator('#recordStats')).toContainText('$20,000');
    const exchange=cloud.requests.find(r=>r.path==='/auth/v1/token');
    expect(exchange.body.auth_code).toBe('test-google-code');expect(exchange.body.code_verifier).toBeTruthy();
    await page.getByRole('button',{name:'ACCOUNT',exact:true}).click();
    await page.locator('#recordName').fill('CAR WINNER');await page.locator('#recordPublic').check();
    await page.locator('#recordProfile button').click();await expect(page.locator('#recordSync')).toContainText('Arcade name saved');
    await page.getByRole('button',{name:'LEADERBOARD',exact:true}).click();
    await expect(page.locator('#recordBoardRows')).toContainText('CAR WINNER');await expect(page.locator('#recordBoardRows')).toContainText('$20,000');
    second=await browser.newContext();const other=await second.newPage();await cloud.install(other,{session:true});await loadGame(other);
    await other.locator('#titleRecords').click();await expect(other.locator('#recordSync')).toContainText('Cloud record synced');
    await other.getByRole('button',{name:'PRIZE SHELF',exact:true}).click();
    await expect(other.locator('.record-prize.rare')).toContainText('1 COLLECTED');
    await other.getByRole('button',{name:'ACHIEVEMENTS',exact:true}).click();
    await expect(other.locator('.record-achievement').filter({hasText:'A brand new car!'})).toHaveClass(/unlocked/);
    expect(errors).toEqual([]);
  }finally{await page.close();if(second)await second.close();await cloud.close();}
});

test('offline progress and a lost server acknowledgement sync once through the real client',async({page})=>{
  const cloud=await cloudHarness();
  try{
    await cloud.install(page,{session:true});await loadGame(page);
    await expect.poll(()=>run(page,()=>records.user?.id)).toBeTruthy();
    await expect.poll(()=>run(page,()=>records.busy)).toBe(false);await combat(page);
    cloud.offline=true;
    await run(page,async()=>{collect(spawnPickup('toaster',p.x,p.y));await recordSync();});
    await page.locator('#touchPause').click();await page.locator('#pauseRecords').click();
    await expect(page.locator('#recordSync')).toContainText('Sync is waiting');
    cloud.offline=false;cloud.loseAck=true;
    await page.getByRole('button',{name:'ACCOUNT',exact:true}).click();
    await page.locator('#recordRetry').click();await expect.poll(()=>run(page,()=>records.busy)).toBe(false);
    await page.locator('#recordRetry').click();await expect(page.locator('#recordSync')).toContainText('Cloud record synced');
    const result=await run(page,()=>recordTotals());expect(result.stats.runs).toBe(1);expect(result.prizes.toaster).toBe(1);
    const stored=await cloud.db.query("select sum((progress->'prizes'->>'toaster')::int)::int as toasters from public.bmbp_devices");
    expect(stored.rows[0].toasters).toBe(1);
    await page.locator('#googleLogout').click();await expect(page.locator('#recordIdentity')).toHaveText('LOCAL CONTESTANT');
    expect((await run(page,()=>recordTotals())).prizes.toaster||0).toBe(0);
  }finally{await page.close();await cloud.close();}
});
