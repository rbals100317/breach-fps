import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import {PRINTS,skinSelections} from '../dist/skins.js';
import {crestGeometry} from '../dist/crests.js';
import {modelFactory} from '../dist/actors.js';
import {WEAPONS} from '../dist/core.js';

const keys=[...Object.keys(WEAPONS),'edge'],families=PRINTS.slice(1);
const storage=()=>{
 const values=new Map();
 return {getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
};
test('5.5 choices open in their original slots and all eighteen dyes round-trip independently',()=>{
 const store=storage();
 store.setItem('breach-skins-v1','{"ar":"dawn","edge":"jade","bad":"grid"}');
 const rack=skinSelections(keys,store);
 assert.deepEqual([rack.get('ar'),rack.get('edge'),rack.dye('ar')],['dawn','jade',0]);
 const palettes=new Set();
 for(const f of families){
  assert.equal(f.dyes.length,3);
  f.dyes.forEach(({colors},i)=>{
   colors.forEach(c=>assert.match(c,/^#[0-9a-f]{6}$/i));
   palettes.add(colors.join(''));
   assert.ok(rack.set('ar',f.id,false,i));
   const next=skinSelections(keys,store);
   assert.equal(next.get('ar'),f.id);assert.equal(next.dye('ar'),i);
   assert.equal(next.get('edge'),'jade');assert.equal(next.dye('edge'),0);
  });
 }
 assert.equal(palettes.size,18);
 assert.ok(rack.set('ar','ghost',true));
 assert.ok(keys.every(k=>rack.get(k)==='ghost'&&rack.dye(k)===2));
 for(const v of [NaN,3,-1,.5,'1'])assert.equal(rack.set('edge','ghost',false,v),false);
 assert.equal(rack.set('ar','stock',true,1),false);
 assert.equal(rack.set('ar','stock',true),true);
 rack.effects(false);
 const fresh=skinSelections(keys,store);
 assert.equal(fresh.effects(),false);
 assert.ok(keys.every(k=>fresh.get(k)==='stock'&&fresh.dye(k)===0));
});
test('mismatched or damaged palettes never override a valid finish',()=>{
 const s=storage();
 s.setItem('breach-skins-v1','{"ar":"dawn","edge":"ghost"}');
 s.setItem('breach-dyes-v1','{"ar":["jade",2],"edge":["ghost",99]}');
 const r=skinSelections(keys,s);
 assert.equal(r.dye('ar'),0);assert.equal(r.dye('edge'),0);
 assert.equal(r.get('ar'),'dawn');assert.equal(r.get('edge'),'ghost');
});
test('each family has distinct bounded 3D artwork on all eight models',()=>{
 for(const key of keys){
  const shapes=new Set();
  for(const {id} of families){
   const g=crestGeometry(T,key,id,0,1);
   for(const attr of Object.values(g.attributes))assert.ok(attr.array.every(Number.isFinite));
   const n=g.attributes.position.count;
   assert.ok(n>240&&n<=9000);assert.equal(n%3,0);
   shapes.add(n);
   assert.ok(g.boundingSphere.radius<.36);
   g.dispose();
  }
  assert.equal(shapes.size,6);
 }
});
test('studio copies reuse live artwork, release old reliefs and support static light mode',()=>{
 const prior=globalThis.document;
 const noop=()=>{},gradient=()=>({addColorStop:noop});
 const ctx=new Proxy({createRadialGradient:gradient,createLinearGradient:gradient},{get:(o,k)=>o[k]??noop});
 globalThis.document={createElement:()=>({getContext:()=>ctx})};
 try{
  const kit=modelFactory(T),rack=kit.skins;
  const source=kit.equip('ar').display,clone=source.clone();
  rack.mirror('ar',clone);
  const relief=o=>o.getObjectByName('Skin relief');
  assert.ok(!relief(source));
  rack.choose('ar','dawn');
  const first=relief(source),g=first.geometry,u=first.material.uniforms;
  let disposed=0;g.addEventListener('dispose',()=>disposed++);
  assert.equal(g,relief(clone).geometry);
  assert.equal(source.getObjectByName('Original stamp').visible,false);
  const old=u.coatGlow.value.getHex();
  rack.choose('ar','dawn',false,2);assert.equal(g,relief(source).geometry);
  assert.notEqual(u.coatGlow.value.getHex(),old);
  rack.effects(true);rack.frame('ar',5,.8);assert.equal(u.coatTime.value,5);assert.equal(u.coatCharge.value,.8);
  rack.effects(false);rack.frame('ar',7,.6);assert.equal(u.coatTime.value,0);assert.equal(u.coatCharge.value,0);
  rack.choose('ar','jade',true,2);assert.equal(disposed,1);
  const edge=kit.blade('edge');
  assert.ok(relief(edge));assert.equal(relief(edge).material.uniforms.coatKind.value,5);
  rack.choose('ar','stock',true);
  for(const target of [edge,source,clone])assert.ok(!relief(target));
  assert.equal(source.getObjectByName('Original stamp').visible,true);
 }finally{globalThis.document=prior;}
});

test('the AR gallery crest stays in front of the base mesh and inspection lights respect the toggle',()=>{
 const previous=globalThis.document;
 const noop=()=>{},gradient=()=>({addColorStop:noop});
 const ctx=new Proxy({createRadialGradient:gradient,createLinearGradient:gradient},{get:(o,k)=>o[k]??noop});
 globalThis.document={createElement:()=>({getContext:()=>ctx})};
 try{
  const kit=modelFactory(T),rack=kit.skins,source=kit.equip('ar').display;
  const b=new T.Box3().setFromObject(source,true);
  const z=b.min.z+.614*(b.max.z-b.min.z);
  for(const {id} of families){
   rack.choose('ar',id);
   source.updateMatrixWorld();
   for(const offset of [-.007,0,.007]){
    const ray=new T.Raycaster(new T.Vector3(-1,-.012,z+offset),new T.Vector3(1,0,0));
    const first=ray.intersectObjects(source.children.filter(m=>m.visible))[0];
    assert.equal(first.object.name,'Skin relief',id+' medallion');
   }
  }
  rack.effects(true);rack.frame('ar',.4,.65,true);
  const light=source.getObjectByName('Inspect lights');
  assert.equal(light.visible,true);
  rack.frame('ar',1,1);assert.equal(light.visible,false);
  rack.effects(false);rack.frame('ar',1,1,true);assert.equal(light.visible,false);
  const clone=source.clone();rack.mirror('ar',clone);
  assert.equal(clone.getObjectByName('Inspect lights'),undefined);
 }finally{globalThis.document=previous;}
});
