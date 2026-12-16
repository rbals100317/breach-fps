import {FRONT_LIVERIES} from '../dist/front-livery.js';
import {SaltMotion} from '../dist/front-motion.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from '../dist/vendor/three.module.js';
import {FRONT,FrontMatch} from '../dist/front-match.js';
import {MIRAGE_RIDES} from '../dist/mirage-siege.js';
import {SaltMesh,SaltStream,saltRide,saltMoving} from '../dist/front-art.js';
import {frontGroundEdit} from '../dist/front-earth.js';
import {SaltCast,stitchCloth} from '../dist/front-cast.js';
import {SaltRaster} from '../dist/front-software.js';
import {SaltShade,SaltContact} from '../dist/front-shadows.js';
import {SaltDeck} from '../dist/front-sight.js';
import {Mirage} from '../dist/mirage.js';
import {saltRotor,saltWindWorks,saltSurvey} from '../dist/front-harbour.js';
import {coachFinish,paintVehicleUV} from '../dist/front-coach.js';
import {CREW_CARDS} from '../dist/regalia.js';
import {modelFactory} from '../dist/actors.js';
import {frontEdition,FRONT_SERIES} from '../dist/front-kit.js';
import {saltBake} from '../dist/front-studio.js';

const fleet={...FRONT.rides,...MIRAGE_RIDES};
const flat={height:()=>0};
function vehicle(model,frame={}){
  const spec=fleet[model];
  return {...spec,type:spec.chassis||model,model,x:0,y:0,z:0,yaw:0,speed:0,team:0,odometer:0,arcAt:0,studio:true,...frame};
}
function complete(batch){
  const {xyz,rgb}=batch;
  assert.ok(xyz.length&&xyz.length%9===0&&xyz.every(Number.isFinite));
  assert.equal(rgb.length*3,xyz.length);
  return xyz.length/9;
}
test('Nine garage models scale from a distant silhouette through two near-detail tiers',()=>{
  const counts=new Set();
  for(const name of Object.keys(fleet)){
    const c=Object.freeze(vehicle(name));
    const sizes=[-1,0,1,2].map(level=>{
      const m=new SaltMesh();
      saltRide(m,c,level>=0,0,flat,level>=0,Math.max(0,level));
      return complete(m.pack());
    });
    counts.add(sizes[3]);
    assert.ok(sizes[0]<sizes[1]&&sizes[1]<sizes[2]&&sizes[2]<sizes[3],name+' '+sizes);
    assert.ok(sizes[3]<11000,name+' '+sizes[3]);
  }
  assert.equal(counts.size,9);
});
test('Paint stays fixed through world transforms and clears every retired vertex range',()=>{
  const m=new SaltStream(),uv=new T.BufferAttribute(new Int16Array(12288*6),2);
  m.paintRuns=[];
  function render(c){
    m.count=m.paintCount=0;
    saltRide(m,c,true,0,flat,true,2);
    const batch=m.pack();complete(batch);
    assert.ok(batch.paintCount>0);
    assert.equal(batch.paintRuns[0].start,0);
    assert.equal(batch.paintRuns[batch.paintCount-1].end,m.count*3);
    for(let i=1;i<batch.paintCount;i++)assert.equal(batch.paintRuns[i-1].end,batch.paintRuns[i].start);
    paintVehicleUV(batch,uv);
    assert.equal(uv.updateRanges.length,1);
    assert.ok(uv.array.subarray(m.count*6).every(n=>n===0));
    return uv.array.slice(0,m.count*6);
  }
  for(const name of Object.keys(fleet)){
    const u=render(vehicle(name));
    assert.ok(u.every(n=>n<0),name);
    const v=render(vehicle(name,{x:118.1,y:13.6,z:-58.3,yaw:1.291}));
    assert.equal(u.length,v.length);
    let delta=0;
    for(let i=0;i<u.length;i++)delta=Math.max(delta,Math.abs(u[i]-v[i]));
    assert.ok(delta<=1,name+' drifted by '+delta);
  }
  m.paintCount=0;paintVehicleUV(m.pack(),uv);
  assert.ok(uv.array.every(n=>n===0));
  paintVehicleUV(m.pack(),uv);assert.equal(uv.updateRanges.length,0);
});
test('Near-vehicle stream grows across multiple models without dropping earlier positions or colours',()=>{
  const m=new SaltStream();
  m.paintCount=0;m.paintRuns=[];
  saltRide(m,vehicle('atlas'),true,0,flat,true,2);
  const x=m.pack().xyz.slice(),ink=m.pack().rgb.slice();
  for(const [i,name] of Object.keys(fleet).entries())saltRide(m,vehicle(name,{x:i*11}),true,0,flat,true,2);
  assert.ok(complete(m.pack())>4*12288);
  assert.deepEqual(m.xyz.slice(0,x.length),x);
  assert.deepEqual(m.rgb.slice(0,ink.length),ink);
  const uv=new T.BufferAttribute(new Int16Array(m.count*6),2);
  paintVehicleUV(m.pack(),uv);
  assert.ok(uv.array.every(n=>n<0));
});

