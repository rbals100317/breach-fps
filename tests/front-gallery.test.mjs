import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import * as T from '../dist/vendor/three.module.js';
import {FRONT,FrontMatch} from '../dist/front-match.js';
import {Saltwind} from '../dist/saltwind.js';
import {SaltMesh,SaltStream,saltRide,saltTiles,saltMoving} from '../dist/front-art.js';
import {saltBake,saltDisplayMesh} from '../dist/front-studio.js';
import {saltCases,saltRelay} from '../dist/front-outfit.js';
import {saltQuays} from '../dist/front-harbour.js';
import {saltGrove,saltVerge} from '../dist/front-grove.js';
import {saltGrain} from '../dist/front-surface.js';
import {SaltRaster} from '../dist/front-software.js';
import {saltRemains} from '../dist/front-ruins.js';
import {saltTour,saltTourCamera} from '../dist/front-tour.js';
import {saltTabs,saltDesk,saltTurntable} from '../dist/front-desk.js';
import {PRINTS} from '../dist/skins.js';
import {gloveStyles} from '../dist/textiles.js';

const map=new Saltwind();
function art(batch){
  assert.ok(batch.xyz.every(Number.isFinite));
  assert.equal(batch.xyz.length,batch.rgb.length*3);
  assert.equal(batch.xyz.length%9,0);
  if(batch.uv)assert.equal(batch.uv.length,batch.xyz.length*2/3);
  return batch.xyz.length/9;
}
test('Local detail has bounded cost, four distinct vehicles and a cheaper distant silhouette',()=>{
  const counts=new Set();
  for(const [type,v] of Object.entries(FRONT.rides)){
    const prop={...v,type,team:0,x:0,y:0,z:0,yaw:.34,speed:0,odometer:4,arcAt:0};
    const a=new SaltMesh(),b=new SaltMesh();
    saltRide(a,prop,true,1,map);saltRide(b,prop,false,1,map);
    const n=art(a.pack());counts.add(n);
    assert.ok(n<4000&&art(b.pack())<n*.37,type+' '+n);
    const mesh=saltDisplayMesh(T,a.pack());
    assert.ok(mesh.geometry.attributes.normal.array.every(Number.isFinite));
    mesh.geometry.dispose();mesh.material.dispose();
  }
  assert.equal(counts.size,4);
  for(const emit of [(m,k)=>saltCases(m,true,0xffaa00,k,0),(m,k)=>saltCases(m,false,0x99dd00,k,0),(m,k)=>saltRelay(m,0x80eeee,k)]){
    const a=new SaltMesh(),b=new SaltMesh();emit(a,true);emit(b,false);
    assert.ok(art(a.pack())>art(b.pack()));
  }
});

test('Moving box culling has no effect on a subsequent WebGL stream or simulation',()=>{
  const g=new FrontMatch(map,{spawn:1,ride:'foot'}),s=new SaltStream();
  const p=g.player,cam={x:p.x,y:p.y+1.65,z:p.z,yaw:0,pitch:0,aspect:1.78,fov:1.03};
  const pose=g.cars.map(c=>[c.x,c.y,c.z,c.hp]);
  const original=saltMoving(g,cam,false,s).xyz.slice();
  assert.ok(art(saltMoving(g,cam,true,s))<original.length/9);
  assert.deepEqual(saltMoving(g,cam,false,s).xyz,original);
  assert.deepEqual(pose,g.cars.map(c=>[c.x,c.y,c.z,c.hp]));
  assert.equal(g.tick,0);
});

