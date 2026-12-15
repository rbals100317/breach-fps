import {saltRandom} from './saltwind.js';

// Leftover building sections are only as wide as their collision footprint.
// A dark edge, exposed beams and a strip of original paint make them readable.
export function saltRemains(m,map,b,fine){
  const rnd=saltRandom(31000+b.index);
  const steel=0x354047,concrete=0x999689,beam=0x664e36;
  const accent=[0x348da1,0xbf5d43,0xe0a339,0x586a74,0x648e83][b.paint];
  for(const part of b.parts){
    const {x,y,z,w,h,d,type}=part;
    m.setOrigin(x,y,z);
    if(type==='stump'){
      m.cone(0,-1,0,w*.5,w*.43,h+1,concrete,fine?12:6);
      m.cone(0,h-.11,0,w*.43,w*.435,.16,steel,fine?12:6);
      if(fine)for(let i=0;i<12;i++)m.box(w*.37*Math.sin(i*.53),h,.37*w*Math.cos(i*.53),.1,rnd()*1.4,.1,beam,true);
      continue;
    }
    m.box(0,(h-2.04)*.5,0,w,h+1.9,d,type==='cargo'?accent:0xb3aa94);
    m.box(0,h-.17,0,w+.04,.34,d+.04,steel,true);
    if(!fine)continue;
    m.box(0,h*.72,0,w+.07,.43,d+.07,accent);
    for(const side of [-1,1]){
      m.box(0,h*.42,side*d*.5,w*.96,.51,.08,steel);
      for(const end of [-1,1]){
        m.box(end*w*.46,h*.48,side*d*.5,.15,h,.15,concrete);
        const strip=Math.min(d,w)*.35;
        m.beam([end*w*.48,h*.69,side*d*.46],[end*(w*.5-.18),h+.5,side*(d*.47-strip*.3)],.097,beam);
      }
      m.box(side*w*.499,h*.34,0,.11,h*.64,d*.96,0x524e48);
      for(let i=0;i<4;i++){
        m.box(side*w*.5,h*.5,(i-1.5)*.235*d,.15,h*(.81+rnd()*.32),.22,steel);
      }
      m.box(side*w*.5,h*.62,0,.22,.19,d,0x87816c);
      for(let i=0;i<4;i++)m.box(side*w*.495,h*.36,d*(rnd()-.5)*.86,.18,.33+rnd()*h*.38,.43,0x8a806e);
    }
  }
  const floor=map.height(b.x,b.z);
  m.setOrigin(b.x,floor,b.z);
  m.box(0,.003,0,b.w+.9,.065,b.d+.9,0x605c54);
  m.box(0,.027,0,b.w*.93,.077,b.d*.94,0x474742);
  if(!fine)return;
  // The shallow debris is cosmetic. Both teams may traverse the opening.
  const count=Math.min(68,10+Math.floor(b.w*b.d*.51));
  for(let i=0;i<count;i++){
    const x=b.x+(rnd()-.5)*(b.w+.8),z=b.z+(rnd()-.5)*(b.d+.8),r=.13+rnd()*.39;
    m.setOrigin(x,map.height(x,z),z,rnd()*Math.PI,.14*rnd(),.12*rnd());
    m.box(0,r*.14,0,r*(i%6?1.9:3.4),r*.44,r*1.05,i%6===0?steel:i%3===0?concrete:i%2?0x74726a:0x837c6d,true);
    if(i%7===0)m.beam([0,.08,0],[.54,.39,-r],.034,beam);
  }
}

// Rotate each loose panel about its own axes. Keeping its side lengths fixed
// avoids stretching the roof as it folds away from the remaining walls.
function saltPanel(m,w,h,d,color,tilt,roll){
  const c=Math.cos(tilt),s=Math.sin(tilt),u=Math.cos(roll),v=Math.sin(roll);
  const point=(a,b,e)=>{
    const x=w*a*.5,y=h*b*.5,z=d*e*.5,Y=y*u-z*v;
    return m.pos(x*c-Y*s,x*s+Y*c,y*v+z*u);
  };
  const a=point(-1,-1,-1),b=point(1,-1,-1),e=point(1,-1,1),g=point(-1,-1,1);
  const A=point(-1,1,-1),B=point(1,1,-1),E=point(1,1,1),G=point(-1,1,1);
  m.quad(A,B,E,G,color,1.1);m.quad(g,e,b,a,color,.68);
  m.quad(a,b,B,A,color,.73);m.quad(e,g,G,E,color,.91);
  m.quad(b,e,E,B,color,.82);m.quad(g,a,A,G,color,.65);
}

