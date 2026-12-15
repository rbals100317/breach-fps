// Optional, deterministic soak test. Does not produce or train a bot model.
// npm run simulate runs five different seeds per mode, difficulty, and map.
import assert from 'node:assert/strict';
import {LEVELS} from '../dist/maps.js';
import {DIFFICULTIES,Match,pointBlocked} from '../dist/core.js';
function rngFor(seed){return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);}
const count=Number(process.argv[2]||5);
assert.ok(Number.isSafeInteger(count)&&count>0&&count<=200);
let matches=0,clips=0,stalls=0,passes=0,overlaps=0,observations=0,totalRecovered=0,maxRecovery=0;
const incomplete=[],table=[],throws={frag:0,flash:0,smoke:0};
for(const level of Object.values(LEVELS)){
 for(const mode of ['dm','tactical','relay','cache']){
  let done=0,elapsed=0,first=0,second=0,west=0,east=0,totalRounds=0,plants=0,defuses=0,reroutes=0,recoveries=0,fullScore=0;
  for(const difficulty of Object.keys(DIFFICULTIES)){
   for(let i=0;i<count;i++){
    const seed=0xb409+i*719,dt=1/60;
    const m=new Match({map:level.id,mode,difficulty,spectator:true,rng:rngFor(seed)});
    matches++;
    const visited=new Set(),pending=new Map();
    let stallsAt=0;
    for(let frame=0;frame<(mode==='dm'?301:mode==='relay'?331:2200)*60&&m.phase!=='ended';frame++){
     m.update(dt);
     if(m.bots.stats.stalls!==stallsAt||pending.size){
      for(const a of m.actors){
       const when=pending.get(a.id),origin=a.recoveryOrigin?.when;
       if(when!=null&&(!a.alive||m.phase!=='live'||origin!==when)){
        if(!a.alive||m.phase!=='live'||origin!=null){
         incomplete.push({map:level.id,mode,difficulty,seed,actor:a.id,when,elapsed:m.time-when,
          reason:!a.alive?'eliminated':m.phase!=='live'?'phase changed':'replanned'});
        }
        pending.delete(a.id);
       }
       if(origin!=null&&a.alive&&m.phase==='live')pending.set(a.id,origin);
      }
      stallsAt=m.bots.stats.stalls;
     }
     for(const e of m.events){
      if(e.type==='plant')plants++;
      if(e.type==='toss')throws[e.kind]++;
      if(e.type==='roundEnd'&&e.reason==='폭탄 해체')defuses++;
     }
     m.events.length=0;
     if(m.phase!=='live')continue;
     for(const a of m.actors)if(a.alive){
      observations++;
      assert.ok(Number.isFinite(a.x+a.y+a.z));
      if(pointBlocked(a.x,a.z,.35,m.level))clips++;
      for(const o of m.actors)if(o.id<a.id&&o.alive&&
         (a.x-o.x)**2+(a.z-o.z)**2<.68**2)overlaps++;
      for(const hall of m.level.galleries){
       const b=hall.open;
       if(Math.abs(a.x-b.x)<b.w/2&&Math.abs(a.z-b.z)<b.d/2)visited.add(hall);
      }
     }
    }
    assert.equal(m.phase,'ended',level.id+' '+mode+' '+difficulty+' seed '+seed);
    if(mode==='tactical'){
     assert.equal(Math.max(...m.score),7);totalRounds+=m.round;
    }else if(mode==='relay'){
     assert.ok(m.relay.serial>=2&&Math.max(...m.score)>0&&Math.max(...m.score)<=100);
     assert.equal(m.result,m.score[0]===m.score[1]?-1:Number(m.score[1]>m.score[0]));
     if(Math.max(...m.score)===100)fullScore++;
    }else if(mode==='cache'){
      assert.ok(Math.max(...m.score)<=25);
      assert.equal(m.result,m.score[0]===m.score[1]?-1:Number(m.score[1]>m.score[0]));
      for(const i of [0,1])assert.equal(m.score[i],m.actors.filter(a=>a.team===i).reduce((s,a)=>s+a.corePoints,0));
      if(Math.max(...m.score)===25)fullScore++;
     }else if(m.actors[m.result].kills>=m.fragLimit)fullScore++;
    if(visited.has(level.galleries[0]))first++;
    if(visited.has(level.galleries[1]))second++;
    if(visited.has(level.galleries[2]))west++;
    if(visited.has(level.galleries[3]))east++;
    passes+=m.bots.stats.passes;stalls+=m.bots.stats.stalls;
    maxRecovery=Math.max(maxRecovery,m.bots.stats.maxRecovery);totalRecovered+=m.bots.stats.recovered;
    reroutes+=m.bots.stats.reroutes;recoveries+=m.bots.stats.recovered;
    elapsed+=m.time;done++;
   }
  }
  table.push({map:level.id,mode,done,meanSeconds:+(elapsed/done).toFixed(1),first,second,west,east,totalRounds,plants,defuses,fullScore,reroutes,recoveries});
  console.log(JSON.stringify(table.at(-1)));
 }
}
if(incomplete.length)console.log(JSON.stringify({incomplete}));
console.log(JSON.stringify({matches,observations,clips,passes,stalls,totalRecovered,maxRecovery,overlaps,throws}));
assert.equal(clips,0);

assert.equal(overlaps,0);
