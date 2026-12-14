// Original, cosmetic game models. The same cached art is used in both scenes.
export const BLADES=Object.freeze({
 edge:{name:'CINDER',label:'전투용 칼',color:'#ffab62',finish:'흑연 · 앰버',tag:'길게 뻗은 윤곽과 불씨처럼 빛나는 호박색 선'},
});
export const BLADE_KEYS=Object.freeze(Object.keys(BLADES));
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
 const buffers=Array.from({length:3},()=>({positions:[],normals:[],colors:[]}));
 const v=new T.Vector3(),normal=new T.Vector3();
 const black=0x101820,dark=0x25303d,iron=0x536173,satin=0xb1c2d4,snow=0xe4f2ff;
 function add(geo,col,layer=0){
  const buf=buffers[layer],color=new T.Color(col);
  const {position,normal:n}=geo.attributes;
  for(let j=0;j<(geo.index?.count??position.count);j++){
   const idx=geo.index?geo.index.getX(j):j;
   v.fromBufferAttribute(position,idx);
   normal.fromBufferAttribute(n,idx);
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
 }else throw Error('Unknown gallery model');
 for(const [index,{positions,normals,colors}] of buffers.entries()){
  const g=new T.BufferGeometry();
  for(const [name,values] of [['position',positions],['normal',normals],['color',colors]])g.setAttribute(name,new T.Float32BufferAttribute(values,3));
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
     float filterWear=1.-smoothstep(.00038,.00165,length(fwidth(p.xy)));
     outgoingLight*=.91+.16*mix(.5,grain,filterWear);
     ${index?`
     vec3 r=reflect(-normalize(vViewPosition),normal);
     float l=dot(r,vec3(.55,.26,.23))+p.x*3.27+p.y*1.7;
     float wave=sin(l*8.71);
     float etch=sin(p.y*1340.+sin(p.x*135.+p.y*45.)*2.+sin(p.x*62.+p.y*116.)*4.);
     float bevel=1.-smoothstep(.011,.12,abs(r.y-.25*r.x-.295));
      float edgeFlash=pow(max(0.,dot(r,normalize(vec3(-.63,.65,.39)))),67.);
      outgoingLight*=.82+.17*wave+.045*etch*filterWear;
      outgoingLight+=vec3(.41,.476,.515)*(.27*bevel+.61*edgeFlash);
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
