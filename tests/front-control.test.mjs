import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import {FrontKeys,frontStride,frontStrideReset,frontSteering,frontLookRate,frontDeployments} from '../dist/front-control.js';
import {FrontMatch,FRONT} from '../dist/front-match.js';
import {Mirage} from '../dist/mirage.js';
import {Ashfall} from '../dist/ashfall.js';
import {Saltwind} from '../dist/saltwind.js';
import {saltCamera} from '../dist/front-view.js';
import {saltTiles,saltGround,SaltMesh,saltRide} from '../dist/front-art.js';
import {useFrontFinish} from '../dist/front-finish.js';
import {FrontNight} from '../dist/front-night.js';
import {frontShadowTiles} from '../dist/front-sun.js';

test('legacy vehicle and site choices migrate only to their original conquest map',()=>{
  for(const [field,other] of [['ashfall','saltwind'],['saltwind','ashfall']]){
    const choice={spawn:0,ride:'carrier'};
    const slots=frontDeployments({field,...choice,defend:{spawn:3,ride:'spire'}});
    assert.deepEqual(slots[field],choice);
    assert.deepEqual(slots[other],{});
    assert.deepEqual(slots.defend,{spawn:3,ride:'spire'});
    assert.deepEqual(slots.attack,{});
  }
});

test('returning from Mirage preserves both independent deployments and both sides',()=>{
  const saved={field:'mirage',spawn:2,ride:'foot'};
  const slots=frontDeployments(saved);
  assert.deepEqual(slots.ashfall,slots.saltwind);
  assert.notEqual(slots.ashfall,slots.saltwind);
  slots.saltwind={spawn:1,ride:'medic'};
  slots.attack={spawn:0,ride:'atlas'};
  slots.defend={spawn:4,ride:'foot'};
  const next=frontDeployments(JSON.parse(JSON.stringify({...saved,...slots})));
  assert.deepEqual(next,slots);
  assert.deepEqual(next.ashfall,{spawn:2,ride:'foot'});
});

const flat={move(p,x,z){p.x+=x;p.z+=z;return Math.hypot(x,z);}};
function runner(){
  const p={x:0,z:0,jump:0,vy:0,step:0,move:0,yaw:0,slowed:0};
  frontStrideReset(p);
  let now=0;
  return {p,step(input={},n=1,map=flat){
    for(let i=0;i<n;i++)frontStride(map,p,input,FRONT.step,now+=FRONT.step);
  }};
}
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b);

test('An input shorter than 1/30 second is consumed once on foot or in a car',()=>{
  const k=new FrontKeys();
  for(const key of ['Space','KeyD','KeyW']){k.add(key);k.delete(key);}
  const tap=k.read({},false);
  assert.equal(tap.forward,1);assert.equal(tap.right,1);assert.ok(tap.jump);
  const idle=k.read({},false);
  assert.equal(idle.forward,0);assert.equal(idle.right,0);assert.ok(!idle.jump);
  k.add('Space');assert.ok(k.read({},true).jump);assert.ok(k.read({},true).jump);
  k.clear();assert.ok(!k.read({},true).jump);
});

test('Toggle movement is independent of vehicle controls and reset cancels queued input',()=>{
  const k=new FrontKeys(),opt={runToggle:true,crouchToggle:true};
  k.add('ShiftLeft');k.delete('ShiftLeft');
  k.read(opt,false);k.read(opt,false);k.add('KeyW');
  assert.equal(k.read(opt,false).fast,true);
  k.delete('KeyW');k.read(opt,false);k.add('KeyW');assert.ok(!k.read(opt,false).fast);
  k.add('KeyC');k.delete('KeyC');assert.ok(k.read(opt,false).crouch);
  assert.ok(k.read(opt,false).crouch);
  assert.ok(!k.read(opt,true).crouch);
  k.add('Space');k.clear();assert.deepEqual(k.read(opt,false),new FrontKeys().read({},false));
});