test('Canopy masks stay in their own cells, and quays stay on the water',()=>{
  const m=new SaltMesh();
  for(let i=0;i<100;i++)saltGrove(m,25,-52,13,2,i/100,true);
  const b=m.pack();art(b);
  for(let i=0;i<b.uv.length;i+=2){
    const x=b.uv[i],y=b.uv[i+1];if(!x)continue;
    assert.ok(x<2048&&y>1536&&y<2048);
    assert.ok(y<1792||x<1536);
  }
  for(const x of [-50,50])for(let z=-550;z<600;z+=100){
    const batch=saltQuays({x,z},SaltMesh);
    assert.ok(art(batch)>30);
    for(let i=0;i<batch.xyz.length;i+=3){
      if(Math.abs(batch.xyz[i])>48)continue;
      assert.ok(map.wet(batch.xyz[i],batch.xyz[i+2]));
    }
  }
  const tile={x:150,z:50,index:105};
  assert.deepEqual(saltVerge(map,tile,SaltMesh),saltVerge(map,tile,SaltMesh));
  const grain=saltGrain();
  assert.equal(grain.byteLength,65536);assert.deepEqual(grain,saltGrain());
  assert.ok(grain.every(x=>Math.abs(x)<30));
});

test('Partial collapse clips the old facade in place and removes it on full collapse',()=>{
  const b=map.blocks.find(b=>b.type==='hall'&&b.area===1&&b.w===13);
  const g=new FrontMatch(map,{spawn:0,ride:'foot'}),view=new SaltMesh();
  try{
    g.fracture(b,b.x,b.z,g.player,'arc');
    saltRemains(view,map,b,true);
    const damaged=view.pack();art(damaged);
    assert.ok(damaged.uv?.length);
    let clipped=0;
    for(let j=0;j<damaged.uv.length;j+=12){
      if(!damaged.uv[j])continue;
      const u=damaged.uv[j];
      assert.equal(u>>9,damaged.uv[j+2]>>9);
      if(Math.abs(damaged.uv[j+2]-u)<470)clipped++;
    }
    assert.ok(clipped>=4);
    const p=b.parts[0];map.breakAt(p,p.x,p.z);
    const debris=new SaltMesh();saltRemains(debris,map,b,true);
    assert.equal(debris.pack().uv,undefined);
  }finally{map.restore();}
});

function canvas(){
  const c={width:0,height:0};
  const ctx={
    createImageData(w,h){return {width:w,height:h,data:new Uint8ClampedArray(w*h*4)};},
    putImageData(img){c.image=img;},clearRect(){},drawImage(){}
  };
  c.getContext=()=>ctx;return c;
}
test('A transparent leaf writes neither depth nor colour over a distant surface',()=>{
  const r=new SaltRaster(canvas());
  r.begin(24,24,{x:0,y:0,z:0,yaw:0,pitch:0,fov:1});
  r.aw=1;r.atlas=new Uint32Array(1537);
  const face=(z,mask)=>r.triangle([-.4,-.4,z,0,1536],[.4,-.4,z,0,1536],[0,.4,z,0,1536],255,111,55,mask);
  face(2,0);
  const i=12*24+12,behind=r.pixels[i];
  face(1,2);assert.equal(r.depth[i],.5);assert.equal(r.pixels[i],behind);
  r.atlas[1536]=0xff2200ff;
  face(1,2);assert.equal(r.depth[i],1);assert.notEqual(r.pixels[i],behind);
});

test('Software poses respect decal alpha, invisible meshes and equipment paint',()=>{
  const previous=globalThis.document;
  globalThis.document={createElement:canvas};
  try{
    const group=new T.Group();
    const plane=new T.Mesh(new T.PlaneGeometry(1,.6),new T.MeshStandardMaterial({color:0x17323e,metalness:.63}));
    plane.position.z=-1.5;group.add(plane);
    const label=new T.Mesh(new T.PlaneGeometry(.89,.5),new T.MeshBasicMaterial({transparent:true,opacity:.79}));
    const mask=(r,g,b,a)=>({image:{width:1,height:1,getContext(){return {getImageData:()=>({data:[r,g,b,a]})};}}});
    label.position.z=-1.49;group.add(label);
    const center=options=>{
      const img=saltBake(T,group,144,96,options).out.image;
      return Array.from(img.data.slice(4*(144*48+72),4*(144*48+73)));
    };
    label.material.visible=false;
    const original=center();assert.equal(original[3],255);
    label.material.map=mask(255,255,255,0);label.material.visible=true;
    assert.deepEqual(center(),original);
    label.material.map=mask(255,244,170,255);
    assert.ok(center()[0]>original[0]+70);
    label.visible=false;
    const ink=[0x123456,0xec3214,0xffffff,0xffeebb].map(x=>new T.Color(x));
    const painted=center({paint:{map:mask(255,0,0,255),inks:ink,transform:new T.Vector4(0,1,1,0)}});
    assert.ok(painted[0]>painted[2]);
    assert.deepEqual(center(),original);
  }finally{globalThis.document=previous;}
});

