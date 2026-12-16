// CI-only test client. All fixtures use a disposable profile and the local
// game build. No saved player data or external service is used.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import puppeteer from 'puppeteer-core';

const host=spawn(process.execPath,['server.mjs']);
let browser;
const errors=[];
try{
  await once(host.stdout,'data');
  fs.mkdirSync('frames',{recursive:true});
  browser=await puppeteer.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',
    args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--no-sandbox','--disable-dev-shm-usage']});
  for(const [field,light,ride,cpu] of [['mirage','sunset','atlas',false],['saltwind','cloud','scout',false],['ashfall','moon','foot',true]]){
    const page=await browser.newPage();
    page.setDefaultTimeout(90000);
    await page.setViewport({width:1104,height:680});
    page.on('pageerror',e=>{console.log(String(e));errors.push(String(e));});
    page.on('console',e=>{if(e.type()==='error'&&!e.text().includes('Failed to load resource')){
      errors.push(e.text());console.log('GL or page error',e.text().slice(0,4000));
    }});
    page.on('dialog',dialog=>dialog.accept());
    await page.evaluateOnNewDocument((cpu)=>{
      localStorage.setItem('breach-front-1',JSON.stringify({quality:cpu?'low':'high',stats:true,volume:.1,livery:'stock'}));
    },cpu);
    const path='http://127.0.0.1:4173/?mode=frontline&map='+field+'&light='+light+'&tab=vehicles'+(cpu?'&render=cpu':'');
    const state=()=>page.evaluate(()=>window.breachDiagnostics());
    async function shot(name){
      const bytes=await page.screenshot({type:'jpeg',quality:79,path:'frames/'+name+'.jpg'});
      assert.ok(bytes.length>12000,'empty image '+name);
      if(process.env.BREACH_REVIEW==='1'){
        const jpg=await page.evaluate(async data=>{
          const f=new Image();f.src='data:image/jpeg;base64,'+data;await f.decode();
          const canvas=document.createElement('canvas');canvas.width=736;canvas.height=453;
          canvas.getContext('2d').drawImage(f,0,0,736,453);
          return canvas.toDataURL('image/jpeg',.61).split(',')[1];
        },Buffer.from(bytes).toString('base64'));
        for(let i=0;i<jpg.length;i+=5000)console.log('FRAME '+name+' '+i+' '+jpg.slice(i,i+5000));
      }
    }
    console.log('Loading',field,light);
    await page.goto(path);
    await page.waitForFunction(()=>window.breachDiagnostics?.().frames>0);
    const intro=await state();
    assert.equal(intro.field,field);assert.equal(intro.actors,128);
    assert.equal(intro.renderer,cpu?'software':'webgl2');
    await page.click('[data-ride="'+ride+'"]');
    if(ride!=='foot'){
      await page.click('[data-scheme="ice"]');
      assert.equal((await state()).livery,'ice');
      assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('breach-front-1')).livery),'ice');
      await page.waitForFunction(()=>document.querySelector('#frSwatches button[aria-pressed=true]')?.dataset.scheme==='ice');
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
      if(field==='mirage')await shot('garage');
    }else assert.ok(await page.$eval('#frLivery',e=>e.hidden));
    if(field==='mirage'){
      await page.click('#frNav3');
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
      await shot('crew');
      await page.click('#frNav4');
      await page.waitForSelector('#frReflections',{visible:true});
      for(const mode of ['off','auto']){
        await page.select('#frReflections',mode);
        assert.equal((await state()).reflections,mode);
        assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('breach-front-1')).reflections),mode);
        assert.equal((await state()).livery,'ice');
      }
    }
    await page.click('#frontPlay');
    await page.waitForFunction(()=>window.breachDiagnostics().seconds>.16);
    const info=await state();
    console.log('PLAY',field,info.state,info.ride,info.renderer,info.frames,JSON.stringify(info.metrics));
    assert.equal(info.state,'play');assert.equal(info.ride,ride);
    if(!cpu){assert.equal(info.metrics.reflections,11);assert.equal(info.livery,'ice');}
    await shot(field);
    await page.keyboard.press('p');
    await page.waitForFunction(()=>window.breachDiagnostics().state==='pause');
    await page.close();
  }
  assert.deepEqual(errors,[]);
  console.log('Browser and shader checks passed');
}finally{
  await browser?.close();host.kill();
}
