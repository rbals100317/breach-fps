// Optional GitHub Actions smoke test. Render fixed camera positions for art review.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import assert from 'node:assert/strict';
const host=spawn(process.execPath,['server.mjs']);
await once(host.stdout,'data');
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
  const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.autoClear=false;
  r.setSize(innerWidth,innerHeight);document.body.replaceChildren(r.domElement);
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(62,innerWidth/innerHeight,.05,270);
  cam.rotation.order='YXZ';let env,last;
  window.preview=(name,view)=>{let map=LEVELS[name];
   if(name!==last){env?.dispose();env=createEnvironment(T,scene,map,r);env.configure('high');last=name;}
   let [x,y,z,a,b,c,f]=view||map.preview;
   cam.fov=f;cam.position.set(x,y,z);cam.lookAt(a,b,c);cam.updateProjectionMatrix();env.render(cam,2.1);
   return [r.info.render.calls,r.info.render.triangles,r.info.memory,r.domElement.toDataURL('image/jpeg',.9).split(',')[1]];
  };
 },base);
 for(const id of ['solara','akari','port']){
  for(const [label,view] of [['vista',null],['start',[-4.4,1.64,29,-4.4,1.64,0,75]],['street',[1,1.64,12,-4,1.64,-12,75]]]){
   const [calls,triangles,mem,frame]=await page.evaluate((id,view)=>window.preview(id,view),id,view);
   console.log(id,label,calls,triangles,mem);
   fs.writeFileSync('frames/'+id+'-'+label+'.jpg',Buffer.from(frame,'base64'));
   assert.ok(calls<100&&triangles>2000);
  }
 }
 assert.equal(errors.length,0);
}finally{
 await browser?.close();host.kill();
}

