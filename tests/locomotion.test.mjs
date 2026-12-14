import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import {createFootwork} from '../dist/locomotion.js';
import {LEVELS,groundY} from '../dist/maps.js';

function fixture(){
 const legs=[-1,1].map(s=>{
  const hip=new T.Group(),knee=new T.Group(),ankle=new T.Group();
  hip.position.set(s*.114,.877,0);
  knee.position.set(s*.037,-.423,-.031);
  ankle.name='Boot';ankle.position.set(s*.018,-.355,.043);
  knee.add(ankle);hip.add(knee);
  return hip;
 });
 const feet=legs.map(l=>l.getObjectByName('Boot'));
 return {legs,feet,walk:createFootwork(T,0,...legs)};
}
const point=foot=>foot.getWorldPosition(new T.Vector3());

test('Four-way steps preserve bone lengths, separate both feet and land with a flat sole',()=>{
 for(let direction=0;direction<8;direction++){
  const {legs,feet,walk}=fixture();
  let contacts=0,planted=0;
  for(let frame=0;frame<120;frame++){
   const a=direction*Math.PI/4;
   walk.step({x:0,z:0},1/120,0,{speed:1,phase:frame*Math.PI/60,across:Math.sin(a),forward:Math.cos(a)});
   const [u,v]=feet.map(point);
   assert.ok(u.x<-.086&&v.x>.086);
   assert.ok(u.distanceTo(v)>.18);
   for(let j=0;j<2;j++){
    const p=j?v:u;
    const knee=point(legs[j].children[0]);
    assert.ok(Math.abs(knee.distanceTo(legs[j].position)-Math.hypot(.037,.423,.031))<1e-6);
    assert.ok(Math.abs(p.distanceTo(knee)-Math.hypot(.018,.355,.043))<1e-6);
    assert.ok(p.y>.097&&p.y<.228);
    if(Math.abs(p.y-.098)<.0001){
     contacts++;
     const up=new T.Vector3(0,1,0).applyQuaternion(feet[j].getWorldQuaternion(new T.Quaternion()));
     if(up.y>.9999)planted++;
    }
   }
  }
  assert.equal(contacts,planted);
  assert.ok(planted>=120);
 }
});

test('World motion is projected into the facing direction, including empty 120 Hz frames and respawn',()=>{
 for(const [yaw,x,z,side,forward] of [[0,1,0,1,0],[0,-1,0,-1,0],[Math.PI/2,1,0,0,-1],[Math.PI/2,0,-1,1,0]]){
  const {walk}=fixture();
  let s;
  for(let k=0;k<120;k++){
   const n=Math.floor(k/2)*.06;
   s=walk.step({x:x*n,z:z*n,move:3.6},1/120,yaw);
  }
  assert.ok(Math.abs(s.across-side)<.001&&Math.abs(s.forward-forward)<.001);
  s=walk.step({x:42,z:40,move:0},1/60,yaw);assert.equal(s.speed,0);assert.equal(s.tilt,0);
  walk.clear();s=walk.step({x:0,z:0,move:0},1/60,yaw);assert.equal(s.phase,0);
 }
});

test('The weight bearing foot follows raised stair treads on all maps',()=>{
 let split=0;
 for(const level of Object.values(LEVELS)){
  const floor=(x,z)=>groundY(level,x,z);
  for(const stair of level.stairs){
   const {walk,feet}=fixture();
   const b=stair.steps[1],x=b.x-stair.dir*b.w/2,z=b.z,y=floor(x,z);
   walk.step({x,y,z},1/60,0,{speed:0,phase:0},floor);
   const [u,v]=feet.map(point);
   const diff=floor(x+v.x,z+v.z)-floor(x+u.x,z+u.z);
   assert.ok(Math.abs(diff)>.13);split++;
   assert.ok(Math.abs((v.y-u.y)-diff)<1e-5);
  }
 }
 assert.ok(split>=Object.keys(LEVELS).length);
});
