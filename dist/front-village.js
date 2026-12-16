import {saltRandom} from './saltwind.js';
import {coastNoise} from './front-coast.js';
import {saltNursery,saltPlant} from './front-grove.js';

// ASHFALL / middle two rows of the timber sheet. Wall plaster breaks
// open over brick courses. Mortar, runoff, roof laps and reed tufts share
// one deterministic sheet with the existing timber and sector signs.
export function villageSheet(ctx){
  const rand=saltRandom(704943),w=2048,h=512;
  const pic=ctx.createImageData(w,h),p=pic.data;
  const coarse=coastNoise(w,h,931,64,1,.6);
  const fine=coastNoise(w,h,8037,8,.95,.77);
  const colors=[[174,140,104],[162,128,100],[193,169,132],[140,116,92],[157,143,118],[142,123,105],[142,73,53],[97,94,83]];
  const rands=Array.from({length:512},()=>rand()-.5);
  for(let y=0,k=0;y<h;y++)for(let x=0;x<w;x++,k++){
    const u=x&511,v=y&255,id=(x>>9)+4*(y>>8),roof=id>=6;
    const mask=coarse[k],detail=fine[k],grit=rand()-.5;
    const course=roof?19:id===5?22:14,row=Math.floor(v/course),a=v%course;
    const block=roof?25:id===5?51:36,b=(u+((row&1)?block*.5:0))%block;
    const variation=rands[((u+row*block*.5)/block|0)+row*21];
    const seam=a<2||b<2||(roof&&b>block-2);
    const shadow=Math.max(0,1-v*.012)*21+Math.max(0,(v-165)*.47);
    const flow=rands[(u>>2)*2]*.59+rands[u>>4]*.68;
    const stain=Math.max(0,mask+.55*flow+.05)*22+shadow;
    const chipping=mask+detail*.39+grit*.12+Math.max(0,(v-187)/128);
    const expose=id===5||(!roof&&chipping>.61);
    const sun=detail*13+grit*27+mask*12-stain;
    let [red,green,blue]=colors[id],light=sun;
    if(roof){
      light+=variation*37+a*.84+Math.cos(b/block*6.283)*8;
      if(seam)light-=37;
      if(a===2||b===2)light+=33;
    }else if(expose){
      if(id!==5){red=137;green=87;blue=62;}
      light+=variation*43+(a===2?18:0);
      if(seam){red=104;green=92;blue=79;light-=9;}
      if(id!==5&&chipping<.72)light-=28;
    }else{
      light+=detail*8+(chipping>.53?15:0)+(seam?-5:0);
    }
    const i=4*k;
    p[i]=red+light;p[i+1]=green+light*.95;p[i+2]=blue+light*.86;p[i+3]=255;
  }
  ctx.putImageData(pic,0,1024);
  for(let id=0;id<6;id++){
    ctx.save();ctx.translate(id%4*512,1024+(id>>2)*256);
    ctx.beginPath();ctx.rect(2,2,508,252);ctx.clip();
    for(let i=0;i<7;i++){
      let x=rand()*500,y=i%2?0:219;
      ctx.beginPath();ctx.moveTo(x,y);
      const n=7+Math.floor(rand()*10);
      for(let j=0;j<n;j++){
        x+=rand()*14-8;y+=(i%2?1:-1)*rand()*7.8;
        ctx.lineTo(x,y);
      }
      ctx.strokeStyle='#392d2270';ctx.lineWidth=1.6;ctx.stroke();
      ctx.translate(1,0);ctx.strokeStyle='#fee5b646';ctx.lineWidth=.9;ctx.stroke();ctx.translate(-1,0);
    }
    for(let i=0;i<100;i++){
      ctx.fillStyle=i%3?'#3a2a2118':'#fff4d516';
      ctx.fillRect(rand()*510,rand()*85,rand()*12,rand()*115);
    }
    ctx.restore();
  }
  ctx.clearRect(0,1536,2048,512);
  saltNursery(ctx,true);
}
function villagePrint(m,id,a,b,c,d,light=1){
  const u=(id%4)*512,v=1024+(id>>2)*256;
  m.prints??=[];
  m.prints.push({first:m.xyz.length/3,u:(u+4)/2048,v:(v+4)/2048,R:(u+508)/2048,B:(v+252)/2048});
  m.quad(a,b,c,d,0xffffff,light);
}
// A shaded plinth, gutter, wet roof and inset casings remain attached to
// each local panel. Splitting a house discards that panel's detail batch.
export function villageFacade(m,b,k,W,D,H,fine,broken){
  if(W<1||H<.55)return;
  const light=[1,.94,.71,.83][k],depth=D+.014;
  const n=Math.max(1,Math.round(W/(H*1.78)));
  for(let j=0;j<n;j++){
    const a=-W*.5+j*W/n,d=a+W/n;
    villagePrint(m,b.paint%5,m.pos(a,-.88,depth),m.pos(d,-.88,depth),m.pos(d,H,depth),m.pos(a,H,depth),light);
  }
  if(broken)return;
  if(!fine){
    if(b.type==='silo')return;
    // A few flush quads preserve the door and window rhythm after the
    // three-dimensional frames have left the close-up budget.
    const count=Math.max(1,Math.floor(W/3.2)),z=D+.043;
    for(let j=0;j<count;j++){
      const door=k%2===0&&j===Math.floor(count/2),u=-W*.5+W*(j+.5)/count;
      const w=door?1.09:.62,y0=door?0:H*.56-.895,y1=door?3.125:H*.56+.895;
      m.quad(m.pos(u-w,y0,z),m.pos(u+w,y0,z),m.pos(u+w,y1,z),m.pos(u-w,y1,z),door?0x59412b:0x354141,light);
      if(!door)m.quad(m.pos(u-w-.09,y0,z),m.pos(u+w+.09,y0,z),m.pos(u+w+.09,y0+.17,z+.074),m.pos(u-w-.09,y0+.17,z+.074),0xc7ab83,light);
    }
    return;
  }
  for(let j=0;j<Math.ceil(W/5);j++){
    const x0=-W*.5+j*5,x1=Math.min(W*.5,x0+5),z=D+.104;
    villagePrint(m,5,m.pos(x0,-.7,z),m.pos(x1,-.7,z),m.pos(x1,.69,z),m.pos(x0,.69,z),light*.83);
  }
  const gutter=0x5b5750,oak=0x5e4433;
  const shade=(a,d,y,h,z,ink)=>{
    m.quad(m.pos(a,y,z),m.pos(d,y,z),m.pos(d,y+h,z),m.pos(a,y+h,z),ink,light);
  };
  shade(-W*.5,W*.5,H-.56,.34,D+.028,0x684d3c);
  shade(-W*.5,W*.5,H-.39,.14,D+.103,oak);
  if(W>4&&H>2){
    const x=W*.5-.42;
    m.beam([x,H-.21,D+.37],[x,H-.58,D+.19],.09,gutter);
    m.beam([x,H-.58,D+.19],[x,.44,D+.19],.087,gutter);
    m.beam([x,.44,D+.19],[x,.24,D+.49],.085,gutter);
    for(const y of [.91,H*.57,H-.66])shade(x-.13,x+.13,y,.097,D+.29,0x999282);
    for(let j=0;j<Math.floor(W/1.49);j++){
      const u=-W*.5+.71+j*1.49;
      m.quad(m.pos(u-.076,H-.28,D+.07),m.pos(u+.076,H-.28,D+.07),
        m.pos(u+.076,H-.121,D+.46),m.pos(u-.076,H-.121,D+.46),0x87674e);
    }
  }
}
export function villageWindow(m,u,y,D,door,tower,bright,s){
  const z=D+.171,paint=bright?0x556361:0x5b4938;
  const quad=(x0,y0,x1,y1,w,color,l=1)=>{
    m.quad(m.pos(u+x0,y+y0,z+w),m.pos(u+x1,y+y0,z+w),m.pos(u+x1,y+y1,z+w),m.pos(u+x0,y+y1,z+w),color,l);
  };
  if(door){
    for(let j=0;j<8;j++){
      const x=-1.047+.262*j;
      quad(x,-1.55,x+.248,1.52,0,paint,.74+.16*Math.sin(41*j+s));
    }
    for(const k of [-1,1]){
      quad(-1.09,k*1.04-.08,1.09,k*1.04+.08,.013,0x473326);
      quad(k*.96-.066,-1.57,k*.96+.066,1.52,.021,0x493a30);
    }
    m.box(u+.56,y-.22,z+.061,.28,.092,.084,0xc0ad74);
    m.box(u,y+1.67,z,2.52,.218,.36,0x826442);
    return;
  }
  const h=tower?1.5:.89;
  for(const k of [-1,1]){
    for(const j of [-1,1]){
      const x0=k*.31-.255,y0=j*h*.5-.43*h;
      const col=j===1?(bright?0x899083:0x516065):(bright?0x46433d:0x2a373b);
      quad(x0,y0,x0+.51,y0+.86*h,.008,col,k<0?.91:1);
      const base=z+.009;
      m.tri(m.pos(u+x0,y+y0,base),m.pos(u+x0+.3,y+y0+.86*h,base),
        m.pos(u+x0,y+y0+.86*h,base),j===1?0x798487:0x444745,.94);
    }
    quad(k*.64-.045,-h,k*.64+.045,h,.031,0xc4b59b);
    if(!tower&&s%3!==0){
      const x=k*.964;
      quad(x-.257,-h,x+.257,h,-.073,paint);
      for(let i=0;i<5;i++)quad(x-.257,-h+.09+i*.348,x+.257,-h+.196+i*.348,-.066,0x2d3536);
      m.beam([u+x-.209*k,y-h+.055,z-.048],[u+x+.206*k,y+h-.055,z-.048],.037,0x776a4b);
    }
  }
  quad(-.72,h-.045,.72,h+.089,.031,0xcbba9b);
}
export function villageTiles(m,b,l,t,top,s){
  const n=Math.max(1,Math.round(l/(b.h-top+Math.abs(t)*.49)));
  for(let j=0;j<n;j++){
    const x=-l+j*2*l/n,d=x+2*l/n;
    villagePrint(m,b.style==='station'?7:6,m.pos(x,top,s*t),m.pos(d,top,s*t),m.pos(d,b.h,0),m.pos(x,b.h,0),s>0?1:.72);
  }
}

