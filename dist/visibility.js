// A district can have tens of thousands of static instances. Three.js culls
// an entire InstancedMesh at once. Pack its visible cells into a second,
// persistent buffer so we can retain one submission per material/shape.
export function createSceneryCuller(T){
 const batches=[],frustum=new T.Frustum(),mirror=new T.Frustum();
 const clip=new T.Matrix4(),bounds=new T.Box3(),world=new T.Matrix4();
 const mainClip=new T.Matrix4(),mirrorClip=new T.Matrix4();
 let cached=false,mirrored=false;
 function register(mesh){
  const {geometry:g,count}=mesh;
  const triangles=(g.index?.count||g.attributes.position.count)/3;
  if(count<24||count*triangles<4700)return;
  if(!g.boundingBox)g.computeBoundingBox();
  const groups=new Map();
  // The transformed bounds, not just the centre, must intersect the frustum.
  // Long wires, pitched roofs and non-uniformly scaled trees often cross cells.
  for(let i=0;i<count;i++){
   mesh.getMatrixAt(i,world);
   const e=world.elements;
   const key=Math.floor(e[12]/10)+','+Math.floor(e[14]/10);
   let cell=groups.get(key);
   if(!cell){
    cell={box:new T.Box3(),indices:[],first:0,n:0,show:false};
    groups.set(key,cell);
   }
   bounds.copy(g.boundingBox).applyMatrix4(world);cell.box.union(bounds);
   cell.indices.push(i);
  }
  if(groups.size<4)return;
  // Keep the full stream intact for the shadow pass. It remains on the GPU
  // and never has to be rebuilt when a shadow refresh is due.
  const cells=[...groups.values()],matrices=mesh.instanceMatrix.array,colours=mesh.instanceColor.array;
  const transforms=new Float32Array(matrices.length),tints=new Float32Array(colours.length);
  let next=0;
  for(const cell of cells){
   cell.first=next;cell.n=cell.indices.length;cell.box.expandByScalar(.12);
   for(const i of cell.indices){
    transforms.set(matrices.subarray(i*16,i*16+16),next*16);
    tints.set(colours.subarray(i*3,i*3+3),next*3);next++;
   }
   cell.indices=null;
   cell.transforms=transforms.subarray(cell.first*16,next*16);
   cell.tints=tints.subarray(cell.first*3,next*3);
  }
  // Identical instance order in both passes keeps coplanar paint stable.
  matrices.set(transforms);colours.set(tints);
  mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;
  const draw=new T.InstancedMesh(g,mesh.material,count);
  draw.instanceMatrix.setUsage(T.DynamicDrawUsage);
  draw.instanceColor=new T.InstancedBufferAttribute(new Float32Array(tints.length),3).setUsage(T.DynamicDrawUsage);
  draw.receiveShadow=mesh.receiveShadow;
  draw.frustumCulled=false;draw.matrixAutoUpdate=false;draw.count=0;draw.visible=false;
  mesh.parent.add(draw);
  batches.push({mesh,draw,cells});cached=false;
 }
 function project(camera,planeSet,prior){
  camera.updateMatrixWorld();
  clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  if(cached&&prior.equals(clip))return false;
  planeSet.setFromProjectionMatrix(prior.copy(clip));return true;
 }
 function dirty(attr,count){
  attr.clearUpdateRanges();attr.addUpdateRange(0,count*attr.itemSize);attr.needsUpdate=true;
 }
 function update(camera,reflection,shadow){
  if(!shadow){
   const moved=project(camera,frustum,mainClip);
   const changed=reflection&&project(reflection,mirror,mirrorClip);
   if(cached&&!moved&&!changed&&mirrored===!!reflection)return;
   mirrored=!!reflection;cached=true;
  }else cached=false;
  for(const b of batches){
   const {mesh,draw,cells}=b;
   mesh.visible=shadow;
   if(shadow){draw.visible=false;continue;}
   let changed=false;
   for(let i=0;i<cells.length;i++){
    const c=cells[i];
    const show=frustum.intersectsBox(c.box)||!!reflection&&mirror.intersectsBox(c.box);
    if(show!==c.show){changed=true;c.show=show;}
   }
   if(changed){
    let visible=0;
    for(let i=0;i<cells.length;i++){
     const c=cells[i];if(!c.show)continue;
     draw.instanceMatrix.array.set(c.transforms,visible*16);
     draw.instanceColor.array.set(c.tints,visible*3);
     visible+=c.n;
    }
    draw.count=visible;
    if(visible){dirty(draw.instanceMatrix,visible);dirty(draw.instanceColor,visible);}
   }
   draw.visible=draw.count>0;
  }
 }
 return {register,update};
}

// Only fully opaque architectural blocks are eligible. Test a plane just
// inside the near face of each block against an envelope around the whole
// animated rig (including its contact shadow, marker and accessories).
export const actorEnvelope=Object.freeze({radius:1.68,bottom:-.34,top:2.66});
export function createCrowdCuller(level){
 const walls=level.solids.filter(b=>b.type==='building'||b.type==='wing'||
  level.id==='port'&&b.type==='container'||level.id==='akari'&&b.type==='kiosk')
  .map(b=>({x:b.x,z:b.z,w:b.w*.5-.055,d:b.d*.5-.055,top:b.h-.055}));
 const hidden=[],r=actorEnvelope.radius;
 function covered(depth,across,offset,toWall,span,eyeY,base,top){
  if(offset<=.08||depth<=offset+r)return false;
  // Perspective extremes occur at the near or far corners. The whole
  // projected box must fit inside a SINGLE face, even beside a doorway.
  const near=offset/(depth-r),far=offset/(depth+r);
  if(Math.abs(across*near-toWall)+r*near>=span||
     Math.abs(across*far-toWall)+r*far>=span)return false;
  const low=base+actorEnvelope.bottom-eyeY,high=base+actorEnvelope.top-eyeY;
  return eyeY+low*(low<0?near:far)>.035&&eyeY+high*(high>0?near:far)<top;
 }
 function obscured(eye,p){
  const dx=p.x-eye.x,dz=p.z-eye.z,sx=dx<0?-1:1,sz=dz<0?-1:1;
  for(let i=0;i<walls.length;i++){
   const b=walls[i],x=b.x-eye.x,z=b.z-eye.z;
   if(covered(sx*dx,dz,sx*x-b.w,z,b.d,eye.y,p.y,b.top)||
      covered(sz*dz,dx,sz*z-b.d,x,b.w,eye.y,p.y,b.top))return true;
  }
  return false;
 }
 function mask(eye,models){
  for(const {g} of models.values()){
   if(g.visible&&obscured(eye,g.position)){
    g.visible=false;hidden.push(g);
   }
  }
 }
 function restore(){
  while(hidden.length)hidden.pop().visible=true;
 }
 return {obscured,mask,restore};
}
