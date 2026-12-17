// Human input and locomotion. Only consume edges at the fixed simulation
// step so a physical tap that fits between two frames is still represented.
const frontStrideKeys=new Set(['KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight','KeyC','Space']);
export class FrontKeys{
  constructor(){
    this.down=new Set();this.edges=new Set();this.clear();
  }
  clear(){
    this.down.clear();this.edges.clear();this.runningBefore=this.run=this.low=false;
  }
  add(code){
    if(!this.down.has(code)&&frontStrideKeys.has(code))this.edges.add(code);
    this.down.add(code);
  }
  delete(code){this.down.delete(code);}
  has(code){return this.down.has(code);}
  // The score overlay consumes actions, but held movement resumes on release.
  scoreboard(){
    this.edges.clear();
    for(const code of this.down)if(!frontStrideKeys.has(code)||code==='Space')this.down.delete(code);
  }
  read(settings,vehicle,board=false){
    if(board)return {forward:0,right:0,fast:false,crouch:this.low||this.down.has('KeyC'),jump:false,aid:false};
    const held=k=>this.down.has(k)||this.edges.has(k);
    const forward=+held('KeyW')-held('KeyS'),right=+held('KeyD')-held('KeyA');
    const shift=held('ShiftLeft')||held('ShiftRight');
    const low=held('KeyC');
    const slide=this.edges.has('KeyC');
    if(vehicle)this.runningBefore=this.run=this.low=false;
    else{
      if(!settings.runToggle||this.runningBefore&&!forward&&!right)this.run=false;
      this.runningBefore=!!(forward||right);
      if(settings.runToggle&&(this.edges.has('ShiftLeft')||this.edges.has('ShiftRight')))this.run=!this.run;
      if(settings.crouchToggle&&slide)this.low=!this.low;
      if(this.edges.has('Space'))this.low=false;
    }
    const out={forward,right,fast:vehicle?shift:settings.autoRun?forward>0&&!shift&&!this.down.has('KeyH'):settings.runToggle?this.run:shift,
      crouch:!vehicle&&settings.crouchToggle?this.low:low,
      jump:vehicle?held('Space'):this.edges.has('Space'),aid:this.down.has('KeyH')};
    this.edges.clear();
    return out;
  }
}

// Older profiles used a single spawn/ride for both conquest maps. If the
// last map was Mirage the old conquest map is unknown, so keep that choice
// available on both until they are saved separately.
export function frontDeployments(saved){
  const legacy={spawn:saved.spawn,ride:saved.ride};
  return {
    ashfall:saved.ashfall??(saved.field==='saltwind'?{}:{...legacy}),
    saltwind:saved.saltwind??(saved.field==='ashfall'?{}:{...legacy}),
    attack:saved.attack??{},defend:saved.defend??{}
  };
}

// Match screen displacement to the focal length of the current optics.
// Never filter mouse deltas through character or camera inertia.
export function frontLookRate(options,car,zoom,scope,display=null){
  const base=.0021*options.sensitivity*(car?options.driveSense:1);
  const wide=car?1.14:options.fov*Math.PI/180;
  const tight=car?.545:(scope||48)*Math.PI/180;
  // Mouse events arrive between draws. Match the image actually on screen
  // through both directions of the zoom, including a reversal mid-transition.
  // Sprint FOV and the long lens from a previous mount never alter hip look.
  if(display&&!display.overview&&display.kind===!!car&&Number.isFinite(display.fov)){
    const fov=Math.min(wide,Math.max(tight,display.fov));
    const blend=(wide-fov)/(wide-tight);
    return base*(1+(options.zoomSense-1)*blend)*Math.tan(fov*.5)/Math.tan(wide*.5);
  }
  return zoom?base*options.zoomSense*Math.tan(tight*.5)/Math.tan(wide*.5):base;
}
export function frontStrideReset(a){
  a.velX=a.velZ=a.slideLeft=a.slideLock=a.jumpBuffer=a.running=0;
  a.justLanded=-100;a.wantJump=a.wantLow=false;
}
export function frontStride(map,a,input,dt,now){
  const x=input.forward||0,z=input.right||0,active=x!==0||z!==0;
  const c=Math.cos(a.yaw),s=Math.sin(a.yaw),length=Math.max(1,Math.hypot(x,z));
  const dx=(x*c-z*s)/length,dz=(x*s+z*c)/length;
  const slowed=a.slowed>now?.38:1;
  const run=input.fast&&!input.ads&&!input.fire&&active;
  // A crouch edge at full stride gives one short glide in the direction
  // of travel. A wall stops it. Holding the key cannot extend or repeat it.
  a.slideLock=Math.max(0,a.slideLock-dt);
  if(input.crouch&&!a.wantLow&&a.running&&a.move>8&&x>0&&!input.ads&&!a.jump&&!a.slideLock&&slowed===1){
    a.slideLeft=.54;a.slideLock=1.18;
  }
  a.wantLow=!!input.crouch;
  if(input.jump&&!a.wantJump)a.jumpBuffer=.132;
  a.wantJump=!!input.jump;
  if(input.ads||x<0||a.jumpBuffer>0||slowed<1)a.slideLeft=0;
  a.crouch=!!(input.crouch||a.slideLeft);
  if(a.jumpBuffer>0&&!a.jump&&!a.crouch){a.vy=5.5;a.jumpBuffer=0;}
  a.jumpBuffer=Math.max(0,a.jumpBuffer-dt);
  const airborne=!!a.jump;
  a.vy-=15*dt;a.jump=Math.max(0,a.jump+a.vy*dt);
  if(!a.jump){if(airborne)a.justLanded=now;a.vy=0;}
  a.running=!!(run&&!a.crouch);
  if(a.slideLeft>0){
    const speed=3.6+8.2*a.slideLeft/.54;
    const len=Math.max(.01,Math.hypot(a.velX,a.velZ));
    a.velX=a.velX/len*speed;a.velZ=a.velZ/len*speed;
    a.slideLeft=Math.max(0,a.slideLeft-dt);
  }else{
    const speed=(a.crouch?3.6:run?10.8:input.ads?4.2:6.5)*slowed;
    const turning=dx*a.velX+dz*a.velZ<0;
    const response=airborne?7:!active?39:turning?33:run?17:26;
    const gain=1-Math.exp(-response*dt);
    a.velX+=(dx*speed-a.velX)*gain;a.velZ+=(dz*speed-a.velZ)*gain;
  }
  if(Math.abs(a.velX)<.025)a.velX=0;
  if(Math.abs(a.velZ)<.025)a.velZ=0;
  const prevX=a.x,prevZ=a.z;
  a.move=map.move(a,a.velX*dt,a.velZ*dt)/dt;
  if(a.x===prevX)a.velX=0;
  if(a.z===prevZ)a.velZ=0;
  if(a.move<.1)a.slideLeft=0;
  a.step+=a.move*dt*1.75;
}

export function frontSteering(c,turn,dt){
  // Progressive steering and fast self-centring. Return rapidly through
  // neutral on a direction change, especially at road speed.
  const pace=Math.min(1,Math.abs(c.speed)/Math.max(1,c.top));
  c.steer??=0;
  const accel=!turn?32:turn*c.steer<0?28:18-8*pace;
  c.steer+=(turn-c.steer)*(1-Math.exp(-accel*dt));
  if(Math.abs(c.steer)<.003)c.steer=0;
  return c.steer*(1.97-.91*pace*pace)*(c.type==='vector'?.94:1);
}
