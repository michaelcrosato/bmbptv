// Run with the local development server on port 3108.
// Synthetic four-player snapshots; timings are a codec microbenchmark, not frame-rate measurements.
import {chromium} from '@playwright/test';
import {loadGame,run,combat} from '../tests/helpers/game.mjs';
const browser=await chromium.launch();
try{
 const page=await browser.newPage({baseURL:'http://127.0.0.1:3108'});
 await loadGame(page);await combat(page);
 console.log(JSON.stringify({halo:await run(page,()=>{
   state.perk='B';enterCircuitRoom('halo');hState().ready=0;updateHUD();
   const before={buttonDisabled:$('touchPulse').disabled,stored:p.storedWeapon,slot:p.hSlot};
   const used=usePerkAction();return {before,used,slot:p.hSlot,cooldown:p.hThrowCD};
 })}));
 await combat(page,4);
 console.log(JSON.stringify({projectile:await run(page,()=>{
   coopWith(coop.players[1],()=>{state.perk='B';collect(spawnPickup('rocket',p.x,p.y));collect(spawnPickup('laser',p.x,p.y));usePerkAction();});
   const raw=JSON.parse(coopSnapshot()),wire=coopUnpackRows(raw.bullets,COOP_FIELDS.bullets).find(b=>b.type==='tossed');
   return{original:bullets.find(b=>b.type==='tossed').weaponKind,received:wire?.weaponKind??null};
 })}));
 const scenario=theme=>{
   enterCircuitRoom(theme);if(state.gClassChoice?.active)for(const q of coop.players)gChoiceAccept(q,'elf',state.gClassChoice.token);
   enemies=[];state.phase='combat';
   const kinds={money:['grunt','runner','gunner'],tilt:['tMite','tSentry','tThief'],gauntlet:['gGrunt','gGhost','gDemon'],robotron:['rGrunt','rHulk','rBrain'],halo:['hElite','hGrunt','hJackal'],powder:['xFuse','xMole','xForeman'],haunted:['xWisp','xBellhop','xPorter'],paint:['xDauber','xRoller','xDirector'],drift:['xDrone','xSaucer','xCollector'],train:['xBandit','xGatling','xEngine']};
   const cap={money:72,tilt:120,gauntlet:48,robotron:110,halo:32,powder:26,haunted:14,paint:26,drift:26,train:26}[theme];
   for(let i=0;i<cap;i++){const e=spawnEnemy(kinds[theme][i%3],i%4);Object.assign(e,{x:100+i%10*75,y:110+Math.floor(i/10)*25,spawn:0});}
   for(const q of coop.players){q.name='玩家😀😀😀';for(const section of ['rooms','secrets','achievements'])for(const key of Object.keys(recordEmpty()[section]))q.record[section][key]=1;}
   const base=coopSnapshot();
   bullets=Array.from({length:180},(_,i)=>({x:300+i%20,y:220,angle:0,vx:500,vy:0,t:1.5,r:3,type:'spread',owner:i%4}));
   enemyBullets=Array.from({length:180},(_,i)=>({x:200+i%20,y:200,angle:0,vx:100,vy:0,t:2,r:4,type:'normal'}));
   pickups=Array.from({length:200},(_,i)=>({id:1000+i,x:100+i%20*35,y:100+Math.floor(i/20)*30,t:12,max:14,bob:0,type:'cash',collected:false}));
   const encoded=coopSnapshot(),data=JSON.parse(encoded),encoder=new TextEncoder(),sizes=Object.fromEntries(Object.entries(data).map(([key,value])=>[key,encoder.encode(JSON.stringify(value)).length]));
   const rows=coopPackRows(enemies,COOP_FIELDS.enemies),times=[];
   for(let pass=0;pass<7;pass++){const at=performance.now();for(let i=0;i<100;i++)coopUnpackRows(rows,COOP_FIELDS.enemies);times.push(performance.now()-at);}
   const unpacked=coopUnpackRows(rows,COOP_FIELDS.enemies);
   return{theme,enemies:enemies.length,baseBytes:encoder.encode(base).length,stressBytes:encoder.encode(encoded).length,reportedBytes:coop.packetBytes,decodeMsMedian:times.sort((a,b)=>a-b)[3],properties:unpacked.reduce((sum,q)=>sum+Object.keys(q).length,0),largest:Object.entries(sizes).sort((a,b)=>b[1]-a[1]).slice(0,4)};
 };
 for(const theme of ['money','tilt','gauntlet','robotron','halo','powder','haunted','paint','drift','train']){
   await combat(page,4);
   console.log(JSON.stringify(await page.evaluate(({code,theme})=>window.__gameTest('('+code+')('+JSON.stringify(theme)+')'),{code:scenario.toString(),theme})));
 }
}finally{await browser.close();}
