import assert from 'node:assert/strict';

// Exercise the public controls, including direct seeking. No animation
// state is injected. The same input is usable with the mouse in the gallery.
export async function reviewMotion(page,snap){
 const seek=async(step,label)=>{
  await page.$eval('#armSeek',(el,step)=>{
   el.value=step;
   el.dispatchEvent(new Event('input',{bubbles:true}));
  },step);
  await snap(label);
 };
 const clip=()=>page.evaluate(()=>window.breachDiagnostics().motion.preview);
 await page.click('#armBlades');
 for(const key of ['edge','arc','veil']){
  await page.click('[data-gear="'+key+'"]');
  await page.click('#armWalk');assert.equal(await clip(),'walk');
  for(const k of key==='veil'?[120,236,337,480,650,730]:[480])await seek(k,'walk-'+key+'-'+k);
  await page.click('#armDraw');assert.equal(await clip(),'draw');
  await seek(570,'arrive-'+key);
  await page.keyboard.press('f');assert.equal(await clip(),'inspect');
  for(const t of key==='veil'?[164,394,436,472,480,518,552,561,611,660,798]:key==='arc'?[225,412,443,506,566,609,751]:[225,443,609,751]){
   await seek(t,'focus-'+key+'-'+t);
  }
  await page.click('#armAction');assert.equal(await clip(),'swing');
  await seek(363,'action-'+key);await page.click('#armPause');
  await page.evaluate(()=>window.stepGame(3));
  assert.ok(await page.$eval('#armSeek',el=>Number(el.value)>363));
  await page.click('#armReset');assert.equal(await clip(),null);
 }
 await page.click('#armWeapons');
 for(const key of ['ar','smg','swift','sniper','nival','forge','pistol','crown']){
  await page.click('[data-gear="'+key+'"]');
  if(key==='ar'||key==='pistol'){
   await page.keyboard.press('w');assert.equal(await clip(),'walk');
   await seek(251,'walk-'+key);
  }
  await page.keyboard.press('t');assert.equal(await clip(),'fire');
  await seek(125,'fire-'+key);
  if(key==='ar')await seek(221,'fire-smoke');
  await page.keyboard.press('r');
  assert.equal(await clip(),'reload');
  for(const t of key==='ar'||key==='forge'||key==='crown'?[108,217,294,439,595,676,823]:[212,315,481,686]){
   await seek(t,'refill-'+key+'-'+t);
  }
  await page.click('#armInspect');await seek(395,'focus-'+key);
  await page.click('#armReset');
 }
 await page.click('#armItems');assert.ok(await page.$eval('#armClips',el=>el.hidden));
 for(const [key,ratio] of [['frag',232],['flash',315],['smoke',198]]){
  await page.click('[data-gear="'+key+'"]');await page.click('#armFx');assert.equal(await clip(),'effect');
  await seek(ratio,'demo-'+key);
  assert.ok(await page.$eval('#armEquip',b=>b.disabled));
  await page.keyboard.press('Space');
  await page.evaluate(()=>window.stepGame(2));
  assert.ok(await page.$eval('#armSeek',(e,t)=>Number(e.value)>t,ratio));
  await page.click('#armReset');assert.equal(await clip(),null);
 }
 await page.click('#armWeapons');
}