test('Scoreboard preserves held movement and never replays a pending jump or a released key',()=>{
  const k=new FrontKeys();
  k.add('KeyW');k.add('Space');k.add('KeyH');k.scoreboard();
  assert.equal(k.read({},false,true).forward,0);
  k.add('KeyD');k.delete('KeyD');k.scoreboard();
  const input=k.read({},false);
  assert.equal(input.forward,1);assert.equal(input.right,0);
  assert.ok(!input.jump&&!input.aid);
  k.scoreboard();k.delete('KeyW');k.scoreboard();
  assert.equal(k.read({},true).forward,0);
});

test('Look matches the projected field of view. Driver and zoom multipliers compose',()=>{
  const settings={fov:75,sensitivity:1.3,driveSense:1.7,zoomSense:.71};
  const base=frontLookRate(settings,false,false);
  close(base,.0021*settings.sensitivity);
  close(frontLookRate(settings,true,false),base*settings.driveSense);
  close(frontLookRate(settings,false,true,22)/base,Math.tan(11*Math.PI/180)/Math.tan(37.5*Math.PI/180)*.71);
  close(frontLookRate(settings,true,true,22)/base,Math.tan(.545/2)/Math.tan(1.14/2)*.71*1.7);
});

test('Stride accelerates, has no diagonal boost and brakes to rest without drifting',()=>{
  const {step,p}=runner(),d=runner();
  step({forward:1});assert.ok(p.move>2&&p.move<6.5);
  step({forward:1},34);d.step({forward:1,right:1},35);
  close(p.move,6.5);close(p.move,d.p.move);close(p.x,Math.hypot(d.p.x,d.p.z));
  const braking=p.x;step({},6);close(p.move,0);assert.ok(p.x-braking<.12);
  step({forward:1},12);step({forward:-1});assert.ok(p.velX<0);
});

test('Slide requires momentum, loses speed and terminates on a wall',()=>{
  const {p,step}=runner(),run={forward:1,fast:true};
  step({crouch:true,forward:1});assert.equal(p.slideLeft,0);
  step(run,14);step({...run,crouch:true});
  assert.ok(p.slideLeft>0&&p.crouch);const first=p.move;
  step({forward:1},5);assert.ok(p.move<first&&p.move>4);
  step({...run,crouch:true},1,{move(){return 0;}});
  assert.equal(p.slideLeft,0);assert.equal(p.velX,0);
  step({...run,crouch:true},48);assert.ok(p.move<4);assert.ok(!p.running);
  step(run,18);step({...run,crouch:true});assert.ok(p.slideLeft>0);
  step({jump:true});assert.equal(p.slideLeft,0);assert.ok(p.jump>0);
});

test('Holding space cannot bounce, but a landing input is buffered for the next step',()=>{
  const {p,step}=runner();
  step({jump:true},43);assert.equal(p.jump,0);
  step();step({jump:true});assert.ok(p.jump>0);
  for(let i=0;i<28&&(p.vy>=0||p.jump>.32);i++)step();
  assert.ok(p.jump>0&&p.vy<0);
  step({jump:true});step({},3);assert.ok(p.jump>0&&p.vy>0);
  frontStrideReset(p);assert.equal(p.jumpBuffer,0);assert.equal(p.slideLeft,0);
});

test('Steering eases to a smaller high-speed limit and centres when released',()=>{
  const fast={speed:35,top:35,type:'scout',steer:0},slow={...fast,speed:2};
  const rate=frontSteering(slow,1,FRONT.step);
  assert.ok(rate>0&&rate<1.95);
  for(let i=0;i<42;i++){frontSteering(fast,1,FRONT.step);frontSteering(slow,1,FRONT.step);}
  assert.ok(frontSteering(fast,1,FRONT.step)<.68*frontSteering(slow,1,FRONT.step));
  for(let i=0;i<10;i++)frontSteering(slow,0,FRONT.step);
  assert.equal(slow.steer,0);
});

test('Free view preserves world heading while turning and the follow setting still tracks the chassis',()=>{
  const g=new FrontMatch(new Mirage(),{spawn:0,ride:'dart'}),p=g.player,c=p.car;
  const initial=c.yaw;
  g.human(p,FRONT.step,{forward:1,right:1,independent:true,orbit:.25});
  assert.notEqual(c.yaw,initial);close(c.turret,initial+.25);
  g.human(p,FRONT.step,{forward:1,right:1,independent:false,orbit:.25});
  close(c.turret,c.yaw+.25);
  const detail=()=>{const m=new SaltMesh();saltRide(m,c,true,g.time,g.map,true);return m.pack().xyz;};
  const tilted=detail();c.steer=0;const neutral=detail();
  assert.equal(tilted.length,neutral.length);assert.notDeepEqual(tilted,neutral);
  assert.ok(tilted.every(Number.isFinite));
});

