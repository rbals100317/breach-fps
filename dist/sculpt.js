// The parent batch owns final vertex storage. Cache a small family of
// chamfers, preserving the outer dimensions of every existing panel.
export function bevelLibrary(T){
 const shapes=new Map();
 function shape(w,h,d){
  const r=Math.min(.0038,.207*Math.min(w,h,d));
  const cut=[w,h,d].map(size=>Math.max(1,Math.round(256*r/size)));
  const id=cut.join('/');
  if(shapes.has(id))return shapes.get(id);
  const p=[],normals=[],faces=[];
  // Each corner contributes three face vertices. Connect across edges,
  // then cap each three-way joint. Each patch has its own normal.
  const pt=(oct,axis)=>[0,1,2].map(i=>((oct>>i)&1?1:-1)*(.5-(i===axis?0:cut[i]/256)));
  const a=new T.Vector3(),b=new T.Vector3(),normal=new T.Vector3();
  function patch(input){
   const offset=p.length/3;
   a.fromArray(input[1]);b.fromArray(input[2]);
   const v=new T.Vector3().fromArray(input[0]);
   normal.crossVectors(a.sub(v),b.sub(v)).normalize();
   if(normal.dot(v)<0){normal.negate();input.reverse();}
   for(const point of input){p.push(...point);normals.push(normal.x,normal.y,normal.z);}
   faces.push(offset,offset+1,offset+2);
   if(input.length===4)faces.push(offset,offset+2,offset+3);
  }
  for(let axis=0;axis<3;axis++){
   const j=(axis+1)%3,k=(axis+2)%3;
   for(const sign of [0,1]){
    const i=sign<<axis;
    patch([i,i|1<<j,i|1<<j|1<<k,i|1<<k].map(o=>pt(o,axis)));
   }
   for(let i=0;i<8;i++)if(!(i&1<<axis)){
    const end=i|1<<axis;patch([pt(i,j),pt(i,k),pt(end,k),pt(end,j)]);
   }
  }
  for(let i=0;i<8;i++)patch([pt(i,0),pt(i,1),pt(i,2)]);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  geo.setIndex(faces);shapes.set(id,geo);return geo;
 }
 return shape;
}

// Bake soft contact shade into the folded costume panels once per rigid
// piece. The probes therefore move with a joint and never swim on screen.
export function shadeGarment(geometry){
 const {position,normal,color}=geometry.attributes,idx=geometry.index.array;
 if(position.count<72)return;
 geometry.computeBoundingBox();
 const {min,max}=geometry.boundingBox;
 const radius=Math.max(max.x-min.x,max.y-min.y,max.z-min.z);
 if(radius<.036)return;
 const n=32,h=(n-4)/radius,occ=new Uint8Array(n*n*n);
 const xyz=new Float32Array(position.count*3);
 const at=(x,y,z)=>(x|0)+n*((y|0)+n*(z|0));
 for(let i=0;i<position.count;i++){
  xyz[i*3]=2+h*(position.getX(i)-min.x);
  xyz[i*3+1]=2+h*(position.getY(i)-min.y);
  xyz[i*3+2]=2+h*(position.getZ(i)-min.z);
 }
 for(let i=0;i<idx.length;i+=3){
  const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3;
  const dx=xyz[b]-xyz[a],dy=xyz[b+1]-xyz[a+1],dz=xyz[b+2]-xyz[a+2];
  const ex=xyz[c]-xyz[a],ey=xyz[c+1]-xyz[a+1],ez=xyz[c+2]-xyz[a+2];
  const count=Math.min(15,1+Math.ceil(Math.max(Math.abs(dx),Math.abs(dy),Math.abs(dz),Math.abs(ex),Math.abs(ey),Math.abs(ez))));
  for(let j=0;j<=count;j++)for(let k=0;k<=count-j;k++){
   const x=xyz[a]+(j*dx+k*ex)/count,y=xyz[a+1]+(j*dy+k*ey)/count,z=xyz[a+2]+(j*dz+k*ez)/count;
   occ[at(x,y,z)]=1;
  }
 }
 for(let i=0;i<position.count;i++){
  const x=xyz[i*3],y=xyz[i*3+1],z=xyz[i*3+2];
  const nx=normal.getX(i),ny=normal.getY(i),nz=normal.getZ(i);
  let sum=0;
  for(let j=0;j<3;j++){
   const d=1.18+j*1.19,u=x+nx*d,v=y+ny*d,w=z+nz*d,r=.55+j*.41;
   if(u<1||v<1||w<1||u>n-2||v>n-2||w>n-2)continue;
   const neighbours=occ[at(u+r,v,w)]+occ[at(u-r,v,w)]+occ[at(u,v+r,w)]+occ[at(u,v-r,w)]+occ[at(u,v,w+r)]+occ[at(u,v,w-r)];
   sum+=(occ[at(u,v,w)]*.32+neighbours*.113)*(j===0?.55:j===1?.29:.16);
  }
  const factor=1-.59*sum;
  color.setXYZ(i,color.getX(i)*factor,color.getY(i)*factor,color.getZ(i)*factor);
 }
}

