import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import {createCasings} from '../dist/casings.js';
import {createFootprints,stepSurface} from '../dist/footfalls.js';
import {Match,WEAPONS} from '../dist/core.js';
import {groundY} from '../dist/maps.js';
import {renderReport,FX_RATE} from '../dist/sound.js';
import {renderFootstep,renderBrass,renderBlast,renderGlass,renderImpact} from '../dist/foley.js';
import {cameraKick,hitSignals,hitBearing} from '../dist/feedback.js';
import {surfaceIndex,createScars} from '../dist/scars.js';
import {terrainRelief} from '../dist/terrain.js';

function power(take,seconds){
 const n=Math.round(seconds*FX_RATE);
 let total=0;
 for(const side of take)for(let j=0;j<n;j++)total+=side[j]**2;
 return total/n;
}

test('Each room preserves the first attack, and its own stereo decay',()=>{
 for(const key in WEAPONS){
  for(const room of ['open','hall']){
   const first=renderReport(key,0,room),later=renderReport(key,2,room);
   for(const duration of [.012,.045]){
    const db=Math.abs(10*Math.log10(power(first,duration)/power(later,duration)));
    assert.ok(db<.13,key+' '+room+' '+db);
   }
   assert.notDeepEqual(first[0].slice(-1600),first[1].slice(-1600));
  }
  assert.notEqual(renderReport(key,0,'hall')[0].length,renderReport(key)[0].length);
 }
});

test('Seven floor mixes, contacts and impact cues have distinct bounded samples',()=>{
 const signatures=new Set();
 function check(data){
  assert.ok(data.length>400&&data.every(x=>Math.abs(x)<1));
  assert.equal(Math.abs(data[0]),0);assert.equal(Math.abs(data.at(-1)),0);
  const code=Array.from(data.slice(512,524)).join('|');
  assert.ok(!signatures.has(code));signatures.add(code);
 }
 for(const name of ['deck','stair','hall','stone','pier','rain','powder']){
  for(const variant of [0,1]){check(renderFootstep(name,variant));check(renderBrass(name,variant));}
 }
 for(const render of [renderBlast,renderGlass,renderImpact])check(render());
 assert.ok(power([renderBrass('deck')],.08)>power([renderBrass('powder')],.08));
});

test('Seven camera profiles separate lasting displacement from transient spring and are frame independent',()=>{
 const heights=new Set();
 for(const key in WEAPONS){
  const single=cameraKick(),many=cameraKick(),aimed=cameraKick();
  const base=single.fire(key);many.fire(key);aimed.fire(key,true);
  heights.add(single.state.pitch);
  assert.ok(base.pitch>0&&Number.isFinite(base.yaw)&&aimed.state.pitch<single.state.pitch);
  single.tick(.2);for(let i=0;i<12;i++)many.tick(1/60);
  assert.ok(Math.abs(single.state.pitch-many.state.pitch)<1e-9);
  assert.ok(Math.abs(single.state.yaw-many.state.yaw)<1e-9);
  const before=many.state.pitch;
  many.fire(key);assert.equal(many.state.chain,2);assert.ok(many.state.pitch>before);
  many.tick(3.1);assert.equal(many.state.pitch,0);assert.equal(many.state.yaw,0);
  many.fire(key);assert.equal(many.state.chain,1);
  many.reset();assert.equal(many.state.chain,0);
 }
 assert.equal(heights.size,7);
});

test('Damage cues use actual lost health and the event location, then merge only adjacent angles',()=>{
 const m=new Match({mode:'dm'}),a=m.player;
 m.phase='live';a.invulnerable=0;a.health=100;a.armor=50;
 assert.ok(m.damage(a,25,a,false,'frag',{x:a.x-4,z:a.z}));
 const e=m.events.findLast(e=>e.type==='hit');
 assert.equal(e.hp,a.health);assert.equal(e.loss,100-a.health);assert.ok(e.loss<25);
 assert.equal(hitBearing(e.dx,e.dz),-Math.PI/2);assert.equal(hitBearing(0,0),null);
 const h=hitSignals(),arcs=()=>h.state.marks.filter(m=>m.age<.86).length;
 h.hit(e.loss,e.hp,hitBearing(e.dx,e.dz),0);h.tick(.11,e.hp);
 h.hit(8,e.hp-8,-1.6,0);assert.equal(arcs(),1);
 h.hit(4,e.hp-12,1.1,0);assert.equal(arcs(),2);
 assert.equal(h.state.loss,e.loss+12);assert.equal(h.state.trail,100);
 h.tick(.96,28);assert.equal(arcs(),0);assert.ok(h.state.critical>0);
 h.hit(2,26,null,0);assert.equal(h.state.loss,2);assert.equal(arcs(),0);
 h.reset();assert.equal(h.state.loss,0);assert.equal(h.state.critical,0);
});

