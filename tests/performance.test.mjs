import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import {reflectionSchedule} from '../dist/environment.js';
import {createBursts,createImpactPool} from '../dist/effects.js';
import {createCourt} from '../dist/court.js';
import {practiceRound,targetRadius} from '../dist/practice.js';

test('Reflections reuse consecutive frames and invalidate on motion, seeks, resize and zoom',()=>{
 const c=new T.PerspectiveCamera(75,16/9,.05,260),cache=reflectionSchedule(T);
 const check=(t,w=640)=>cache.refresh(c,t,'high',w,360);
 assert.ok(check(0));assert.ok(!check(.015));assert.ok(!check(.033));assert.ok(check(.05));
 c.position.x=.12;assert.ok(!check(.061));
 c.position.x=.24;assert.ok(check(.073));
 c.rotation.y+=.04;assert.ok(check(.079));
 assert.ok(!check(.08));assert.ok(check(.081,660));
 c.fov=55;c.updateProjectionMatrix();assert.ok(check(.082,660));
 assert.ok(check(.01,660));assert.ok(!check(.01,660));
 cache.reset();assert.ok(check(.01,660));
 for(const [q,expected] of [['high',20],['ultra',30]]){
  cache.reset();let draws=0;
  for(let i=0;i<120;i++)draws+=Number(cache.refresh(c,i/120,q,640,360));
  assert.equal(draws,expected);
 }
});

test('Contact particles are bounded, expire independently and upload only the active prefix',()=>{
 const scene=new T.Scene(),pool=createImpactPool(T,scene,32),point=new T.Vector3(1,1,0);
 const mesh=scene.children[0],g=mesh.geometry;
 pool.emit(point,'light');pool.emit(point,'dust',null,0x66ffff,true);
 pool.step(.01,720);assert.equal(g.drawRange.count,15);
 pool.step(.08,720);assert.equal(g.drawRange.count,9);
 for(const attr of Object.values(g.attributes)){
  assert.deepEqual(attr.updateRanges,[{start:0,count:9*attr.itemSize}]);
  assert.ok(attr.array.every(Number.isFinite));
 }
 pool.emit(point,'burst');pool.step(.01,720);assert.equal(g.drawRange.count,32);
 pool.step(1,720);assert.equal(mesh.visible,false);
 pool.emit(point,'burst');pool.step(0,720);assert.equal(mesh.geometry,g);
 pool.clear();assert.equal(g.drawRange.count,0);assert.equal(mesh.visible,false);
});

test('Performance mode trims decoration while preserving both effect layers',()=>{
 const scene=new T.Scene(),fx=createBursts(T,scene);
 const counts=q=>{
  fx.clear();fx.quality(q);fx.emit({kind:'frag',x:0,y:.2,z:0},0);fx.update(.12);
  return scene.children.map(o=>o.geometry.instanceCount);
 };
 const high=counts('high'),low=counts('low');
 assert.ok(low[0]>0&&low[1]>0&&low[1]<high[1]/2);
 assert.deepEqual(counts('ultra'),high);
});

test('Five target faces, seven simultaneous ripples and countdown arcs use one draw',()=>{
 const previous=globalThis.document;
 const noop=()=>{};
 const ctx={createLinearGradient:()=>({addColorStop:noop}),fillRect:noop,save:noop,restore:noop,translate:noop,
    transform:noop,fillText:noop,beginPath:noop,arc:noop,stroke:noop};
 globalThis.document={createElement:()=>({getContext:()=>ctx})};
 try{
  const court=createCourt(T),s=practiceRound().state,initial=JSON.stringify(s);
  let layer;
  const renderer={clear:noop,clearDepth:noop,render(scene){if(scene!==court.room)layer=scene;}};
  for(let j=0;j<18;j++)court.feedback({x:j,y:1},5);
  court.draw(renderer,s,4,2,.08);
  assert.equal(layer.children.length,1);
  const mesh=layer.children[0],g=mesh.geometry;
  assert.equal(g.instanceCount,12);assert.equal(mesh.material.uniforms.radius.value,targetRadius);
  assert.equal(g.attributes.marker.getW(0),3);
  court.draw(renderer,s,4,2,.5);
  assert.equal(g.instanceCount,5);assert.equal(JSON.stringify(s),initial);
  const pulse=practiceRound({mode:'pulse'}).state;
  pulse.targets[0].remaining=.25;court.draw(renderer,pulse,4,2,.016);
  assert.equal(g.instanceCount,1);assert.equal(g.attributes.marker.getZ(0),.25);
  court.feedback({x:0,y:0});court.clear();court.draw(renderer,s,4,2,0);
  assert.equal(g.instanceCount,5);
 }finally{if(previous)globalThis.document=previous;else delete globalThis.document;}
});
