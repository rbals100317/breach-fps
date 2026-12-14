import test from 'node:test';
import assert from 'node:assert/strict';
import {practiceRound,practiceRecords,EXERCISES,targetRadius} from '../dist/practice.js';
import {skinSelections,PRINTS} from '../dist/skins.js';
import {WEAPONS} from '../dist/core.js';
import {BLADE_KEYS} from '../dist/blades.js';

function memory(){
 const map=new Map();
 return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
}
test('all six finishes and stock save independently and can be applied or reset together',()=>{
 const keys=[...Object.keys(WEAPONS),...BLADE_KEYS],store=memory();
 const rack=skinSelections(keys,store);
 assert.equal(keys.length,8);assert.equal(new Set(PRINTS.map(p=>p.id)).size,7);
 assert.equal(rack.get('ar'),'stock');
 for(const {id} of PRINTS){
  assert.ok(rack.set('ar',id));
  assert.equal(skinSelections(keys,store).get('ar'),id);
  assert.equal(rack.get('edge'),'stock');
 }
 assert.ok(!rack.set('ghost','grid'));assert.ok(!rack.set('edge','invalid',true));
 assert.ok(rack.set('edge','tide',true));
 const next=skinSelections(keys,store);
 assert.ok(keys.every(k=>next.get(k)==='tide'));
 next.set('ar','stock',true);
 assert.ok(keys.every(k=>skinSelections(keys,store).get(k)==='stock'));
});
test('blocked and malformed storage do not block skin changes or scoring',()=>{
 for(const store of [undefined,{getItem(){return '{';},setItem(){throw Error('blocked');}}]){
  const r=skinSelections(['edge'],store);r.set('edge','dawn');assert.equal(r.get('edge'),'dawn');
  const best=practiceRecords(store);assert.equal(best.best('still',30),0);
  best.record({phase:'finished',duration:30,timeToGo:0,score:420,mode:'still'});
  assert.equal(best.best('still',30),420);
 }
});
const tapFirst=r=>{const p=r.state.targets[0];return r.tap(p.x*6.55,p.y*2.43,6.55,2.43);};
for(const drill of EXERCISES)test(drill.id+' | targets remain in bounds and apart, scoring obeys pause, expiry and cap',()=>{
 const r=practiceRound({mode:drill.id,random:()=>.2});
 const s=r.state;
 assert.equal(tapFirst(r),null);assert.equal(s.shots,0);r.start();
 for(let i=0;i<120;i++){
  r.tick(.1);
  for(const a of s.targets){
   assert.ok(Math.abs(a.x)<=1&&Math.abs(a.y)<=1);
   for(const b of s.targets)if(a!==b)assert.ok(Math.hypot((a.x-b.x)*2.45,(a.y-b.y)*2.43)>targetRadius*2);
  }
  const t=s.targets[0],x=t.x,y=t.y;
  assert.equal(tapFirst(r).points,100+10*Math.min(10,i));
  assert.ok(t.x!==x||t.y!==y);
 }
 assert.equal(s.maxCombo,120);assert.equal(s.shots,120);assert.equal(r.accuracy,100);
 r.tap(20,20,6.55,2.43);assert.equal(s.combo,0);assert.equal(r.accuracy,99);
 r.pause();const snapshot=JSON.stringify(s);
 r.tick(12);tapFirst(r);assert.equal(JSON.stringify(s),snapshot);
 r.start();r.tick(35);assert.equal(s.elapsed,30);assert.equal(s.phase,'finished');
 const n=s.shots;assert.equal(tapFirst(r),null);assert.equal(n,s.shots);
});
test('reaction timeouts reset only the streak and untimed practice has no deadline',()=>{
 const r=practiceRound({mode:'pulse',duration:0});
 r.start();tapFirst(r);r.tick(1.6);
 assert.equal(r.state.combo,0);assert.equal(r.state.shots,1);assert.equal(r.state.expired,1);
 r.tick(3600);assert.equal(r.state.phase,'live');r.finish();
 assert.equal(practiceRecords(memory()).record(r.state),false);
});
test('records require a full timed round and are separate per exercise and duration',()=>{
 const store=memory(),book=practiceRecords(store),r=practiceRound();
 r.start();tapFirst(r);assert.equal(book.record(r.state),false);
 r.tick(30);assert.equal(book.record(r.state),true);
 assert.equal(book.record(r.state),false);
 assert.equal(practiceRecords(store).best('still',30),100);
 assert.equal(book.best('still',60),0);assert.equal(book.best('drift',30),0);
 const early=practiceRound({duration:60});early.start();tapFirst(early);early.finish();
 assert.equal(book.record(early.state),false);
});
test('moving targets follow the clock across refresh rates',()=>{
 const simulate=hz=>{const r=practiceRound({mode:'drift'});r.start();for(let j=0;j<hz*5;j++)r.tick(1/hz);return r.state.targets;};
 const fast=simulate(240);
 simulate(30).forEach((p,i)=>assert.ok(Math.abs(p.x-fast[i].x)<1e-8));
});
