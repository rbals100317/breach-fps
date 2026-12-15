import {saltRandom} from './saltwind.js';
import {coastFace} from './front-coast.js';
import {saltRemains} from './front-ruins.js';

export function mirageSurface(map,make,scale){
  const canvas=make(1600*scale,1200*scale),g=canvas.getContext('2d',{willReadFrequently:true}),rand=saltRandom(81585);
  const sand=make(1600,1200),s=sand.getContext('2d'),img=s.createImageData(1600,1200);
  // Wind-cut ripples stay locked to the ground even as it is excavated.
  const ripple=Array.from({length:1600},(_,i)=>Math.sin(i*.081)*2.3+Math.sin(i*.027)*3.4);
  for(let y=0,k=0;y<1200;y++){
    const offset=12*Math.cos(y*.023)+21*Math.sin(y*.009);
    for(let i=0;i<1600;i++,k+=4){
      const u=map.dir>0?i:1599-i;
      const ridge=(1+Math.sin((u+offset)*.048+y*.032))*.5;
      const wave=Math.cos(y*.62+u*.097+ripple[u]+offset*.12);
      const shade=16*ridge**2+4*wave+rand()*12+6*Math.sin(u*.008-.019*y);
      img.data[k]=188+shade;img.data[k+1]=145+shade;img.data[k+2]=92+shade*.94;img.data[k+3]=255;
    }
  }
  s.putImageData(img,0,0);g.drawImage(sand,0,0,canvas.width,canvas.height);
  g.scale(scale,scale);g.translate(800,600);
  const line=(r,w,col,dash=[],delta=0)=>{
    const t=delta*Math.sqrt(r.k),u=t*r.dz,v=-t*r.dx;
    g.beginPath();g.lineWidth=w;g.strokeStyle=col;g.setLineDash(dash);
    g.moveTo(r.x+u,r.z+v);g.lineTo(r.u+u,r.v+v);g.stroke();
  };
  const rect=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h);};
  for(const r of map.roads){
    line(r,r.width+9,'#b69061aa');line(r,r.width+5,'#ae8a61');
    line(r,r.width+2,'#796857');line(r,r.width,r.width>=27?'#696565':'#8d7965');
  }
  for(const r of map.roads){
    if(r.width>30){
      line(r,1.1,'#f2ecdcb8',[15,8]);
      for(const d of [-1,1]){
        line(r,.61,'#ecead4b3',[],d*15);
        for(let j=0;j<5;j++)rect(map.dir*(-698+j*4),-224+d*13,2.45*map.dir,-11*d,'#f4f0dbac');
      }
    }else{
      line(r,.51,r.width>18?'#efc767be':'#e1c99a94',[6,6]);
      for(const d of [-1,1]){
        line(r,.36,'#eadbbba3',[],d*(r.width/2-1.13));
        line(r,1.35,'#2018101f',[],d*r.width*.23);
        line(r,.64,'#e8cda921',[],d*(r.width*.23+2.24));
      }
    }
  }
  for(const b of map.blocks){
    rect(b.x-b.w*.59,b.z-b.d*.58,b.w*1.18,b.d*1.16,'#5f462959');
    rect(b.x-b.w*.47,b.z-b.d*.59,b.w,b.d*1.05,'#463c2e51');
  }
  for(const p of map.rules.zones){
    for(let k=0;k<12;k++){
      const a=k*Math.PI/6;
      g.save();g.translate(p.x,p.z);g.rotate(a);
      rect(40,-4,.55,8,'#faf6da7a');g.restore();
    }
  }
  for(let i=0;i<65540;i++){
    const x=rand()*1600-800,z=rand()*1200-600;
    rect(x,z,.26+rand()**3*7,.3+rand()*.83,rand()>.5?'#593f262a':'#ffe4b539');
  }
  return canvas;
}

