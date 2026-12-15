import {saltMedTrim,saltPulseTrim} from './front-relics.js';
// Saltwind rescue fleet. Hand-painted facets share the dynamic vertex stream.
export function saltTyre(m,x,y,z,r,phase,side,spare=false,simple=false){
  const n=16,step=2*Math.PI/n;
  const P=(a,q,d)=>spare?
    m.pos(x-d,y+Math.sin(a)*q*r,z+Math.cos(a)*q*r):
    m.pos(x+Math.cos(a)*q*r,y+Math.sin(a)*q*r,z+side*d);
  if(simple){
    const center=P(0,0,.043);
    let a=P(phase,1,-.316),b=P(phase,1,0),c=P(phase,.518,.016);
    for(let i=1;i<=9;i++){
      const theta=phase+i*6.283185307/9,p=P(theta,1,-.316),q=P(theta,1,0),k=P(theta,.518,.016);
      m.quad(a,p,q,b,0x182027);
      m.quad(b,q,k,c,0x22282e,.88+.15*Math.sin(theta));
      m.tri(c,k,center,i%2?0x809193:0x39404a);
      a=p;b=q;c=k;
    }
    return;
  }
  // The inner edge is masked by the chassis. Keep the moving tread,
  // without submitting a second outer hub that faces away from the eye.
  if(m.eye&&(spare?m.eyeX>x+.041:side*(m.eyeZ-z)<-.034)){
    let a=P(phase,1,-.318),b=P(phase,1,0);
    const hub=P(0,0,-.321);
    for(let j=1;j<=12;j++){
      const t=phase+j*Math.PI/6,u=P(t,1,-.318),v=P(t,1,0);
      m.quad(a,b,v,u,j%2?0x263236:0x1f262b);
      m.tri(a,u,hub,0x151e21);a=u;b=v;
    }
    return;
  }
  // Shoulder, chamfered sidewall, machined lip, spokes, recessed hub.
  const edge=[[.92,-.338],[1,-.291],[1,-.054],[.916,.002],[.613,.023],[.569,.036],[.492,.009],[.28,.04],[.195,.061]];
  const band=[0x141b1e,0x252b2d,0x3b4245,0x252c30,0xa8b1a9,0x435057,0x768689,0x212e32];
  const row=a=>{
    const dy=Math.sin(a)*r,dx=Math.cos(a)*r;
    return spare?edge.map(([q,d])=>m.pos(x-d,y+dy*q,z+dx*q)):
      edge.map(([q,d])=>m.pos(x+dx*q,y+dy*q,z+side*d));
  };
  let prev=row(phase);
  const hub=P(0,0,.065);
  for(let i=1;i<=n;i++){
    const a=phase+step*i,s=.89+.23*Math.sin(a),b=row(a);
    for(let j=0;j<8;j++){
      const c=j===1&&i%2?0x171e22:j===6&&i%2?0x141e22:band[j];
      m.quad(prev[j],b[j],b[j+1],prev[j+1],c,s);
    }
    m.tri(prev[8],b[8],hub,0x889892,s);
    // The tread sits above the shoulder. No secondary mesh per wheel.
    m.quad(P(a-.295,1.012,-.29),P(a-.147,1.012,-.29),
      P(a,1.012,-.053),P(a-.14,1.012,-.053),0x3c4447,s);
    m.quad(P(a-.22,.938,.008),P(a-.055,.938,.008),
      P(a-.07,.79,.024),P(a-.178,.79,.024),0x454b4e,s);
    prev=b;
  }
}

