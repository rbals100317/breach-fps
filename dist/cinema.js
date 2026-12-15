import {groundY} from './maps.js';
import {adaptiveResolution} from './resolution.js';

// Constrain the third-person camera to the unobstructed portion of the
// camera boom. Test lintels separately so a walk through a gallery works.
export function boomLength(level,a,dx,dy,dz,wanted,padding=.16){
 let distance=wanted;
 const eye=a.y+1.4;
 for(const box of level.occluders){
  let lo=0,hi=distance;
  const x=box.x-a.x,y0=(box.bottom||0)-eye-padding,y1=box.h-eye+padding,z=box.z-a.z;
  const w=box.w*.5+padding,d=box.d*.5+padding;
  if(Math.abs(dx)<1e-7){if(Math.abs(x)>w)continue;}
  else{
   const a0=(x-w)/dx,a1=(x+w)/dx;
   lo=Math.max(lo,Math.min(a0,a1));hi=Math.min(hi,Math.max(a0,a1));
  }
  if(hi<lo)continue;
  if(Math.abs(dz)<1e-7){if(Math.abs(z)>d)continue;}
  else{
   const a0=(z-d)/dz,a1=(z+d)/dz;
   lo=Math.max(lo,Math.min(a0,a1));hi=Math.min(hi,Math.max(a0,a1));
  }
  if(hi<lo)continue;
  if(Math.abs(dy)<1e-7){if(y0>0||y1<0)continue;}
  else{
   lo=Math.max(lo,Math.min(y0/dy,y1/dy));hi=Math.min(hi,Math.max(y0/dy,y1/dy));
  }
  if(lo<=hi)distance=Math.max(0,lo-.06);
 }
 return distance;
}

// A symmetric filter in simulation time gives the same heading at a
// given frame regardless of play speed, pause state or seek direction.
export function followYaw(reader,tick,actor,probe={}){
 const base=actor.yaw;
 if(!actor.alive)return base;
 let sum=4*base,weights=4;
 for(const sign of [-1,1]){
  let prev=base;
  for(let i=1;i<=3;i++){
   const q=reader.sample(tick+sign*i*3,actor.id,probe);
   if(q.lifeId!==actor.lifeId||!q.alive)break;
   const turn=q.yaw-prev;
   prev+=Math.atan2(Math.sin(turn),Math.cos(turn));
   sum+=prev*(4-i);weights+=4-i;
  }
 }
 return sum/weights;
}

// Respect current obstacles immediately and ease back out of a narrow
// space over a fifth of a second. A former life cannot constrain this one.
export function followDistance(level,reader,tick,actor,dx,dy,dz,wanted,probe={}){
 let permitted=boomLength(level,actor,dx,dy,dz,wanted);
 for(let i=1;i<=3&&permitted>wanted*i/4;i++){
  const p=reader.sample(tick-3*i,actor.id,probe);
  if(p.lifeId!==actor.lifeId||p.alive!==actor.alive)break;
  permitted=Math.min(permitted,boomLength(level,p,dx,dy,dz,wanted)+wanted*i/4);
 }
 return permitted;
}

// Compare two consecutive game ticks from a fixed spot. Surface positions
// come from the local map, not from an imported camera or its orientation.
export function inspectionSite(level,event,pane){
 if(event.kind!=='pit'&&!pane)return null;
 if(pane){
  return {x:pane.x,y:pane.y,z:pane.z,angle:Math.atan2(pane.nx,pane.nz),
   tilt:.06,range:Math.min(6,Math.max(1.05,Math.max(pane.w,pane.h)*1.45)),wall:true};
 }
 const site={x:event.x,y:.06,z:event.z,angle:0,tilt:.86,range:4.5,wall:false};
 // Prefer a clear oblique angle so that the edge and slope remain legible.
 let best=-1;
 for(const tilt of [.86,1.15,1.37]){
  for(let i=0;i<12;i++){
   const angle=i*Math.PI/6;
   const d=inspectionPose(level,site,angle,tilt,site.range).distance;
   if(d>best){site.tilt=tilt;site.angle=angle;best=d;}
   if(d>=site.range-.005)return site;
  }
 }
 return site;
}