export function mirageAtlas(make){
  const c=make(2048,2048),g=c.getContext('2d',{willReadFrequently:true}),rand=saltRandom(91051);
  const rect=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h);};
  const tags=['HQ  /  01','AIR  /  09','DEPOT','GATE 04','TERMINAL','BAZAAR','CONTROL','DUNE'];
  const paint=['#b5936a','#ccb187','#c57e52','#e1bb85','#c4bba1','#cd9965','#afaf9e','#d8ab72'];
  const accent=['#343e43','#315461','#9f532a','#994333','#2b6569','#704631','#94493b','#a66539'];
  for(let k=0;k<24;k++){
    const id=k%8,side=k>7,crate=k>15;
    g.save();g.translate(k%4*512,(k>>2)*256);
    rect(0,0,512,256,crate?accent[id]:paint[id]);
    if(crate){
      for(let x=12;x<510;x+=19){rect(x,9,7,238,'#00000043');rect(x+7,9,3,238,'#fff9ce44');}
      for(let u of [9,237])rect(0,u,512,9,'#27232386');
      rect(327,33,156,57,'#2c3437cd');
      g.fillStyle='#ecdba8';g.font='900 32px monospace';g.fillText('MR–0'+id,344,73);
    }else{
      for(let j=0;j<310;j++)rect(rand()*508,rand()*240,3+rand()*19,1+rand()*8,'#56371312');
      rect(0,0,512,19,'#564235');rect(0,19,512,12,'#443a333a');
      rect(0,215,512,41,accent[id]);rect(0,213,512,5,'#f4d8a4a1');
      const arched=id===5||id===7;
      for(let j=0;j<6;j++){
        const x=24+j*80;
        for(const y of [48,136]){
          if(y===136&&j<=1&&!side)continue;
          if(arched){
            g.beginPath();g.arc(x+25,y+16,25,Math.PI,2*Math.PI);g.fillStyle='#503524';g.fill();
          }
          rect(x-4,y-4,59,64,'#67472e');rect(x,y,51,56,'#26363a');rect(x+2,y+4,47,19,'#507078');
          rect(x+4,y+6,38,3,'#b6ccc479');rect(x+24,y,4,59,'#302b23');rect(x,y+23,51,5,'#171e20');
          rect(x-8,y+57,67,6,'#efd5ac');rect(x-7,y+63,66,6,'#55311659');
          if(arched)for(let u=0;u<6;u++)rect(x+u*9,y+8,2,46,'#8c6d4c');
          if((j+id)%4===1)rect(x+6,y+31,14,17,'#d49a4a');
        }
        rect(x+57,25,4,207,'#30261729');
      }
      if(!side){
        rect(19,120,145,136,'#333638');
        for(let i=0;i<14;i++)rect(23,134+i*8,137,6,'#776a54');
        rect(17,95,147,35,accent[id]);g.fillStyle='#fff4da';g.font='bold 20px monospace';g.fillText(tags[id],25,120,125);
      }
    }
    for(let i=0;i<530;i++)rect(rand()*509,rand()*250,rand()*9,1+rand()**6*50,i%2?'#180c0618':'#fff6db16');
    g.restore();
  }
  mirageStreets(g,rect,rand);
  return c;
}