function stubCanvas(){
  const c={};
  c.getContext=()=>({fillRect(){},createRadialGradient:()=>({addColorStop(){}}),
    createImageData(w,h){return {width:w,height:h,data:new Uint8ClampedArray(4*w*h)};},
    putImageData(img){c.frame=img;}});
  return c;
}
test('All six outfits retain shared joint meshes through movement, crouching and pose resets',()=>{
  const before=globalThis.document;globalThis.document={createElement:stubCanvas};
  try{
    const kit=modelFactory(T,null,FRONT_SERIES,frontEdition);
    for(const [i,{id,slot,name}] of CREW_CARDS.entries()){
      const actors=[id,id+9].map(n=>{
        const extras=[],rig=kit.bot(n,i<3,extras);
        for(const m of extras)m.removeFromParent();
        return rig;
      });
      const poses=new Set();
      for(const [j,rig] of actors.entries()){
        for(let k=0;k<57;k++){
          const a={x:1,y:.14,z:-2,alive:k!==26,move:j?.21:1,yaw:.7,slot,crouch:k>14&&k<41,lastSeen:-1};
          rig.tick(a,1/30,k/30,null,()=>.14);
          rig.g.updateMatrixWorld(true);
          const head=rig.g.getObjectByName('Head');
          poses.add(head.matrixWorld.elements[13].toFixed(4));
        }
      }
      assert.ok(poses.size>20,name);
      for(const part of ['Head','Left sleeve','Right sleeve','Boot']){
        const [p,q]=actors.map(r=>r.g.getObjectByName(part));
        assert.notEqual(p,q);assert.equal(p.children[0].geometry,q.children[0].geometry);
      }
      let faces=0,draws=0;
      actors[0].g.traverseVisible(o=>{
        if(!o.isMesh||!o.material.visible)return;
        draws++;
        for(const key of ['position','normal','color']){
          const a=o.geometry.attributes[key];if(a)assert.ok(a.array.every(Number.isFinite));
        }
        faces+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;
      });
      assert.ok(faces>15000&&faces<21500&&draws<=13,name+' '+faces+' / '+draws);
    }
  }finally{globalThis.document=before;}
});

test('Model inspection zoom rasterizes a larger subject and panning off centre does not wrap across edges',()=>{
  const before=globalThis.document;globalThis.document={createElement:stubCanvas};
  const m=new T.Mesh(new T.SphereGeometry(.47,20,20),new T.MeshStandardMaterial({color:0x6699aa}));
  function shot(frame){
    const c=saltBake(T,m,320,180,{studio:true,frame});
    let count=0,x=0;
    for(let j=3;j<c.frame.data.length;j+=4){
      if(c.frame.data[j]){x+=(j>>2)%320;count++;}
    }
    return {count,x:x/count};
  }
  try{
    const a=shot(),b=shot({zoom:1.75,x:0,y:0}),c=shot({zoom:2,x:.5,y:0});
    assert.ok(a.count>1000&&b.count>a.count*1.7);
    assert.ok(Math.abs(a.x-160)<3&&Math.abs(b.x-160)<3&&c.x>230);
  }finally{m.geometry.dispose();m.material.dispose();globalThis.document=before;}
});

test('Saltwind turbines keep a consistent swept radius, footprint and motion across detail tiers',()=>{
  const b=Object.freeze({x:12,y:8,z:32,h:48});
  const m=new SaltStream();
  for(const near of [false,true]){
    for(let i=0;i<48;i++){
      m.count=0;
      saltRotor(m,i/48*2*Math.PI/.69,b,near);
      const batch=m.pack();
      const count=complete(batch);
      assert.ok(near?count>200&&count<350:count<30);
      let radius=0;
      for(let j=0;j<batch.xyz.length;j+=3){
        assert.ok(Math.abs(batch.xyz[j])<2);
        radius=Math.max(radius,Math.hypot(batch.xyz[j+1],batch.xyz[j+2]));
      }
      assert.ok(Math.abs(radius-b.h*.57)<.01);
    }
  }
  for(const fn of [saltSurvey,saltWindWorks]){
    const frame=new SaltMesh();
    frame.setOrigin(b.x,b.y,b.z);fn(frame,b,true);
    const size=complete(frame.pack());assert.ok(size>200&&size<1300);
  }
});

