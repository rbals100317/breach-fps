import {frontDig} from './front-earth.js';

// Camera, marker, moving model and interaction all share the turret pose.
export const FRONT_MOUNTS={
  scout:{name:'경기관총',range:259,rate:.115,damage:22,armor:11,heat:.068,height:2.42},
  carrier:{name:'중기관총',range:374,rate:.091,damage:34,armor:22,heat:.044,height:3.24},
  vector:{name:'전차 주포',range:542,rate:2.92,damage:132,armor:438,heat:0,height:2.51},
  medic:{name:'긴급 구호',rate:13,range:22,heat:0,height:2.8}
};
export function frontSeat(c){return c.y+FRONT_MOUNTS[c.type].height;}
export function frontImpact(g,c,angle,slope,range,from=null){
  const x=from?.x??c.x,y=from?.y??frontSeat(c),z=from?.z??c.z;
  const dx=Math.cos(angle),dz=Math.sin(angle);
  let end=range,car=null,actor=null,block=null;
  const check=(b,r,h,onFoot)=>{
    const u=b.x-x,v=b.z-z,d=dx*u+dz*v,span=dz*u-dx*v;
    if(d<.05||d-r>end||Math.abs(span)>r)return;
    const edge=Math.sqrt(r*r-span*span);
    let at=Math.max(.01,d-edge),until=Math.min(end,d+edge);
    const bot=b.y+(onFoot?b.jump:0);
    if(slope>0){at=Math.max(at,(bot-y)/slope);until=Math.min(until,(bot+h-y)/slope);}
    else if(slope<0){at=Math.max(at,(bot+h-y)/slope);until=Math.min(until,(bot-y)/slope);}
    else if(y<bot||y>bot+h)return;
    if(at>until||at>=end)return;
    end=at;car=onFoot?null:b;actor=onFoot?b:null;
  };
  for(const b of g.cars)if(b!==c&&b.hp>0)check(b,b.r,b.h+.18,false);
  for(const b of g.actors)if(b.alive&&!b.car&&b.team!==c.team)check(b,.57,b.crouch?1.39:1.98,true);
  let ground=false;
  for(let i=1,n=Math.max(1,Math.ceil(end/.55));i<=n;i++){
    const d=end*i/n,u=x+d*dx,v=z+d*dz,h=y+d*slope;
    if(Math.abs(u)>799||Math.abs(v)>599||h<=(g.map.wet(u,v)?.12:g.map.height(u,v))){
      end=d;ground=true;actor=car=null;break;
    }
    const b=g.map.solid(u,v);
    if(b&&h<=b.y+b.h){block=b;end=d;actor=car=null;break;}
  }
  return {x:x+dx*end,z:z+dz*end,y:y+slope*end,actor,car,block,ground,d:end};
}

export function frontBurst(g,who,at,kind,direct=null,force=1){
  const heavy=kind==='c4'||kind==='dynamite',shell=kind==='cannon';
  const r=heavy?11:shell?8.8:6.8;
  const strength=kind==='c4'?187:kind==='dynamite'?165:shell?134:151;
  const armor=kind==='c4'?792:kind==='dynamite'?548:shell?438*force:526;
  const pt={x:at.x,y:at.y,z:at.z,team:who.team};
  g.effect('burst',pt,heavy?2.58:1.97,{seed:g.tick+who.id,large:heavy||shell});
  g.emit('burst',who,pt);
  let scored=false;
  const hitList=[];
  // Evaluate visibility before changing the floor or removing a wall.
  for(const e of g.actors){
    if(!e.alive||e.car||e.team===who.team||e.shield>g.time)continue;
    const y=e.y+e.jump+.92;
    const d=Math.hypot(at.x-e.x,at.z-e.z,at.y-y);
    if(e!==direct&&(d>=r||!g.map.clear(at.x,at.y+.62,at.z,e.x,y,e.z)))continue;
    hitList.push([e,Math.round(strength*(e===direct?1:1-(d/r)**1.43))]);
  }
  for(const v of g.cars){
    if(v.hp<=0||v.team===who.team||v.driver?.shield>g.time)continue;
    const d=Math.max(0,g.distance(v,at)-v.r);
    if(v!==direct&&(d>=r||Math.abs(v.y-at.y)>r||!g.map.clear(at.x,at.y+.64,at.z,v.x,v.y+1.24,v.z)))continue;
    const scale=who.bot?.56:1;
    g.drain(v,Math.round(armor*scale*(v===direct?1:1-d/r)),who);
    scored=true;
  }
  for(const [e,amount] of hitList)if(amount>0){g.hurt(e,who.bot?Math.ceil(amount*.68):amount,who);scored=true;}
  if(heavy||shell){
    const parts=new Set();
    for(const b of g.map.near(at.x,at.z)){
      if(b.type==='rock'||parts.has(b.index))continue;
      const gap=Math.hypot(Math.max(0,Math.abs(at.x-b.x)-b.w/2),Math.max(0,Math.abs(at.z-b.z)-b.d/2),Math.max(0,at.y-b.y-b.h));
      if(gap>(heavy?8:3))continue;
      const x=Math.max(b.x-b.w/2,Math.min(at.x,b.x+b.w/2));
      const z=Math.max(b.z-b.d/2,Math.min(at.z,b.z+b.d/2));
      if(g.fracture(b,x,z,who,kind,heavy&&gap<4.5)){
        parts.add(b.index);scored=true;
      }
    }
  }
  frontDig(g,pt,kind);
  if(scored){who.hit=g.time;who.contacts++;}
  if(kind==='mine'&&who===g.player&&scored)g.note('지뢰 적중',1.1);
  return scored;
}

