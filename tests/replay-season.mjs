// Run with node tests/replay-season.mjs 1 for one complete 60-game pass.
// The seed series is intentionally different from the general season test.
import assert from 'node:assert/strict';
import {Match,DIFFICULTIES,pointBlocked} from '../dist/core.js';
import {LEVELS} from '../dist/maps.js';
import {makeRecorder,openReplay} from '../dist/rewind.js';
import {readTape,writeTape} from '../dist/tape-file.js';
import {bestMoments,markedMoments} from '../dist/moments.js';
const count=Number(process.argv[2]||1);
const checkMarkers=process.argv.includes('--bookmarks');
const compareSides=process.argv.includes('--sides');
assert.ok(Number.isInteger(count)&&count>0&&count<=100);
const digits=x=>Math.round(x*1000)/1000;
function objective(m){
 if(m.cache)return m.cache.items.map(c=>[c.id,c.team,c.x,c.z]).join();
 if(m.relay)return [m.relay.point.id,m.relay.owner,m.relay.contested,m.relay.overtime].join();
 return m.bomb?.state||'';
}
function current(s,mode){
 if(mode==='cache')return s.cores.map(c=>[c.id,c.team,c.x,c.z]).join();
 return objective(s);
}
function run(map,mode,difficulty,seed,fixedHome=0){
 let state=seed;
 // In the paired comparison, supply the side draw separately. Both fixed
 // halves then use exactly the same seeded sequence for the rest of play.
 let homeDraw=fixedHome;
 const rng=()=>{
  if(homeDraw){const sign=homeDraw;homeDraw=0;return sign>0?.75:.25;}
  return (state=Math.imul(state,1664525)+1013904223>>>0)/4294967296;
 };
 const m=new Match({map,mode,difficulty,spectator:true,rng});
 if(fixedHome)assert.equal(m.cache.home,fixedHome);
 const record=makeRecorder(m),notebook=[];
 const pump=()=>{
  for(const e of m.events)record.event(e);
  m.events.length=0;record.capture();
 };
 const write=tick=>notebook.push({
  tick,score:m.standings().join(),phase:m.phase,round:m.round,goal:objective(m),
  roster:m.actors.map(a=>[a.x,a.z,a.alive,a.health,a.lifeId])
 });
 pump();write(0);
 let checked=0,clips=0,overlaps=0,markers=0;
 const viewerIds=[];
 for(let tick=1;tick<=2200*60&&m.phase!=='ended';tick++){
  m.update(1/60);pump();
  if(checkMarkers&&tick%277===4&&m.phase==='live'&&markers<24){
   const focus=markers%5;
   assert.equal(record.markMoment(focus),++markers);
   assert.equal(record.markMoment(focus),0);
   viewerIds.push(focus);
  }
  if(tick%23===0||m.phase==='ended')write(tick);
  if(m.phase!=='live'||tick%7)continue;
  for(const a of m.actors)if(a.alive){
   checked++;
   if(pointBlocked(a.x,a.z,.35,m.level))clips++;
   for(const b of m.actors)if(b.id<a.id&&b.alive&&(a.x-b.x)**2+(a.z-b.z)**2<.68**2)overlaps++;
  }
 }
 assert.equal(m.phase,'ended');
 const encoded=writeTape(record.finish(1)),tape=readTape(encoded);
 assert.ok(tape);const viewer=openReplay(tape);
 if(checkMarkers){
  const items=tape.events.filter(e=>e.kind==='bookmark');
  const cuts=markedMoments(tape);
  assert.deepEqual(items.map(e=>e.a),viewerIds);
  for(const item of items)assert.ok(cuts.some(c=>c.focus===item.a&&c.from<=item.t&&item.t<=c.to));
  for(let i=0;i<cuts.length;i++){
   const c=cuts[i];
   assert.equal(viewer.seek(c.from).round,viewer.seek(c.to).round);
   if(i)assert.ok(cuts[i-1].to<c.from);
  }
 }
 const reel=bestMoments(tape);
 assert.ok(reel.length<=5);
 for(let i=0;i<reel.length;i++){
  const segment=reel[i];
  assert.ok(segment.from<=segment.event.t&&segment.event.t<=segment.to&&segment.to<=tape.duration);
  if(i)assert.ok(reel[i-1].to<segment.from);
  assert.ok(viewer.seek(segment.from).actors[segment.focus]);
 }
 let drift=0,peak=0;
 for(const ref of notebook.reverse()){
  const s=viewer.seek(ref.tick);
  if(s.score.join()!==ref.score||s.round!==ref.round||s.phase!==ref.phase||ref.goal!==current(s,mode))drift++;
  for(const a of s.actors){
   const [x,z,alive,hp,life]=ref.roster[a.id];
   if(a.alive!==alive||hp!==a.health||life!==a.lifeId)drift++;
   if(alive)peak=Math.max(peak,Math.hypot(x-a.x,z-a.z));
  }
 }
 return {map,mode,difficulty,seed,home:m.cache?.home,winner:m.result,elapsed:digits(m.time),checks:notebook.length,
  size:encoded.byteLength,markers,highlights:reel.length,peak:digits(peak),drift,clips,overlaps,checked};
}
if(compareSides){
 for(const map of Object.keys(LEVELS)){
  const games={fixed:0,flipped:0,random:0};
  for(let pass=0;pass<count;pass++){
   for(const level of Object.keys(DIFFICULTIES)){
    for(const [label,side] of [['fixed',1],['flipped',-1],['random',0]]){
     const out=run(map,'cache',level,0x61fc+pass*5413,side);
     assert.equal(out.drift+out.clips+out.overlaps,0);
     if(out.winner===0)games[label]++;
    }
   }
  }
  console.log(JSON.stringify({map,perGroup:count*3,wins:games}));
 }
}else for(let pass=0;pass<count;pass++){
 const batch=[];
 for(const map of Object.keys(LEVELS))for(const mode of ['cache','relay','dm','tactical'])
  for(const difficulty of Object.keys(DIFFICULTIES)){
   const seed=(checkMarkers?0xe917:0x61fc)+pass*5413;
   const result=run(map,mode,difficulty,seed);
   batch.push(result);
   assert.equal(result.drift,0,JSON.stringify(result));
   assert.equal(result.clips+result.overlaps,0,JSON.stringify(result));
  }
 console.log(JSON.stringify(batch));
}
