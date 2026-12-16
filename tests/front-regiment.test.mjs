import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import {Saltwind} from '../dist/saltwind.js';
import {Ashfall} from '../dist/ashfall.js';
import {FRONT_ROSTER,frontRanking} from '../dist/front-roster.js';
import {FrontMatch,FRONT} from '../dist/front-match.js';
import {SaltCast} from '../dist/front-cast.js';
import {surgePatient,surgeRally} from '../dist/front-surge.js';
import {SaltMotion} from '../dist/front-motion.js';
import {frontSections} from '../dist/front-sight.js';
import {FrontLights,FrontTreads} from '../dist/front-weather.js';
import {SaltStream,saltMoving,saltTiles} from '../dist/front-art.js';

const map=new Saltwind();
function isolated(){
  const game=new FrontMatch(map,{ride:'foot'});
  for(const a of game.actors)Object.assign(a,{alive:false,car:null,respawn:0});
  game.cars.length=0;game.time=12;
  return game;
}
function move(g,id,x,z=0){
  return Object.assign(g.actors[id],{x,y:g.map.height(x,z),z,alive:true,shield:0,jump:0});
}

test('128 operators, 32 four-person squads and complete two-page rankings',()=>{
  const g=new FrontMatch(map,{seed:85});
  assert.equal(g.actors.length,128);assert.equal(g.actors.filter(a=>a.bot).length,127);
  assert.equal(FRONT.tickets,900);assert.equal(g.cars.length,24);
  assert.equal(FRONT_ROSTER.lanes.length,16);
  for(const team of [0,1]){
    const side=frontRanking(g,team);assert.equal(side.length,64);
    assert.equal(new Set(side.map(a=>a.name)).size,64);
    for(let i=0;i<16;i++)assert.deepEqual(side.filter(a=>a.squad===i).map(a=>a.role),[0,1,2,3]);
    assert.ok(side.every((a,i)=>a.team===team&&a.id===i+64*team));
    side[63].points=5;side[32].points=5;
    assert.deepEqual(frontRanking(g,team).slice(0,2),[side[32],side[63]]);
    assert.equal(g.actors[63+team*64],side[63]);
  }
  const motion=new SaltMotion();motion.capture(g);g.step();
  const frame=motion.sample(g,.5,FRONT.step);
  assert.equal(frame.actors.length,128);assert.equal(frame.actors[127].id,127);
  assert.ok(Number.isFinite(frame.actors[127].yaw));
});

test('Both ends of both rosters are reachable by scans, aid and squad safety',()=>{
  const g=isolated(),a=move(g,63,-72),b=move(g,127,-65);
  g.scan(a);g.scan(b);assert.equal(a.target,b);assert.equal(b.target,a);
  const medic=move(g,126,-66);
  b.alive=false;b.respawn=g.time+3;
  assert.equal(surgePatient(g,medic),b);assert.equal(surgePatient(g,a),null);
  a.alive=medic.alive=false;const mate=move(g,1,-80);
  assert.equal(surgeRally(g).mate,mate);
  move(g,127,-64);assert.equal(surgeRally(g),null);
  g.actors[127].alive=false;
  move(g,63,-70);assert.equal(surgeRally(g).mate,mate);
  const other=move(g,125,-70.1);
  g.separate();assert.ok(g.distance(g.actors[63],other)>=.939);
});

test('Close-up selection is distance ordered even at the end of the roster',()=>{
  const g=isolated();
  move(g,0,-100);move(g,1,-94);move(g,64,-91);move(g,126,-97);move(g,127,-98);
  const cast=new SaltCast(new T.Scene(),map,()=>({bot:()=>({g:new T.Group(),tick(){}})}));
  const active=cast.draw(g,{x:-100,y:map.height(-100,0)+1.54,z:0},{check:()=>1},'low',1);
  assert.deepEqual([...active],[127,126]);assert.equal(cast.order.length,128);
});

