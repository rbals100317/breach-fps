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
      await checkCrew(page);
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
    if(cpu){
      // Sample actual displayed intervals while moving. Timing depends on the
      // runner, so assert forward progress and pixel limits, not a fixed FPS.
      await page.keyboard.down('w');
      const timing=await page.evaluate(async()=>{
        const read=window.breachDiagnostics,first=read(),samples=[];
        let previous=await new Promise(requestAnimationFrame),minScale=1;
        for(let i=0;i<180;i++){
          const now=await new Promise(requestAnimationFrame),g=read();
          if(g.renderScale<.8||g.renderScale>1||g.metrics.width*g.metrics.height>191000)
            throw Error('Low mode outside its pixel budget');
          minScale=Math.min(minScale,g.renderScale);
          samples.push(now-previous);previous=now;
        }
        samples.sort((a,b)=>a-b);
        const last=read();
        return {frames:last.frames-first.frames,seconds:last.seconds-first.seconds,
          medianMs:samples[89],p95Ms:samples[170],minScale};
      });
      await page.keyboard.up('w');
      console.log('LOW FRAME SAMPLE',JSON.stringify(timing));
      assert.ok(timing.frames>=175&&timing.seconds>0&&timing.p95Ms>0);
    }
    await page.keyboard.press('p');
    await page.waitForFunction(()=>window.breachDiagnostics().state==='pause');
    await page.close();
  }
  await checkControls(browser);
  await checkStandalone(browser);
  await checkLighting(browser);
  await checkBlastFrames(browser);
  await checkFrontAudio(browser);
  assert.deepEqual(errors,[]);
  console.log('Browser and shader checks passed');
}finally{
  await browser?.close();host.kill();
}
// Exercise the actual single-file build without the HTTP server, module
// imports, a prior lobby or network access. Carry one real round over reload.
async function checkStandalone(browser){
  const context=await browser.createBrowserContext();
  try{
    const page=await context.newPage();
    page.setDefaultTimeout(60000);
    page.on('dialog',dialog=>dialog.accept());
    page.on('pageerror',e=>{errors.push(String(e));console.error(String(e));});
    await page.setViewport({width:1104,height:680});
    const state=()=>page.evaluate(()=>window.breachDiagnostics());
    const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('breach-front-1')));
    const path=new URL('../dist/BREACH.html?map=saltwind&render=cpu&tab=gear&item=lark',import.meta.url);
    await page.goto(path.href);
    await page.waitForSelector('#frEquipShared',{visible:true});
    assert.equal((await state()).primary,'ar');
    assert.equal(await page.$eval('#frCaption',el=>el.textContent),'LARK-17');
    await page.click('#frontGuide');
    await page.click('#frSub2');
    await page.select('#frontQuality','low');await page.select('#frEffects','cinema');
    assert.equal((await saved()).weapon,'ar','preview leaked through a settings save');
    await page.click('#frontResume');
    await page.click('#frEquipShared');
    assert.equal((await saved()).weapon,'lark');
    assert.equal(await page.$eval('#frEquipShared',el=>el.hidden),true);
    await page.click('#frNav1');
    await page.click('[data-ride="carrier"]');
    await page.click('[data-scheme="pulse"]');
    await page.click('#frontPlay');
    await page.waitForFunction(()=>window.breachDiagnostics().seconds>1);
    await page.keyboard.press('p');
    await page.waitForSelector('#frontLeave',{visible:true});
    const before=await state();
    assert.equal(before.ride,'carrier');assert.equal(before.livery,'pulse');
    await page.reload();
    await page.waitForSelector('#frRecover',{visible:true});
    await page.click('#frRecover');
    await page.waitForFunction(t=>window.breachDiagnostics().seconds>t,{},before.seconds);
    const after=await state();
    for(const key of ['field','primary','ride','livery','actors','bots','spawnId','renderer']){
      assert.equal(after[key],before[key],key);
    }
    assert.equal(after.state,'play');assert.equal(after.actors,128);
    assert.equal(await page.evaluate(()=>localStorage.getItem('breach-resume-75')),null);
    await page.keyboard.press('p');
    await page.waitForSelector('#frontLeave',{visible:true});await page.click('#frontLeave');
    assert.equal((await state()).state,'intro');
    console.log('OFFLINE CHECK passed: shared preview, settings, launch, reload, resume, lobby',before.seconds,after.seconds);
  }finally{await context.close();}
}

