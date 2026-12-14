import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import {createBursts} from '../dist/effects.js';
import {Match} from '../dist/core.js';
import {modelFactory} from '../dist/actors.js';

function modelKit(){
 const old=globalThis.document;
 globalThis.document={createElement:()=>({getContext:()=>({
  createRadialGradient:()=>({addColorStop(){}}),fillText(){},fillRect(){}
 })})};
 try{return modelFactory(T);}finally{if(old)globalThis.document=old;else delete globalThis.document;}
}
function inspect(scene){
 const ids=new Set();
 for(const {geometry:g,visible,material} of scene.children){
  assert.equal(visible,g.instanceCount>0);
  assert.ok(material.depthTest&&!material.depthWrite);
  for(const name of ['origin','params','particle']){
   const a=g.getAttribute(name);
   assert.ok(a.count>=g.instanceCount);
   assert.ok(a.array.subarray(0,a.itemSize*g.instanceCount).every(Number.isFinite));
  }
  for(let i=0;i<g.instanceCount;i++)ids.add(g.attributes.params.getX(i));
 }
 return [...ids].sort();
}
for(const [kind,layers] of [['frag',[0,1,2,4,5,6,7,8,9]],['flash',[1,3,5,6]],['smoke',[1]]]){
 test(kind+' | stable time samples, fixed buffers, cleanup after replay and overlapping events',()=>{
  const scene=new T.Scene(),burst=createBursts(T,scene),evt={kind,x:4,y:.24,z:8};
  const items=scene.children.map(m=>m.geometry);
  assert.equal(items.length,2);
  const read=()=>scene.children.map(({geometry:g})=>Array.from(g.attributes.origin.array.slice(0,g.instanceCount*3)));
  burst.emit(evt,0);burst.update(.125);
  assert.deepEqual(inspect(scene),layers);
  const frame=read();burst.update(0);assert.deepEqual(read(),frame);
  burst.clear();assert.deepEqual(inspect(scene),[]);
  burst.emit(evt,0);for(let i=0;i<8;i++)burst.update(.015625);
  assert.deepEqual(read(),frame);
  for(let i=0;i<80;i++)burst.emit({...evt,x:i},0);
  burst.update(.15);assert.deepEqual(inspect(scene),layers);
  for(let i=0;i<2;i++)assert.equal(scene.children[i].geometry,items[i]);
  burst.update(2);assert.deepEqual(inspect(scene),[]);
 });
}

test('Only an increase in player dazzle moves the optical centre. Soft and dim previews share a timeline.',()=>{
 const m=new Match({mode:'dm',map:'port',rng:()=>.51});
 m.phase='live';m.events.length=0;
 Object.assign(m.player,{x:6,y:0,z:20,yaw:0,invulnerable:0});
 const e={kind:'flash',x:6,y:1.53,z:18,owner:0,lifeId:m.player.lifeId};
 m.utility.burst(e);m.utility.burst({...e,z:16});
 assert.equal(m.events.filter(e=>e.type==='exposure').length,1);
 const scene=new T.Scene(),fx=createBursts(T,scene);
 const strength=dim=>{
  fx.clear();fx.emit(e,0,dim);fx.update(.091);
  const p=scene.children[1].geometry.attributes.params;
  assert.equal(p.getX(0),3);
  return p.getY(0);
 };
 assert.ok(strength(true)>0&&strength(true)<strength(false));
});

test('Operator variants share batched meshes and keep independent animated joints and collision proxies',()=>{
 const kit=modelKit(),point=new T.Vector3();
 for(const ally of [true,false])for(const id of [1,2,3]){
  const hits=[],actor=kit.bot(id,ally,hits),other=kit.bot(id+3,ally,[]);
  const {g}=actor,head=g.getObjectByName('Head'),boot=g.getObjectByName('Boot');
  assert.equal(hits.length,8);assert.equal(hits.filter(p=>p.userData.head).length,1);
  assert.equal(head.children[0].geometry,other.g.getObjectByName('Head').children[0].geometry);
  assert.notEqual(head,other.g.getObjectByName('Head'));
  const poses=new Set(),feet=new Set(),arms=new Set();
  const arm=g.getObjectByName('Left sleeve'),otherArm=g.getObjectByName('Right sleeve');
  assert.ok(arm&&otherArm);
  for(let i=0;i<100;i++){
   actor.tick({alive:true,x:0,y:0,z:0,yaw:i*.043,move:4},1/60,i/60);
   g.updateMatrixWorld();
   arms.add(arm.rotation.z.toFixed(4)+'/'+otherArm.rotation.x.toFixed(4));
   poses.add(head.rotation.y.toFixed(4));feet.add(boot.rotation.x.toFixed(4));
   boot.getWorldPosition(point);assert.ok(point.y>.061&&point.y<.253);
   assert.ok(hits.every(o=>o.matrixWorld.elements.every(Number.isFinite)));
  }
  assert.ok(poses.size>12&&feet.size>12&&arms.size>12);
  let triangles=0;
  g.traverse(o=>{if(o.isMesh&&o.material.visible)triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;});
  assert.ok(triangles<12500);
  actor.tick({alive:false},.016,3);assert.ok(!g.visible);
 }
});

