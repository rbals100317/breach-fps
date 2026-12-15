import test from 'node:test';
import {imprintCell,imprintTexture,markKinds} from '../dist/imprints.js';
import {createScars,surfaceIndex} from '../dist/scars.js';
import {LEVELS} from '../dist/maps.js';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import {deformFloor,terrainRelief} from '../dist/terrain.js';
import {lifeReport,nextSpectator} from '../dist/sideline.js';
import {Match} from '../dist/core.js';

function instance(id='alpine',w=108,h=108){
 const mesh=new T.Mesh(new T.PlaneGeometry(w,h,18,18),new T.MeshLambertMaterial());
 mesh.rotation.x=-Math.PI/2;mesh.updateMatrixWorld();
 const flat=mesh.geometry;
 const land=deformFloor(T,mesh,{id});
 return {mesh,land,flat};
}
function interpolated(field,x,z){
 const dx=Math.floor(x*8)/8,dz=Math.floor(z*8)/8,u=(x-dx)*8,v=(z-dz)*8;
 const a=field.sample(dx,dz),b=field.sample(dx+.125,dz);
 const c=field.sample(dx,dz+.125),d=field.sample(dx+.125,dz+.125);
 return u+v<=1?(1-u-v)*a+u*b+v*c:(u+v-1)*d+(1-u)*c+(1-v)*b;
}
for(const id of ['alpine','orbit','port'])test(id+' | pooled terrain survives eviction, overlap, merging and backwards seeks',()=>{
 const {mesh,land,flat}=instance(id,id==='orbit'?88:108,id==='orbit'?104:108);
 const oracle=terrainRelief(id),events=[];
 let geom,first;
 for(let i=0;i<45;i++){
  const x=i===1?-30.9:i===0?-31:(i*15.91)%82-41;
  const z=i<2?9:(i*22.14)%98-49;
  const changed=land.dig(x,z);assert.equal(changed,oracle.dig(x,z));
  if(changed)events.push({kind:'pit',x,z});
  geom??=mesh.geometry;first??=geom.attributes.position.array;
  assert.equal(mesh.geometry,geom);
  assert.equal(mesh.geometry.attributes.position.array,first);
  assert.ok(geom.drawRange.count<=geom.index.count);
  assert.equal(land.count,oracle.pits.length);
  for(const p of [...oracle.pits,{x:-31,z:9}]){
   for(const u of [-.11,.35,1.27]){
    const px=p.x+u,pz=p.z+.017;
    assert.ok(Math.abs(land.height(px,pz)-interpolated(oracle,px,pz))<1e-6);
   }
  }
 }
 const ray=new T.Raycaster();ray.ray.direction.set(0,-1,0);
 for(const p of [events[0],events.at(-1),events.at(-3),{x:0,z:0}]){
  ray.ray.origin.set(p.x+.03,2,p.z+.026);
  const [contact]=ray.intersectObject(mesh,false);assert.ok(contact);
  assert.ok(Math.abs(contact.point.y-land.height(contact.point.x,contact.point.z))<1e-5);
 }
 land.restore(events.slice(0,1));
 assert.equal(mesh.geometry,geom);assert.equal(land.count,1);
 assert.ok(land.height(-31,9)<-.14);
 const version=geom.attributes.position.version;
 land.restore([...events.slice(0,1),{kind:'glass'}]);
 assert.equal(geom.attributes.position.version,version);
 land.restore(events);assert.equal(mesh.geometry,geom);
 assert.ok(geom.attributes.position.array.every(Number.isFinite));
 assert.ok(geom.attributes.normal.array.every(Number.isFinite));
 land.reset();assert.equal(mesh.geometry,flat);assert.equal(land.height(-31,9),0);
});
test('The first comparison can be toggled without new allocations, uploads or stale collisions',()=>{
 const {mesh,land,flat}=instance('orbit',88,104);
 const after=[{kind:'pit',x:1.25,z:-3}];
 land.restore(after);
 const drawn=mesh.geometry,fragments=mesh.children[0],version=drawn.attributes.position.version;
 const height=land.height(1.25,-3);
 let disposed=0;drawn.addEventListener('dispose',()=>disposed++);
 for(let i=0;i<120;i++){
  land.restore([]);land.restore([]);
  assert.equal(land.count,0);assert.equal(mesh.geometry,flat);
  assert.equal(land.height(1.25,-3),0);assert.equal(fragments.count,0);
  land.restore(after);
  assert.equal(land.count,1);assert.equal(mesh.geometry,drawn);
  assert.equal(land.height(1.25,-3),height);assert.equal(fragments.count,62);
  assert.equal(drawn.attributes.position.version,version);
 }
 assert.equal(disposed,0);
 land.restore([]);land.dig(-8,16);
 assert.equal(mesh.geometry,drawn);assert.equal(land.count,1);
 assert.equal(land.height(1.25,-3),0);assert.ok(land.height(-8,16)<-.15);
 land.restore([]);land.restore(after);
 assert.ok(land.height(1.25,-3)<-.15);assert.equal(land.height(-8,16),0);
 land.restore([]);land.reset();assert.equal(disposed,1);assert.equal(mesh.geometry,flat);
});
test('A full set of large craters fits the preallocated geometry without buffer growth',()=>{
 const {mesh,land}=instance('orbit',88,104);
 for(let i=0;i<16;i++){
  const x=i%4*10-15,z=Math.floor(i/4)*10-15;
  land.dig(x,z);land.dig(x,z);
 }
 assert.equal(mesh.geometry.drawRange.count,mesh.geometry.index.count);
 assert.equal(land.count,16);
 const g=mesh.geometry;land.dig(43.91,51.97);
 assert.equal(land.height(-15,-15),0);assert.equal(mesh.geometry,g);
 assert.ok(land.height(43.9,51.9)<0);
 assert.ok(land.height(44,52)===0);
});
test('Current life summary counts self damage only once, freezes on defeat and resets on spawn',()=>{
 const r=lifeReport();
 for(const [actor,attacker,loss] of [[0,2,14],[1,0,5],[2,0,8],[0,0,10],[1,4,23],[0,3,76]])
  r.apply({type:'hit',actor,attacker,loss});
 r.apply({type:'kill',actor:0,attacker:3});
 r.apply({type:'hit',actor:1,attacker:0,loss:9});
 assert.deepEqual(r.stats,{taken:100,sent:13,impacts:3,hits:2,opponent:3});
 r.apply({type:'spawn',actor:0});assert.equal(r.stats.sent,0);assert.equal(r.stats.opponent,-1);
});
test('Spectating wraps across living teammates only and stops at a wipe or respawn',()=>{
 const m=new Match({mode:'tactical',map:'port'});
 assert.equal(nextSpectator(m,0),null);
 m.player.alive=false;m.actors[2].alive=false;
 assert.equal(nextSpectator(m,0).id,1);
 assert.equal(nextSpectator(m,1,1).id,3);
 assert.equal(nextSpectator(m,1,-1).id,4);
 assert.equal(nextSpectator(m,4,1).id,1);
 assert.equal(nextSpectator(m,4).id,4);
 m.actors[4].alive=false;assert.equal(nextSpectator(m,4).id,1);
 for(const a of m.actors)if(a.team===0)a.alive=false;
 assert.equal(nextSpectator(m,3),null);
 m.mode='dm';assert.equal(nextSpectator(m,0),null);
});

