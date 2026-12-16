import {FRONT_FOUNDATION} from './front-earth.js';

// The cloth is pinned along the hoist. Small waves travel toward the free
// edge, with separate shading for each fold and a woven diamond motif.
const flagWeave=[
  '0000000000000000','0000000110000000','0000001221000000',
  '0000012002100000','0000120110210000','0000120110210000',
  '0000012002100000','0000001221000000','0000000110000000','0000000000000000'
];
const frontAngles=n=>Array.from({length:n},(_,i)=>{
  const a=i*Math.PI*2/n;return [Math.cos(a),Math.sin(a)];
});
const flagOuter=frontAngles(32),flagInner=frontAngles(12);
export function frontMast(m,map,z,t,range,tone,active,simple){
  const fine=!simple&&range<110,near=range<165;
  const y=map.height(z.x,z.z+7);
  m.setOrigin(z.x,y,z.z+7);
  m.cone(0,0,0,.18,.101,14,0xc4c7bf,near?9:5);
  if(near){
    m.cone(0,-.46,0,.75,.6,.65,0x50565c,8);
    m.cone(0,.19,0,.42,.31,.61,0x23343d,8);
    m.cone(0,.68,0,.337,.329,.105,tone,8);
    m.cone(0,13.97,0,.165,.065,.23,tone,6);
    if(fine){
      m.beam([-.22,.74,0],[-.2,13.89,0],.019,0x594e41);
      for(const side of [-1,1])for(const other of [-1,1]){
        m.cone(side*.342,.19,other*.342,.072,.071,.066,0xb0aca3,5);
        m.beam([side*.32,.22,other*.32],[side*.15,1.17,other*.15],.047,0x849198);
      }
      for(const h of [1.1,4.8,9.05,10.74,13.7])m.cone(0,h,0,h>8?.157:.204,h>8?.152:.199,.092,0x344654,8);
    }
  }
  const phase=t*3.82+z.id*1.62,wave=.45+.14*Math.sin(.81*t+z.id);
  const cols=fine?16:8,rows=fine?10:1;
  const yarn=(i,j)=>{
    const u=i/cols,v=j/rows,a=u*6.8-phase+.45*v;
    const flap=wave*Math.sin(a)+.118*Math.sin(1.78*a+3*v)+.16*Math.sin(phase*.44);
    return m.pos(.07+u*(4.98+.13*Math.cos(a)),10.71+v*3+u*(.16*Math.cos(a+.43)-.13),flap*u);
  };
  let left=Array.from({length:rows+1},(_,j)=>yarn(0,j)),right=new Array(rows+1);
  for(let i=0;i<cols;i++){
    for(let j=0;j<=rows;j++)right[j]=yarn(i+1,j);
    const sun=.92+.095*Math.sin(i*6.8/cols-phase+.35);
    for(let j=0;j<rows;j++){
      const v=fine?flagWeave[j][i]:'0';
      const color=i===0||v==='1'?0xfff1d5:v==='2'||fine&&i===1?0x203443:tone;
      m.quad(left[j],right[j],right[j+1],left[j+1],color,sun*(fine&&(j===0||j===9)?.82:1));
    }
    const swap=left;left=right;right=swap;
  }
  if(active&&range<690){
    const p=(k,o)=>m.pos(k*.66,9.04+o+.15*Math.cos(k*.74-phase),Math.sin(k*.67-phase)*k*.072);
    for(let i=0;i<6;i++)m.quad(p(i,0),p(i+1,0),p(i+1,1.05),p(i,1.05),i===1?0xfff8c9:0xffb62d);
  }
}
// Use the map's actual capture radius. Low-profile luminous studs replace
// floating posts. The inner paired marks are anchored to the protected pad.
export function frontSurvey(m,map,z,t,range,tone,active,simple){
  if(range>=134)return;
  const stripe=(x,v,c,s,length,width,color,h)=>{
    const point=(u,w)=>{
      const a=x+u*c-w*s,b=v+u*s+w*c;
      return [a,map.height(a,b)+h,b];
    };
    m.quad(point(-width,-length),point(-width,length),point(width,length),point(width,-length),color);
  };
  const radius=map.rules.radius;
  for(let i=0;i<flagOuter.length;i+=simple?2:1){
    const [c,s]=flagOuter[i],x=z.x+radius*c,v=z.z+radius*s;
    const ink=active&&i%4<2?0xffc24d:tone;
    stripe(x,v,c,s,.79,.135,ink,.071);
    if(i%4===0){
      const y=map.height(x,v);
      m.setOrigin(x,y,v,i*Math.PI/16);
      m.box(0,.055,0,.27,.13,.52,0x35424b);
      m.box(0,.163,0,.185,.088,.405,z.busy&&Math.cos(t*4.5+i)>.3?0xffe6ba:ink);
    }
  }
  if(range>=62)return;
  for(const [c,s] of flagInner){
    const x=z.x+FRONT_FOUNDATION.zone*c,v=z.z+FRONT_FOUNDATION.zone*s;
    stripe(x,v,c,s,.51,.079,0xdac8a0,.052);
    if(!simple)stripe(x-.25*c,v-.25*s,c,s,.19,.062,0xffdd8f,.05);
  }
}
