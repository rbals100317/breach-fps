import {villageSheet,villageFacade,villageWindow,villageTree,villageTiles,villageTufts} from './front-village.js';
import {frontRidge} from './front-earth.js';
import {saltRandom} from './saltwind.js';
import {coastNoise} from './front-coast.js';

// Independent, seeded scenery. The two renderers consume the same batches,
// including dug-out floors and every remnant after a building collapses.
export function ashSurface(map,make,scale){
  const rnd=saltRandom(4351),w=1600,h=1200,base=make(w,h),pen=base.getContext('2d');
  const canvas=make(w*scale,h*scale),g=canvas.getContext('2d',{willReadFrequently:true});
  const pic=pen.createImageData(w,h),p=pic.data,noise=coastNoise(w,h,1917,16,1,.78);
  for(let j=0,i=0;j<h;j++)for(let x=0;x<w;x++,i++){
    const d=Math.abs(x-800),v=Math.abs(j-600);
    const n=noise[i],grain=(rnd()-.5)*19;
    const straw=Math.max(0,Math.min(1,n+.36+(d-262)*.004+(v-300)*.004));
    const L=18*n+grain+Math.sin(x*.043+j*.013)*5;
    p[i*4]=114+L+straw*21;p[i*4+1]=93+L+straw*33;
    p[i*4+2]=74+L+straw*6;p[i*4+3]=255;
  }
  pen.putImageData(pic,0,0);
  g.scale(scale,scale);g.translate(800,600);g.drawImage(base,-800,-600);
  g.lineCap='round';
  function line(r,width,color,offset=0,dash=[]){
    const dx=-r.dz*Math.sqrt(r.k)*offset,dz=r.dx*Math.sqrt(r.k)*offset;
    g.setLineDash(dash);g.lineWidth=width;g.strokeStyle=color;g.beginPath();
    g.moveTo(r.x+dx,r.z+dz);g.lineTo(r.u+dx,r.v+dz);g.stroke();
  }
  for(const q of map.pits){
    const r=q.r*1.48,shade=g.createRadialGradient(q.x,q.z,0,q.x,q.z,r);
    for(const [k,v] of [[0,'#475153'],[.2,'#545553'],[.27,'#302c28'],[.53,'#635044'],[.7,'#9e8062'],[1,'#59453400']])shade.addColorStop(k,v);
    g.fillStyle=shade;g.fillRect(q.x-r,q.z-r,r*2,r*2);
    for(let i=0;i<16;i++){
      const a=rnd()*Math.PI*2,R=(.5+rnd()*.44)*r;
      g.fillStyle=i%2?'#3d342652':'#ebc58d38';
      g.fillRect(q.x+Math.cos(a)*R,q.z+Math.sin(a)*R,rnd()*1.8,.45+rnd());
    }
  }
  for(const [w,tint] of [[15,'#35291d3a'],[11,'#997854'],[8,'#64422f'],[5.5,'#392d29'],[3.6,'#7d6955']]){
    for(const r of map.cuts)line(r,w,tint);
  }
  for(const r of map.cuts){
    line(r,2.6,'#281d17b3');line(r,2.48,'#ad906b',0,[.22,.83]);
    for(const s of [-1,1])line(r,.3,'#5c4833',.83*s);
  }
  for(const r of map.roads){
    line(r,r.width+3,'#8d7556b8');line(r,r.width,'#937c61');line(r,r.width-3,'#a88b68');
    for(const s of [-1,1])for(const i of [-1,1]){
      const offset=s*r.width*.216+i*.91;
      line(r,.66,'#604e39b8',offset);line(r,.23,'#c6a980c5',offset+.47);
    }
    line(r,1.4,'#7c6549aa',0,[10,2,1,2]);
  }
  for(let i=0;i<32500;i++){
    const x=rnd()*w-800,z=rnd()*h-600;
    g.fillStyle=i%3?'#342c2442':'#ffe7a52b';
    g.fillRect(x,z,rnd()*2.3+.15,rnd()*.94+.2);
  }
  for(const t of map.trees){
    const k=t.h*.48;g.fillStyle='#1f242152';
    g.beginPath();g.ellipse(t.x-.36*k,t.z-.52*k,k,t.charred?.47:k*.38,.94,0,Math.PI*2);g.fill();
  }
  return canvas;
}

