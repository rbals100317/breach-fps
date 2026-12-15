import {saltOrbCase} from './front-relics.js';
import {saltRandom} from './saltwind.js';

// Keep each surviving wall in its original UV space. Stretching an entire
// facade over one bay would move the lettering and windows after damage.
export function saltWreckSkin(m,b,part,rnd){
  const {x,y,z,w,d,h}=part,site=b.area<0?7:b.area;
  const steel=0x313c42;
  for(let j=0;j<4;j++){
    const u=j%2?d:w,v=(j%2?w:d)*.5,W=j%2?b.d:b.w,D=j%2?b.w:b.d;
    const dx=x-b.x,dz=z-b.z,ax=[1,0,-1,0][j],az=[0,1,0,-1][j];
    const intact=Math.abs(v+dz*ax-dx*az-D*.5)<.012;
    const center=dx*ax+dz*az;
    m.setOrigin(x,y,z,j*Math.PI*.5);
    if(intact){
      const panel=b.type==='cargo'?16+b.paint:site+(j%2?8:0);
      const l=panel%4*512+5+(.5+(center-u/2)/W)*502;
      const V=(panel>>2)*256+5;
      m.prints??=[];
      m.prints.push({first:m.xyz.length/3,u:l/2048,v:V/2048,R:(l+u/W*502)/2048,B:(V+246)/2048});
      m.quad(m.pos(-u/2,.023,v+.114),m.pos(u/2,.023,v+.114),
        m.pos(u/2,h-.228,v+.114),m.pos(-u/2,h-.228,v+.114),0xffffff,[.824,.72,.55,.641][j]);
      for(const sign of [-1,1]){
        if(Math.abs(center+sign*u/2)<W*.5-.02){
          const edge=sign*u*.5;
          let last=m.pos(edge,.01,v+.136);
          for(let i=0;i<12;i++){
            const y0=i*h/12,y1=(i+1)*h/12;
            const tip=m.pos(edge-sign*(.089+rnd()*Math.min(.72,u*.18)),y1,v+.136);
            m.quad(last,m.pos(edge,y0,v+.136),m.pos(edge,y1,v+.136),tip,i%3?0x35322c:0x544b40,.73);
            last=tip;
          }
        }
      }
    }else{
      const a=v+.141;
      m.quad(m.pos(-u*.5,0,a),m.pos(u*.5,0,a),m.pos(u*.5,h-.1,a),m.pos(-u*.5,h-.1,a),0x26292a);
      for(const H of [.16,h*.448,h-.35])m.box(0,H,a+.074,u,.154,.142,0x716c62);
      for(let k=0;k<7;k++){
        const left=u*(k/7-.5),right=left+u/7;
        const top=h-rnd()*.606;
        m.beam([left,.23,a+.15],[left+rnd()*.33,top,a+.18],.087,steel);
        const A=m.pos(left,top,a+.16),B=m.pos(right,h-.195,a+.16);
        const mid=m.pos(left+(right-left)*rnd(),h*(.54+rnd()*.34),a+.19);
        m.tri(A,B,mid,k%3?0x786a57:0x5d5c57);
        m.tri(m.pos(left,.03,a+.21),m.pos(right,.03,a+.21),m.pos(left+.16,h*(.09+rnd()*.32),a+.26),0x68635c);
        if(k%2)continue;
        m.beam([left,top-.42,a+.14],[left+.15,top+.28,a+.14],.039,0x825f45);
        m.beam([left+.15,top+.28,a+.14],[left+.38,top+.49,a+.237],.032,0x795337);
      }
      for(const t of [-1,1]){
        m.beam([t*u*.38,1.49,a+.19],[t*u*.31,h*.57,a+.28],.1,0x928b7f);
        m.beam([t*u*.31,h*.57,a+.28],[t*u*.19,h*.862,a+.26],.083,0x54483a);
      }
    }
  }
  m.setOrigin(x,y,z);
}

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
    if(type==='hall'||type==='cargo'){
      if(fine)saltWreckSkin(m,b,part,rnd);
      else m.box(0,h*.714,0,w+.021,.399,d+.021,accent);
      continue;
    }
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
    if(i%3){
      const a=m.pos(-r,.038,-r*.34),b=m.pos(r*.58,.031,-r*.65),c=m.pos(r,.067,r*.46),d=m.pos(-r*.6,.091,.62*r);
      const tip=m.pos(.077,.48*r,.024),u=m.pos(-.58*r,.32*r,-r*.28);
      const shade=i%2?0x858071:0x65635a;
      m.tri(a,b,u,shade,.78);m.tri(u,b,tip,shade,.94);m.tri(tip,b,c,shade,1.1);
      m.tri(d,tip,c,shade,1.13);m.tri(d,u,tip,shade);m.tri(d,a,u,shade,.72);
    }else m.box(0,r*.14,0,r*(i%6?1.9:3.4),r*.44,r*1.05,i%6===0?steel:concrete,true);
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
  m.setOrigin(x,y,z,t*11);saltOrbCase(m,!m.eye||((x-m.eye.x)**2+(z-m.eye.z)**2)<9);
}
