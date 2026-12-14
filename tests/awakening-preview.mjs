import assert from 'node:assert/strict';

export async function reviewAwakening(page,base,snap){
 const read=()=>page.evaluate(()=>window.breachDiagnostics());
 const practice=async()=>(await read()).practice;
 const step=ms=>page.evaluate(ms=>window.stepGame(1,ms),ms);
 const visit=async path=>{
  await page.goto(base+path);await page.waitForFunction(()=>!!window.breachDiagnostics);
 };
 const skin=id=>page.click('[data-skin="'+id+'"]');
 const stage=i=>page.click('[data-stage="'+i+'"]');
 const saved=()=>page.evaluate(()=>['breach-skins-v1','breach-dyes-v1'].map(k=>localStorage.getItem(k)));
 const original=await saved();
 await visit('?qa=awakening#awaken');await snap('awake-entry');
 const start=await read();assert.equal(start.awakening.trial,true);assert.equal(start.awakening.preview,3);
 await skin('jade');
 for(let i=0;i<=3;i++){
  await stage(i);await snap('awake-phase-'+i);
  assert.equal((await read()).awakening.preview,i);
 }
 for(const id of ['aurora','dawn','tide','grid','ghost']){
  await skin(id);await snap('awake-'+id);
 }
 await page.click('#armBlades');await skin('aurora');await snap('awake-edge');
 await page.click('#armWeapons');await skin('dawn');
 await page.click('#armInspect');await page.evaluate(()=>window.stepGame(10));
 await snap('awake-inspect');await page.click('#armReset');
 await page.click('[data-dye="2"]');await page.click('#startTrial');
 assert.deepEqual(await saved(),original);
 assert.equal((await read()).skins.ar,'stock');
 await page.click('#startTrial');await skin('grid');await page.click('#armBack');
 assert.deepEqual(await saved(),original);
 await page.setViewport({width:1024,height:600});
 await visit('BREACH.html?qa=awakening#awaken');await snap('awake-offline');
 await page.click('[data-gear="swift"]');await skin('aurora');
 await page.click('[data-dye="2"]');await page.click('#stageAction');
 const committed=await read();
 assert.equal(committed.awakening.trial,false);assert.equal(committed.skins.swift,'aurora');assert.equal(committed.dyes.swift,2);
 await snap('awake-saved');
 await page.click('#stageAction');await step(100);
 assert.equal((await practice()).gear,'swift');
 await page.select('#rangeControl','cursor');
 await page.click('#rangeGo');await step(1610);await step(100);
 for(let j=1;j<=5;j++){
  const [x,y]=(await practice()).targets[2];await page.mouse.click(x,y);await step(115);
  const s=await practice();assert.equal(s.hits,j);assert.equal(s.stage,[0,1,1,2,2,3][j]);
  if(j%2===1)await snap('awake-streak-'+j);
 }
 assert.equal((await practice()).score,600);
 await page.mouse.click(64,263);await step(100);assert.equal((await practice()).stage,0);
 assert.ok(await page.$eval('#rangeStage',el=>el.hidden));
 await page.keyboard.press('Escape');await page.click('#rangeExit');
 await page.setViewport({width:1280,height:720});await visit('?qa=restore');
 assert.equal((await read()).dyes.swift,2);assert.equal((await read()).skins.ar,'stock');
}
