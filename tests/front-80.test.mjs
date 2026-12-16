import {FrontTreads,frontPlumes} from "../dist/front-weather.js";
import {SaltMotion} from "../dist/front-motion.js";
import {FRONT_MOUNTS} from "../dist/front-drive.js";
import {frontIlluminant} from '../dist/front-night.js';
import {SaltShade} from '../dist/front-shadows.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {Saltwind} from '../dist/saltwind.js';
import {Mirage} from '../dist/mirage.js';
import {Ashfall} from '../dist/ashfall.js';
import {FrontMatch,FRONT} from '../dist/front-match.js';
import {MIRAGE_RIDES} from '../dist/mirage-siege.js';
import {FRONT_FOUNDATION,frontDig,frontRidge} from '../dist/front-earth.js';
import {frontPick,frontClip,frontStreak} from '../dist/front-trace.js';
import {frontSplit,frontLoad,frontReserve,frontDetour,frontArrival,frontGroundWay} from '../dist/front-flow.js';
import {frontAudio,frontAudioClip,frontPass,frontFootMaterial} from '../dist/front-audio.js';
import {frontReflectionSteps} from '../dist/front-finish.js';
import {frontLivery,FRONT_LIVERIES} from '../dist/front-livery.js';
import {frontMast,frontSurvey} from '../dist/front-marker.js';
import {FrontShadowArea,frontShadowTiles} from '../dist/front-sun.js';
import {SaltStream,SaltMesh,saltRide,saltTiles,saltGround,saltHorizon} from '../dist/front-art.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' vs '+b);
for(const [label,make] of [['salt',()=>new Saltwind()],['ash',()=>new Ashfall()],
  ['attack',()=>new Mirage()],['defend',()=>new Mirage(true)]]){
  test(label+' / all flags, bases and fractional boundary samples stay at their authored height',()=>{
    const map=make(),game=new FrontMatch(map,{ride:'foot'});
    map.resumeLog=[];
    const at=(x,z)=>({x,z,y:map.height(x,z)});
    const revision=map.revision;
    for(const p of [...game.zones,...map.rules.bases])assert.equal(frontDig(game,at(p.x,p.z),'c4'),false);
    assert.equal(map.earth.count,0);
    assert.equal(map.resumeLog.length,0);
    assert.equal(map.revision,revision);
    assert.equal(map.earth.cells.size,0);
    for(const [sites,radius] of [[game.zones,FRONT_FOUNDATION.zone],[map.rules.bases,FRONT_FOUNDATION.base]]){
      for(const p of sites){
        const atRing=(a,r)=>at(p.x+Math.cos(a)*r,p.z+Math.sin(a)*r);
        for(let i=0;i<16;i++){
          for(let j=0;j<3;j++)map.earth.dig(atRing(i*Math.PI/8,radius+3+j),'c4');
        }
        for(let i=0;i<80;i++){
          for(const r of [0,3.75,7,11.999,radius-.001,radius]){
            const q=atRing(i*.0785398,r);
            assert.equal(map.earth.sample(q.x,q.z),0,label+' '+p.name+' '+i);
            assert.equal(q.y,map.baseHeight(q.x,q.z));
          }
        }
      }
    }
    assert.ok(map.earth.count>0);
    for(const p of game.depots)assert.equal(map.earth.sample(p.x,p.z),0);
    map.restore();
    assert.equal(map.earth.cells.size,0);
    assert.equal(map.earth.tiles.some(Boolean),false);
  });
}
const flat={near:()=>[],height:()=>0,wet:()=>false,clear:()=>true};
const body=(x,z=0,team=1)=>({x,z,y:0,team,alive:true,jump:0});
test('Depth wins over array order, with separate lowered and airborne poses',()=>{
  const p=body(0,0,0),a=body(7),b=body(20);
  const g={actors:[p,b,a],cars:[],map:flat};
  const pick=()=>frontPick(g,p,0,0,100);
  assert.equal(pick().unit,a);
  near(pick().x,7-.264);
  a.crouch=true;assert.equal(pick().unit,b);
  a.jump=.46;assert.equal(pick().unit,a);
  a.jump=2.1;assert.equal(pick().unit,b);
  a.alive=b.alive=false;assert.equal(pick().unit,null);near(pick().x,100);
});
test('Thin panels and sloping terrain stop the rendered line at the surface',()=>{
  const b={x:5.131,z:0,y:0,w:.04,h:2,d:5};
  const map={...flat,near:()=>[b]};
  const p=frontPick({map,actors:[body(12)],cars:[]},body(0,0,0),0,0,14);
  assert.equal(p.unit,null);assert.equal(p.block,b);near(p.x,5.111);
  const h=frontClip({...flat,height:x=>x*.2},0,2,0,1,-.2,0,14);
  assert.ok(h.ground&&Math.abs(h.x-5)<.02);
});
test('A parked rotated vehicle covers the correct extent, even without occupants',()=>{
  const p=body(0,0,0),car={x:8,y:0,z:0,h:2.62,hp:500,type:'carrier',yaw:0};
  const g={map:flat,actors:[p,body(11)],cars:[car]};
  const pick=()=>frontPick(g,p,0,0,24);
  assert.equal(pick().unit,null);near(pick().d,8-2.73);
  car.yaw=Math.PI/2;near(pick().d,8-1.33);
  car.hp=0;assert.equal(pick().unit,g.actors[1]);
});
test('Streak moves at render time and the head never overshoots the contact',()=>{
  const f={x:0,y:1,z:0,u:100,h:1,v:0,start:1,life:.1};
  for(const low of [true,false]){
    let previous=-1;
    for(const t of [0,.01,.03,.04,.06,.08,.09]){
      const points=[];
      frontStreak({beam(a,b){points.push(a[0],b[0]);}},f,1+t,low);
      assert.equal(points.length,low?2:4);
      assert.ok(Math.min(...points)>=0&&Math.max(...points)<=100);
      assert.ok(points.at(-1)>=previous);previous=points.at(-1);
    }
    assert.equal(previous,100);
    frontStreak({beam(){assert.fail('expired segment');}},f,1.15,low);
  }
});
test('A full shot and a spread share the same occlusion test',()=>{
  const g=new FrontMatch(new Saltwind(),{ride:'foot',spawn:1});
  const p=g.player,b=g.actors[64],wall={x:8,z:0,y:0,w:.09,d:4,h:8};
  Object.assign(p,body(0,0,0),{yaw:0,pitch:0,car:null,crouch:false});
  Object.assign(b,body(10),{shield:0,health:100,car:null});
  g.map={...flat,near:()=>[wall]};g.cars=[];g.actors=[p,b];
  g.shoot(p);assert.equal(b.health,100);near(g.fx.find(f=>f.type==='line').u,7.955);
  p.slot='briar';g.scatter(p,true);assert.equal(b.health,100);
  assert.ok(g.fx.filter(f=>f.type==='line').every(f=>f.u<8));
});
test('A reassigned agent releases the prior reservation and keeps the active lane valid',()=>{
  const a={id:6,squad:6,team:0,goal:4,alive:true};
  const g={tick:1,actors:[a],siege:{open:[4,5],defend:1},distance:()=>100,
    zones:Array.from({length:7},(_,id)=>({id,count:id===5?[1,12]:[18,3],progress:.5}))};
  const f=frontLoad(g);assert.equal(f.lane[4],1);
  a.goal=frontSplit(g,a,4);frontReserve(g,a);
  assert.equal(a.goal,5);assert.equal(f.lane[4],0);assert.equal(f.lane[5],1);
  g.siege.open=[4];assert.equal(frontSplit(g,a,4),4);
});
test('Arrival slots are valid and detours never commit a blocked waypoint',()=>{
  const a={...body(3,0,0),id:1,squad:0,role:1};
  const map={...flat,blocked:(x,z)=>x<0||z>1,route:()=>({x:2,z:0})};
  const pt=frontArrival({actors:[a],cars:[],map,time:7},a,{x:0,z:0,id:1});
  assert.ok(!map.blocked(pt.x,pt.z));
  const q=frontDetour(map,a,0);assert.ok(q&&!map.blocked(q.x,q.z));
  assert.equal(frontDetour({...map,blocked:()=>true},a,0),null);
});
test('Spatial channel direction, occlusion, and a finite segment near the listener',()=>{
  const p={x:0,y:1.36,z:0},a=body(0,4);
  const right=frontAudioClip(flat,a,p,0),left=frontAudioClip(flat,a,p,Math.PI);
  near(right.pan,1);near(left.pan,-1);
  const blocked=frontAudioClip({...flat,clear:()=>false},a,p,0);
  assert.ok(blocked.blocked&&blocked.cutoff<right.cutoff);
  const f={x:-10,y:1,z:1,u:10,h:1,v:1,life:.1};
  assert.ok(frontPass(f,p,0).pan>0);
  assert.equal(frontPass(f,{...p,x:-12},0),null);
  assert.equal(frontPass(f,{...p,z:8},0),null);
});
test('Reflection budget steps down before contact shading is lost',()=>{
  assert.deepEqual(['low','auto','high','ultra'].map(quality=>frontReflectionSteps({quality},1)),[0,7,11,16]);
  for(const options of [{quality:'auto'},{quality:'high',fx:'off'},{quality:'ultra',reflections:'off'}])
    assert.equal(frontReflectionSteps(options,.94),0);
});
test('All nine garage models support every livery, invalid entries resolve to stock',()=>{
  assert.equal(frontLivery('__proto__'),FRONT_LIVERIES.stock);
  for(const [model,spec] of Object.entries({...FRONT.rides,...MIRAGE_RIDES})){
    const c=Object.freeze({...spec,type:spec.chassis||model,model,x:0,y:0,z:0,yaw:0,speed:0,team:0,odometer:0,arcAt:0,studio:true});
    const hashes=new Set();
    for(const key of Object.keys(FRONT_LIVERIES)){
      const m=new SaltMesh();saltRide(m,c,true,0,flat,true,2,key);
      const {xyz,rgb}=m.pack();
      assert.ok(xyz.every(Number.isFinite)&&xyz.length===rgb.length*3&&xyz.length/9<11500);
      hashes.add(createHash('sha256').update(rgb).digest('hex'));
    }
    assert.equal(hashes.size,5,model);
  }
});