export function ashGround(map,tiles,Mesh){
  const all=tiles||[{x:0,z:0}],xy=(x,z)=>[x,map.height(x,z),z];
  for(const tile of all){
    const a=new Mesh();
    const x0=tiles?tile.x-50:-800,z0=tiles?tile.z-50:-600;
    const dx=tiles?100:1600,dz=tiles?100:1200;
    const pair=(m,A,B,C,D,s)=>{
      const L=Math.min(1.03,.96-(D[1]-A[1])*.19/s);
      m.tri(A,B,C,0xffffff,L);m.tri(B,C,D,0xffffff,L);
    };
    for(let z=z0;z<z0+dz;z+=10)for(let x=x0;x<x0+dx;x+=10){
      const cell=map.fineCells[(x+800)/10+(z+600)*16];
      const s=cell?2:10;
      for(let v=z;v<z+10;v+=s)for(let u=x;u<x+10;u+=s){
        const A=xy(u,v),B=xy(u+s,v),C=xy(u,v+s),D=xy(u+s,v+s);
        pair(a,A,B,C,D,s);
      }
    }
    tile.land={...a.pack(),ground:true};
    if(tiles)tile.horizon=frontRidge(map,tile,Mesh);
  }
  return tiles?null:all[0].land;
}

function ashSand(m,x,y,z,w,h,d,col){
  const l=w*.5,r=d*.5,b=h*.5;
  const a=m.pos(x-l,y,z-r),c=m.pos(x+l,y,z-r),e=m.pos(x+l,y,z+r),g=m.pos(x-l,y,z+r);
  const p=m.pos(x-l*.74,y+b,z-r*.75),q=m.pos(x+l*.74,y+b,z-r*.75),
        u=m.pos(x+l*.74,y+b,z+r*.75),v=m.pos(x-l*.74,y+b,z+r*.75);
  m.quad(a,c,q,p,col,.83);m.quad(c,e,u,q,col,.95);m.quad(e,g,v,u,col,.88);
  m.quad(g,a,p,v,col,.72);m.quad(p,q,u,v,col,1.07);
  m.quad(m.pos(x-l*.93,y-b,z-r*.88),m.pos(x+l*.93,y-b,z-r*.88),c,a,col,.63);
  m.quad(m.pos(x+l*.93,y-b,z+r*.88),m.pos(x-l*.93,y-b,z+r*.88),g,e,col,.7);
}