export function saltCoachwork(m,c,w,d){
  const buggy=c.type==='scout',aid=c.type==='medic',f=w*.5,z=d*.5;
  const dark=0x19262f,edge=0x718389,trim=0xc2c8bc,team=c.team?0xe4784b:0x5bc3c3;
  const livery=buggy?0xefac4b:aid?0xf4f2dc:0x667979;
  for(const s of [-1,1]){
    const Z=s*z;
    const side=(x,X,y,Y,dep,col,offset=0)=>{
      const v=Z*dep;
      m.quad(m.pos(x,y,v),m.pos(X,y,v),m.pos(X+offset,Y,v),m.pos(x+offset,Y,v),col,s>0?1:.76);
    };
    if(buggy){
      // Tapered half doors under a triangulated roll frame.
      side(-.864,.873,.678,1.193,1.006,dark,.014);
      side(-.814,.815,.719,1.164,1.012,0xa46027,.03);
      side(-.76,.77,.863,1.142,1.018,livery,-.02);
      side(-.74,.737,.805,.849,1.019,edge);
      side(-.83,.79,1.067,1.118,1.026,team);
      side(-.536,-.47,.735,1.14,1.028,dark,.147);
      for(let j=0;j<3;j++)side(-.22+j*.124,-.14+j*.124,.886,1.055,1.028,0x353b3d,.08);
      m.box(-.21,1.196,Z*.972,.235,.045,.078,dark);
      m.beam([-.805,.647,Z*1.141],[.775,.647,Z*1.141],.046,edge);
      m.beam([-1.73,1.24,Z*.731],[-1.13,1.836,Z*.783],.042,livery);
      m.beam([-.392,1.27,Z*.91],[.293,1.77,Z*.824],.031,0x91aeb1);
      m.box(-1.582,1.389,Z*.706,.41,.158,.03,0x1d2c32);
      m.box(-1.582,1.392,Z*.729,.176,.101,.025,trim);
    }else{
      const start=-f+.328;
      side(start,.76,1.296,1.335,.985,dark);
      side(start,.76,1.385,1.415,.986,team);
      for(let i=0;i<5;i++){
        const x=-.726+i*.579-1.158;
        if(!aid||i>2){
          side(x-.242,x+.242,1.59,1.663,1.015,edge);
          side(x-.223,x+.223,1.932,1.997,1.009,0x7ea2b2);
        }
        side(x-.228,x-.086,2.268,2.331,.976,trim,.057);
        m.beam([x-.281,1.303,Z*.979],[x-.281,2.303,Z*.965],.018,edge);
      }
      for(const dir of [-1,1]){
        const u=.41*dir;
        m.box(-f-.12,1.405,Z*.48+u*.38,.055,.038,.114,edge);
        m.box(-f-.126,1.265,Z*.48+u*.38,.055,.041,.118,edge);
      }
      m.box(-f-.14,2.307,Z*.539,.03,.048,.377,team);
      m.box(-f-.144,1.996,Z*.397,.035,.113,.527,0x506b77);
      m.beam([f-.268,1.284,Z*.797],[f-.673,2.184,Z*.757],.055,edge);
      m.box(f-1.31,1.202,Z,.256,.046,.072,dark);
      m.box(-.74,c.h+.078,Z*.732,2.917,.071,.08,edge);
    }
    // Hood creases, painted latch plates and a rubber bumper return.
    m.box(f-.548,1.29,Z*.59,.437,.034,.026,edge);
    m.box(f-.236,1.234,Z*.773,.091,.054,.129,dark);
    m.box(-f-.14,.562,Z*.759,.076,.14,.176,0x41515a);
    m.box(f+.101,.691,Z*.574,.108,.079,.156,0xcd853a);
    m.beam([f+.036,.547,Z*.878],[f+.06,.865,Z*.736],.052,0x293239);
    m.beam([f+.06,.865,Z*.736],[f+.06,.867,0],.037,edge);
    for(let i=0;i<3;i++)m.box(-f-.126,.568,Z*(.482-i*.126),.016,.119,.065,i%2?0x272c2c:0xf4c564);
  }
  m.box(f+.067,1.036,0,.065,.091,.141,trim);
  m.box(-f-.126,.65,0,.041,.166,.491,0x13222a);
  for(let j=0;j<6;j++)m.box(-f-.151,.655,(j-2.5)*.057,.011,j%2?.066:.092,.03,0xdfdac0);
  if(buggy){
    for(const x of [-.63,.094]){
      m.box(x,1.991,.071,.59,.136,1.002,0x364545);
      m.box(x,2.062,.071,.547,.026,.953,0x6a7160);
      for(const s of [-1,1])m.box(x,2.071,s*.319+.071,.6,.057,.054,0x222d30);
    }
    m.beam([1.21,1.26,0],[.689,1.796,0],.036,dark);
  }else{
    m.box(-1.02,c.h+.078,0,1.665,.135,1.383,dark);
    for(let i=0;i<7;i++)m.box(-1.73+.232*i,c.h+.162,0,.116,.055,1.267,aid?0x829496:edge);
    if(aid){
      m.box(-1.02,c.h+.201,0,1.19,.041,.341,team);
      m.box(-1.02,c.h+.201,0,.341,.041,1.27,team);
    }
  }
}