test('The rendered boundary uses the right capture radius and stays on the ground',()=>{
  for(const radius of [34,41])for(const simple of [true,false]){
    const z={x:201,z:56,id:4},map={rules:{radius},height:(x,z)=>.06*x+.11*z};
    const m=new SaltMesh();
    frontSurvey(m,map,z,0,47,0xecefde,false,simple);
    const [a,b,c]=[0,1,2].map(i=>m.xyz.slice(i*3,i*3+3));
    near((a[0]+c[0])*.5,z.x+radius);
    for(const p of [a,b,c])near(p[1],map.height(p[0],p[2])+.071);
    const samples=[];
    for(const t of [0,.11]){
      const mast=new SaltMesh();
      frontMast(mast,map,z,t,30,0xecefde,true,simple);
      const data=mast.pack();
      assert.ok(data.xyz.every(Number.isFinite));
      assert.ok(data.xyz.length/9<(simple?162:660));
      samples.push(data.xyz);
    }
    assert.notDeepEqual(samples[0],samples[1]);
  }
});
test('Static sun captures only update for changes to actual nearby casters',()=>{
  const m={earth:{tiles:new Uint32Array(192)},tileVersions:new Uint32Array(192),revision:0};
  const tiles=Array.from({length:192},(_,id)=>({x:(id%16)*100-750,z:Math.floor(id/16)*100-550,
    land:{id,xyz:[1]},make(){return {};}}));
  const cache=new FrontShadowArea();
  for(const [x,z] of [[0,0],[-624,-80],[132,200],[800,592],[-800,-592]]){
    const region=new Set(frontShadowTiles(tiles,null,x,z).map(a=>a.id));
    assert.ok(cache.changed(m,x,z));
    for(const field of [m.earth.tiles,m.tileVersions])for(let k=0;k<192;k++){
      field[k]++;m.revision++;
      assert.equal(cache.changed(m,x,z),region.has(k));
      assert.equal(cache.changed(m,x,z),false);
    }
    m.earth.tiles.fill(0);m.revision++;
    assert.equal(cache.changed(m,x,z),true);
  }
});