// Nearby garments, helmet trim and the small tabs on the chest use the
// same baked colour stream. The identifying colour stays visible at range.
export function outfitDetail(h,art,cap,hood,ally,variant){
 const pale=ally?0x91abb9:0xcbb996,deep=ally?0x1d303d:0x493930;
 const team=ally?0x63c7d7:0xe09662,soft=ally?0x3e525f:0x685742;
 const ink=0x141a1e;
 for(const s of [-1,1]){
  if(hood){
   // Rolled piping follows the face opening. The eyebrow and lower
   // eyelid have separate contours to preserve the original expression.
   h.sweep([s*.079,.083,-.138],[s*.071,.174,-.139],
     [[0,.012,.014],[.49,.018,.019],[1,.021,.022]],deep,7);
   h.link([s*.022,.119,-.14],[s*.054,.118,-.136],.002,.003,0x794e3b);
   h.link([s*.031,.138,-.141],[s*.053,.14,-.138],.002,.002,0xd3a484);
   h.link([s*.013,.162,-.138],[s*.058,.165,-.141],.004,.004,soft);
   h.link([s*.031,.292,-.02],[s*.041,.254,-.101],.003,.004,deep);
  }else{
   h.box(s*.145,.089,.016,.012,.028,.04,deep,[.23,0,0]);
   h.box(s*.15,.094,.015,.006,.005,.033,pale,[.23,0,0]);
   h.link([s*.073,.108,-.134],[s*.101,.108,-.102],.005,.005,ink);
   h.link([s*.024,.108,-.15],[s*.074,.109,-.135],.004,.005,soft);
   h.link([s*.035,.177,-.131],[s*.088,.17,-.103],.005,.004,ink);
   h.box(s*.068,.136,-.144,.018,.003,.002,team,[0,-s*.41,0]);
  }
  h.link([s*.008,.027,-.145],[s*.045,.022,-.137],.004,.004,deep);
  h.link([s*.043,.022,-.137],[s*.081,.066,-.106],.004,.004,soft);
  if(cap){
   for(let j=0;j<3;j++)h.link([s*.018,.277,-.037+j*.033],[s*.085,.228,-.046+j*.059],.003,.004,soft);
  }
  // Strap edge, webbing ends, small loop, stitch and fasteners.
  art.link([s*.185,.453,-.146],[s*.154,.483,-.074],.007,.006,deep);
  art.box(s*.153,.408,-.203,.047,.012,.008,ink,[0,.18*s,-.31*s]);
  for(let j=0;j<4;j++)art.box(s*(.049+.024*j),.374,.211,.019,.015,.012,j===variant?team:deep);
  for(let j=0;j<3;j++)art.box(s*.159,.229+.043*j,-.225,.011,.024,.012,j===1?pale:soft);
 }
 art.box(0,.348,-.246,.176,.005,.006,deep);
 art.box(0,.394,-.246,.173,.004,.006,pale);
 for(let j=-1;j<=1;j++){
  art.box(j*.106,.167,-.273,.015,.023,.006,soft);
  art.box(j*.106,.212,-.269,.077,.005,.004,pale);
 }
}
