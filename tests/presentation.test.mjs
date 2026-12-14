import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import {BOUNDS,LEVELS} from '../dist/maps.js';
import {planX,planZ,planWidth,planHeight} from '../dist/cartography.js';
import {stepSurface,createFootprints} from '../dist/footfalls.js';
import {createTextiles,gloveStyles} from '../dist/textiles.js';

test('Every district has a specific surface, with distinct sheltered and stair sounds',()=>{
 const materials=new Set();
 for(const level of Object.values(LEVELS)){
  const floor=stepSurface(level,level.spawns[0].x,level.spawns[0].z);
  materials.add(floor.name);
  for(const {open:b} of level.galleries)assert.equal(stepSurface(level,b.x,b.z).name,'hall');
  for(const steps of level.stairs){
   const top=steps.steps.at(-1);
   assert.equal(stepSurface(level,top.x,top.z).name,'stair');
  }
 }
 assert.equal(materials.size,5);
});

test('Local surface feedback reuses one pool, disappears indoors and clears at the end of its lifetime',()=>{
 const scene=new T.Scene(),prints=createFootprints(T,scene),mesh=scene.children[0];
 const a={x:2.6,z:31,yaw:.31},snow=stepSurface(LEVELS.alpine,a.x,a.z);
 const hall=LEVELS.orbit.galleries[0].open;
 assert.equal(snow.name,'powder');
 prints.stamp(stepSurface(LEVELS.orbit,hall.x,hall.z),a,1,1);
 prints.stamp(snow,a,1,0);
 assert.ok(!mesh.visible&&mesh.count===0);
 prints.stamp(snow,a,.2,1,'land');assert.equal(mesh.count,2);
 const matrices=mesh.instanceMatrix.array,profile=mesh.geometry.attributes.contact.array;
 for(let i=0;i<310;i++){prints.stamp(snow,a,i,.88);prints.update(.05);}
 assert.equal(scene.children.length,1);
 assert.equal(mesh.count,28);assert.equal(mesh.instanceMatrix.array,matrices);
 assert.equal(mesh.geometry.attributes.contact.array,profile);
 assert.ok(matrices.every(Number.isFinite)&&profile.every(Number.isFinite));
 prints.update(7);assert.ok(!mesh.visible&&mesh.count===0);
 prints.stamp(snow,a,1,.8);assert.ok(mesh.visible&&mesh.count===1);
 prints.clear();assert.ok(!mesh.visible&&mesh.count===0);
});
test('Compass and match radar place every playable area inside the map with a two-unit border',()=>{
 assert.equal(planX(0),planWidth/2);assert.equal(planZ(0),planHeight/2);
 assert.equal(planX(-BOUNDS.x-2),0);assert.equal(planZ(-BOUNDS.z-2),0);
 assert.equal(planX(BOUNDS.x+2),planWidth);assert.equal(planZ(BOUNDS.z+2),planHeight);
 for(const m of Object.values(LEVELS))for(const p of [...m.sites,...m.spawns]){
  assert.ok(planX(p.x)>0&&planX(p.x)<planWidth);
  assert.ok(planZ(p.z)>0&&planZ(p.z)<planHeight);
 }
});

test('Fabric styles reuse live uniforms across hand, sleeve and preview, including denied storage',()=>{
 const textiles=createTextiles(T);
 const shader=()=>({uniforms:{},fragmentShader:'#include <color_fragment>\n#include <opaque_fragment>'});
 const palm=shader(),cuff=shader();textiles.bind(palm);textiles.bind(cuff,true);
 assert.equal(textiles.style,'charcoal');
 assert.equal(gloveStyles.length,5);
 assert.equal(new Set(gloveStyles.map(s=>s.id)).size,gloveStyles.length);
 for(const [i,g] of gloveStyles.entries()){
  assert.ok(textiles.choose(g.id));
  assert.equal(palm.uniforms.dyeKind.value,i);
  assert.equal(palm.uniforms.dyeKind,cuff.uniforms.dyeKind);
  assert.equal(palm.uniforms.dyePanel.value.getHex(),g.panel);
  assert.equal(cuff.uniforms.dyeInk.value.getHex(),g.ink);
  assert.equal(textiles.name,g.name);
  assert.equal(textiles.choose('unknown'),false);
  assert.equal(textiles.style,g.id);
 }
});