// Branch forks and exposed wood keep broken outlines readable without
// a full-opacity cone. Far foliage uses just two alpha-tested quads.
export function villageTree(m,q,fine){
  const {h,tone,x,z,charred}=q,seed=Math.abs(Math.sin(x*5.18+z*2.39));
  if(!charred){
    const fir=tone<.74,id=fir?Math.floor(seed*3.999):4+Math.floor(seed*3.999);
    const r=(fir?.438:.592)+(tone%.15)*.64;
    saltPlant(m,id,0,-.17,0,h+.25,h*r,seed*6.28,fine?3:2,.77+.15*seed);
    if(!fine)return;
    const c=fir?0x463c2d:0x5a4330;
    for(let i=0;i<5;i++){
      const a=i*2.399+tone,b=Math.cos(a),d=Math.sin(a),k=h*(.24+.092*i),len=h*(.13+.054*seed);
      m.beam([0,k,0],[b*len*.52,k+h*.085,d*len*.52],.081,c);
      m.beam([b*len*.52,k+h*.085,d*len*.52],[b*len,k+(fir?.027:.22)*h,d*len],.047,c);
    }
    saltPlant(m,8+(id%4),.4,-.23,-.27,.64+tone*1.12,h*.17,tone*4,2,.81);
  }else if(fine){
    // Splintered stumps with short irregular offshoots on both sides.
    for(let i=0;i<5;i++){
      const a=i*2.2+seed*3,v=.32+tone*.072,k=h*(.27+i*.111),s=i%2?1:-1;
      const x0=s*h*.102,z0=(i%3-1)*h*.082,y0=k+h*.084;
      m.beam([x0,y0,z0],[x0+.59*Math.sin(a),y0+v*1.88,z0+.52*Math.cos(a)],.061,0x423930);
      m.tri(m.pos(x0,y0,z0),m.pos(x0+.071,y0,z0+.054),m.pos(x0+.27,y0+.38,z0-.23),0x72604a);
    }
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3,r=i%2?.102:.144,y=h*.91-.46;
      m.tri(m.pos(Math.cos(a)*r,y,Math.sin(a)*r),m.pos(Math.cos(a+1.07)*r,y,Math.sin(a+1.07)*r),
        m.pos(Math.cos(a)*.117,y+.097+.27*Math.abs(Math.sin(7*a+tone)),Math.sin(a)*.117),i%3?0x44332a:0x8c6b4d);
    }
  }else return;
  for(let i=0;i<5;i++){
    const a=seed+i*1.257,b=Math.cos(a),d=Math.sin(a);
    m.tri(m.pos(b*.26+d*.17,-.12,d*.26-b*.17),m.pos(b*.72,.024,d*.72),m.pos(b*.289,.84,d*.289),0x463c30);
  }
}
export function villageTufts(m,id,height){
  saltPlant(m,12+(id%2),0,-.071,0,.085+height,1.224+height*.31,id*1.391,2,.91);
  if(id%5===1)saltPlant(m,8+(id%4),.4,-.18,.131,height*1.52,1.66,id*.94,2,.87);
}
