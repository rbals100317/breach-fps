import test from 'node:test';
import assert from 'node:assert/strict';
import {Mirage} from '../dist/mirage.js';
import {mirageList,MIRAGE_RIDES} from '../dist/mirage-siege.js';
import {FRONT,FrontMatch} from '../dist/front-match.js';
import {SaltMesh,saltRide,saltTiles,saltGround} from '../dist/front-art.js';
import {frontGroundEdit} from '../dist/front-earth.js';
import {saltScenery} from '../dist/front-sight.js';
import {saltCamera} from '../dist/front-view.js';

const maps=[new Mirage(),new Mirage(true)];
for(const [idx,m] of maps.entries()){
  const role=idx?'defense':'attack';
  test('Mirage '+role+' / 60 positions and every launch option on all three pads',()=>{
    for(const spawn of m.starts)for(const ride of mirageList(idx)){
      const g=new FrontMatch(m,{spawn,ride,seed:57});
      assert.equal(g.siege.attack,idx);assert.equal(g.actors.length,128);
      assert.equal(g.actors.filter(a=>!a.bot).length,1);
      assert.equal(g.player.car?.model||'foot',ride);
      assert.equal(g.player.home,spawn);
      assert.equal(g.zones[spawn].owner,0);
      assert.equal(g.cars.length,60);
      const byTeam=g.cars.filter(c=>c.team===idx);
      assert.equal(byTeam.length,36);
      assert.equal(byTeam.filter(c=>c.type==='vector').length,15);
      assert.ok(byTeam.filter(c=>c.driver).length>=28);
      assert.equal(g.cars.filter(c=>c.fixed&&c.team===1-idx).length,12);
      for(const c of g.cars){
        assert.equal(c.driver,c.riders[0]||null);
        assert.ok(c.riders.every(a=>a.car===c&&a.team===c.team));
        assert.ok(!m.blocked(c.x,c.z,c.r)&&c.x===c.home.x&&c.z===c.home.z);
        for(const v of g.cars)if(v!==c)assert.ok(g.distance(c,v)>c.r+v.r);
      }
      assert.equal(g.focus.id,3);
      assert.equal(g.surge.id,-1);
    }
  });

  test('Mirage '+role+' / ordered objectives, simultaneous middle sectors, final point and rematch',()=>{
    const g=new FrontMatch(m,{spawn:m.starts[0],ride:idx?'spire':'atlas'});
    const attack=idx,defend=1-idx;
    for(const a of g.actors)a.alive=false;
    const occupy=(team,id,n)=>{
      const z=g.zones[id];
      for(let i=0;i<n;i++)Object.assign(g.actors[team*64+i],{x:z.x,z:z.z,alive:true});
    };
    const clear=()=>{for(const a of g.actors)a.alive=false;};
    const wait=duration=>{for(let i=0;i<duration*10&&!g.finished;i++){g.time+=.1;g.capture(.1);}};
    occupy(attack,6,10);wait(16);assert.equal(g.zones[6].progress,0);
    occupy(attack,3,10);wait(11);
    const partial=g.zones[3].progress;assert.ok(partial>0);
    occupy(defend,3,11);wait(4);assert.ok(g.zones[3].progress<partial);
    clear();occupy(attack,3,10);wait(80);
    assert.deepEqual(g.siege.open,[4,5]);
    assert.equal(g.cars.filter(c=>c.retired).length,3);
    if(idx)assert.equal(g.player.car,null);
    assert.equal(g.zones[3].owner,attack);
    occupy(defend,3,12);occupy(attack,5,10);wait(80);
    assert.equal(g.zones[3].owner,attack);assert.deepEqual(g.siege.open,[4]);
    assert.equal(g.zones[6].unlocked,false);
    occupy(attack,4,10);wait(80);
    assert.deepEqual(g.siege.open,[6]);
    assert.equal(g.cars.filter(c=>c.retired).length,9);
    occupy(attack,6,10);wait(80);
    assert.equal(g.winner,attack);assert.equal(g.stats.caps,4);
    assert.equal(g.control[attack],7);assert.equal(g.control[defend],0);
    const next=new FrontMatch(m,{seed:65});
    assert.equal(next.siege.stage,0);assert.equal(next.finished,false);
    assert.ok(next.cars.every(c=>!c.retired&&c.hp===c.max));
    assert.equal(next.cars.filter(c=>c.fixed).length,12);
  });

  test('Mirage '+role+' / defenders win on time or attacker exhaustion',()=>{
    for(const end of ['time','exhausted']){
      const game=new FrontMatch(m,{auto:true});
      if(end==='time')game.time=FRONT.seconds;
      else game.tickets[idx]=0;
      game.capture(.1);
      assert.equal(game.winner,1-idx);assert.equal(game.siege.stage,0);
      assert.equal(game.events.filter(e=>e.kind==='end').length,1);
    }
  });
}

test('Stationary mount can turn, animate, exit and be reclaimed without ever translating',()=>{
  const g=new FrontMatch(maps[1],{spawn:3,ride:'spire'}),p=g.player,c=p.car;
  const pos=[c.x,c.z,c.yaw];
  g.human(p,FRONT.step,{forward:1,right:1,fast:true,orbit:.69,tilt:.14,fire:true});
  assert.equal(c.turret,.69);assert.equal(c.speed,0);
  assert.deepEqual([c.x,c.z,c.yaw],pos);
  assert.equal(g.stats.batteries,1);assert.equal(g.shells.length,1);
  g.toggleRide();assert.equal(p.car,null);
  g.toggleRide();assert.equal(p.car,c);
  const other=g.cars.find(v=>v!==c&&!v.fixed&&v.team);
  other.x=c.x+.8;other.z=c.z;g.separate();
  assert.equal(c.x,c.home.x);assert.equal(c.z,c.home.z);
  g.exit(p);g.resetCar(c);assert.deepEqual([c.x,c.z,c.yaw],pos);
  assert.equal(c.hp,c.max);
});

