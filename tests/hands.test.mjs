import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import {handDynamics,handExit,previewStride,walkDuration} from '../dist/hands.js';
import {placeGun,poseDuration} from '../dist/motion.js';
import {modelFactory} from '../dist/actors.js';
import {BLADE_KEYS} from '../dist/blades.js';
import {WEAPONS} from '../dist/core.js';

test('wrist dampers settle and agree at 30 Hz to 240 Hz',()=>{
 const trajectory=hz=>{
  const spring=handDynamics(),samples=[];
  for(const state of [{side:1,x:-.7,front:1},{side:-1,x:.7,front:0},{up:6.1,air:true},{up:-5,air:true},{}]){
   for(let j=0;j<hz/5;j++){
    const h=spring.advance(1/hz,state);
    if(j===hz/5-1)samples.push({...h});
   }
  }
  const still=spring.advance(1,{});
  assert.ok(Object.values(still).every(v=>Math.abs(v)<.001));
  spring.reset();
  const reduced=spring.advance(.02,{side:1,front:1,x:-1,y:1,air:true,up:6.1,scale:0});
  assert.ok(Object.values(reduced).every(v=>v===0));
  return samples;
 };
 const ref=trajectory(240);
 for(const hz of [30,60,90,120,180]){
  trajectory(hz).forEach((h,i)=>{
   for(const k in h)assert.ok(Math.abs(h[k]-ref[i][k])<.068,hz+' Hz '+k+' '+i);
  });
 }
 assert.ok(ref[0].side>0&&ref[1].side<0&&ref[2].height>0&&ref[4].height<0);
});

test('outgoing hand pose stays frozen while the new hand moves and resets between lives',()=>{
 const scene=new T.Scene(),model=new T.Group(),mesh=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial());
 scene.add(model);model.add(mesh);model.rotation.x=.2;mesh.position.x=.16;
 const exit=handExit(T,scene);exit.start();
 const saved=scene.getObjectByName('Outgoing pose');
 assert.equal(saved.children.length,1);
 const copy=saved.children[0];
 assert.equal(copy.geometry,mesh.geometry);
 const baseline=mesh.matrixWorld.clone();
 mesh.position.z=.5;scene.updateMatrixWorld();
 assert.ok(copy.matrix.equals(baseline));
 assert.ok(exit.advance(.01)>.65);
 exit.start();assert.equal(saved.children.length,1);
 assert.ok(exit.advance(.06)>0);assert.ok(saved.position.y<-.12);
 exit.advance(.065);assert.ok(!saved.visible);exit.start();
 exit.clear();assert.ok(!saved.visible);
});

const old=globalThis.document;
globalThis.document={createElement:()=>({getContext:()=>({
 createRadialGradient:()=>({addColorStop(){}}),fillText(){},fillRect(){}
})})};
const kit=modelFactory(T);
for(const key of Object.keys(WEAPONS))kit.equip(key);
if(old)globalThis.document=old;else delete globalThis.document;
for(const key of BLADE_KEYS){
 test(key+' | free wrist, four knuckles, fingertips and thumb animate across the stride loop',()=>{
  const scene=new T.Scene(),rig=kit.bladeView(scene);
  const p={alive:true,blade:key,melee:true,swungAt:-5},m={player:p,time:0};
  assert.equal(poseDuration(key,'walk'),walkDuration);
  const joints=['Left thumb','Left thumb tip',...Array.from({length:4},(_,i)=>['Left knuckle '+i,'Left fingertip '+i]).flat()]
   .map(n=>rig.left.getObjectByName(n));
  const pos=new T.Vector3(),prev=new T.Vector3(),first=[],max=joints.map(()=>0);
  const sample=t=>{
   const opts=previewStride(t);
   rig.update(m,t,0,0,opts.bob,0,0,opts);
   scene.updateMatrixWorld();rig.left.getWorldPosition(pos);
   assert.ok(rig.left.visible&&pos.x<-.095&&pos.z<-.25);
  };
  sample(.86);const base=rig.left.matrixWorld.clone();
  for(let j=0;j<=walkDuration*60;j++){
   sample(j/60);
   if(j)assert.ok(prev.distanceTo(pos)<.04);
   prev.copy(pos);
   joints.forEach((joint,i)=>{
    if(!j)first[i]=joint.quaternion.clone();
    max[i]=Math.max(first[i].angleTo(joint.quaternion),max[i]);
   });
  }
  assert.ok(max.every(x=>x>.09),max.join(' '));
  sample(.86);assert.ok(rig.left.matrixWorld.equals(base));
  rig.reset();assert.ok(!rig.left.visible);
  p.held='flash';rig.update(m,.5,0,0,0,0,0);assert.ok(!rig.left.visible);
 });
}
for(const key of Object.keys(WEAPONS)){
 test(key+' | finger timing is independent, stable when seeking, attached to the palm',()=>{
  const model=kit.equip(key);
  const transforms=phase=>{
   placeGun(model,{time:phase,refill:phase});
   return ['Support thumb tip','Support knuckle 0','Support knuckle 3','Support tip 2'].map(name=>model.g.getObjectByName(name).rotation.z);
  };
  const rest=transforms(0),step=transforms(.075);
  assert.ok(Math.abs(step[1]-step[2])>.045);
  assert.ok(step.every((v,i)=>v!==rest[i]));
  transforms(.91);assert.deepEqual(transforms(.075),step);
  placeGun(model,{...previewStride(1.4),time:1.4});
  model.g.updateMatrixWorld();assert.ok(model.g.matrixWorld.elements.every(Number.isFinite));
 });
}
