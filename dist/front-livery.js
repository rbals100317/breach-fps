// The turquoise identification strip stays independent of the selected paint.
export const FRONT_LIVERIES=Object.freeze({
  stock:{name:'기본 도장',base:0x51666a,low:0x293a41,ink:0x62c9c8,pin:0xe5eaeb},
  ice:{name:'빙하',base:0xd0dee1,low:0x264361,ink:0x40b8db,pin:0xf9f4df},
  carbon:{name:'흑연',base:0x2c333c,low:0x11171c,ink:0xe4a551,pin:0xffdeb1},
  moss:{name:'이끼 숲',base:0x758365,low:0x384c43,ink:0xb5c285,pin:0xe1debd},
  pulse:{name:'잔광',base:0x493e70,low:0x241e44,ink:0xd783bb,pin:0xa9e7fa}
});
export function frontLivery(key){
  return Object.hasOwn(FRONT_LIVERIES,key)?FRONT_LIVERIES[key]:FRONT_LIVERIES.stock;
}
// Painted relief on a clipped plate. Patterned geometry also works on
// the software rasterizer and in the independent showroom.
function frontFrieze(m,coat,add,detail){
  const {low,ink,pin,base}=coat;
  const quad=(x,y,u,v,dye,slope=0,layer=1)=>{
    const p=(i,j)=>add(i+slope*j,j,layer*.002);
    m.quad(p(x,y),p(u,y),p(u,v),p(x,v),dye);
  };
  quad(-.50,0,.50,1,low,0,0);
  quad(-.46,.08,.46,.92,base);
  if(coat===FRONT_LIVERIES.ice){
    for(let i=0;i<3;i++){
      const x=i*.247-.437;
      m.tri(add(x,.08,.006),add(x+.29,.08,.006),add(x+.10,.95,.006),i===1?ink:low);
      m.tri(add(x+.09,.84,.008),add(x+.216,.3,.008),add(x+.166,.76,.008),i===1?pin:ink);
    }
  }else if(coat===FRONT_LIVERIES.moss){
    for(let i=0;i<11;i++){
      const x=-.458+i*.081,z=(i*17%5)*.15+.08;
      quad(x,z,x+.109,Math.min(.915,z+.28),i%3?low:ink,0,2+i%2);
      if(detail)quad(x,.69-z*.61,x+.045,.82-z*.61,i%2?low:pin,0,4);
    }
  }else if(coat===FRONT_LIVERIES.carbon){
    for(let i=0;i<7;i++)quad(-.47+.089*i,.1,-.415+.089*i,.91,i===6?pin:ink,.182,2);
    quad(.33,.12,.41,.88,low,0,2);
  }else{
    for(let i=-2;i<=2;i++){
      const p=i*.154;
      quad(p-.058,.08,p+.013,.5,i?ink:pin,.143,2);
      quad(p+.085,.5,p+.156,.93,i?ink:pin,-.143,2);
    }
  }
  if(detail){
    quad(-.48,.923,.48,.947,pin,0,6);
    for(const i of [-1,1])for(const k of [.15,.81])quad(i*.47-.008,k,i*.47+.008,k+.062,pin,0,6);
  }
}
export function frontCoachTrim(m,c,coat,w,d,detail){
  const tank=c.type==='vector',stand=!!c.fixed,small=c.type==='scout';
  const l=stand?1.63:tank?4.86:small?1.95:w*.47;
  const offset=stand?-.29:tank?0:small?-.155:-.739;
  const height=stand?2.04:tank?1.187:small?.89:1.42;
  const span=stand?.32:tank?.265:small?.186:.42;
  const side=stand?1.083:tank?1.91:small?d*.516:d*.506;
  const paint=coat!==FRONT_LIVERIES.stock;
  for(const s of [-1,1]){
    if(m.eye&&s*m.eyeZ<0)continue;
    if(paint)frontFrieze(m,coat,(u,v,h)=>m.pos(offset+l*u,height+span*v,s*(side+h)),detail);
    if(!detail)continue;
    const rear=stand?-1.491:tank?-3.046:-w*.545;
    const y=stand?2.56:tank?1.29:.85;
    const z=stand?.391:tank?.907:d*.294;
    m.box(rear,y,s*z,.063,.197,.422,0x1c2730,true);
    for(let i=-2;i<=2;i++){
      const a=i*.071+z;
      m.box(rear-.042,y+.025,s*a,.033,.065,.054,i===2?0xffcb7c:0xfc5447);
      m.box(rear-.047,y-.048,s*a,.03,.025,.062,coat.pin);
    }
    m.beam([rear-.05,y+.107,s*(z-.225)],[rear-.05,y+.107,s*(z+.225)],.014,0x869494);
    if(stand)continue;
    const f=tank?2.92:w*.491;
    const gy=tank?1.509:1.158;
    const out=tank?1.33:d*.338;
    for(const edge of [-1,1]){
      m.beam([f-.112,gy+.032,s*(out+.25*edge)],[f+.189,gy+.027,s*(out+.25*edge)],.023,0x333e40);
      m.beam([f+.189,gy+.027,s*(out+.25*edge)],[f+.155,gy-.227,s*(out+.25*edge)],.021,0x485759);
    }
    m.beam([f+.189,gy+.027,s*(out-.257)],[f+.189,gy+.027,s*(out+.257)],.019,coat.base);
  }
}
