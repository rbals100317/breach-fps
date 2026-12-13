import test from 'node:test';
import assert from 'node:assert/strict';
import {Match,pointBlocked,lineBlocked} from '../dist/core.js';
import {LEVELS,groundY} from '../dist/maps.js';
import {RELAY,advanceRelay,onStation} from '../dist/relay.js';
import {readRecaps,summarizeMatch,scoreSeries} from '../dist/record.js';

function relay(map='port',spectator=false){
 let seed=281313;
 const m=new Match({mode:'relay',spectator,map,rng:()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)});
 if(!spectator)m.updateBots=()=>{};
 return m;
}
function warp(a,p){a.x=p.x;a.z=p.z;a.invulnerable=0;}
for(const map of Object.keys(LEVELS)){
 test(map+' | all zones are open, flat, reachable and clear of return slots',()=>{
  const m=relay(map);
  for(const p of m.relay.stations){
   for(let i=0;i<72;i++)for(let r=0;r<=RELAY.radius;r+=.25){
    const x=p.x+r*Math.cos(i*Math.PI/36),z=p.z+r*Math.sin(i*Math.PI/36);
    assert.equal(pointBlocked(x,z,.01,m.level),false,p.label+' '+x+' '+z);
    assert.equal(groundY(m.level,x,z),0);
   }
   for(const a of m.actors){
    assert.ok(!onStation(p,a));assert.ok(Number.isFinite(a.yaw));
    const path=m.nav.plan(a,p,{locked:true}).path;
    assert.ok(path.length);
    const q=path.at(-1);assert.ok(Math.hypot(q.x-p.x,q.z-p.z)<.5);
    for(const b of m.actors)if(b!==a)assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>.8);
   }
  }
 });
 test(map+' | CPU rotation, role split and independent blackboards',()=>{
  const m=relay(map,true);
  for(let i=0;i<47*60;i++){m.update(1/60);m.events.length=0;}
  assert.equal(m.relay.serial,1);assert.ok(m.score[0]+m.score[1]>0);
  assert.ok(m.actors.some(a=>a.stationTime>0));
  assert.equal(m.bots.boards.size,2);
  for(const a of m.actors)if(a.alive&&a.intent==='relay'){
   assert.ok(a.goal&&Math.hypot(a.goal.x-m.relay.point.x,a.goal.z-m.relay.point.z)<4);
  }
 });
}
test('score freezes when contested, no double counting, no credit to protected actors',()=>{
 const m=relay();
 const a=m.player,b=m.actors[1],c=m.actors[5],p=m.relay.point;
 warp(a,p);warp(b,p);warp(c,p);c.invulnerable=2;
 advanceRelay(m,1.41);
 assert.equal(m.relay.owner,0);assert.deepEqual(m.score,[1,0]);assert.equal(c.stationTime,0);
 c.invulnerable=0;advanceRelay(m,2);
 assert.ok(m.relay.contested);assert.equal(m.relay.owner,-1);
 assert.deepEqual(m.score,[1,0]);assert.equal(c.stationTime,2);
 c.alive=false;advanceRelay(m,.6);assert.deepEqual(m.score,[2,0]);
 advanceRelay(m,42);assert.equal(m.relay.point.id,1);assert.equal(m.relay.owner,-1);
 assert.ok(Math.abs(m.relay.seconds-43.99)<1e-6);
});
test('first to 100, clock timeout, tied overtime, sudden lead and draw',()=>{
 for(const [scores,side,expect] of [[[99,20],0,0],[[48,64],null,1],[[40,40],0,0],[[20,20],5,1],[[17,17],null,-1]]){
  const m=relay();
  m.score=[...scores];m.limit=1;
  if(m.score[0]===99)warp(m.player,m.relay.point);
  advanceRelay(m,1);
  if(scores[0]===scores[1]){
   assert.equal(m.relay.overtime,true);assert.equal(m.limit,30);
   if(side!==null)warp(m.actors[side],m.relay.point);
   for(let i=0;i<30*60;i++)m.update(1/60);
  }
  assert.equal(m.phase,'ended');assert.equal(m.result,expect);
  assert.equal(m.events.filter(e=>e.type==='matchEnd').length,1);
  assert.deepEqual(m.timeline.at(-1).slice(1),m.score);
 }
});
test('team life statistics cap damage, avoid duplicate helpers and reset on return',()=>{
 const m=relay(),a=m.player,b=m.actors[1],c=m.actors[5];m.time=3;
 assert.ok(!m.damage(a,100,b));
 m.damage(c,40,b);m.damage(c,30,b);m.damage(c,500,a,true);
 assert.equal(a.damageDone+b.damageDone,100);assert.equal(b.assists,1);
 assert.equal(a.best,1);assert.equal(a.headshots,1);
 assert.ok(!c.alive);m.update(3.1);assert.ok(c.alive);
 assert.equal(c.contributors.size,0);
 m.update(2.1);m.damage(c,500,a);assert.equal(b.assists,1);
 assert.equal(a.best,2);assert.equal(a.damageDone+b.damageDone,200);
 m.damage(a,500,m.actors[6]);assert.equal(a.streak,0);assert.equal(a.best,2);
});
test('recap safely round-trips all modes, tracks lead changes, handles invalid history',()=>{
 const rows=[];
 for(const mode of ['dm','relay','tactical']){
  const m=new Match({mode});
  m.time=33;
  if(mode==='dm')m.player.kills=2;else m.score[0]=2;
  m.trackScore();m.time=44;
  if(mode==='dm')m.actors[7].kills=3;else m.score[1]=3;
  m.endMatch(mode==='dm'?7:1);
  const row=summarizeMatch(m,88);
  assert.deepEqual(row.score,[2,3]);assert.equal(row.result,1);
  assert.deepEqual(row.points,[[0,0,0],[33,2,0],[44,2,3]]);
  assert.ok(!scoreSeries(row,1).includes('NaN'));
  rows.push(row);
 }
 assert.deepEqual(readRecaps({getItem:()=>JSON.stringify([...rows,{},null])}),rows);
 assert.equal(readRecaps({getItem:()=>JSON.stringify(Array(20).fill(rows[0]))}).length,12);
 assert.deepEqual(readRecaps({getItem:()=>'{]'}),[]);
});
test('fast line query matches reference including flat axes and overhead volumes',()=>{
 let seed=53;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const point=()=>({x:rand()*72-36,z:rand()*90-45,y:rand()*5});
 for(const level of Object.values(LEVELS)){
  for(let i=0;i<1500;i++){
   const a=point(),b=point();
   if(i%3===0)a.x=b.x;
   if(i%3===1)a.z=b.z;
   if(i%5===0)a.y=b.y;
   const expected=level.occluders.some(o=>{
    let lo=0,hi=1;
    for(const [k,min,max] of [['x',o.x-o.w/2,o.x+o.w/2],['z',o.z-o.d/2,o.z+o.d/2],['y',o.bottom||0,o.h]]){
     const v=b[k]-a[k];
     if(Math.abs(v)<1e-8){if(a[k]<min||a[k]>max)return false;}
     else{
      const l=(min-a[k])/v,h=(max-a[k])/v;
      lo=Math.max(lo,Math.min(l,h));hi=Math.min(hi,Math.max(l,h));
      if(lo>hi)return false;
     }
    }
    return hi>0&&lo<1;
   });
   assert.equal(lineBlocked(a,b,level),expected);
  }
 }
});