test('Deployment and pause tabs have complete relationships and keyboard navigation',()=>{
  for(const name of ['index.html','BREACH.html']){
    const html=fs.readFileSync(new URL('../dist/'+name,import.meta.url),'utf8').split('<script>')[0];
    const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(x=>x[1]);
    const tabs=[...html.matchAll(/id="(fr(?:Nav|Sub)\d)" role="tab" aria-controls="([^"]+)"/g)];
    assert.equal(tabs.length,8);
    for(const [,id,panel] of tabs){
      assert.equal(ids.filter(x=>x===panel).length,1);
      assert.ok(html.includes('aria-labelledby="'+id+'"'));
    }
    for(const id of ['frontPlay','frConfig','frWorn','frontChart','frPrint','frGlove','frModel'])assert.equal(ids.filter(x=>x===id).length,1);
  }
  const nodes={},el=key=>nodes[key]??={setAttribute(k,v){this[k]=v;},focus(){this.focused=true;}};
  const panels=['a','b','c','d'];
  const show=saltTabs(el,'t',panels);show(0);
  for(const [idx,key,target] of [[0,'ArrowLeft',3],[3,'ArrowRight',0],[0,'End',3],[3,'Home',0]]){
    let prevented=false;
    el('t'+idx).onkeydown({key,preventDefault(){prevented=true;}});
    assert.ok(prevented&&el('t'+target).focused);
    assert.equal(el('t'+target).tabIndex,0);
    assert.equal(panels.filter(id=>!el(id).hidden).length,1);
    assert.equal(el(panels[target]).hidden,false);
  }
});

test('The gallery skips stale requests, keeps selections and shares the live settings panel',()=>{
  const ns={},queue=[],draws=[],before=[globalThis.Option,globalThis.requestAnimationFrame];
  globalThis.Option=class {constructor(name,value){this.name=name;this.value=value;}};
  globalThis.requestAnimationFrame=fn=>queue.push(fn);
  const el=id=>ns[id]??=Object.assign(canvas(),{dataset:{},options:[],setAttribute(k,v){this[k]=v;},focus(){},
    add(entry){this.options.push(entry);},append(child){child.parent=this;}});
  try{
    const desk=saltDesk(el,()=>({site:{name:'관측소',code:'B',id:1},ride:'carrier',vehicle:FRONT.rides.carrier,
      level:'hard',gear:['ar','pistol','pack','pulse'],labels:['AR','PI','의료 가방','펄스']}),
      (...args)=>draws.push(args)&&null,()=>({glove:'charcoal',print:'stock-0'}));
    desk.update();desk.choose(1);desk.choose(2);desk.inspect(2);
    while(queue.length)queue.shift()();
    assert.deepEqual(draws,[['pack',false,false]]);
    assert.equal(el('frPrint').options.length,PRINTS.reduce((n,p)=>n+Math.max(1,p.dyes.length),0));
    assert.equal(el('frGlove').options.length,gloveStyles.length);
    assert.equal(el('frLevel').textContent,'어려움');
    desk.inspect(0);el('frWorn').onclick();queue.at(-1)();
    assert.deepEqual(draws.at(-1),['ar',false,true]);
    desk.dialog(true);assert.equal(el('frConfig').parent,el('frMenuSettings'));
    desk.dialog(false);assert.equal(el('frConfig').parent,el('frHost'));
    assert.equal(desk.page,2);
  }finally{[globalThis.Option,globalThis.requestAnimationFrame]=before;}
});