test('Excavated ground has shared corner tint and the same heights in both renderers',()=>{
  const map=new Mirage(),x=16,z=18;
  const tile=()=>({index:104,x:50,z:50,land:{unchanged:true}});
  const gpu=tile(),cpu=tile();
  assert.ok(map.earth.dig({x,y:map.height(x,z),z},'c4'));
  frontGroundEdit(map,gpu,SaltMesh);
  frontGroundEdit(map,cpu,SaltMesh,true);
  assert.ok(gpu.land.ink&&!cpu.land.ink);
  assert.deepEqual(gpu.land.xyz,cpu.land.xyz);
  assert.deepEqual(gpu.land.rgb,cpu.land.rgb);
  assert.ok(complete(cpu.rubble)>12);
  assert.deepEqual(gpu.rubble.xyz,cpu.rubble.xyz);
  const deck=new SaltDeck(T,new T.MeshBasicMaterial(),4096);
  deck.sync([gpu.land]);
  const ink=gpu.land.ink,idx=deck.index.array;
  assert.equal(ink.length,gpu.land.xyz.length);
  assert.ok(new Set(ink).size>55);
  for(let i=0;i<ink.length;i++){
    assert.equal(deck.ink.array[idx[Math.floor(i/3)]*3+i%3],ink[i]);
  }
  const old=gpu.land;
  map.restore();frontGroundEdit(map,gpu,SaltMesh);
  assert.notEqual(gpu.land,old);assert.ok(gpu.land.unchanged);
  assert.equal(gpu.rubble,null);
});

test('An excavation removes the old surface paint exactly once and restores every texel on rematch',()=>{
  const map=new Mirage(),tw=1600;
  const tex=new Uint32Array(tw*1200).fill(0xfff9edfa),raster={tw,tex};
  const shade=new SaltShade(map,raster),clean=tex.slice();
  const b=map.blocks.find(q=>q.type==='hall');
  const x=Math.floor(b.x-1),z=Math.floor(b.z+1),i=(600+z)*tw+x+800;
  const pit=()=>assert.ok(map.earth.dig({x,y:map.height(x,z),z},'orb'));
  pit();assert.ok(shade.sync(map));assert.notEqual(tex[i],clean[i]);
  const first=tex.slice();
  map.revision++;assert.equal(shade.sync(map),false);
  assert.deepEqual(tex,first);
  map.breakAt(b,b.x,b.z,true);shade.sync(map);
  const replay={tw,tex:new Uint32Array(tw*1200).fill(0xfff9edfa)};
  new SaltShade(map,replay);
  assert.deepEqual(tex,replay.tex);
  pit();shade.sync(map);
  map.restore();shade.sync(map);
  assert.deepEqual(tex,clean);assert.equal(shade.earthCache.size,0);
});

test('Close software actors use the articulated uniform once and release it on the reduced tier',t=>{
  const before=globalThis.document;globalThis.document={createElement:stubCanvas};
  t.after(()=>{globalThis.document=before;});
  const room=new T.Group(),map={height:()=>0,clear:()=>true};
  const kit=modelFactory(T,null,FRONT_SERIES,frontEdition);
  const cast=new SaltCast(room,map,()=>kit);
  const seen={check:()=>1},camera={x:0,y:1.65,z:0};
  const game={time:.5,actors:Array.from({length:128},(_,id)=>({
    id,team:id>=64?1:0,alive:true,car:null,x:2+(id%64),y:0,z:id>=64?.4:-.4,yaw:Math.PI,
    step:1,jump:0,move:3,slot:'ar'}))};
  for(let i=0;i<6;i++)cast.prime(i,true);
  const stream=new SaltStream();
  for(const [q,scale,n] of [['ultra',1,2],['auto',1,1],['high',1,1],['high',.7,0],['low',1,0],['ultra',1,2]]){
    const ids=cast.draw(game,camera,seen,q,scale,true);
    assert.equal(ids.size,n);assert.equal(room.children.length,n);
    stream.count=0;stitchCloth(cast,stream,camera);
    if(n){
      assert.ok(complete(stream.pack())>n*3000);
      assert.ok(stream.count<20000*n);
    }else assert.equal(stream.count,0);
    game.time+=.041;
  }
  camera.overview=true;
  assert.equal(cast.draw(game,camera,seen,'ultra',1,true).size,0);
});