function facade(){
 const root=new T.Group(),level={id:'orbit',solids:[],stairs:[]};
 const floor=new T.Mesh(new T.PlaneGeometry(48,48),new T.MeshLambertMaterial());
 root.add(floor);
 const index=surfaceIndex();index.register(0,1.5,.1,1,1,.02,0,'glass');
 const scars=createScars(T,root,level,floor,index);
 const ray=new T.Vector3(0,0,-1);
 const hit={point:new T.Vector3(0,1.5,0),object:new T.Object3D(),face:{normal:new T.Vector3(0,0,1)}};
 return {scars,index,hit,ray,floor,level};
}

test('The pane cracks at the contact, breaks once, sheds transient fragments and clears next round',()=>{
 const {scars,index,ray,hit}=facade(),read=scars.snapshot;
 assert.equal(index.trace(hit.point,ray.clone().negate()),null);
 assert.equal(scars.strike(hit,ray).glass,true);scars.step(.016);
 assert.equal(read().marks,1);assert.equal(read().damaged,1);assert.equal(read().shattered,0);
 assert.ok(read().fragments>0);scars.strike(hit,ray);assert.equal(read().shattered,1);assert.equal(read().marks,0);
 assert.equal(scars.strike(hit,ray).glass,false);
 for(let i=0;i<180;i++)scars.step(1/60);
 assert.equal(read().fragments,0);assert.equal(read().shattered,1);
 hit.point.x=2;for(let i=0;i<300;i++)scars.strike(hit,ray);
 assert.equal(read().marks,256);
 scars.clear();assert.deepEqual(read(),{panes:1,marks:0,shattered:0,damaged:0,fragments:0,pits:0});
 assert.equal(scars.blast({x:0,y:1.6,z:1}),1);assert.equal(read().shattered,1);assert.equal(read().pits,0);
});

test('A new crater removes unsupported decals and refits resting cases, with no duplicate contact sounds',()=>{
 const {scars,floor,level}=facade();
 const local={...level,galleries:[],relief:scars.height},a=new T.Group(),b=new T.Group();
 const cases=createCasings(T,a,2),prints=createFootprints(T,b);
 cases.emit('ar',new T.Vector3(0,1.32,0),null,1,true);
 for(let i=0;i<160;i++)cases.advance(1/90,local);
 const points=a.children[0].instanceMatrix.array,x=points[12],z=points[14],base=points[13];
 const up=new T.Vector3(0,1,0),ray=up.clone().negate();
 for(const px of [x,x+5]){
  scars.strike({point:new T.Vector3(px,0,z),object:floor,face:{normal:up}},ray);
  prints.stamp(stepSurface(local,px,z),{x:px,z,y:0,yaw:0},1,1);
 }
 assert.equal(scars.snapshot().marks,2);
 scars.blast({x,y:.16,z});cases.refit(local);prints.refit(local);
 cases.advance(.04,local,()=>assert.fail('unexpected contact'));
 assert.equal(scars.snapshot().marks,1);
 const stamps=b.children[0].geometry.attributes.contact;
 assert.equal(stamps.getW(0),0);assert.equal(stamps.getW(1),1);
 assert.ok(Math.abs(points[13]-base-groundY(local,x,z))<1e-6);
 assert.ok(points[13]<-.125);
});

test('Local terrain subdivision follows floor height, shares no state with other matches and resets',()=>{
 const {scars,level,floor}=facade(),original=floor.geometry;
 const local={...level,relief:scars.height};
 scars.blast({x:0,y:.16,z:0});
 assert.ok(groundY(local,0,0)<-.14);assert.equal(groundY(level,0,0),0);
 assert.equal(groundY(local,4,4),0);
 const geometry=floor.geometry;
 assert.ok(geometry.index.count>6&&geometry.attributes.position.array.every(Number.isFinite));
 assert.ok(geometry.attributes.normal.array.every(Number.isFinite));
 floor.rotation.x=-Math.PI/2;floor.updateMatrixWorld();
 const ray=new T.Raycaster();ray.ray.direction.set(0,-1,0);
 for(const [x,z] of [[.015,.011],[.102,-.103],[.413,-.628],[-.802,.669],[-.536,-.327],[7,7]]){
  ray.ray.origin.set(x,2,z);
  const [contact]=ray.intersectObject(floor,false);
  assert.ok(Math.abs(contact.point.y-groundY(local,x,z))<1e-6);
 }
 scars.clear();assert.equal(floor.geometry,original);assert.equal(groundY(local,0,0),0);
 const snow=terrainRelief('alpine'),deck=terrainRelief('orbit');
 snow.dig(0,0);deck.dig(0,0);assert.ok(snow.sample(0,0)<deck.sample(0,0));
 snow.dig(0,0);assert.equal(snow.pits.length,1);
 for(let i=1;i<=16;i++)snow.dig(i*3,0);
 assert.equal(snow.pits.length,16);assert.equal(snow.sample(0,0),0);
});