// Cross real page loads without the per-scene fixture resetting preferences.
async function checkControls(browser){
  const page=await browser.newPage();
  page.setDefaultTimeout(60000);
  page.on('pageerror',e=>{errors.push(String(e));console.error(String(e));});
  page.on('dialog',d=>d.accept());
  await page.setViewport({width:1104,height:680});
  const origin='http://127.0.0.1:4173/';
  const state=()=>page.evaluate(()=>window.breachDiagnostics());
  const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('breach-front-1')));
  const ready=()=>page.waitForFunction(()=>window.breachDiagnostics?.().frames>0);
  async function navigate(selector){
    await Promise.all([page.waitForNavigation(),page.click(selector)]);
    await ready();
  }
  async function slider(selector,value){
    await page.$eval(selector,(el,v)=>{
      el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));el.focus();
    },value);
  }
  await page.goto(origin+'front.css');
  await page.evaluate(()=>{
    localStorage.setItem('breach-front-1',JSON.stringify({field:'ashfall',spawn:0,ride:'foot',quality:'low'}));
    localStorage.setItem('breach-settings',JSON.stringify({stepVolume:.35,shotVolume:.5,spatial:'stereo'}));
  });
  await page.goto(origin+'?mode=frontline&render=cpu&tab=settings');
  await ready();
  assert.equal((await state()).mix.stepVolume,.35);
  await page.focus('[data-tune="image"]');
  await page.keyboard.press('ArrowRight');
  await page.waitForSelector('#frStepVolume',{visible:true});
  await slider('#frStepVolume',.25);
  await page.keyboard.press('Enter');
  assert.equal((await state()).state,'intro');
  await slider('#frShotVolume',.7);
  await slider('#frBlastVolume',.3);await slider('#frAmbience',.2);
  await page.click('[data-tune="move"]');await page.select('#frRunMode','auto');
  await slider('#frontVol',.4);
  const mix={volume:.4,stepVolume:.25,shotVolume:.7,spatial:'stereo'};
  await page.click('[data-tune="image"]');
  await page.click('#frDefaults');
  assert.deepEqual((await state()).mix,mix);
  await page.select('#frontQuality','low');await page.select('#frEffects','cinema');
  await page.click('#frNav0');
  await navigate('[data-battle="saltwind"]');
  assert.equal((await state()).field,'saltwind');
  await page.click('#frontSites [data-site="2"]');
  await page.click('#frNav1');
  await page.click('[data-ride="medic"]');
  await page.click('#frNav0');
  await navigate('[data-battle="mirage"]');
  await navigate('[data-role="defend"]');
  assert.equal((await read()).mirageRole,'defend');
  assert.equal((await state()).siege.role,'defend');
  await navigate('[data-battle="ashfall"]');
  assert.equal(new URL(page.url()).searchParams.has('role'),false);
  assert.deepEqual((await read()).saltwind,{spawn:2,ride:'medic'});
  assert.deepEqual((await read()).ashfall,{spawn:0,ride:'foot'});
  const profile=await state();
  assert.ok(profile.autoRun);assert.equal(profile.effectMode,'cinema');
  assert.equal(profile.blastVolume,.3);assert.equal(profile.ambience,.2);
  assert.equal(await page.$eval('#frontSites [aria-pressed="true"]',b=>b.dataset.site),'0');
  assert.equal(await page.$eval('#frontFleet [aria-pressed="true"]',b=>b.dataset.ride),'foot');
  assert.deepEqual((await state()).mix,mix);
  await page.click('#frontPlay');
  await page.waitForFunction(()=>window.breachDiagnostics().seconds>.16);
  if(await page.evaluate(()=>!!document.pointerLockElement))await page.keyboard.press('v');
  await page.waitForSelector('#frontHint',{visible:true});
  const before=await state();
  await page.mouse.move(510,335);
  await page.mouse.down({button:'middle'});
  await page.mouse.move(591,353,{steps:4});
  await page.mouse.up({button:'middle'});
  await page.waitForFunction(t=>window.breachDiagnostics().seconds>t+.12,{},before.seconds);
  const after=await state();
  assert.ok(Math.abs(after.travel.yaw-before.travel.yaw)>.05,'free look did not turn');
  assert.equal(after.ammo,before.ammo);assert.equal(after.ads,false);
  assert.equal(await page.evaluate(()=>!!document.pointerLockElement),false);
  await page.keyboard.down('Tab');
  assert.ok((await state()).scoreboard);
  assert.equal(await page.$eval('#frontHint',el=>el.hidden),true);
  await page.keyboard.up('Tab');
  await page.waitForSelector('#frontHint',{visible:true});
  await page.keyboard.down('w');
  await page.waitForFunction(()=>window.breachDiagnostics().travel.speed>1);
  await page.waitForFunction(()=>window.breachDiagnostics().travel.running);
  await page.keyboard.down('Shift');
  await page.waitForFunction(()=>!window.breachDiagnostics().travel.running);
  await page.keyboard.up('Shift');
  await page.keyboard.press('j');assert.equal((await state()).minimal,true);
  await page.keyboard.press('j');assert.equal((await state()).minimal,false);
  await page.keyboard.press('p');
  await page.keyboard.up('w');
  await page.waitForSelector('#frSub2',{visible:true});
  await page.click('#frSub2');
  await page.click('[data-tune="audio"]');
  await page.focus('#frSpatial');
  await page.keyboard.press('b');
  await page.keyboard.press('p');
  assert.equal((await state()).state,'pause');
  await page.select('#frSpatial','headphones');
  await page.screenshot({path:'frames/pause-audio.jpg',quality:82});
  await page.click('#frDefaults');
  assert.deepEqual((await state()).mix,{volume:.6,stepVolume:.85,shotVolume:1,spatial:'headphones'});
  assert.equal((await read()).quality,'low');
  assert.equal((await state()).blastVolume,.85);assert.equal((await state()).ambience,.35);
  await slider('#frStepVolume',.15);
  const paused=(await state()).seconds;
  await page.click('#frontResume');
  await page.waitForFunction(t=>window.breachDiagnostics().seconds>t+.8,{},paused);
  assert.ok((await state()).travel.speed<.2,'movement latched during pause');
  await page.keyboard.press('p');
  await page.waitForSelector('#frontLeave',{visible:true});
  await page.click('#frontLeave');
  assert.equal((await state()).state,'intro');
  await navigate('[data-battle="mirage"]');
  assert.equal((await state()).siege.role,'defend');
  await Promise.all([page.waitForNavigation(),page.click('#frontIntro a[href="?mode=classic"]')]);
  await page.waitForSelector('#frontGate',{visible:true});
  await navigate('#frontGate');
  assert.equal((await state()).siege.role,'defend');
  assert.equal((await state()).mix.stepVolume,.15);
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('breach-settings')).stepVolume),.35);
  console.log('CONTROL CHECK passed: settings, free look, scoreboard, movement, pause, deployment, Mirage side, classic round trip');
  await page.close();
}

