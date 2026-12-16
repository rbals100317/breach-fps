import {frontGroundEdit} from '../dist/front-earth.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import {Saltwind,saltRandom} from '../dist/saltwind.js';
import {FRONT,FrontMatch} from '../dist/front-match.js';
import {saltProject} from '../dist/front-view.js';
import {saltGround,saltTiles,saltHorizon,SaltMesh,SaltStream,saltMoving} from '../dist/front-art.js';
import {saltScenery,SaltSight,SaltDeck,saltBox} from '../dist/front-sight.js';
import {FrontShadowArea,frontShadowTiles} from '../dist/front-sun.js';
import {SaltShade} from '../dist/front-shadows.js';
import {SaltCast} from '../dist/front-cast.js';
import {adaptiveResolution} from '../dist/resolution.js';
import {SaltMotion,SaltCadence,SaltBudget} from '../dist/front-motion.js';
import {coastMaterial,COAST_W,COAST_H} from '../dist/front-coast.js';
import {SaltRaster} from '../dist/front-software.js';

const map=new Saltwind();
const match=()=>new FrontMatch(map,{seed:900,ride:'scout',spawn:1});
const view={x:-350,y:22,z:-270,yaw:0,pitch:-.1,fov:1.25,aspect:16/9};

test('Saltwind plane culling agrees with the HUD, including steep views and zoom',()=>{
  const random=saltRandom(681),sight=new SaltSight();
  for(const pitch of [-1.3,-.21,0,.49,1.3])for(const aspect of [.7,1,16/9,2.32]){
    const cam={...view,aspect,pitch,yaw:random()*10,fov:.36+random()*1.4};
    sight.turn(cam);
    for(let k=0;k<380;k++){
      const b={x:cam.x+230*random()-115,y:cam.y+170*random()-85,z:cam.z+230*random()-115,w:0,h:0,d:0};
      const inside=sight.check(b);
      if(inside===0)continue;
      const pt=saltProject(cam,aspect*600,600,b);
      if(!pt)continue;
      assert.equal(inside>0,pt.x>=0&&pt.y>=0&&pt.x<aspect*600&&pt.y<600);
    }
  }
  const bounds=saltBox([-5,-2,6,10,19,4,2,1,-1]);
  assert.deepEqual([bounds.x,bounds.y,bounds.z,bounds.w,bounds.h,bounds.d],[2.5,8.5,2.5,7.5,10.5,3.5]);
});

test('Static batches upload once, reuse slots and clear old UVs after compaction',()=>{
  const batch=n=>({xyz:new Float32Array([n,0,0,n+1,0,0,n,1,0]),rgb:new Uint8Array([n,60,110])});
  const a=batch(1),b=batch(4),c=batch(7),d=batch(8);
  a.uv=new Uint16Array([12,40,12,67,32,67]);
  const deck=new SaltDeck(T,new T.MeshBasicMaterial(),6,true);
  deck.sync([a,b]);const version=deck.pos.version;
  assert.equal(deck.mesh.geometry.drawRange.count,6);
  assert.deepEqual([...deck.ink.array.slice(0,9)],[1,60,110,1,60,110,1,60,110]);
  deck.sync([a,b]);deck.sync([a,b]);
  assert.equal(deck.reindexes,1);assert.equal(deck.uploads,2);
  deck.sync([b,a]);assert.equal(deck.pos.version,version);
  assert.deepEqual([...deck.index.array],[3,4,5,0,1,2]);
  deck.sync([c]);assert.equal(deck.rebuilds,1);
  assert.ok(deck.uv.array.every(v=>v===0));
  deck.sync([a,b,c,d]);assert.ok(deck.capacity>=12);
  assert.equal(deck.mesh.geometry.drawRange.count,12);
  assert.equal(deck.uv.getX(deck.index.getX(0)),12);
  deck.sync([]);assert.equal(deck.mesh.visible,false);
  deck.sync([a]);assert.equal(deck.mesh.visible,true);
  assert.equal(deck.mesh.geometry.drawRange.count,3);
});