export function inspectionPose(level,site,heading,tilt,range){
 const dx=Math.sin(heading)*Math.cos(tilt),dz=Math.cos(heading)*Math.cos(tilt),dy=Math.sin(tilt);
 // Start outside the façade padding. Increase the offset at oblique angles.
 const pad=site.wall ? .26/Math.max(.25,Math.cos(heading-site.angle)*Math.cos(tilt)) : .01;
 const origin={x:site.x+dx*pad,y:site.y+dy*pad-1.4,z:site.z+dz*pad};
 const limit=boomLength(level,origin,dx,dy,dz,Math.max(0,range-pad),.018);
 const distance=Math.min(range,Math.max(.32,pad+limit));
 return {x:site.x+distance*dx,y:site.y+distance*dy,z:site.z+distance*dz,distance};
}

export function replayStage({T,scene,kit,camera,level,change,world,station,bomb,beacons,bursts,visibleWave,dim,still,auto=()=>false,clear}){
 let active=false,back,matchMap,tape,reader,previous,painted,orbit=0,tilt=.38,range=4.4;
 const models=new Map(),pose={},sample={},quality=adaptiveResolution();
 let locked=false,anchor=null,lastYaw=null,site=null;
 function toggleLock(){
  if(!locked)anchor=lastYaw;
  else{
   if(lastYaw!==null&&anchor!==null)orbit+=anchor-lastYaw;
   anchor=null;
  }
  locked=!locked;
 }
 const floor=(x,z)=>groundY(matchMap,x,z);
 const paths=new T.BufferGeometry(),positions=new T.BufferAttribute(new Float32Array(6*24),3);
 paths.setAttribute('position',positions);
 const traces=new T.LineSegments(paths,new T.LineBasicMaterial({color:0xffc574,transparent:true,opacity:.74,depthWrite:false}));
 traces.frustumCulled=false;
 function reset(){
  orbit=0;tilt=site?.tilt??.38;range=site?.range??4.4;anchor=null;
 }
 function inspect(event){
  if(!active)return false;
  site=event?inspectionSite(matchMap,event,event.kind==='pit'?null:world().scars.paneAt(event)):null;
  reset();
  return !!site;
 }
 function start(record,playback){
  if(active)return;
  site=null;active=true;tape=record;reader=playback;
  clear();back=level().id;
  if(tape.map!==back)change(tape.map,false);
  matchMap={...level(),relief:world().scars.height};
  previous=painted=null;lastYaw=null;locked=still();reset();quality.reset();
  for(let i=0;i<tape.names.length;i++){
   const rig=kit.bot(i,tape.mode!=='dm'?i<5:i===0,[]);
   rig.g.traverse(o=>{o.castShadow=false;});
   models.set(i,rig);scene.add(rig.g);
  }
  scene.add(traces);
 }
 function stop(){
  if(!active)return;
  active=false;
  for(const m of models.values())scene.remove(m.g);
  scene.remove(traces);models.clear();station.render(null);bomb.visible=false;beacons.render(null);
  bursts.clear();world().scars.clear();
  if(back!==level().id)change(back,false);
  site=tape=reader=matchMap=previous=painted=null;
 }
 function draw(s,focus,elapsed=0){
  const env=world(),who=s.actors[focus];
  if(previous!==s.terrain){env.scars.restore(s.terrain);previous=s.terrain;painted=null;}
  if(painted!==s.marks){env.scars.repaint(s.marks);painted=s.marks;}
  if(site){
   // Isolate geometry. Temporary actors, trails, haze and airborne
   // fragments would obscure the comparison and bias the two images.
   env.scars.replayGlass(s.terrain,s.tick,true);
   bursts.clear();beacons.render(null);station.render(null);bomb.visible=traces.visible=false;
   for(const rig of models.values())rig.g.visible=false;
   const heading=site.angle+orbit;
   const eye=inspectionPose(matchMap,site,heading,tilt,range);
   camera.position.set(eye.x,eye.y,eye.z);
   camera.rotation.set(-tilt,heading,0,'YXZ');
   camera.fov=61;camera.updateProjectionMatrix();
   const scale=auto()?quality.sample(elapsed,elapsed>0):1;
   env.render(camera,s.time,[],scale);
   return;
  }
  const calm=still();
  env.scars.replayGlass(s.terrain,s.tick,calm);
  bursts.seek(tape.events,s.eventIndex,s.tick,floor,dim(),calm);
  lastYaw=followYaw(reader,s.tick,who,sample);
  if(locked&&anchor===null)anchor=lastYaw;
  const heading=(locked?anchor:lastYaw)+orbit;
  const dx=Math.sin(heading)*Math.cos(tilt),dz=Math.cos(heading)*Math.cos(tilt),dy=Math.sin(tilt);
  const len=followDistance(matchMap,reader,s.tick,who,dx,dy,dz,range,sample);
  camera.position.set(who.x+dx*len,who.y+1.4+dy*len,who.z+dz*len);
  camera.rotation.set(-tilt,heading,0,'YXZ');
  camera.fov=62;camera.updateProjectionMatrix();
  for(const a of s.actors){
   const rig=models.get(a.id);
   // Sample both sides of a step, including on a backwards scrub. No
   // walking, rotation or particle system runs on the real game clock.
   const prior=reader.sample(s.tick-3,a.id,sample);
   const vx=a.x-prior.x,vz=a.z-prior.z,distance=Math.hypot(vx,vz);
   const moving=prior.lifeId===a.lifeId&&distance>.0001;
   const sn=Math.sin(a.yaw),cs=Math.cos(a.yaw);
   pose.speed=moving?Math.min(1,distance/.175):0;
   pose.phase=s.time*9.4+a.id*.76;
   pose.across=moving?(vx*cs-vz*sn)/distance:0;
   pose.forward=moving?(-vx*sn-vz*cs)/distance:1;
   rig.g.rotation.y=a.yaw;rig.tick(a,1,s.time,pose,floor);
   if(a.id===focus&&len<.87)rig.g.visible=false;
  }
  let n=0;
  for(let i=s.eventIndex-1;i>=0&&n<48;i--){
   const e=tape.events[i];
   if(s.tick-e.t>7||e.kind==='round')break;
   if(e.kind!=='hit'||e.a===e.b)continue;
   const from=reader.sample(e.t,e.b,sample);
   positions.setXYZ(n++,from.x,from.y+1.31,from.z);
   const to=reader.sample(e.t,e.a,sample);
   positions.setXYZ(n++,to.x,to.y+1.1,to.z);
  }
  paths.setDrawRange(0,n);traces.visible=n>0;positions.needsUpdate=true;
  bomb.visible=!!s.bomb&&['planted','dropped'].includes(s.bomb.state);
  if(bomb.visible)bomb.position.set(s.bomb.x,floor(s.bomb.x,s.bomb.z)+.02,s.bomb.z);
  station.render({time:s.time,relay:s.relay,player:who},heading);
  beacons.render(s.cores,s.time,floor,calm,s.collected);
  const scale=auto()?quality.sample(elapsed,elapsed>0):1;
  env.render(camera,s.time,s.clouds,scale,models,visibleWave(camera));
 }
 return {get active(){return active;},get locked(){return locked;},toggleLock,start,stop,draw,reset,inspect,
  rotate(x,y){
   orbit-=x*.008;
   if(site?.wall)orbit=Math.min(.99,Math.max(-.99,orbit));
   const low=site?.wall ? -.12 : site ? .25 : .02;
   tilt=Math.min(site?.wall ? .76 : 1.39,Math.max(low,tilt+y*.006));
  },
  zoom(d){range=Math.max(site?.wall ? .7 : 1.3,Math.min(12,range*Math.exp(.001*d)));}};
}