// Compare the actual composite at a fixed time and pose. Keep sky pixels
// out of the measurements so a panorama swap alone cannot pass the test.
async function checkLighting(browser){
  const page=await browser.newPage();
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',e=>{
    if(e.type()==='error'&&!e.text().includes('Failed to load resource'))errors.push(e.text());
  });
  await page.goto('http://127.0.0.1:4173/front.css');
  const {jpeg,rows}=await page.evaluate(async()=>{
    const {Saltwind}=await import('/saltwind.js'),{FrontMatch}=await import('/front-match.js');
    const {saltView}=await import('/front-view.js');
    const map=new Saltwind(),game=new FrontMatch(map,{seed:8170});
    const settings={light:'day',quality:'high'},view={scale:1,motion:0};
    const make=()=>document.createElement('canvas');
    const world=make(),sky=make(),sheet=make(),w=448,h=252;
    const graphics=saltView(map,world,sky,settings);
    if(!graphics.gpu)throw Error('Lighting review requires WebGL2');
    const cameras=[
      {x:-29,y:3,z:94,yaw:.74,pitch:-.09,fov:1.06,overview:true},
      {x:-44,y:map.height(-44,0)+2.4,z:0,yaw:0,pitch:-.14,fov:1.06,overview:true}
    ];
    sheet.width=w*2;sheet.height=h*4;
    const ctx=sheet.getContext('2d',{willReadFrequently:true}),rows=[];
    for(const light of ['day','cloud','moon','sunset']){
      settings.light=light;graphics.setLight(light);
      const row={light};
      for(const [i,cam] of cameras.entries()){
        graphics.render(game,cam,view,w,h);
        const x=i*w,y=rows.length*h;
        ctx.drawImage(sky,x,y);ctx.drawImage(world,x,y);
        const pixels=ctx.getImageData(x,y+168,w,84).data;
        if(!i){
          // The visible moon lies left of centre and the sun to the
          // right. Integrate each column to ignore single-pixel noise.
          const columns=new Float64Array(w);
          for(let k=0;k<pixels.length;k+=4)columns[(k/4)%w]+=pixels[k]+pixels[k+1]+pixels[k+2];
          const peak=Math.max(...columns);
          row.highlight=columns.indexOf(peak)/w;
          row.peak=Math.round(peak/(3*84));
        }
        let r=0,g=0,b=0;
        for(let k=0;k<pixels.length;k+=4){r+=pixels[k];g+=pixels[k+1];b+=pixels[k+2];}
        row[i?'road':'water']=[r,g,b].map(v=>Math.round(v/(w*84)));
      }
      rows.push(row);
    }
    return {jpeg:sheet.toDataURL('image/jpeg',.84).split(',')[1],rows};
  });
  await page.close();
  console.log('LIGHTING RGB',JSON.stringify(rows));
  fs.writeFileSync('frames/lighting.jpg',Buffer.from(jpeg,'base64'));
  assert.ok(rows[0].highlight>.5&&rows[2].highlight<.5&&rows[3].highlight>.5,'reflection follows disc');
  assert.ok(rows[1].peak<rows[0].peak,'overcast water suppresses direct sunlight');
  for(const field of ['road','water']){
    const [day,rain,moon,sunset]=rows.map(row=>row[field]);
    assert.ok(moon[2]>moon[0]&&moon[1]<day[1],field+' moonlight');
    assert.ok(rain[2]-rain[0]>sunset[2]-sunset[0],field+' rain vs sunset');
  }
}

