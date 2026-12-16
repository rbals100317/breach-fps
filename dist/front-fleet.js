// Vehicle meshes are emitted into one stream. Flank-facing detail can be
// omitted from the hidden side without altering a turntable or the other LODs.
import {frontCoachTrim,FRONT_LIVERIES} from './front-livery.js';
const fleetCircle=new Map();
function fleetRing(n){
  if(!fleetCircle.has(n))fleetCircle.set(n,Array.from({length:n+1},(_,i)=>[Math.cos(i*2*Math.PI/n),Math.sin(i*2*Math.PI/n)]));
  return fleetCircle.get(n);
}

// Local X is forward. The Y/Z profile stays circular at every camera angle.
export function fleetTube(m,x,y,z,l,r,a,color,n=10,cap=0){
  const circle=fleetRing(n);
  const centre=cap&&m.pos(x+l,y,z);
  let p=m.pos(x,y+r,z),q=m.pos(x+l,y+a,z);
  for(let i=1;i<=n;i++){
    const [dy,dz]=circle[i],A=m.pos(x,y+r*dy,z+r*dz),B=m.pos(x+l,y+a*dy,z+a*dz);
    m.quad(p,q,B,A,color,.85+.27*dy+.08*dz);
    if(cap)m.tri(q,B,centre,cap,.85);
    p=A;q=B;
  }
}
function fleetHub(m,s,x,y,r,phase,n,outer,studio){
  const point=(theta,ratio,z)=>m.pos(x+Math.cos(theta)*ratio*r,y+Math.sin(theta)*ratio*r,s*z);
  const center=point(0,0,1.859);
  let p=point(phase,1,1.765),q=point(phase,.815,1.814),b=point(phase,.62,1.821);
  for(let j=1;j<=n;j++){
    const a=phase+j*Math.PI*2/n,light=.87+.23*Math.sin(a);
    const u=point(a,1,1.765),v=point(a,.815,1.814),w=point(a,.62,1.821);
    m.quad(p,u,v,q,0x202931,light);
    m.quad(q,v,w,b,outer?0x817564:0x667271,light);
    m.tri(b,w,center,j%2?0x283736:0x414b4b);
    if(studio&&j%2){
      const d=.35;
      m.quad(point(a,.56,1.842),point(a+d,.56,1.842),point(a+d,.31,1.862),point(a,.31,1.862),0x172024);
      const k=point(a,.71,1.83);
      m.tri(k,point(a+.12,.725,1.835),point(a+.06,.8,1.829),0xc3bd9f);
    }
    p=u;q=v;b=w;
  }
  if(studio){
    const rim=point(0,0,1.89);
    for(let i=0;i<8;i++)m.tri(rim,point(i*.7854,.24,1.874),point((i+1)*.7854,.24,1.874),0x929486);
  }
}

// A closed belt sampled by distance travelled. End turns follow the tangent
// of the lower and upper runs. The rolling wheels and belt share odometry.
export function fleetTracks(m,c,close){
  const t=c.odometer||0,shift=c.team?0x99604d:0x526967;
  const r=.51,straight=4.68,arc=Math.PI*r,perim=2*(straight+arc),steps=close?52:28;
  const pitch=perim/steps,phase=((-t%pitch)+pitch)%pitch;
  function loop(distance,offset,s,depth){
    const d=distance%perim;
    let x,y;
    if(d<straight){x=d-straight*.5;y=-r-offset;}
    else if(d<straight+arc){
      const a=(d-straight)/r;
      x=straight*.5+(r+offset)*Math.sin(a);y=-(r+offset)*Math.cos(a);
    }else if(d<2*straight+arc){x=straight*1.5+arc-d;y=r+offset;}
    else{
      const a=(d-2*straight-arc)/r;
      x=-straight*.5-(r+offset)*Math.sin(a);y=(r+offset)*Math.cos(a);
    }
    return m.pos(x,y+.582,s*depth);
  }
  for(const s of [-1,1]){
    const inside=m.eye&&m.eyeZ*s<1.6;
    m.box(0,.72,s*1.427,4.71,.893,.612,0x1c282d,true);
    let A=loop(phase,0,s,1.132),B=loop(phase,0,s,1.864),C=loop(phase,-.087,s,1.866);
    for(let i=0;i<steps;i++){
      const d=phase+pitch*i,e=d+pitch;
      const l=loop(e,0,s,1.132),h=loop(e,0,s,1.864),k=loop(e,-.087,s,1.866);
      m.quad(A,l,h,B,i%2?0x373e42:0x273235);
      if(!inside)m.quad(B,h,k,C,i%2?0x797e76:0x3d4444);
      if(close&&(d>straight-.1||!m.eye)){
        const f=d+pitch*.19,g=d+pitch*.65;
        m.quad(loop(f,.029,s,1.151),loop(g,.029,s,1.151),loop(g,.029,s,1.853),loop(f,.029,s,1.853),0x5b615e);
      }
      A=l;B=h;C=k;
    }
    if(!inside)for(let i=-3;i<=3;i++){
      const end=Math.abs(i)===3;
      const radius=end?.417:.378;
      fleetHub(m,s,i*.776,end?.575:.535,radius,-t/radius,close?10:6,end,c.studio);
    }
    // Short bevels catch the rim light even in the fallback renderer.
    for(let i=-3;i<=3;i++){
      const x=i*.794;
      const p=(u,y,z)=>m.pos(x+u,y,s*z);
      m.quad(p(-.395,1.53,1.845),p(.395,1.53,1.845),p(.358,1.15,1.936),p(-.351,1.15,1.936),i%2?shift:0x465454);
      m.quad(p(-.351,1.15,1.936),p(.358,1.15,1.936),p(.353,1.094,1.905),p(-.345,1.094,1.905),0x202d30);
    }
    if(!close)continue;
    for(let i=0;i<3;i++){
      const x=-2.37+i*.365;
      m.box(x,1.795,s*1.282,.325,.198,.471,0x354440);
      m.box(x,1.9,s*1.282,.337,.037,.484,0x7f8b79);
      m.box(x,1.815,s*1.282,.046,.232,.49,0x283433);
    }
    m.box(-2.942,1.106,s*.68,.067,.373,.883,0x141f21);
    for(let i=0;i<5;i++)m.box(-2.98,.976+.071*i,s*.68,.073,.026,.801,0x626c68);
  }
}

