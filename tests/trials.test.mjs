import test from 'node:test';
import assert from 'node:assert/strict';
import {LEVELS} from '../dist/maps.js';
import {pointBlocked} from '../dist/core.js';
import {circuits,createTrial,readTrial,trialClock,trialSectors,traceInterval} from '../dist/trials.js';

function finish(trial,delay=0){
 const {state:s}=trial,p=s.player;
 s.keys.add('KeyW');s.keys.add('ShiftLeft');
 const actions=new Set();
 for(let i=0;i<4800&&!s.finished;i++){
  const target=s.gates[s.index];
  if(i===10&&delay){
   trial.interrupt();for(let n=0;n<delay;n++)trial.tick(p.yaw);
   s.keys.add('KeyW');s.keys.add('ShiftLeft');
  }
  const x=p.x-target.x,z=p.z-target.z,d=Math.hypot(x,z);
  if(d<3.17&&!actions.has(s.index)){
   if(target.kind==='jump')trial.press('Space');
   if(target.kind==='low')trial.press('KeyC');
   actions.add(s.index);
  }
  trial.tick(Math.atan2(x,z));
 }
 assert.ok(s.finished,'reached gate '+s.index+' at '+p.x+', '+p.z);
 assert.equal(s.splits.length,s.gates.length-1);
 return s.frames;
}
const memory=()=>{
 const data=new Map();
 return {setItem:(k,v)=>data.set(k,v),getItem:k=>data.get(k)};
};
for(const [id,level] of Object.entries(LEVELS)){
 test(id+' | each gate connects to the next with generous clearance and the real controller finishes the lap',()=>{
  const store=memory(),trial=createTrial(level,store),{state:s}=trial;
  const {gates}=s;
  assert.ok(gates.some(g=>g.kind==='low')&&gates.some(g=>g.kind==='jump'));
  for(let i=1;i<gates.length;i++){
   const a=gates[i-1],b=gates[i];
   for(let n=0;n<=100;n++)assert.equal(pointBlocked(a.x+(b.x-a.x)*n/100,a.z+(b.z-a.z)*n/100,.89,level),false,'leg '+i);
  }
  for(let i=0;i<100;i++)trial.tick(s.player.yaw);
  assert.equal(s.frames,0);
  const score=finish(trial);
  assert.ok(s.saved&&s.improved);
  assert.equal(s.best.trace.length,1+Math.floor(score/traceInterval));
  assert.deepEqual(readTrial(id,store),s.best);
  for(let i=0;i<30;i++)trial.tick(0);
  assert.equal(s.frames,score);
  trial.restart();assert.equal(s.frames,0);assert.equal(s.keys.size,0);
  assert.ok(finish(trial,99)>score);
  assert.equal(s.improved,false);assert.equal(readTrial(id,store).frames,score);
 });
}
test('Practice times remain separate from ordinary matches and survive unavailable/corrupt storage',()=>{
 assert.equal(trialClock(3671),'01:01.183');
 const store=memory();
 store.setItem('breach-run1-port','invalid');
 assert.equal(readTrial('port',store),null);
 const denied={getItem(){throw Error('denied')},setItem(){throw Error('full')}};
 const t=createTrial(LEVELS.port,denied);
 finish(t);assert.equal(t.state.saved,false);assert.ok(t.state.improved);
 assert.notEqual(t.state.previous,t.state.best);
 t.restart();assert.equal(t.state.previous,t.state.best);
 assert.deepEqual(Object.keys(circuits).sort(),Object.keys(LEVELS).sort());
});
test('A missed movement cue can be retried inside the gate and cannot award two splits',()=>{
 const t=createTrial(LEVELS.orbit),s=t.state;
 s.running=true;s.index=2;
 const g=s.gates[2];s.player.x=g.x;s.player.z=g.z;t.tick(0);
 assert.ok(s.needAction);assert.equal(s.splits.length,0);
 t.press('Space');for(let i=0;i<20;i++)t.tick(0);
 assert.equal(s.index,3);assert.equal(s.splits.length,1);
});

test('Sector times partition a lap at actual gates and compare individual segments with the previous best',()=>{
 for(const level of Object.values(LEVELS)){
  const t=createTrial(level),s=t.state;
  assert.deepEqual(trialSectors(s),[]);
  const initial=finish(t,97),first=trialSectors(s);
  assert.equal(first.length,3);
  assert.equal(first[0].from,0);assert.equal(first[2].to,s.splits.length);
  assert.equal(first.reduce((n,a)=>n+a.frames,0),initial);
  for(const [i,part] of first.entries()){
   assert.ok(part.to>part.from&&part.frames>0);assert.equal(part.delta,null);
   if(i>0)assert.equal(part.from,first[i-1].to);
  }
  t.restart();const second=finish(t);assert.ok(second<initial);
  const stats=trialSectors(s);
  assert.equal(stats.reduce((n,a)=>n+a.delta,0),second-initial);
  for(const [i,part] of stats.entries())assert.equal(part.delta,part.frames-first[i].frames);
 }
});