test('Moving contact shadows affect ground only and never accumulate in the reusable background',()=>{
  const map={height:()=>0},mask=new SaltContact();
  const cam={x:0,y:1.6,z:0,yaw:0,pitch:-.24,fov:1.15};
  const game={actors:[{x:4,z:0,y:0,move:0,step:0,yaw:.6,alive:true}],cars:[],tick:1};
  assert.ok(mask.update(game,cam,'high',1,0));
  const raster=new SaltRaster(stubCanvas(),null,null,false);
  for(const [w,h] of [[193,117],[581,317],[582,316]]){
    raster.begin(w,h,cam);
    raster.pixels.fill(0xffb8c7dd);
    for(let y=0;y<h;y++){
      const up=(h*.5-y-.5)/raster.f;
      const inv=-(raster.sp+up*raster.cp)/cam.y;
      if(inv>0)raster.depth.fill(inv,y*w,(y+1)*w);
    }
    const mid=Math.floor(w*.5);
    for(let j=0;j<h;j++)raster.depth[mid+j*w]=1;
    raster.remember();
    assert.ok(raster.contacts(mask,map)>10);
    const first=raster.pixels.slice();
    for(let j=0;j<h;j++)assert.equal(first[mid+j*w],0xffb8c7dd);
    raster.begin(w,h,cam,false,true);raster.contacts(mask,map);
    assert.deepEqual(first,raster.pixels);
    raster.begin(w,h,cam,false,true);assert.equal(raster.contacts(mask,{height:()=>7}),0);
    assert.deepEqual(raster.pixels,raster.baseInk);
  }
  mask.update(game,cam,'low',1,0);assert.equal(raster.contacts(mask,map),0);
});

test('All deployed models match the garage panel colours after interpolation and repeated paint changes',()=>{
  const attack=new Mirage(),defence=new Mirage(true);
  for(const model of Object.keys(fleet)){
    const game=new FrontMatch(model==='spire'?defence:attack,{ride:model});
    assert.equal(game.player.car?.model,model);
    const motion=new SaltMotion();
    motion.capture(game);game.tick++;
    const frame=motion.sample(game,.5,1/30),car=frame.player.car;
    // Isolate the selected vehicle in a flat, evenly oriented scene.
    // Only the first packet is compared: the garage has extra hub faces.
    frame.actors=[];frame.cars=[frame.cars[car.id]];frame.zones=[];frame.depots=[];
    frame.map={...flat,rules:{},blocks:[]};
    Object.assign(car,{x:0,y:0,z:0,yaw:0,turret:0});
    const view={x:-8,y:3,z:0,yaw:0,pitch:0,fov:1};
    const stream=new SaltStream(),stock=new SaltMesh();
    coachFinish(stock,vehicle(model),2);
    const original=stock.pack().rgb;
    for(const key of [...Object.keys(FRONT_LIVERIES),'stock']){
      const preview=new SaltMesh();
      saltRide(preview,vehicle(model),true,0,flat,true,2,key);
      const expected=preview.pack().rgb.subarray(0,original.length);
      stream.livery=key;
      const live=saltMoving(frame,view,false,stream).rgb.subarray(0,original.length);
      assert.deepEqual(live,expected,model+' / '+key);
      if(key==='stock')assert.deepEqual(live,original);
      else assert.ok(live.reduce((n,c,i)=>n+(c!==original[i]),0)>120,model+' still has stock fittings');
    }
  }
});

test('Steering and body motion blend without delaying player yaw or mutating the car',()=>{
  const game=new FrontMatch(new Mirage(),{ride:'dart'}),motion=new SaltMotion();
  const c=game.player.car;
  c.speed=12;c.steer=-.5;motion.capture(game);
  c.steer=.5;c.speed=14;c.yaw+=.1;game.tick++;
  const mid=motion.sample(game,.5,1/30).player.car;
  assert.equal(mid.steer,0);assert.equal(mid.speed,13);assert.equal(mid.yaw,c.yaw);
  assert.equal(c.steer,.5);assert.equal(c.speed,14);
  c.x+=40;
  const snap=motion.sample(game,.5,1/30).player.car;
  assert.equal(snap.steer,.5);assert.equal(snap.speed,14);
});

test('A close rig inherits stride and clears foot planting in the air',()=>{
  const floor=()=>0,actor={id:2,team:0,alive:true,x:4,y:0,z:0,yaw:0,move:5,step:.8,jump:0};
  const samples=[];
  const cast=new SaltCast(new T.Group(),{height:floor,clear:()=>true},()=>({
    bot:()=>({g:new T.Group(),tick(p,dt,t,studio,ground){
      if(p.alive)samples.push({phase:p.stridePhase,ground});
    }})
  }));
  const game={time:1,actors:[actor]};
  for(const height of [0,.3,0]){
    actor.jump=height;game.time+=1/30;
    cast.draw(game,{x:0,y:1,z:0},{check:()=>1},'high',1);
  }
  assert.equal(samples.length,3);
  assert.deepEqual(samples.map(p=>!!p.ground),[true,false,true]);
  for(const p of samples)assert.equal(p.phase,actor.step+Math.PI*1.5);
});