export function saltCrawler(m,c){
  const t=c.team?0xeb8155:0x5ab9b3;
  for(const s of [-1,1]){
    for(let i=-3;i<=3;i++){
      const x=i*.767;
      const point=(a,r,z)=>m.pos(x+Math.cos(a)*r,.676+Math.sin(a)*r,s*z);
      const o=point(0,0,1.807);
      let l=point(0,.378,1.773),k=point(0,.222,1.788);
      for(let j=1;j<=10;j++){
        const a=j*Math.PI/5,r=point(a,.378,1.773),q=point(a,.222,1.788);
        m.quad(l,r,q,k,0x56615e,.92+.27*Math.sin(a));
        m.tri(k,q,o,j%2?0x1b262c:0x243942);
        k=q;l=r;
      }
      m.box(x,1.227,s*1.879,.643,.241,.051,i%2?0x435658:0x485c59);
      m.box(x-.201,1.227,s*1.913,.045,.133,.021,0x9ea7a2);
    }
    m.beam([-2.351,1.751,s*.95],[-.758,1.767,s*1.322],.061,0x738985);
    for(let i=0;i<3;i++){
      m.box(-2.1+.345*i,1.814,s*1.327,.302,.281,.528,0x334644);
      m.box(-2.1+.345*i,1.966,s*1.327,.312,.04,.537,0x81918b);
      m.box(-2.1+.345*i,1.985,s*1.327,.061,.046,.544,0x263330);
    }
    m.box(-.455,2.947,s*.59,.516,.163,.3,0x506667);
    m.box(-.455,3.019,s*.59,.387,.058,.233,0x202e35);
    m.box(-.202,2.953,s*.59,.041,.092,.175,t);
    m.box(-2.984,.807,s*1.31,.077,.223,.416,0x526c68);
    m.box(-3.026,.806,s*1.31,.028,.058,.319,0xfb8639);
    for(let i=0;i<4;i++)m.box(-2.977,.593+i*.104,s*.568,.056,.035,.607,0x596259);
  }
  m.cone(-.6,2.806,0,.614,.564,.111,0x435856,12);
  m.cone(-.6,2.916,0,.486,.461,.051,0x223034,12);
  m.box(-.612,3.005,0,.118,.068,.433,0x94a9a1);
}

