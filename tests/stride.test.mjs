import assert from 'node:assert/strict';
import test from 'node:test';
import {createStepView,createStride,playSurface,courtSurface,strideCamera,STRIDE} from '../dist/stride.js';
import {LEVELS} from '../dist/maps.js';
import {pointBlocked} from '../dist/core.js';

function driver(surface={move(a,x,z){a.x+=x;a.z+=z;},floor(){return 0;}},hz=60){
 const stride=createStride(),a={x:0,y:0,z:0,airborne:false,vy:0},keys=new Set();
 const down=key=>{keys.add(key);stride.press(key);};
 function step(n=1,yaw=0,live=true,zoom=false){
  for(let i=0;i<n;i++)stride.tick(a,keys,yaw,1/hz,surface,live,zoom);
  return stride.frame;
 }
 return {stride,a,keys,down,step};
}
test('Walking, turning, braking and the diagonal limit feel consistent across fixed tick sizes',()=>{
 const positions=[];
 for(const hz of [60,120,240]){
  const {a,step,down,keys}=driver(undefined,hz);
  down('KeyW');down('KeyD');
  assert.ok(step(hz).speed<=STRIDE.walk+.00001);
  assert.ok(Math.abs(a.x+a.z)<1e-5);positions.push(a.x);
  keys.clear();down('KeyS');assert.ok(step(hz/20).vz>0);
  keys.clear();assert.ok(step(hz/5).speed<.05);
 }
 assert.ok(Math.max(...positions)-Math.min(...positions)<.03);
});
test('A crouch tap after sprint starts one friction-limited slide, without chaining',()=>{
 const {stride,a,step,down}=driver();
 down('KeyC');assert.ok(!step().sliding);
 stride.reset();
 const sprint=driver();sprint.down('KeyW');sprint.down('ShiftLeft');sprint.step(22);
 sprint.down('ControlLeft');const initial=sprint.a.move;
 const f=sprint.step();assert.ok(f.sliding&&f.justSlid&&f.speed<=initial);
 const start=sprint.a.z;
 let last=f.speed,starts=0;
 for(let j=0;j<100;j++){
  sprint.step();
  if(f.justSlid)starts++;
  if(j<32)assert.ok(f.speed<last);
  if(j===32)assert.ok(start-sprint.a.z>2&&start-sprint.a.z<3.8);
  last=f.speed;
 }
 assert.equal(starts,0);assert.ok(!f.sliding&&f.crouch>.98);
 assert.equal(a.z,0);
});
test('A brief jump tap survives the last few ticks of a landing but not an entire jump',()=>{
 for(const [when,expect] of [[11,false],[40,true]]){
  const {down,keys,step,a}=driver();
  down('Space');step();keys.clear();step(when-1);
  assert.ok(a.airborne);down('Space');keys.clear();step(50-when);
  assert.equal(a.airborne,expect);
 }
 const {down,step,a}=driver();down('Space');step(120);assert.equal(a.airborne,false);
});
test('Pause, setup and respawn discard queued input and the slider at zero preserves the camera',()=>{
 const {down,step,stride,a}=driver();
 down('KeyW');down('ShiftLeft');step(21);down('KeyC');const f=step(9);
 assert.ok(f.slide>.5);
 const camera=strideCamera(f,0);
 assert.ok(camera.height===0&&camera.roll===0);
 down('Space');stride.interrupt();step();
 assert.equal(a.airborne,false);assert.equal(f.sliding,false);
 stride.reset();down('Space');step(10,0,false);step();assert.equal(a.airborne,false);
});
test('Wall contact cancels drift and footsteps in the court and all arenas',()=>{
 const {down,step,a}=driver(courtSurface());
 down('KeyW');down('ShiftLeft');const f=step(30);const phase=f.phase;
 step(120);assert.equal(phase,f.phase);assert.equal(f.speed,0);assert.equal(a.z,-1.3);
 for(const map of Object.values(LEVELS)){
  const d=driver(playSurface(map));Object.assign(d.a,map.spawns[0]);
  d.down('KeyW');d.down('ShiftLeft');
  for(let i=0;i<360;i++){
   if(i===17)d.down('KeyC');
   if(i===50)d.keys.delete('KeyC');
   if(i===73)d.down('Space');
   d.step(1,map.spawns[0].yaw+.006*i);
   assert.ok(!pointBlocked(d.a.x,d.a.z,.355,map),map.id);
   assert.ok(d.a.move<=STRIDE.run+.001&&d.a.y>=0);
  }
 }
});

test('60, 120, 144 and 240 Hz presentation advances every display frame at a steady pace without rewriting physics',()=>{
 for(const hz of [60,120,144,240]){
  const d=driver();d.down('KeyW');d.down('ShiftLeft');d.step(120);
  let carry=0,previous=d.stride.view(d.a,0).z;
  for(let i=0;i<hz*2;i++){
   carry+=1/hz;
   while(carry>=1/60-1e-8){d.step();carry-=1/60;}
   const before={...d.a},state={...d.stride.frame};
   const pose=d.stride.view(d.a,carry*60);
   assert.ok(Math.abs(previous-pose.z-STRIDE.run/hz)<1e-7,hz+' '+i);
   assert.deepEqual(before,d.a);assert.deepEqual(state,d.stride.frame);
   assert.ok(Math.abs(pose.z-d.a.z)<=STRIDE.run/60+1e-7);
   previous=pose.z;
  }
 }
});
test('Pose sampling snaps to a new spawn and never interpolates past an obstacle',()=>{
 const v=createStepView(),a={x:1,y:0,z:1,alive:true};
 assert.equal(v.sample(a,0).x,1);
 v.remember(a);a.x=1.08;
 assert.ok(Math.abs(v.sample(a,.5).x-1.04)<1e-8);
 assert.equal(v.sample(a,2).x,1.08);
 a.x=-23;assert.equal(v.sample(a,.25).x,-23);
 a.alive=false;v.remember(a);a.alive=true;a.x=-23.1;
 assert.equal(v.sample(a,.15).x,-23.1);
 const d=driver(courtSurface());d.down('KeyW');d.down('ShiftLeft');
 for(let j=0;j<45;j++){
  d.step();
  for(let i=0;i<=8;i++)assert.ok(d.stride.view(d.a,i/8).z>=-1.30000001);
 }
 d.stride.interrupt();d.a.z=-1;assert.equal(d.stride.view(d.a,.3).z,-1);
});
