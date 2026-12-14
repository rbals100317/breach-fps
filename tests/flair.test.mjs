import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from '../dist/vendor/three.module.js';
import {modelFactory} from '../dist/actors.js';
import {pulsePreview,createLightTrails} from '../dist/flair.js';
import {createBursts} from '../dist/effects.js';
import {placeGun} from '../dist/motion.js';
import {WEAPONS} from '../dist/core.js';

function withKit(run){
 const before=globalThis.document;
 globalThis.document={createElement:()=>({getContext:()=>({
  createRadialGradient:()=>({addColorStop(){}}),fillRect(){},fillText(){}
 })})};
 try{run(modelFactory(T));}finally{globalThis.document=before;}
}

// Bounds were measured on the released 5.0 display meshes, excluding the hands.
const reference={
 ar:[.10445,.28489,1.20379],swift:[.09107,.31687,.89127],
 sniper:[.10687,.35491,1.42566],nival:[.1186,.30342,1.50687],forge:[.14469,.36805,1.42335],
 pistol:[.06435,.22596,.35763],crown:[.09707,.2242,.50764]
};
test('Glove-sized lower silhouettes preserve the slim upper body and repeatable pulse',()=>withKit(kit=>{
 const size=new T.Vector3(),bounds=new T.Box3();
 for(const key of Object.keys(WEAPONS)){
  const model=kit.equip(key);
  bounds.setFromObject(model.display,true).getSize(size);
  const [x,y,z]=reference[key];
  assert.ok(size.x<x*.86&&size.z>z*1.08,key);
  assert.ok(size.y>y*.91&&size.y<y*1.20,key+' lower silhouette');
  const inset=model.g.getObjectByName('Inset');
  assert.equal(!!inset,key!=='crown');
  if(inset){
   const shape=inset.geometry.boundingBox.getSize(new T.Vector3());
   assert.ok(shape.y>shape.z*1.2,key+' inset should read taller than wide');
   if(key==='ar'||key==='swift')assert.ok(shape.y>shape.z*1.65,key);
  }
  const light=model.g.getObjectByName('Pulse light');
  const card=model.g.getObjectByName('Pulse and vapour');
  const sample=(time,dim=true)=>{
   placeGun(model,{time,...pulsePreview(time,dim)});
   model.g.updateMatrixWorld(true);
   return [model.flash.visible,light.intensity,card.material.uniforms.fade.value,...model.g.matrix.elements];
  };
  const first=sample(.212);
  assert.equal(first[0],true);
  assert.ok(first[1]>0&&sample(.212,false)[1]>first[1]);
  assert.ok(!sample(1.7)[0]&&light.intensity===0);
  assert.deepEqual(first,sample(.212));
  placeGun(model,{time:0});assert.ok(!model.flash.visible&&light.intensity===0);
  for(const name of ['Near knuckle','Near fingertip','Support','Support thumb tip','Cuff']){
   const g=model.g.getObjectByName(name);
   assert.ok(g&&g.matrixWorld.elements.every(Number.isFinite),key+' / '+name);
  }
 }
}));

test('The hand animation survives a frame seek and respects reduced movement',()=>withKit(kit=>{
 const model=kit.equip('ar');
 const sample=(age,motion=1)=>{
  placeGun(model,{time:.5,shotAge:age,motion});
  return ['Support knuckle 0','Support knuckle 3','Near thumb'].map(k=>model.g.getObjectByName(k).rotation.z);
 };
 const base=sample(-1);
 const pulse=sample(.043);
 assert.ok(pulse[0]>base[0]&&pulse[2]>base[2]);
 assert.ok(Math.abs(pulse[2]-base[2])>.003);
 // Subtract the shared wrist motion before comparing individual fingers.
 const lead=sample=>(sample[0]-base[0])-(sample[1]-base[1]);
 assert.ok(lead(pulse)>.01&&lead(sample(.122))<-.01);
 assert.deepEqual(sample(.043,0),base);
 assert.deepEqual(sample(.55),base);
 assert.deepEqual(sample(.043),pulse);
}));
test('Billboards keep background occlusion off their opaque centres with no extra pass',()=>{
 const scene=new T.Scene();
 createBursts(T,scene);
 assert.equal(scene.children.length,2);
 for(const [i,{material}] of scene.children.entries()){
  assert.equal(material.blending,T.CustomBlending);
  assert.equal(material.blendDst,i?T.OneFactor:T.OneMinusSrcAlphaFactor);
  assert.equal(material.blendDstAlpha,T.OneMinusSrcAlphaFactor);
  assert.equal(material.blendSrcAlpha,T.ZeroFactor);
  assert.equal(material.depthWrite,false);
 }
});
test('Effects reuse bounded storage and keep the distant glints out of the burst slots',()=>{
 const scene=new T.Scene(),lamp=new T.PointLight();
 const burst=createBursts(T,scene,lamp),trails=createLightTrails(T,scene);
 const [dust,glow,lines]=scene.children;
 const v=new T.Vector3(1,2,3);
 for(let i=0;i<100;i++){burst.glint(v);trails.trace(v,new T.Vector3(1,1,1));}
 for(let i=0;i<8;i++)burst.emit({kind:'frag',x:i,y:.31,z:0},0);
 burst.update(.12);trails.step(.12);
 assert.ok(lamp.intensity>0&&dust.geometry.instanceCount>=8*50);
 assert.equal(glow.geometry.instanceCount,8*102+28);assert.equal(lines.geometry.instanceCount,56);
 assert.ok(glow.geometry.attributes.origin.count>=glow.geometry.instanceCount);
 const before=scene.children.map(o=>o.geometry);
 burst.update(2);trails.step(.1);
 assert.equal(lamp.intensity,0);
 burst.clear();trails.clear();
 assert.deepEqual(before,scene.children.map(o=>o.geometry));
 assert.ok(scene.children.every(o=>!o.visible));
});
test('Distant character gestures change with the pulse and have an attached highlight',()=>withKit(kit=>{
 for(let i=0;i<3;i++){
  const rig=kit.bot(i,true,[]);
  const state={alive:true,move:0,x:3,y:0,z:2,yaw:1,slot:'ar',lastSeen:-99};
  rig.tick(state,1,0);
  const base=rig.highlight();
  rig.tick({...state,lastSeen:.8},.035,0);
  const delta=base.distanceTo(rig.highlight());
  assert.ok(delta>.01&&delta<.18);
 }
}));
