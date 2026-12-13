// Original, cosmetic game models. The same cached art is used in both scenes.
export const BLADES=Object.freeze({
 edge:{name:'CINDER',label:'전투용 칼',color:'#ffab62',finish:'흑연 · 앰버',tag:'길게 뻗은 윤곽과 불씨처럼 빛나는 호박색 선'},
 arc:{name:'TIDAL',label:'카람빗',color:'#64efe2',finish:'심해색 · 터쿼이즈',tag:'초승달을 그리는 곡선과 물결무늬 링'},
 veil:{name:'IRIS',label:'발리송',color:'#cca6ff',finish:'오로라 · 바이올렛',tag:'나비 날개처럼 갈라진 두 줄의 보랏빛 패널'}
});
export const BLADE_KEYS=Object.keys(BLADES);
export const SWING_TIME=.54;
export function bladeArt(T,key,audit){
 const item=BLADES[key],accent=new T.Color(item.color),group=new T.Group();
 group.name=item.name;
 // Coordinates are local to the graphic. Batch the relief, the satin faces
 // and the illuminated inlays into three draws with no image downloads.
 const shapes=audit?[]:null;
 function track(g){
  g.computeBoundingBox();
  const bounds=g.boundingBox.clone();
  bounds.g=g;bounds.mat=new T.Matrix4();
  shapes.push(bounds);
 }
 let wingSign=0;
 const buffers=Array.from({length:3},()=>({positions:[],normals:[],colors:[],wings:[]}));
 const v=new T.Vector3(),normal=new T.Vector3();
 const black=0x101820,dark=0x25303d,iron=0x536173,satin=0xb1c2d4,snow=0xe4f2ff;
 function add(geo,col,layer=0){
  const buf=buffers[layer],color=new T.Color(col);
  const {position,normal:n}=geo.attributes;
  for(let j=0;j<(geo.index?.count??position.count);j++){
   const idx=geo.index?geo.index.getX(j):j;
   v.fromBufferAttribute(position,idx);
   normal.fromBufferAttribute(n,idx);
   if(wingSign)buf.wings.push([buf.positions.length,wingSign]);
   buf.positions.push(v.x*.001,v.y*.001,v.z*.001);
   buf.normals.push(normal.x,normal.y,normal.z);
   buf.colors.push(color.r,color.g,color.b);
  }
  if(shapes)track(geo);
  geo.dispose();
 }
 function plate(xy,depth,col,bevel=1,layer=0,z=0){
  const path=new T.Shape();
  path.moveTo(xy[0],xy[1]);
  for(let i=2;i<xy.length;i+=2)path.lineTo(xy[i],xy[i+1]);
  path.closePath();
  const geo=new T.ExtrudeGeometry(path,{steps:1,depth,bevelEnabled:!!bevel,
    bevelSegments:3,bevelSize:bevel,bevelThickness:bevel});
  add(geo.translate(0,0,z-depth*.5),col,layer);
 }
 function pair(xy,z,c,b=.3,k=0,relief=.7){
  for(const sign of [1,-1])plate(xy,relief,c,b,k,sign*(z-(relief-.7)*.5));
 }
 function band(x,y,r,t,c,k=0,depth=0,start=0,span=Math.PI*2){
  const g=new T.TorusGeometry(r,t,10,Math.max(8,Math.ceil(span*12)),span);
  add(g.rotateZ(start).translate(x,y,depth),c,k);
 }
 function dot(x,y,z,r,col,k=0,sides=20){
  for(const sign of [-1,1]){
   const g=new T.CylinderGeometry(r,r,1.35,sides);
   add(g.rotateX(Math.PI/2).translate(x,y,z*sign),col,k);
  }
 }
 function gem(x,y,z,r){
  dot(x,y,z,r,black);dot(x,y,z+.7,r*.79,satin,1);
  dot(x,y,z+1.4,r*.62,dark,0,6);dot(x,y,z+2,r*.24,accent,2,6);
 }
 // Each contour sample spans a row of distinct triangular colour facets.
 function facet(rows,palette,ridge){
  const data=buffers[1],start=data.positions.length;
  for(const sign of [1,-1]){
   const strip=rows.map(([x,y,u,w,d])=>ridge.map(([a,h])=>new T.Vector3(
    .001*(x+(u-x)*a),.001*(y+(w-y)*a),sign*.001*d*h)));
   function face(a,b,c,color){
    const n=b.clone().sub(a).cross(c.clone().sub(a));
    if(n.lengthSq()<1e-18)return;
    if(n.z*sign<0){[b,c]=[c,b];n.negate();}
    n.normalize();
    for(const p of [a,b,c]){
     data.positions.push(p.x,p.y,p.z);
     data.normals.push(n.x,n.y,n.z);
     const tint=new T.Color(color).lerp(accent,.078+.08*Math.sin(19*p.x+10*p.y));
     data.colors.push(tint.r,tint.g,tint.b);
    }
   }
   for(let j=1;j<strip.length;j++){
    const a=strip[j-1],b=strip[j];
    for(let k=0;k<ridge.length-1;k++){
     face(a[k],b[k],b[k+1],palette[k]);face(a[k],b[k+1],a[k+1],palette[k]);
    }
   }
  }
  if(shapes){
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute(data.positions.slice(start).map(x=>x*1000),3));
   track(geo);
  }
 }
 if(key==='edge'){
  facet([[51,20,51,-21,6],[77,20,77,-21,6],[90,20,86,-21,6],[99,16,96,-21,6],
   [166,16,159,-21,6],[184,16,185,-19,6],[201,11,211,-14,5],[252,4,252,4,0]],
   [snow,0x61758a,0x354655,0x223043,0x9daebd,snow],
   [[0,0],[.065,.68],[.32,1],[.55,1],[.68,.92],[.945,.28],[1,0]]);
  pair([80,6,177,6,209,3,176,0,88,0],6,black,.12);
  pair([86,5,180,5,199,3.6,175,2,91,2],6.45,accent,.1,2);
  for(let i=0;i<3;i++){
   const x=98+i*7;
   pair([x,7,x+3,7,x+7,12,x+4,12],5.9,iron,.13);
  }
  plate([-85,-12,-76,-20,-62,-20,-55,-15,33,-15,48,-20,64,-20,64,20,-77,20,-85,12],21,dark,2);
  plate([-79,-15,-65,-19,-56,-15,32,-15,43,-19,45,17,-79,17],22,0x9c491e,1.6);
  plate([-75,-12,-63,-16,-54,-12,30,-12,41,-16,41,14,-75,14],25,black,1.5);
  for(let i=0;i<9;i++){
   const x=-51+i*8;
   pair([x,-11,x+5,-11,x+13,11,x+8,11],14,i%3?dark:0x344052,.85);
  }
  plate([43,-29,54,-32,61,-25,61,24,55,34,45,34,46,19,40,15,40,-15,46,-19],26,iron,1.7);
  plate([48,-28,54,-28,57,-24,57,24,53,31,49,31],29,black,1);
  pair([49,-22,53,-22,53,26,49,26],15.65,accent,.12,2);
  plate([-90,-10,-82,-20,-73,-20,-66,-12,-66,19,-83,19,-90,9],23,iron,1.8);
  pair([-84,-9,-79,-15,-73,-15,-71,14,-84,9],13.9,black);
  gem(-77,0,14.6,5.6);gem(32,1,14,4);
  for(const x of [-62,-56,-50])pair([x,-10,x+3,-10,x+10,10,x+7,10],15.4,accent,.15,2,2.1);
 }else if(key==='arc'){
  const rows=[];
  for(let j=0;j<=32;j++){
   const t=j/32,a=t*1.88-.24;
   const r=89+52*(1-t**3.1),s=89+9*Math.sin(t*Math.PI)-2*(1-t);
   rows.push([72+r*Math.sin(a),98-r*Math.cos(a),72+s*Math.sin(a),98-s*Math.cos(a),7*(1-t**5)]);
  }
  facet(rows,[snow,0x59e0d8,0x204554,0x175b73,0x2f99aa,0xbafaff,snow],
    [[0,0],[.042,.52],[.12,.76],[.31,1],[.53,1],[.69,.79],[.965,.19],[1,0]]);
  for(let i=0;i<9;i++){
   const a=.028+i*.113,z=7.28;
   const xy=(v,u)=>{
    const t=(u+.24)/1.88;
    const r=89+(1-v)*52*(1-t**3.1)+v*(9*Math.sin(t*Math.PI)-2*(1-t));
    return [72+r*Math.sin(u),98-r*Math.cos(u)];
   };
   pair([...xy(.50,a),...xy(.50,a+.075),...xy(.36,a+.092),...xy(.36,a+.061)],
    z*(1-((a+.24)/1.88)**5),accent,.06,2,1.1);
  }
  plate([-81,-7,-71,-18,-33,-22,28,-29,47,-39,67,-38,70,-10,59,16,52,20,39,8,24,10,18,14,8,11,0,13,-7,19,-21,16,-31,20,-37,26,-55,25,-77,32],23,black,2);
  plate([-76,-4,-67,-15,39,-27,55,-34,64,-31,51,2,-59,25,-75,20],25,0x127b83,1.45);
  plate([-72,-3,-63,-12,35,-23,48,-27,40,-2,-59,21,-71,16],27,0x19303e,1.6);
  pair([-67,-4,34,-20,29,-12,-55,15,-65,13],15.2,black);
  for(let j=0;j<9;j++){
   const x=j*10-56,y=-.165*x;
   pair([x,y-5,x+6,y-6,x+11,y-1,x+4,y+1],16,j%2?0x316976:iron,.48);
  }
  pair([-52,18,33,-2,40,-9,34,-3,-23,13],15.6,accent,.2,2);
  plate([31,-32,53,-43,69,-42,63,-13,55,12,44,13,39,4,46,-11],30,iron,1.4);
  pair([35,-31,53,-39,63,-39,56,-11,49,-7,48,-20],16.6,black);
  gem(52,-27,17.3,6);gem(-60,6,16.1,4.3);
  band(-96,21,27,9,0x182532);band(-96,21,21.3,4.5,iron,1);
  for(const s of [-1,1]){
   band(-96,21,26.8,1.4,accent,2,s*8.3);
   for(let i=0;i<6;i++)band(-96,21,30,1.8,0x21898d,0,s*7.8,i*Math.PI/3,.73);
  }
 }else if(key==='veil'){
  facet([[65,15,65,-15,5],[96,19,96,-19,6],[109,15,109,-15,6],
   [143,15,143,-15,6],[182,13,182,-13,5.6],[215,8,215,-8,4.5],[252,0,252,0,0]],
   [snow,0xac8eda,0x56477d,0x2c254b,0x9083d8,0xefecff],
   [[0,0],[.057,.29],[.38,1],[.50,1],[.62,1],[.943,.3],[1,0]]);
  pair([92,0,109,-2.8,186,0,109,2.8],6.07,accent,.12,2);
  for(const s of [1,-1]){
   wingSign=s;
   const mirror=xy=>xy.map((p,i)=>i%2?p*s:p);
   plate(mirror([-98,6,49,3,63,1,84,1,94,9,89,25,74,31,55,23,-67,27,-95,25,-103,17]),18,s>0?0x7045a4:0x325099,1.55);
   plate(mirror([-95,9,51,6,60,13,53,20,-87,22,-99,16]),20,black,1.15);
   pair(mirror([-93,19,44,15,53,9,-86,12]),11.1,s>0?0xbe87e5:0x72b9ed,.44,1);
   for(let i=0;i<7;i++){
    const x=-81+17*i;
    pair(mirror([x,11,x+11,10.8,x+15,16,x+4,17]),12.25,0x171d2b,.65);
    pair(mirror([x+4,12.5,x+9,12,x+12,15,x+7,15]),13,iron,.19);
   }
   pair(mirror([-88,23,51,19,43,21,-78,25]),10.9,accent,.25,2);
   plate(mirror([48,6,68,1,83,1,93,10,87,23,74,28,52,20,61,13]),23,iron,1.3);
   pair(mirror([53,7,78,2,89,11,84,21,74,25,58,19,64,13]),13.1,dark);
   gem(75,s*13,14,8.8);gem(-91,s*15,12.2,4.5);
   pair(mirror([82,24,97,14,109,12,99,19]),8.3,accent,.2,2);
  }
 }else throw Error('Unknown gallery model');
 for(const [index,{positions,normals,colors,wings}] of buffers.entries()){
  const g=new T.BufferGeometry();
  for(const [name,values] of [['position',positions],['normal',normals],['color',colors]])g.setAttribute(name,new T.Float32BufferAttribute(values,3));
  // Two relative blend shapes form a rigid 2D rotation: sin(a) and
  // 1-cos(a). Only the decorative IRIS panels participate in this effect.
  if(wings.length){
   g.morphTargetsRelative=true;
   for(const [attr,values] of [['position',positions],['normal',normals]]){
    const tangent=new Float32Array(values.length),radial=new Float32Array(values.length);
    for(const [i,sign] of wings){
     const x=values[i]-(attr==='position'?.075:0),y=values[i+1]-(attr==='position'?sign*.013:0);
     tangent[i]=sign*y;tangent[i+1]=-sign*x;
     radial[i]=-x;radial[i+1]=-y;
    }
    g.morphAttributes[attr]=[tangent,radial].map(a=>new T.BufferAttribute(a,3));
   }
  }
  g.computeBoundingSphere();
  const mat=index===2?new T.MeshBasicMaterial({vertexColors:true}):new T.MeshStandardMaterial({
   vertexColors:true,roughness:index?.29:.58,metalness:index?.45:.25
  });
  if(index!==2){
   // Studio reflection bands follow the view instead of a painted highlight.
   mat.customProgramCacheKey=()=>index?'satin-prism':'woven-graphite';
   mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 bladeUV;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n bladeUV=position;');
    shader.fragmentShader='varying vec3 bladeUV;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
     vec3 p=bladeUV;
     float grain=fract(sin(dot(floor(p.xy*vec2(1170.,3700.)),vec2(14.73,81.27)))*4379.35);
     outgoingLight*=.92+.16*grain;
     ${index?`
     vec3 r=reflect(-normalize(vViewPosition),normal);
     float l=dot(r,vec3(.55,.26,.23))+p.x*3.27+p.y*1.7;
     float wave=sin(l*8.71);
     float etch=sin(p.y*1340.+sin(p.x*135.+p.y*45.)*2.+sin(p.x*62.+p.y*116.)*4.);
     outgoingLight*=.93+.17*wave+.045*etch;
     outgoingLight+=vec3(.69,.84,1.)*(.13*pow(.5+.5*wave,7.)+.34*pow(.5+.5*wave,57.));
     outgoingLight+=vec3(.1,.17,.23)*pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);
     `:'outgoingLight*=.96+.04*sin(p.x*1650.)*sin(p.y*1700.);'}
     #include <opaque_fragment>
    `);
   };
  }
  group.add(new T.Mesh(g,mat));
 }
 if(shapes)audit(key,shapes);
 return group;
}
