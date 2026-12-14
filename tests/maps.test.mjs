import test from 'node:test';
import assert from 'node:assert/strict';
import {LEVELS,locationName,BOUNDS} from '../dist/maps.js';
import {NavGrid,Match,moveActor,dist,lineBlocked,pointBlocked} from '../dist/core.js';

function seeded(seed){
 return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
for(const map of Object.values(LEVELS)){
 const {id,sites,spawns}=map;
 test(id+' | navigate every pair of spawn and objective locations with the actual actor radius',()=>{
  const nav=new NavGrid(map);
  assert.ok(!nav.field(0).includes(-1),'isolated walkable mesh cell');
  const teams=[BOUNDS.spawnZ,-BOUNDS.spawnZ].flatMap(z=>[0,1,2,3,4].map(i=>({x:(i-2)*2.2,z})));
  const locations=[...spawns,...sites,...teams];
  for(const start of locations){
   assert.equal(pointBlocked(start.x,start.z,.4,map),false);
   for(const goal of locations){
    const a={...start};
    for(const step of nav.path(start,goal)){
     assert.ok(!lineBlocked(a,step,map),'path passes through a wall');
     // Funnel segments can run the full length of a lane. Scale the
     // time budget by distance, retaining a fixed allowance for sliding.
     let ticks=0;
     const limit=Math.ceil(dist(a,step)/.06)+9;
     while(dist(a,step)>.24){
      assert.ok(++ticks<limit,'stalled at '+JSON.stringify({a,step}));
      const scale=.06/dist(a,step);
      moveActor(a,(step.x-a.x)*scale,(step.z-a.z)*scale,map);
     }
     assert.ok(!pointBlocked(a.x,a.z,.35,map));
    }
    assert.ok(dist(a,goal)<.65);
   }
  }
  for(const site of sites)assert.ok(locationName(map,site).includes(site.name+' 구역'));
 });
 for(const [i,site] of sites.entries()){
  test(id+' | CPU can reach, plant and defuse at '+site.name,()=>{
   const match=new Match({map:id,mode:'tactical',rng:seeded(98)});
   match.round=6;match.newRound();match.roundSite=i;
   match.phase='live';match.phaseTime=100;
   match.actors.forEach(a=>{if(a.id!==0&&a.id!==5)a.alive=false;});
   match.player.health=1e6;
   Object.assign(match.player,{x:26,z:-32});
   for(let k=0;k<60*60&&match.bomb.state!=='planted';k++)match.update(1/60);
   assert.equal(match.bomb.state,'planted');assert.equal(match.bomb.site,site.name);
   const defender=match.actors[1];defender.alive=true;
   match.actors[5].alive=false;
   for(let k=0;k<40*60&&match.phase==='live';k++)match.update(1/60);
   assert.equal(match.bomb.state,'defused');
  });
 }
 test(id+' | deathmatch resolves on all CPU levels without wall penetration',()=>{
  for(const difficulty of ['easy','normal','hard']){
   const m=new Match({map:id,difficulty,rng:seeded(201)});
   for(let n=0;n<300*60+2&&m.phase!=='ended';n++){
    m.update(1/60);
    if(n%20===0)for(const a of m.actors)assert.ok(!pointBlocked(a.x,a.z,.35,map));
   }
   assert.equal(m.phase,'ended');
   assert.ok(m.actors[m.result].kills>0);
  }
 });
}

test('A corner between a CPU and a planted objective blocks interaction',()=>{
 const m=new Match({mode:'tactical',map:'port'});
 m.phase='live';m.phaseTime=90;
 const defender=m.actors[5];
 Object.assign(defender,{x:-2.37,z:2.2});
 Object.assign(m.bomb,{state:'planted',carrier:null,x:-3.5,z:3.55,timer:40});
 assert.equal(m.nearObjective(defender),false);
 m.interact(defender,true,6);
 assert.equal(m.bomb.progress,0);
 defender.z=3.66;
 assert.equal(m.nearObjective(defender),true);
});
import {groundY} from '../dist/maps.js';
for(const map of Object.values(LEVELS)){
 test(map.id+' | steps are accessible, rise consistently and have matching ray volumes',()=>{
  for(const stair of map.stairs){
   const {dir,width,minZ,maxZ,rise,steps}=stair;
   const z=(minZ+maxZ)/2;
   let h=0;
   for(let u=width+.08;u>.42;u-=.061){
    const x=dir*(BOUNDS.x-u);
    assert.ok(!pointBlocked(x,z,.34,map));
    const stepY=groundY(map,x,z);
    assert.ok(stepY>=h&&stepY-h<=rise+.001);
    const geom=Math.max(0,...steps.filter(b=>Math.abs(b.x-x)<=b.w/2).map(b=>b.h));
    assert.ok(Math.abs(geom-stepY)<.001);
    h=stepY;
   }
   assert.equal(h,steps.at(-1).h);
  }
 });
}

// The previous mesh area (actor radius and safety margin included) makes
// the expansion measurable even if more decorative sets are added later.
const originalArea={alpine:2626.728,akari:2665.323,solara:2596.834,port:2790.947};
for(const level of Object.values(LEVELS)){
 test(level.id+' | new perimeter is playable, connected and represented in both modes',()=>{
  const nav=new NavGrid(level);
  const area=nav.nodes.reduce((sum,n)=>sum+(n.x1-n.x0)*(n.z1-n.z0),0);
  if(level.id==='orbit'){
   // Built on the full playing field, with no previous smaller version.
   assert.ok(area/(4*BOUNDS.x*BOUNDS.z)>.58);
  }else assert.ok(area/originalArea[level.id]>2.3);
  assert.ok(level.galleries.length>=4);
  assert.equal(level.spawns.filter(p=>Math.abs(p.x)>28||Math.abs(p.z)>34).length,8);
  for(const s of level.spawns){
   const eye={x:s.x,y:groundY(level,s.x,s.z)+1.64,z:s.z};
   const ahead={x:s.x-6*Math.sin(s.yaw),y:eye.y,z:s.z-6*Math.cos(s.yaw)};
   assert.ok(!lineBlocked(eye,ahead,level),'spawn faces a nearby wall');
  }
  const m=new Match({mode:'tactical',map:level.id,rng:seeded(7)});
  for(const a of m.actors){
   assert.equal(Math.abs(a.z),BOUNDS.spawnZ);
   assert.ok(!pointBlocked(a.x,a.z,.42,level));
   const site=level.sites[a.id%2];
   const path=m.nav.path(a,site);
   assert.ok(dist(path.at(-1),site)<.01);
  }
 });
}
