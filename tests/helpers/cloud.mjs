import { PGlite } from '@electric-sql/pglite';
import { readFile, readdir } from 'node:fs/promises';

// Real bundled Supabase client + real PostgreSQL migration. Only HTTP transport
// and Google's account chooser are substituted; no external account is contacted.
export const cloudUser='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
export const cloudGuest='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const origin='https://records-test.supabase.co';
function cloudSession(id=cloudUser){
  const now=Math.floor(Date.now()/1000),user={id,aud:'authenticated',role:'authenticated',email:'arcade@example.test',app_metadata:{provider:'google'},user_metadata:{},created_at:new Date().toISOString()};
  const token=Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url')+'.'+Buffer.from(JSON.stringify({sub:id,role:'authenticated',aud:'authenticated',iat:now,exp:now+3600})).toString('base64url')+'.test-signature';
  return{access_token:token,refresh_token:'test-refresh',token_type:'bearer',expires_in:3600,expires_at:now+3600,user};
}
export async function cloudHarness(){
  const db=new PGlite();let queue=Promise.resolve();
  await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    grant usage on schema public,auth to anon,authenticated;insert into auth.users values('${cloudUser}'),('${cloudGuest}');`);
  const migrations=new URL('../../supabase/migrations/',import.meta.url);
  for(const file of (await readdir(migrations)).filter(f=>f.endsWith('.sql')).sort())
    await db.exec(await readFile(new URL(file,migrations),'utf8'));
  const harness={db,requests:[],offline:false,loseAck:false};
  harness.install=async(page,{session=false,user=cloudUser}={})=>{
    if(session)await page.addInitScript(session=>localStorage.setItem('sb-records-test-auth-token',JSON.stringify(session)),cloudSession(user));
    await page.route('**/cloud-config.json',route=>route.fulfill({json:{enabled:true,url:origin,key:'sb_publishable_test'}}));
    await page.route(origin+'/**',async route=>{
      const request=route.request(),url=new URL(request.url()),headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'GET,POST,PATCH,DELETE,OPTIONS'};
      if(request.method()==='OPTIONS'){await route.fulfill({status:200,headers});return;}
      const body=request.postDataJSON();harness.requests.push({path:url.pathname,search:url.search,body});
      if(url.pathname==='/auth/v1/authorize'){
        await route.fulfill({contentType:'text/html',body:'<p>Test account chooser</p>'});return;
      }
      if(url.pathname==='/auth/v1/token') {await route.fulfill({headers,json:cloudSession(user)});return;}
      if(url.pathname==='/auth/v1/logout'){await route.fulfill({headers,status:204});return;}
      if(url.pathname==='/auth/v1/user'){await route.fulfill({headers,json:cloudSession(user).user});return;}
      if(harness.offline){await route.abort('internetdisconnected');return;}
      const task=queue.then(async()=>{
        let uid='';try{uid=JSON.parse(Buffer.from((await request.allHeaders()).authorization?.split('.')[1]||'','base64url')).sub||'';}catch{}
        await db.exec('reset role;set role '+(uid?'authenticated':'anon'));
        await db.query("select set_config('request.jwt.claim.sub',$1,false)",[uid]);
        let data;
        try{
          if(url.pathname==='/rest/v1/bmbp_devices')data=(await db.query('select device_id,progress from public.bmbp_devices')).rows;
          else if(url.pathname==='/rest/v1/bmbp_players')data=(await db.query('select arcade_name,listed from public.bmbp_players')).rows;
          else if(url.pathname==='/rest/v1/rpc/bmbp_save_progress'){
            data=(await db.query('select public.bmbp_save_progress($1,$2,$3) result',[body.expected_player,body.device,JSON.stringify(body.progress)])).rows[0].result;
            if(harness.loseAck){harness.loseAck=false;await route.abort('failed');return;}
          }else if(url.pathname==='/rest/v1/rpc/bmbp_set_profile')data=(await db.query('select public.bmbp_set_profile($1,$2,$3) result',[body.expected_player,body.arcade_name,body.listed])).rows[0].result;
          else if(url.pathname==='/rest/v1/rpc/bmbp_save_team_run')data=(await db.query('select public.bmbp_save_team_run($1,$2,$3,$4,$5) result',[body.expected_player,body.run,body.score,body.players,body.won])).rows[0].result;
          else if(url.pathname==='/rest/v1/rpc/bmbp_leaderboard')data=(await db.query('select * from public.bmbp_leaderboard($1)',[body.board])).rows.map(r=>({...r,rank:Number(r.rank),score:Number(r.score)}));
          else throw new Error('Unexpected cloud route '+url.pathname);
          await route.fulfill({headers,json:data});
        }catch(error){await route.fulfill({headers,status:400,json:{message:error.message,code:error.code}});}
      });
      queue=task.catch(()=>{});await task;
    });
  };
  harness.close=async()=>{await queue;await db.close();};
  return harness;
}