test('Terrain marks use one reusable sRGB texture, 16 distinct patterns and transparent borders',()=>{
 const atlas=imprintTexture(T);
 assert.equal(atlas,imprintTexture(T));
 assert.equal(atlas.colorSpace,T.SRGBColorSpace);
 assert.equal(atlas.generateMipmaps,true);
 const {width,height,data}=atlas.image;
 assert.ok(width%4===0&&width===height);const n=width/4;
 const signatures=new Set();
 for(let id=0;id<16;id++){
  let hash=0,visible=0;
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const k=4*((y+n*Math.floor(id/4))*width+x+(id%4)*n),alpha=data[k+3];
   if(alpha>150)visible++;
   if(Math.min(x,y,n-1-x,n-1-y)<4)assert.equal(alpha,0);
   hash=(Math.imul(hash,31)+data[k]+alpha*53)>>>0;
  }
  signatures.add(hash);assert.ok(visible>200&&visible<n*n*.82);
 }
 assert.equal(signatures.size,16);
 for(const [n,type] of markKinds.entries()){
  const ids=Array.from({length:3},(_,i)=>imprintCell(type,33+i,.15));
  assert.deepEqual(ids,[n*3,n*3+1,n*3+2]);
  assert.equal(imprintCell(type,91,1.36),15);
 }
});
for(const [name,material] of [['orbit','metal'],['alpine','powder'],['port','stone']]){
 test(name+' | live floor mark and replay use identical transforms and material cells',()=>{
  const floor=new T.Mesh(new T.PlaneGeometry(32,32),new T.MeshLambertMaterial());
  const root=new T.Group(),scars=createScars(T,root,LEVELS[name],floor,surfaceIndex()),marks=[];
  scars.listen((kind,event)=>{if(kind==='print')marks.push(event);});
  const hit={point:new T.Vector3(3,0,-3),object:floor,face:{normal:new T.Vector3(0,1,0)}};
  const result=scars.strike(hit,new T.Vector3(0,-1,0));
  assert.equal(result.surface,material);
  const mesh=root.children.find(m=>m.material?.uniforms?.stamps);
  const stamp=mesh.geometry.attributes.damage.array;
  const before=[...stamp.slice(0,4),...mesh.instanceMatrix.array.slice(0,16)];
  assert.equal(before[0]+4*before[1],imprintCell(material,0,.2));
  scars.clear();scars.repaint(marks);
  assert.deepEqual([...stamp.slice(0,4),...mesh.instanceMatrix.array.slice(0,16)],before);
  assert.equal(marks.length,1);assert.equal(scars.snapshot().marks,1);
 });
}
