// Optional GitHub Actions smoke test. Render fixed camera positions for art review.
import {Match} from '../dist/core.js';
import {summarizeMatch} from '../dist/record.js';
import {captureReel} from './reel.mjs';
import {reviewSound} from './sound-preview.mjs';
import {reviewAwakening} from './awakening-preview.mjs';
import {reviewPractice} from './range-preview.mjs';
import {measurePerformance} from './performance-preview.mjs';
import {reviewMotion} from './preview.mjs';
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import assert from 'node:assert/strict';
const host=spawn(process.execPath,['server.mjs']);
await once(host.stdout,'data');
// Replays can be recorded independently from the five-map gameplay pass.
const renderSet=process.argv[2]||'studio';
const galleryOnly=renderSet==='studio',recordClips=renderSet!=='smoke';
const errors=[];
let browser;
try{
 fs.mkdirSync('frames',{recursive:true});
 browser=await puppeteer.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--no-sandbox']});
 const page=await browser.newPage();
 await page.setViewport({width:1280,height:720});
 page.on('pageerror',err=>{console.log(String(err));errors.push(String(err))});
 page.on('console',msg=>{if(msg.type()==='error'&&!msg.text().includes('Failed to load resource')){console.log(msg.text());errors.push(msg.text())}});
 const base='http://127.0.0.1:4173/';
 await page.goto(base+'vendor/THREE-LICENSE.txt');
 await page.evaluate(async base=>{
  const T=await import(base+'vendor/three.module.js');
  const {createEnvironment}=await import(base+'environment.js');
  const {LEVELS}=await import(base+'maps.js');
  const {modelFactory}=await import(base+'actors.js');
  const kit=modelFactory(T);
  const {createBursts}=await import(base+'effects.js');
  const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.autoClear=false;r.info.autoReset=false;
  r.setSize(innerWidth,innerHeight);document.body.replaceChildren(r.domElement);
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(62,innerWidth/innerHeight,.05,270);
  cam.rotation.order='YXZ';let env,last;const bursts=createBursts(T,scene);
  window.previewSize=(w,h)=>r.setSize(w,h);
  window.preview=(name,view)=>{let map=LEVELS[name];
   if(name!==last){env?.dispose();env=createEnvironment(T,scene,map,r);env.configure('high');last=name;}
   let [x,y,z,a,b,c,f]=view||map.preview;
   const cast=[];
   bursts.clear();
   if(view?.[8]){
    const [kind,time,dim]=view[8];
    bursts.emit({kind,x:a,y:.18,z:c},0,dim);bursts.update(time);
   }
   if(typeof view?.[9]==='number'){
    const bot=kit.bot(view[9],false,[]);
    bot.tick({alive:true,x:a,z:c,yaw:3.54,move:0},1,0);
    scene.add(bot.g);cast.push(bot.g);
   }else if(view?.[9]){
    for(const [i,off,yaw,move] of [[1,-1.13,2.55,1.6],[2,0,3.26,0],[3,1.16,3.92,3]]){
     const bot=kit.bot(i,i===2,[]);bot.tick({alive:true,x:a+off,z:c,yaw,move},1,0);
     scene.add(bot.g);cast.push(bot.g);
    }
   }
   if(z===12&&x===3.8&&name==='solara'){
    for(const [i,x,z,yaw] of [[1,1,6,2.74],[2,3,7,.14],[3,5.2,6,3.41]]){
     const bot=kit.bot(i,i===2,[]);bot.tick({alive:true,x,z,yaw,move:0},1,0);
     scene.add(bot.g);cast.push(bot.g);
    }
   }
   cam.fov=f;cam.position.set(x,y,z);cam.lookAt(a,b,c);cam.updateProjectionMatrix();r.info.reset();env.render(cam,2.1,view?.[7]?[{x:a,y:b,z:c,radius:4.38,weight:.99}]:[]);
   for(const actor of cast)scene.remove(actor);
   return [r.info.render.calls,r.info.render.triangles,r.info.memory,r.domElement.toDataURL('image/jpeg',.9).split(',')[1]];
  };
 },base);
 // Fixed-time in-world comparisons of the operators and all three VFX.
 for(const [label,view] of [
  ['crew',[3.6,1.03,9.35,3.6,1.01,6,39,0,null,true]],
  ['hood',[3.6,1.57,7.47,3.6,1.51,6,28,0,null,1]],
  ['cap',[3.6,1.57,7.47,3.6,1.51,6,28,0,null,3]],
  ['portrait',[3.6,1.56,7.65,3.6,1.47,6,30,0,null,true]]
 ]){
  const result=await page.evaluate(v=>window.preview('solara',v),view);
  fs.writeFileSync('frames/'+label+'.jpg',Buffer.from(result[3],'base64'));
 }
 for(const [label,kind,time,dim] of [['pulse','frag',.19],['coal','frag',.46],['dust','frag',.87],
   ['flare','flash',.1,false],['dim','flash',.1,true],['mist','smoke',.22]]){
  const view=[4,1.39,18.5,4,1.14,12,61,0,[kind,time,dim]];
  const result=await page.evaluate(v=>window.preview('port',v),view);
  fs.writeFileSync('frames/'+label+'.jpg',Buffer.from(result[3],'base64'));
 }
 // Keep the full-size hero frames, then review wider map coverage
 // with a smaller drawing buffer on the software renderer.
 await page.setViewport({width:960,height:540});
 await page.evaluate(()=>window.previewSize(896,448));
 fs.mkdirSync('frames/blast',{recursive:true});
 if(recordClips&&!galleryOnly)for(let i=0;i<43;i++){
  const view=[4,1.47,18.76,4,1.48,12,49,0,i<3?null:['frag',(i-3)/25,true]];
  const picture=await page.evaluate(v=>window.preview('port',v),view);
  fs.writeFileSync('frames/blast/'+String(i).padStart(4,'0')+'.jpg',Buffer.from(picture[3],'base64'));
 }
 await page.evaluate(()=>window.previewSize(960,540));
 if(!galleryOnly)for(const id of ['alpine','solara','akari','port','orbit']){
  for(const [label,view] of [...(id==='solara'?[['orchard',[26,1.64,-44,23,1.64,-20,75]]]:[]),...(id==='port'?[['smoke-test',[6,1.6,24,4,1.11,12,76,1]],['smoke-inside',[4,1.6,14,4,1.11,12,76,1]]]:[]),['vista',null],['start',[-4.4,1.64,46,-4.4,1.64,0,75]],['street',id==='alpine'?[2.62,1.66,5.12,-2.5,2,-19,72]:[3.8,1.64,12,-4,1.64,-12,75]],
     ['gallery',id==='orbit'?[-3.7,1.6,3,-22,1.95,3,73]:id==='alpine'?[-1.75,1.66,.89,3,1.8,-9,75]:id==='port'?[-5,1.63,-4.65,-17,2,-5.9,72]:id==='solara'?[-4.25,1.64,-1.63,-13.6,1.84,-.22,71]:[-3,1.65,3.76,-14,1.87,2.6,72]],
     ['landmark',id==='orbit'?[4,2.56,10,0,4.32,0,68]:id==='alpine'?[-8.42,1.62,7.91,-13,1.223,4.2,62]:id==='port'?[14.9,1.54,28.3,10,1.21,24,60]:id==='akari'?[-.62,1.59,-3.12,2.8,1.23,-7.13,62]:[-.5,1.69,24.5,3,1.14,20,68]],
     ['outer',id==='orbit'?[26,1.64,-28,33,3.7,-8,72]:id==='alpine'?[-19,1.71,-35,-10,3.5,-43,76]:id==='akari'?[40,1.72,5,30,4,-3,74]:id==='port'?[40,1.62,1,32,3.6,10,75]:[-22,1.7,46,-33,4,39,70]],
     ['stairs',id==='orbit'?[-41,2.76,-13,-19,2,-21,69]:id==='alpine'?[41,2.95,-3,29,2.2,-12,72]:id==='akari'?[41,2.7,-6,32,2,11,70]:id==='port'?[-41,2.9,-10,-26,1.4,-7,69]:[-42,2.45,9,-32,1.52,22,68]]]){
   const [calls,triangles,mem,frame]=await page.evaluate((id,view)=>window.preview(id,view),id,view);
   console.log(id,label,calls,triangles,mem);
   fs.writeFileSync('frames/'+id+'-'+label+'.jpg',Buffer.from(frame,'base64'));
   assert.ok(calls<100&&triangles>2000);
  }
 }
 await page.setViewport({width:1280,height:720});
 // Validate the menu, seven models and map changes through normal UI events.
 // Drive fixed frames in CI so screenshots also work on a CPU-only runner.
 await page.evaluateOnNewDocument(()=>{
  const request=window.requestAnimationFrame.bind(window);
  let next,t;
  window.requestAnimationFrame=fn=>{
   if(fn.name!=='animate')return request(fn);
   next=fn;return 1;
  };
  window.stepGame=(count=1,ms=100)=>{
   t??=performance.now();
   for(let i=0;i<count;i++)next(t+=ms);
  };
 });
 await measurePerformance(page,base);
 await page.goto(base);
 await page.waitForFunction(()=>!!window.breachDiagnostics);
 const snap=async label=>{
  await page.evaluate(label=>window.stepGame(['rifle','pistol','sniper','free','swift','nival','forge','crown'].includes(label)?3:1),label);
  console.log(label,await page.evaluate(()=>{const {mode,map,drawCalls,triangles,resources}=window.breachDiagnostics();return {mode,map,drawCalls,triangles,resources}}));
  const capture=await page.screenshot({path:'frames/'+label+'.jpg',quality:89});
  if(label.startsWith('demo-')||label==='direct-effects'){
   const corner=await page.evaluate(async data=>{
    const sample=new Image();sample.src='data:image/jpeg;base64,'+data;await sample.decode();
    const c=document.createElement('canvas').getContext('2d');
    c.drawImage(sample,0,0);return [...c.getImageData(6,6,1,1).data].slice(0,3);
   },Buffer.from(capture).toString('base64'));
   assert.ok(Math.max(...corner)<48,'map colour spilled outside '+label+': '+corner);
  }
 };
 await reviewSound(page,base,snap);
 await reviewAwakening(page,base,snap);
 await reviewPractice(page,base,snap);
 if(!galleryOnly){
 await snap('lobby');
 assert.equal(await page.evaluate(()=>window.breachDiagnostics().map),'orbit');
 assert.ok(await page.evaluate(()=>Array.from(document.querySelectorAll('[data-map] img')).filter(img=>img.naturalWidth>0).length===5));
 await page.click('[data-map="alpine"]');
 await page.click('#openLab');
 await snap('lab-dm');
 const observe=()=>page.evaluate(()=>window.breachDiagnostics().observation);
 assert.ok((await observe()).running);
 await page.select('#labMode','tactical');
 await page.select('#labMap','solara');
 await page.click('[data-runner="2"]');
 await page.click('#labPlay');await snap('lab-tactical');
 const paused=await observe();
 assert.equal(paused.map,'solara');assert.equal(paused.bot,2);assert.equal(paused.running,false);
 await page.evaluate(()=>window.stepGame(5));assert.equal((await observe()).time,paused.time);
 await page.click('#labMesh');await page.click('#labRoute');
 await page.select('#labSpeed','3');await page.click('#labPlay');
 await page.evaluate(()=>window.stepGame(6));
 assert.ok((await observe()).time-paused.time>1.7);
 await snap('lab-filter');
 await page.select('#labMode','relay');await snap('lab-relay');
 await page.keyboard.press('Escape');
 assert.equal(await observe(),null);
 assert.equal(await page.evaluate(()=>window.breachDiagnostics().map),'alpine');


 await page.setViewport({width:1024,height:600});
 await snap('compact');
 assert.ok(await page.evaluate(()=>window.breachDiagnostics().drawCalls>5));
 await page.setViewport({width:1152,height:648});
 await page.click('#openArmory');
 await reviewMotion(page,snap);
 for(const key of ['ar','swift','nival','forge','sniper','pistol','crown']){
  await page.click('[data-gear="'+key+'"]');
  await snap('studio-'+key);
 }
 await page.click('#armItems');
 for(const key of ['frag','flash','smoke']){
  await page.click('[data-gear="'+key+'"]');
  assert.ok(await page.$eval('#armEquip',el=>el.disabled));
  await snap('studio-'+key);
 }
 await page.click('#armBlades');
 assert.equal(await page.evaluate(()=>window.breachDiagnostics().blade),'edge');
 assert.ok(await page.$eval('#armEquip',el=>el.disabled));
 await snap('studio-edge');
 await page.click('#armWeapons');
 await page.click('#armEquip');
 await page.mouse.move(626,300);
 await page.mouse.down();await page.mouse.move(550,350);await page.mouse.up();
 await page.mouse.wheel({deltaY:-207});await snap('studio-detail');
 assert.ok(await page.evaluate(()=>window.breachDiagnostics().armory));
 await page.keyboard.press('Escape');
 assert.equal(await page.$eval('#sidearm',el=>el.value),'crown');
 await page.select('#sidearm','pistol');
 await page.setViewport({width:1152,height:648,deviceScaleFactor:.635});
 await page.click('[data-mode="tactical"]');
 await page.click('#deploy');
 await page.waitForFunction(()=>window.breachDiagnostics().phase==='buy');
 await snap('rifle');
 await page.keyboard.press('3');await page.mouse.click(650,342);
 assert.equal(await page.evaluate(()=>window.breachDiagnostics().utility.stock.frag),1);
 await page.keyboard.press('1');
 assert.equal(await page.$$eval('.squad .alive',nodes=>nodes.length),10);
 await page.keyboard.down('Tab');await snap('score');await page.keyboard.up('Tab');
 await page.keyboard.press('f');await page.evaluate(()=>window.stepGame(4));await snap('inspect');
 await page.keyboard.press('2');await snap('pistol');
 await page.keyboard.press('b');await snap('shop');
 await page.click('[data-buy="swift"]');await page.click('#shopDone');await snap('swift');
 await page.keyboard.press('Escape');
 await page.waitForSelector('#pause',{visible:true,timeout:5000});
 await page.click('#quit');
 await page.click('[data-map="akari"]');await snap('night');
 await page.select('#loadout','sniper');await page.click('#deploy');await snap('sniper');
 await page.mouse.click(700,400,{button:'right'});await snap('scope');
 await page.keyboard.press('Escape');
 await page.waitForSelector('#pause',{visible:true,timeout:5000});await page.click('#quit');
 await page.click('[data-map="port"]');await page.click('[data-mode="dm"]');await page.select('#loadout','ar');
 await page.click('#deploy');await snap('free');
 assert.equal(await page.$eval('#teamBlue',el=>getComputedStyle(el).display),'none');
 await page.keyboard.down('Space');await page.evaluate(()=>window.stepGame(2));await page.keyboard.up('Space');
 const before=await page.evaluate(()=>window.breachDiagnostics().actors[0]);
 await page.keyboard.down('w');await page.evaluate(()=>window.stepGame(3));await page.keyboard.up('w');
 const after=await page.evaluate(()=>window.breachDiagnostics().actors[0]);
 assert.ok(Math.hypot(before.x-after.x,before.z-after.z)>.15);
 await page.mouse.down();await snap('live-shot');await page.evaluate(()=>window.stepGame(1));await page.mouse.up();
 assert.ok(await page.$eval('#mag',el=>Number(el.textContent)<30),'gameplay input should consume ammunition');
 await page.keyboard.press('r');await snap('reload');
 await page.evaluate(()=>window.stepGame(4));await snap('reload-raised');
 assert.ok(await page.evaluate(()=>window.breachDiagnostics().motion.reload>.16));
 // Keyboard, cancellation, input locks, release, restock boundaries, smoke.
 const pack=()=>page.evaluate(()=>window.breachDiagnostics().utility);
 await page.keyboard.press('3');await snap('gear-frag');
 assert.equal((await pack()).held,'frag');
 await page.mouse.down({button:'right'});await page.mouse.up({button:'right'});
 assert.equal((await pack()).held,null);
 await page.keyboard.press('4');await snap('gear-flash');
 assert.equal((await pack()).held,'flash');
 await page.keyboard.press('5');await snap('gear-smoke');
 assert.equal((await pack()).held,'smoke');
 const magBefore=await page.$eval('#mag',el=>Number(el.textContent));
 assert.equal(magBefore,1);
 await page.mouse.down();await snap('release');await page.mouse.up();
 assert.equal((await pack()).stock.smoke,0);
 await page.evaluate(()=>window.stepGame(2));await snap('airborne');
 assert.ok((await pack()).flying>0);
 await page.evaluate(()=>window.stepGame(4));
 await page.keyboard.press('5');assert.equal((await pack()).held,null);
 assert.ok(await page.$eval('#mag',el=>Number(el.textContent)>1));
 await page.evaluate(()=>window.stepGame(8));await snap('mist-start');
 await page.evaluate(()=>window.stepGame(7));await snap('mist');
 assert.ok((await pack()).clouds>0);

 await page.keyboard.press('Escape');
 await page.waitForSelector('#pause',{visible:true,timeout:5000});
 await page.click('#quit');
 await page.select('#sidearm','crown');
 for(const [map,key] of [['alpine','swift'],['solara','nival'],['port','forge']]){
  await page.click('[data-map="'+map+'"]');await page.select('#loadout',key);
  await page.click('#deploy');await snap(key);
  assert.equal(await page.evaluate(()=>window.breachDiagnostics().gear),key);
  if(key==='nival'){
   await page.mouse.click(600,300,{button:'right'});await snap('nival-scope');
   assert.equal(await page.$eval('#scope',el=>getComputedStyle(el).display),'block');
  }
  if(key==='swift'){
   await page.keyboard.press('2');await snap('crown');
   assert.equal(await page.evaluate(()=>window.breachDiagnostics().gear),'crown');
   await page.keyboard.press('f');await page.evaluate(()=>window.stepGame(4));await snap('crown-inspect');
   await page.keyboard.press('1');await page.evaluate(()=>window.stepGame(1));
   assert.equal(await page.evaluate(()=>window.breachDiagnostics().gear),'swift');
  }
  await page.keyboard.press('Escape');
  await page.waitForSelector('#pause',{visible:true,timeout:5000});
  await page.click('#quit');
 }
 // The fixed slot still remembers the previously selected gun.
 {
  const key='edge';
  await page.click('#openArmory');await page.click('#armBlades');
  await page.click('#armBack');await page.click('#deploy');
  await page.evaluate(()=>window.stepGame(1));
  await page.keyboard.press('2');
  await page.keyboard.press('v');await page.evaluate(()=>window.stepGame(3));
  await snap('blade-'+key);
  assert.equal(await page.evaluate(()=>window.breachDiagnostics().gear),key);
  assert.ok(await page.$eval('#ammoPanel',el=>el.classList.contains('blade')));
  await page.keyboard.press('f');await page.evaluate(()=>window.stepGame(5));
  await snap('inspect-'+key);
  await page.mouse.click(560,310);
  assert.ok(await page.evaluate(()=>window.breachDiagnostics().lastSwing>=0));
  await snap('swing-'+key);
  await page.keyboard.press('3');await page.evaluate(()=>window.stepGame(1));
  assert.equal((await pack()).held,'frag');
  await page.keyboard.press('3');await page.evaluate(()=>window.stepGame(2));
  assert.equal((await pack()).held,null);
  assert.equal(await page.evaluate(()=>window.breachDiagnostics().gear),key);
  await page.keyboard.press('v');await page.evaluate(()=>window.stepGame(1));
  assert.equal(await page.evaluate(()=>window.breachDiagnostics().gear),'crown');
  await page.keyboard.press('6');await page.evaluate(()=>window.stepGame(1));
  assert.equal(await page.evaluate(()=>window.breachDiagnostics().gear),key);
  await page.keyboard.press('1');await page.evaluate(()=>window.stepGame(1));
  assert.equal(await page.evaluate(()=>window.breachDiagnostics().gear),'forge');
  await page.keyboard.press('Escape');
  await page.waitForSelector('#pause',{visible:true,timeout:5000});await page.click('#quit');
 }
 await page.goto(base+'?qa=station#relay');
 await page.waitForFunction(()=>!!window.breachDiagnostics);
 assert.equal(await page.$eval('[data-mode="relay"]',el=>el.getAttribute('aria-pressed')),'true');
 await page.click('#deploy');await page.evaluate(()=>window.stepGame(4));
 await snap('relay');
 assert.equal(await page.$eval('#zone',el=>el.hidden),false);
 await page.keyboard.press('v');await page.keyboard.down('w');await page.keyboard.down('Shift');
 await page.evaluate(()=>window.stepGame(5));await snap('relay-run');
 await page.keyboard.press('h');await snap('relay-left');
 assert.equal(await page.evaluate(()=>window.breachDiagnostics().motion.handSide),'left');
 await page.keyboard.press('h');
 await page.keyboard.up('Shift');await page.keyboard.up('w');
 // Seed only the private history store with real, deterministic CPU match data.
 const recaps=[];
 for(const mode of ['relay','dm']){
  let seed=42;
  const m=new Match({mode,spectator:true,map:'alpine',rng:()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)});
  for(let i=0;i<60*331&&m.phase!=='ended';i++){m.update(1/60);m.events.length=0;}
  assert.equal(m.phase,'ended');recaps.push(summarizeMatch(m));
 }
 await page.evaluate(rows=>localStorage.setItem('breach-recaps',JSON.stringify(rows)),recaps);
 await page.goto(base+'BREACH.html');
 await page.waitForFunction(()=>window.breachDiagnostics?.().mode==='lobby');
 await page.click('#settingsBtn');await page.select('#quality','low');await page.click('#closeSettings');
 await snap('low');
 await page.click('#record');await snap('recap');
 assert.ok(await page.$eval('#line0',n=>n.getAttribute('d').length>80));
 await page.select('#savedGames','1');assert.equal(await page.$eval('#resultExtraLabel',el=>el.textContent),'헤드샷');
 await page.keyboard.press('Escape');
 assert.ok(await page.$eval('#results',el=>el.classList.contains('hidden')));
 await page.click('#settingsBtn');await page.select('#quality','ultra');await page.select('#stats','on');await snap('settings');
 await page.click('#closeSettings');await page.click('[data-map="solara"]');
 await snap('ultra');
 await page.click('[data-mode="tactical"]');await page.click('#deploy');
 await snap('ultra-match');
 // Exercise the public deep links with a fresh document each time.
 await page.goto(base+'?qa=cpu#cpu');
 await page.waitForFunction(()=>window.breachDiagnostics?.().observation?.running);
 await page.evaluate(()=>window.stepGame(2));
 await page.keyboard.press('Escape');
 assert.equal(await observe(),null);
 await page.goto(base+'?qa=studio#armory');
 await page.waitForFunction(()=>window.breachDiagnostics?.().armory);
 await page.evaluate(()=>window.stepGame(2));
 await page.click('#armBack');await snap('studio-back');
 }else{
  await page.setViewport({width:1152,height:648});
  await page.click('#openArmory');
  await reviewMotion(page,snap);
  for(const key of ['ar','swift','nival','forge','sniper','pistol','crown']){
   await page.click('[data-gear="'+key+'"]');await snap('studio-'+key);
  }
  await page.click('#armBack');await page.select('#loadout','ar');
  await page.click('[data-map="port"]');await page.click('[data-mode="dm"]');
  await page.click('#deploy');await snap('free');
  await page.mouse.down();await snap('live-shot');await page.mouse.up();
  await page.evaluate(()=>window.stepGame(2));await snap('after-shot');
  await page.keyboard.press('v');await page.evaluate(()=>window.stepGame(5));
  assert.equal(await page.evaluate(()=>window.breachDiagnostics().gear),'edge');
  await snap('wrist-idle');
  await page.keyboard.press('f');await page.evaluate(()=>window.stepGame(7));
  await snap('wrist-inspect');
  await page.keyboard.press('h');await snap('wrist-mirror');await page.keyboard.press('h');
  await page.keyboard.press('Escape');await page.waitForSelector('#pause',{visible:true});await page.click('#quit');
 }
 // Migrate each old choice, including the single-file release, without
 // resetting valid loadout slots. No obsolete cards or inactive arrows.
 for(const [pageName,old] of [['','arc'],['BREACH.html','veil']]){
  await page.evaluate(old=>localStorage.setItem('breach-kit',JSON.stringify(['swift','crown',old])),old);
  await page.goto(base+pageName+'?qa=migrate-'+old+'#blades');
  await page.waitForFunction(()=>window.breachDiagnostics?.().armory);
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('breach-kit'))),['swift','crown','edge']);
  assert.equal(await page.evaluate(()=>window.breachDiagnostics().blade),'edge');
  assert.equal(await page.$eval('#armTitle',el=>el.textContent),'CINDER');
  assert.equal(await page.$eval('#armBlades small',el=>el.textContent),'01');
  assert.equal(await page.$eval('#armEquip',el=>el.disabled),true);
  assert.deepEqual(await page.$$eval('#collection button:not([hidden])',nodes=>nodes.map(n=>n.dataset.gear)),['edge']);
  assert.equal(await page.$('[data-gear="arc"],[data-gear="veil"]'),null);
  await page.setViewport({width:1024,height:600});await snap(pageName?'compact-blades':'studio-single');
 }
 await page.goto(base+'?qa=motion#motion');
 await page.waitForFunction(()=>window.breachDiagnostics?.().motion.preview==='inspect');
 await page.evaluate(()=>window.stepGame(1));await snap('motion-link');
 await page.keyboard.press('Space');await page.evaluate(()=>window.stepGame(2));
 assert.equal(await page.$eval('#armPause',el=>el.getAttribute('aria-label')),'재생');
 await page.click('#armBack');
 assert.equal(await page.evaluate(()=>window.breachDiagnostics().motion.preview),null);
 await page.goto(base+'BREACH.html?qa=crew#crew');
 await page.waitForFunction(()=>window.breachDiagnostics?.().armory);
 await page.evaluate(()=>window.stepGame(5));await snap('crew-portrait');
 if(recordClips)await captureReel(page,false,true);
 await page.keyboard.press('ArrowRight');await snap('crew-portrait-next');
 assert.equal(await page.$eval('#armEquip',b=>b.textContent),'전신 보기');
 await page.keyboard.press('ArrowLeft');
 const crewKeys=['nova','echo','flint','kite','onyx','ghost'];
 assert.equal(await page.$$eval('#collection button:not([hidden])',nodes=>nodes.length),6);
 const beforeChoice=await page.$eval('#loadout',el=>el.value);
 await page.click('#armEquip');await page.evaluate(()=>window.stepGame(5));
 for(const name of crewKeys){
  await page.click('[data-gear="'+name+'"]');
  assert.equal(await page.$eval('#armTitle',e=>e.textContent),name.toUpperCase());
  if(name==='nova'){
   await page.keyboard.press('w');await page.evaluate(()=>window.stepGame(3));
   await page.keyboard.press('Space');
  }
  await snap('crew-'+name);
  assert.equal(await page.$eval('#crewRun',e=>e.getAttribute('aria-pressed')),'true');
  assert.equal(await page.$eval('#crewHold',e=>e.textContent),'재생');
 }
 await page.keyboard.press('ArrowRight');
 assert.equal(await page.$eval('#armTitle',e=>e.textContent),'NOVA');
 await page.keyboard.press('d');await page.evaluate(()=>window.stepGame(3));await snap('crew-strafe');
 assert.match(await page.$eval('#crewDirection',e=>e.textContent),/오른쪽/);
 await page.keyboard.press('f');await page.evaluate(()=>window.stepGame(6));await snap('crew-helmet');
 await page.click('#armWeapons');assert.equal(await page.$eval('#loadout',el=>el.value),beforeChoice);
 await page.click('#armCrew');await page.click('#armBack');
 await page.goto(base+'BREACH.html?qa=brass#casings');
 await page.waitForFunction(()=>window.breachDiagnostics?.().motion.preview==='fire');
 await snap('brass');
 const cases=()=>page.evaluate(()=>window.breachDiagnostics().motion.casings);
 assert.equal(await cases(),1);
 await page.keyboard.press('h');await snap('brass-left');
 assert.equal(await cases(),1);
 await page.keyboard.press('h');
 await page.$eval('#armSeek',el=>{el.value=0;el.dispatchEvent(new Event('input'));});
 await page.evaluate(()=>window.stepGame());assert.equal(await cases(),0);
 await page.goto(base+'?qa=flare#fire');
 await page.waitForFunction(()=>window.breachDiagnostics?.().motion.preview==='fire');
 await snap('fire');
 assert.equal(await page.$eval('#armFire',el=>el.getAttribute('aria-pressed')),'true');
 if(recordClips)await captureReel(page,true);
 await page.$eval('#armSeek',el=>{el.value=125;el.dispatchEvent(new Event('input'));});
 await snap('fire-held');
 await page.keyboard.press('ArrowRight');await snap('fire-next');
 assert.equal(await page.evaluate(()=>window.breachDiagnostics().motion.preview),'fire');
 assert.equal(await page.$eval('#armSeek',e=>Number(e.value)),125);
 assert.equal(await page.$eval('#armPause',e=>e.getAttribute('aria-label')),'재생');
 await page.click('#clipPrev');await snap('fire-return');
 assert.equal(await page.$eval('#armTitle',e=>e.textContent),'AR-4');
 assert.equal(await page.$eval('#armSeek',e=>Number(e.value)),125);
 await page.click('#clipNext');await page.click('#clipNext');await page.click('#armExpand');
 await page.click('[data-gear="swift"]');await snap('fire-card');
 assert.equal(await page.$eval('#armSeek',e=>Number(e.value)),125);
 await page.click('#armBack');
 await page.goto(base+'?qa=gloves#gloves');
 await page.waitForFunction(()=>window.breachDiagnostics?.().motion.preview==='inspect');
 await snap('gloves-front');
 assert.equal(await page.$eval('#armTitle',e=>e.textContent),'CINDER');
 for(const id of ['clipNav','compareHint','changeHint'])assert.ok(await page.$eval('#'+id,e=>e.hidden));
 const handedness=()=>page.evaluate(()=>window.breachDiagnostics().motion.handSide);
 const initial=await handedness();
 assert.equal(await page.$eval('#armSeek',e=>Number(e.value)),280);
 assert.equal(await page.$eval('#armSpeed',e=>e.value),'0.25');
 await page.keyboard.press('h');await snap('gloves-mirrored');
 assert.notEqual(await handedness(),initial);
 assert.equal(await page.$eval('#armSeek',e=>Number(e.value)),280);
 await page.keyboard.press('h');assert.equal(await handedness(),initial);
 await page.keyboard.press('Space');await page.evaluate(()=>window.stepGame(3));
 assert.ok(await page.$eval('#armSeek',e=>Number(e.value)>280));
 await page.keyboard.press('Space');await page.keyboard.press('ArrowRight');
 assert.equal(await page.evaluate(()=>window.breachDiagnostics().motion.preview),'inspect');
 await page.$eval('#armSeek',el=>{el.value=610;el.dispatchEvent(new Event('input'));});
 await snap('gloves-roll');
 const stamp=await page.$eval('#armSeek',e=>Number(e.value));
 for(const id of ['polar','iris','ember','grove','charcoal']){
  await page.click('[data-glove="'+id+'"]');
  assert.equal(await page.evaluate(()=>window.breachDiagnostics().gloves),id);
  assert.equal(await page.$eval('#armSeek',e=>Number(e.value)),stamp);
  if(id==='polar')await snap('gloves-polar');
 }
 await page.goto(base+'?qa=hands#hands');
 await page.waitForFunction(()=>window.breachDiagnostics?.().motion.preview==='walk');
 await snap('hands');
 assert.equal(await page.$eval('#armSpeed',el=>el.value),'0.5');
 await page.select('#armSpeed','0.25');
 await page.evaluate(()=>window.stepGame(4));
 assert.equal(await page.$eval('#armSeconds',el=>el.value),'0.88s');
 await page.keyboard.press('Period');await snap('hands-step');
 assert.equal(await page.$eval('#armSeconds',el=>el.value),'0.90s');
 await page.keyboard.press('Comma');await page.keyboard.press('h');await snap('hands-left');
 assert.equal(await page.$eval('#armSeconds',el=>el.value),'0.88s');
 await page.keyboard.press('h');await page.click('#armInspect');
 await page.$eval('#armSeek',el=>{el.value=519;el.dispatchEvent(new Event('input'));});
 await snap('hands-display');
 if(recordClips)await captureReel(page);
 await page.keyboard.press('ArrowLeft');await snap('hands-edge');
 assert.equal(await page.$eval('#armTitle',el=>el.textContent),'CINDER');
 await page.keyboard.press('z');await snap('hands-regular');
 assert.equal(await page.$eval('#armExpand',el=>el.getAttribute('aria-pressed')),'false');
 await page.click('#armBack');
 await page.goto(base+'?showcase=43#effects');
 await page.waitForFunction(()=>window.breachDiagnostics?.().motion.preview==='effect');
 await snap('direct-effects');
 assert.equal(await page.$eval('#armPause',e=>e.getAttribute('aria-label')),'재생');
 await page.keyboard.press('Escape');
 assert.equal(await page.evaluate(()=>window.breachDiagnostics().armory),false);
 await page.keyboard.press('t');
 await page.waitForSelector('#tour',{visible:true});
 await page.keyboard.press('ArrowRight');
 const tourState=()=>page.evaluate(()=>window.breachDiagnostics().tour);
 if(!(await tourState()).paused)await page.keyboard.press('Space');
 await snap('tour-paused');
 assert.deepEqual(await tourState(),{shot:1,time:0,paused:true});
 await page.keyboard.press('Escape');
 assert.equal(await tourState(),null);
 await page.goto(base+'BREACH.html?qa=track#run-orbit');
 await page.waitForFunction(()=>window.breachDiagnostics?.().course?.map==='orbit');
 await snap('run-orbit');
 const lap=()=>page.evaluate(()=>window.breachDiagnostics().course);
 assert.equal((await lap()).frames,0);
 await page.keyboard.down('Shift');await page.keyboard.down('w');
 await page.evaluate(()=>window.stepGame(4,80));
 await page.keyboard.press('c');await snap('run-slide');
 assert.equal((await lap()).sliding,true);
 await page.keyboard.up('w');await page.keyboard.up('Shift');
 await page.keyboard.press('r');assert.equal((await lap()).frames,0);
 await page.keyboard.press('Escape');await page.waitForSelector('#runLeave',{visible:true});
 await page.click('#runLeave');assert.equal(await lap(),null);
 assert.equal(errors.length,0);

}finally{
 await browser?.close();host.kill();
}