// Slope-following boards leave the lip walkable. Omit all walls and
// posts over a crossing, including on the inside of an elbow.
// Hand-authored atlas, shared by the software sampler and the GPU. The
// long edge of a plank follows U, whatever the orientation of the trench.
export function ashAtlas(make){
  const sheet=make(2048,2048),ctx=sheet.getContext('2d'),rng=saltRandom(11034);
  ctx.fillStyle='#c5bdac';ctx.fillRect(0,0,2048,2048);
  const pic=ctx.createImageData(2048,512),p=pic.data;
  for(let n=0;n<32;n++){
    const u=n%4*512,v=(n>>2)*64,phase=rng()*9+1,knot=74+rng()*353,row=14+rng()*36;
    const lines=Array.from({length:96},()=>rng()*26);
    for(let y=0;y<64;y++)for(let x=0;x<512;x++){
      const d=Math.hypot((x-knot)*.46,(y-row)*1.9);
      const w=y+Math.sin(x*.029+phase)*.72+Math.sin(x*.011+phase)*1.64+
        (y-row)*5/(d*.23+1)*Math.max(0,1-d/42);
      const grain=Math.sin(w*1.42+phase)*5+Math.sin(w*4.5)*7+lines[(w+16)|0];
      const age=11*Math.sin(w*.46+x*.004+phase)+6*Math.cos(.044*x+w*.184);
      const edge=Math.min(61-y,y-2),shade=edge<=1?-81:edge<=3?28:0;
      const value=185+grain+age+shade+(rng()-.5)*43+
        (d<23?Math.cos(d*1.2)*13:0)-(d<7?73:0)-32*Math.max(0,1-Math.min(x,512-x)*.039);
      const j=(u+x+(y+v)*2048)*4;
      p[j]=value+8;p[j+1]=value*.85;p[j+2]=value*.69;p[j+3]=255;
    }
  }
  ctx.putImageData(pic,0,0);
  for(let n=0;n<32;n++){
    const u=n%4*512,v=(n>>2)*64;
    for(let i=0;i<44;i++){
      const x=u+8+rng()*396,y=v+6+rng()*50;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+rng()*27,y+.8);ctx.lineTo(x+32+rng()*70,y+rng()*2);
      ctx.strokeStyle=i%3?'#281c1359':'#ffffff71';ctx.lineWidth=rng()*1.25;ctx.stroke();
    }
    for(const a of [23,262,489])for(const b of [13,51]){
      const x=u+a+rng()*3,y=v+b+rng()*2;
      ctx.fillStyle='#342c22ac';ctx.beginPath();ctx.arc(x,y,3.65,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#685e4e';ctx.beginPath();ctx.arc(x,y-.5,2.3,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#d2b990';ctx.fillRect(x-1,y-2,2,.92);
    }
  }
  const signs=['TERMINUS','NORTH LINE','INFIRMARY','NO MAN’S LAND','BELL TOWER','ORCHARD','MILL'];
  for(let j=0;j<signs.length;j++){
    ctx.save();ctx.translate(j%4*512,512+256*Math.floor(j/4));
    ctx.fillStyle='#332c26';ctx.fillRect(0,0,512,256);
    ctx.fillStyle=j===2?'#7d4231':j===3?'#826243':'#495249';ctx.fillRect(7,7,498,242);
    ctx.lineWidth=5;ctx.strokeStyle='#e4d6ae';ctx.strokeRect(19,19,474,218);
    ctx.fillStyle='#e7d6a9';ctx.font='bold 144px Georgia';ctx.fillText('ABCDEFG'[j],43,180);
    ctx.fillRect(175,48,4,161);ctx.font='bold 27px Georgia';ctx.fillText('SECTOR   /   1917',209,92,246);
    ctx.font='bold 36px Georgia';ctx.fillText(signs[j],208,152,252);
    ctx.fillRect(213,180,192,7);ctx.fillRect(418,180,28,7);
    for(let i=0;i<550;i++){
      ctx.fillStyle=i%2?'#d8b98936':'#2e241955';
      ctx.fillRect(rng()*510,rng()*255,1+19*rng(),1+rng()*2.6);
    }
    ctx.restore();
  }
  villageSheet(ctx);
  return sheet;
}
function ashPlank(m,index){
  const n=index&31,x=n%4*512,y=(n>>2)*64;
  m.prints??=[];
  m.prints.push({first:m.xyz.length/3,u:(x+3)/2048,v:(y+2)/2048,R:(x+509)/2048,B:(y+62)/2048});
}
function ashTimbers(map,runs,Mesh,fine){
  const m=new Mesh();
  for(const {x,z,turn,serial} of runs){
    const dx=Math.cos(turn),dz=Math.sin(turn);
    const at=(u,v)=>map.height(x+dx*u-dz*v,z+dz*u+dx*v);
    const dug=(u,v)=>Math.abs(map.earth.sample(x+dx*u-dz*v,z+dz*u+dx*v))>.085;
    const floor=at(0,0),grade=(at(2,0)-at(-2,0))*.25;
    m.setOrigin(x,floor+.025,z,turn,grade);
    if(fine&&Math.abs(grade)<.3){
      for(let i=0;i<8;i++){
        const u=i*.5-1.97,v=u+.455;
        if(dug(u,0)||dug(u,-1.2)||dug(u,1.2))continue;
        const p=1.18+((serial*13+i*7)%11)*.018;
        const h=at(u,0)-floor-grade*u+.02,k=at(v,0)-floor-grade*v+.02;
        ashPlank(m,serial*7+i);
        m.quad(m.pos(u,h,p),m.pos(u,h,-p),m.pos(v,k,-p),m.pos(v,k,p),[0xb8b29c,0x988e77,0xada48f,0xc5b99c][i%4]);
      }
    }
    for(const s of [-1,1]){
      const high=at(0,4*s)-floor;
      if([-1.75,0,1.75].some(u=>dug(u,2*s)||dug(u,3*s)||dug(u,4*s)))continue;
      if(high<1.7||at(1.65,4*s)-floor<1||at(-1.65,4*s)-floor<1)continue;
      const local=(u,k,e=0)=>[u,high*k+.035,(1.97+1.94*k-e)*s],p=(...args)=>m.pos(...local(...args));
      const count=fine?8:1;
      for(let i=0;i<count;i++){
        const a=i/count,b=(i+.97)/count;
        if(fine)ashPlank(m,serial*3+i+11*s);
        m.quad(p(-2,a),p(2,a),p(2,b),p(-2,b),fine?[0x978f7f,0x80766a,0xa8a18e,0xb3af9b][(i+serial)%4]:0x724d35,.81+.19*b);
      }
      if(!fine){m.beam(local(-1.86,0,.08),local(-1.86,1.01,.08),.115,0x514439);continue;}
      for(const u of [-1.88,.12]){
        m.beam(local(u,0,.11),local(u,1.06,.11),.13,0x4a372a);
        for(const k of [.16,.74])m.beam(local(u-.09,k,.155),local(u+.09,k,.155),.048,0x91826b);
      }
      if((serial+(s+1)*2)%7<4){
        for(let i=0;i<4;i++)ashSand(m,-1.52+i,high+.12,s*4.14,.97,.38,.73,[0xa58c64,0xb49c74,0x8f7853][(i+serial)%3]);
      }else if(serial%3===0){
        m.box(.14,high+.54,3.83*s,.156,1.37,.152,0x514938,true);
        m.box(.14,high+.81,3.75*s,.54,.42,.085,0x9a6d43,true);
        m.box(.14,high+.82,3.69*s,.37,.06,.047,0xf3d798);
      }
    }
  }
  return m.pack();
}