test('The moon and sunset highlights follow the panorama while overcast glints stay diffuse',()=>{
  const day=frontIlluminant('day'),moon=frontIlluminant('moon'),dusk=frontIlluminant('sunset');
  for(const {x,y,ray,shadow} of [day,moon,dusk,frontIlluminant('cloud')]){
    near(Math.hypot(...ray),1);
    near(Math.atan2(ray[2],ray[0])*4096/(2*Math.PI),x);
    near(896*.78-Math.asin(ray[1])*4096/(2*Math.PI),y);
    near(ray[0]*shadow[2],ray[2]*shadow[0]);
  }
  assert.ok(moon.yaw<day.yaw&&dusk.ray[1]<day.ray[1]);
  assert.ok(moon.specular[2]>moon.specular[0]&&dusk.specular[0]>dusk.specular[2]);
  assert.ok(Math.max(...frontIlluminant('cloud').specular)<.25);
});

test('A stationary bridge view has live lamps and changes shadow direction at night',()=>{
  const map=new Saltwind(),{bridge}=saltTiles(map);
  for(const x of [-46,46])for(const z of [-7,7])
    assert.ok(bridge.lamps.some(([u,y,v,r])=>Math.abs(x-u)<.01&&Math.abs(z-v)<.01&&y>8&&r>y-8));
  const day=new SaltShade(map),moon=new SaltShade(map,null,'moon');
  assert.ok(day.dx<moon.dx&&day.dz>moon.dz);
  assert.notDeepEqual(day.data,moon.data);
  assert.equal(moon.sync(map),false);
});