// The last two rows of the shared atlas hold complete, region-specific walls.
// Keep each 512 x 256 cell independent so the software and GL paths can both
// sample the same wall in a single quad.
function mirageStreets(g,rect,rand){
  const sand=['#e4c689','#c88c59','#ded4b8','#daaa75','#a57750'];
  const band=['#306969','#913e30','#326177','#805136','#a67940'];
  for(let i=0;i<8;i++){
    g.save();g.translate(i%4*512,1536+256*(i>>2));
    g.beginPath();g.rect(0,0,512,256);g.clip();
    if(i<5){
      const c=band[i],base=sand[i];
      rect(0,0,512,256,base);rect(0,199,512,57,c);
      rect(0,20,512,8,'#38261673');rect(0,0,512,18,c);
      for(let j=0;j<32;j++){
        rect(j*16,7,9,7,'#ebd79e');rect(j*16,188,6,7,'#754c367a');
      }
      // Deep arcade shadows with a painted arch, wood shutters and lattice.
      const count=[3,4,3,5,4][i],step=482/count;
      for(let j=0;j<count;j++){
        const u=15+(j+.5)*step,w=step*.398;
        for(const [scale,color] of [[1,'#70452e'],[.935,'#efd699'],[.85,'#403931']]){
          const r=w*scale;
          g.beginPath();g.arc(u,152,r,Math.PI,2*Math.PI);
          g.lineTo(u+r,259);g.lineTo(u-r,259);g.closePath();g.fillStyle=color;g.fill();
        }
        const left=u-w*.8,span=w*1.6;
        const dark=(i+j)%3===1;
        rect(left,155,span,101,dark?'#3b6467':'#715848');
        rect(left,159,span,4,'#211b1a84');rect(u-2,153,4,108,'#2c2a29');
        for(let k=1;k<10;k++)rect(left+k*span/10,165,1.7,88,'#110e0c71');
        rect(left,198,span,6,'#29190770');
        rect(u-10,202,4,6,'#edc471');rect(u+6,202,4,6,'#edc471');
        rect(u-w*.71,32,w*1.42,50,'#62452f');
        rect(u-w*.61,36,w*1.22,41,'#2e3e41');
        for(let k=-2;k<=2;k++)rect(u+k*w*.21,37,3,42,c);
        rect(u-w*.79,82,w*1.58,6,'#ecd4ae');rect(u-w*.76,88,w*1.58,6,'#4b32284b');
      }
      rect(8,0,6,256,'#3a291c51');rect(494,0,5,256,'#3a291c51');
    }else{
      const air=i!==7,c=air?'#465762':'#9d4d32';
      rect(0,0,512,256,air?'#c9c7b8':'#dfc191');
      for(let k=0;k<52;k++){
        rect(k*10,0,3,256,'#3e34253d');rect(k*10+3,0,2,256,'#fff9eb54');
      }
      rect(0,21,512,19,c);rect(0,210,512,46,c);
      if(i===5){
        rect(39,45,434,211,'#323c3e');
        for(let j=0;j<4;j++){
          const x=46+j*105;
          rect(x,54,101,206,'#978f7d');
          for(let k=0;k<24;k++)rect(x,58+k*9,99,3,'#322f2e59');
          rect(x+8,88,84,28,'#2f3f47');rect(x+10,90,80,9,'#719297');
          rect(x+48,88,4,28,'#463930');rect(x,192,100,12,'#d8a54d');
        }
        rect(144,9,224,43,c);g.fillStyle='#f6eace';g.font='bold 30px monospace';g.fillText('HANGAR  09',164,41);
      }else{
        for(let j=0;j<5;j++){
          rect(23+j*96,61,77,60,'#313c44');rect(27+j*96,65,69,19,'#739098');
          rect(27+j*96,91,68,22,'#495c60');rect(59+j*96,63,4,55,'#162e36');
          rect(12+j*96,121,92,6,'#e0d4b6');
        }
        rect(34,146,96,110,'#3e4849');rect(41,155,82,107,'#626867');
        rect(173,149,273,49,c);g.fillStyle='#f3e9cc';g.font='bold 29px monospace';
        g.fillText(air?'AIR SERVICE':'PROCESS  04',191,183);
      }
    }
    for(let j=0;j<1100;j++)rect(512*rand(),255*rand(),1+rand()*6,1+rand()**6*59,j%3?'#30221915':'#fff7c417');
    g.restore();
  }
}


