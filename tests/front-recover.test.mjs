import test from 'node:test';
import assert from 'node:assert/strict';
import {FrontMatch} from '../dist/front-match.js';
import {Ashfall} from '../dist/ashfall.js';
import {Mirage} from '../dist/mirage.js';
import {Saltwind} from '../dist/saltwind.js';
import {beginInterruption,storeInterruption,findInterruption,interruptionGuard} from '../dist/front-recover.js';

function slot(){
  const rows=new Map();
  return {getItem:k=>rows.get(k),setItem:(k,v)=>rows.set(k,v),removeItem:k=>rows.delete(k),rows};
}
const worlds=[
  ['Saltwind',()=>new Saltwind(),'scout'],
  ['Ashfall',()=>new Ashfall(),'vector'],
  ['Mirage attack',()=>new Mirage(false),'atlas'],
  ['Mirage defence',()=>new Mirage(true),'spire']
];
for(const [name,create,ride] of worlds)test(name+' restores a live match, terrain, shared occupants, AI clock and camera',()=>{
  const map=create(),storage=slot();
  const g=new FrontMatch(map,{seed:1452,ride,spawn:map.starts?.[0]??0,difficulty:'hard'});
  beginInterruption(g);
  assert.equal(storeInterruption(storage,g,'hard',-.18,.12),false);
  for(let j=0;j<52;j++)g.step({});
  const b=map.blocks.find(b=>b.type==='hall'&&!b.parts);
  assert.ok(b);
  assert.ok(map.breakAt(b,b.x,b.z));
  for(let j=0;j<9;j++)map.advanceRoutes();
  if(b.parts.length)assert.ok(map.breakAt(b.parts[0],b.parts[0].x,b.z));
  const {x,z}=g.player;
  assert.ok(map.earth.dig({x,z,y:map.height(x,z)},'orb'));
  const height=map.height(x,z);
  if(map.desert){
    const retired=g.cars.find(c=>!c.driver&&!c.riders.length&&!c.retired);
    if(retired)retired.wait=Infinity;
  }
  g.player.spare=undefined;
  assert.ok(storeInterruption(storage,g,'hard',-.18,.12));
  const dest=create(),saved=findInterruption(storage,dest);
  assert.ok(saved);assert.equal(dest.earth.count,0);
  const {game:copy,level,orbit,tilt}=saved.load();
  assert.equal(copy.player,copy.actors[0]);
  assert.equal(copy.player.car?.model,g.player.car?.model);
  if(copy.player.car)assert.equal(copy.player.car,copy.cars[copy.player.car.id]);
  assert.equal(copy.player.spare,undefined);
  assert.equal(copy.map.height(x,z),height);
  assert.equal(copy.map.earth.count,g.map.earth.count);
  assert.equal(copy.map.modified.size,g.map.modified.size);
  assert.deepEqual(copy.map.resumeLog,g.map.resumeLog);
  assert.deepEqual([...copy.map.earth.cells],[...g.map.earth.cells]);
  assert.equal(copy.random.state(),g.random.state());
  assert.equal(orbit,-.18);assert.equal(tilt,.12);assert.equal(level,'hard');
  for(let t=0;t<38;t++){
    const input={forward:t<10?1:0,right:0,yaw:0,pitch:0};
    g.step(input);copy.step(input);
    assert.deepEqual(copy.tickets,g.tickets);assert.deepEqual(copy.stats,g.stats);
    assert.equal(copy.random.state(),g.random.state());
  }
  const positions=o=>o.actors.map(a=>[a.id,a.x,a.y,a.z,a.health,a.car?.id]);
  assert.deepEqual(positions(copy),positions(g));
  assert.ok(storeInterruption(storage,copy,'hard',0,0));
  saved.forget();assert.ok(findInterruption(storage,dest),'a different tab must not erase a more recent match');
  findInterruption(storage,dest).forget();
  assert.equal(findInterruption(storage,dest),null);
  new FrontMatch(dest);assert.equal(dest.resumeLog,null);
  assert.equal(dest.earth.count,0);assert.equal(dest.modified.size,0);
});
test('Role changes, a corrupted slot, quota errors and finished matches do not replace a new deployment',()=>{
  const storage=slot(),map=new Mirage(true),g=new FrontMatch(map,{seed:9,spawn:3,ride:'foot'});
  beginInterruption(g);g.step({});
  assert.equal(storeInterruption({setItem(){throw Error('disabled');}},g,'normal',0,0),false);
  assert.equal(findInterruption({getItem(){throw Error('denied');}},map),null);
  assert.ok(storeInterruption(storage,g,'normal',0,0));
  assert.equal(findInterruption(storage,new Mirage(false)),null);
  assert.equal(findInterruption(storage,new Ashfall()),null);
  const [[key,s]]=storage.rows;
  storage.setItem(key,s.slice(0,-8));
  assert.equal(findInterruption(storage,map),null);
  storage.setItem(key,s.replace('"tick":1','"tick":8'));
  assert.equal(findInterruption(storage,map),null);
  g.winner=1;assert.equal(storeInterruption(storage,g,'normal',0,0),false);
});

test('A hidden match leaves a single checkpoint and retracts only its own saved copy',()=>{
  const storage=slot(),guard=interruptionGuard(()=>storage),map=new Ashfall();
  const g=new FrontMatch(map,{seed:83,ride:'foot'});beginInterruption(g);g.step({});
  const write=storage.setItem;let n=0;
  storage.setItem=(...args)=>{n++;write(...args);};
  assert.ok(guard.park(g,'normal',0,0));
  assert.ok(findInterruption(storage,new Ashfall()));
  assert.ok(guard.park(g,'normal',0,0,true));
  assert.equal(n,1);guard.release();assert.equal(storage.rows.size,0);
  assert.ok(guard.park(g,'normal',0,0));
  const other=new FrontMatch(new Mirage(),{seed:221,ride:'foot'});
  beginInterruption(other);other.step({});
  assert.ok(storeInterruption(storage,other,'hard',.5,0));
  guard.release();
  assert.ok(findInterruption(storage,new Mirage()));
  assert.equal(guard.park(g,'normal',0,0),false);
  assert.ok(findInterruption(storage,new Mirage()));
  assert.ok(guard.park(g,'normal',0,0,true));
  assert.ok(findInterruption(storage,new Ashfall()));
  const denied=interruptionGuard(()=>{throw Error('storage disabled');});
  assert.equal(denied.park(g,'normal',0,0),false);denied.release();
});
