import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { loadGame, run, combat } from '../../tests/helpers/game.mjs';

const out=new URL('./qa/',import.meta.url);await mkdir(out,{recursive:true});
const browser=await chromium.launch(),captures=[],errors=[];
try{
  for(const [name,width,height]of [['desktop',1440,810],['phone',390,844],['small-phone',320,568],['landscape',667,375]]){
    const page=await browser.newPage({baseURL:'http://127.0.0.1:3108',viewport:{width,height},deviceScaleFactor:1});
    page.on('pageerror',e=>errors.push({name,message:e.message}));
    page.on('console',m=>{if(m.type()==='error')errors.push({name,message:m.text()});});
    await loadGame(page);await combat(page,4);
    const capture=async state=>{
      const file=name+'-'+state+'.png';await page.screenshot({path:fileURLToPath(new URL(file,out))});
      captures.push({name,state,width,height,file,overflow:await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)});
    };
    await run(page,()=>{arcadeBeginEntrance();update(.5);render();});
    await page.evaluate(()=>document.fonts.ready);await run(page,async()=>{await arcadeLocal.stage.decode();await arcadeLocal.logo.decode();render();});
    await capture('entrance');await run(page,()=>{update(1.6);render();});await capture('run-out');
    await run(page,()=>{enterCircuitRoom('haunted');render();});await capture('rules');
    await run(page,()=>{arcadeDismissRules();state.arcadeInputLock=0;enterCircuitRoom('paint');arcadeDismissRules();state.arcadeInputLock=0;
      xData().ready=0;xData().stage='objective';enemies=[];bullets=[];enemyBullets=[];state.banner=null;floaters=[];state.phaseT=6;
      xData().paint.fill(0);xData().paintVersion++;
      for(const [x,y,r]of [[140,410,65],[220,385,72],[295,370,85],[400,390,100],[480,425,86],[510,330,70],[540,255,72],[580,185,64],[780,170,85]])xPaintDisk(x,y,r,1);
      for(const [x,y,r]of [[110,170,90],[190,190,94],[260,170,76],[370,145,62],[680,390,95],[775,365,84],[820,310,65]])xPaintDisk(x,y,r,2);
      const points=[[220,385,'rocket'],[420,395,'flame'],[525,330,'spread'],[580,245,'laser']];
      coop.players.forEach((q,i)=>coopWith(q,()=>{[p.x,p.y,p.weapon]=points[i];state.perk='D';p.weaponT=7;p.invuln=p.invulnerabilityT=p.shield=0;p.aim=-.65;p.moving=true;p.walk=i*2;p.fireT=0;p.inkCharge=i===3?.72:0;if(i!==3)inkFire(p.aim);}));
      for(const [type,x,y]of [['xDauber',195,195],['xRoller',355,190],['xDauber',720,340],['xRoller',790,275]]){const e=xSpawn(type,x,y);e.spawn=0;e.heading=1.5;inkEnemyAttack(e,p);}
      const pad=xData().pads[2];pad.progress=2.4;clock=6;for(let i=0;i<7;i++)updateBullets(STEP);
      updateHUD(true);cameraLayout(performance.now()+1500);render();
    });
    await capture('paint-combat');
    if(name==='desktop'){
      await run(page,()=>{xAwaken();const e=xBoss();e.spawn=0;e.x=560;e.y=200;e.xPause=0;e.xPhase=2;e.heading=1.6;for(const q of coop.players)q.rollT=.1;inkEnemyAttack(e,p);for(const q of coop.players)q.rollT=0;xPaintDisk(e.x,e.y,60,1);state.banner=null;floaters=[];render();});await capture('paint-boss');
      await run(page,()=>{state.perk='H';p.rollCD=0;p.aim=-Math.PI/2;usePerkAction();updatePlayer(.08);render();});await capture('tactical-roll');
    }
    await page.close();
  }
  await writeFile(new URL('./manifest.json',out),JSON.stringify({captures,errors},null,2)+'\n');
  if(errors.length||captures.some(c=>c.overflow))throw new Error(JSON.stringify({errors,overflow:captures.filter(c=>c.overflow)}));
  console.log(JSON.stringify({captures:captures.length,errors,output:fileURLToPath(out)}));
}finally{await browser.close();}