// The long landmarks have a separate falling silhouette. The top continues
// its rotation briefly while the lower segment settles into the rubble.
function saltTowerFall(m,f,age){
  const wind=f.shape==='turbine',silo=f.shape==='silo';
  const span=wind?1.74:silo?1.14:1.43;
  const k=Math.min(1,age/span),fade=Math.min(1,(1-k)*5);
  if(!fade)return;
  const height=f.h-f.base,angle=1.46*k*k;
  const dx=Math.sin(angle),dy=Math.cos(angle),heading=(f.id*1.936)%6.28;
  const y=f.y+f.base;
  m.setOrigin(f.x,y,f.z,heading);
  const r=wind?2.1:silo?f.w*.5:3.4;
  const sections=silo?3:7;
  for(let i=0;i<sections;i++){
    const lo=height*i/sections,hi=height*(i+1)/sections;
    const radius=r*(silo?1:1-.62*i/sections)*fade;
    const tint=wind?(i===0?0x42989e:0xf5f1de):silo?(i===2?0x538490:0xc0c4ba):i%2?0xcb6039:0xf5e9ce;
    const a=lo*dx,b=hi*dx,c=lo*dy,d=hi*dy;
    if(silo){
      m.setOrigin(f.x+Math.cos(heading)*(a+b)*.5,y+(c+d)*.5,f.z+Math.sin(heading)*(a+b)*.5,heading);
      saltPanel(m,radius*1.7,hi-lo,radius*1.7,tint,-angle,0);
    }else{
      m.beam([a,c,0],[b,d,0],radius,tint);
      if(i===sections-1&&!wind)m.beam([b,d,-4*fade],[b,d,4*fade],.58*fade,0x293943);
    }
  }
  if(!wind)return;
  const x=f.x+height*dx*Math.cos(heading),z=f.z+height*dx*Math.sin(heading);
  m.setOrigin(x,y+height*dy,z);
  m.box(0,0,0,5*fade,3*fade,3.3*fade,0xfff3d6,true);
  for(let i=0;i<3;i++){
    const a=f.start*.69+f.x*2+age*.69*(1-k*.38)+i*2*Math.PI/3;
    const r=f.h*.57*fade,tip=[2.76*fade,Math.max(-height*dy,r*Math.cos(a)),r*Math.sin(a)];
    m.beam([2.76*fade,0,0],tip,.86*fade,0xfff9dc);
    m.beam([tip[0],.87*tip[1],.87*tip[2]],tip,.51*fade,0xf58645);
  }
}

export function saltFall(m,f,age,detail){
  if(age>1.94)return;
  const tower=f.shape==='turbine'||f.shape==='mast'||f.shape==='silo';
  if(tower)saltTowerFall(m,f,age);
  if(f.remnants){
    for(let i=0;i<f.remnants.length;i++){
      saltDebris(m,f.remnants[i],f.id*3+i,age,detail,f.shape==='stump');
    }
  }else saltDebris(m,f,f.id,age,detail,tower||f.shape==='wall');
}
function saltDebris(m,f,id,age,detail,skipRoof){
  const rnd=saltRandom(3200+id),width=f.w,depth=f.d,height=Math.min(f.h,20);
  const amount=detail?32:14;
  for(let i=0;i<amount;i++){
    // Draw every random value even when this fragment is out of lifetime.
    // Otherwise the remaining fragments jump when another one lands.
    const span=1.05+rnd()*.76,t=age-rnd()*.13;
    const x=(rnd()-.5)*width,z=(rnd()-.5)*depth;
    const radius=.28+rnd()*.88,top=height*(.11+.86*rnd());
    if(t<0||t>=span)continue;
    const k=t/span,hop=top*(1-k*k*1.47)+Math.sin(k*Math.PI)*height*.16;
    const y=hop>0?hop:.06+Math.sin(Math.min(1,-hop)*Math.PI)*.12;
    const size=radius*Math.min(1,(1-k)*4),q=i*1.93;
    m.setOrigin(f.x+x+k*Math.cos(q)*3,f.y+y,f.z+z+k*Math.sin(q)*3,q+k*4);
    saltPanel(m,size*1.77,size*.59,size,i%4===1?0x435962:i%3?0x9c9282:0xd0c4ad,k*3.4,k*1.7);
  }
  if(skipRoof)return;
  for(let i=0;i<5;i++){
    const k=Math.max(0,age-.063*i)/(.64+.09*i);
    if(k>=1)continue;
    const y=height*(1-k*k),fade=Math.min(1,5*(1-k));
    m.setOrigin(f.x+width*(i-2)*.19,f.y+y,f.z+.33*Math.sin(i+k*5),.23*k*i);
    saltPanel(m,width*.197*fade,.36,depth*fade,0x526068,.68*k*Math.cos(i*6),.54*k*Math.sin(i*5));
  }
}

export function saltOrb(m,o,t){
  const k=Math.max(0,Math.min(1,(t-o.start)/o.duration)),to=o.end;
  const point=u=>[o.x+(to.x-o.x)*u,o.y+(to.y-o.y)*u+Math.sin(u*Math.PI)*3.2,o.z+(to.z-o.z)*u];
  const [x,y,z]=point(k);
  m.setOrigin(0,0,0);m.beam(point(Math.max(0,k-.11)),point(k),.034,0xffc342);
  m.setOrigin(x,y,z,t*11);m.cone(0,-.17,0,.17,.17,.33,0x29415b,6);
  m.cone(0,-.06,0,.19,.19,.13,0xffcb43,6);
}
