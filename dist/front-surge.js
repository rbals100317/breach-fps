import {frontStrideReset} from './front-control.js';
import {FRONT_ROSTER} from './front-roster.js';
import {frontDig} from './front-earth.js';
// Fixed-clock rules used exclusively by FRONTLINE.
export const SURGE_AI={
  easy:  {scan:8,vision:116,interval:.24,jitter:.16,accuracy:.19,driver:.39,player:.68,power:13,react:.28},
  normal:{scan:5,vision:142,interval:.14,jitter:.09,accuracy:.41,driver:.58,player:.86,power:17,react:.15},
  hard:  {scan:4,vision:154,interval:.12,jitter:.07,accuracy:.50,driver:.63,player:.94,power:19,react:.09}
};
export const SURGE={first:18,duration:72,rest:23,hold:12,bonus:18,aid:1.3,reach:3.6,draw:.28};

export function surgeStart(){
  return {id:-1,last:-1,until:SURGE.first,side:-1,progress:0,wins:[0,0]};
}
export function surgeTick(g,dt,radius){
  const s=g.surge;
  if(s.id<0){
    if(g.time<s.until)return;
    let next=3;
    if(s.last!==-1){
      // Rotate through the front, with extra weight on disputed sectors.
      let best=-Infinity;
      for(const z of g.zones){
        if(z.id===s.last)continue;
        const score=(z.busy?2:0)+(z.owner<0?1:0)+g.random()*3;
        if(score>best){best=score;next=z.id;}
      }
    }
    Object.assign(s,{id:next,until:g.time+SURGE.duration,side:-1,progress:0});
    g.emit('surge',g.zones[next]);
    for(const a of g.actors)if(a.squad===2||a.squad===3)a.orderAt=0;
    return;
  }
  const z=g.zones[s.id];
  const side=z.owner>=0&&!z.busy&&z.count[z.owner]>0?z.owner:-1;
  if(side!==s.side){s.side=side;s.progress=0;}
  if(side>=0)s.progress+=dt;
  if(s.progress+1e-6>=SURGE.hold){
    s.wins[side]++;g.tickets[1-side]=Math.max(0,g.tickets[1-side]-SURGE.bonus);
    for(const a of g.actors){
      if(a.alive&&a.team===side&&g.distance(a,z)<radius)a.points+=120;
    }
    g.emit('secured',z,null,side);
  }else if(g.time<s.until)return;
  else g.emit('expired',z);
  Object.assign(s,{last:s.id,id:-1,until:g.time+SURGE.rest,side:-1,progress:0});
  for(const a of g.actors)if(a.squad===2||a.squad===3)a.orderAt=0;
}

// Re-evaluate on the respawn tick. Map previews must not advance the random
// stream or reserve a spot that may become unsafe during the countdown.
export function surgeRally(g){
  const p=g.player;
  if(p.alive||p.bot||g.finished)return null;
  let best=null,rank=Infinity;
  const goal=g.focus;
  for(let i=1;i<=3;i++){
    const mate=g.actors[i];
    if(!mate.alive||mate.car||mate.shield>g.time||mate.jump||
       g.time-mate.hurt<3||g.time-mate.fire<2||g.time-mate.blast<2)continue;
    const d=g.distance(mate,goal);
    if(d>=rank)continue;
    let safe=true;
    for(let j=FRONT_ROSTER.teamSize;j<g.actors.length;j++){
      const enemy=g.actors[j];
      if(enemy.alive&&Math.abs(enemy.x-mate.x)<36&&g.distance(mate,enemy)<36){safe=false;break;}
    }
    if(!safe)continue;
    for(let k=0;k<8;k++){
      const yaw=mate.yaw+Math.PI+k*Math.PI/4;
      const x=mate.x+2.8*Math.cos(yaw),z=mate.z+2.8*Math.sin(yaw);
      if(g.map.blocked(x,z,1.05))continue;
      const y=g.map.height(x,z);
      if(Math.abs(y-mate.y)>1.45||!g.map.clear(x,y+1,z,mate.x,mate.y+1,mate.z))continue;
      if(g.cars.some(c=>c.hp>0&&(c.x-x)**2+(c.z-z)**2<(c.r+1.15)**2))continue;
      if(g.actors.some(a=>a.alive&&!a.car&&(a.x-x)**2+(a.z-z)**2<1.44))continue;
      best={x,y,z,mate};rank=d;break;
    }
  }
  return best;
}