test('Desert models have distinct detailed geometry and cheaper long-distance silhouettes',()=>{
  const seen=new Set();
  for(const [model,spec] of Object.entries(MIRAGE_RIDES)){
    const c={...spec,x:0,y:0,z:0,type:spec.chassis,model,team:1,yaw:1.1,turret:.43,tilt:.26,speed:0,studio:true};
    const full=new SaltMesh(),far=new SaltMesh();
    saltRide(full,c,true,0,maps[1],true);saltRide(far,c,false,0,maps[1],false);
    assert.ok(full.xyz.every(Number.isFinite)&&far.xyz.every(Number.isFinite));
    assert.ok(full.xyz.length<4000*9&&full.xyz.length>far.xyz.length*2.5);
    seen.add(full.xyz.length);
  }
  assert.equal(seen.size,5);
});

test('Mirrored staging areas, roads and 7 landmarks remain accessible on both sides',()=>{
  const [a,b]=maps;
  for(let i=0;i<7;i++){
    assert.equal(a.rules.zones[i].x,-b.rules.zones[i].x);
    assert.ok(a.blocks.find(v=>v.landmark&&v.area===i));
    for(const m of maps)for(const p of m.rules.zones){
      assert.ok(!m.blocked(p.x,p.z,2.5));
      assert.ok(Number.isFinite(m.costs[i][m.nodeAt(p)]));
    }
  }
  for(let x=-775;x<800;x+=5)for(let z=-570;z<580;z+=30){
    assert.ok(Math.abs(a.baseHeight(x,z)-b.baseHeight(-x,z))<1e-4);
  }
});

test('Mirage centre strip supports craters, broken cover and restoration in both scene selectors',()=>{
  const map=maps[0],g=new FrontMatch(map,{spawn:0,ride:'atlas'});
  const {tiles,bridge}=saltTiles(map);saltGround(map,tiles);
  assert.equal(tiles.length,192);
  const tile=tiles[8+6*16],base=tile.land;
  const barrier=map.blocks.find(b=>b.type==='wall');
  const {x,z}=barrier;
  assert.ok(map.blocked(x,z));map.breakAt(barrier,x,z,true);
  assert.equal(map.blocked(x,z),false);
  const at={x:14,z:18,y:map.height(14,18)};
  assert.ok(map.earth.dig(at,'c4'));assert.ok(map.height(at.x,at.z)<at.y);
  frontGroundEdit(map,tile,SaltMesh);
  assert.notEqual(tile.land,base);assert.ok(tile.land.xyz.every(Number.isFinite));
  for(const cpu of [true,false]){
    const scenery=saltScenery(map,tiles,bridge,cpu);
    const cam=saltCamera(g,{overview:true,fly:1},.03);cam.aspect=16/9;
    scenery.select(cam,'high');
    assert.ok(scenery.props.length&&scenery.terrain.length);
    for(const p of scenery.props)assert.ok(p.xyz.every(Number.isFinite));
  }
  map.restore();frontGroundEdit(map,tile,SaltMesh);
  assert.equal(map.height(at.x,at.z),at.y);assert.ok(map.blocked(x,z));assert.equal(tile.land,base);
});

test('Mirage escarpment meets all 560 edge samples and never crosses the playable rectangle',()=>{
  for(const m of maps){
    const {bridge}=saltTiles(m),edge=new Set();
    for(const {xyz} of bridge.rim){
      assert.ok(xyz.every(Number.isFinite));
      for(let i=0;i<xyz.length;i+=9){
        // All three vertices must share a single exterior half-plane. A test
        // of individual vertices alone would miss diagonals at the corners.
        assert.ok([0,2].some(axis=>[-1,1].some(s=>[0,3,6].every(j=>
          s*xyz[i+j+axis]>=(axis===0?800:600)))));
        for(let j=i;j<i+9;j+=3){
          const x=xyz[j],z=xyz[j+2];
          if(Math.abs(x)===800&&Math.abs(z)<=600||Math.abs(z)===600&&Math.abs(x)<=800){
            assert.ok(Math.abs(m.height(x,z)-xyz[j+1])<.00001);
            edge.add(x+','+z);
          }
        }
      }
    }
    assert.equal(edge.size,560);
  }
});

test('The market, hangars and terminal use all eight new facade cells at both detail levels',()=>{
  const {tiles}=saltTiles(maps[0]);
  for(const fine of [false,true]){
    const found=new Set();
    for(const t of tiles)for(const b of t.blocks){
      if(b.type!=='hall')continue;
      const {xyz,uv}=t.make(fine,[b],[]);
      assert.ok(xyz.every(Number.isFinite));
      assert.equal(uv.length,2*xyz.length/3);
      assert.ok(uv.every(n=>n<=2043));
      for(let j=0;j<uv.length;j+=2)if(uv[j+1]>=1536)found.add((uv[j]>>9)+4*(uv[j+1]>>8));
      if(b.style==='old'){
        const heights=xyz.filter((n,i)=>i%3===1);
        assert.ok(Math.max(...heights)>b.y+b.h+1);
        assert.ok(xyz.length/9<(fine?420:90));
      }
    }
    assert.deepEqual([...found].sort((a,b)=>a-b),[24,25,26,27,28,29,30,31]);
  }
});
