import {assertAttached} from './contact.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import {modelFactory} from '../dist/actors.js';
import {BLADE_KEYS,BLADES,SWING_TIME} from '../dist/blades.js';
import {Match} from '../dist/core.js';

function arena(blade='edge',mode='dm'){
 const m=new Match({blade,mode,sidearm:'crown',rng:()=>.6});
 m.updateBots=()=>{};
 // Tiny empty test arena. Use the actual match timers, aiming and scoring.
 m.level={...m.level,occluders:[]};
 for(const a of m.actors)Object.assign(a,{x:0,y:0,z:-40,invulnerable:0,yaw:0});
 const p=m.player,t=m.actors.at(-1);
 p.z=0;t.z=-1.5;
 return {m,p,t};
}

for(const key of BLADE_KEYS){
 test(key+' | scoring, animation, cooldown and respawn share the fixed-step clock',()=>{
  const {m,p,t}=arena(key);
  t.armor=0;p.invulnerable=2;
  assert.equal(p.blade,key);assert.ok(!p.melee);assert.ok(!m.swing());
  assert.ok(m.selectBlade());assert.ok(!m.selectBlade());
  const before=structuredClone(p.ammo);
  assert.ok(m.swing());assert.equal(t.health,40);assert.equal(p.invulnerable,0);
  assert.equal(p.swungAt,0);assert.equal(m.events.at(-2).type,'swing');
  assert.ok(!m.swing());assert.ok(!m.fire());assert.ok(!m.reload());
  assert.ok(m.selectWeapon('crown'));assert.ok(!m.fire());
  assert.ok(m.selectBlade());m.update(SWING_TIME-.01);assert.ok(!m.swing());
  m.update(.011);assert.ok(m.swing());assert.equal(p.kills,1);assert.equal(t.deaths,1);
  assert.equal(m.events.find(e=>e.type==='kill').weapon,key);
  assert.deepEqual(p.ammo,before);
  m.damage(p,500,m.actors[2]);assert.equal(p.alive,false);
  assert.ok(!m.swing());assert.ok(!m.selectBlade());
  m.update(3.1);assert.ok(p.alive);assert.equal(p.blade,key);assert.ok(!p.melee);
  assert.equal(p.slot,p.primary);
 });
}
test('melee targeting ignores model size, observes occlusion and resolves only one actor',()=>{
 for(const [values,angle] of [[{z:1.4},0],[{z:-4},0],[{x:1.7,z:-.3},0],[{y:3},0],[{},-1.48],[{},1.5],[{invulnerable:3},0],[{alive:false},0]]){
  const {m,t}=arena();Object.assign(t,values);
  m.selectBlade();assert.ok(m.swing(angle));assert.equal(t.health,100);
 }
 const {m,t}=arena();m.selectBlade();
 m.level.occluders.push({x:0,z:-.75,w:2,d:.1,h:3});
 assert.ok(m.swing());assert.equal(t.health,100);m.update(.55);
 m.level.occluders.length=0;m.actors[1].z=-1;
 assert.ok(!m.swing(NaN));assert.ok(m.swing());assert.equal(t.health,100);
 assert.ok(m.actors[1].health<100);
});
test('temporary item overlays return to the same blade and leave the old gun intact',()=>{
 const {m,p}=arena('veil');
 assert.ok(m.selectWeapon('crown'));assert.ok(m.fire());assert.ok(m.reload());
 assert.ok(m.selectBlade());assert.equal(p.reloadAt,0);assert.ok(!m.reload());
 m.update(.6);assert.ok(m.utility.select(p,'flash'));assert.ok(!m.swing());
 assert.ok(m.utility.select(p,null));assert.ok(p.melee);
 assert.ok(m.utility.select(p,'smoke'));assert.ok(m.selectBlade());assert.ok(!p.held);
 assert.ok(m.utility.select(p,'smoke'));assert.ok(m.utility.use(p));
 assert.ok(!m.swing());assert.ok(!m.selectWeapon('ar'));assert.ok(!m.selectBlade());
 for(let i=0;i<44;i++)m.update(1/60);
 assert.ok(!p.cast);assert.ok(p.melee);assert.equal(p.slot,'crown');
 assert.ok(m.selectWeapon(p.slot));assert.ok(!p.melee);assert.equal(p.ammo.crown.mag,5);
 assert.ok(m.fire());
});
test('tactical rounds keep the cosmetic and block attacks during buy or after round end',()=>{
 const {m,p,t}=arena('arc','tactical');
 assert.ok(m.selectBlade());assert.ok(!m.swing());
 assert.ok(m.buy('swift'));assert.ok(!p.melee);
 assert.ok(m.selectBlade());m.update(12.1);assert.equal(m.phase,'live');
 m.actors[2].z=-1;t.z=-32;
 assert.ok(m.swing());assert.equal(m.actors[2].health,100);
 m.endRound(0,'test');m.update(1);assert.ok(!m.swing());
 m.newRound();assert.equal(p.blade,'arc');assert.ok(!p.melee);assert.equal(p.slot,'swift');
 assert.equal(arena('__proto__').p.blade,'edge');
});
// Project the same geometry as the renderer. Silhouette changes should keep
// the crosshair clear and let the player see TIDAL's luminous ring.
function verifyPoses(kit,scene,view,match){
 const key=match.player.blade,mesh=kit.blade(key);
 const camera=new T.PerspectiveCamera(58,16/9,.015,5),ray=new T.Raycaster();
 const point=new T.Vector3(),glove=scene.children[0].children.find(o=>o.isMesh);
 for(const inspection of [0,1]){
  for(let i=0;i<18;i++){
   view.update(match,i*.22,0,inspection,0,0,0);
   scene.updateMatrixWorld();
   const projected=new T.Box3();let closest=Infinity;
   for(const part of mesh.children){
    const pos=part.geometry.attributes.position;
    for(let k=0;k<pos.count;k+=3){
     point.fromBufferAttribute(pos,k).applyMatrix4(part.matrixWorld).project(camera);
     projected.expandByPoint(point);
     closest=Math.min(closest,Math.hypot(point.x*640,point.y*360));
    }
   }
   for(const axis of ['x','y']){
    assert.ok(projected.min[axis]>-1&&projected.max[axis]<1,key+' clipped '+axis);
   }
   if(!inspection)assert.ok(closest>30,key+' obscures the reticle');
   if(key!=='arc')continue;
   let visible=0;
   for(let j=0;j<24;j++){
    const a=j*Math.PI/12;
    point.set(-.096+.027*Math.cos(a),.021+.027*Math.sin(a),-.008).applyMatrix4(mesh.matrixWorld);
    const distance=point.length();
    ray.setFromCamera(point.project(camera),camera);
    const hit=ray.intersectObject(glove)[0];
    if(!hit||hit.distance>distance)visible++;
   }
   assert.ok(visible>=(inspection?16:23),'sleeve covering ring at pose '+i);
  }
 }
}

