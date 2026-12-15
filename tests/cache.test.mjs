import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import {Match,lineBlocked,pointBlocked} from '../dist/core.js';
import {LEVELS} from '../dist/maps.js';
import {advanceCache,dropCore,CACHE} from '../dist/cache.js';
import {createBeacons,createCoreGuide,coreHUD} from '../dist/beacons.js';
import {summarizeMatch,readRecaps} from '../dist/record.js';
import {makeRecorder,openReplay,validReplay} from '../dist/rewind.js';

const match=(map='port')=>new Match({mode:'cache',map,rng:()=>.42});
function quiet(){
 const m=match();for(const a of m.actors){a.alive=false;a.invulnerable=0;}
 m.time=3;return m;
}
function place(m,index,dx=0){
 const p=m.actors[index],c=m.cache.items[0];
 Object.assign(p,{alive:true,x:c.x+dx,y:0,z:c.z,health:100});
 return p;
}
test('Player eliminations create public objectives. Only collection and denial remove them',()=>{
 const m=quiet(),p=place(m,0),r=place(m,9);
 m.damage(r,400,p);
 assert.equal(m.cache.items.length,2);
 assert.deepEqual(m.score,[0,0]);
 advanceCache(m,1/60,lineBlocked);
 assert.equal(p.corePoints,4);assert.equal(m.cache.items.length,0);
 assert.deepEqual(m.score,[4,0]);
 dropCore(m,p);advanceCache(m,.1,lineBlocked);
 assert.equal(p.denials,1);assert.equal(p.corePoints,4);
 m.damage(p,350,p);assert.equal(m.cache.items.length,0);
});
test('Spawn protection, walls, vertical gaps and opposing ties cannot collect a core',()=>{
 const m=quiet(),p=place(m,0,-.5);
 p.invulnerable=m.time+1;advanceCache(m,.2,lineBlocked);assert.equal(m.cache.items.length,1);
 p.invulnerable=0;advanceCache(m,.2,()=>true);assert.equal(m.cache.items.length,1);
 p.y=2;advanceCache(m,.2,lineBlocked);assert.equal(m.cache.items.length,1);
 p.y=0;const rival=place(m,8,.5);
 advanceCache(m,.2,lineBlocked);assert.equal(m.cache.items.length,1);
 rival.x-=.1;advanceCache(m,.2,lineBlocked);
 assert.deepEqual(m.score,[0,3]);assert.equal(m.cache.items.length,0);
 assert.equal(m.events.filter(e=>e.type==='bank').length,1);
});
test('Expired, repeated, and capacity-limited drops do not award points',()=>{
 const m=quiet();m.time=CACHE.bonusLife;
 place(m,0);advanceCache(m,.1,lineBlocked);assert.equal(m.cache.items.length,0);assert.deepEqual(m.score,[0,0]);
 for(let i=0;i<100;i++)dropCore(m,m.player);
 assert.equal(m.cache.items.length,CACHE.capacity);
 const ids=new Set(m.cache.items.map(c=>c.id));assert.equal(ids.size,CACHE.capacity);
});
test('Clock, extra time, first score, draw and score cap all resolve once',()=>{
 for(const kind of ['clock','overtime','draw','cap']){
  const m=quiet();m.limit=.1;
  if(kind==='clock')m.score[1]=4;
  if(kind==='cap'){m.score[0]=24;place(m,0);}
  advanceCache(m,.1,lineBlocked);
  if(kind==='overtime'||kind==='draw'){
   assert.equal(m.cache.overtime,true);assert.equal(m.phase,'live');
   if(kind==='overtime')place(m,0);
   advanceCache(m,CACHE.extra,lineBlocked);
  }
  assert.equal(m.phase,'ended');assert.equal(m.result,kind==='clock'?1:kind==='draw'?-1:0);
  if(kind==='cap'){assert.equal(m.score[0],25);assert.equal(m.player.corePoints,1);}
  advanceCache(m,1,lineBlocked);
  assert.equal(m.events.filter(e=>e.type==='matchEnd').length,1);
 }
});
test('Core Rush recap and backward scrubbing preserve scores and individual pickups',()=>{
 const m=match(),r=makeRecorder(m);
 const flush=()=>{for(const e of m.events)r.event(e);m.events.length=0;r.capture();};
 flush();m.time=3;
 place(m,0);advanceCache(m,.016,lineBlocked);flush();
 m.time=3.2;dropCore(m,m.player);flush();
 m.time=4;advanceCache(m,.02,lineBlocked);m.endMatch(0);flush();
 const tape=r.finish(512),row=summarizeMatch(m,512);
 assert.ok(validReplay(tape,row));assert.equal(row.denials,1);assert.equal(row.stats[6],3);
 assert.deepEqual(readRecaps({getItem:()=>JSON.stringify([row])}),[row]);
 const replay=openReplay(tape);
 assert.equal(replay.seek(240).cores.length,0);
 assert.equal(replay.seek(193).cores[0].team,0);
 assert.deepEqual(replay.seek(180).score,[3,0]);
 assert.equal(replay.seek(179).cores[0].team,-1);
 assert.deepEqual(replay.seek(179).score,[0,0]);
});
test('All objective beacons share four instanced draws, stay finite, and clear together',()=>{
 const scene=new T.Scene(),views=createBeacons(T,scene),m=match();
 for(let i=0;i<28;i++)dropCore(m,m.actors[i%10]);
 const g=scene.children[0];
 views.render(m.cache.items,2,()=>.23);
 assert.equal(g.children.length,4);
 for(const mesh of g.children){
  assert.equal(mesh.count,29);assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
 }
 const a=Array.from(g.children[0].instanceMatrix.array);
 views.render(m.cache.items,9,()=>.23,true);
 const b=Array.from(g.children[0].instanceMatrix.array);
 views.render(m.cache.items,10,()=>.23,true);
 assert.notDeepEqual(a,b);assert.deepEqual(b,Array.from(g.children[0].instanceMatrix.array));
 views.render(null);assert.equal(g.visible,false);
});
for(const map of Object.keys(LEVELS))test(map+' | valid team return slots and three reachable bonus cores',()=>{
 const m=match(map);
 assert.equal(m.actors.length,10);assert.equal(m.cache.stations.length,3);
 for(const p of m.actors){
  assert.ok(!pointBlocked(p.x,p.z,.4,m.level));
  for(const other of m.actors)if(p!==other)assert.ok(Math.hypot(p.x-other.x,p.z-other.z)>.8);
  for(const s of m.cache.stations){
   assert.ok(!pointBlocked(s.x,s.z,CACHE.radius,m.level));
   assert.ok(m.nav.path(p,s).length>0);
  }
 }
 m.update(1/60);
 assert.ok(m.actors.some(a=>a.intent==='collect'));
});

