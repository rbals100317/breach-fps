import {moveActor} from './core.js';
import {groundY} from './maps.js';

// One controller serves the match and practice court. Input edges are
// queued between the DOM event and a fixed simulation tick.
export const STRIDE={walk:5.1,run:7.1,crouch:2.3,focus:3.3,slide:.59,buffer:.115};
const stepBlend=(a,b,rate,dt)=>a+(b-a)*(1-Math.exp(-rate*dt));
const rampStep=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
// The display may be faster than the 60 Hz simulation. Only interpolate
// between positions that have already passed collision checks. Keep yaw,
// pitch, key edges and all game rules on their native clocks.
export function createStepView(){
 const a={},pose={};
 let valid=false;
 function clear(){valid=false;}
 function remember(p,f){
  valid=p.alive!==false;
  a.x=p.x;a.y=p.y||0;a.z=p.z;
  if(!f)return;
  a.stair=f.stair;a.phase=f.phase;a.crouch=f.crouch;a.speed=f.speed;
  a.landing=f.landing;a.bank=f.bank;a.slide=f.slide;a.air=f.air;
 }
 function sample(p,alpha,f){
  const y=p.y||0;
  let t=Math.min(1,Math.max(0,alpha));
  // Respawns, camera cuts and map changes must never smear across the arena.
  if(!valid||p.alive===false||(a.x-p.x)**2+(a.y-y)**2+(a.z-p.z)**2>.55**2)t=1;
  const u=1-t;
  pose.x=t===1?p.x:a.x*u+p.x*t;
  pose.z=t===1?p.z:a.z*u+p.z*t;
  pose.y=t===1?y:a.y*u+y*t;
  pose.move=p.move;
  if(f){
   pose.stair=t===1?f.stair:a.stair*u+f.stair*t;
   pose.phase=t===1?f.phase:a.phase*u+f.phase*t;
   pose.crouch=t===1?f.crouch:a.crouch*u+f.crouch*t;
   pose.speed=t===1?f.speed:a.speed*u+f.speed*t;
   pose.air=t===1?f.air:a.air*u+f.air*t;
   pose.landing=t===1?f.landing:a.landing*u+f.landing*t;
   pose.bank=t===1?f.bank:a.bank*u+f.bank*t;
   pose.slide=t===1?f.slide:a.slide*u+f.slide*t;
  }
  return pose;
 }
 return {clear,remember,sample};
}
export function createStride(){
 const f={},view=createStepView();
 let queued=0,duck=false,lowEdge=false,slideLeft=0,cooldown=0;
 function reset(){
  view.clear();queued=0;duck=false;lowEdge=false;slideLeft=cooldown=0;
  Object.assign(f,{vx:0,vz:0,crouch:0,slide:0,sliding:false,sprint:false,air:0,
   phase:0,foot:0,speed:0,stair:0,landing:0,bank:0,justSlid:false,justLanded:false});
 }
 reset();
 function interrupt(){
  view.clear();queued=0;duck=false;lowEdge=false;slideLeft=0;
  f.vx=f.vz=f.speed=0;f.sliding=f.justSlid=f.sprint=false;
 }
 function press(key){
  if(key==='Space')queued=STRIDE.buffer;
  if(key==='KeyC')lowEdge=true;
 }
 function tick(a,keys,yaw,dt,world,active=true,zoom=false){
  view.remember(a,f);
  const forward=Number(keys.has('KeyW'))-Number(keys.has('KeyS'));
  const side=Number(keys.has('KeyD'))-Number(keys.has('KeyA'));
  const hold=keys.has('KeyC');
  const running=keys.has('ShiftLeft')&&forward>0&&!zoom;
  const x=a.x,z=a.z,y=a.y;
  const sn=Math.sin(yaw),cs=Math.cos(yaw);
  f.justSlid=f.justLanded=false;
  a.yaw=yaw;
  if(!active){
   interrupt();duck=hold;
   a.move=0;f.crouch=stepBlend(f.crouch,Number(hold),15,dt);
   a.crouch=f.crouch;return f;
  }
  cooldown=Math.max(0,cooldown-dt);
  const touching=!a.airborne;
  // Only a fresh crouch during a run starts a slide. Preserve the current
  // direction and shed speed. Holding the key must never chain slides.
  if(lowEdge&&!duck&&touching&&running&&cooldown<=0&&f.speed>5.52&&f.crouch<.2){
   slideLeft=STRIDE.slide;cooldown=1.03;f.justSlid=true;
  }
  lowEdge=false;duck=hold;
  if(slideLeft>0&&(forward<0||zoom))slideLeft=0;
  const t=1-slideLeft/STRIDE.slide;
  const sliding=slideLeft>0;
  const low=hold||sliding;
  f.crouch=stepBlend(f.crouch,Number(low),sliding?21:15,dt);
  f.slide=stepBlend(f.slide,sliding?1:0,sliding?18:12,dt);
  f.sprint=running&&!low;
  if(sliding){
   // Friction is time based, with a small amount of lateral steering.
   const decay=Math.exp(-(1.02+.97*t)*dt),arc=side*dt*.74;
   const c=Math.cos(arc),s=Math.sin(arc),vx=f.vx;
   f.vx=decay*(c*vx-s*f.vz);f.vz=decay*(s*vx+c*f.vz);
   slideLeft=Math.max(0,slideLeft-dt);
  }else{
   const magnitude=Math.max(1,Math.hypot(forward,side));
   const pace=(low?STRIDE.crouch:zoom?STRIDE.focus:running?STRIDE.run:STRIDE.walk)/magnitude;
   const tx=(cs*side-sn*forward)*pace,tz=(-sn*side-cs*forward)*pace;
   const brake=tx*f.vx+tz*f.vz<-.05;
   const rate=touching?(!side&&!forward?26:brake?23:17):(!side&&!forward?1.7:5.2);
   f.vx=stepBlend(f.vx,tx,rate,dt);f.vz=stepBlend(f.vz,tz,rate,dt);
  }
  if(Math.abs(f.vx)<.003)f.vx=0;
  if(Math.abs(f.vz)<.003)f.vz=0;
  world.move(a,f.vx*dt,f.vz*dt);
  const dx=a.x-x,dz=a.z-z;
  // Only motion which survived collision advances the foot cycle.
  if(Math.abs(dx)<Math.abs(f.vx*dt)-1e-6)f.vx=dx/dt;
  if(Math.abs(dz)<Math.abs(f.vz*dt)-1e-6)f.vz=dz/dt;
  const metres=Math.hypot(dx,dz);
  a.move=f.speed=metres/dt;
  if(f.speed<2.3)slideLeft=0;
  const ground=world.floor(a.x,a.z);
  if(queued>0&&touching&&!hold&&(f.crouch<.24||sliding)){
   a.vy=6.1;a.airborne=true;queued=0;slideLeft=0;
  }
  queued=Math.max(0,queued-dt);
  f.landing=stepBlend(f.landing,0,15,dt);
  if(a.airborne){
   a.vy-=17*dt;a.y+=a.vy*dt;
   if(a.y<=ground){
    f.justLanded=true;f.landing=Math.min(1,Math.abs(a.vy)/6);
    a.y=ground;a.vy=0;a.airborne=false;
   }
  }else{
   a.y=ground;f.stair=Math.max(-.21,Math.min(.21,f.stair+y-ground));
   if(!sliding)f.phase+=Math.PI*metres/(1.33+Math.min(1,f.speed/STRIDE.run)*.91);
  }
  f.air=stepBlend(f.air,Number(a.airborne),a.airborne?15:26,dt);
  f.stair=stepBlend(f.stair,0,21,dt);
  f.foot=Math.floor(f.phase/Math.PI+.5);
  f.bank=stepBlend(f.bank,(f.vx*cs-f.vz*sn)/STRIDE.run,12,dt);
  f.sliding=slideLeft>0;a.crouch=f.crouch;
  return f;
 }
 return {frame:f,reset,interrupt,press,tick,view:(a,alpha)=>view.sample(a,alpha,f)};
}
export function playSurface(level){
 return {floor:(x,z)=>groundY(level,x,z),move:(a,dx,dz)=>moveActor(a,dx,dz,level)};
}
export function courtSurface(){
 return {floor:()=>0,move(a,dx,dz){
  a.x=Math.max(-2.85,Math.min(2.85,a.x+dx));
  a.z=Math.max(-1.3,Math.min(1.55,a.z+dz));
 }};
}
// View feedback is independent of simulation, so turning off motion never
// alters movement speed, jump height or the number of input events consumed.
export function strideCamera(f,amount,zoomed=false){
 const scale=amount*(zoomed?.22:1),pace=rampStep(f.speed/STRIDE.run);
 const lift=.013*(Math.cos(f.phase*2-.28)-.14)*pace*(1-f.slide);
 return {height:scale*(lift-.046*f.landing-.043*f.slide),
  roll:scale*(f.bank*.0084+Math.sin(f.phase)*pace*.0024+.019*f.slide)};
}

// Preserve the player's calibrated hip and optic endpoints. The rendered
// focal length determines the ratio during the transition in either direction.
export function strideLookScale(display,wide,scope){
 const tight=scope||54,ratio=scope?tight/wide:.65;
 if(!Number.isFinite(display)||display>=wide||wide<=tight)return 1;
 if(display<=tight)return ratio;
 const rad=Math.PI/360,top=Math.tan(wide*rad);
 const t=(top-Math.tan(display*rad))/(top-Math.tan(tight*rad));
 return 1+(ratio-1)*t;
}