test('Camera follows mouse without delay and smooths posture independently of the simulation clock',()=>{
  const g=new FrontMatch(new Ashfall(),{ride:'foot'}),p=g.player;
  const v={motion:0,fov:78,ads:false,orbit:0,tilt:0};
  const top=saltCamera(g,v,1/60);
  p.crouch=true;p.yaw+=.42;const mid=saltCamera(g,v,1/60);
  close(mid.yaw,p.yaw);assert.ok(mid.y<top.y&&mid.y>top.y-.53);
  for(let i=0;i<42;i++)saltCamera(g,v,1/60);
  close(v.last.y,p.y+1.12);
  p.running=true;p.move=10.8;
  close(saltCamera(g,v,1/60).fov,78*Math.PI/180);
});

test('The chase camera retracts on contact and lengthens only into clear space',()=>{
  const g=new FrontMatch(new Mirage(),{spawn:0,ride:'atlas'});
  const v={motion:.8,fov:78,ads:false,orbit:0,tilt:0};
  const base=saltCamera(g,v,1/60);assert.ok(base.boom>0);
  const clear=g.map.clear;g.map.clear=()=>false;
  const closeUp=saltCamera(g,v,1/60);assert.equal(closeUp.boom,0);
  g.map.clear=clear;
  const out=saltCamera(g,v,1/60);assert.ok(out.boom>0&&out.boom<base.boom);
});

test('Precision shading bypasses low quality, manual disable and reduced automatic scale',()=>{
  assert.equal(useFrontFinish({quality:'low'},1),false);
  assert.equal(useFrontFinish({quality:'high',fx:'off'},1),false);
  assert.equal(useFrontFinish({quality:'auto'},.74),false);
  assert.equal(useFrontFinish({quality:'auto'},.95),true);
  assert.equal(useFrontFinish({quality:'ultra'},1),true);
});

test('Occluders on every map include off-screen neighbours, valid surfaces and actual lamps',()=>{
  for(const map of [new Saltwind(),new Mirage(),new Ashfall()]){
    const {tiles,bridge}=saltTiles(map);saltGround(map,tiles);
    const spot=map.rules.zones[1],batch=frontShadowTiles(tiles,bridge,spot.x,spot.z);
    assert.ok(batch.length>=4);assert.ok(batch.every(b=>b.xyz.every(Number.isFinite)));
    assert.ok(batch.some(b=>b.ground));assert.ok(batch.includes(bridge));
    const t=tiles.find(tile=>tile.trim&&tile.understory);
    if(t)t.verge=t.understory();
    const lamps=[bridge,...tiles.map(b=>b.verge||b.street)].flatMap(b=>b?.lamps??[]);
    assert.ok(lamps.length>0,map.rules.id);
    assert.ok(lamps.every(l=>l.length===4&&l.every(Number.isFinite)&&l[3]>0));
    assert.deepEqual(frontShadowTiles(tiles,bridge,spot.x,spot.z),batch);
  }
});

test('Night lights prefer the driven vehicle, stop at walls and clear retired sources',()=>{
  const effect=new FrontNight(T),p={x:9,y:2,z:3,yaw:0,hp:800,driver:{}};
  const game={cars:[{...p,driver:null},p,{...p,fixed:true}],player:{car:p},map:{blocked:x=>x>18,height:()=>1}};
  const cam={x:0,z:0,yaw:0};
  effect.update(game,cam,{eachLamp:fn=>{fn(5,3,4,9);fn(148,2,1,7);}});
  assert.equal(effect.points.filter(p=>p.w>0).length,1);
  assert.equal(effect.beams.filter(p=>p.w>0).length,1);
  assert.ok(effect.beams[0].w<18&&effect.beams[0].w>3);
  p.hp=0;effect.update(game,cam,{eachLamp(){}});
  assert.ok(effect.points.every(p=>p.w===0));assert.ok(effect.beams.every(p=>p.w===0));
});
