// The render mesh and game floor sample the same short list of craters.
// Flat parts remain coarse. Only 2-unit tiles touched by an impact get
// new vertices. Local coordinates of PlaneGeometry are (x,-z,height).
const pitLimit=16;
export function terrainRelief(type){
 const pits=[];
 const snow=type==='alpine',metal=type==='orbit';
 const depth=snow?.94:metal?.49:.79;
 function sample(x,z,colour){
  let y=0,ash=0,lip=0;
  for(const p of pits){
   const u=x-p.x,v=z-p.z;
   if(Math.abs(u)>p.r||Math.abs(v)>p.r)continue;
   const d2=(u*u+v*v)/(p.r*p.r);
   if(d2>=1)continue;
   const grit=Math.sin(17*u+7*v+p.a)*Math.sin(21*v-11*u);
   const warp=.092*Math.sin(6*u+3*v+p.a)*Math.cos(8*v-u)+.049*grit;
   const d=Math.sqrt(d2)+warp*(1-d2);
   const valley=Math.max(0,1-(d/.71)**2);
   const rim=Math.max(0,1-Math.abs(d-.745)/.218);
   const h=-depth*valley**1.41*(p.r>2.85?1.29:1)+rim*rim*(snow?.29:.203)*(1+.63*grit);
   y=h<0?Math.min(h,y):y<0?y:Math.max(y,h);
   ash=Math.max(ash,Math.min(1,Math.max(0,(1-d)*2.55))*(.87-.13*grit));
   lip=Math.max(lip,rim);
  }
  if(colour){
   const v=1-ash*(snow?.69:.92);
   colour.setRGB(v+.12*lip,v*.98+.02-.051*ash+.069*lip,v-.076*ash+.035*lip);
  }
  return y;
 }
 function dig(x,z){
  const close=pits.find(p=>(p.x-x)**2+(p.z-z)**2<.12);
  if(close){
   if(close.r>=3.18)return false;
   close.r=3.18;
  }else{
   if(pits.length===pitLimit)pits.shift();
   pits.push({x,z,r:snow?2.84:metal?2.32:2.67,a:x*.87+z*1.64});
  }
  return true;
 }
 return {pits,sample,dig};
}
export function deformFloor(T,floor,level){
 const field=terrainRelief(level.id),flat=floor.geometry;
 const {width:w,height:h}=flat.parameters;
 const white=new Float32Array(flat.attributes.position.count*3).fill(1);
 flat.setAttribute('color',new T.BufferAttribute(white,3));
 floor.material.vertexColors=true;
 // Reuse the rendered triangles for collisions, including the sharp rim.
 // Each occupied tile points to its first vertex. Empty tiles cost one lookup.
 const n=16,offsets=new Int32Array(w*h/4).fill(-1);
 function height(x,z){
  if(!field.pits.length)return 0;
  const u=(x+w/2)*.5,v=(z+h/2)*.5,c=Math.floor(u),d=Math.floor(v);
  if(c<0||d<0||c>=w/2||d>=h/2)return 0;
  const start=offsets[c+d*w/2];
  if(start<0)return 0;
  const a=(u-c)*n,b=(v-d)*n,i=Math.floor(a),j=Math.floor(b),fx=a-i,fz=b-j;
  const p=floor.geometry.attributes.position.array,idx=3*(start+i+j*(n+1))+2,below=idx+3*(n+1);
  if(fx+fz<=1)return p[idx]*(1-fx-fz)+p[idx+3]*fx+p[below]*fz;
  return p[below+3]*(fx+fz-1)+p[below]*(1-fx)+p[idx+3]*(1-fz);
 }
 const tint=new T.Color();
 const debris=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshLambertMaterial(),pitLimit*62);
 const pose=new T.Object3D(),rnd=i=>{const t=Math.sin(89.87*i+7.26)*4861.219;return t-Math.floor(t);};
 debris.visible=false;debris.count=0;debris.frustumCulled=false;
 debris.receiveShadow=true;floor.add(debris);
 function debrisRing(){
  let i=0;
  for(const p of field.pits){
   for(let j=0;j<62;j++){
    const a=j*2.39996+p.a,r=p.r*(.56+.55*rnd(j+p.a));
    const x=p.x+r*Math.cos(a),z=p.z+r*Math.sin(a);
    const f=rnd(j*3-p.a),scale=.043+.149*f**2;
    pose.position.set(x,-z,height(x,z)+.008);
    pose.scale.set(scale*(.44+rnd(j+5)),scale*.83,scale*(.24+.58*f));
    pose.rotation.set(.46*rnd(j+4),-.24,a);pose.updateMatrix();
    debris.setMatrixAt(i,pose.matrix);
    const base=level.id==='alpine'?0xa3b0bb:level.id==='orbit'?0x646976:level.id==='solara'?0x937459:0x675e59;
    tint.setHex(base).multiplyScalar(.26+1.16*rnd(j+19));
    debris.setColorAt(i++,tint);
   }
  }
  debris.visible=true;debris.count=i;debris.instanceMatrix.needsUpdate=debris.instanceColor.needsUpdate=true;
 }
 // One coarse grid, plus densely packed 2x2 patches. A radius under 3.2
 // can touch at most five rows and five columns of tiles per pit.
 const cols=w/2,rows=h/2,step=2/n,points=(n+1)**2,perFace=n*n*6;
 const coarse=(cols+1)*(rows+1),indices=cols*rows*6;
 const capacity=Math.min(cols*rows,pitLimit*25);
 const residents=[],dirty=new Set(),wanted=new Set(),history=new Map();
 let mesh=null,positions,normals,colours,texcoords,faces,parked=null;
 function allocation(size,components,Type=Float32Array){
  return new T.BufferAttribute(new Type(size*components),components).setUsage(T.DynamicDrawUsage);
 }
 function diagonal(array,at,k,width){
  array[at]=k;array[at+1]=k+width;array[at+2]=k+1;
  array[at+3]=k+1;array[at+4]=k+width;array[at+5]=k+width+1;
 }
 // Three clears these ranges after the upload. Bound the list on long
 // seeks or multiple changes between two visible frames.
 function touch(attr,first,count){
  const from=first*attr.itemSize,size=count*attr.itemSize;
  const ranges=attr.updateRanges;
  if(ranges.length>=36){
   let lo=from,hi=from+size;
   for(const r of ranges){lo=Math.min(lo,r.start);hi=Math.max(hi,r.start+r.count);}
   attr.clearUpdateRanges();attr.addUpdateRange(lo,hi-lo);
  }else attr.addUpdateRange(from,size);
  attr.needsUpdate=true;
 }
 function mask(cell,hide){
  if(hide)faces.array.fill(0,cell*6,cell*6+6);
  else diagonal(faces.array,cell*6,cell+Math.floor(cell/cols),cols+1);
  touch(faces,cell*6,6);
 }
 function allocate(){
  const size=coarse+capacity*points;
  mesh=new T.BufferGeometry();
  positions=allocation(size,3);normals=allocation(size,3);
  colours=allocation(size,3);texcoords=allocation(size,2);
  faces=allocation(indices+capacity*perFace,1,size>65534?Uint32Array:Uint16Array);
  colours.array.fill(1);
  for(let v=0;v<=rows;v++)for(let u=0;u<=cols;u++){
   const k=u+v*(cols+1);
   positions.setXYZ(k,u*2-w/2,h/2-v*2,0);
   texcoords.setXY(k,u/cols,1-v/rows);normals.setXYZ(k,0,0,1);
   if(u<cols&&v<rows)diagonal(faces.array,6*(u+v*cols),k,cols+1);
  }
  for(let k=0;k<capacity;k++)for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   diagonal(faces.array,indices+perFace*k+6*(j*n+i),coarse+k*points+j*(n+1)+i,n+1);
  }
  mesh.setAttribute('position',positions);mesh.setAttribute('normal',normals);
  mesh.setAttribute('color',colours);mesh.setAttribute('uv',texcoords);
  mesh.setIndex(faces);
  mesh.boundingSphere=new T.Sphere(new T.Vector3(),Math.hypot(w/2,h/2,1));
  floor.geometry=mesh;
 }
 function visit(p,set){
  const minU=Math.max(0,Math.floor((p.x-p.r+w/2)*.5)),maxU=Math.min(cols-1,Math.floor((p.x+p.r+w/2)*.5));
  const minV=Math.max(0,Math.floor((p.z-p.r+h/2)*.5)),maxV=Math.min(rows-1,Math.floor((p.z+p.r+h/2)*.5));
  for(let v=minV;v<=maxV;v++)for(let u=minU;u<=maxU;u++)set.add(u+v*cols);
 }
 function release(cell){
  const slot=(offsets[cell]-coarse)/points;
  const tail=residents.pop();
  mask(cell,false);offsets[cell]=-1;
  if(tail===cell)return;
  residents[slot]=tail;
  const dst=coarse+slot*points,src=offsets[tail];
  for(const attr of [positions,normals,colours,texcoords]){
   const dim=attr.itemSize;
   attr.array.copyWithin(dst*dim,src*dim,(src+points)*dim);
   touch(attr,dst,points);
  }
  offsets[tail]=dst;
 }
 function patch(cell){
  const newCell=offsets[cell]<0;
  if(newCell){
   offsets[cell]=coarse+residents.length*points;residents.push(cell);mask(cell,true);
  }
  const start=offsets[cell],x0=(cell%cols)*2-w/2,z0=Math.floor(cell/cols)*2-h/2;
  const v=positions.array;
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
   const k=start+i+j*(n+1),x=x0+i*step,z=z0+j*step;
   positions.setXYZ(k,x,-z,field.sample(x,z,tint));
   colours.setXYZ(k,tint.r,tint.g,tint.b);
   if(newCell)texcoords.setXY(k,.5+x/w,.5-z/h);
  }
  // Central differences sample across seams. Both neighbours get the
  // same normal even when an impact lies exactly on a tile boundary.
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
   const k=start+i+j*(n+1),x=x0+i*step,z=z0+j*step,at=3*k+2;
   const left=i?v[at-3]:field.sample(x-step,z);
   const right=i<n?v[at+3]:field.sample(x+step,z);
   const up=j?v[at-3*(n+1)]:field.sample(x,z-step);
   const down=j<n?v[at+3*(n+1)]:field.sample(x,z+step);
   const nx=left-right,ny=down-up,len=1/Math.hypot(nx,ny,2*step);
   normals.setXYZ(k,nx*len,ny*len,2*step*len);
  }
  touch(positions,start,points);touch(colours,start,points);touch(normals,start,points);
  if(newCell)touch(texcoords,start,points);
 }
 function rebuild(){
  if(!mesh)allocate();
  else if(parked){parked=null;floor.geometry=mesh;}
  dirty.clear();wanted.clear();
  for(const old of history.keys())if(!field.pits.includes(old)){visit(old,dirty);history.delete(old);}
  for(const p of field.pits){
   visit(p,wanted);
   if(history.get(p)!==p.r){visit(p,dirty);history.set(p,p.r);}
  }
  for(let i=residents.length-1;i>=0;i--)if(!wanted.has(residents[i]))release(residents[i]);
  for(const cell of dirty)if(wanted.has(cell))patch(cell);
  mesh.setDrawRange(0,indices+residents.length*perFace);
  debrisRing();
 }
 function dig(x,z){
  if(!field.dig(x,z))return false;
  rebuild();return true;
 }
 function reset(){
  if(mesh)mesh.dispose();
  parked=mesh=positions=texcoords=colours=normals=faces=null;
  residents.length=0;offsets.fill(-1);history.clear();wanted.clear();dirty.clear();
  floor.geometry=flat;field.pits.length=0;debris.visible=false;debris.count=0;
 }
 // Seeking across several impacts should rebuild the mesh just once.
 function restore(events){
  const next=terrainRelief(level.id);
  for(const e of events)if(e.kind==='pit')next.dig(e.x,e.z);
  // The first comparison alternates between a completely flat floor and
  // the first crater. Detach its geometry without throwing away GPU buffers.
  // A round reset or closing the replay still releases the entire cache.
  if(!next.pits.length){
   if(mesh&&!parked){
    parked=field.pits.splice(0);
    floor.geometry=flat;debris.visible=false;debris.count=0;
   }
   return;
  }
  if(parked){
   field.pits.push(...parked);parked=null;
   floor.geometry=mesh;debris.visible=true;debris.count=field.pits.length*62;
  }
  // Retain the identities of unchanged pits, even after eviction.
  const shared=next.pits.map(p=>field.pits.find(old=>
   old.x===p.x&&old.z===p.z&&old.r===p.r)||p);
  if(shared.length===field.pits.length&&shared.every((p,i)=>p===field.pits[i]))return;
  field.pits.length=0;field.pits.push(...shared);rebuild();
 }
 return {dig,reset,height,restore,pits:field.pits,get count(){return field.pits.length;}};
}