test('A crowded capture point uses graduated detail, independent of roster order',()=>{
  const g=new FrontMatch(map,{auto:true,seed:57});
  for(const [i,c] of g.cars.entries()){
    c.x=-105+(i%6)*6;c.z=(Math.floor(i/6)-2)*6;c.y=map.height(c.x,c.z);
  }
  for(const a of g.actors)if(!a.car)move(g,a.id,-105+a.id%13,Math.floor(a.id/13)-5);
  const m=new SaltStream(),cam={x:-120,y:13,z:0,pitch:-.23,yaw:0,fov:1.24,aspect:1.74,overview:true};
  const counts=['low','high','ultra'].map(detail=>{
    const data=saltMoving(g,cam,false,m,null,{check:()=>1},detail);
    assert.ok(data.xyz.every(Number.isFinite));return data.xyz.length/9;
  });
  assert.ok(counts[0]<counts[1]&&counts[1]<counts[2]&&counts[0]<59000,counts.join(','));
  g.actors.reverse();g.cars.reverse();saltMoving(g,cam,false,m,null,{check:()=>1},'high');
  assert.equal(m.count,counts[1]);
});

test('Transient lights are bounded, selected by camera proximity and cleared each frame',()=>{
  const lights=new FrontLights(T);
  const cam={x:0,y:1,z:0,yaw:0},g={time:11,fx:[],bolts:[],shells:[],cars:[]};
  for(let i=14;i>=1;i--)g.fx.push({x:i*5,y:.5,z:0,type:'burst',start:10.91});
  g.fx.push({x:-50,y:2,z:0,type:'wreck',start:11});
  const full=lights.update(g,cam,'ultra');
  assert.deepEqual(full.map(v=>v.x).sort((a,b)=>a-b),[5,10,15,20]);
  const value=full[0].w;
  lights.update(g,cam,'low',1,true);
  assert.equal(full.filter(s=>s.w).length,1);assert.ok(full[0].w<value);
  g.time=50;lights.update(g,cam,'high');assert.ok(full.every(s=>s.w===0));
});

test('A trench blast removes attached sign panels at the first-person spawn',()=>{
  const m=new Ashfall(),scene=saltTiles(m);
  const tile=scene.tiles.find(t=>t.x===-150&&t.z===-150);
  const marks=()=>tile.understory().uv?.filter((v,i)=>i%2&&v>512).length||0;
  const before=marks();assert.ok(before>0);
  const x=-194,z=-155;
  assert.ok(m.earth.dig({x,z,y:m.height(x,z)},'c4'));
  assert.ok(marks()<before);
  m.restore();assert.equal(marks(),before);
});

test('Subsections preserve every triangle, corner UV, RGB byte and original buffer',()=>{
  const m=new Ashfall(),t=saltTiles(m).tiles.find(t=>t.x===-150&&t.z===-150);
  const mesh=t.boards(true);assert.ok(mesh.uv?.length);
  const pieces=frontSections(mesh);assert.ok(pieces.length>1);
  assert.equal(frontSections(mesh),pieces);
  for(const key of ['xyz','rgb','uv']){
    const orig=mesh[key];let offset=0;
    for(const s of pieces){
      const a=s[key];assert.equal(a.buffer,orig.buffer);assert.equal(a.byteOffset,offset*orig.BYTES_PER_ELEMENT);
      assert.equal(s.xyz.length%9,0);assert.equal(s.rgb.length*3,s.xyz.length);assert.equal(s.uv.length*3,s.xyz.length*2);
      offset+=a.length;
    }
    assert.equal(orig.length,offset);
  }
});

test('Vehicle tracks have a fixed budget, respect craters, expire and reset between sessions',()=>{
  const g=new FrontMatch(map,{ride:'vector',spawn:1});
  const tracks=new FrontTreads(4),m=new SaltStream(),c=g.player.car;
  // Test deformation outside the new protected motor pool.
  c.x-=63;c.y=map.height(c.x,c.z);
  const cam={x:c.x,z:c.z+1};
  for(const b of g.cars)b.speed=0;
  c.speed=14;
  for(let i=0;i<12;i++){
    g.time=i/10;c.x+=1.4;c.odometer+=1.4;
    m.count=0;tracks.draw(m,g,cam);
  }
  assert.equal(m.count,16);assert.equal(tracks.pieces.length,4);
  const q=tracks.pieces.at(-1),p=q.corners[0],y=p[1];
  assert.ok(map.earth.dig({x:p[0],y,z:p[2]},'c4'));
  c.speed=0;m.count=0;tracks.draw(m,g,cam);
  assert.ok(p[1]<y);assert.ok(m.pack().xyz.every(Number.isFinite));
  m.count=0;g.time+=10;tracks.draw(m,g,cam);assert.equal(m.count,0);
  const next=new FrontMatch(map,{ride:'foot'});tracks.draw(m,next,cam);
  assert.equal(m.count,0);assert.ok(tracks.pieces.every(q=>q.at===-100));
});