// A sloping shell built from two octagonal decks and inset feature panels.
// The housing, hatch, stripe and optical window turn in a single local frame.
export function fleetCrown(m,c,fine,close,trim,body,livery){
  const dark=0x19272f,steel=0x71827d,roof=livery&&livery!==FRONT_LIVERIES.stock?livery.low:c.team?0x8d5647:0x4f6866;
  const base=[[-1.77,-.77],[-1.31,-1.165],[.39,-1.08],[1.38,-.593],[1.38,.593],[.39,1.08],[-1.31,1.165],[-1.77,.77]];
  const ring=(height,k,dx)=>base.map(([x,z])=>m.pos(x*k+dx,height,z*k));
  const low=ring(1.73,.91,0),mid=ring(2.125,1,0),top=ring(2.684,.803,-.19);
  const center=m.pos(-.25,2.684,0);
  for(let i=0;i<8;i++){
    const j=(i+1)%8;
    m.quad(low[i],mid[i],mid[j],low[j],dark,.93);
    m.quad(mid[i],mid[j],top[j],top[i],body,.93+.14*Math.sin(i*1.42));
    m.tri(top[i],top[j],center,roof,1.08);
  }
  if(!fine){m.box(-.506,2.736,0,1.02,.136,1.23,trim);return;}
  m.cone(-.644,2.682,.144,.585,.537,.126,dark,12);
  m.cone(-.644,2.809,.144,.517,.481,.079,roof,12);
  m.box(-.665,2.908,.154,.135,.063,.52,steel);
  for(const s of [-1,1]){
    const P=(x,y,z)=>m.pos(x,y,s*z);
    const panel=(a,b,y,v,z,w,col)=>m.quad(P(a,y,z),P(b,y,z-.046),P(b-.125,v,w-.046),P(a+.021,v,w),col);
    panel(-1.175,.397,2.259,2.588,1.156,1.013,dark);
    panel(-1.124,.33,2.282,2.548,1.165,1.045,roof);
    panel(-1.164,.317,2.336,2.395,1.169,1.155,trim);
    m.box(-1.75,2.286,s*.359,.163,.39,.682,0x293639,true);
    m.box(-1.842,2.322,s*.36,.038,.203,.601,roof);
    m.box(-1.867,2.309,s*.36,.017,.047,.56,trim);
    if(!close)continue;
    m.beam([-1.381,2.577,s*.685],[-1.52,3.591,s*.821],.021,dark);
    m.box(-1.52,3.57,s*.821,.048,.104,.048,trim);
    for(let j=0;j<4;j++){
      const x=-1.052+j*.175;
      m.beam([x,2.43,1.142*s],[x+.049,2.52,1.115*s],.019,dark);
    }
    m.box(.57,2.736,s*.479,.377,.143,.232,0x273338);
    m.box(.765,2.738,s*.481,.022,.071,.179,0x90c9d3);
    m.box(.761,2.786,s*.481,.052,.024,.223,steel);
    m.beam([.243,2.729,s*.83],[-.967,2.729,s*.861],.026,0xb4b8a4);
    for(const x of [.23,-.95])m.beam([x,2.647,s*.84],[x,2.739,s*.84],.026,dark);
  }
  if(!close)return;
  m.box(-.29,2.819,-.602,.684,.263,.358,0x334344,true);
  m.box(-.26,2.968,-.602,.623,.057,.402,0x7b867c);
  m.box(.064,2.839,-.607,.038,.129,.302,0x1a2b37);
  m.box(.087,2.873,-.607,.014,.047,.236,0x8ec6ce);
  for(let j=0;j<7;j++)m.box(-1.345,2.707,-.35+j*.112,.286,.046,.063,0x253336);
}