// Compare the backlit outlines, ignoring team colour. Use the same preview
// controls a player uses, including the jump from bust to full figure.
async function checkCrew(page){
  const {jpeg,areas,deltas}=await page.evaluate(async()=>{
    const canvas=document.querySelector('#frModel'),ctx=canvas.getContext('2d');
    const sheet=document.createElement('canvas');
    sheet.width=1080;sheet.height=680;
    const g=sheet.getContext('2d'),masks=[],areas=[],deltas=[];
    g.fillStyle='#384959';g.fillRect(0,0,sheet.width,sheet.height);
    document.querySelector('#frWorn').click();
    document.querySelector('#frAngle').click();
    for(let i=0;i<6;i++){
      document.querySelector('#frMember'+i).click();
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())));
      const w=canvas.width,h=canvas.height,rgba=ctx.getImageData(0,0,w,h).data;
      const mask=new Uint8Array(w*h);
      let area=0;
      for(let j=0;j<mask.length;j++)area+=mask[j]=Number(rgba[j*4+3]>160);
      areas.push(area);
      for(const other of masks){
        let delta=0;
        for(let j=0;j<mask.length;j++)delta+=other[j]^mask[j];
        deltas.push(delta);
      }
      masks.push(mask);
      g.drawImage(canvas,(w-h)/2,0,h,h,360*(i%3),340*Math.floor(i/3),340,340);
    }
    return {jpeg:sheet.toDataURL('image/jpeg',.89).split(',')[1],areas,deltas};
  });
  fs.writeFileSync('frames/crew-outlines.jpg',Buffer.from(jpeg,'base64'));
  console.log('CREW MASKS',areas.join(','),'minimum difference',Math.min(...deltas));
  assert.ok(areas.every(n=>n>12000),'empty full-body preview');
  assert.ok(Math.min(...deltas)>300,'duplicate uniform outlines');
}
// Render the game mixer into two channels without a device or a microphone.
// Compare summed squared samples so the check is independent of UI volume.
async function checkFrontAudio(browser){
  const page=await browser.newPage();
  await page.goto('http://127.0.0.1:4173/front.css');
  const result=await page.evaluate(async()=>{
    const {frontAudio}=await import('/front-audio.js');
    async function render(kind,z,blocked=false,paused=false,extra={}){
      const ctx=new OfflineAudioContext(2,24000,32000);
      const settings={volume:.7,shotVolume:1,stepVolume:.85,spatial:'stereo',light:'cloud',...extra};
      const audio=frontAudio(settings,ctx);
      const p={id:0,x:0,y:0,z:0,yaw:0,alive:true,jump:0,move:0,step:1,hurt:-100,justLanded:-100};
      const at={...p,id:1,z};
      const map={near:()=>[],clear:()=>!blocked,roadDistance:()=>-1};
      const game={map,player:p,actors:[p],fx:[],events:[],time:1,distance:(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)};
      if(kind==='traffic'||kind==='parked'||kind==='pair'||kind==='convoy'){
        game.cars=Array.from({length:kind==='pair'?2:kind==='convoy'?60:1},(_,i)=>({
          ...at,id:i,z:z+i*.68,driver:at,hp:100,top:30,speed:kind==='parked'?0:19,type:'scout'
        }));
      }else if(kind==='land')p.justLanded=1;
      else if(kind==='slide'){p.slideLeft=.5;p.move=10;}
      else game.events.push({kind,who:at,other:at,value:1});
      if(kind==='land'){
        settings.stepVolume=0;audio.start('ar');audio.pause();
        settings.stepVolume=.85;
      }
      audio.start('ar');audio.update(game);
      if(paused)audio.pause();
      const out=await ctx.startRendering();
      return [0,1].map(i=>{
        let energy=0;
        for(const value of out.getChannelData(i))energy+=value*value;
        return +energy.toFixed(6);
      });
    }
    const data={};
    for(const kind of ['toss','board','exit','reload','bump','fall','burst','arc','pack','mine']){
      data[kind]=await render(kind,7);
    }
    data.mutedBlast=await render('burst',7,false,false,{blastVolume:0});
    data.mutedFall=await render('fall',7,false,false,{blastVolume:0});
    data.softBlast=await render('burst',7,false,false,{blastVolume:.2});
    data.rain=await render('parked',7,false,false,{ambience:.75});
    data.breeze=await render('parked',7,false,false,{ambience:.75,light:'day'});
    data.traffic=await render('traffic',7);data.parked=await render('parked',7);
    data.behindWall=await render('traffic',7,true);
    data.pair=await render('pair',7);data.convoy=await render('convoy',7);
    data.left=await render('toss',-7);data.blocked=await render('toss',7,true);
    data.paused=await render('toss',7,false,true);
    data.slide=await render('slide',0);data.land=await render('land',0);
    return data;
  });
  console.log('AUDIO CHECK',JSON.stringify(result));
  for(const [kind,[left,right]] of Object.entries(result)){
    assert.ok(Number.isFinite(left+right),kind);
    if(['paused','parked','mutedBlast','mutedFall'].includes(kind))assert.equal(left+right,0);
    else if(kind==='rain'||kind==='breeze')assert.ok(left>.01&&right>.01&&left!==right);
    else if(kind==='left')assert.ok(left>right*2,kind);
    else if(kind==='slide'||kind==='land')assert.ok(left+right>.01,kind);
    else assert.ok(right>left*2,kind);
  }
  assert.ok(result.softBlast[1]<result.burst[1]*.2);
  assert.notDeepEqual(result.rain,result.breeze);
  assert.ok(result.blocked[1]<result.toss[1]*.5);
  assert.ok(result.behindWall[1]<result.traffic[1]*.25);
  assert.deepEqual(result.pair,result.convoy);
  await page.close();
}