test('Far terrain preserves all edge heights, water and bridge approaches',()=>{
  const {tiles}=saltTiles(map);saltGround(map,tiles);
  let before=0,after=0;
  for(const t of tiles){
    const g=saltHorizon(map,t);
    before+=t.land.xyz.length;after+=g.xyz.length;
    if(Math.abs(t.x)<100){assert.equal(g,t.land);continue;}
    const points=new Set();
    for(let i=0;i<g.xyz.length;i+=3){
      const x=g.xyz[i],z=g.xyz[i+2];
      assert.ok(Math.abs(map.height(x,z)-g.xyz[i+1])<.00001);
      if(Math.abs(x-t.x)===50||Math.abs(z-t.z)===50)points.add([x,z].join('/'));
    }
    assert.equal(points.size,40);
    if(t.paint)assert.ok(t.paint.xyz.every(Number.isFinite));
  }
  assert.ok(after<before*.4);
});

test('Every district facade stays inside the shared atlas on both detail levels',()=>{
  const {tiles,bridge}=saltTiles(map);
  const seen=new Set();
  function check(b){
    if(!b.uv)return;
    assert.equal(b.uv.length,b.xyz.length/3*2);
    for(let j=0;j<b.uv.length;j+=6){
      if(!b.uv[j])continue;
      const tile=(b.uv[j]>>9)+4*(b.uv[j+1]>>8);
      for(let k=j;k<j+6;k+=2){
        assert.ok(b.uv[k]<COAST_W&&b.uv[k+1]<COAST_H);
        if(tile<24)assert.ok(b.uv[k+1]<1536);
        else assert.equal(b.uv[k]>>8,b.uv[j]>>8,'one canopy per alpha tile');
        assert.equal((b.uv[k]>>9)+4*(b.uv[k+1]>>8),tile);
      }
      seen.add(tile);
    }
  }
  check(bridge);
  for(const t of tiles){check(t.coarse);check(t.make(true));}
  for(const panel of [0,1,2,3,4,5,6,7,16,17,18,19,20,21,22,23,24,25,26,27])assert.ok(seen.has(panel));
  const tex=coastMaterial(T);
  assert.equal(tex.image.data.length,4*256*256);
  assert.equal(tex.wrapS,T.RepeatWrapping);
  assert.ok(tex.generateMipmaps);
});

test('Shadow masks respond to each fracture, preserve overlaps and reset without cumulative tint',()=>{
  const game=match(),raster={tw:1600,tex:new Uint32Array(1600*1200).fill(0xffbdbcba)};
  const shade=new SaltShade(map,raster);
  const b=map.blocks.find(b=>b.type==='hall'&&b.area===0&&b.w===13);
  const copy=raster.tex.slice(),mask=shade.data.slice();
  assert.equal(shade.sync(map),false);
  game.fracture(b,b.x,b.z,game.player,'arc');
  assert.ok(shade.sync(map));
  assert.ok(shade.data.some((n,i)=>n!==mask[i]));
  const part=b.parts[0];map.breakAt(part,part.x,part.z);
  assert.ok(shade.sync(map));
  for(let i=0;i<raster.tex.length;i++){
    if(shade.data[i]===255&&raster.tex[i]!==0xffbdbcba)assert.fail('leftover tint');
    if(shade.data[i]!==255&&raster.tex[i]===0xffbdbcba)assert.fail('missing tint');
  }
  map.restore();shade.sync(map);
  assert.deepEqual(mask,shade.data);assert.deepEqual(copy,raster.tex);
});

test('An identical backdrop restores reciprocal depth and colour, and resize discards the snapshot',()=>{
  const ctx={createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})};
  const r=new SaltRaster({getContext:()=>ctx}),cam={...view,x:0,y:0,z:0,pitch:0};
  const tri=(x,r)=>({xyz:new Float32Array([x,-1,-1,x,1,-1,x,0,1]),rgb:[r,55,99]});
  r.begin(64,64,cam);r.draw(tri(2,240));r.remember();
  const key=32*64+32,color=r.pixels[key];
  r.draw(tri(1,32));assert.notEqual(r.pixels[key],color);
  r.begin(64,64,cam,false,true);r.draw(tri(3,19));assert.equal(r.pixels[key],color);
  r.begin(63,64,cam,false,true);assert.equal(r.baseZ,null);assert.ok(r.pixels.every(v=>!v));
});