for(const map of Object.keys(LEVELS))test(map+' | pickup routes respect wall clearance from every spawn',()=>{
 const m=match(map),guide=createCoreGuide(),p=m.player;
 let bends=0;
 for(const q of m.cache.stations){
  m.cache.items=[{...q,team:-1}];
  for(const origin of m.level.spawns){
   p.x=origin.x;p.z=origin.z;guide.clear();
   const result=guide.update(m);assert.ok(result);
   let d=0,last=origin;
   for(const corner of result.path){
    assert.ok(m.nav.clear(last,corner,.36));
    d+=Math.hypot(last.x-corner.x,last.z-corner.z);last=corner;
   }
   assert.ok(Math.hypot(last.x-q.x,last.z-q.z)<.01);
   assert.ok(Math.abs(d-result.distance)<.001);
   if(result.path.length>1)bends++;
   const calls=m.nav.stats.plans;
   guide.update(m);assert.equal(m.nav.stats.plans,calls);
  }
 }
 assert.ok(bends>0);
});
test('Guide immediately switches on pickups, clears on death, can be toggled and respects the score cap',()=>{
 const m=match(),p=m.player,guide=createCoreGuide();
 const bank=m.cache.items[0];
 assert.equal(guide.update(m).core,bank);
 m.cache.items.length=0;assert.equal(guide.update(m),null);
 const extra=dropCore(m,m.actors[7]);assert.equal(guide.update(m).core,extra);
 p.alive=false;assert.equal(guide.update(m),null);
 p.alive=true;p.lifeId++;guide.toggle();assert.equal(guide.update(m),null);
 guide.toggle();assert.equal(guide.update(m).core,extra);
 m.cache.items=[bank];m.score[0]=24;
 const nodes={},$=id=>nodes[id]??={style:{setProperty(){}}};
 coreHUD(m,$,0,guide.update(m));assert.ok($('stationName').textContent.includes('+1'));
 m.limit=7;m.cache.items.length=0;coreHUD(m,$,0,null);
 assert.equal($('stationTime').textContent,'7초');
 assert.equal($('stationName').textContent,'남은 시간');
});
test('Collection animation is bounded, skips reduced motion and cannot cover up a live core',()=>{
 const scene=new T.Scene(),displays=createBeacons(T,scene),floor=()=>0;
 const group=scene.children[0],event={id:18,x:2,z:1,value:3,team:0};
 displays.collect(event,3);displays.render([],3.08,floor);
 assert.ok(group.visible);assert.equal(group.children.length,4);
 const initial=group.children[0].instanceMatrix.array[13];
 displays.render([],3.35,floor);assert.ok(group.children[0].instanceMatrix.array[13]>initial);
 displays.render([],3.4,floor,true);assert.equal(group.visible,false);
 displays.render([],3.51,floor);assert.equal(group.visible,false);
 const live=Array.from({length:CACHE.capacity},(_,i)=>({id:i,x:i*.5,z:3,team:0}));
 for(let i=0;i<90;i++)displays.collect(event,5);
 displays.render(live,5.01,floor);
 for(const mesh of group.children)assert.equal(mesh.count,CACHE.capacity);
 assert.equal(group.children[0].instanceMatrix.array[12],0);
 displays.render(null);displays.render([],5.01,floor);assert.equal(group.visible,false);
});
test('Rewinding into a pickup recreates its half-second animation without restoring the score twice',()=>{
 const m=match(),r=makeRecorder(m);
 for(const e of m.events)r.event(e);m.events.length=0;
 m.time=3;place(m,0);advanceCache(m,.016,lineBlocked);
 for(const e of m.events)r.event(e);r.capture();m.time=5;
 const replay=openReplay(r.finish());
 for(const [tick,items,effects,score] of [[220,0,0,3],[185,0,1,3],[178,1,0,0],[180,0,1,3],[210,0,0,3]]){
  const s=replay.seek(tick);
  assert.equal(s.collected.length,effects);assert.equal(s.cores.length,items);assert.equal(s.score[0],score);
 }
});
test('Both teams can start on either half and keep that assignment on every return',()=>{
 for(const map of Object.keys(LEVELS))for(const first of [.04,.96]){
  let calls=0,seed=420;
  const rng=()=>calls++===0?first:(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  const m=new Match({map,mode:'cache',rng,spectator:true});
  const sign=first<.5?-1:1;
  assert.equal(m.cache.home,sign);assert.equal(m.player.team,0);
  assert.equal(m.cache.items.length,1);assert.equal(m.cache.items[0].team,-1);
  for(let cycle=1;cycle<=3;cycle++){
   m.cache.cycle=cycle;
   for(const actor of m.actors){
    const side=actor.team===0?sign:-sign;
    assert.ok(actor.z*side>=21);
    actor.alive=false;m.spawn(actor);
    assert.ok(actor.z*side>=21);
    assert.ok(!pointBlocked(actor.x,actor.z,.4,m.level));
    assert.ok(m.nav.path(actor,m.cache.stations[cycle-1]).length>0);
   }
  }
  assert.deepEqual(m.score,[0,0]);
 }
});
