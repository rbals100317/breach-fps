import assert from 'node:assert/strict';

// Exercise the public UI in both builds. The only clock override is in the
// parent capture harness, so slow software rendering cannot change scores.
export async function reviewPractice(page,base,snap){
 const read=()=>page.evaluate(()=>window.breachDiagnostics());
 const state=async()=>(await read()).practice;
 const countdown=()=>page.$eval('#rangeCount',el=>el.textContent);
 const step=ms=>page.evaluate(delay=>window.stepGame(1,delay),ms);
 const load=async path=>{
  await page.goto(base+path);
  await page.waitForFunction(()=>!!window.breachDiagnostics);
 };
 const clickSkin=id=>page.click('[data-skin="'+id+'"]');
 const tint=i=>page.click('[data-dye="'+i+'"]');
 const center=async id=>page.mouse.click(...(await state()).targets[id]);
 await snap('skin-lobby');
 await page.select('#loadout','ar');
 await page.click('#openArmory');
 await page.click('[data-gear="ar"]');
 await snap('skin-stock');
 for(const id of ['dawn','tide','grid','jade','ghost','aurora']){
  await clickSkin(id);await snap('skin-'+id);
  assert.equal((await read()).skins.ar,id);
  for(const i of [1,2]){
   await tint(i);assert.equal((await read()).dyes.ar,i);
   await snap('hue-'+id+'-'+i);
  }
 }
 await page.click('#skinFX');assert.equal((await read()).skinFX,false);
 await snap('hue-static');await page.click('#skinFX');assert.equal((await read()).skinFX,true);
 await tint(1);
 await page.click('#skinAll');
 const all=(await read()).skins;
 assert.equal(Object.keys(all).length,8);
 assert.ok(Object.values((await read()).dyes).every(n=>n===1));
 assert.ok(Object.values(all).every(s=>s==='aurora'));
 await page.click('#armBlades');await clickSkin('tide');await snap('skin-edge');
 for(const id of ['jade','ghost','dawn','aurora','grid']){
  await clickSkin(id);await snap('crest-'+id);
 }
 await clickSkin('tide');await tint(2);
 await page.click('#armWeapons');await clickSkin('grid');
 await page.click('#armInspect');await page.evaluate(()=>window.stepGame(9));
 await snap('hue-inspect');await page.click('#armPause');
 for(const id of ['tide','jade','ghost','dawn','aurora']){
  await clickSkin(id);await snap('inspect-skin-'+id);
 }
 await clickSkin('grid');await page.click('#armReset');
 await page.click('#armBack');await page.click('#openRange');await snap('range-setup');
 assert.equal((await state()).screen,'setup');
 await page.select('#rangeControl','cursor');
 await page.click('#rangeGo');await step(1610);await snap('range-live');
 assert.equal((await state()).phase,'live');
 assert.equal(await countdown(),'','stalled first frame must clear the countdown');
 await center(2);await snap('range-hit');
 assert.equal((await state()).hits,1);
 await page.keyboard.press('2');await page.evaluate(()=>window.stepGame(4));await snap('range-side');
 assert.notEqual((await state()).gear,'ar');
 await page.keyboard.press('Escape');await snap('range-paused');
 assert.equal((await state()).screen,'paused');
 const elapsed=(await state()).elapsed;
 await step(2000);assert.equal((await state()).elapsed,elapsed);
 await page.click('#rangeResume');await step(31000);await snap('range-result');
 assert.equal((await state()).best,100);
 await page.click('#rangeOptions');await page.click('[data-drill="drift"]');
 await page.select('#rangeTime','0');await page.click('#rangeGo');await step(1710);
 await snap('range-drift');
 const targets=(await state()).targets;
 await step(580);assert.notDeepEqual((await state()).targets,targets);
 await center(1);assert.equal((await state()).hits,1);
 await page.keyboard.press('r');assert.equal((await state()).score,0);
 await step(63000);assert.equal((await state()).phase,'live');
 await page.keyboard.press('Escape');await page.click('#rangeEnd');
 assert.equal((await state()).best,0);
 await page.click('#rangeOptions');await page.click('#rangeExit');
 assert.equal(await state(),null);
 await page.setViewport({width:1024,height:600});
 await load('BREACH.html?qa=range#range');await snap('range-offline');
 assert.equal((await state()).best,100);
 assert.equal((await read()).dyes.edge,2);assert.equal((await read()).dyes.ar,0);
 assert.equal((await read()).skins.ar,'grid');assert.equal((await read()).skins.edge,'tide');
 await page.click('[data-drill="pulse"]');await page.select('#rangeTime','60');
 await page.select('#rangeControl','cursor');
 await page.click('#rangeGo');await step(1700);await snap('range-pulse');
 await center(0);assert.equal((await state()).hits,1);
 await step(1650);assert.equal((await state()).streak,0);
 // Check normal countdown pacing and the default control, including browsers
 // where a user gesture can acquire pointer lock.
 await load('?qa=look#range');await step(100);
 await page.click('#rangeGo');assert.equal(await countdown(),'3');
 await step(560);assert.equal(await countdown(),'2');
 await step(500);assert.equal(await countdown(),'1');
 await step(510);await snap('range-look');
 assert.equal(await countdown(),'');
 const before=await state();
 console.log('range-control',before.control);
 if(before.control==='look'){
  await page.mouse.down();await page.mouse.up();
 }else await center(2);
 assert.equal((await state()).hits,1);
 await page.keyboard.down('d');await step(100);await page.keyboard.up('d');
 assert.notEqual((await state()).targets[0][0],before.targets[0][0]);
 await page.evaluate(()=>{if(document.pointerLockElement)document.exitPointerLock();});
 await load('?qa=skins#skins');await snap('skin-reload');
 assert.equal((await read()).skins.ar,'grid');
 assert.equal(await page.$eval('#skinName',el=>el.textContent),'레드라인');
 const finish=()=>page.$eval('#armFinish',el=>el.textContent);
 const gridFinish=await finish();await clickSkin('stock');
 assert.notEqual(await finish(),gridFinish);
 await clickSkin('grid');assert.equal(await finish(),gridFinish);
 await page.click('#armBack');await snap('skin-compact');
 await page.setViewport({width:1280,height:720});
 await load('?qa=again');
}