// The wheels share one contour between the hub and tyre in the distant mesh.
export function fleetWheel(m,x,z,r,phase,side,mid){
  const n=mid?12:7,ring=fleetRing(n),a=Math.cos(phase),b=Math.sin(phase);
  const hub=m.pos(x,r,z+side*.026);
  const p=(i,size,d)=>{
    const [u,v]=ring[i];
    return m.pos(x+r*(a*u-b*v)*size,r+r*(b*u+a*v)*size,z+side*d);
  };
  let q=p(0,1,0),k=p(0,1,-.32),h=p(0,.545,.013),g=mid&&p(0,.367,.024);
  for(let i=1;i<=n;i++){
    const Q=p(i,1,0),K=p(i,1,-.32),H=p(i,.545,.013);
    m.quad(q,Q,K,k,i%2?0x1f2a30:0x2b3739);
    m.quad(h,H,Q,q,0x21272c);
    if(mid){
      const G=p(i,.367,.024);
      m.quad(g,G,H,h,i%2?0x7a8987:0x435356);
      m.tri(g,G,hub,0x263436);
      g=G;
    }else m.tri(h,H,hub,0x657170);
    q=Q;k=K;h=H;
  }
}

// Layered panels lean back from the fenders. The recessed glass sits under
// the visor and the pair of contrasting chevrons stays visible at mid distance.
export function fleetFlanks(m,s,z,trim,close,coat=FRONT_LIVERIES.stock){
  if(m.eye&&s*m.eyeZ<z-.14)return;
  const pt=(x,y,off=0)=>m.pos(x,y,s*(z+.036-.096*(y-1.32)+off));
  const slab=(x,l,y,h,color,t=0,k=0)=>m.quad(pt(x,y,t),pt(x+l,y,t),pt(x+l+k,y+h,t),pt(x+k,y+h,t),color,s>0?.99:.88);
  for(let i=0;i<4;i++){
    const u=-2.422+i*.804;
    slab(u,.78,1.282,1.039,0x29373b,0,.057);
    slab(u+.017,.741,1.343,.824,coat===FRONT_LIVERIES.stock?(i%2?0x5b6d6e:0x657577):(i%2?coat.low:coat.base),.006,.054);
    slab(u+.034,.713,1.769,.403,0x43585e,.011,.024);
    slab(u+.112,.595,1.831,.273,0x17282f,.016,.022);
    slab(u+.147,.524,1.906,.151,0x446678,.022,.012);
    slab(u+.149,.323,1.934,.067,0x8faeb5,.029,.172);
    slab(u+.031,.723,2.131,.094,0x9faeab,.018,.048);
    slab(u+.043,.708,1.462,.063,trim,.023);
    if(close){
      slab(u+.552,.152,2.245,.035,0xddddcb,.019,.039);
      for(let j=0;j<3;j++)slab(u+.11+j*.092,.041,1.583,.122,0x273940,.019,.067);
      for(const dx of [.089,.669])slab(u+dx,.043,1.366,.043,0x9da79c,.021);
      m.quad(pt(u+.03,2.122,.015),pt(u+.781,2.122,.015),pt(u+.757,2.107,.106),pt(u+.04,2.107,.106),0x435357);
    }
  }
  for(const v of [-.867,-.694]){
    slab(v,.096,1.405,.162,0xf2eacf,.028,.12);
    slab(v+.12,.096,1.567,.17,0xf2eacf,.028,-.12);
  }
}

export function fleetScreen(m,c,w,d,bug,close){
  const base=bug?1.2:w*.5-.23,tilt=bug?-.486:-.413,half=bug?.749:d*.443-.17;
  const pt=(t,u,off=.014)=>m.pos(base+tilt*t+off,1.23+t*(bug?.56:.94),u*(half-t*.088));
  const strip=(t,T,a,b,k,col,off)=>m.quad(pt(t,a,off),pt(t,b,off),pt(T,b+k,off),pt(T,a+k,off),col);
  strip(.029,.977,-.027,.027,0,0x263135,.022);
  strip(.006,.107,-1,1,0,0x263338,.025);
  for(const side of [-1,1]){
    strip(.111,.901,side*.039,side*.97,0,0x284252);
    strip(.475,.888,side*.034,side*.97,0,0x597e8e,.021);
    strip(.021,.904,side*.96,side*1.052,0,0x384649,.026);
    if(close){
      strip(.58,.847,side*.15,side*.242,side*.38,0x7d9aa6,.034);
      strip(.58,.847,side*.282,side*.306,side*.38,0x7d9aa6,.034);
      strip(.02,.201,side*.138,side*.181,side*.333,0x111c25,.04);
      strip(.168,.212,side*.17,side*.88,0,0x1b2830,.042);
    }
  }
}