test('Bot lines use the lowered origin and rolled endpoint for both cover and damage',()=>{
  const g=new FrontMatch(new Saltwind(),{ride:'foot'}),a=g.actors[1],b=g.actors[64];
  Object.assign(a,body(0,0,0),{yaw:0,car:null,target:b,slot:'ar',crouch:false});
  Object.assign(b,body(12),{car:null,shield:0,crouch:false});
  g.actors=[a,b];g.cars=[];
  function line(walls=[],roll=0,height=flat.height){
    g.map={...flat,near:()=>walls,height};
    g.random=()=>roll;g.fx.length=0;a.cool=0;b.health=100;
    g.shoot(a);
    return g.fx.find(f=>f.type==='line');
  }
  const panel={x:1,y:0,z:0,w:.05,h:1.51,d:1};
  near(line([panel]).u,.975);assert.equal(b.health,100);
  const miss=line([{...panel,x:2,z:-.21,d:.08,h:3}],.99);
  near(miss.u,1.975);near(miss.v,-1.975*1.26/12);assert.equal(b.health,100);
  const slope=line([],0,x=>x*.5);
  assert.ok(Math.abs(slope.h-slope.u*.5)<.02);assert.equal(b.health,100);
  g.cars=[{x:6,y:0,z:0,h:2.62,hp:500,type:'carrier',yaw:Math.PI/2}];
  near(line().u,6-1.33);assert.equal(b.health,100);
  g.cars[0].hp=0;near(line().u,12);assert.ok(b.health<100);
});

