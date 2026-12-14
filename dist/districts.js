import {landmarks} from './landmarks.js';
 // District-specific architectural kits. All static pieces go through the shared
// instance batches. Covered routes use exactly the openings and heights in maps.js.
export function districts({T,root,level,geo,styles,put,block,beam,badge,glow,faces,random,pick,cable,plant,texture}){
 const alpine=level.id==='alpine',port=level.id==='port',market=level.id==='akari',coast=level.id==='solara';
 const {sin,cos,PI:pi}=Math,winter=0xe7eff9,dark=0x242e35,black=0x172328,steel=0x677982,
     ice=0xb9d4df,glass=0x2b454c,concrete=0x92999b,red=0xbf4129,wood=0x885536,brass=0xc68640;
 const anim=[];
 function shopWindow(face,u,v,w,h,tint,lit=false,trim=dark){
  const {part}=face;
  part(u,v,.048,w+.13,h+.13,.12,trim);
  part(u,v,.115,w,h,.034,tint,lit?'window':'glass');
  part(u,v+h*.24,.138,w-.021,h*.45,.021,lit?0xf4bd7e:0x526c7a,lit?'window':'glass');
  part(u,v+.04,.161,w,.054,.047,trim,'fine');
  const n=Math.ceil(w/1.18);
  for(let i=1;i<n;i++)part(u+w*(i/n-.5),v,.16,.061,h,.055,trim,'fine');
  part(u,v-h/2-.073,.11,w+.25,.114,.273,trim);
 }
 function sign(face,u,y,w,h,str,bg,fg='#f3efe3',offset=.297){
  face.part(u,y,offset-.084,w+.12,h+.12,.145,dark);
  face.text(u,y,offset,w,h,str,bg,fg);
 }
 function arch(face,u,y,r,depth,paint){
  const {part,at}=face;
  for(let side of [-1,1]){
   part(u+side*r,y/2,.01,.28,y,.23,paint,'stone');
   part(u+side*r,y,.092,.41,.17,.35,0xd9bb96);
   part(u+side*r,.177,.087,.41,.35,.35,0xcfb08a);
  }
  for(let k=0;k<20;k++){
   const arc=j=>at(u+r*cos(j*pi/20),y+r*sin(j*pi/20),.08);
   beam(arc(k),arc(k+1),.302,k%3?paint:0xd3af83,'stone','box',depth);
  }
 }
 function gallery(hall,id){
  const {main:b,open:o,wings,gap,alongX}=hall,{x,z,w,h,d}=b;
  const cap=o.bottom,facade=coast?(id?0xcd825c:0xe6c797):market?(id?0x606274:0x826954):port?(id?0x426376:0x647f8a):0xa49e96;
  const lintel=coast?0xb5936d:market?0x382c31:dark;
  const glowColor=market?(id?0x78c8ff:0xff8443):alpine?0xffcb87:0xffe4b4;
  const trim=coast?0x76503a:market?0x242531:port?0x31424a:0x594431;
  for(const side of wings){
   block(side.x,cap/2,side.z,side.w,cap,side.d,coast?0xd0ad88:market?0x4b4645:0xa1a4a3,coast?'stone':'plaster');
   block(side.x,.42,side.z,side.w+.119,.84,side.d+.119,coast?0xbc9b7a:market?dark:port?0x44545a:0x515f69,coast?'stone':'metal');
   block(side.x,.88,side.z,side.w+.134,.103,side.d+.134,coast?0xf0d1a5:market?0xa7211c:port?0xe0a13f:red);
  }
  block(x,(h+cap)/2,z,w,h-cap,d,facade,coast||market?'plaster':'metal');
  for(const [y,breadth,fh,color] of [[cap-.045,.34,.28,lintel],[h-.3,.32,.218,trim],[h-.066,.64,.24,coast?0x975c41:dark]])
    block(x,y,z,w+breadth,fh,d+breadth,color);
  if(alpine){
   block(x,h+.056,z,w+.69,.202,d+.69,winter);
   for(const k of [-1,1]){
    block(x+.32*w*k,h+.51,z,1.29,.93,1.88,0x616a6f);
    block(x+.32*w*k,h+1.01,z,1.37,.14,1.98,winter);
   }
  }
  if(port){
   for(let s of [-1,1])block(x+s*w*.25,h+.43,z,w*.548,.205,d+.74,0x48565c,'metal',[0,0,-s*.153]);
   for(let s of [-1,1])put('drum',x+s*2,h+.77,z,1.22,1.66,1.22,0x71767a);
  }
  if(market){
   const mast=alongX?x+2:x;
   put('rod',mast,h+1.35,z,.087,2.73,.087,dark);
   for(let l=0;l<4;l++)block(mast,h+1.9+l*.22,z,1.43-l*.14,.045,.05,dark);
   block(x-2,h+.675,z,2.6,1.35,2.87,0x4a545d);
   put('orb',mast,h+2.75,z,.133,.16,.145,0xff642c,'unlit');
  }
  faces(b,f=>{
   const {part,at,text,j,span:L}=f,entrance=alongX?j%2===1:j%2===0;
   const offset=alongX?(z-o.z)*sin(f.a):(o.x-x)*cos(f.a);
   const floors=Math.max(1,Math.floor((h-cap)/2.13)),height=(h-cap-.32)/floors;
   const count=Math.max(2,Math.floor(L/(coast?3.25:market?2.9:port?4.65:3.4))),P=(L-.66)/count;
   for(let row=0;row<floors;row++){
    const yy=cap+.07+height*(row+.5);
    if(port||alpine){
     part(0,yy,.051,L-.22,height-.14,.133,port?facade:wood);
     for(let k=0;k<L/.215-1;k++)part(-L/2+.22+k*.215,yy,.131,.033,height-.2,.033,port?0x344c58:0x483729,'fine');
    }
    for(let k=0;k<count;k++){
     const p=(k+.5-count/2)*P;
     if(coast){
      shopWindow(f,p,yy,1.01,Math.min(1.44,height*.61),0x253936,false,0x365e58);
      for(const s of [-1,1]){
       part(p+s*.88,yy,.137,.469,Math.min(1.55,height*.65),.117,0x3a5c56);
       for(let t=-4;t<=4;t++)part(p+s*.88,yy+t*.116,.198,.367,.034,.034,0x152a2a,'fine');
      }
      if((k+j+row)%3===0){
       part(p,yy-.69,.31,2.21,.158,.79,0xe6d1ac,'stone');
       part(p,yy-.065,.714,2.22,.061,.061,dark);
       for(let l=-5;l<=5;l++)part(p+l*.208,yy-.39,.72,.02,.624,.02,dark,'fine');
       plant(...at(p+.48,yy-.61,.49),.85);
      }
     }else{
      const lit=market?random()>.34:alpine&&random()>.47;
      shopWindow(f,p,yy,Math.min(P-.22,alpine?4:3.5),height*.57,lit?0xd7985c:glass,lit);
      if(lit)glow(...at(p,yy,.28),2.18,0xffb762,.19);
      if(market&&k===0){
       part(p,yy-.55,.38,1.09,.59,.5,0x878685);
       put('drum',...at(p-.19,yy-.55,.654),.44,.057,.44,0x414854,'fine',[pi/2,f.a,0]);
       for(let a=0;a<4;a++)part(p+.25,yy-.71+a*.1,.645,.37,.03,.032,0x434449,'fine');
      }
     }
    }
   }
   for(let s of [-1,1]){
    const u=(L/2-.118)*s;
    part(u,h*.5,.083,.223,h-.13,.213,coast?0xe3c6a0:trim,coast?'stone':'metal');
    if(!coast){
     part(u,.57,.1,.24,1.14,.228,port?0xe4ab47:alpine?red:0x85604f);
     for(let k=0;k<3;k++)part(u,.185+.31*k,.222,.24,.13,.035,port?dark:0xe4d3bf);
    }
   }
   const ranges=entrance?[[-L*.5,offset-gap/2],[offset+gap/2,L*.5]]:[[-L*.5,L*.5]];
   for(const [l,r] of ranges){
    const length=r-l,center=(l+r)*.5;
    if(length<1.9)continue;
    if(port||alpine){
     const fw=Math.min(4.98,length-.86);
     part(center,1.506,.067,fw,3.02,.13,0x324150);
     for(let k=0;k<20;k++)part(center,.083+k*.145,.14,fw-.21,.128,.067,alpine?0x605e5a:0x777e80);
     for(const s of [-1,1])part(center+s*(fw*.5-.045),1.54,.18,.149,3.08,.197,alpine?red:0xd6a547);
     part(center,3.08,.189,fw+.16,.26,.416,dark);
     if(fw>1.4)sign(f,center,1.913,Math.min(1.6,fw-.22),.465,alpine?'P I S T E':'CARGO','#213847');
     if(length>6.25)shopWindow(f,r-.75,1.81,.8,1.03,0x476272);
    }else if(market){
     const m=Math.max(1,Math.floor(length/2.41)),U=(length-.33)/m;
     for(let k=0;k<m;k++){
      const p=center+(k-(m-1)/2)*U;
      shopWindow(f,p,1.56,U-.21,1.86,id?0x3e8eaa:0xab5238,true);
      for(let l=-1;l<=1;l++){
       part(p+l*U*.27,2.41,.235,U*.269,.57,.05,id?0x244554:0x80281d);
       text(p+l*U*.27,2.44,.268,U*.221,.48,['小','路','亭'][l+1],'transparent','#feebc5','paint');
      }
     }
     sign(f,center,3.04,Math.min(length-.29,4.7),.66,id?'海 風 堂':'餃子 · 手打麺',id?'#116079':'#9f2e19');
     glow(...at(center,2.67,.37),4.33,glowColor,.35);
    }else{
     const n=Math.max(1,Math.floor(length/3.16));
     for(let i=0;i<n;i++){
      const p=l+(i+.5)*length/n,wd=Math.min(length/n-.54,2.38);
      part(p,1.18,.069,wd,2.36,.148,0x3a312a);
      for(let k=0;k<10;k++)part(p+(k-4.5)*wd*.096,1.13,.166,wd*.09,2.26,.079,i%2?0x3f5951:0x75503b);
      for(const v of [.39,1.75])part(p,v,.232,wd,.099,.074,dark);
      part(p,2.41,.121,wd+.23,.202,.42,0xd9c09a,'stone');
      for(let k=0;k<11;k++)part(p+(k-5)*(wd+.22)/11,2.82,.544,(wd+.22)/11+.002,.067,1.26,k%2?0xd8bd8a:id?0x894237:0x3b6e69,'metal',.361);
     }
    }
   }
   if(!entrance)return;
   const u=offset;
   if(coast){
    arch(f,u,1.81,gap*.5,.34,0xd3b690);
    for(let k=0;k<26;k++){
     const q=(k+.5)/26*2-1,top=1.81+gap*.5*Math.sqrt(1-q*q);
     if(top<cap)part(u+q*gap*.5,(top+cap)/2,.003,gap/26+.01,cap-top+.02,.18,facade,'plaster');
    }
    sign(f,u,4.04,2.15,.466,hall.sign||(id?'TELA':'MERCATO'),'#2e4946','#ffe7b1',.52);
   }else{
    for(let s of [-1,1]){
     part(u+s*gap*.5,cap*.5,.109,.232,cap,.28,trim);
     if(port||alpine)for(let k=0;k<8;k++)part(u+s*gap*.5,.3+k*.36,.27,.26,.183,.051,port?0xfbb638:0xd9492d);
    }
    const name=hall.sign||(alpine?(id?'SKI SERVICE':'▲  NORD  2480'):port?(id?'EAST   /   02':'WEST   /   01'):(id?'青  空  通  り':'灯  り  横  丁'));
    sign(f,u,cap+.131,Math.min(gap+.14,5.4),alpine?1.03:.75,name,alpine?'#9d301e':port?'#284151':id?'#165961':'#a82816','#fff2d2',.566);
    part(u,cap-.45,.335,gap*.82,.054,.144,glowColor,'unlit');
    glow(...at(u,cap-.46,.49),3.84,glowColor,.28);
   }
  });
  // Interior geometry uses passage-local coordinates, from entry to exit.
  const a=alongX?pi/2:0,len=alongX?w:d;
  const pos=(u,v,t)=>[o.x+u*cos(a)+t*sin(a),v,o.z-u*sin(a)+t*cos(a)];
  const item=(u,v,t,W,H,D,color,type='metal')=>block(...pos(u,v,t),W,H,D,color,type,a);
  item(0,cap-.068,0,gap,.14,len,coast?0x734e39:0x343f46);
  for(const s of [-1,1]){
   item(s*(gap*.5-.068),1.026,0,.054,.16,len,coast?0xb28e67:market?glowColor:alpine?red:0xe3a23d);
   item(s*(gap*.5-.11),.056,0,.16,.11,len,dark);
   item(s*(gap*.5-.52),.012,0,.089,.021,len,coast?0xaf936b:0xd9ba71);
   for(let j=0;j<3;j++)item(s*(gap*.5-.48-.151*j),cap-.258,0,.116,.121,len,coast?trim:j===1?0x8b412e:steel);
   for(const i of [-1,1]){
    const t=i*len*.249,u=s*(gap*.5-.086);
    item(u,2.024,t,.109,1.44,2.01,coast?0x684931:dark);
    badge(...pos(u-s*.075,2.024,t),1.893,1.31,a-s*pi/2,alpine?(i>0?'2480':'SLOPES'):market?(i>0?'茶房':'夜市'):coast?'SOLARA':i>0?'ATLAS':'PIER 04',i>0?'#295165':'#9d4735','#fff0cc','travel');
   }
  }
  for(let k=0;k<5;k++){
   const z=(k-2)*(len-.4)/4;
   item(0,cap-.303,z,gap,.242,.214,trim);
   for(const s of [-1,1])item(s*(gap*.5-.073),cap/2,z,.117,cap,.19,trim);
   if(k%2===1){
    if(market){
     for(let j=-1;j<=1;j++){
      const p=pos(j*.88,cap-.84,z);
      item(j*.88,cap-.52,z,.06,.48,.06,dark);
      put('dome',...p,.334,.502,.334,id?0x95eaff:0xff7333,'unlit');
      glow(...p,2.44,glowColor,.72);
     }
    }else{
     item(0,cap-.48,z,1.68,.182,.32,dark);
     item(0,cap-.58,z,1.46,.056,.235,glowColor,'unlit');
     glow(...pos(0,cap-.63,z),2.9,glowColor,.39);
    }
   }
  }
 }


 function lodge(b,id){
  const {x,z,w,h,d}=b,W=Math.min(w,d);
  const plank=pick([0x71402a,0x94593b,0x695043,0xa06642]),accent=id%3?red:0x2b5758;
  block(x,h/2,z,w,h,d,plank,'timber');
  block(x,1.51,z,w+.055,3.02,d+.055,0xb4aca1,'plaster');
  block(x,.392,z,w+.129,.82,d+.129,0x575d5e,'stone');
  block(x,3.04,z,w+.23,.128,d+.23,accent);
  const pitch=.32;
  for(const s of [-1,1]){
   const xx=x+s*w*.25,yy=h+w*.081;
   block(xx,yy,z,w*.55+.59,.29,d+1.22,0x443c37,'metal',[0,0,-s*pitch]);
   block(xx,yy+.176,z,w*.55+.68,.199,d+1.29,winter,'fine',[0,0,-s*pitch]);
   for(let t=0;t<Math.ceil(d/.59);t++){
    block(x+s*(w/2+.11),h-.298,z-d*.5+t*.59+.22,.628,.172,.141,0x513525,'fine',[0,0,-s*pitch]);
   }
  }
  put('rod',x,h+w*.165+.13,z,.29,d+1.55,.29,winter,'fine',[pi/2,0,0]);
  const chimney=h+w*.13;
  block(x+w*.24,chimney+.53,z+.4,.714,1.14,.81,0x564c46,'stone');
  block(x+w*.24,chimney+1.14,z+.4,.899,.17,.98,black);
  block(x+w*.24,chimney+1.26,z+.4,.956,.068,1.02,winter);
  faces(b,f=>{
   const {part,at,span:L,j}=f;
   if(j%2===0){
    for(let k=0;k<16;k++)part(0,h+w*.16*(k+.5)/16,.013,w*(1-(k+.5)/16),w*.0104,.165,plank);
   }
   for(let v=3.25;v<h;v+=.236)part(0,v,.04,L,.028,.063,0x513224,'fine');
   const count=Math.max(1,Math.floor(L/2.81));
   for(let u=0;u<count;u++){
    const t=(u-(count-1)*.5)*L/count;
    const lit=(id+j+u)%4<2;
    if(h>4.85)shopWindow(f,t,h-1.123,Math.min(L/count*.664,1.884),1.17,lit?0xd9914c:glass,lit);
    if(u===0&&j%2===0){
     part(t,1.335,.091,1.77,2.67,.161,black);
     part(t,1.277,.185,1.55,2.554,.071,accent);
     part(t,1.827,.233,1.253,.964,.05,0x273742,'glass');
     part(t,1.844,.265,.06,1,.034,steel);
     part(t-.45,1.019,.26,.31,.086,.107,0xc5c5ad);
     part(t,2.99,.406,2.373,.147,1.22,dark,'metal',.18);
     part(t,3.096,.406,2.44,.109,1.24,winter,'fine',.18);
     sign(f,t,2.588,1.388,.331,id%2?'LIFT  0'+(id%4+1):'LODGE   '+(10+id),'#8b301e');
    }else shopWindow(f,t,1.841,Math.min(L/count*.73,2.63),1.45,0x23353d);
   }
   for(const s of [-1,1])part((L/2-.132)*s,h/2,.104,.244,h,.212,0x403933);
   if(j%2===0){
    part(0,3.4,.401,L*.914,.17,.92,0x4c3629);
    part(0,3.51,.415,L*.92,.07,.94,winter);
    part(0,4.31,.85,L*.914,.089,.09,dark);
    const n=Math.floor(L/.211);
    for(let j=0;j<n;j++)part((j/(n-1)-.5)*L*.89,3.92,.862,.054,.91,.064,dark,'fine');
   }
   for(let l=0;l<11;l++){
    const u=(random()-.5)*L;
    put('bush',...at(u,.043,.05),.76+random()*.72,.154+random()*.283,.26+random()*.29,winter,'fine',random()*.45);
   }
   for(let k=0;k<7;k++){
    const y=h-.196+((j%2===0)?(1-Math.abs(k-3)/3)*w*.157:0);
    put('cone',...at((k-3)*L/7,y-.1,.44),.068,.234+random()*.51,.07,ice,'fine',[pi,0,0]);
   }
  });
 }
 function cabin(b,n){
  const {x,z,w,d,h}=b,paint=n===1?0xd8a344:0xc33923;
  put('bevel',x,h/2,z,w-.129,h-.08,d-.129,paint,'paint');
  block(x,.085,z,w-.15,.17,d-.154,black);
  for(const s of [-1,1])for(const k of [-1,1]){
   put('rod',x+s*(w/2-.26),.113,z+k*(d/2-.26),.27,.226,.27,steel);
  }
  block(x,h*.62,z,w,h*.497,d,black);
  block(x,.242,z,w-.014,.24,d-.015,black);
  block(x,h-.212,z,w+.044,.21,d+.048,paint);
  block(x,h-.069,z,w+.08,.15,d+.08,winter);
  faces(b,f=>{
   const {part,span:L,text}=f;
   part(0,.862,.013,L,.135,.057,0xf5ecd5);
   const N=L>3.8?4:3;
   for(let i=0;i<N;i++){
    const u=((i+.5)/N-.5)*L;
    part(u,h*.62,.013,L/N-.142,.924,.043,0x263d48,'glass');
    part(u,h*.712,.045,L/N-.143,.432,.037,0x466170,'glass');
    part(u,h*.61,.077,L/N-.141,.041,.021,0x617782);
   }
   for(let d of [-1,1])part(d*(L/2-.109),h/2,.066,.134,h-.065,.138,dark);
   part(0,.779,-.029,L-.08,.019,.096,steel);
   if(f.j%2){
    for(const s of [-1,1]){
     part(s*.645,1.277,.105,.041,2.004,.071,steel);
     part(s*.609,1.034,.15,.078,.265,.059,dark);
    }
    part(0,1.47,.101,.035,1.487,.065,dark);
    part(0,.234,.092,1.476,.068,.124,steel);
   }
   for(const s of [-1,1]){
    part(s*(L/2-.28),.531,-.016,.107,.157,.113,black);
    part(s*(L/2-.28),.531,.054,.087,.134,.015,0xe0b356);
   }
   text(0,.567,-.062,1.37,.326,'NORD    '+(n+7),'transparent','#f7eae1','paint');
  });
  block(x,h+.137,z,1.25,.246,1.45,steel);
  block(x,h+.31,z,1.38,.112,1.508,winter);
 }
 function snowpack(b,i){
  const {x,z,w,d,h}=b;
  const accent=i%2?0x34565e:0xb54b32;
  block(x,h/2,z,w,h-.05,d,0x686c6d);
  block(x,h-.045,z,w+.04,.151,d+.034,winter,'fine');
  faces(b,f=>{
   const {part,span:L,text}=f;
   const n=Math.max(2,Math.round(L/1.33));
   for(let l=0;l<n;l++){
    const u=((l+.5)/n-.5)*L;
    part(u,h*.48,.049,L/n-.05,h-.21,.094,accent,'paint');
    part(u,h*.48,.106,L/n-.18,h-.405,.031,0x6e797d);
    for(let k=-3;k<=3;k++)part(u,h*.48+k*.119,.13,L/n-.283,.033,.029,0x323b40,'fine');
    for(const s of [-1,1]){
     part(u+s*(L/n*.5-.143),h-.302,.129,.037,.037,.027,0xb4b7ab,'fine');
     part(u+s*(L/n*.5-.143),.241,.129,.039,.039,.029,dark,'fine');
    }
    if(l===0)part(u,h*.53,.144,.701,.391,.034,0x34383b);
    if(l===0)text(u,h*.53,.163,.669,.364,'NORD','#ddd8ca','#2b3b42','poster');
   }
   for(let s of [-1,1])part(s*(L/2-.08),h*.5,.02,.137,h-.2,.187,dark);
  });
 }
 function fir(x,z,h){
  const angle=random()*2*pi,green=pick([0x214340,0x23433a,0x3c5851,0x1d3835]);
  put('rod',x,h*.43,z,h*.036,h*.86,h*.036,0x40362e,'far');
  for(let k=0;k<7;k++){
   const w=h*(.464-k*.052),y=h*(.25+k*.102);
   put('cone',x,y,z,w,h*.393,w,green,'far',angle+k);
   put('cone',x,y+.055*h,z,w*.857,h*.338,w*.857,k%2?winter:0xcddae1,'far',angle+k+.084);
   if(k<5)for(let m=0;m<3;m++){
    const a=angle+k*2+m*2.094,t=w*.308;
    put('bush',x+t*cos(a),y-h*.076,z+t*sin(a),w*.363,h*.062,w*.299,0xd9e3e9,'far',[0,a,.18]);
   }
  }
 }
 function mountains(){
  // Wrapped ridged terrain. High slopes expose the underlying slate.
  const n=368,rings=31,xyz=[],idx=[],colors=[],height=[];
  const noise=Array.from({length:n},()=>random()-.5);
  const curve=(p,l)=>{
   const v=p*l,k=Math.floor(v),u=v-k;
   return noise[k%l]*(1-u)+noise[(k+1)%l]*u;
  };
  function peak(p,k){
   const t=p*2*pi,blend=Math.sin(k*pi);
   return -6+blend*(30+13*sin(t*4-.82)+8*cos(t*7-.46)+17*curve(p,25)+10*curve(p,56)+6*curve(p,154)+2*curve(p,279))+1.85*sin(t*54+k*11)*blend;
  }
  for(let l=0;l<rings;l++)for(let i=0;i<n;i++){
   const t=i/n,k=l/(rings-1),a=t*2*pi;
   const r=70+k*92+curve(t,25)*9;
   const h=peak(t+.001*l,k)+random()*1.34;
   xyz.push(cos(a)*r,h,sin(a)*r);height.push(h);
   const j=l*n+i,q=l*n+(i+1)%n;
   if(l<rings-1)idx.push(j,q,j+n,q,q+n,j+n);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setIndex(idx);g.computeVertexNormals();
  const norm=g.getAttribute('normal');
  for(let i=0;i<height.length;i++){
   const snow=height[i]>(7.5+random()*3)&&Math.abs(norm.getY(i))>.65+random()*.18-height[i]*.005;
   const tint=new T.Color(snow?0xe8f2fc:height[i]<7?0x53645d:0x505f6e).multiplyScalar(.74+random()*.27);
   colors.push(...tint.toArray());
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  root.add(new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true})));
  for(let k=0;k<215;k++){
   const a=random()*pi*2,r=49+random()*34;
   const x=cos(a)*r,z=sin(a)*r;
   if(Math.abs(x)>48||Math.abs(z)>56)fir(x,z,5+random()*10);
  }
 }
 function cableCars(){
  for(const x of [-51,51]){
   const z=1.61;
   put('rod',x,8.52,z,.77,17.04,.77,0x525c66,'far');
   block(x,16.59,z,1.34,.68,7.1,0x333f4b,'far');
   for(const s of [-1,1]){
    beam([x,12.1,z],[x,16.67,z+s*3],.31,steel,'far');
    for(let k=-3;k<=3;k++)put('rod',x+k*.46,17,z+s*2.61,.41,.298,.41,dark,'far',[pi/2,0,0]);
   }
  }
  const y=x=>x<-51?17.21+(-51-x)*19.79/54:x>51?17.21+(x-51)*18.79/54:
   17.21-1.08*(1-(x/51)**2);
  // Each cabin is two shared instance batches, for the outer frame and glass.
  const carKit=()=>{
   const g=new T.Group(),parts={metal:[],glass:[]},obj=new T.Object3D();
   function panel(x,y,z,w,h,d,c,roll=0,type='metal'){
    obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.rotation.set(0,0,roll);obj.updateMatrix();
    parts[type].push([obj.matrix.clone(),c]);
   }
   panel(0,-.03,0,.855,.226,.29,dark);
   panel(0,.15,0,.21,.412,.15,steel);
   panel(0,.267,0,.736,.128,.267,black);
   panel(.134,-.882,0,.165,1.62,.181,black,.17);
   panel(.039,-.839,.018,.085,1.524,.196,steel,.17);
   panel(.065,-1.54,0,.955,.256,.67,steel);
   for(const s of [-1,1]){
    panel(s*.486,-1.413,0,.118,.77,.117,dark,s*.89);
    panel(s*.72,-1.572,0,.34,.16,.308,black);
    panel(s*.269,-.009,.166,.125,.12,.045,0xe7a340);
    panel(s*.269,-.009,-.166,.125,.12,.045,0xe7a340);
   }
   panel(0,-1.718,0,2.757,.245,1.864,winter);
   panel(0,-1.836,0,2.735,.091,1.887,steel);
   panel(0,-2.414,0,2.666,1.147,1.805,0x1d333e,0,'glass');
   panel(0,-2.022,0,2.683,.31,1.826,0x4b6671,0,'glass');
   panel(0,-3.286,0,2.68,.78,1.832,0xc33925);
   panel(0,-3.682,0,2.493,.132,1.65,dark);
   panel(0,-3.742,0,2.161,.117,1.446,black);
   panel(0,-2.97,0,2.738,.093,1.858,winter);
   for(const s of [-1,1]){
    panel(s*1.318,-2.415,0,.094,1.163,.067,black);
    for(const q of [-1,1]){
     panel(q*1.289,-2.414,s*.855,.123,1.206,.139,dark);
     panel(q*.462,-2.744,s*.91,.079,1.852,.076,black);
     panel(q*.585,-3.319,s*.946,.089,.329,.047,winter,-.31);
     panel(q*1.08,-3.533,s*.918,.195,.066,.032,0xe3bb81);
     panel(s*1.337,-3.324,q*.512,.054,.183,.076,winter);
    }
    panel(0,-2.769,s*.922,.037,1.788,.077,black);
    panel(0,-2.896,s*.85,2.663,.095,.181,black);
    panel(0,-3.602,s*.956,.901,.075,.067,steel);
    panel(.12,-3.177,s*.966,.146,.053,.053,dark);
    for(let i=-2;i<=2;i++)panel(s*1.349,-3.323+i*.046,0,.027,.022,.578,dark);
   }
   for(const [key,list] of Object.entries(parts)){
    const mesh=new T.InstancedMesh(geo.bevel,styles[key],list.length);
    list.forEach(([mtx,col],i)=>{mesh.setMatrixAt(i,mtx);mesh.setColorAt(i,new T.Color(col));});
    mesh.computeBoundingSphere();g.add(mesh);
   }
   return g;
  };

  const car=carKit();
  for(const s of [-1,1]){
   for(let l=0;l<2;l++){
    const at=x=>[x,y(x)+l*.31,1.61+s*2.61];
    for(let k=0;k<36;k++)beam(at(-51+102*k/36),at(-51+102*(k+1)/36),.049,dark,'far');
    beam(at(-51),[-105,37,1.61+s*2.61],.05,dark,'far');
    beam(at(51),[105,36,1.61+s*2.61],.05,dark,'far');
   }
   for(let j=0;j<6;j++){
    const g=car.clone();root.add(g);
    anim.push(t=>{
     const x=((35.35*j+90.7+s*7+t*1.84)%212.1-106.05)*s-2.65;
     g.position.set(x,y(x),1.61+s*2.61);g.rotation.z=sin(t*1.82+j)*.019;
    });
   }
  }
 }
 function flurries(){
  const g=new T.BufferGeometry(),v=[];
  for(let i=0;i<14400;i++){
   const x=random()*94-47,z=random()*106-53;
   if(!level.galleries.some(({open:o})=>Math.abs(x-o.x)<o.w/2+2.9&&Math.abs(z-o.z)<o.d/2+.21))v.push(x,random()*14,z);
  }
  g.setAttribute('position',new T.Float32BufferAttribute(v,3));
  const elapsed={value:0};
  const material=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{elapsed},
   vertexShader:`uniform float elapsed; varying float opacity;
   void main(){
    float k=fract(float(gl_VertexID)*.618);
    vec3 p=position;p.y=mod(p.y-elapsed*(.57+.83*k),14.);
    p.x+=sin(k*14.+elapsed*1.24+p.z)*.33+p.y*.176;
    vec4 mv=modelViewMatrix*vec4(p,1.);
    opacity=(.39+.51*k)*smoothstep(.0,.36,p.y)*(1.-smoothstep(9.,34.,-mv.z));
    gl_Position=projectionMatrix*mv;gl_PointSize=clamp((11.+k*8.)/-mv.z,.76,5.);
   }`,
   fragmentShader:'varying float opacity;void main(){gl_FragColor=vec4(.98,.99,1.,opacity*(1.-smoothstep(.14,.5,length(gl_PointCoord-.5))));}'});
  const snow=new T.Points(g,material);snow.frustumCulled=false;root.add(snow);anim.push(t=>elapsed.value=t);
 }
 function perimeter(){
  mountains();cableCars();flurries();
  for(const b of level.solids.slice(0,4)){
   const {x,z,w,d,h}=b;
   block(x,h*.5,z,w,h,d,0x919c9e,'plaster');block(x,h-.14,z,w+.03,.246,d+.03,0x9f4e37);
   block(x,h+.07,z,w+.28,.19,d+.28,winter,'fine');
   const across=w>d,L=across?w:d;
   for(let t=-L*.5+.33;t<L*.5;t+=3.65){
    const a=across?x+t:x,c=across?z:z+t;
    block(a,h*.6,c,across?.23:2.12,h*1.2,across?2.12:.23,steel);
    block(a,h*1.20,c,across?.3:2.18,.073,across?2.18:.3,winter);
   }
   for(let y of [h+.35,h+.52])block(x,y,z,across?w:.052,.042,across?.052:d,dark);
  }
 }
 if(alpine){
  perimeter();let n=0;
  for(const b of level.solids){
   if(b.type==='building')lodge(b,++n);
   if(b.type==='snowpack')snowpack(b,n++);
   if(b.type==='cabin')cabin(b,n++%3);
  }
 }
 // A distinct silhouette at both ends of each district. All ground-level
 // pieces sit inside the matching solid, leaving the outer lanes walkable.
 function spire(b,index){
  const {x,z,h,w,d}=b;
  const paint=alpine?0xb3422c:market?0x283442:coast?0xdfc08d:0x537884;
  const accent=market?(index?0xf9ab68:0x67dbec):coast?0x428182:port?0xe1a53e:winter;
  const label=alpine?(index?'RESCUE   02':'OBS.   01'):coast?(index?'FARO':'PORTO'):port?(index?'PIER    8':'YARD    7'):(index?'映  画  館':'古  本  屋');
  block(x,h/2,z,w,h,d,paint,coast||market?'plaster':'metal');
  block(x,.42,z,w+.157,.84,d+.157,coast?0xb89367:dark,'stone');
  for(const v of [.88,3.85,h-.27,h])block(x,v,z,w+.36,v===h?.17:.23,d+.36,v===h?accent:coast?0xa76644:dark);
  faces(b,f=>{
   const {part,j,at}=f;
   for(const s of [-1,1]){
    part((w*.5-.17)*s,h*.49,.084,.227,h*.98,.18,coast?0xf1d9ac:dark);
    if(!coast)for(let t=0;t<6;t++)part(s*(w*.5-.17),.42+t*.32,.194,.22,.139,.058,accent);
   }
   if(coast){
    arch(f,0,1.9,1.43,.36,0xf9dfa6);
    part(0,1.28,.093,2.32,2.56,.177,0x69412e);
    for(let t=-5;t<=5;t++)part(t*.194,1.27,.21,.177,2.46,.09,0x345455,'timber');
    shopWindow(f,0,5.95,1.64,2.05,0x2a3b3e,false,0x3a6057);
    for(const side of [-1,1])part(side*1.31,5.95,.24,.86,2.06,.19,0x2a6967);
    sign(f,0,3.84,2.19,.63,label,'#285650','#fff3ce',.44);
    for(const k of [-1,1])plant(...at(1.91*k,3.98,.16),.72);
   }else{
    if(j%2===0){
     part(0,1.51,.058,3.18,3.04,.124,dark);
     for(let i=0;i<19;i++)part(0,.116+i*.147,.145,2.91,.14,.08,market?steel:alpine?0x96422d:0x50707b);
    }else{
     shopWindow(f,0,1.79,3.8,1.72,market?accent:0xc0ceb7,market||alpine);
     for(const k of [-1,1])part(k*1.74,1.71,.281,.18,1.65,.145,dark);
    }
    sign(f,0,3.4,3.18,.63,label,market?(index?'#a1441e':'#12506b'):alpine?'#782f2b':'#274054','#ffefcd',.38);
    if(market){
     part(0,6.08,.125,4.67,3.67,.247,dark);
     for(const t of [-1,1]){
      part(t*2.24,6.09,.261,.081,3.56,.077,accent,'unlit');
      part(0,6.06+1.71*t,.26,4.54,.079,.091,accent,'unlit');
     }
     f.text(0,6.08,.268,4.33,3.32,index?'銀 幕':'物 語','#1f3544','#ffedbd',index?'sunset':'poster');
     glow(...at(0,5.19,.42),6.3,accent,.47);
    }else{
     shopWindow(f,0,h-1.28,w-.77,1.24,alpine?0xffd89a:0x29454f,alpine);
     if(alpine)glow(...at(0,h-1.31,.31),3.14,0xffbe76,.25);
     if(port)for(let i=0;i<6;i++)part(0,4.19+i*.137,.095,w-.9,.072,.177,dark);
    }
   }
  });
  if(alpine){
   put('drum',x,h+.34,z,4.52,.67,4.52,steel);
   put('dome',x,h+.64,z,4.28,4.18,4.28,winter,'fine');
   for(let i=0;i<18;i++){
    const theta=i*Math.PI/9;
    const knot=j=>[x+2.16*cos(theta)*cos(j*pi/20),h+.62+2.1*sin(j*pi/20),z+2.16*sin(theta)*cos(j*pi/20)];
    for(let j=0;j<10;j++)beam(knot(j),knot(j+1),.04,0x8592a0,'fine');
   }
  }else if(coast){
   put('drum',x,h+.44,z,4.72,.83,4.72,0x9e6039);
   put('dome',x,h+.78,z,4.66,4.66,4.66,0x398486,'metal');
   put('rod',x,h+3.32,z,.113,.96,.113,brass);
   put('orb',x,h+3.77,z,.369,.38,.369,brass);
  }else{
   for(const s of [-1,1])for(const q of [-1,1]){
    beam([x+s*1.78,h,z+q*1.78],[x+s*.51,h+4.6,z+q*.51],.15,dark);
    beam([x+s*1.78,h,z+q*1.78],[x-s*.51,h+4.6,z+q*.51],.081,accent,'fine');
   }
   block(x,h+4.45,z,1.55,.232,1.55,dark);
   put('rod',x,h+5.82,z,.152,3.12,.152,steel);
   for(let k=0;k<4;k++)block(x,h+5+k*.45,z,2.7-k*.43,.095,.091,dark);
   put('orb',x,h+7.43,z,.284,.284,.284,0xff5427,'unlit');
   glow(x,h+7.43,z,2.74,0xff3314,.64);
  }
 }
 level.solids.filter(b=>b.type==='spire').forEach(spire);

 level.galleries.forEach(gallery);
 anim.push(landmarks({T,root,level,geo,styles,block,put,beam,badge,glow,cable}));
 return elapsed=>{for(const f of anim)f(elapsed);};
}

