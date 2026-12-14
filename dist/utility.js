import {BOUNDS} from './maps.js';

// Arcade items. All clocks, scoring and visibility live in the fixed-step
// match so the observer and browser game have exactly the same rules.
export const UTILITIES=Object.freeze({
 frag:{name:'수류탄',code:'PULSE',key:3,color:'#ff9b59',delay:1.45},
 flash:{name:'섬광탄',code:'FLARE',key:4,color:'#ffe38b',delay:1.12},
 smoke:{name:'연막탄',code:'MIST',key:5,color:'#74e2d8',delay:1.32}
});
export const GEAR_KEYS=Object.keys(UTILITIES);
const sat=t=>Math.min(1,Math.max(0,t));
const ease=t=>{t=sat(t);return t*t*(3-2*t);};
const pebble=.108;
export function provision(a){
 a.pack={frag:1,flash:1,smoke:1};
 a.held=null;a.cast=null;a.dazzle=0;a.lifeId=(a.lifeId||0)+1;
 a.utilityAt=0;
}

export function smokeCloud(p,age=0){
 const grow=ease(age/.87);
 return {x:p.x,y:p.y+.94*grow,z:p.z,age,radius:4.38*grow,weight:ease((10.5-age)/2.3)*grow};
}
// Length of the visible ray inside each ellipsoid, attenuated at the rim.
// The post-processing shader uses the same intersection and vertical scale.
export function throughMist(clouds,a,b){
 if(!clouds.length)return false;
 const dx=b.x-a.x,dy=((b.y??1.3)-(a.y??1.3))*1.32,dz=b.z-a.z;
 const len=Math.hypot(dx,dy,dz);
 if(len<.001)return false;
 let density=0;
 for(const c of clouds){
  if(c.radius<.005)continue;
  const x=c.x-a.x,y=(c.y-(a.y??1.3))*1.32,z=c.z-a.z;
  const t=(dx*x+dy*y+dz*z)/len;
  const h2=c.radius*c.radius-x*x-y*y-z*z+t*t;
  if(h2<=0)continue;
  const h=Math.sqrt(h2),thickness=Math.min(len,t+h)-Math.max(0,t-h);
  if(thickness>0)density+=thickness*c.weight*ease(h/(.68*c.radius));
  if(density>.85)return true;
 }
 return false;
}