// Small changes in silhouette survive the switch to the cheaper distance mesh.
function marketRoof(m,b,fine){
  const {w,d,h,paint}=b;
  const chalk=0xd4b685,slate=0x4e6566;
  if(paint===0){
    const r=Math.min(w,d)*.242;
    m.cone(0,h,0,r*1.06,r*1.06,.7,0xa06e45,8,false);
    m.cone(0,h+.7,0,r,r*.79,.5*r,0x63918c,fine?12:7,false);
    m.cone(0,h+.7+r*.5,0,r*.79,r*.4,.295*r,0x769990,fine?12:7,false);
    m.cone(0,h+.7+r*.795,0,r*.4,0,.164*r,0xa5b5a0,fine?12:7,false);
  }else if(paint===1||paint===4){
    const x=(paint===1?.24:-.24)*w,z=.24*d,t=paint===4?2.2:3.45;
    m.box(x,h+t*.5,z,2.36,t,2.33,chalk);
    m.box(x,h+t+.55,z,2.3,1.14,2.27,0x5a4334);
    m.box(x,h+t+1.23,z,2.73,.28,2.7,0xe0c49b);
    if(fine)for(const s of [-1,1])for(const j of [-1,0,1]){
      m.box(x+1.15*s,h+t+.55,z+j*1.05,.13,1.13,.164,chalk);
      if(j===0)m.box(x,h+t+.55,z+1.14*s,.16,1.13,.13,chalk);
    }
  }else if(paint===2){
    m.box(-.15*w,h+.98,.13*d,w*.43,2.11,d*.39,0xd9c49f);
    m.box(-.15*w,h+2.1,.13*d,w*.46,.26,d*.435,0x95653d);
    if(fine){
      m.box(-.15*w,h+1.13,.33*d,w*.256,1.15,.15,slate);
      m.beam([w*.29,h,0],[w*.29,h+4.7,0],.054,0x47454a);
      m.beam([w*.29-1,h+4.4,0],[w*.29+1,h+4.4,0],.046,slate);
    }
  }else{
    m.cone(.22*w,h,-1.1,1.34,1.28,2.12,0x6a756e,fine?10:6);
    m.cone(.22*w,h+2.11,-1.1,1.29,1,.19,0x454e4d,fine?10:6);
    if(fine)m.box(-.12*w,h+.54,-.085*d,w*.313,1.19,d*.41,chalk);
  }
  if(fine)for(const side of [-1,1]){
    m.box(0,h+.39,side*d*.49,w,.56,.27,chalk);
    m.box(side*w*.49,h+.39,0,.27,.56,d,chalk);
  }
}

function marketAwning(m,b,a,u){
  const tint=[0x347775,0x9a4c33,0x466584,0xa35332,0x906531][b.paint];
  const y=b.h*.627,z=u+.021;
  const step=a*.82/13;
  for(let i=0;i<13;i++){
    const x=(i-6.5)*step,c=i%2?0xe1c690:tint;
    const v=m.pos(x,y-.59,z+1.47),p=m.pos(x+step,y-.59,z+1.47);
    m.quad(m.pos(x,y,z),m.pos(x+step,y,z),p,v,c,1.04);
    m.quad(v,p,m.pos(x+step,y-.83,z+1.45),m.pos(x,y-.83,z+1.45),c,.73);
  }
  for(const x of [-.39*a,0,.39*a])m.beam([x,y-1.13,z],[x,y-.61,z+1.43],.051,0x6b4730);
}