function surgeCanAid(g,a,b){
  return b&&!b.alive&&!b.revived&&b.team===a.team&&b.respawn>g.time&&
    Math.abs(b.x-a.x)<SURGE.reach&&g.distance(a,b)<SURGE.reach&&
    Math.abs(b.y-a.y)<1.6&&g.map.clear(a.x,a.y+1.1,a.z,b.x,b.y+.52,b.z);
}
export function surgePatient(g,a){
  let best=null,d=SURGE.reach;
  if(!a.alive||a.car||g.finished)return null;
  const start=a.team*FRONT_ROSTER.teamSize;
  for(let i=start;i<start+FRONT_ROSTER.teamSize;i++){
    const b=g.actors[i];
    if(!surgeCanAid(g,a,b))continue;
    const r=g.distance(a,b);
    if(r<d){d=r;best=b;}
  }
  return best;
}
// A rescue keeps the original inventory and can happen once per spawn.
export function surgeAid(g,a,held,dt,max){
  if(!held||!a.alive||a.car||a.reload||a.jump>0||g.time-a.hurt<.22||g.finished){
    a.patient=null;a.aid=0;return false;
  }
  if(!surgeCanAid(g,a,a.patient)){
    a.patient=surgePatient(g,a);a.aid=0;
  }
  const b=a.patient;
  if(!b)return false;
  a.aid+=dt;
  if(a.aid+1e-6>=SURGE.aid){
    if(!b.bot)frontStrideReset(b);
    Object.assign(b,{alive:true,revived:true,health:55,respawn:0,shield:g.time+1.1,
      target:null,way:null,navAt:0,orderAt:0,move:0,crouch:false,jump:0,vy:0,slowed:0,healed:g.time});
    a.points+=90;a.rescues++;a.patient=null;a.aid=0;g.stats.rescues++;
    if(a.team!==g.siege?.defend)g.tickets[a.team]=Math.min(max,g.tickets[a.team]+1);
    g.emit('rescue',a,b);
    if(!a.bot)g.note(b.name+' 구조   +90',1.5);
    if(!b.bot){g.squadSpawn=false;g.note(a.name+'의 구조로 전선 복귀',1.8);}
  }
  return true;
}

// The core travels along its initial view direction. No candidate list, steering
// or saved target. Sample the live world in short segments, including on a miss.
export function surgeLaunch(g,a,yaw,pitch,config){
  if(!a.launcher||g.time+1e-6<a.raised+SURGE.draw)return false;
  a.charges--;a.shield=0;a.arcAt=g.time+config.recovery;a.blast=g.time;
  const flat=Math.cos(pitch);
  const bolt={owner:a,team:a.team,x:a.x,y:a.y+a.jump+(a.crouch?1.12:1.65),z:a.z,
    dx:Math.cos(yaw)*flat,dy:Math.sin(pitch),dz:Math.sin(yaw)*flat,left:config.reach,travel:0};
  g.bolts.push(bolt);g.stats.arcs++;g.emit('arc',a,bolt);
  return true;
}
export function surgeFly(g,dt){
  for(let i=g.bolts.length-1;i>=0;i--){
    const q=g.bolts[i],a=q.owner,delta=Math.min(q.left,dt*94);
    const n=Math.ceil(delta/.25),step=delta/n;
    let stop=false,block=null,car=null;
    for(let j=0;j<n&&!stop;j++){
      q.x+=q.dx*step;q.y+=q.dy*step;q.z+=q.dz*step;q.travel+=step;
      const {x,y,z}=q,map=g.map;
      if(Math.abs(x)>=799||Math.abs(z)>=599||y<=(map.wet(x,z)?.12:map.height(x,z))){stop=true;break;}
      const b=map.solid(x,z);
      if(b&&y<=b.y+b.h){block=b;stop=true;break;}
      for(const c of g.cars){
        if(c.hp<=0||Math.abs(x-c.x)>c.r||y<c.y||y>c.y+c.h)continue;
        const dz=z-c.z,dx=x-c.x;
        if(dx*dx+dz*dz<c.r*c.r){car=c;stop=true;break;}
      }
    }
    q.left-=delta;
    if(!stop&&q.left>1e-6)continue;
    g.bolts.splice(i,1);
    g.effect('ion',q,stop?.78:.32);
    if(!stop)continue;
    g.effect('burst',q,1.44,{seed:a.id+g.tick});g.emit('burst',a,q);frontDig(g,q,'arc');
    if(car&&car.team!==a.team&&!(car.driver?.shield>g.time)){
      g.drain(car,a.bot?99:235,a);
      if(car.hp>0&&!a.bot)g.note('아크 적중   /   '+car.name+'   '+Math.ceil(car.hp)+' HP',1.25);
    }else if(!block||block.type==='rock'||!g.fracture(block,q.x,q.z,a,'arc'))continue;
    a.contacts++;a.hit=g.time;
  }
}