// Capture the actual render passes in front of the Saltwind bridge. A
// reused tile list must still redraw moving objects, visibility and light.
async function checkBlastFrames(browser){
  const page=await browser.newPage();
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',e=>{if(e.type()==='error'&&!e.text().includes('Failed to load resource'))errors.push(e.text());});
  try{
    await page.goto('http://127.0.0.1:4173/front.css');
    const {rows,jpeg}=await page.evaluate(async()=>{
      const {Saltwind}=await import('/saltwind.js'),{FrontMatch}=await import('/front-match.js');
      const {saltView}=await import('/front-view.js'),{saltHUD}=await import('/front-hud.js');
      const map=new Saltwind(),game=new FrontMatch(map,{ride:'foot',seed:8170});
      const make=()=>document.createElement('canvas');
      const world=make(),sky=make(),sheet=make(),hudLayer=make(),haze=make(),w=704,h=396;
      const settings={light:'sunset',quality:'high',dim:true};
      const view={...settings,scale:1,motion:.8,zoom:0,effects:'cinema',feed:[]};
      const graphics=saltView(map,world,sky,settings),hud=saltHUD(map,hudLayer,make(),haze);
      const x=-43,z=0,y=map.height(x,z);
      Object.assign(game.player,{x,y,z,yaw:0,pitch:-.065,fire:-100});
      const cam={x,y:y+2.1,z,yaw:0,pitch:-.06,fov:1.17};
      sheet.width=w*2;sheet.height=h*2;
      const pen=sheet.getContext('2d'),rows=[];
      // Restoring a pristine map is intentionally a no-op. Dig a real
      // unprotected patch so this frame also exercises cache invalidation.
      map.earth.dig({x:-26,z:0,y:map.height(-26,0)},'orb');
      if(map.earth.count!==1)throw Error('Expected one terrain edit before reset');
      game.fx.length=0;game.effect('burst',{x:-19,y:map.height(-19,2),z:2},2.58,{seed:34,large:true});
      for(const [i,t] of [.18,.55,.55,3].entries()){
        game.time=t;view.effects=i===2?'calm':'cinema';
        if(i===3){
          const before=map.revision;map.restore();
          if(map.revision===before||map.earth.count)throw Error('Terrain reset failed');
        }
        graphics.render(game,cam,view,w,h);hud.paint(game,cam,view,graphics,w,h);
        const u=i%2*w,v=(i>>1)*h;
        for(const layer of [sky,world,haze,hudLayer])if(!layer.hidden)pen.drawImage(layer,u,v,w,h);
        const m=graphics.metrics;
        rows.push({wave:m.wave,layers:m.plumes,rays:m.blastRays,reused:m.reused,smoke:!haze.hidden});
      }
      return {rows,jpeg:sheet.toDataURL('image/jpeg',.87).split(',')[1]};
    });
    fs.writeFileSync('frames/pressure.jpg',Buffer.from(jpeg,'base64'));
    assert.deepEqual(rows.map(r=>r.wave),[true,true,false,false]);
    assert.deepEqual(rows.map(r=>r.layers),[1,1,1,0]);
    assert.deepEqual(rows.map(r=>r.rays),[1,1,1,0]);
    assert.deepEqual(rows.map(r=>r.reused),[0,1,2,2]);
    assert.deepEqual(rows.map(r=>r.smoke),[true,true,true,false]);
    console.log('BLAST CHECK passed',JSON.stringify(rows));
  }finally{await page.close();}
}