test('Two static GPU submissions cover a whole viewpoint and only edited tiles change',()=>{
  const game=match(),{tiles,bridge}=saltTiles(map);saltGround(map,tiles);
  const scene=saltScenery(map,tiles,bridge,false),material=new T.MeshBasicMaterial();
  const land=new SaltDeck(T,material,122000),props=new SaltDeck(T,material,288000,true);
  const b=map.blocks.find(b=>b.type==='hall'&&b.area===1);
  const cam={...view,x:b.x-24,z:b.z,y:b.y+3};
  const submit=()=>{scene.select(cam,'high');land.sync(scene.terrain);props.sync(scene.props);};
  submit();const counts=[land.uploads,props.uploads];
  assert.ok(land.mesh.visible&&props.mesh.visible);
  assert.ok(counts[0]>10&&counts[1]>10);
  submit();assert.deepEqual([land.uploads,props.uploads],counts);
  game.fracture(b,b.x,b.z,game.player,'drive',true);submit();
  assert.deepEqual([land.uploads,props.uploads],[counts[0],counts[1]+1]);
  map.restore();submit();assert.equal(props.uploads,counts[1]+2);
});

test('Detailed rigs stay capped, face the correct way and disappear on boarding or death',()=>{
  const g=match(),scene=new T.Scene(),sight=new SaltSight().turn(view);
  for(const a of g.actors)Object.assign(a,{x:view.x+8+a.id*.3,y:view.y-1,z:view.z,car:null,yaw:0});
  const kit={bot(){return {g:new T.Group(),tick(a){this.g.visible=a.alive;}};}};
  const cast=new SaltCast(scene,{height:()=>0,clear:()=>true},()=>kit);
  for(let i=0;i<6;i++)cast.prime(i);
  for(const [q,n] of [['high',4],['low',2],['ultra',6]]){
    const selected=cast.draw(g,view,sight,q,1);
    assert.equal(selected.size,n);assert.ok(!selected.has(g.player.id));
    assert.equal(scene.children.filter(a=>a.visible).length,n);
    assert.ok(Math.abs(cast.slots.get(1).g.rotation.y+Math.PI/2)<1e-6);
  }
  g.actors[1].car=g.cars[0];g.actors[2].alive=false;
  const ids=cast.draw(g,view,sight,'auto',.7);
  assert.equal(ids.size,2);assert.ok(!ids.has(1)&&!ids.has(2));
  cast.map.clear=()=>false;
  assert.equal(cast.draw(g,view,sight,'ultra',1).size,0);
  assert.ok(scene.children.every(a=>!a.visible));
});

test('Visual smoothing never mutates simulation, delays mouse look or blends across teleports',()=>{
  const g=match(),m=new SaltMotion(),p=g.player,c=p.car,x=c.x;
  m.capture(g);g.step({forward:1});p.yaw+=.37;
  const mid=m.sample(g,.5,FRONT.step);
  assert.notEqual(mid,g);assert.equal(mid.player.car,mid.cars[c.id]);
  assert.equal(mid.player.yaw,p.yaw);
  assert.ok(Math.abs(mid.player.car.x-(c.x+x)/2)<1e-8);
  assert.notEqual(c.x,x);
  const src=new SaltStream();
  assert.ok(saltMoving(mid,view,true,src).xyz.every(Number.isFinite));
  m.capture(g);g.step();c.x+=150;
  assert.equal(m.sample(g,.5,FRONT.step).player.car.x,c.x);
  m.capture(g);g.step();p.car=null;p.x+=.11;
  assert.equal(m.sample(g,.5,FRONT.step).player.x,p.x);
  assert.equal(m.sample(match(),.5,FRONT.step).player.id,0);
});

test('Readout tracks actual presented intervals and forgets a pause',()=>{
  const clock=new SaltCadence();
  for(let i=0;i<63;i++)clock.draw(100+i*1000/60);
  assert.equal(clock.fps,60);assert.ok(Math.abs(clock.p95-16.7)<.01);
  clock.reset();clock.draw(9000);
  assert.equal(clock.p95,0);
  for(let i=1;i<=30;i++)clock.draw(9000+i*50);
  assert.equal(clock.fps,20);assert.equal(clock.p95,50);
});

test('Observation roofs and towers retain their elevation when the detail tier changes',()=>{
  const {tiles}=saltTiles(map);
  for(const t of tiles)for(const b of t.blocks){
    if(!b.landmark)continue;
    const peak=quality=>{
      const bounds=saltBox(t.make(quality,[b],[]).xyz);
      return bounds.y+bounds.h;
    };
    assert.ok(Math.abs(peak(false)-peak(true))<.5,b.area+' changes height');
  }
});

