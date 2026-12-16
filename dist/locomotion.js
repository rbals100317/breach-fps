// Two-link leg solver for the six shared character rigs. Work in the root's
// local frame. No transient vectors, angles or matrices are allocated per step.
export function createFootwork(T,id,left,right){
 const {sin,cos,PI,abs,min,max,hypot}=Math,cycle=2*PI;
 const {damp,clamp}=T.MathUtils;
 const parts=[left,right].map((hip,index)=>{
  const knee=hip.children[0],foot=hip.getObjectByName('Boot');
  const upper=knee.position.clone(),lower=foot.position.clone();
  const A=upper.length(),B=lower.length();
  return {hip,knee,foot,upper:upper.normalize(),lower:lower.normalize(),A,B,sign:index?1:-1};
 });
 const goal=new T.Vector3(),joint=new T.Vector3(),axis=new T.Vector3(),vector=new T.Vector3();
 const worldShin=new T.Quaternion(),offset=new T.Quaternion(),angles=new T.Euler();
 let prevX,prevZ,since=0;
 const state={speed:0,phase:id*.76,across:0,forward:1,tilt:0,drop:0,crouch:0};
 function clear(){
  prevX=prevZ=undefined;since=0;
  state.speed=state.across=state.tilt=state.drop=0;state.phase=id*.76;state.forward=1;
 }
 function step(a,dt,rotation,studio,floor){
  const sn=sin(rotation),cs=cos(rotation);
  const dx=a.x-prevX,dz=a.z-prevZ,distance=hypot(dx,dz);
  const reset=!Number.isFinite(distance)||distance>1.25||dt>.24;
  prevX=a.x;prevZ=a.z;
  since+=dt;
  if(studio){
   state.speed=studio.speed;state.phase=studio.phase;
   state.across=studio.across||0;state.forward=studio.forward??1;since=0;
  }else if(reset){
   state.speed=state.across=0;state.forward=1;since=0;
  }else{
   const pace=min(1,(a.move||0)/3.5);
   state.speed=damp(state.speed,pace,15,dt);
   // Match runs at fixed ticks. Do not replace the last good direction on
   // display frames that fall between ticks, or animate a long respawn leap.
   if(distance>1e-5){
    const duration=min(.079,since);
    state.across=damp(state.across,(dx*cs-dz*sn)/distance,18,duration);
    state.forward=damp(state.forward,(-dx*sn-dz*cs)/distance,18,duration);
    since=0;
   }
   state.phase=(state.phase+dt*min(4.85,a.move||0)*3.04)%cycle;
  }
  // FRONTLINE supplies distance-interpolated stride phase. A pooled
  // rig must not restart on its template's foot when crossing a LOD.
  if(!studio&&Number.isFinite(a.stridePhase)){
   state.phase=a.stridePhase%cycle;
   if(reset)state.speed=min(1,(a.move||0)/3.5);
  }
  const crouch=state.crouch=reset?Number(!!a.crouch):damp(state.crouch,Number(!!a.crouch),17,dt);
  const {speed,phase,across,forward}=state;
  const lateral=across*speed,drive=forward*speed;
  state.tilt=lateral*.103;
  state.drop=0;
  for(const part of parts){
   const {hip,knee,foot,upper,lower,A,B,sign}=part;
   const p=(phase+(sign>0?PI:0))%cycle;
   // Recirculate the free foot in a lifted arc. The other sole travels
   // backwards at a steady rate relative to the hips while carrying weight.
   const swing=max(0,sin(p));
   const stride=p<PI?-cos(p):3-2*p/PI;
   const lift=swing*speed;
   const reach=sign*stride*lateral;
   const x=sign*(.172+.023*(1-speed)+reach*(reach<0?.071:.163)+abs(lateral)*.024*lift);
   const z=.014+.068*crouch+sign*(.088*(1-speed)*(1-.64*crouch)+lateral*.089)-.316*stride*drive*(1-.46*crouch);
   let surface=0;
   if(floor&&abs(a.x)>37){
    const h=floor(a.x+cs*x+sn*z,a.z+cs*z-sn*x)-(a.y||0);
    surface=clamp(h,-.166,.202);
   }
   const y=.098+.129*lift*(1-.66*crouch)+surface;
   const radius2=(x-hip.position.x)**2+z*z;
   const maxHeight=Math.sqrt(max(.01,(A+B-.003)**2-radius2));
   hip.position.y=min(.861-.404*crouch+.011*lift,y+maxHeight);
   hip.position.z=.072*crouch;
   state.drop=max(state.drop,.861-.404*crouch-hip.position.y);
   goal.set(x-hip.position.x,y-hip.position.y,z-hip.position.z);
   const length=goal.length();
   axis.copy(goal).multiplyScalar(1/length);
   const depth=(A*A-B*B+length*length)/(2*length);
   // The knee pole angles outward slightly to keep the legs distinct.
   joint.set(sign*.147+.126*lateral,0,-1);
   joint.addScaledVector(axis,-joint.dot(axis)).normalize()
    .multiplyScalar(Math.sqrt(max(0,A*A-depth*depth))).addScaledVector(axis,depth);
   hip.quaternion.setFromUnitVectors(upper,vector.copy(joint).normalize());
   worldShin.setFromUnitVectors(lower,vector.subVectors(goal,joint).normalize());
   knee.quaternion.copy(hip.quaternion).invert().multiply(worldShin);
   angles.set(-.335*lift*(.71+.29*forward),-sign*.084-.138*lateral,.098*lateral*lift,'YXZ');
   foot.quaternion.copy(worldShin).invert().multiply(offset.setFromEuler(angles));
  }
  return state;
 }
 return {step,clear};
}