// The stationary Spire has a concrete foundation, a four-sided plinth,
// a rotating arc collar, and two luminous fins. There is no wheel geometry.
export function fleetBattery(m,c,fine,close,t,livery=FRONT_LIVERIES.stock,finish=0){
  const dark=0x263237,edge=0x667775,paint=c.team?0xf68249:0x56d4cd;
  const body=livery!==FRONT_LIVERIES.stock?livery.base:c.team?0x956046:0x607976;
  const glow=c.mainAt>t?0xf2ac4f:0xb2fcfa;
  m.cone(0,-.42,0,2.69,2.59,.84,0x9e9077,fine?16:8);
  m.cone(0,.42,0,2.4,2.03,.39,0xc1b197,fine?16:8);
  m.cone(0,.83,0,1.46,1.26,.61,0x4a5452,10);
  m.cone(0,1.39,0,1.36,1.36,.24,dark,12);
  m.cone(0,1.58,0,1.37,1.37,.087,paint,12);
  if(fine){
    for(let i=0;i<8;i++){
      m.setOrigin(c.x,c.y,c.z,c.yaw+Math.PI*i/4);
      m.box(1.748,.969,0,.663,.429,.551,dark,true);
      m.box(1.71,1.188,0,.726,.103,.509,edge);
      m.box(2.11,.979,0,.134,.201,.446,i%2?0xcda143:paint);
      if(close){
        m.box(1.85,1.262,0,.129,.099,.14,0x232e33);
        m.box(2.41,.477,0,.269,.068,.875,0x2b373b);
        for(let q=-1;q<=1;q++)m.box(2.425,.519,q*.295,.241,.041,.113,0xefbc4b);
      }
    }
  }
  m.setOrigin(c.x,c.y,c.z,c.turret??c.yaw);
  if(fine&&(finish||livery!==FRONT_LIVERIES.stock))frontCoachTrim(m,c,livery,0,0,finish>1);
  m.cone(0,1.658,0,1.346,1.42,.455,body,10);
  m.box(-.291,2.284,0,2.335,.956,1.456,dark,true);
  m.box(-.47,2.825,0,1.726,.179,1.27,body,true);
  for(const s of [-1,1]){
    m.box(-.304,2.322,s*.813,2.13,1.056,.44,body,true);
    m.box(-.359,2.414,s*1.05,1.689,.132,.055,paint);
    m.box(-1.344,2.367,s*.729,.259,.837,.618,edge,true);
    m.box(-1.48,2.311,s*.753,.057,.172,.442,glow);
    if(fine){
      m.box(.56,2.644,s*.831,.73,.728,.36,edge,true);
      m.box(.935,2.689,s*.836,.066,.232,.253,dark);
      m.box(.976,2.685,s*.836,.036,.119,.199,glow);
      for(let i=0;i<5;i++)m.box(-.93+i*.185,2.643,s*1.039,.108,.237,.051,dark);
      for(let i=0;i<6;i++)m.box(-1.478,2.611,s*(i*.149+.052),.028,.244,.088,0x1a2b33);
      m.beam([-.963,2.62,.691*s],[-1.122,3.72,.787*s],.026,edge);
      m.box(-1.122,3.71,.782*s,.071,.171,.069,paint);
    }
  }
  m.setOrigin(c.x,c.y,c.z,c.yaw);
}

export function fleetAtlas(m,c,close,trim,coat=FRONT_LIVERIES.stock){
  const stock=coat===FRONT_LIVERIES.stock;
  const bronze=stock?(c.team?0xa86b46:0xbe9d67):coat.base,slate=stock?0x4b4a42:coat.low;
  for(const s of [-1,1]){
    for(let j=0;j<6;j++){
      const q=-2.417+j*.95;
      m.box(q,1.211,s*1.91,.919,.81,.164,j%2?(stock?0x92714f:coat.low):bronze);
      if(close){
        m.box(q,1.503,s*2,.889,.125,.034,trim);
        m.box(q,1.187,s*2.001,.762,.366,.051,slate);
        for(let i=0;i<3;i++){
          const pt=(x,y)=>m.pos(x,y,2.038*s);
          const x=q-.226+i*.18;
          m.quad(pt(x,1.061),pt(x+.065,1.061),pt(x+.21,1.31),pt(x+.145,1.31),stock?0xc6ad7b:coat.ink);
        }
      }
    }
    m.box(1.98,1.698,s*.861,1.148,.119,.411,bronze);
  }
}