test('gallery meshes are connected, framed, reusable and distinct in first person',()=>{
 assert.deepEqual(Object.values(BLADES).map(b=>b.label),['전투용 칼','카람빗','발리송']);
 const before=globalThis.document;
 globalThis.document={createElement(){return {getContext(){return {
  createRadialGradient(){return {addColorStop(){}};},fillRect(){},fillText(){}
 };}};}};
 try{
  const kit=modelFactory(T,(key,shapes)=>{if(BLADE_KEYS.includes(key))assertAttached(key,shapes);}),scene=new T.Scene(),view=kit.bladeView(scene);
  const heights=new Set();
  for(const key of BLADE_KEYS){
   const mesh=kit.blade(key);assert.equal(kit.blade(key),mesh);
   assert.equal(mesh.children.length,3);
   const size=new T.Box3().setFromObject(mesh,true).getSize(new T.Vector3());
   assert.ok(size.x>size.y&&size.y>size.z);heights.add(size.y.toFixed(4));
   for(const {geometry:g} of mesh.children){
    const {position,normal,color}=g.attributes;
    assert.ok(position.count>300);
    for(const attr of [position,normal,color]){
     assert.equal(attr.count,position.count);assert.ok(attr.array.every(Number.isFinite));
    }
    assert.ok(g.boundingSphere.radius>0);
    assert.ok(normal.array.some((n,i)=>i%3===2&&n>.8));
    assert.ok(normal.array.some((n,i)=>i%3===2&&n<-.8));
   }
   const {m,p}=arena(key);
   const draw=(inspect=0)=>view.update(m,m.time,0,inspect,0,0,0);
   assert.ok(!draw());m.selectBlade();assert.ok(draw());
   assert.ok(scene.children[0].visible);verifyPoses(kit,scene,view,m);m.swing();
   for(let j=0;j<=32;j++){
    m.time=SWING_TIME*j/32;assert.ok(draw(j%2));scene.updateMatrixWorld();
    assert.ok(mesh.matrixWorld.elements.every(Number.isFinite));
   }
   p.held='flash';assert.ok(!draw());p.held=null;p.alive=false;assert.ok(!draw());
  }
  assert.equal(heights.size,3);
  // 4.0 display bounds in renderer coordinates. Check the complete meshes,
  // including their decorative overlays, independently of camera zoom.
  const old={ar:[.1243,.3201,1.0894],smg:[.1314,.3258,.8091],swift:[.1059,.3601,.7937],
   sniper:[.1257,.3943,1.3127],nival:[.1395,.3371,1.3862],forge:[.1765,.423,1.2963],
   pistol:[.074,.2511,.3151],crown:[.1156,.2519,.4544]};
  for(const [key,[w,h,d]] of Object.entries(old)){
   const box=new T.Box3().setFromObject(kit.equip(key).display,true);
   const size=box.getSize(new T.Vector3());
   assert.ok(size.x<w*.9&&size.y<h*.93&&size.z>d*1.07,key);
   assert.ok(box.min.z>-1.34&&box.max.z<.42,key+' fits contact texture');
  }
 }finally{if(before)globalThis.document=before;else delete globalThis.document;}
});