function ashHouse(m,b,fine,broken=false){
  const {x,y,z,w,h,d,style,type}=b;
  m.setOrigin(x,y,z);
  const beam=0x503d31,stone=[0xa8876c,0x95755e,0xb49c7e,0x846656,0x8b806c][b.paint],dark=0x302e2c;
  if(type==='rock'){
    m.cone(0,-1.65,0,w*.61,w*.32,h+1.57,0x706961,6);return;
  }
  if(type==='wall'){
    if(!fine||style==='ruin'){
      m.box(0,h*.5-.55,0,w,h+1.1,d,style==='ruin'?stone:0x978361);
      if(fine)for(let i=0;i<5;i++)m.box(-w*.42+i*w*.2,h-.06,0,w*.18,.18+(i%3)*.23,d*.86,stone);
      return;
    }
    m.box(0,h*.36-.51,0,w-.15,h*.71+1,d*.83,0x675842);
    const n=Math.ceil(w/1.24);
    for(let i=0;i<n;i++){
      const u=(i+.5)*w/n-w/2;
      for(const s of [-1,1])ashSand(m,u,h*.59,s*d*.24,w/n*.98,h*.38,d*.56,0xa28860);
      ashSand(m,u,h*.856,0,w/n*.985,h*.38,d*.72,i%2?0xb09871:0xc2ac84);
    }
    return;
  }
  if(type==='cargo'||type==='stump'||style==='bunker'){
    m.box(0,h*.48-.67,0,w,h*.96+1.34,d,style==='bunker'?0x86806e:0x77634a);
    m.box(0,h-.17,0,w+.34,.34,d+.34,0x635440);
    if(fine)for(const s of [-1,1]){
      for(const k of [-.43,.43])m.box(w*k,h*.5,d*.5*s,.22,h,.16,beam);
      if(style==='bunker')m.box(0,h*.68,d*.502*s,w*.68,.7,.15,dark);
      else m.beam([-w*.43,.12,d*.515*s],[w*.43,h-.15,d*.515*s],.135,0xaf9064);
    }
    return;
  }
  const tower=type==='silo',cap=tower?h*.27:Math.min(2.5,h*.29),roof=style==='medic'?0xa34a36:style==='station'?0x575352:0x744437;
  const top=broken||style==='ruin'?h:h-cap;
  m.box(0,top*.5-.98,0,w,top+1.96,d,stone);
  if(!broken&&style!=='ruin'){
    const l=w/2+.42,t=d/2+.46;
    if(tower){
      m.box(0,top-.36,0,w+.63,.75,d+.63,beam);
      m.cone(0,top,0,w*.68,.1,cap,0x554e48,8);
      if(style==='chapel'){m.box(0,h+.43,0,.24,2.57,.23,beam);m.box(0,h+.8,0,.28,.24,1.68,beam);}
    }else{
      for(const s of [-1,1]){
        villageTiles(m,b,l,t,top,s);
        m.tri(m.pos(s*w*.5,top,-d/2),m.pos(s*w*.5,top,d/2),m.pos(s*w*.5,h,0),stone,.87);
      }
      if(fine){
        m.box(0,h,0,w+.88,.22,.29,0x472f29);
        m.box(-w*.31,h-.35,-d*.18,1.11,2.45,1.13,0x905540);
        for(let j=1;j<=4;j++)for(const s of [-1,1]){
          const v=t*j*.2*s;
          m.beam([-l,top+cap*(1-j*.2),v],[l,top+cap*(1-j*.2),v],.044,0x9a6249);
        }
      }
    }
  }else if(fine){
    for(let i=0;i<4;i++)m.box(-w*.36+i*w*.23,h-.5,(i%2?1:-1)*d*.27,w*.18,1.2+(i%3),d*.31,stone);
  }
  if(style==='mill'&&!broken)for(let i=0;i<4;i++){
    const q=i*Math.PI*.5+.46,dy=Math.sin(q),dz=Math.cos(q);
    const p=(k,r)=>m.pos(-w*.5-.9,top*.77+k*dy-r*dz,k*dz+r*dy);
    m.beam([-w*.5-.9,top*.77,0],[-w*.5-.9,top*.77+dy*11,dz*11],.18,beam);
    m.quad(p(3,0),p(11,0),p(11,1.9),p(3,1.36),0xd6c6a6);
    if(fine){
      for(let j=0;j<7;j++){
        const k=3.18+j*1.21;
        m.quad(p(k,0),p(k+.082,0),p(k+.082,1.26+.053*k),p(k,1.26+.053*k),0x66422e);
      }
      m.quad(p(3,1.32),p(11,1.86),p(11,1.979),p(3,1.431),0x704f36);
    }
  }
  for(let k=0;k<4;k++){
    m.setOrigin(x,y,z,k*Math.PI*.5);
    const W=k%2?d:w,D=(k%2?w:d)*.5;
    villageFacade(m,b,k,W,D,top,fine,broken);
    if(!fine&&!tower)continue;
    m.box(0,top-.15,D,W+.12,.32,.21,beam);
    if(fine){
      m.box(0,.37,D,W,.74,.18,0x685e54);
      for(const s of [-1,1])m.box(s*(W*.5-.35),top*.5,D,.4,top,.28,0x6c5441);
    }
    const n=tower?2:Math.max(1,Math.floor(W/3.2));
    for(let i=0;i<n;i++){
      const u=-W*.5+W*(i+.5)/n,sy=tower?top*.77:top*.56;
      const door=!tower&&(k%2===0)&&i===Math.floor(n/2);
      const v=door?1.55:sy;
      m.box(u,v,D+.06,door?2.18:1.24,door?3.15:tower?3:1.79,.18,door?beam:0x25282a);
      if(fine&&!broken)villageWindow(m,u,v,D,door,tower,(b.paint+i+k)%3===1,i+2*k+b.paint);
      if(fine&&!door){
        m.box(u,v,D+.18,.09,tower?3:1.76,.08,beam);
        m.box(u,v,D+.18,1.3,.1,.09,beam);
        m.box(u,v-(tower?1.5:.91),D+.15,1.57,.18,.32,0xc3a180);
      }
    }
    if(style==='chapel'&&!broken){
      const cy=top*.49,r=1.975;
      m.box(0,cy-r-1.854,D+.117,3.46,3.61,.36,0x493d39);
      m.box(0,cy-r-1.74,D+.33,2.91,3.248,.14,0x6c5340);
      m.box(0,cy-r-1.74,D+.43,.138,3.213,.08,0x463732);
      const v=(a,d,o)=>m.pos(Math.cos(a)*r*d,cy+Math.sin(a)*r*d,D+o);
      for(let j=0;j<20;j++){
        const a=j*.314159,b=a+.314159;
        m.quad(v(a,1.13,.14),v(b,1.13,.14),v(b,.934,.28),v(a,.934,.28),j%2?0xc5ab87:0xae916a);
        m.tri(v(a,.934,.28),v(b,.934,.28),v(0,0,.28),0xddd0aa);
      }
      if(fine){
        for(let i=0;i<12;i++){
          const a=i*Math.PI/6;
          m.quad(v(a,.71,.316),v(a+.074,.71,.316),v(a+.074,.864,.316),v(a,.864,.316),0x392e26);
        }
        m.beam([0,cy,D+.367],[.46,cy+1.35,D+.367],.081,0x2d2c27);
        m.beam([0,cy,D+.341],[-.76,cy+.217,D+.341],.101,0x2d2c27);
      }
    }
    if(style==='medic'&&k%2===0){
      m.box(0,top-.94,D+.25,1.75,1.55,.07,0xf4f0cc);
      m.box(0,top-.94,D+.31,1.24,.36,.1,0xae3427);
      m.box(0,top-.94,D+.31,.36,1.17,.12,0xae3427);
    }
  }
}
function ashTree(m,map,q,fine){
  const {x,z,h,tone,charred}=q;
  m.setOrigin(x,map.height(x,z),z,tone*6.28);
  const c=charred?0x38342f:0x544531;
  if(!fine)m.beam([0,0,0],[0,h*.82,0],.18,c);
  else m.cone(0,-.41,0,.38,.114,h*.91,c,5);
  if(charred){
    for(let i=0;i<(fine?5:2);i++){
      const side=i%2?1:-1,k=h*(.27+i*.111);
      m.beam([0,k,0],[h*.158*side,k+h*.13,(i%3-1)*h*.12],fine?.11:.14,c);
    }
  }
  villageTree(m,q,fine);
}

