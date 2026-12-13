import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import {modelFactory} from '../dist/actors.js';
import {BLADE_KEYS,SWING_TIME} from '../dist/blades.js';
import {WEAPONS} from '../dist/core.js';
import {placeGun,poseDuration,frameMonitor} from '../dist/motion.js';

function setup(){
 const before=globalThis.document;
 globalThis.document={createElement:()=>({getContext:()=>({
  createRadialGradient:()=>({addColorStop(){}}),fillText(){},fillRect(){}
 })})};
 try{
  const kit=modelFactory(T);
  for(const key in WEAPONS)kit.equip(key);
  return kit;
 }finally{if(before)globalThis.document=before;else delete globalThis.document;}
}
const kit=setup(),camera=new T.PerspectiveCamera(58,16/9,.015,5);
function sampleMatrix(obj){return obj.matrixWorld.elements.map(x=>x.toFixed(7));}
for(const key of Object.keys(WEAPONS)){
 test(key+' | independently moving wrists, repeatable preview and a clean return from every clip',()=>{
  const model=kit.equip(key),root=model.g,hand=root.getObjectByName('Support'),inset=root.getObjectByName('Inset');
  assert.equal(poseDuration(key,'reload'),WEAPONS[key].reload);
  function sample(fields){
   placeGun(model,fields);root.updateMatrixWorld(true);
   return [root,hand,...root.children.filter(o=>o.name==='Cuff')].map(sampleMatrix);
  }
  const idle=sample({}),home=hand.position.clone(),point=new T.Vector3(),previous=new T.Vector3();
  let maxTravel=0;
  const middle=sample({refill:.43});
  for(let i=0;i<=120;i++){
   const phase=i/120;sample({refill:phase});
   hand.getWorldPosition(point);
   assert.ok(point.z<-.10,'hand must stay in front of the camera at '+phase);
   if(i)assert.ok(previous.distanceTo(point)<.075,'no frame jump');
   previous.copy(point);
   maxTravel=Math.max(maxTravel,home.distanceTo(hand.position));
   assert.ok(hand.matrixWorld.elements.every(Number.isFinite));
   if(inset&&phase>.37&&phase<.5)assert.ok(inset.position.length()>.25);
  }
  assert.ok(maxTravel>.18);
  assert.deepEqual(sample({refill:1}),idle);
  assert.notDeepEqual(sample({focus:.46,look:1}),idle);
  assert.deepEqual(sample({focus:1,look:1}),idle);
  assert.deepEqual(sample({refill:.43}),middle);
  assert.notDeepEqual(sample({draw:.81}),idle);
  assert.deepEqual(sample({}),idle);
  if(inset)assert.equal(inset.position.length(),0);
  assert.equal(idle.length,4);
 });
}
for(const key of BLADE_KEYS){
 test(key+' | double animation, uninterrupted inspection, fingers and trail reset',()=>{
  const scene=new T.Scene(),rig=kit.bladeView(scene);
  const p={alive:true,blade:key,melee:true,swungAt:-5},m={player:p,time:0};
  const draw=(t,focus,alternate=false)=>{
   m.time=t;
   rig.update(m,t,0,focus==null?0:1,0,0,0,{focus:focus||0,alternate});
   scene.updateMatrixWorld();
  };
  const point=new T.Vector3(),previous=new T.Vector3(),monitor=camera.clone();
  frameMonitor(monitor,key,'inspect',2.66);
  const finger=rig.hand.getObjectByName('Finger 1');
  const glow=scene.children.find(x=>x.isMesh);
  let maxTravel=0,opened=0;
  for(let i=0;i<=240;i++){
   const k=i/240;
   draw(k*poseDuration(key,'inspect'),k);
   point.set(key==='arc'?.161:.25,key==='arc'?.104:0,0).applyMatrix4(rig.art.matrixWorld);
   if(i)assert.ok(previous.distanceTo(point)<.055,'continuous motion at '+k);
   previous.copy(point);
   maxTravel=Math.max(maxTravel,rig.art.position.length());
   opened=Math.max(opened,Math.abs(finger.rotation.x));
   // The default view should contain the entire inspection, including the
   // rotating ends at the highest point. Sample every surface, not a pivot.
   for(const part of kit.blade(key).children){
    if(key==='veil'){
     const [s,c]=part.morphTargetInfluences;
     assert.ok(Math.abs(s*s+(1-c)**2-1)<.00001);
     if(k>.55&&k<.56)assert.ok(s>.78);
     if(k<.392||k>.668)assert.equal(s,0);
    }
    const pos=part.geometry.attributes.position;
    for(let j=0;j<pos.count;j+=17){
     for(const cam of [camera,monitor]){
      part.getVertexPosition(j,point).applyMatrix4(part.matrixWorld).project(cam);
      if(!(Math.abs(point.x)<1&&Math.abs(point.y)<1&&Math.abs(point.z)<1))assert.fail('clipped at '+k);
     }
    }
   }
  }
  assert.ok(opened>.04);
  if(key==='veil'){assert.ok(maxTravel>.21);assert.ok(opened>.65);}
  assert.ok(rig.art.position.length()<1e-6);
  assert.equal(poseDuration(key,'swing'),SWING_TIME);
  draw(5);const idle=sampleMatrix(rig.root);
  p.swungAt=5-.36*SWING_TIME;
  draw(5);const first=sampleMatrix(rig.root);
  draw(5,null,true);assert.notDeepEqual(sampleMatrix(rig.root),first);
  p.swungAt=5-SWING_TIME;draw(5);
  assert.deepEqual(sampleMatrix(rig.root),idle);
  p.swungAt=6;
  for(let i=0;i<=9;i++)draw(6+i/60);
  assert.equal(glow.visible,true);
  p.held='smoke';draw(6.17);
  assert.equal(glow.visible,false);assert.equal(rig.root.visible,false);
  assert.equal(kit.blade(key).parent,rig.art);
 });
}

for(const key of BLADE_KEYS)test(key+' | silhouette stays in the default arena and studio frames for both action clips',()=>{
 const scene=new T.Scene(),rig=kit.bladeView(scene),p={alive:true,blade:key,melee:true,swungAt:0},m={player:p,time:0};
 const point=new T.Vector3(),studio=camera.clone();
 frameMonitor(studio,key,'swing',2.66);
 for(const alternate of [true,false])for(let i=0;i<=120;i++){
  m.time=SWING_TIME*i/120;
  rig.update(m,m.time,0,0,0,0,0,{alternate});scene.updateMatrixWorld();
  for(const part of kit.blade(key).children){
   for(let j=0;j<part.geometry.attributes.position.count;j+=31)for(const lens of [camera,studio]){
    part.getVertexPosition(j,point).applyMatrix4(part.matrixWorld).project(lens);
    if(Math.max(Math.abs(point.x),Math.abs(point.y),Math.abs(point.z))>=1)assert.fail('outside frame at '+i);
   }
  }
 }
});