function mirageBuilding(m,b,fine){
  const {x,z,y,h,w,d,style,type,paint,area}=b;
  const ink=0x363e40,stone=0xc4a476,white=0xe8dbc2,rust=0x995339,slate=0x506269;
  const key=area<0?7:area;
  m.setOrigin(x,y,z);
  if(type==='rock'){
    m.cone(0,-2,0,w*.54,w*.41,h*.87+2,0x9c6f47,6);
    m.cone(.1,h*.863,0,w*.423,w*.28,h*.185,0xb28452,6);
    if(fine)m.cone(w*.38,-1,.11,d*.33,w*.26,h*.65+1,0x9e7756,6);
    return;
  }
  if(type==='wall'){
    if(style==='bund'){
      m.box(0,h*.21,0,w,h*.63,d,0xaf8457);
      m.box(0,h*.62,0,w*.77,h*.66,d*.94,0x997049);
      m.box(0,h*.939,0,w*.49,.231,d*.8,stone);
      if(fine)for(let k=-2;k<=2;k++)m.box(0,h*.42,d*k*.176,w*.87,h*.92,.18,0x826449);
    }else{
      m.box(0,h*.27,0,w,h*.58,d,0x887664);
      m.box(0,h*.705,0,w,h*.59,d*.64,0xc4b294);
      if(fine)for(let k=-3;k<=3;k++)m.box(k*w*.136,h*.816,0,w*.067,h*.157,d*.678,k%2?ink:0xe3b047);
    }
    return;
  }
  if(type==='silo'){
    const r=w*.47,n=fine?16:8;
    if(style==='tower'||style==='windtower'){
      m.box(0,h*.38,0,w*.67,h*.85,d*.67,style==='tower'?0xb6afa1:stone);
      m.box(0,h*.781,0,w*.86,.92,d*.87,ink);
      m.box(0,h*.879,0,w*.84,h*.163,d*.84,style==='tower'?0x415f66:0x6d523d);
      m.box(0,h*.97,0,w,.92,d,style==='tower'?white:0xc1986a);
      for(const s of [-1,1])for(const u of [-1,1]){
        m.box(s*w*.394,h*.87,u*d*.394,.55,h*.18,.54,stone);
        if(fine)m.box(s*w*.21,h*.879,u*d*.422,.15,h*.152,.22,white);
      }
      if(style==='tower'){
        m.cone(0,h,0,1.35,.91,.68,white,10);
        m.beam([0,h,0],[0,h+6,0],.146,ink);
        m.box(0,h+6,0,.44,.45,.44,0xff4c24);
        m.box(0,h+2.23,0,5.2,1.17,.48,0x5c6d70);
      }else{
        for(const s of [-1,1])for(const u of [-1,1])m.box(s*w*.41,h,u*d*.41,.48,2,.48,stone);
        m.box(0,h+.21,0,w*.56,.65,d*.56,0xb98754);
        for(let j=0;j<4;j++){
          m.setOrigin(x,y,z,j*Math.PI/2);
          const a=j%2?d:w,u=(j%2?w:d);
          m.box(0,.875*h,u*.423,a*.694,h*.125,.12,0x372e2a);
          m.box(0,.757*h,u*.354,a*.89,.37,1.31,0xb9814d);
          for(let i=-2;i<=2;i++)m.box(i*a*.115,.877*h,u*.443,.27,h*.15,.51,0xdabc89);
          if(fine){
            m.box(0,.525*h,u*.337,a*.342,h*.297,.13,0x925634);
            for(let i=-1;i<=1;i++)m.box(i*a*.106,.529*h,u*.345,.66,h*.247,.11,0x534236);
            for(const s of [-1,1])m.box(0,(.52+s*.149)*h,u*.351,a*.51,.26,.59,0xf0d6a6);
          }
        }
      }
    }else if(style==='derrick'||style==='flare'){
      m.box(0,1.01,0,w,2.36,d,slate);
      m.cone(0,0,0,r*.43,r*.334,h*.96,ink,n);
      for(let j=0;j<5;j++){
        const top=j*h*.19;
        m.cone(0,top,0,r*(.426-j*.018),r*(.406-j*.018),h*.175,j%2?0xad4c33:white,n);
        if(fine)m.cone(0,top+h*.173,0,r*.67,r*.67,.29,slate,n);
        for(const a of [-1,1])for(const k of [-1,1]){
          const p=r*(.94-.111*j),q=p-r*.111;
          m.beam([p*a,top,p*k],[q*a,top+h*.19,q*k],.146,ink);
          if(fine)m.beam([p*a,top,p*k],[-q*a,top+h*.19,q*k],.101,rust);
        }
      }
      m.cone(0,h*.92,0,1.5,1.4,h*.13,ink,n);m.cone(0,h*1.05,0,1.45,1.67,.34,0xff7e27,n);
    }else{
      m.cone(0,-2,0,r,r,2+h,0xc2b79d,n);m.cone(0,h,0,r*1.018,r*.3,.97,0xe4d8bb,n);
      for(let j=1;j<4;j++)m.cone(0,h*j/4,0,r+.06,r+.06,j===3?.86:.14,j===3?rust:slate,n,false);
      if(fine){
        for(const s of [-1,1])m.box(s*.41,h*.5,r+.167,.093,h+.5,.14,ink);
        for(let i=0;i<h/.57;i++)m.box(0,.57*i,r+.159,.872,.062,.078,ink);
      }
    }
    return;
  }
  const crate=type==='cargo';
  m.box(0,-1.38,0,w,2.79,d,0x907961);
  for(let j=0;j<4;j++){
    m.setOrigin(x,y,z,j*Math.PI/2);
    const a=j%2?d:w,u=(j%2?w:d)*.5;
    const facade=crate?16+paint:style==='old'?24+paint:style==='hangar'?(j%2?30:29):
      area===4&&j%2?31:key+(j%2?8:0);
    coastFace(m,facade,a,h,u,[1,.92,.76,.8][j]);
    if(fine&&!crate){
      m.box(0,h-.19,u,.98*a,.274,.422,0x9d8467);
      m.box(a*.431,h*.459,u+.12,.154,h*.94,.158,0x7a6650);
      if(style==='old'){
        if(j%2===0)marketAwning(m,b,a,u);
      }else if(style==='hangar'){
        for(const s of [-1,1])m.box(s*a*.456,h*.478,u+.035,.39,h*.96,.61,slate);
      }else if(j%2===0){
        m.box(-a*.314,h*.527,u+.687,a*.337,.183,1.58,style==='old'?0x835239:0x48606a);
        for(const side of [-1,1])m.beam([-a*.316+side*a*.143,h*.426,u],[-a*.316+side*a*.143,h*.53,u+1.37],.065,ink);
        m.box(.23*a,h*.542,u+.35,1.68,.81,.64,white);
        for(let v=0;v<6;v++)m.box(.23*a+(v-2.5)*.209,h*.543,u+.691,.082,.565,.051,ink);
      }
    }
  }
  m.setOrigin(x,y,z);
  m.box(0,h+.04,0,w+.13,.27,d+.13,crate?0x655546:0xc5ad87);
  if(crate)return;
  if(style==='old')marketRoof(m,b,fine);
  else if(style==='hangar'){
    for(const s of [-1,1])m.quad(m.pos(-w/2,h,s*d/2),m.pos(w/2,h,s*d/2),m.pos(w/2,h+2,0),m.pos(-w/2,h+2,0),0x8d948c,s<0?.91:1.05);
    for(const s of [-1,1]){
      m.tri(m.pos(s*w*.5,h,-d*.5),m.pos(s*w*.5,h,d*.5),m.pos(s*w*.5,h+2,0),slate);
      if(fine)for(let v=0;v<=12;v++){
        const at=(v/12-.5)*w;
        m.beam([at,h+.09,s*d*.5],[at,h+2.09,0],.083,ink);
      }
    }
    m.box(0,h+2,0,w+.33,.33,.67,slate);
  }else if(style==='control'||style==='gate'){
    m.box(0,h+1,0,w*.68,2.2,d*.65,slate);
    m.box(0,h+2.45,0,w*.74,1.81,d*.72,0x254452);
    m.box(0,h+3.46,0,w*.81,.39,d*.77,white);
    m.beam([w*.24,h,0],[w*.24,h+12,0],.176,ink);
    for(let j=0;j<4;j++)m.box(w*.24,h+7+j*1.2,0,.27,.45,.26,rust);
    m.box(w*.24,h+12,0,.48,.48,.48,0xff4a2d);
  }else if(fine){
    m.cone(.22*w,h,-1.1,1.34,1.28,2.12,0x6a756e,10);
    m.cone(.22*w,h+2.11,-1.1,1.29,1,.19,0x454e4d,10);
    m.box(-.12*w,h+.54,-.085*d,w*.313,1.19,d*.41,stone);
    m.beam([0,h,0],[0,h+4,0],.046,ink);
  }
}