// One soft kit, or a stack of sealed cases at a resupply point.
export function saltCases(m,depot,team,near,t){
  const scale=depot?1.62:.716;
  const box=(x,y,z,w,h,d,col)=>m.box(x*scale,y*scale,z*scale,w*scale,h*scale,d*scale,col);
  const dark=0x17272f,metal=0x829395,ivory=0xf4efd8,body=depot?0x3b5156:0x338f78;
  const layer=(y,H,cap)=>{
    box(0,y+H*.47,0,1.37,H*.87,.942,body);
    box(0,y+H*.95,0,1.42,H*.104,.989,dark);
    box(0,y+H*1.04,0,1.392,H*.11,.971,cap);
    if(!near)return;
    for(const s of [-1,1]){
      for(const k of [-1,1]){
        box(k*.636,y+H*.537,s*.432,.161,H,.147,dark);
        box(k*.405,y+H*.528,s*.478,.099,H*.956,.071,0x23343b);
        box(k*.405,y+H*.691,s*.512,.123,H*.268,.031,metal);
        box(k*.405,y+H*.682,s*.532,.075,H*.137,.016,dark);
        box(k*.641,y+H*1.079,s*.421,.147,.056,.159,metal);
      }
      box(.69*s,y+H*.55,0,.059,H*.54,.573,dark);
      box(.734*s,y+H*.55,0,.057,H*.138,.338,metal);
      box(0,y+H*.489,.478*s,.596,H*.752,.035,dark);
      box(0,y+H*.489,.507*s,.538,H*.664,.027,0x326461);
    }
  };
  box(0,.076,0,1.399,.128,1.013,dark);
  if(depot){layer(.13,.348,metal);layer(.53,.509,team);}
  else layer(.116,.704,team);
  const H=depot?1.096:.916;
  for(const s of [-1,1]){
    const y=depot?.78:.464;
    box(0,y,.527*s,.323,.084,.032,ivory);
    box(0,y,.527*s,.086,.283,.032,ivory);
    if(!near)continue;
    for(const k of [-1,1]){
      box(k*.404,H+.014,s*.016,.067,.047,.881,dark);
      box(k*.153,H+.051,.016,.05,.115,.112,dark);
    }
    if(depot){
      for(let j=0;j<4;j++)box(-.21+j*.14,.349,s*.528,.087,.068,.024,j===3?0xffbc5d:team);
      box(-.671*s,.236,0,.091,.083,.473,0xf6bd57);
    }
  }
  box(0,H+.129,.016,.347,.08,.112,dark);
  if(near&&!depot)saltMedTrim(m,scale,team);
  if(depot){
    box(-.47,H+.42,-.267,.054,.862,.054,0x22343d);
    box(-.47,H+.82,-.267,.109,.214,.109,team);
    box(-.47,H+.94,-.267,.133,.046,.133,.56<Math.sin(6*t)?ivory:metal);
  }
}
export function saltRelay(m,tone,near){
  m.cone(0,-.099,0,.337,.516,.091,0x23333f,8);
  m.cone(0,-.01,0,.516,.469,.061,tone,8);
  m.cone(0,.053,0,.478,.302,.106,0x42525a,8);
  m.cone(0,.157,0,.214,.193,.045,0xa3eeed,8);
  if(!near)return;
  saltPulseTrim(m,tone);
  m.cone(0,.201,0,.154,.104,.087,0xf4ffeb,8);
  for(let i=0;i<8;i++){
    const a=Math.PI*i/4,dx=Math.cos(a),dz=Math.sin(a);
    m.beam([dx*.238,.179,dz*.238],[dx*.448,.108,dz*.448],.031,i%2?0x19242f:tone);
    m.beam([dx*.462,.052,dz*.462],[dx*.532,-.016,dz*.532],.041,0xe3d59d);
  }
}