// Near-only trench furnishings share the board atlas. The same excavation
// samples that remove planks also remove the fittings on that section.
function ashFittings(map,runs,m){
  for(const {x,z,turn,serial} of runs){
    const dx=Math.cos(turn),dz=Math.sin(turn);
    const height=(u,v)=>map.height(x+dx*u-dz*v,z+dz*u+dx*v);
    const cut=(u,v)=>Math.abs(map.earth.sample(x+dx*u-dz*v,z+dz*u+dx*v))>.085;
    const floor=height(0,0),grade=(height(2,0)-height(-2,0))*.25;
    if(Math.abs(grade)>.3)continue;
    m.setOrigin(x,floor+.025,z,turn,grade);
    const area=map.rules.zones.reduce((best,q)=>Math.hypot(x-q.x,z-q.z)<Math.hypot(x-best.x,z-best.z)?q:best);
    for(const s of [-1,1]){
      const high=height(0,4*s)-floor;
      if(high<1.7||height(-1.65,4*s)-floor<1||height(1.65,4*s)-floor<1)continue;
      if([-1.75,0,1.75].some(u=>cut(u,2*s)||cut(u,3*s)||cut(u,4*s)))continue;
      const v=(u,k,depth=0)=>[u,high*k+.035,(1.97+1.94*k-depth)*s];
      const p=(...args)=>m.pos(...v(...args));
      const r=(serial+(s<0?5:0))%10;
      const wood=0x79604a,steel=0x494641,brass=0xb48852,rope=0x3e3326;
      // Suspended telephone cable and an insulated return.
      for(let j=0;j<2;j++){
        const u=j*2-1.88;
        m.beam(v(u,.81,.259),v(u+1,.739,.19),.022,rope);
        m.beam(v(u+1,.739,.19),v(u+2,.81,.259),.022,rope);
        m.beam(v(u-.098,.795,.25),v(u+.104,.795,.25),.045,brass);
      }
      if(r===3){
        for(const i of [-1,1]){
          const u=-.648+i*.435;
          m.beam(v(u,.007,.33),v(u,1.078,.289),.082,wood);
          for(const h of [.19,.84])m.beam(v(u,h,.37),v(u,h+.035,.37),.098,steel);
        }
        for(let j=0;j<9;j++){
          const k=.099+j*.113;
          m.beam(v(-1.118,k,.357),v(-.187,k,.357),.058,0xb39970);
        }
      }else if(r===8||r===1){
        // A wire-framed amber hurricane lamp hangs clear of the boards.
        const u=.807,k=.578;
        const [X,Y,Z]=v(u,k,.47);
        (m.lamps??=[]).push([...p(u,k,.62),6.5]);
        m.beam(v(u,.793,.17),[X,Y+.44,Z],.038,steel);
        m.beam([X,Y+.44,Z],[X,Y+.13,Z],.019,rope);
        m.cone(X,Y-.187,Z,.164,.145,.34,0xffc466,6);
        m.cone(X,Y-.266,Z,.195,.177,.089,steel,6);
        m.cone(X,Y+.13,Z,.21,.111,.133,0x695345,6);
        for(const i of [-1,1])m.beam([X+i*.101,Y-.203,Z-s*.113],[X+i*.11,Y+.168,Z-s*.108],.014,steel);
        m.box(X,Y-.027,Z-s*.155,.067,.218,.026,0xffefaf);
      }else if(r===4||r===0){
        // Use the closest real zone code. The UV orientation reverses with
        // the wall so lettering always reads left to right from the floor.
        const id=area.id,col=id%4,row=Math.floor(id/4),u=-.906;
        m.quad(p(u-.791,.386,.22),p(u+.791,.386,.22),p(u+.791,.655,.22),p(u-.791,.655,.22),0x352b26);
        (m.prints??=[]).push({first:m.xyz.length/3,u:(col*512+4)/2048,v:(516+row*256)/2048,R:(col*512+508)/2048,B:(764+row*256)/2048});
        m.quad(p(u+.752*s,.394,.242),p(u-.752*s,.394,.242),p(u-.752*s,.639,.242),p(u+.752*s,.639,.242),0xfff4da);
      }else if(r===5){
        // Torn three-panel canvas, including a sagging central fold.
        for(let i=0;i<3;i++){
          const a=.25+i*.474,b=a+.474;
          m.quad(p(a,i===1?.289:.371,.265),p(b,i===2?.341:.32,.286),
            p(b,.711,.194),p(a,.711,.223),[0x736a49,0x5f593d,0x897854][i]);
        }
        m.beam(v(.207,.717,.241),v(1.711,.717,.241),.045,wood);
      }
      if(r%3===1)for(let i=0;i<5;i++){
        const u=-1.71+i*.72;
        const y=height(u,4.68*s)-floor;
        m.tri(m.pos(u-.168,y-.39,4.68*s),m.pos(u+.11,y-.21,4.6*s),
          m.pos(u+.31,y+.48+.34*Math.cos(i*2.1),4.65*s),i%2?0xad874d:0x8e7f4e);
      }
    }
    if(serial%4===2&&!cut(0,0)){
      // Thin mirrored pools in the irregular gaps beside the walkway.
      for(const s of [-1,1]){
        const a=m.pos(-1.526,.069,s*1.273),b=m.pos(-.694,.078,s*1.635);
        const c=m.pos(.848,.078,s*1.421),d=m.pos(.276,.069,s*1.27);
        m.quad(a,b,c,d,0x526366);
        m.quad(m.pos(-.986,.08,s*1.35),m.pos(-.783,.084,s*1.415),m.pos(.38,.086,s*1.36),m.pos(-.393,.083,s*1.352),0x869490);
      }
    }
  }
}