function miragePalm(m,map,p,fine){
  const {x,z,h,tone}=p;
  m.setOrigin(x,map.height(x,z),z,tone*6);
  if(!p.palm){
    if(fine){
      for(let i=0;i<5;i++){
        const u=Math.sin(i*2.32)*h,v=Math.cos(i*2.32)*h;
        m.tri(m.pos(u*.19,0,v*.17),m.pos(u*.54,h*(1-i*.079),v*.56),m.pos(u*.74,0,v*.85),i%2?0x978050:0xb6a365);
      }
    }
    return;
  }
  m.cone(0,-.4,0,.31,.165,h+.4,0x71563c,fine?7:4);
  if(fine)for(let i=0;i<9;i++)m.cone(0,h*.11*i,0,.356-i*.018,.312-i*.018,.27,0x977550,6,false);
  for(let i=0;i<(fine?12:7);i++){
    const a=i*2.412,b=Math.cos(a),c=Math.sin(a),r=h*(.261+.087*Math.sin(i*.966));
    const A=m.pos(0,h,0),B=m.pos(r*.59*b-.38*c,h+.57,r*.59*c+.38*b),C=m.pos(r*.59*b+.38*c,h+.57,r*.59*c-.38*b);
    const D=m.pos(b*r,h-(i%3)*.53,c*r),color=[0x615e38,0x737a3d,0x50603b][i%3];
    m.tri(A,B,C,color,1.23);m.tri(B,C,D,color);
    if(fine){
      m.beam([0,h,0],[b*r*.56,h+.62,c*r*.56],.05,0x8e8d48);
      for(const s of [-1,1])for(let j=0;j<3;j++){
        const q=r*(.46+j*.151);
        m.tri(m.pos(b*q,h+.52-.17*j,c*q),m.pos(b*(q+.39)+s*c*.69,h-.17*j,c*(q+.39)-s*b*.69),
          m.pos(b*(q+.67),h+.39-.21*j,c*(q+.67)),color,.82+.21*j);
      }
    }
  }
}