test('Terrain edits retire crossing routes in a 128-player match and let bots rejoin beyond the pit',()=>{
  const m=new Saltwind(),g=new FrontMatch(m,{ride:'foot'});
  assert.equal(g.actors.length,128);
  const at=(x,z)=>({x,z,y:m.height(x,z)});
  const [a,far]=g.actors.filter(b=>b.bot&&!b.car),driver=g.actors.find(b=>b.bot&&b.car?.driver===b);
  const other=at(-344,50);
  for(const b of [a,driver])Object.assign(b,at(-376,0),{way:at(-344,0),navAt:99,stall:.35});
  Object.assign(far,at(-376,50),{way:other,navAt:99});
  const goal=a.goal;
  assert.equal(frontDig(g,at(-360,0),'c4'),true);
  for(const b of [a,driver]){
    assert.equal(b.way,null);assert.equal(b.navAt,0);assert.equal(b.stall,0);
  }
  assert.equal(a.goal,goal);assert.equal(far.way,other);assert.equal(far.navAt,99);
  const start={id:1,...at(-371,0)},p={...start},dest=at(-347,0);
  assert.ok(Math.abs(frontGroundWay(m,p,dest,.68).z)>1);
  for(let i=0;i<16&&p.x<-348;i++){
    const q=frontGroundWay(m,p,dest,.68),r=Math.hypot(q.x-p.x,q.z-p.z);
    assert.ok(q.x>p.x);
    m.move(p,2*(q.x-p.x)/r,2*(q.z-p.z)/r,.68);
    assert.ok(m.earth.sample(p.x,p.z)>-2);
  }
  assert.ok(Math.hypot(p.x-dest.x,p.z-dest.z)<2);
  m.restore();assert.equal(frontGroundWay(m,start,dest,.68),dest);
});

// Interpolate the rendered triangle, including points between vertices.
function surfaceHeight(xyz,x,z){
  for(let i=0;i<xyz.length;i+=9){
    const [ax,ay,az,bx,by,bz,cx,cy,cz]=xyz.subarray(i,i+9);
    const det=(bx-ax)*(cz-az)-(bz-az)*(cx-ax);
    if(!det)continue;
    const u=((x-ax)*(cz-az)-(z-az)*(cx-ax))/det;
    const v=((z-az)*(bx-ax)-(x-ax)*(bz-az))/det;
    if(u>=0&&v>=0&&u+v<=1)return ay+u*(by-ay)+v*(cy-ay);
  }
  assert.fail('missing ground at '+[x,z]);
}
test('Distant ground meets objective pads and masts before and after neighbouring edits',()=>{
  for(const map of [new Saltwind(),new Ashfall(),new Mirage(),new Mirage(true)]){
    const {tiles}=saltTiles(map);saltGround(map,tiles);
    const sites=[...map.rules.zones,...map.rules.bases];
    for(const edited of [false,true]){
      if(edited)for(const p of sites){
        const x=p.x+18,z=p.z;
        map.earth.dig({x,z,y:map.height(x,z)},'c4');
      }
      const cache=new Map();
      for(const p of sites){
        const radius=map.rules.bases.includes(p)?FRONT_FOUNDATION.base:FRONT_FOUNDATION.zone;
        const samples=[[0,0],[0,7],[9.45,8.1],[-9.45,-8.1]];
        for(let i=0;i<16;i++)samples.push([Math.cos(i*Math.PI/8)*radius,Math.sin(i*Math.PI/8)*radius]);
        for(const [dx,dz] of samples){
          const x=p.x+dx,z=p.z+dz;
          const t=tiles.find(t=>t.x-50<=x&&t.x+50>x&&t.z-50<=z&&t.z+50>z);
          if(!cache.has(t))cache.set(t,edited?frontRidge(map,t,SaltMesh):t.horizon??saltHorizon(map,t));
          near(surfaceHeight(cache.get(t).xyz,x,z),map.height(x,z));
        }
      }
    }
  }
});