function travel(p,level,dt){
 if(p.rest)return false;
 p.vy-=18*dt;
 let bounce=false;
 const n=Math.max(1,Math.ceil(Math.max(Math.abs(p.vx),Math.abs(p.vy),Math.abs(p.vz))*dt/.09));
 for(let i=0;i<n;i++){
  for(const axis of ['x','z','y']){
   const v='v'+axis,step=p[v]*dt/n;
   if(Math.abs(step)<1e-10)continue;
   let dest=p[axis]+step;
   if(axis==='y')dest=Math.max(pebble+(level.relief?.(p.x,p.z)||0),dest);
   else dest=Math.max(-BOUNDS[axis]+pebble,Math.min(BOUNDS[axis]-pebble,dest));
   const x=axis==='x'?dest:p.x,y=axis==='y'?dest:p.y,z=axis==='z'?dest:p.z;
   for(const o of level.occluders){
    const base=o.bottom||0;
    if(y-pebble>=o.h-1e-7||y+pebble<=base+1e-7||Math.abs(x-o.x)>=o.w/2+pebble-1e-7||Math.abs(z-o.z)>=o.d/2+pebble-1e-7)continue;
    const left=axis==='y'?base:o[axis]-(axis==='x'?o.w:o.d)/2;
    const right=axis==='y'?o.h:o[axis]+(axis==='x'?o.w:o.d)/2;
    dest=step>0?Math.min(dest,left-pebble):Math.max(dest,right+pebble);
   }
   if(Math.abs(dest-p[axis]-step)>1e-7){
    bounce ||= Math.abs(p[v])>2.7;
    p[v]*=-.39;
    if(axis==='y'&&step<0){
     p.vx*=.69;p.vz*=.69;
     if(Math.abs(p.vy)<.72)p.vy=0;
     if(!p.vy&&Math.hypot(p.vx,p.vz)<.31)p.rest=true;
    }
   }
   p[axis]=dest;
  }
 }
 return bounce;
}
export class UtilitySystem{
 constructor(match,blocked){
  this.match=match;this.blocked=blocked;this.flying=[];this.clouds=[];this.sequence=0;
 }
 clear(){
  this.flying.length=0;this.clouds.length=0;
  for(const a of this.match.actors){
   a.cast=null;a.held=null;a.dazzle=0;
  }
 }
 select(a,kind){
  if(!a.alive||a.cast||!['live','buy'].includes(this.match.phase))return false;
  if(kind===null){a.held=null;return true;}
  if(!GEAR_KEYS.includes(kind)||!a.pack[kind]||a.action||this.match.bomb?.defuser===a.id)return false;
  a.reloadAt=0;a.held=kind;return true;
 }
 use(a,pitch=0,yaw=a.yaw){
  const m=this.match,kind=a.held;
  if(!a.alive||m.phase!=='live'||a.cast||!a.pack[kind]||m.time<a.fireAt||a.action||m.bomb?.defuser===a.id)return false;
  if(!Number.isFinite(yaw)||!Number.isFinite(pitch))return false;
  a.pack[kind]--;a.held=null;a.invulnerable=0;
  a.cast={kind,yaw,pitch:Math.min(1.47,Math.max(-1.47,pitch)),start:m.time,released:false};
  a.fireAt=m.time+.67;a.lastSeen=m.time;
  m.emit('cast',{actor:a.id,kind});
  return true;
 }
 launch(a){
  const {yaw,pitch,kind}=a.cast;
  a.cast.released=true;
  const speed=14.8*Math.cos(pitch);
  const p={id:++this.sequence,kind,owner:a.id,lifeId:a.lifeId,x:a.x,y:a.y+1.47-(a.crouch||0)*.6,z:a.z,
    vx:-Math.sin(yaw)*speed,vy:4.8+14.8*Math.sin(pitch),vz:-Math.cos(yaw)*speed,age:0,rest:false};
  this.flying.push(p);
  this.match.emit('toss',{actor:a.id,kind});
 }
 burst(p){
  const m=this.match,owner=m.actors[p.owner];
  m.emit('burst',{kind:p.kind,x:p.x,y:p.y,z:p.z,actor:p.owner});
  if(p.kind==='smoke'){this.clouds.push(smokeCloud(p));return;}
  const flash=p.kind==='flash',range=flash?13:6.65;
  for(const a of m.actors){
   if(!a.alive||m.time<a.invulnerable||m.phase!=='live')continue;
   if(a===owner&&a.lifeId!==p.lifeId)continue;
   if(a.team===owner.team&&a!==owner)continue;
   const dst={x:a.x,y:a.y+(flash?1.53:1.01)-(a.crouch||0)*.53,z:a.z};
   const dx=p.x-a.x,dz=p.z-a.z,d=Math.hypot(dx,p.y-dst.y,dz);
   if(d>=range||this.blocked(p,dst,m.level))continue;
   if(flash){
    if(throughMist(this.clouds,p,dst))continue;
    const view=-(Math.sin(a.yaw)*dx+Math.cos(a.yaw)*dz)/Math.max(.001,Math.hypot(dx,dz));
    const strength=(.36+.64*ease(.5+view*.62))*ease(1-d/range);
    if(a===m.player&&2.45*strength>a.dazzle)m.emit('exposure',{x:p.x,y:p.y,z:p.z});
    a.dazzle=Math.max(a.dazzle,2.45*strength);
   }else{
    const points=Math.round(174*ease(1-d/range));
    if(points>0)m.damage(a,points,owner,false,'frag',p);
   }
  }
 }
 tick(dt){
  const m=this.match;
  for(const a of m.actors){
   a.dazzle=Math.max(0,a.dazzle-dt);
   if(!a.cast)continue;
   if(!a.alive){a.cast=null;continue;}
   const elapsed=m.time-a.cast.start;
   if(!a.cast.released&&elapsed>=.16)this.launch(a);
   if(elapsed>=.67)a.cast=null;
  }
  for(let i=this.clouds.length-1;i>=0;i--){
   const c=this.clouds[i],age=c.age+dt;
   if(age>=10.5){this.clouds.splice(i,1);continue;}
   // Keep the cloud's base fixed while it expands.
   const oldRise=.94*ease(c.age/.87),grow=ease(age/.87);
   c.age=age;c.y+=.94*grow-oldRise;c.radius=4.38*grow;c.weight=ease((10.5-age)/2.3)*grow;
  }
  for(let i=this.flying.length-1;i>=0&&m.phase==='live';i--){
   const p=this.flying[i];
   p.age+=dt;
   if(travel(p,m.level,dt))m.emit('bounce',{kind:p.kind,x:p.x,z:p.z});
   if(p.age>=UTILITIES[p.kind].delay){this.flying.splice(i,1);this.burst(p);}
  }
 }
}
