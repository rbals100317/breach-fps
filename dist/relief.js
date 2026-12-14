// Original decorative meshes, in the coordinate space of the display art.
// Their indices go into the same draw as the rest of each rigid pose group.
const reliefCache=new WeakMap();
export function reliefForms(T){
 if(reliefCache.has(T))return reliefCache.get(T);
 const cache=new Map();
 const tau=Math.PI*2;
 // Build a thin closed collar from profiled rings. The two edges and the
 // scalloped centre have their own normals, including on the inside wall.
 function collar(teeth,indent=.025,flutes=0){
  const id=[teeth,indent,flutes].join('/');
  if(cache.has(id))return cache.get(id);
  const count=teeth?teeth*4:48;
  const geo=new T.BufferGeometry(),positions=[],indices=[];
  const rows=[[-.5,.84,0],[-.5,.944,0],[-.402,.989,.32],[-.284,1,1],[.284,1,1],[.402,.989,.32],[.5,.944,0],[.5,.84,0]];
  for(let j=0;j<rows.length;j++){
   const [z,r,k]=rows[j];
   for(let i=0;i<count;i++){
    const a=tau*i/count;
    const scallop=flutes?Math.pow(.5+.5*Math.cos(a*flutes),3):0;
    const local=r-k*indent*(flutes?scallop:i%4<2?1:0);
    positions.push(local*Math.cos(a),local*Math.sin(a),z);
    const q=(i+1)%count,b=j*count,e=(j+1)%rows.length*count;
    indices.push(b+i,b+q,e+i,e+i,b+q,e+q);
   }
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setIndex(indices);
  geo.computeVertexNormals();cache.set(id,geo);return geo;
 }
 // Rounded profile with an inset centre. It catches a highlight on one
 // side even when no part of the model faces the key light squarely.
 function stud(){
  if(cache.has('stud'))return cache.get('stud');
  const outline=[[0,-.82],[.7,-.82],[1,.24],[1,.42],[.91,.68],[.76,.79],[.53,.79],[.43,.67],[.41,.43],[0,.43]];
  const mesh=new T.LatheGeometry(outline.map(([r,h])=>new T.Vector2(r,h)),12);
  cache.set('stud',mesh);return mesh;
 }
 function curvedBand(art,x,y,z,r,w,colour,teeth=34,depth=.029,flutes=0){
  art.insert(collar(teeth,depth,flutes),x,y,z,r,r,w,colour);
 }
 function coin(art,x,y,z,r,colour=0x53595b){
  const s=Math.sign(x)||1;
  art.insert(stud(),x-.0023*s,y,z,r,.0058,r,colour,[0,0,-s*Math.PI*.5]);
  art.insert(cavity,x+s*.0003,y,z,r*.435,r*.435,.001,0x101316,[0,s*Math.PI*.5,z*12]);
 }
 const cavity=new T.CircleGeometry(1,6);
 const result={curvedBand,coin};
 reliefCache.set(T,result);return result;
}

// The rim and its recess are two surfaces. Subtracting the inner contours
// leaves side walls so the shadow moves correctly at oblique angles.
export function castPanels(T,art,key){
 const {box,profile,insert,shell}=art;
 const {curvedBand,coin}=reliefForms(T);
 const ink=0x101316,iron=0x393f44,steel=0x596570,bronze=0x957447;
 const contour=(z,y,w,h,r,shear=0)=>{
  const a=w/2,b=h/2,c=Math.min(r,a*.96,b*.96);
  return [[-a+c,-b],[a-c,-b],[a,-b+c],[a,b-c],[a-c,b],[-a+c,b],[-a,b-c],[-a,-b+c]]
   .map(([u,v])=>[z+u+shear*v,y+v]);
 };
 const loop=pts=>pts.map(([z,y])=>new T.Vector2(-z,y));
 function frame(x,points,holes,color,thick,bevel){
  const shape=new T.Shape(loop(points));shape.closePath();
  for(const path of holes){
   const hole=new T.Path(loop(path));hole.closePath();shape.holes.push(hole);
  }
  const g=new T.ExtrudeGeometry(shape,{depth:thick,bevelEnabled:true,bevelSize:bevel,
   bevelThickness:bevel,bevelSegments:2,curveSegments:3});
  g.translate(0,0,-thick*.5);g.rotateY(Math.PI*.5);
  insert(g,x,0,0,1,1,1,color);g.dispose();
 }
 function panel(s,x,z,y,w,h,c,slots,thick=.006,edge=.00075,back=ink){
  const rim=contour(z,y,w,h,Math.min(h*.24,.009));
  const deep=contour(z,y,w-.001,h-.001,Math.min(h*.23,.008));
  profile(deep,.0027,back,s*(x-.0008),.00031);
  frame(s*(x+thick*.5),rim,slots,c,thick,edge);
 }
 const row=(n,z,y,stride,w,h,cut,lean=0)=>Array.from({length:n},(_,j)=>contour(z+stride*j,y,w,h,cut,lean));
 for(const s of [-1,1]){
  if(key==='ar'||key==='sniper'){
   const long=key==='sniper',n=long?8:6,step=long?.036:.035;
   const z=-.367-step*(n-1)/2,len=step*n+.007;
   const slots=row(n,-.367,.025,-step,.026,.017,.006);
   panel(s,.0443,z,.024,len,.038,long?0x5b6445:0x56544c,slots,.0076,.00094);
   for(let j=0;j<n;j++)box(s*.045,.021,-.367-j*step,.0019,.0027,.018,0x30373b);
   for(const side of [-1,1])coin(art,s*.052,.037,z+side*(len*.5-.008),.0033,steel);
   // Swept surround, overmould and a pair of inset tabs on the rear.
   const cheek=[[.013,-.036],[.077,-.034],[.139,-.049],[.193,-.061],[.199,-.121],[.178,-.108],[.116,-.071],[.069,-.058]];
   const cut=[[.092,-.049],[.161,-.063],[.181,-.073],[.181,-.09],[.172,-.09],[.118,-.061]];
   profile(cheek,.005,ink,.043*s,.00051);
   frame(.048*s,cheek,[cut],long?0x3c4736:0x41413b,.006,.0011);
   coin(art,.052*s,-.047,.073,.0052);coin(art,.052*s,-.1,.19,.0043);
   panel(s,.049,-.038,.041,.054,.034,iron,[contour(-.038,.041,.035,.016,.005)],.005);
   box(s*.0504,.04,-.038,.003,.009,.019,long?0x79845f:bronze);
   box(s*.0545,-.037,-.12,.003,.005,.052,ink);
   coin(art,.057*s,-.039,-.15,.006);
   coin(art,.057*s,-.036,-.305,.006);
  }else if(key==='swift'){
   panel(s,.0525,-.418,.003,.133,.052,0x384046,row(5,-.37,.005,-.024,.014,.034,.004,.29),.0065);
   panel(s,.0553,-.23,-.031,.174,.032,0x333638,row(6,-.168,-.031,-.024,.016,.018,.004,-.29),.0044);
   box(s*.0601,-.043,-.232,.002,.003,.129,0xae582d);
   coin(art,s*.059,-.03,-.151,.004);coin(art,s*.059,-.03,-.307,.004);
   box(s*.056,.012,-.317,.009,.026,.013,0x202428,[-.23,0,0]);
   coin(art,s*.0588,.015,-.317,.006);
  }else if(key==='forge'){
   panel(s,.068,-.58,-.02,.211,.044,0x4b5244,row(7,-.496,-.019,-.028,.019,.027,.005,.18),.007);
   panel(s,.072,-.252,.054,.134,.023,iron,[contour(-.252,.054,.093,.012,.004)],.0052);
   box(s*.073,.054,-.26,.0026,.004,.063,0x7c795a);
   coin(art,s*.078,.054,-.195,.0056);
   coin(art,s*.078,.054,-.308,.0056);
   for(const z of [-.113,-.158])coin(art,s*.066,-.008,z,.0077,0x59615a);
  }else if(key==='nival'){
   const holes=[...row(8,-.421,.021,-.04,.029,.017,.005),
    ...row(7,-.441,-.009,-.04,.024,.012,.005)];
   panel(s,.0452,-.561,.006,.327,.055,0x8e9fa9,holes,.0065,.0008,0x14212c);
   box(s*.0524,.003,-.56,.0017,.003,.28,0x43536a);
   for(const z of [-.407,-.714])coin(art,s*.052,-.01,z,.0056);
   panel(s,.0515,-.355,.008,.073,.05,0x3d4b59,row(4,-.333,.008,-.015,.008,.032,.002,-.23),.0066);
  }else if(key==='pistol'){
   // The diagonal reveals sit in one continuous silver surround.
   const slots=[...row(7,-.162,.016,-.0077,.0046,.038,.0016,.203),
    ...row(6,-.343,.015,-.0098,.0054,.032,.0018,.19)];
   panel(s,.0349,-.274,.014,.259,.054,0x75818b,slots,.0036,.00058,0x30363a);
   box(s*.0392,-.009,-.28,.0012,.0022,.139,steel);
   box(.0395*s,.037,-.257,.0015,.002,.085,0x444d54);
   coin(art,.0409*s,-.041,-.337,.0055);
   coin(art,.0409*s,-.04,-.197,.005);
  }else if(key==='crown'){
   panel(s,.034,-.411,.019,.141,.033,0x334151,row(4,-.39,.019,-.021,.013,.017,.004,.27),.006,.00071);
   box(s*.0405,.032,-.407,.0017,.0019,.114,bronze);
   coin(art,s*.041,.018,-.358,.0058,bronze);
   coin(art,s*.039,.028,-.163,.0054,0x596570);
  }
 }
 if(key==='crown'){
  curvedBand(art,0,-.008,-.251,.067,.091,0x465462,32,.079,8);
  for(const z of [-.19,-.3])curvedBand(art,0,-.008,z,.066,.007,bronze,24,.011);
 }
 if(key==='ar'||key==='sniper'){
  const z=key==='ar'?-.606:-.686;
  curvedBand(art,0,.008,z,.032,.036,iron,32);
  curvedBand(art,0,.008,z-.019,.029,.005,bronze,0,0);
 }
 if(key==='forge'||key==='swift'){
  const f=key==='forge';
  curvedBand(art,0,f?.012:.004,f?-.835:-.529,f?.032:.046,f?.043:.023,iron,30,.039);
 }
}