test('Shared gear is isolated from the deployment summary, including turntable and finish controls',()=>{
  const ns={},draws=[],finishes=[],before=[globalThis.Option,globalThis.requestAnimationFrame];
  globalThis.Option=class{};
  globalThis.requestAnimationFrame=fn=>fn();
  const el=id=>ns[id]??=Object.assign(canvas(),{dataset:{},setAttribute(k,v){this[k]=v;},focus(){},add(){}});
  const gear=['ar','pistol','pack','mine','orb','arc','c4'];
  try{
    const desk=saltDesk(el,()=>({site:{id:1,name:'B',code:'B'},gear,labels:gear,level:'normal'}),
      (code)=>{draws.push(code);},code=>{finishes.push(code);return {print:'stock-0',glove:'charcoal'};});
    desk.choose(2);
    for(const [slot,code] of [[0,'lark'],[1,'flint'],[6,'dynamite']]){
      let applied=0;
      desk.inspect(slot,{code,label:code,apply(){applied++;}});
      desk.update();
      assert.equal(el('frLoad').textContent,'ar  /  pistol');
      assert.equal(el('frCaption').textContent,code);
      assert.equal(el('frEquipShared').hidden,false);
      if(slot!==6){
        el('frPrint').onchange();assert.equal(finishes.at(-1),code);
        el('frWorn').onclick();assert.equal(draws.at(-1),code);
      }
      el('frExpand').onclick();assert.equal(el('frStudioName').textContent,code);
      assert.equal(draws.at(-1),code);el('frStudioExit').onclick();
      assert.equal(applied,0);el('frEquipShared').onclick();assert.equal(applied,1);
      desk.choose(1);desk.choose(2);
      assert.equal(el('frEquipShared').hidden,true);
      assert.equal(draws.at(-1),gear[slot]);
    }
  }finally{[globalThis.Option,globalThis.requestAnimationFrame]=before;}
});

test('Tour frames all seven objectives without advancing the match or changing deployment',()=>{
  const game=new FrontMatch(map,{spawn:1,ride:'scout'}),view={motion:true};
  saltTiles(map);
  const ns={},el=id=>ns[id]??={dataset:{},setAttribute(k,v){this[k]=v;},
    focus(){this.focused=true;},setPointerCapture(i){this.capture=i;}};
  let open=0,draws=0;
  const tour=saltTour(el,view,()=>game,()=>open++,()=>open--,()=>draws++);
  const key=code=>tour.key({code,preventDefault(){}});
  const saved=JSON.stringify([game.tick,game.time,game.zones,game.spawnId,game.ride]);
  el('frFlyover').onclick();
  assert.equal(open,1);assert.equal(view.tour,3);
  for(let i=0;i<7;i++){
    key('Digit'+(i+1));
    assert.equal(el('frTourName').textContent,game.zones[i].name);
    assert.equal(el('frZone'+i)['aria-pressed'],'true');
    for(const [zoom,limit] of [['In',.58],['Out',1.57]]){
      for(let j=0;j<10;j++)el('frZoom'+zoom).onclick();
      assert.equal(view.distance,limit);
      const cam=saltTourCamera(game,view);
      assert.ok([cam.x,cam.y,cam.z,cam.yaw,cam.pitch,cam.fov].every(Number.isFinite));
      assert.ok(cam.y>map.height(cam.x,cam.z));
    }
  }
  key('ArrowRight');assert.equal(view.tour,0);
  key('ArrowLeft');assert.equal(view.tour,6);
  const stage=el('frOrbit'),e={button:0,pointerId:3,clientX:18,clientY:24};
  stage.onpointerdown(e);stage.onpointermove({...e,clientX:90,clientY:100});
  assert.ok(view.turn>0&&view.lift>0&&view.touched);
  stage.onpointerup();el('frRecenter').onclick();
  assert.equal(view.turn,0);assert.equal(view.distance,1);
  key('Escape');
  assert.equal(open,0);assert.equal(view.tour,-1);
  assert.ok(el('frontTour').hidden&&el('frFlyover').focused&&draws>7);
  assert.equal(JSON.stringify([game.tick,game.time,game.zones,game.spawnId,game.ride]),saved);
});

