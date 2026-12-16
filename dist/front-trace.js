// Positions are in game coordinates. Return the first surface intersection
// and feed the very same point to animation and to the gameplay code.
function frontSlab(x,y,z,dx,dy,dz,w,h,d,end){
  let a=.0001,b=end;
  if(Math.abs(dx)<1e-9){if(Math.abs(x)>w)return Infinity;}
  else{
    const p=(-w-x)/dx,q=(w-x)/dx;
    a=Math.max(a,Math.min(p,q));b=Math.min(b,Math.max(p,q));
    if(a>b)return Infinity;
  }
  if(Math.abs(dz)<1e-9){if(Math.abs(z)>d)return Infinity;}
  else{
    const p=(-d-z)/dz,q=(d-z)/dz;
    a=Math.max(a,Math.min(p,q));b=Math.min(b,Math.max(p,q));
    if(a>b)return Infinity;
  }
  if(Math.abs(dy)<1e-9)return y>=0&&y<=h?a:Infinity;
  const p=-y/dy,q=(h-y)/dy;
  a=Math.max(a,Math.min(p,q));b=Math.min(b,Math.max(p,q));
  return a<=b?a:Infinity;
}
export function frontClip(map,x,y,z,dx,dy,dz,limit){
  let end=limit,block=null,last=null,prev=0,ground=false;
  const floor=(u,v)=>map.wet(u,v)?.12:map.height(u,v);
  const step=(map.trench||map.earth?.crosses(x,z,x+dx*limit,z+dz*limit)) ? .55 : 1.1;
  for(let i=0;;i++){
    const t=Math.min(end,i*step),u=x+dx*t,v=z+dz*t;
    if(Math.abs(u)>=799.9||Math.abs(v)>=599.9){end=t;ground=true;block=null;break;}
    if(y+dy*t<=floor(u,v)){
      let lo=prev,hi=t;
      for(let n=0;n<6;n++){
        const m=(lo+hi)*.5;
        if(y+dy*m<=floor(x+dx*m,z+dz*m))hi=m;else lo=m;
      }
      end=hi;ground=true;block=null;break;
    }
    const row=map.near(u,v);
    if(last!==row){
      last=row;
      for(const b of row){
        const d=frontSlab(x-b.x,y-b.y,z-b.z,dx,dy,dz,b.w*.5,b.h,b.d*.5,end);
        if(d<=end){block=b;end=d;}
      }
    }
    if(t>=end)break;
    prev=t;
  }
  return {x:x+dx*end,y:y+dy*end,z:z+dz*end,d:end,block,ground};
}
// Passenger meshes share the driver's pose. Empty vehicles still occlude.
export function frontPick(game,a,yaw,pitch,limit){
  const x=a.x,y=a.y+a.jump+(a.crouch?1.12:1.65),z=a.z;
  const dx=Math.cos(yaw),dz=Math.sin(yaw),dy=Math.tan(pitch);
  let end=limit,unit=null;
  for(const b of game.actors){
    if(b.team===a.team||!b.alive||b.car)continue;
    const u=b.x-x,v=b.z-z,along=u*dx+v*dz,side=v*dx-u*dz;
    if(along<0||along>end+.5||Math.abs(side)>.47)continue;
    const base=b.y+b.jump,high=b.crouch?1.36:1.91;
    const part=(lo,hi,r)=>{
      const chord=r*r-side*side;
      if(chord<0)return;
      const span=Math.sqrt(chord);
      let start=Math.max(.001,along-span),stop=Math.min(end,along+span);
      if(Math.abs(dy)<1e-9){if(y<lo||y>hi)return;}
      else{
        const l=(lo-y)/dy,h=(hi-y)/dy;
        start=Math.max(start,Math.min(l,h));stop=Math.min(stop,Math.max(l,h));
      }
      if(start<=stop&&start<end){end=start;unit=b;}
    };
    part(base,base+high-.36,b.crouch?.46:.425);
    part(base+high-.36,base+high,.264);
  }
  const p=frontSceneClip(game,a,x,y,z,dx,dy,dz,end);
  if(!p.ground&&!p.block&&!p.car)p.unit=unit;
  return p;
}
// Share vehicle bounds and map clipping between camera picks and the
// actual line emitted by a bot. A missed roll never selects another unit.
function frontSceneClip(game,a,x,y,z,dx,dy,dz,end){
  let car=null;
  for(const c of game.cars){
    if(c.hp<=0||c===a.car)continue;
    const u=x-c.x,v=z-c.z;
    if(Math.abs(v*dx-u*dz)>4.2||-u*dx-v*dz< -4.2)continue;
    const co=Math.cos(c.yaw),si=Math.sin(c.yaw);
    const size=c.fixed?[2.35,2.2]:c.type==='vector'?[3,1.82]:c.type==='carrier'?[c.model==='orca'?2.89:2.73,1.33]:c.type==='medic'?[2.48,1.19]:[2.01,1.04];
    const d=frontSlab(u*co+v*si,y-c.y,v*co-u*si,dx*co+dz*si,dy,dz*co-dx*si,size[0],c.h,size[1],end);
    if(d<end){end=d;car=c;}
  }
  const p=frontClip(game.map,x,y,z,dx,dy,dz,end);
  p.car=p.ground||p.block?null:car;
  p.unit=p.car?.driver||null;
  return p;
}
export function frontBotLine(game,a,origin,end){
  const u=end.x-origin.x,v=end.z-origin.z,d=Math.hypot(u,v);
  if(d<.0001)return null;
  return frontSceneClip(game,a,origin.x,origin.y,origin.z,u/d,(end.y-origin.y)/d,v/d,d);
}
// Both the passing sound and the ribbon use the same leading edge.
const streakLead=.05,streakRate=1.18;
export function frontStreakTime(fraction,life){
  return Math.max(0,(fraction-streakLead)/streakRate)*life;
}
// Independent of the fixed simulation step. Even the last segment ends at
// the contact point and the short tail never extends behind the emitter.
export function frontStreak(m,f,now,simple){
  const dx=f.u-f.x,dy=f.h-f.y,dz=f.v-f.z,L=Math.hypot(dx,dy,dz);
  if(L<.05||!Number.isFinite(L))return;
  const time=(now-f.start)/f.life;
  if(!(time>=0&&time<1))return;
  const travel=streakLead+time*streakRate;
  const tail=Math.max(0,travel-Math.min(.47,.16+3.5/L)),tip=Math.min(1,travel);
  if(tail>=tip)return;
  const at=u=>[f.x+u*dx,f.y+u*dy,f.z+u*dz];
  const head=at(tip),joint=at(tail+.74*(tip-tail));
  const width=(simple?.027:.02)*(1-.62*time)*(f.scatter?.67:1);
  m.beam(at(tail),simple?head:joint,width,f.team===1?0xff9965:0xffd895);
  if(!simple)m.beam(joint,head,width*1.55,0xfff8d4);
}