test('Nearby CPU objects rebuild independently and restore after a rematch',()=>{
  const game=match(),{tiles,bridge}=saltTiles(map);saltGround(map,tiles);
  const scene=saltScenery(map,tiles,bridge,true);
  const b=map.blocks.find(b=>b.type==='hall'&&b.area===1);
  const tile=tiles.find(t=>t.blocks.includes(b));
  const cam={...view,x:b.x-17,z:b.z,y:b.y+2.1};
  const read=()=>{
    scene.select(cam,'high');
    return tile.local.find(o=>o.b===b).close;
  };
  const full=read();assert.ok(full?.uv?.length);
  assert.equal(read(),full);
  game.fracture(b,b.x,b.z,game.player,'drive',true);
  assert.notEqual(read(),full);
  map.restore();assert.deepEqual(read(),full);
  scene.select({...cam,x:cam.x+550},'low');
  assert.ok(!tile.local&&!tile.groves);
});

test('Repeated foreground stalls drop the detail tier while pauses and isolated delays do not',()=>{
  const budget=new SaltBudget(adaptiveResolution());
  for(let k=0;k<10;k++)assert.equal(budget.sample(.65,false),1);
  assert.equal(budget.sample(.6,true),1);
  for(let k=0;k<30;k++)assert.equal(budget.sample(1/60,true),1);
  for(let k=0;k<3;k++)assert.equal(budget.sample(.6,true),1);
  assert.equal(budget.sample(.6,true),.7);
  for(let k=0;k<4;k++)assert.equal(budget.sample(.5,true),.7);
  const recovered=new Set();
  for(let k=0;k<1800;k++)recovered.add(budget.sample(1/60,true));
  assert.deepEqual([...recovered],[.7,.8,.9,1]);
  budget.reset();assert.equal(budget.sample(0,true),1);
});

test('Exact sight reuse survives slot collisions and invalidates on ground edits, fracture and reset',()=>{
  const m=new Saltwind(),trace=m.traceClear.bind(m);
  let calls=0;
  m.traceClear=(...p)=>{calls++;return trace(...p);};
  const y=m.height(-360,0)+1;
  const lane=()=>m.clear(-385,y,0,-333,y,0);
  const clean=lane();
  for(let i=0;i<100;i++)assert.equal(lane(),clean);
  assert.equal(calls,1);
  assert.equal(m.clear(-385,y-4,0,-333,y-4,0),false);
  assert.equal(lane(),clean);assert.equal(calls,3);
  m.earth.dig({x:-360,z:0,y:y-1},'c4');
  const edited=lane();assert.equal(calls,4);
  assert.equal(lane(),edited);assert.equal(calls,4);
  m.restore();assert.equal(lane(),clean);assert.equal(calls,5);
  const b=m.blocks.find(b=>b.type==='hall'&&b.area===0&&b.w===13&&b.z<0);
  const bay=()=>m.clear(b.x,b.y+1,b.z+6,b.x,b.y+1,b.z-6);
  assert.equal(bay(),false);assert.equal(bay(),false);
  m.breakAt(b,b.x,b.z,true);assert.equal(bay(),true);
  m.restore();assert.equal(bay(),false);
});

test('Low mode defers invisible edits and promotes the latest horizon on approach',()=>{
  const m=new Saltwind(),{tiles,bridge}=saltTiles(m);
  saltGround(m,tiles);
  const scene=saltScenery(m,tiles,bridge,true);
  const far=tiles.find(t=>t.x===450&&t.z===-250),back=tiles.find(t=>t.x===-650&&t.z===-250);
  const base=far.land,other=back.land;
  const edit=x=>m.earth.dig({x,y:m.height(x,-270),z:-270},'c4');
  scene.select(view,'low');edit(-660);edit(435);
  scene.select(view,'low');
  assert.equal(back.land,other);assert.ok(!back.dig);
  assert.ok(far.pendingLand);assert.equal(far.land,base);
  const previous=far.horizon;
  edit(435);scene.select(view,'low');
  assert.notEqual(far.horizon,previous);
  const latest=far.horizon;
  scene.select({...view,x:390},'low');
  assert.equal(far.pendingLand,false);assert.equal(far.horizon,latest);
  assert.notEqual(far.land,base);assert.ok(far.rubble.xyz.length);
  const {xyz}=far.land;
  let checked=false;
  for(let i=0;i<xyz.length;i+=3)if(xyz[i]===435&&xyz[i+2]===-270){
    assert.ok(Math.abs(xyz[i+1]-m.height(435,-270))<1e-5);checked=true;
  }
  assert.ok(checked);
  scene.select({...view,x:-610,yaw:Math.PI},'low');
  assert.notEqual(back.land,other);
  edit(435);scene.select(view,'low');assert.ok(far.pendingLand);
  m.restore();scene.select(view,'low');
  assert.equal(far.land,base);assert.ok(!far.pendingLand);assert.equal(far.rubble,null);
});

