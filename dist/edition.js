// Saltwind series: a distinctive enamel motif and silhouette per game
// prop. Relief, paint and inlays share the original indexed mesh.
export const saltEnamel={
 ar:[0x2c3b44,0xc19964,0x7fe0de],
 swift:[0x302d37,0xe47b42,0xffc780],
 sniper:[0x39493e,0x9da878,0xf8c777],
 nival:[0x344155,0xb1d8e6,0x68d8f7],
 forge:[0x393d38,0xe1a344,0xffca6a],
 pistol:[0x354454,0x94bdcc,0x61ede5],
 crown:[0x302f3c,0xd58a52,0xffd096]
};
export function saltEnamelRelief(art,key){
 const {box,profile,shell}=art,[base,foil,pearl]=saltEnamel[key];
 const dark=0x10171f,trim=0x626d71;
 for(const d of [-1,1]){
  const cut=(x,w,c,p)=>profile(p,w,c,d*x,.00046);
  const tile=(x,y,z,w,h,l,c,angle=0)=>box(d*x,y,z,w,h,l,c,[angle,0,0]);
  if(key==='ar'||key==='sniper'){
   // Split ridge with an inlaid wave. Its angular front end follows the
   // swept side contour instead of flattening the face into a rectangle.
   const end=key==='ar'?-.54:-.62;
   cut(.046,.012,base,[[-.318,.048],[end,.048],[end-.014,.027],[end+.023,.023],[-.37,.023],[-.354,.004],[-.317,.004]]);
   cut(.052,.004,foil,[[-.333,.041],[end,.041],[end+.013,.032],[-.387,.032],[-.366,.019],[-.351,.019]]);
   for(let j=0;j<(key==='ar'?5:8);j++){
    tile(.0545,.035,-.395-.026*j,.003,.016,.009,dark,.51);
    tile(.056,.04,-.394-.026*j,.002,.004,.006,j?trim:pearl,.51);
   }
   cut(.048,.008,base,[[-.017,.054],[-.265,.054],[-.293,.039],[-.282,.026],[-.237,.032],[-.223,.051],[-.101,.051],[-.079,.027],[-.017,.035]]);
   tile(.052,.055,-.144,.005,.005,.231,foil);
   for(let j=0;j<3;j++)tile(.053,.044,-.042-j*.009,.004,.01,.004,j?pearl:trim,-.33);
   tile(.046,.011,.103,.009,.004,.116,foil);
  }else if(key==='nival'){
   cut(.048,.011,base,[[-.367,.057],[-.72,.048],[-.702,.024],[-.52,.033],[-.495,.009],[-.451,.009],[-.401,.032]]);
   cut(.054,.004,foil,[[-.412,.048],[-.692,.044],[-.665,.035],[-.508,.04],[-.469,.018]]);
   for(let j=0;j<8;j++){
    tile(.056,.041,-.529-.021*j,.004,.013,.006,j%3?dark:trim,.64);
   }
   tile(.054,.04,-.214,.011,.014,.23,base);
   tile(.06,.041,-.24,.003,.004,.138,pearl);
   for(let j=0;j<3;j++)tile(.06,.04,-.121-j*.012,.003,.013,.006,foil,.31);
  }else if(key==='swift'){
   cut(.048,.013,base,[[-.014,.043],[-.131,.044],[-.16,.027],[-.112,.004],[-.091,-.026],[-.013,-.014]]);
   cut(.055,.007,foil,[[-.017,.032],[-.11,.032],[-.124,.023],[-.039,.019],[-.02,-.007]]);
   for(let j=0;j<5;j++)tile(.059,.02,-.047-.014*j,.004,.035,.007,j===4?pearl:dark,-.4);
   tile(.045,.052,-.212,.009,.008,.201,foil);
   tile(.049,.054,-.206,.004,.003,.079,pearl);
  }else if(key==='forge'){
   cut(.068,.011,base,[[-.013,.074],[-.355,.075],[-.381,.05],[-.331,.025],[-.245,.046],[-.07,.046],[-.04,.011],[-.014,.018]]);
   cut(.074,.005,foil,[[-.042,.063],[-.341,.064],[-.347,.048],[-.293,.047],[-.276,.053],[-.052,.052]]);
   for(let j=0;j<12;j++)tile(.077,.059,-.103-j*.021,.003,.016,.013,j===11?pearl:dark,.33);
   tile(.073,.046,-.162,.005,.006,.174,trim);
  }else if(key==='pistol'){
   cut(.035,.008,base,[[-.145,.035],[-.389,.036],[-.391,.022],[-.36,.012],[-.339,.029],[-.219,.028],[-.193,.002],[-.15,.001]]);
   tile(.039,.033,-.255,.003,.004,.217,foil);
   for(let j=0;j<5;j++)tile(.04,.017,-.154-.009*j,.004,.031,.005,j===4?pearl:trim,-.33);
   tile(.034,.001,-.278,.008,.004,.132,dark);
   tile(.017,.051,-.265,.006,.005,.136,base);
  }else{
   cut(.035,.009,base,[[-.315,.045],[-.485,.045],[-.485,.029],[-.452,.017],[-.427,.031],[-.318,.029]]);
   tile(.04,.04,-.411,.003,.005,.137,foil);
   tile(.041,.035,-.406,.003,.003,.106,pearl);
   for(let j=0;j<5;j++)tile(.041,.029,-.45-j*.007,.003,.013,.004,foil,-.38);
   for(let j=0;j<6;j++){
    const z=-.209-j*.013;
    tile(.063,-.008,z,.005,.034,.009,j===0?foil:base,.12);
    tile(.066,-.008,z,.003,.018,.003,trim);
   }
  }
 }
 if(key==='ar'||key==='sniper'||key==='nival'){
  const y=key==='nival'?.072:.051;
  for(let j=-3;j<=3;j++)box(0,y+.003,.117+j*.013,.039,.004,.005,j===-3?foil:trim);
 }
 if(key==='pistol'||key==='crown'){
  const crown=key==='crown',z=crown?-.23:-.255,y=crown?.063:.053;
  shell(0,y,z,.027,.006,.098,.002,base);
  for(let j=-3;j<=3;j++)box(0,y+.003,z+j*.012,.019,.002,.006,j===2?pearl:foil);
 }
}
// Continuous twill cuffs, layered edge binding and a fluorescent team
// tab. The dial face remains readable as the size of the sleeve changes.
export function saltCuff(art,section,side,radius){
 const {contour,box,link}=art;
 const base=0x253642,thread=0xa1adab,tape=0x56878c;
 contour([section(.29,1.018,.944,.65),section(.308,1.039,.963),
  section(.343,1.036,.97),section(.361,1.037,.958,.65)],base,20,.92);
 contour([section(.315,1.052,.979),section(.322,1.054,.98)],tape,20,.92);
 contour([section(.327,1.054,.981),section(.331,1.054,.981)],thread,20,.92);
 const z=radius*.449;
 for(const s of [-1,1]){
  box(s*.023,.324,z,.018,.046,.011,base,[0,.38*s,0]);
  box(s*.023,.323,z+.005,.012,.012,.005,0xbd975a,[0,.38*s,0]);
 }
 for(let j=0;j<12;j++){
  const a=Math.PI*j/6,b=a+.307;
  link([radius*.51*Math.cos(a),.342,radius*.486*Math.sin(a)],
       [radius*.51*Math.cos(b),.342,radius*.486*Math.sin(b)],.0015,.002,thread);
 }
 if(side<0){
  for(let k=0;k<4;k++)box((k-1.5)*.005,.105,z+.013,.003,.004,.001,k<3?0x53e2da:0xf1a837);
  box(0,.091,z+.013,.003,.006,.001,0xfcd782);
 }
}