function mirageVerge(map,t,Mesh){
  const m=new Mesh(),rand=saltRandom(33247+t.index);
  for(let i=0;i<105;i++){
    const x=t.x-50+rand()*100,z=t.z-50+rand()*100;
    if(map.roadDistance(x,z)<.5||map.blocked(x,z,.12))continue;
    const r=.051+rand()**2*.32;
    m.setOrigin(x,map.height(x,z),z,i);
    m.cone(0,-.05,0,r,.41*r,r*.62+.05,i%4?0xa57e54:0x796e54,4);
  }
  return m.pack();
}


// Build the escarpment outward from the actual rectangular map edge. Every
// strip sits entirely outside its side, including the four diagonal corners.
// First row shares the 10 m terrain knots. Use half as many beyond the apron.
function mirageRim(map,Mesh){
  const pieces=[];
  function knot(i){
    const k=i%560;
    const x=k<160?-800+10*k:k<280?800:k<440?800-10*(k-280):-800;
    const z=k<160?-600:k<280?-600+10*(k-160):k<440?600:600-10*(k-440);
    const edge=map.baseHeight(x*map.dir,z);
    const point=(r,y)=>[map.dir*x*(1+r/800),y,z*(1+r/800)];
    const a=k*Math.PI/280;
    // Wind-carved steps, a few narrow ravines and a broken limestone cap.
    const broad=.5+.5*Math.sin(a*11+Math.sin(a*7)*2.2);
    const seam=Math.sin(53*a+.8*Math.sin(23*a));
    const split=.5+.5*Math.sin(a*31+Math.sin(6*a));
    const broken=Math.max(0,Math.min(1,(split+.29*Math.sin(17*a)-.45)*3.4));
    const ledge=broken*broken*(3-2*broken);
    const crest=23+56*broad+Math.sin(17*a)*11-32*ledge;
    const r=158+26*Math.cos(13*a)+14*split+seam*9-13*ledge;
    const h=Math.max(19,crest+seam*6+3*Math.cos(107*a));
    const bench=4+h*(.53+.08*Math.sin(19*a));
    return [
      point(0,edge),point(37,8+9*split+4*seam),
      point(r-33,bench-4),point(r-18,bench),point(r-6,bench+.8),
      point(r-4,h*.83),point(r-2,h*.83+1.3),point(r,h),
      point(r+2,h+3.5),point(r+38,h+3+2*seam),
      point(r+134,11)
    ];
  }
  const palette=[0xcaa476,0xc19a69,0x916242,0xe1b882,0xb68a5f,0x784c33,0x9e684a,0xce9661,0xe9c58b,0xa47b55];
  for(let i=0;i<560;i+=20){
    const m=new Mesh();
    let left=knot(i);
    for(let j=i;j<i+20;j+=2){
      const right=knot(j+2),mid=knot(j+1)[0];
      const light=.96+.046*Math.cos(.86*j);
      m.tri(left[0],mid,left[1],palette[0],light);
      m.tri(mid,right[1],left[1],palette[0],light);
      m.tri(mid,right[0],right[1],palette[0],light);
      for(let row=1;row<palette.length;row++){
        const a=left[row],b=right[row],c=right[row+1],d=left[row+1];
        const nx=(b[1]-a[1])*(d[2]-a[2])-(b[2]-a[2])*(d[1]-a[1]);
        const ny=(b[2]-a[2])*(d[0]-a[0])-(b[0]-a[0])*(d[2]-a[2]);
        const nz=(b[0]-a[0])*(d[1]-a[1])-(b[1]-a[1])*(d[0]-a[0]);
        const shade=.8+map.dir*(.23*nx+.22*ny+.12*nz)/Math.max(1,Math.hypot(nx,ny,nz));
        m.quad(a,b,c,d,palette[row],shade*light);
      }
      left=right;
    }
    pieces.push(m.pack());
  }
  return pieces;
}

