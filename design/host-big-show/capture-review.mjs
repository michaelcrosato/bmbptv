import { chromium } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const pass=process.argv[2]||'pass1';
const out=new URL('./qa/',import.meta.url);
await mkdir(out,{recursive:true});
const browser=await chromium.launch();
const errors=[],captures=[];
try{
  for(const [name,width,height]of [['desktop',1672,941],['phone',390,844],['landscape',667,375],['tablet',820,1180],['small-phone',320,568]]){
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
    page.on('pageerror',e=>errors.push({viewport:name,message:e.message}));
    page.on('console',m=>{if(m.type()==='error')errors.push({viewport:name,message:m.text()});});
    await page.addInitScript(()=>localStorage.setItem('bmbp-tv-v1',JSON.stringify({muted:true,autoFullscreen:false})));
    await page.goto('http://127.0.0.1:3108/');
    await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.querySelectorAll('#titleOverlay img')].map(img=>img.decode()));});
    await page.mouse.move(width-2,height-2);
    const capture=async state=>{
      const file=`${pass}-${name}-${state}.png`;
      await page.screenshot({path:fileURLToPath(new URL(file,out))});
      captures.push({name,state,width,height,file,layout:await page.evaluate(()=>({viewport:innerWidth,documentWidth:document.documentElement.scrollWidth,titleHeight:document.querySelector('#titleOverlay .title-card').scrollHeight,fonts:document.fonts.check('20px Showtime')}))});
    };
    await capture('splash');
    await page.locator('#showEnter').click();await page.mouse.move(width-2,height-2);await capture('menu');
    if(['desktop','phone','landscape'].includes(name)){
      await page.locator('#menuFeaturedTitle').click();await capture('featured');await page.locator('#menuFeaturedBack').click();
      await page.locator('#menuSettingsTitle').click();await capture('settings');
    }
    await page.close();
  }
  const page=await browser.newPage({viewport:{width:3344,height:977},deviceScaleFactor:1});
  for(const state of ['menu','splash']){
    const source=new URL(`../concepts-2026-09-13/round-2/02-hosts-big-show/${state}.png`,import.meta.url);
    const actual=new URL(`${pass}-desktop-${state}.png`,out);
    const src='data:image/png;base64,'+(await readFile(source)).toString('base64');
    const impl='data:image/png;base64,'+(await readFile(actual)).toString('base64');
    await page.setContent(`<style>*{box-sizing:border-box}body{margin:0;background:#e4e4e4;font:16px Arial}.pair{display:flex}.panel{width:1672px;flex:none}header{height:36px;padding:8px 16px}img{display:block;width:1672px;height:941px}</style><div class="pair"><div class="panel"><header>Selected Host's Big Show — ${state}</header><img src="${src}"></div><div class="panel"><header>Implementation — ${pass} — ${state}</header><img src="${impl}"></div></div>`);
    await page.evaluate(()=>Promise.all([...document.images].map(img=>img.decode())));
    await page.screenshot({path:fileURLToPath(new URL(`${pass}-${state}-comparison.png`,out))});
    if(state==='menu'){
      await page.setViewportSize({width:1560,height:511});
      await page.addStyleTag({content:'.panel{width:780px}img{width:780px;height:475px;object-fit:none;object-position:-40px -340px}'});
      await page.screenshot({path:fileURLToPath(new URL(`${pass}-controls-comparison.png`,out))});
      await page.setViewportSize({width:3344,height:977});
    }
  }
  await writeFile(new URL(`${pass}-manifest.json`,out),JSON.stringify({pass,density:1,captures,errors},null,2)+'\n');
  console.log(JSON.stringify({pass,captures:captures.length,errors,output:fileURLToPath(out)}));
}finally{await browser.close();}
