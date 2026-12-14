import assert from 'node:assert/strict';

// Render Web Audio in Chrome as well as exercising the normal controls.
// Keep the previous mix here as a fixed reference, with deterministic noise.
export async function reviewSound(page,base,snap){
 const before=await page.evaluate(()=>localStorage.getItem('breach-settings'));
 const metrics=await page.evaluate(async base=>{
  const {soundRack,fxCeiling}=await import(base+'sound.js');
  const {WEAPONS}=await import(base+'core.js');
  async function render(key,legacy=false,stack=1){
   const rate=48000,ctx=new OfflineAudioContext(2,rate*2,rate);
   const out=ctx.createGain();out.gain.value=stack>1?1:.6;
   if(legacy){
    out.connect(ctx.destination);
    const [speed,freq,cutoff,strength]=WEAPONS[key].audio;
    const src=ctx.createBufferSource(),low=ctx.createBiquadFilter(),g=ctx.createGain();
    src.buffer=ctx.createBuffer(1,rate*.3,rate);
    const data=src.buffer.getChannelData(0);
    let seed=14392;
    for(let i=0;i<data.length;i++){
     seed=seed*16807%2147483647;
     data[i]=(seed/1073741824-1)*Math.exp(-i/data.length*8);
    }
    src.playbackRate.value=speed;low.type='lowpass';low.frequency.value=cutoff;
    g.gain.value=strength;src.connect(low).connect(g).connect(out);src.start();
    for(const [start,end,dur,wave,level] of [[freq,38,.12/speed,'triangle',.23],[freq*2.2,84,.064,'square',.054]]){
     const osc=ctx.createOscillator(),gain=ctx.createGain();osc.type=wave;
     osc.frequency.setValueAtTime(start,0);osc.frequency.exponentialRampToValueAtTime(end,dur);
     gain.gain.setValueAtTime(level,0);gain.gain.exponentialRampToValueAtTime(.001,dur);
     osc.connect(gain).connect(out);osc.start();osc.stop(dur);
    }
   }else{
    out.connect(fxCeiling(ctx)).connect(ctx.destination);
    const fx=soundRack(ctx,out);
    for(let i=0;i<stack;i++)fx.shot(key,i?i*2:0);
   }
   const data=await ctx.startRendering();
   const left=data.getChannelData(0),right=data.getChannelData(1);
   const energy=(d,start,end)=>d.subarray(rate*start,rate*end).reduce((s,x)=>s+x*x,0);
   return {
    first:energy(left,0,.1),peak:Math.max(...[left,right].map(d=>d.reduce((m,v)=>Math.max(m,Math.abs(v)),0)))
   };
  }
  // Cold start through the actual Web Audio graph. Schedule six player
  // events at the same times the 60 Hz game accepts them, including tails.
  async function burst(key){
   const rate=48000,interval=WEAPONS[key].rate;
   const times=Array.from({length:6},(_,i)=>.035+Math.ceil(i*interval*60-1e-9)/60);
   const ctx=new OfflineAudioContext(2,Math.ceil((times.at(-1)+.25)*rate),rate);
   const out=ctx.createGain();out.gain.value=.6;
   out.connect(fxCeiling(ctx)).connect(ctx.destination);
   const fx=soundRack(ctx,out);fx.prime();
   for(const t of times)fx.shot(key,0,t);
   const data=await ctx.startRendering();
   const channels=[data.getChannelData(0),data.getChannelData(1)];
   const db=times.map(t=>{
    const start=Math.round(rate*t),n=Math.round(rate*.045);
    let sum=0;
    for(const c of channels)for(let i=start;i<start+n;i++)sum+=c[i]*c[i];
    return 10*Math.log10(sum/(2*n));
   });
   return {first:Number(db[0].toFixed(3)),third:Number(db[2].toFixed(3)),
    spread:Number((Math.max(...db)-Math.min(...db)).toFixed(3))};
  }
  const delta={},levels={};
  for(const key of Object.keys(WEAPONS)){
   const ref=await render(key,true),current=await render(key);
   levels[key]=await burst(key);
   delta[key]=Number((10*Math.log10(current.first/ref.first)).toFixed(1));
  }
  const combined=await render('sniper',false,12);
  return {delta,peak:combined.peak,levels};
 },base);
 console.log('Sound comparison (legacy delta, peak, 45ms burst levels)',JSON.stringify(metrics));
 assert.ok(Object.values(metrics.delta).every(db=>db>1));
 assert.ok(metrics.peak<.94&&metrics.peak>.7);
 for(const [key,l] of Object.entries(metrics.levels)){
  assert.ok(l.first>-19&&l.spread<.2,key+' '+JSON.stringify(l));
 }

 async function load(path){
  await page.goto(base+path);
  await page.waitForFunction(()=>window.breachDiagnostics?.().armory);
  await page.evaluate(()=>{
   window.sounds=[];
   const start=AudioBufferSourceNode.prototype.start;
   AudioBufferSourceNode.prototype.start=function(...args){
    if(this.buffer?.sampleRate===32000&&this.buffer.duration>.05&&this.playbackRate.value===1)
     window.sounds.push(this.buffer.numberOfChannels);
    return start.apply(this,args);
   };
  });
 }
 const read=()=>page.evaluate(()=>window.sounds.splice(0));
 const step=n=>page.evaluate(n=>window.stepGame(n),n);
 const adjust=(id,value)=>page.$eval('#'+id,(el,v)=>{el.value=v;el.dispatchEvent(new Event('input'));},value);
 await load('?qa=sound#sound');
 await snap('sound-spectre');
 assert.equal(await page.$eval('#armTitle',e=>e.textContent),'SPECTRE');
 assert.deepEqual(await read(),[]);
 await page.click('#armListen');assert.deepEqual(await read(),[2]);
 await page.click('[data-gear="nival"]');await page.click('#armListen');
 assert.deepEqual(await read(),[2]);
 await page.click('#armFire');await step(4);assert.deepEqual(await read(),[2]);
 await page.click('#armPause');await step(3);assert.deepEqual(await read(),[]);
 await page.click('#armReset');
 await page.click('[data-gear="crown"]');await page.click('#armListen');assert.deepEqual(await read(),[2]);
 await page.click('#armAction');await step(13);
 assert.equal(await page.evaluate(()=>window.breachDiagnostics().motion.casings),6);
 await step(8);assert.deepEqual(await read(),[]);
 await page.click('#armBack');await page.click('#settingsBtn');
 assert.equal(await page.$('#brassVolume'),null);await adjust('shotVolume',0);
 await snap('sound-mixer');await page.click('#closeSettings');
 await page.setViewport({width:1024,height:600});
 await load('BREACH.html?qa=sound#sound');await snap('sound-compact');
 await page.click('#armListen');assert.deepEqual(await read(),[]);
 await page.click('#armBack');await page.click('#settingsBtn');
 await adjust('volume',0);await adjust('shotVolume',1);
 await page.click('#closeSettings');await page.click('#openArmory');await page.click('#armListen');
 assert.deepEqual(await read(),[]);await page.click('#armBack');
 await page.click('#settingsBtn');await adjust('volume',.6);
 await page.click('#closeSettings');await page.click('#openRange');
 await page.select('#rangeGear','sniper');await page.select('#rangeControl','cursor');
 await page.click('#rangeGo');await step(17);
 await page.mouse.click(400,311);await step(2);
 assert.deepEqual(await read(),[2]);
 assert.equal(await page.evaluate(()=>window.breachDiagnostics().practice.casings),1);
 await step(14);assert.deepEqual(await read(),[]);
 await page.keyboard.press('Escape');await page.click('#rangeExit');
 await page.click('[data-mode="dm"]');await page.click('#deploy');await step(3);
 await read();await page.mouse.down();
 assert.deepEqual(await read(),[2],'first local sound starts on the accepted input');
 await step(4);await page.mouse.up();
 assert.deepEqual(await read(),[2,2,2],'one sound for each subsequent shot');
 await page.keyboard.press('Escape');await page.waitForSelector('#pause',{visible:true});await page.click('#quit');
 await page.evaluate(old=>old===null?localStorage.removeItem('breach-settings'):localStorage.setItem('breach-settings',old),before);
 await page.setViewport({width:1280,height:720});
}
