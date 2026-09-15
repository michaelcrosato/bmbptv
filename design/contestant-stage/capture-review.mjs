import { chromium, expect } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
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
    const capture=async label=>{
      const file=name+'-'+label+'.png';await page.screenshot({path:fileURLToPath(new URL(file,out))});
      const simulation=await run(page,()=>({entrance:{...state.entrance},phase:state.phase,room:circuit.current,players:coop.running?coop.players.map(q=>({pid:q.pid,x:q.x,y:q.y})): [{pid:0,x:p.x,y:p.y}],clock:state.t,layout:arcadeStageLayout()}));
      captures.push({name,label,width,height,file,...simulation,overflow:await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)});
    };
    await run(page,()=>{arcadeBeginEntrance();update(.5);render();});await capture('four-booths');
    await run(page,()=>{update(.8);render();});await capture('down-from-booths');
    await run(page,()=>{update(.8);render();});await capture('right-door');
    await run(page,()=>{update(CONTESTANT_STAGE.duration-state.entrance.t+.01);render();});await capture('first-room');
    expect(await run(page,()=>({active:state.entrance.active,room:circuit.current,phase:state.phase}))).toEqual({active:false,room:'money',phase:'combat'});
    await combat(page);await run(page,()=>{arcadeBeginEntrance();update(.5);render();});await capture('solo-booth');
    await page.close();
  }
  const source=await readFile(new URL('../../bmbptv.html',import.meta.url));
  await writeFile(new URL('manifest.json',out),JSON.stringify({sourceSha256:createHash('sha256').update(source).digest('hex'),method:'Actual game canvas via response-only repository test hook; deterministic entrance timestamps; no image editing.',captures,errors},null,2)+'\n');
  expect(errors).toEqual([]);expect(captures.filter(c=>c.overflow)).toEqual([]);
  console.log(JSON.stringify({captures:captures.length,errors,output:fileURLToPath(out)}));
}finally{await browser.close();}