function ashProps(map,t,Mesh,runs){
  const m=new Mesh(),rnd=saltRandom(6581+t.index*814);
  ashFittings(map,runs,m);
  for(let i=0;i<208;i++){
    const x=t.x-49+98*rnd(),z=t.z-49+98*rnd();
    if(map.roadDistance(x,z)<.44||map.cutDistance(x,z)<4.56)continue;
    const y=map.height(x,z);
    m.setOrigin(x,y,z,rnd()*6.28);
    if(i%5===0){m.cone(0,-.09,0,.13+rnd()*.23,.09,.17+rnd()*.13,0x796b55,4);continue;}
    const h=.17+rnd()*.58;
    if(i%3!==0){villageTufts(m,i,h);continue;}
    for(let j=-1;j<=1;j++){
      const u=j*.11;
      m.tri(m.pos(u-.1,-.09,0),m.pos(u+.09,-.08,.08),m.pos(u+j*.13+.07,h*(1-.18*j*j),0),[0xb5934e,0x7e723e,0x958447][j+1]);
    }
  }
  return m.pack();
}
export function ashTiles(map,Mesh){
  const tiles=Array.from({length:192},(_,i)=>({x:i%16*100-750,z:Math.floor(i/16)*100-550,blocks:[],trees:[]}));
  const runs=map.splitRuns();
  for(const b of [...map.blocks,...map.trees]){
    const index=Math.floor((b.x+800)/100)+16*Math.floor((b.z+600)/100);
    (b.type?tiles[index].blocks:tiles[index].trees).push(b);
  }
  for(const [i,t] of tiles.entries()){
    t.index=i;t.y=map.height(t.x,t.z);t.version=map.tileVersions[i];
    t.make=(fine,blocks=t.blocks,trees=t.trees,step=fine?1:2)=>{
      const m=new Mesh();
      for(const b of blocks){
        if(!b.parts)ashHouse(m,b,fine);
        else for(const part of b.parts)ashHouse(m,part,fine,true);
      }
      for(let j=0;j<trees.length;j+=step)ashTree(m,map,trees[j],fine===true);
      return m.pack();
    };
    t.coarse=t.make(false);
    if(runs[i].length)t.boards=fine=>ashTimbers(map,runs[i],Mesh,fine);
    t.understory=()=>ashProps(map,t,Mesh,runs[i]);
  }
  // Black telegraph poles, bowed lines and two observation balloons are
  // part of the skyline. Their silhouettes are built once, independent of LOD.
  const m=new Mesh();
  for(const side of [-1,1]){
    for(let j=0;j<15;j++){
      const x=side*(54+j*42),z=side*197,y=map.height(x,z);
      m.setOrigin(x,y,z);m.cone(0,-.55,0,.18,.113,8.67,0x4d3b30,6);
      for(const u of [7,7.81])m.box(0,u,0,.2,.19,3.5,0x4f392a);
      if(j===14)continue;
      const slope=map.height(x+42*side,z)-y;
      for(const v of [-1.46,1.46]){
        const p=t=>[t*42*side,7.9+slope*t-Math.sin(t*Math.PI)*1.23,v];
        for(let i=0;i<5;i++)m.beam(p(i*.2),p((i+1)*.2),.032,0x393536);
      }
    }
    const x=side*333,z=-side*335,y=map.height(x,z);
    m.setOrigin(x,y+106,z,.65);
    const at=(a,b)=>m.pos(18*Math.cos(a),6*Math.sin(a)*Math.cos(b),6*Math.sin(a)*Math.sin(b));
    for(let i=0;i<12;i++)for(let j=0;j<12;j++){
      const a=i*Math.PI/12,b=j*Math.PI/6;
      m.quad(at(a,b),at(a+.2618,b),at(a+.2618,b+.5236),at(a,b+.5236),i===4||i===8?0x563f34:0x9f885c,.85+.26*Math.cos(b));
    }
    m.box(0,-10,0,4,2,2.6,0x43392c,true);
    for(const s of [-1,1])m.beam([s*2,-10,0],[s*11,-3,0],.06,0x4c4337);
    m.beam([0,-11,0],[-3,-107,0],.067,0x453a34);
  }
  return {tiles,bridge:m.pack()};
}