test('A hidden nearby crater reaches the static shadow pass before the camera turns, including round reset',()=>{
  const m=new Saltwind(),{tiles,bridge}=saltTiles(m);
  saltGround(m,tiles);
  const scene=saltScenery(m,tiles,bridge,false),area=new FrontShadowArea();
  const x=-352,z=-272;
  const behind=tiles.find(t=>t.x===-450&&t.z===-250);
  const remote=tiles.find(t=>t.x===-650&&t.z===-250);
  const original=behind.land,other=remote.land;
  const casters=()=>frontShadowTiles(tiles,bridge,x,z,m);
  scene.select(view,'high');
  assert.ok(area.changed(m,x,z));assert.ok(casters().includes(original));
  const dig=u=>m.earth.dig({x:u,y:m.height(u,-270),z:-270},'c4');
  assert.ok(dig(-660));assert.equal(area.changed(m,x,z),false);
  assert.ok(dig(-435));scene.select(view,'high');
  assert.ok(behind.land===original,'colour pass should defer invisible terrain');
  assert.ok(area.changed(m,x,z));
  const batch=casters(),edited=behind.land;
  assert.ok(edited!==original&&batch.includes(edited)&&!batch.includes(original),'outdated depth surface');
  assert.equal(behind.dig,m.earth.tiles[behind.index]);
  assert.ok(remote.land===other&&!remote.dig,'distant edits must stay deferred');
  scene.select({...view,yaw:Math.PI},'high');
  assert.ok(behind.land===edited);assert.equal(area.changed(m,x,z),false);
  m.restore();scene.select(view,'high');
  assert.ok(area.changed(m,x,z));assert.ok(casters().includes(original));
  assert.ok(behind.land===original&&!behind.rubble);
  assert.equal(area.changed(m,x,z),false);
});

test('Low world scale reacts to sustained load, ignores overlays and recovers in steps',()=>{
  const budget=new SaltBudget(adaptiveResolution());
  const sample=(dt,active=true,q='low')=>budget.worldScale(dt,active,q);
  for(let i=0;i<15;i++)assert.equal(sample(.4,false),1);
  assert.equal(sample(.24),1);
  for(let i=0;i<30;i++)assert.equal(sample(1/60),1);
  for(let i=0;i<10;i++)sample(.13);
  assert.equal(sample(.13),.8);
  assert.equal(sample(.13,true,'high'),1);assert.equal(sample(.13,true,'ultra'),1);
  const seen=new Set();
  for(let i=0;i<1500;i++)seen.add(sample(1/60));
  assert.deepEqual([...seen],[.8,.9,1]);
  budget.reset();assert.equal(sample(.016),1);
});

test('Rebuilt shore tiles share solid samples and keep independent, exact-sized buffers',()=>{
  const m=new Saltwind(),{tiles}=saltTiles(m);saltGround(m,tiles);
  const t=tiles.find(t=>t.x===-350&&t.z===-250);
  const edit=(x,z)=>m.earth.dig({x,z,y:m.height(x,z)},'c4');
  edit(-354,-271);
  const height=m.height.bind(m);
  let reads=0;
  m.height=(x,z)=>{reads++;return height(x,z);};
  frontGroundEdit(m,t,SaltMesh);
  const first=t.land,copy=first.xyz.slice();
  assert.equal(first.xyz.byteLength,first.xyz.buffer.byteLength);
  assert.equal(first.rgb.byteLength,first.rgb.buffer.byteLength);
  assert.equal(first.ink.length,first.xyz.length);
  assert.ok(reads<first.xyz.length/6);
  edit(-375,-237);frontGroundEdit(m,t,SaltMesh);
  assert.notEqual(first.xyz.buffer,t.land.xyz.buffer);
  assert.deepEqual(first.xyz,copy);
  for(let i=0;i<t.land.xyz.length;i+=3){
    const xyz=t.land.xyz;
    assert.ok(Math.abs(xyz[i+1]-height(xyz[i],xyz[i+2]))<.00001);
  }
});
