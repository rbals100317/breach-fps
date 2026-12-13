// Detailed landmarks on named solid footprints. Local +X is the vehicle's front.
// All geometry uses the environment's shared instance batches and sign atlas.
export function furnish({level,block,put,faces,beam,glow,badge}){
 const {sin,cos,PI:pi}=Math;
 const iron=0x313940,edge=0x78838b,black=0x1a2026,tire=0x28292c,glass=0x344657,
       rim=0xc1c4b5,amber=0xf3a529,winter=0xe6edf5,red=0xba3021;
 function utility(b){
  const {x,z,w,d,h,type}=b,snow=type==='snowcat';
  const paint=snow?0xc94828:0xe8dfcf,mark=snow?0xe9dbc0:0x256678;
  const X=w/2,Z=d/2,track=Z-.23,cab=X-1.29;
  const part=(u,v,k,W,H,D,c,t='paint',r=0,shape='bevel')=>put(shape,x+u,v,z+k,W,H,D,c,t,r);
  const cross=(u,v,k,W,H,D,c,t='fine',r=0)=>block(x+u,v,z+k,W,H,D,c,t,r);
  const member=(a,b,r,c,kind='box')=>beam([x+a[0],a[1],z+a[2]],[x+b[0],b[1],z+b[2]],r,c,'metal',kind);
  const disk=(u,v,k,diameter,width,c,t='metal')=>put('drum',x+u,v,z+k,diameter,width,diameter,c,t,[pi/2,0,0]);
  const Y=snow?.86:.73;
  part(0,.531,0,w-.27,.52,d-.49,black,'metal');
  part(0,Y+.12,0,w-.05,.408,d-.178,paint);
  if(snow){
   // Treads, snow shoes and rollers.
   for(const s of [-1,1]){
    cross(0,.427,s*track,w-.632,.702,.399,black);
    for(let j=-3;j<=3;j++){
     const u=j*(w-.88)/6;
     disk(u,.425,s*track,.795,.437,tire);
     disk(u,.425,s*(Z-.018),.538,.045,edge);
     disk(u,.425,s*(Z+.006),.416,.04,iron);
     disk(u,.425,s*(Z+.029),.182,.035,amber);
    }
    for(let i=-10;i<=10;i++){
     for(const v of [.063,.804])cross(i*(w-.67)/20,v,s*track,.126,.104,.48,0x454547);
    }
   }
   part(-.806,1.197,0,w-1.86,.504,d-.163,red);
   for(let j=-4;j<=4;j++)part(-.856,1.522,j*.221,w-2.06,.255,.176,j%2?0x3d5157:0x4d5a55);
   for(const u of [-1.87,-1.03,-.29])cross(u,1.65,0,.071,.044,d-.26,black);
   part(-.92,1.691,0,w-2.04,.077,d-.28,winter,'fine');
   for(const s of [-1,1]){
    for(const u of [-2.1,-1.3,-.54,.238]){
     cross(u,1.655,s*(Z-.122),.076,.657,.074,iron);
    }
    for(const v of [1.594,1.931])cross(-.913,v,s*(Z-.122),2.421,.068,.067,iron);
   }
  }else{
   // Broad sliding doors, side track and a raised stamped roof.
   part(-.905,(h+.82)*.5,0,w-1.903,h-.818,d-.09,paint);
   for(let i=-5;i<=5;i++)cross(-.945,h+.014,i*.212,w-2.41,.031,.061,0xb1ae9f);
   for(const s of [-1,1]){
    for(const u of [-X+1.05,X-.984]){
     disk(u,.469,s*(Z-.253),.938,.433,tire);
     disk(u,.469,s*(Z-.05),.833,.061,0x191c1e);
     disk(u,.469,s*(Z-.025),.587,.043,edge);
     disk(u,.469,s*(Z-.004),.46,.037,iron);
     disk(u,.469,s*(Z+.01),.226,.051,rim);
     for(let q=0;q<8;q++)disk(u+.165*cos(q*pi/4),.469+.165*sin(q*pi/4),s*(Z+.02),.053,.037,rim);
     for(let j=0;j<12;j++){
      const pt=k=>[u+.524*cos(k*pi/12),.465+.524*sin(k*pi/12),s*(Z-.035)];
      member(pt(j),pt(j+1),.079,0x514f48);
     }
     for(let j=0;j<36;j++)cross(u+.456*cos(j*pi/18),.469+.456*sin(j*pi/18),s*(Z-.249),.028,.065,.453,0x303237,'fine',[0,0,j*pi/18]);
    }
    for(const u of [-1.97,.237])cross(u,1.57,s*(Z-.036),.024,1.335,.027,iron);
    cross(-.885,2.235,s*(Z-.036),2.236,.023,.031,iron);
    cross(-.875,1.311,s*(Z-.031),2.241,.035,.041,iron);
    cross(-1.39,1.203,s*(Z-.022),1.95,.044,.041,edge);
    part(.028,1.579,s*(Z-.031),.253,.095,.071,iron);
    part(-.041,1.582,s*(Z-.002),.163,.052,.044,rim);
    badge(x-1,1.836,z+s*(Z-.021),1.63,.573,s===1?0:pi,'ATLAS    /    07','#285565','#f2e7c4');
   }
   for(const k of [-1,1]){
    const t=k*(Z*.445);
    part(-X+.035,1.569,t,.136,1.485,Z-.206,0xc1bdac);
    part(-X-.041,1.801,t,.035,.693,Z-.333,black,'metal');
    part(-X-.061,1.801,t,.022,.587,Z-.468,glass,'glass');
    part(-X-.025,1.014,k*(Z-.155),.058,.495,.145,red);
    part(-X-.061,1.13,k*(Z-.155),.018,.135,.144,amber);
   }
   cross(-X-.024,1.531,0,.029,1.487,.045,black);
  }
  const base=snow?1.294:1.219,roof=h-.087,hh=roof-base;
  part(cab,base-.145,0,1.63,.603,d-.121,paint);
  part(cab-.13,base+hh*.5,0,1.345,hh,d-.253,black,'metal');
  part(cab-.149,roof,0,1.59,.154,d-.129,snow?winter:paint);
  for(const s of [-1,1]){
   const side=s*(Z-.091);
   part(cab-.132,base+hh*.5,side,1.227,hh-.105,.057,glass,'glass');
   cross(cab-.526,base+hh*.5,side+s*.036,.051,hh-.087,.036,iron);
   cross(cab-.808,(roof+.94)*.5,side+s*.035,.129,roof-.94,.119,paint,'paint');
   cross(cab-.179,base,side+s*.045,1.265,.053,.05,iron);
   part(cab-.553,base-.118,side+s*.052,.23,.071,.076,iron);
   member([cab+.359,base+.081,side],[cab+.462,base+.281,s*Z],.055,iron,'rod');
   part(cab+.476,base+.31,s*(Z+.03),.164,.315,.154,iron);
   part(cab+.393,base+.314,s*(Z+.03),.022,.272,.129,glass,'glass');
   cross(0,Y+.391,s*(Z-.048),w-.146,.118,.047,mark,'paint');
   cross(-.734,Y+.292,s*(Z-.036),w-1.788,.032,.059,amber);
   member([cab+.451,roof-.03,side],[cab+.863,base,side],.108,paint);
  }
  const slope=Math.atan2(.409,hh),depth=Math.hypot(.409,hh);
  part(cab+.64,base+hh*.5,0,.081,depth,d-.27,glass,'glass',[0,0,slope]);
  cross(cab+.705,base+hh*.5,0,.027,depth,.051,iron,'fine',[0,0,slope]);
  for(let s of [-1,1])member([cab+.859,base+.107,.577*s],[cab+.765,base+.264,.577*s+.715],.039,black);
  part(X-.24,base-.186,0,.425,.402,d-.161,paint);
  part(X-.056,.87,0,.135,.455,d-.196,black,'metal');
  for(let q=0;q<4;q++)cross(X+.016,.749+q*.075,0,.026,.029,d*.429,edge);
  for(const s of [-1,1]){
   part(X+.021,.943,s*Z*.724,.072,.233,.47,0xe3ddba,'glass');
   part(X+.063,.946,s*Z*.86,.026,.224,.084,amber);
   part(s*(X-.041),.512,0,.183,.264,d-.076,iron);
   part(s*(X+.048),.525,0,.026,.193,.655,rim);
   badge(x+s*(X+.066),.526,z,.57,.142,s*pi/2,snow?'NORD  16':'AT  0689','#d6d4bd','#192636','paint');
  }
  if(snow){
   for(const s of [-1,1]){
    cross(cab-.11,h+.038,s*.705,.21,.121,.19,iron);
    part(cab-.11,h+.129,s*.705,.19,.145,.19,amber,'unlit',0,'rod');
   }
  }
 }
 function market(b){
  const {x,z,w,d,h}=b;
  const varnish=0x915631;
  block(x,h*.44,z,w,h*.88,d,0x704329,'wood');
  const plank=h*.837/7;
  faces(b,({part,span:L,text,j,at})=>{
   for(let i=0;i<7;i++)part(0,.075+(i+.5)*plank,.017,L-.041,plank-.016,.051,[0xa67853,0xa16e44,0x895934][i%3],'timber');
   for(let s of [-1,1]){
    part(s*(L*.5-.122),h*.46,.059,.158,h*.92,.113,varnish,'wood');
    for(const yy of [.18,h*.728])beam(at(s*(L*.5-.122),yy,.094),at(s*(L*.5-.122),yy,.125),.041,0x473c34,'fine','rod');
   }
   part(0,h*.86,.039,L-.15,.175,.108,0x395449);
   part(0,.131,.053,L,.209,.119,0x684326,'timber');
   if(j%2===0)text(0,h*.593,.062,1.57,.46,'LIMONI','#e3bd6c','#305049','fruit');
   else text(.03,h*.553,.061,.866,.467,'SOLARA','#b64a31','#ffebca','fruit');
  });
  const nx=4,nz=4,W=w/nx,D=d/nz,base=h*.885;
  for(let i=0;i<nx;i++)for(let k=0;k<nz;k++){
   const u=x-w/2+(i+.5)*W,v=z-d/2+(k+.5)*D;
   const citrus=[0xe89020,0xd04121,0xc8ba46,0x9fa438][(i+2*k)%4];
   block(u,base-.005,v,W-.033,.079,D-.031,0x694224,'timber');
   for(const s of [-1,1]){
    block(u+W*.468*s,base+.072,v,.036,.185,D-.035,0x996b3b,'timber');
    block(u,base+.072,v+D*.47*s,W-.033,.185,.04,0xc89b60,'timber');
   }
   for(let j=0;j<12;j++){
    const a=u+(j%4-1.5)*W*.206,b=v+(Math.floor(j/4)-1)*D*.269,height=base+.116+.012*sin(i*4+j*1.29);
    put('orb',a,height,b,.185,.186,.184,citrus,'fine');
    if(j%3===1)put('bush',a+.032,height+.093,b,.103,.024,.047,0x51652e,'fine',[.13,j,-.63]);
   }
  }
 }
 function vending(b){
  const {x,z,w,d,h}=b;
  block(x,h*.5,z,w-.152,h-.089,d-.092,0x263039);
  for(let s of [-1,1])put('bevel',x+w*s*.25,h*.504,z,w/2-.021,h-.035,d,s===1?0xbe3426:0x315570,'paint');
  faces(b,({span:L,part,text,at,j,a})=>{
   if(j%2){
    part(0,.981,.028,L-.178,1.719,.068,iron);
    text(0,1.13,.07,L-.225,1.202,j===1?'赤い月':'冷たいお茶',j===1?'#ba322d':'#193d60','#ffefbe','nightAd');
    for(let t=0;t<5;t++)part(0,.271+t*.042,.061,L-.34,.023,.037,black);
    return;
   }
   for(let s of [-1,1]){
    const u=L*s*.25,unit=L*.5;
    part(u,1.482,.024,unit-.123,.954,.05,0xc5d3d8,'unlit');
    part(u,1.912,.059,unit-.194,.048,.072,0xfcf8da,'unlit');
    for(let r=0;r<3;r++){
     const y=1.207+r*.281;
     part(u,y-.127,.08,unit-.133,.059,.127,0x3b485c);
     for(let k=-3;k<=3;k++){
      const p=u+k*.128,c=[0xb63223,0x2c5d87,0x3b915b,0xcb992a][(k+r+3)%4];
      put('rod',...at(p,y,.077),.091,.178,.095,c,'metal');
      put('rod',...at(p,y+.095,.077),.071,.017,.071,rim);
      part(p,y+.014,.124,.065,.032,.014,0xe8e2bb,'unlit',.1);
      part(p,y-.133,.152,.058,.019,.016,k%3?0x60c5ff:0xff8a4d,'unlit');
     }
    }
    part(u,.336,.012,unit-.267,.29,.095,black);
    part(u,.324,.068,unit-.364,.176,.034,0x374350);
    part(u,.233,.101,unit-.289,.049,.101,iron);
    part(u+.297,.761,.027,.394,.342,.081,iron);
    part(u+.297,.821,.072,.256,.117,.022,0x101924);
    part(u+.297,.823,.087,.18,.032,.013,0x6cdbbb,'unlit');
    for(let q=-1;q<=1;q++)part(u+.288+q*.071,.679,.071,.042,.044,.015,q===1?red:rim);
    text(u-.196,.716,.013,.525,.281,'冷　茶','#e3e8dc','#a13321');
    text(u,2.03,.017,unit-.17,.129,'AKARI    24H','transparent','#d7f2ff','paint');
    glow(...at(u,1.88,.178),2.054,0x9bccff,.35);
   }
  });
 }
 for(const b of level.solids){
  if(b.type==='van'||b.type==='snowcat')utility(b);
  else if(b.type==='market')market(b);
  else if(b.type==='vend')vending(b);
 }
}