test('A remote edit cannot switch sight or effect sampling on an untouched ridge',()=>{
  const map=new Saltwind(),height=map.height.bind(map);
  let calls=0;
  map.height=(x,z)=>{calls++;return height(x,z);};
  const at=(x,z)=>({x,z,y:height(x,z)});
  const sample=()=>{
    calls=0;
    const visible=map.clear(380.6173,34.66645,-151.66695,415.20359,34.93058,-161.51127);
    const effect=frontClip(map,380.6173,34.66645,-151.66695,1,.0076,-.2846,34.58);
    return [visible,effect.d,calls];
  };
  const before=sample();
  map.earth.dig(at(-360,0),'c4');
  assert.deepEqual(sample(),before);
  const crosses=(...v)=>map.earth.crosses(...v);
  for(const [x,z,u,v] of [[-435,0,-251,0],[-360,-80,-360,80],[-415,-55,-305,55],[-360,0,-360,0],[-400,10,-360,-30]]){
    assert.ok(crosses(x,z,u,v));assert.ok(crosses(u,v,x,z));
  }
  assert.equal(crosses(-398,50,-310,50),false);
  assert.equal(crosses(-398,5,-350,53),false);
  map.restore();assert.equal(crosses(-435,0,-251,0),false);
});

test('Passing cues follow the visible leading edge and stop at cover',()=>{
  const f={x:-10,y:1,z:1,u:10,h:1,v:1,start:2,life:.16},p={x:0,y:1,z:0};
  const pass=frontPass(f,p,0,flat);
  assert.ok(pass.volume>0&&pass.pan>0);
  const points=[];
  frontStreak({beam(a,b){points.push(b[0]);}},f,f.start+pass.at,false);
  near(points.at(-1),0);
  assert.equal(frontPass(f,p,0,{...flat,clear:()=>false}),null);
  frontStreak({beam(){assert.fail('future line');}},f,1.99,false);
  frontStreak({beam(){assert.fail('expired line');}},f,2.2,true);
});

test('A slide and a stationary landing each replace ordinary steps exactly once',()=>{
  const player={x:0,y:0,z:0,yaw:0,jump:0,alive:true,step:0,move:9,slideLeft:.5,justLanded:-100,hurt:-100};
  const map={...flat,roadDistance:()=>-1,rules:{water:50}};
  assert.equal(frontFootMaterial(map,player,'cloud'),'rain');
  assert.equal(frontFootMaterial(map,player,'day'),'deck');
  assert.equal(frontFootMaterial(map,{...player,x:120},'day'),'stone');
  assert.equal(frontFootMaterial({...map,desert:true,rules:{},roadDistance:()=>2},player,'cloud'),'powder');
  const starts=[],node=()=>({connect:v=>v,disconnect(){}});
  const ctx={currentTime:0,destination:node(),createWaveShaper:node,
    createGain:()=>({...node(),gain:{value:1,setTargetAtTime(){}}}),
    createBuffer:(n,length)=>({length,getChannelData:()=>new Float32Array(length)}),
    createBufferSource:()=>({...node(),playbackRate:{},start(){starts.push(this.buffer.length);},stop(){}}),
    createOscillator:()=>({...node(),start(){},stop(){}})};
  const audio=frontAudio({volume:.5,shotVolume:1,stepVolume:1,light:'cloud'},ctx);
  const g={map,player,time:1,actors:[player],fx:[],events:[]};
  audio.start('ar');audio.update(g);
  g.time=1.25;audio.update(g);
  player.slideLeft=0;player.jump=.5;g.time=1.75;audio.update(g);
  player.move=0;player.jump=0;player.justLanded=g.time=2;audio.update(g);
  g.time=2.1;audio.update(g);
  assert.deepEqual(starts,[Math.floor(.56*32000),Math.floor(.42*32000)]);
  audio.pause();
});