test('Studio zoom keeps pointer focus, pans within bounds and leaves browser shortcuts intact',()=>{
  const saved=globalThis.requestAnimationFrame,queue=[],nodes={},renders=[];
  globalThis.requestAnimationFrame=fn=>queue.push(fn);
  const el=id=>nodes[id]??=Object.assign(canvas(),{focus(){},setAttribute(k,v){this[k]=v;},
    getBoundingClientRect(){return {width:1024,height:566,left:0,top:0};},setPointerCapture(){}});
  const spin=saltTurntable(el,(...args)=>{renders.push(args);return {width:1024,height:566};},()=>({code:'bust2',reverse:false,name:'Crew'}));
  const frame=()=>{assert.equal(queue.length,1);queue.shift()();return renders.at(-1).at(-1);};
  try{
    el('frExpand').onclick();frame();
    const c=el('frSpin');
    let blocked=0;
    const event={deltaY:-1,clientX:768,clientY:283,preventDefault(){blocked++;}};
    c.onwheel({...event,ctrlKey:true});spin.key({code:'Equal',metaKey:true,preventDefault(){blocked++;}});
    assert.equal(blocked,0);assert.equal(queue.length,0);
    c.onwheel(event);assert.equal(blocked,1);
    assert.deepEqual(frame(),{zoom:1.25,x:-.0625,y:0});
    for(let i=0;i<32;i++)el('frSpinIn').onclick();
    assert.equal(frame().zoom,3);assert.equal(el('frMagnification').textContent,'300%');
    const p={clientX:214,clientY:222,button:0,pointerId:42};
    el('frSpinPan').onclick();c.onpointerdown(p);c.onpointermove({...p,clientX:9000,clientY:-1000});
    assert.deepEqual(frame(),{zoom:3,x:1,y:-1});assert.equal(renders.at(-1)[5],true);
    c.onpointercancel(p);frame();assert.equal(renders.at(-1)[5],false);
    c.ondblclick();assert.equal(frame(),false);assert.equal(el('frMagnification').textContent,'100%');
    assert.equal(el('frSpinPan')['aria-pressed'],'false');
    spin.close();assert.equal(spin.open,false);
  }finally{globalThis.requestAnimationFrame=saved;}
});

test('Full size studio wraps a full turn, coalesces drag, restores sharpness and leaves the loadout alone',()=>{
  const saved=globalThis.requestAnimationFrame,queue=[],nodes={},renders=[];
  globalThis.requestAnimationFrame=fn=>queue.push(fn);
  const el=id=>nodes[id]??=Object.assign(canvas(),{focus(){this.focused=true;},setAttribute(k,v){this[k]=v;},
    getBoundingClientRect(){return {width:960};},setPointerCapture(){}});
  const selected=Object.freeze({code:'carrier',reverse:true,name:'Transport'});
  const spin=saltTurntable(el,(...args)=>{renders.push(args);return {width:1024,height:566};},()=>selected);
  const key=code=>spin.key({code,preventDefault(){}});
  const frame=()=>{assert.equal(queue.length,1);queue.shift()();};
  try{
    el('frExpand').onclick();frame();
    assert.ok(spin.open&&el('frontIntro').inert);
    for(let i=0;i<25;i++)key('ArrowLeft');
    frame();assert.equal(el('frDegrees').textContent,'345°');
    const c=el('frSpin');
    const p={button:0,pointerId:4,clientX:120,clientY:160};
    c.onpointerdown(p);
    for(let x=120;x<=240;x+=4)c.onpointermove({...p,clientX:x,clientY:725});
    frame();assert.deepEqual(renders.at(-1),['carrier',true,false,2,3,true]);
    c.onpointerup(p);c.onlostpointercapture(p);frame();
    assert.deepEqual(renders.at(-1),['carrier',true,false,2,3,false]);
    key('Home');frame();assert.deepEqual(renders.at(-1),['carrier',true,false,0,0,false]);
    key('ArrowUp');key('Escape');frame();
    assert.equal(renders.length,5);
    assert.ok(!spin.open&&!el('frontIntro').inert&&el('frExpand').focused);
  }finally{globalThis.requestAnimationFrame=saved;}
});