// Both special items use an authored animation, without a physical model.
// A kit swap cannot refill the supply or erase tokens already in play.
export function frontCharge(g){
  const p=g.player;
  if(!p.alive||g.finished||p.bot)return false;
  if(p.car){g.note('하차 후 사용할 수 있습니다',1.1);return false;}
  const active=g.chargesOnMap.find(a=>a.owner===p&&a.kind==='c4');
  if(active&&p.gadget==='c4'){
    active.until=g.time;return true;
  }
  if(!p.special[p.gadget]||p.specialAt>g.time){
    g.note(p.specialAt>g.time?'특수 장비 준비 중':'보급소에서 특수 장비를 보충하세요');return false;
  }
  const kind=p.gadget,quick=kind==='dynamite';
  const to=g.map.surface(p,p.yaw,p.pitch,quick?26:11);
  const d=g.distance(p,to);
  if(d<1||g.map.wet(to.x,to.z)){g.note('설치 가능한 지면이 없습니다');return false;}
  const gap=to.block?.64:0;
  const x=to.x-gap*Math.cos(p.yaw),z=to.z-gap*Math.sin(p.yaw);
  const y=g.map.height(x,z);
  if(g.map.blocked(x,z,.15)||!g.map.clear(p.x,p.y+p.jump+1.35,p.z,x,y+.38,z)){
    g.note('지면이 가려져 있습니다');return false;
  }
  p.special[kind]--;p.specialAt=g.time+.5;p.shield=0;
  const a={kind,owner:p,team:p.team,x,y,z,start:g.time,until:quick?g.time+2.55:Infinity};
  g.chargesOnMap.push(a);g.emit('mine',p,a);
  g.note(quick?'다이너마이트   ·   2.5초':'C4 배치   ·   T로 폭발',1.7);return true;
}
export function frontOrdnance(g,dt){
  for(let i=g.chargesOnMap.length-1;i>=0;i--){
    const a=g.chargesOnMap[i];
    if(g.time+1e-6<a.until)continue;
    g.chargesOnMap.splice(i,1);
    if(a.owner===g.player)g.note(a.kind==='c4'?'C4 폭발':'다이너마이트 폭발',1.1);
    frontBurst(g,a.owner,a,a.kind);g.stats[a.kind]++;
  }
  for(let i=g.shells.length-1;i>=0;i--){
    const f=g.shells[i],step=Math.min(f.remaining,dt*178);
    const pt=frontImpact(g,f.car,f.yaw,f.slope,step,f);
    f.x=pt.x;f.z=pt.z;f.y=pt.y;f.remaining-=pt.d;
    if(!pt.car&&!pt.actor&&!pt.block&&!pt.ground&&f.remaining>.001)continue;
    g.shells.splice(i,1);
    if(pt.car||pt.actor||pt.block||pt.ground)frontBurst(g,f.owner,pt,'cannon',pt.car||pt.actor,f.car.force||1);
    else g.effect('hit',pt,.21);
  }
}
export function frontFire(g,a,yaw,pitch){
  const c=a.car,w=c&&FRONT_MOUNTS[c.type];
  if(!w||g.finished||!a.alive||a!==c.driver||c.mainAt>g.time||c.hp<=0)return false;
  if(c.type==='medic'){
    c.mainAt=g.time+w.rate;
    for(const e of g.actors)if(e.alive&&e.team===a.team&&g.distance(e,c)<w.range)g.heal(e,42,a);
    g.effect('pulse',c,.65);g.note('긴급 구호   ·   주변 아군 회복',1.3);g.emit('pack',a,c);
    return true;
  }
  a.shield=0;c.turret=yaw;c.tilt=pitch;c.flash=g.time;
  const tank=c.type==='vector',slope=Math.tan(pitch);
  c.mainAt=g.time+(c.fixed?(a.bot?4.6:2.6):a.bot?(tank?5.4:.32):w.rate);
  const origin={x:c.x,y:frontSeat(c),z:c.z,team:a.team};
  if(tank){
    g.shells.push({...origin,car:c,owner:a,slope,yaw,remaining:w.range});
    g.stats.cannons++;
    if(c.fixed)g.stats.batteries=(g.stats.batteries||0)+1;
  }else{
    c.heat=Math.min(1,c.heat+w.heat);
    if(c.heat>=.999){c.overheat=g.time+2.45;c.mainAt=c.overheat;if(!a.bot)g.note('기관총 냉각 중',1.2);}
    const point=frontImpact(g,c,yaw,slope,w.range);
    g.effect('line',origin,.092,{u:point.x,h:point.y,v:point.z});
    const b=point.actor||point.car;
    if(b&&b.team!==a.team&&!(b.shield>g.time)&&!(b.driver?.shield>g.time)){
      if(point.car)g.drain(b,w.armor,a);else g.hurt(b,a.bot?13:w.damage,a);
      a.hit=g.time;a.contacts++;
    }
    if(b||point.ground||point.block)g.effect('hit',point,.19);
    g.stats.mounted++;
  }
  g.emit(tank?'cannon':'mounted',a,c);
  return true;
}

