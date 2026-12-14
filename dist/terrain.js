// The render mesh and game floor sample the same short list of craters.
// Flat parts remain coarse. Only 2-unit tiles touched by an impact get
// new vertices. Local coordinates of PlaneGeometry are (x,-z,height).
const pitLimit=16;
export function terrainRelief(type){
 const pits=[];
 const snow=type==='alpine',metal=type==='orbit';
 const depth=snow?.42:metal?.185:.31;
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
   const valley=Math.max(0,1-(d/.65)**2);
   const rim=Math.max(0,1-Math.abs(d-.675)/.192);
   const h=-depth*valley**1.47+rim*rim*(snow?.105:.084)*(1+.63*grit);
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
   if(close.r>=1.91)return false;
   close.r=1.91;
  }else{
   if(pits.length===pitLimit)pits.shift();
   pits.push({x,z,r:snow?1.82:metal?1.43:1.64,a:x*.87+z*1.64});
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
    const f=rnd(j*3-p.a),scale=.024+.094*f**2;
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
 function rebuild(){
  const active=new Set();
  for(const {x,z,r} of field.pits){
   for(let u=Math.floor((x-r+w/2)/2);u<=(x+r+w/2)/2;u++){
    for(let v=Math.floor((z-r+h/2)/2);v<=(z+r+h/2)/2;v++){
     if(u>=0&&v>=0&&u<w/2&&v<h/2)active.add(u+v*w/2);
    }
   }
  }
  const coarse=w*h/4-active.size;offsets.fill(-1);
  const size=coarse*4+active.size*(n+1)**2;
  const pts=new Float32Array(size*3),uv=new Float32Array(size*2),colour=new Float32Array(size*3);
  const faces=new (size>65534?Uint32Array:Uint16Array)((coarse+active.size*n*n)*6);
  let a=0,b=0;
  for(let v=0;v<h/2;v++)for(let u=0;u<w/2;u++){
   const fine=active.has(u+v*w/2),s=fine?n:1;
   if(fine)offsets[u+v*w/2]=a;
   for(let j=0;j<=s;j++)for(let i=0;i<=s;i++){
    const x=(u+i/s)*2-w/2,z=(v+j/s)*2-h/2;
    pts[a*3]=x;pts[a*3+1]=-z;pts[a*3+2]=fine?field.sample(x,z,tint):0;
    uv[a*2]=.5+x/w;uv[a*2+1]=.5-z/h;
    colour[a*3]=fine?tint.r:1;colour[a*3+1]=fine?tint.g:1;colour[a*3+2]=fine?tint.b:1;
    if(i<s&&j<s){
     const c=a+s+1;
     faces[b++]=a;faces[b++]=c;faces[b++]=a+1;
     faces[b++]=a+1;faces[b++]=c;faces[b++]=c+1;
    }
    a++;
   }
  }
  const mesh=new T.BufferGeometry();
  mesh.setAttribute('position',new T.BufferAttribute(pts,3));
  mesh.setAttribute('uv',new T.BufferAttribute(uv,2));
  mesh.setAttribute('color',new T.BufferAttribute(colour,3));
  mesh.setIndex(new T.BufferAttribute(faces,1));
  mesh.computeVertexNormals();mesh.computeBoundingSphere();
  if(floor.geometry!==flat)floor.geometry.dispose();
  floor.geometry=mesh;debrisRing();
 }
 function dig(x,z){
  if(!field.dig(x,z))return;
  rebuild();
 }
 function reset(){
  if(floor.geometry!==flat)floor.geometry.dispose();
  floor.geometry=flat;field.pits.length=0;debris.visible=false;debris.count=0;
 }
 return {dig,reset,height,get count(){return field.pits.length;}};
}