test('Flight poses follow object identity, start at emission and retire on contact',()=>{
  const g=new FrontMatch(new Saltwind(),{ride:'foot'}),motion=new SaltMotion();
  motion.capture(g);
  const a={x:3,y:2,z:0,dx:1,dy:0,dz:0,travel:3};
  const b={x:0,y:2,z:2,dx:0,dy:0,dz:1,travel:2};
  const c={x:6,y:4,z:0,yaw:0,slope:.5,remaining:FRONT_MOUNTS.vector.range-6};
  g.bolts.push(a,b);g.shells.push(c);g.time=++g.tick*FRONT.step;
  for(const k of [0,.25,.5,1]){
    const scene=motion.sample(g,k,FRONT.step);
    near(scene.bolts[0].x,k*3);near(scene.bolts[1].z,k*2);
    near(scene.shells[0].x,6*k);near(scene.shells[0].y,1+3*k);
    near(scene.shells[0].travel,6*k);assert.equal(a.x,3);assert.equal(c.y,4);
  }
  motion.capture(g);g.bolts.shift();g.shells.length=0;
  b.z=b.travel=5;g.time=++g.tick*FRONT.step;
  const scene=motion.sample(g,.5,FRONT.step);
  assert.equal(scene.bolts.length,1);assert.equal(scene.shells.length,0);
  near(scene.bolts[0].z,3.5);near(b.z,5);
});

test('Tyre ribbons cannot bridge an exit, reversal, hidden view or mid-strip depression',()=>{
  const tracks=new FrontTreads(8),m=new SaltStream(),cam={x:0,z:0};
  const c={driver:{},id:0,x:0,z:0,yaw:0,r:2,type:'scout',odometer:0,speed:12,hp:10};
  const map={...flat,revision:0,roadDistance:()=>1},g={stats:{},cars:[c],map,time:0};
  const draw=(x,low=false)=>{
    c.x=c.odometer=x;g.time+=.1;m.count=0;tracks.draw(m,g,cam,low);return m.count;
  };
  assert.equal(draw(0),0);assert.equal(draw(2),4);
  c.driver=null;draw(2);c.driver={};assert.equal(draw(4),4);
  c.speed=-12;assert.equal(draw(2),4);
  assert.equal(draw(1,true),0);assert.equal(draw(0),0);
  assert.equal(draw(-2),4);
  map.height=x=>Math.abs(x+2.682)<.4?-1:0;map.revision++;
  assert.equal(draw(-2),0);
  cam.overview=true;draw(-2);cam.overview=false;assert.equal(draw(-4),0);
});

test('Dust stays hidden if the car is visible but its wake is behind cover',()=>{
  const c={x:8,z:0,y:0,speed:12,yaw:0,hp:1,id:0};
  const game={time:.6,player:{},cars:[c],map:{...flat,clear:(x,y,z,u)=>u===8}};
  const gradient={addColorStop(){}},brush={createRadialGradient:()=>gradient,fillRect(){}};
  const draw=frontPlumes(()=>({getContext:()=>brush}),()=>({x:30,y:30,d:8,f:1}));
  const cam={x:0,y:1,z:0},view={quality:'high',motion:1,scale:1};
  let count=0;const ctx={save(){},restore(){},drawImage(){count++;}};
  draw(ctx,game,cam,view,100,100);assert.equal(count,0);
  game.map.clear=()=>true;draw(ctx,game,cam,view,100,100);assert.equal(count,4);
});

test('Tyre traces narrow smoothly without changing the cached edge or emitting expired geometry',()=>{
  const tracks=new FrontTreads(4),cam={x:0,z:0},c={driver:{},id:0,r:2,yaw:0,x:0,z:0,odometer:0,speed:15,hp:1};
  const g={map:{...flat,revision:0,roadDistance:()=>1},stats:{},cars:[c],time:0};
  const widths=[],m={quad(a,b){widths.push(Math.abs(a[2]-b[2]));}};
  tracks.draw(m,g,cam);c.odometer=c.x=2;g.time=.1;tracks.draw(m,g,cam);
  const copy=structuredClone(tracks.pieces[0].corners);c.speed=0;
  for(const t of [4.9,5.9,6.8,7]){g.time=t;tracks.draw(m,g,cam);}
  assert.equal(widths.length,8);near(widths[0],widths[2]);
  near(widths[4],widths[0]/2);assert.ok(widths[6]<widths[4]&&widths[6]>0);
  assert.deepEqual(tracks.pieces[0].corners,copy);
});