export function frontDriverBot(g,a){
  const c=a.car;
  if(c.type==='medic'||c.mainAt>g.time||(g.tick+c.id)%7)return;
  g.scan(a);
  const q=a.target;
  if(!q)return;
  const d=g.distance(c,q);
  const jitter=(g.random()-.5)*(c.fixed?.015:c.type==='vector'?.037:.049);
  const yaw=Math.atan2(q.z-c.z,q.x-c.x)+jitter;
  const pitch=Math.atan2(q.y+(q.car?1.4:.9)-frontSeat(c),d);
  frontFire(g,a,yaw,pitch);
}

export function frontCrash(g,a,b,nx,nz){
  if(a.team===b.team||!a.driver&&!b.driver||a.bumpAt>g.time||b.bumpAt>g.time)return;
  const v=a.speed*(nx*Math.cos(a.yaw)+nz*Math.sin(a.yaw));
  const w=b.speed*(nx*Math.cos(b.yaw)+nz*Math.sin(b.yaw));
  const closing=v-w;
  if(closing<7.2||a.driver?.shield>g.time||b.driver?.shield>g.time)return;
  const A=a.driver,B=b.driver;
  const hit=(target,other,driver,speed)=>{
    if(!driver)return;
    const force=(closing-5)*5.5*Math.max(.63,Math.sqrt(other.max/target.max))*(speed>0?1:.46);
    g.drain(target,Math.round(force),driver);driver.hit=g.time;
  };
  hit(a,b,B,-w);hit(b,a,A,v);
  if(!B&&A)g.drain(a,Math.round((closing-6)*2.3),A,true);
  if(!A&&B)g.drain(b,Math.round((closing-6)*2.3),B,true);
  a.speed*=.36;b.speed*=.36;a.bumpAt=b.bumpAt=g.time+.86;
  g.stats.rams++;g.effect('hit',{x:(a.x+b.x)*.5,z:(a.z+b.z)*.5,y:a.y+1},.32);
  g.emit('bump',A||B,b);
}
