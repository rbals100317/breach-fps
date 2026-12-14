import assert from 'node:assert/strict';

// Exercise the public UI in both builds. The only clock override is in the
// parent capture harness, so slow software rendering cannot change scores.
export async function reviewPractice(page,base,snap){
 const read=()=>page.evaluate(()=>window.breachDiagnostics());
 const state=async()=>(await read()).practice;
 const step=ms=>page.evaluate(delay=>window.stepGame(1,delay),ms);
 const load=async path=>{
  await page.goto(base+path);
  await page.waitForFunction(()=>!!window.breachDiagnostics);
 };
 const clickSkin=id=>page.click('[data-skin="'+id+'"]');
 const center=async id=>page.mouse.click(...(await state()).targets[id]);
 await snap('skin-lobby');
 await page.select('#loadout','ar');
 await page.click('#openArmory');
 await page.click('[data-gear="ar"]');
 await snap('skin-stock');
 for(const id of ['dawn','tide','grid','jade','ghost','aurora']){
  await clickSkin(id);await snap('skin-'+id);
  assert.equal((await read()).skins.ar,id);
 }
 await page.click('#skinAll');
 const all=(await read()).skins;
 assert.equal(Object.keys(all).length,8);
 assert.ok(Object.values(all).every(s=>s==='aurora'));
 await page.click('#armBlades');await clickSkin('tide');await snap('skin-edge');
 await page.click('#armWeapons');await clickSkin('grid');
 await page.click('#armBack');await page.click('#openRange');await snap('range-setup');
 assert.equal((await state()).screen,'setup');
 await page.select('#rangeControl','cursor');
 await page.click('#rangeGo');await step(1610);await snap('range-live');
 assert.equal((await state()).phase,'live');
 await center(2);await snap('range-hit');
 assert.equal((await state()).hits,1);
 await page.keyboard.press('2');await snap('range-side');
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
 assert.equal((await read()).skins.ar,'grid');assert.equal((await read()).skins.edge,'tide');
 await page.click('[data-drill="pulse"]');await page.select('#rangeTime','60');
 await page.select('#rangeControl','cursor');
 await page.click('#rangeGo');await step(1700);await snap('range-pulse');
 await center(0);assert.equal((await state()).hits,1);
 await step(1650);assert.equal((await state()).streak,0);
 await load('?qa=skins#skins');await snap('skin-reload');
 assert.equal((await read()).skins.ar,'grid');
 assert.equal(await page.$eval('#skinName',el=>el.textContent),'레드라인');
 await page.click('#armBack');await snap('skin-compact');
 await page.setViewport({width:1280,height:720});
 await load('?qa=again');
}