// High-detail paint is local to a vehicle, including rear service doors,
// notches, roof stowage and the survey unit on the tracked model.
export function saltLivery(m,c,w,d){
  const tag=c.team?0xf99052:0x6ae4e0,ink=0x172531,metal=0x657984;
  const aid=c.type==='medic',bug=c.type==='scout',crawler=c.type==='vector';
  const white=0xeaeadd,lime=0xf1bf49,f=w*.5,r=d*.5;
  for(const side of [-1,1]){
    const z=r*side;
    const stripe=(x,Z,y,u,v,width,col)=>{
      const P=(a,b)=>m.pos(x,b,(Z+a)*side);
      m.quad(P(0,y),P(width,y),P(width+u,v),P(u,v),col);
    };
    if(crawler){
      const body=c.team?0x834733:0x43696c;
      // Staggered trapezoids on the flanks, with enamel orientation tabs.
      for(let i=0;i<6;i++){
        const x=-2.67+i*.891;
        const p=(dx,y,offset)=>m.pos(x+dx,y,side*(1.934+offset));
        m.quad(p(0,1.651,0),p(.812,1.651,0),p(.739,1.126,.036),p(.087,1.126,.036),i%2?body:0x364649);
        m.quad(p(.087,1.126,.036),p(.739,1.126,.036),p(.733,1.099,0),p(.091,1.099,0),ink);
        m.quad(p(.085,1.591,.014),p(.751,1.59,.014),p(.746,1.562,.019),p(.089,1.561,.019),metal);
        for(let j=0;j<3;j++)m.beam([x+.161+j*.095,1.24,side*1.976],[x+.257+j*.095,1.455,side*1.962],.024,i===2?tag:ink);
      }
      m.box(-1.569,2.359,side*.46,.422,.41,.758,ink,true);
      m.box(-1.785,2.38,side*.46,.04,.281,.626,body);
      m.box(-1.814,2.384,side*.46,.035,.057,.561,tag);
      m.beam([-1.288,2.52,side*.844],[-1.372,3.476,side*.914],.025,ink);
      m.box(-1.372,3.501,side*.914,.088,.127,.083,tag);
      for(let j=0;j<5;j++)stripe(-3.036,.62+j*.148,1.35,.099,1.534,.083,j===3?tag:lime);
      for(const x of [-2.61,-.334,2.101]){
        m.box(x,1.7,1.36*side,.316,.111,.31,ink,true);
        m.box(x,1.754,1.36*side,.234,.077,.194,metal);
      }
      // Repeating return tread remains legible from the chase camera.
      for(let j=0;j<9;j++)m.box(-2.915,.152+.104*j,side*1.43,.081,.048,.602,0x455059);
      continue;
    }
    if(bug){
      // Cargo nets and two contrasting external utility cases.
      const u=-1.927;
      m.box(u,1.195,side*.648,.223,.51,.355,ink,true);
      m.box(u-.121,1.199,side*.648,.036,.447,.296,side>0?0x5c705b:0xaf552f,true);
      m.box(u-.137,1.199,side*.648,.052,.054,.32,metal);
      for(const k of [-1,1])m.beam([u-.164,1.008,side*(.648+.113*k)],[u-.164,1.391,side*(.648-.113*k)],.014,0x273743);
      m.box(u,1.476,side*.652,.073,.091,.22,ink);
      m.box(-1.236,1.964,side*.581,.137,.143,.336,ink,true);
      m.box(-1.312,1.974,side*.581,.023,.062,.281,0xff5144);
      m.beam([-.93,2.111,side*.452+.071],[.381,2.11,-side*.393+.071],.022,0xe7b659);
      m.box(1.472,1.265,.28*side,.55,.026,.184,ink);
      for(let j=0;j<6;j++)m.box(1.211+.081*j,1.291,.281*side,.047,.028,.18,j===5?lime:metal);
      m.beam([-.761,.707,z*1.114],[.37,1.206,z*1.07],.021,metal);
      m.beam([.38,1.188,z*1.071],[.744,.736,z*1.112],.021,metal);
    }else{
      const X=-f-.189;
      for(let j=0;j<4;j++){
        stripe(X,.147+j*.176,1.19,.132,1.488,.088,aid?0x0b847c:tag);
        stripe(X,.151+j*.176,1.091,.048,1.179,.087,aid?0x0b847c:lime);
      }
      m.box(X,2.391,.48*side,.08,.115,.703,ink,true);
      m.box(X-.049,2.397,.48*side,.03,.066,.638,aid?0x73f8ff:0xe85834);
      m.box(-f-.137,1.728,z*.702,.051,.307,.068,metal);
      for(let i=0;i<3;i++)m.box(-f-.182,1.801+.097*i,z*.399,.041,.019,.592,ink);
      if(aid){
        m.box(-f-.167,1.981,side*.449,.044,.089,.35,0x5ae7cd);
        m.box(-f-.17,1.981,side*.449,.041,.325,.092,0x5ae7cd);
        m.box(-1.86,c.h+.12,side*.74,.331,.186,.204,ink,true);
        m.box(-1.881,c.h+.192,side*.74,.243,.121,.189,0x46ddd9);
        m.box(-.86,.992,z,2.758,.088,.096,0x1d8c82);
        for(let k=0;k<3;k++)m.box(-2.29+.204*k,1.879,z*.981,.107,.529,.087,0x239b96);
      }else{
        m.beam([-.882,c.h+.27,z*.613],[-1.084,c.h+.891,z*.613],.025,ink);
        m.box(-1.09,c.h+.934,z*.613,.065,.125,.065,tag);
      }
    }
    for(let j=0;j<3;j++)stripe(-f-.173,.092+.123*j,.766,.09,.92,.068,j===0?tag:metal);
    // Broad, sloped edge highlights on the rear side window.
    if(!bug&&!aid)for(let j=0;j<5;j++){
      const x=-.728+j*.579;
      m.quad(m.pos(x-.182,2.132,z),m.pos(x+.027,2.132,z),m.pos(x+.177,2.047,z),m.pos(x-.185,2.092,z),0x92b0b9);
    }
  }
}