export function mirageTiles(map,Mesh){
  const tiles=Array.from({length:192},(_,i)=>({x:i%16*100-750,z:Math.floor(i/16)*100-550,blocks:[],trees:[]}));
  for(const b of [...map.blocks,...map.trees]){
    const t=tiles[Math.floor((b.x+800)/100)+16*Math.floor((b.z+600)/100)];
    (b.type?t.blocks:t.trees).push(b);
  }
  for(const [i,t] of tiles.entries()){
    t.index=i;t.y=map.height(t.x,t.z);t.version=map.tileVersions[i];
    t.make=(fine,blocks=t.blocks,trees=t.trees,step=fine?1:2)=>{
      const m=new Mesh();
      for(const b of blocks){
        if(b.parts)saltRemains(m,map,b,fine);
        else mirageBuilding(m,b,fine);
      }
      for(let j=0;j<trees.length;j+=step)miragePalm(m,map,trees[j],fine===true);
      return m.pack();
    };
    t.understory=()=>mirageVerge(map,t,Mesh);
    t.coarse=t.make(false);
  }
  const m=new Mesh();
  for(const s of [-1,1])for(let i=0;i<16;i++){
    const x=map.dir*(i*66-578),z=17*s,Y=map.height(x,z);
    if(map.blocked(x,z,.7))continue;
    m.setOrigin(x,Y,z);
    m.cone(0,-.35,0,.134,.083,8.6,0x575755,6);
    m.beam([0,8,0],[0,9,-s*3],.114,0x6c6966);
    m.box(0,8.97,-s*3,.55,.26,1.32,0x3a4142);
    m.box(0,8.819,-s*3,.41,.077,1.152,0xffedaa);
    (m.lamps??=[]).push([...m.pos(0,8.75,-s*3),22]);
  }
  // Elevated motorway signs are decorative and well above the driveable area.
  for(const [x,id] of [[-210,3],[51,4],[312,6]]){
    const X=x*map.dir;
    m.setOrigin(X,map.height(X,0),0,map.dir*Math.PI/2);
    for(const s of [-1,1]){
      m.box(s*15,5,0,.35,10.67,.41,0x454946);
      m.box(s*15,1,0,.91,2.86,.92,0xb6aa95);
      m.box(s*15,1.6,0,.96,.362,.99,0xf1b339);
    }
    m.box(0,9.63,0,30.6,.51,.68,0x625f54);
    m.box(0,8.62,0,16.18,3.35,.31,0xd5caaa);
    m.box(0,8.62,.19,15.92,3.12,.13,0x235b55);
    for(const s of [-1,1]){
      m.beam([s*5.13,7.76,.29],[s*5.13,9.41,.29],.123,0xf4eecc);
      for(const q of [-1,1])m.beam([s*5.13,9.41,.29],[s*5.13+q*.52,8.97,.29],.129,0xf4eecc);
    }
    for(let j=0;j<id;j++)m.box((j-(id-1)/2)*.7,8.62,.28,.38,1.17,.066,0xffdc7e);
  }
  const bridge=m.pack();bridge.rim=mirageRim(map,Mesh);
  return {tiles,bridge};
}
