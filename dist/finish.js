// Decorative shells for the seven original BREACH display models.
// All facets go into the model's static batch before contact shading.
// Coordinates here are local art coordinates, shared by both hand layouts.
export function detailPass(art,key){
 const {box,profile,link,shell}=art;
 const graphite=0x202428,coated=0x384046,titanium=0x929ca3,shadow=0x121619;
 const [base,paint,foil]={
  ar:[0x514737,0x89744e,0xe4b761],
  sniper:[0x414d36,0x697857,0xbec282],
  swift:[0x353637,0xa04a29,0xffad60],
  nival:[0x43536a,0x899dab,0xc4e3ed],
  forge:[0x565744,0x87835f,0xf4ae3a],
  crown:[0x353b48,0x664536,0xc89255],
  pistol:[0x37424e,0x747f89,0xb8cdd7]
 }[key];
 const long=key==='sniper';
 function layer(side,x,y,z,points,colour,width=.004){
  profile(points.map(([u,v])=>[z+u,y+v]),width,colour,x*side,.00061);
 }
 function badge(side,x,y,z,count){
  for(let i=0;i<count;i++)box(x*side,y,z-.009*i,.003,.012,.0045,i?foil:titanium,[-.47,0,0]);
 }
 function cap(side,x,y,z){
  link([side*(x-.005),y,z],[side*x,y,z],.011,.011,shadow);
  link([side*(x-.002),y,z],[side*(x+.001),y,z],.0066,.0066,titanium);
  box(side*(x+.001),y,z,.001,.0017,.0051,graphite,[-.5,0,0]);
 }
 for(const s of [-1,1]){
  if(key==='ar'||long){
   // A cut-away cheek panel and a stepped, asymmetric rear silhouette.
   layer(s,.041,-.006,.014,[[0,.011],[.176,.011],[.18,-.099],[.161,-.09],[.14,-.045],[.071,-.039],[.019,-.014]],base,.011);
   layer(s,.047,-.007,.019,[[0,.005],[.144,.005],[.126,-.025],[.059,-.023],[.015,-.011]],graphite);
   layer(s,.049,-.008,.03,[[0,.001],[.111,.001],[.098,-.016],[.046,-.015]],coated);
   for(let k=0;k<6;k++)box(s*.051,-.017,.082+k*.008,.003,.011,.003,shadow,[.42,0,0]);
   layer(s,.046,.012,.026,[[0,.019],[.106,.027],[.146,.022],[.16,.003],[.012,-.004]],paint,.007);
   box(.05*s,.022,.105,.002,.0023,.104,base,[-.052,0,0]);
   cap(s,.051,.02,.042);cap(s,.051,.019,.163);
   // A split inset and a bright edge on the side facing the camera.
   layer(s,.048,-.017,-.12,[[.047,.013],[-.167,.013],[-.199,-.003],[-.169,-.021],[.028,-.021]],base,.009);
   layer(s,.053,-.016,-.12,[[.021,.009],[-.138,.009],[-.156,-.005],[-.126,-.013],[.007,-.013]],coated);
   box(.056*s,-.016,-.164,.002,.003,.097,shadow);
   cap(s,.058,-.018,-.245);badge(s,.056,-.016,-.107,3);
   cap(s,.053,.043,-.076);cap(s,.053,.043,-.237);
   const last=long?-.62:-.54;
   layer(s,.046,-.022,last,[[0,.014],[.157,.014],[.177,0],[.151,-.011],[.008,-.011]],base,.008);
   for(let k=0;k<7;k++)box(s*.051,-.02,last+.013+k*.021,.004,.014,.013,graphite,[.23,0,0]);
   box(s*.051,-.032,last+.078,.003,.0026,.14,paint);
   layer(s,.046,.038,-.34,[[.022,.014],[-.022,.012],[-.006,-.042],[.013,-.042]],paint,.009);
   for(let k=0;k<4;k++)box(s*.052,.04-k*.009,-.341,.003,.003,.022,graphite);
  }else if(key==='swift'){
   layer(s,.052,-.029,-.141,[[.018,.021],[-.183,.021],[-.159,-.019],[.04,-.014]],base,.012);
   box(.058*s,-.024,-.214,.004,.009,.164,paint);
   for(let i=0;i<6;i++)box(s*.0596,-.032,-.164-i*.019,.004,.019,.009,graphite,[.3,0,0]);
   cap(s,.056,.017,-.159);badge(s,.054,.014,-.286,3);
   for(let j=0;j<6;j++)box(s*.052,.021,-.367-j*.019,.006,.014,.009,coated,[.24,0,0]);
   layer(s,.034,-.024,.092,[[.016,.046],[.043,.051],[.045,-.048],[.023,-.032]],graphite,.009);
   badge(s,.04,-.022,.131,2);
  }else if(key==='forge'){
   layer(s,.062,-.045,-.21,[[.098,.026],[-.112,.026],[-.153,-.006],[-.123,-.028],[.076,-.028]],base,.009);
   layer(s,.067,-.046,-.221,[[.096,.019],[-.089,.019],[-.11,-.014],[.057,-.014]],graphite);
   for(let i=0;i<7;i++)box(s*.069,-.044,-.16-i*.021,.004,.019,.013,i===6?foil:coated,[-.33,0,0]);
   layer(s,.052,.003,.048,[[0,.031],[.107,.029],[.135,0],[.104,-.026],[0,-.024]],paint,.008);
   for(let i=0;i<6;i++)box(s*.057,.008,.071+i*.013,.004,.032,.006,graphite,[.27,0,0]);
   box(s*.058,-.016,.105,.003,.004,.089,foil);
   cap(s,.06,-.004,.155);cap(s,.072,-.043,-.118);
  }else if(key==='nival'){
   layer(s,.05,-.037,-.188,[[.136,.016],[-.136,.016],[-.118,-.017],[.098,-.019]],base,.009);
   layer(s,.055,-.037,-.186,[[.088,.007],[-.094,.007],[-.079,-.009],[.073,-.009]],graphite);
   for(let i=0;i<9;i++)box(s*.057,-.037,-.126-i*.016,.002,.009,.008,i===8?foil:coated,[.24,0,0]);
   cap(s,.059,-.038,-.09);cap(s,.059,-.038,-.295);
   badge(s,.053,.013,-.284,3);
   layer(s,.037,-.02,.075,[[.008,.023],[.112,.021],[.131,-.057],[.096,-.047]],base,.011);
   box(s*.043,-.016,.155,.004,.014,.049,graphite);
   badge(s,.044,-.016,.169,3);
  }else if(key==='pistol'){
   layer(s,.036,-.031,-.265,[[.084,.018],[-.125,.015],[-.091,-.017],[.075,-.017]],base,.008);
   box(s*.041,-.033,-.285,.003,.012,.144,graphite);
   for(let j=0;j<6;j++)box(s*.041,-.033,-.245-j*.016,.003,.009,.008,paint,[.34,0,0]);
   badge(s,.035,.018,-.33,2);
   for(let k=0;k<8;k++)box(s*.034,.014,-.158-k*.006,.003,.029,.003,graphite,[.27,0,0]);
   cap(s,.042,-.033,-.211);
  }else{
   layer(s,.034,-.021,-.387,[[.066,.022],[-.084,.022],[-.066,-.014],[.063,-.014]],base,.008);
   box(.038*s,-.015,-.395,.003,.012,.138,graphite);
   for(let i=0;i<6;i++)box(.04*s,-.015,-.362-i*.015,.003,.01,.006,i===0?foil:paint,[-.24,0,0]);
   cap(s,.037,.025,-.324);cap(s,.037,.025,-.432);
  }
 }
 if(key==='ar'||long||key==='nival'||key==='forge'){
  const high=key==='nival',heavy=key==='forge';
  const y=high?.061:heavy?.043:.039;
  const z=high?.134:heavy?.089:.116;
  shell(0,y,z,.077,.013,high?.149:heavy?.131:.161,.005,base);
  shell(0,y+.005,z,.066,.012,high?.131:heavy?.123:.152,.004,graphite);
  for(let j=-4;j<=4;j++)box(0,y+.011,z+j*.012,.058,.004,.007,j===-4?paint:coated);
 }
}
