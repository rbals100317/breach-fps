import assert from 'node:assert/strict';

// Keep the sampling window independent of the speed of the software GPU.
// These values count renderer submissions. They are not FPS estimates.
export async function measurePerformance(page,base){
 const seed=await page.evaluateOnNewDocument(()=>{
  let n=34567;
  Math.random=()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);
 });
 const load=async hash=>{
  await page.goto(base+'?qa='+hash+'#'+hash);
  await page.waitForFunction(()=>!!window.breachDiagnostics);
 };
 const step=(n,ms=1000/60)=>page.evaluate((n,ms)=>window.stepGame(n,ms),n,ms);
 const sample=(n,ms)=>page.evaluate((n,ms)=>{
  const calls=[],triangles=[];
  for(let i=0;i<n;i++){
   window.stepGame(1,ms);
   const d=window.breachDiagnostics();
   calls.push(d.drawCalls);triangles.push(d.triangles);
  }
  const mean=a=>Math.round(a.reduce((s,x)=>s+x,0)*10/a.length)/10;
  return {drawCalls:mean(calls),triangles:mean(triangles),min:Math.min(...calls),max:Math.max(...calls)};
 },n,ms);
 await page.setViewport({width:1120,height:660});
 try{
  await load('');await page.click('[data-map="akari"]');await step(2,60);
  const lobby=await sample(6,34);
  await page.click('[data-mode="dm"]');await page.select('#loadout','ar');
  await page.click('#deploy');await step(2);
  const match=await sample(18,1000/60);
  console.log('Render budget | Akari',JSON.stringify({lobby,match}));
  assert.ok(lobby.min>0&&lobby.max>lobby.min&&match.min>0);
  assert.ok(match.triangles<800000,'night reflection submitted too frequently');
  await page.screenshot({path:'frames/budget-akari.jpg',quality:88});
  await page.mouse.down();await step(2);await page.mouse.up();await step(2);
  await load('range');await page.select('#rangeControl','cursor');await page.click('#rangeGo');
  await step(1,1610);await step(2,100);
  const read=()=>page.evaluate(()=>window.breachDiagnostics());
  const idle=await read();
  await page.mouse.click(...idle.practice.targets[2]);await step(1,100);
  const hit=await read();
  console.log('Render budget | Range',JSON.stringify({idle:idle.drawCalls,hit:hit.drawCalls,resources:hit.resources}));
  assert.equal(hit.practice.hits,1);
  assert.ok(idle.drawCalls<=23&&hit.drawCalls<=26);
  await page.screenshot({path:'frames/budget-impact.jpg',quality:90});
 }finally{
  await page.removeScriptToEvaluateOnNewDocument(seed.identifier);
  await page.evaluate(()=>localStorage.clear());
  await page.setViewport({width:1280,height:720});
 }
}
