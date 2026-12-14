import {groundY} from './maps.js';
import {previewShots} from './flair.js';
import {WEAPONS} from './core.js';

// A single instanced draw per scene. The gold, dark centre and moving
// highlights are readable even in the unlit corners of the night map.
function brassMesh(T,capacity){
 const bands=[
  [0,-.5,0x92602b],[.165,-.5,0xffca6b],[.19,-.467,0xffedb2],
  [.19,-.398,0xebad4b],[.163,-.38,0x73451e],[.164,-.326,0x834419],
  [.186,-.305,0xffd479],[.174,.452,0xf6b754],[.17,.5,0xffedb0],
  [.131,.5,0xe7b968],[.128,.424,0x502903],[.12,.033,0x20120a],[0,.033,0x20120a]
 ];
 const geo=new T.LatheGeometry(bands.map(([r,y])=>new T.Vector2(r,y)),12);
 const tint=new T.BufferAttribute(new Float32Array(geo.attributes.position.count*3),3);
 const c=new T.Color();
 for(let i=0;i<tint.count;i++){
  c.setHex(bands[i%bands.length][2]);tint.setXYZ(i,c.r,c.g,c.b);
 }
 geo.setAttribute('color',tint);
 const material=new T.ShaderMaterial({vertexColors:true,
  vertexShader:`
   varying vec3 brass,axis,eye;
   void main(){
    vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);
    axis=normalize(normalMatrix*mat3(instanceMatrix)*normal);
    eye=-p.xyz;
    brass=color;
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`
   varying vec3 brass,axis,eye;
   void main(){
    vec3 n=normalize(axis);
    vec3 r=reflect(-normalize(eye),n);
    float band=dot(r,vec3(-.39,.81,.44));
    float gleam=pow(max(0.,1.-abs(band-.56)),13.);
    float light=.54+.29*n.y+.34*max(0.,band)+.38*abs(r.x);
    vec3 gold=brass*light+vec3(1.,.87,.57)*gleam*brass.r*1.38;
    gl_FragColor=vec4(gold,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 });
 const mesh=new T.InstancedMesh(geo,material,capacity);
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
 mesh.name='Spinning brass';mesh.frustumCulled=false;mesh.visible=false;mesh.count=0;
 return mesh;
}

const brassAnchors={
 ar:[.042,-.007,-.252],swift:[.04,-.009,-.226],forge:[.047,-.006,-.292],
 sniper:[.041,-.01,-.236],nival:[.044,-.006,-.251],
 pistol:[.031,.002,-.267],crown:[.027,-.026,-.244]
};
export const brassRelease=.32;
function brassNoise(i){
 const f=Math.sin(3.19+i*135.741)*4125.169;
 return f-Math.floor(f);
}

// The first-person overlay uses its own projection. Preserve the on-screen
// origin when moving into the map, then let the camera turn independently.
export function projectBrass(out,model,viewCamera,camera){
 out.fromArray(brassAnchors[model.key]);
 model.g.localToWorld(out);
 const ratio=viewCamera.projectionMatrix.elements[5]/camera.projectionMatrix.elements[5];
 out.x*=ratio;out.y*=ratio;
 return out.applyQuaternion(camera.quaternion).add(camera.position);
}

export function createCasings(T,parent,capacity=96){
 const mesh=brassMesh(T,capacity),pose=new T.Object3D(),target=new T.Vector3();
 parent.add(mesh);
 const slots=Array.from({length:capacity},()=>({
  p:new T.Vector3(),v:new T.Vector3(),r:new T.Vector3(),spin:new T.Vector3(),active:false
 }));
 let cursor=0,sequence=0,previewCount=0;
 function launch(s,key,origin,q,sign,index,own){
  const wheel=key==='crown',n=index*7;
  const a=brassNoise(n),b=brassNoise(n+1),c=brassNoise(n+2),d=brassNoise(n+3);
  s.own=own;s.active=true;s.asleep=false;s.age=0;s.hits=0;
  s.life=(own?4.3:2.4)+a*.74;
  s.size=(key==='forge'?.054:WEAPONS[key].side||key==='swift'?.041:.049)*(own?1:.92);
  s.p.copy(origin);
  s.v.set(sign*(wheel?.48+1.29*a:1.34+.84*a),wheel?.25+.85*b:1.45+1.02*b,
   wheel?-.79+c*1.34:-.35+c*.54);
  if(q)s.v.applyQuaternion(q);
  s.r.set(.46+a*2.2,3*b,sign*(.37+c*2.3));
  s.spin.set(15+24*c,-13+29*d,sign*(22+19*b));
 }
 function emit(key,origin,rotation,sign=1,own=false,count=1){
  if(!brassAnchors[key])return;
  for(let j=0;j<Math.min(count,6);j++){
   const slot=slots[cursor];
   cursor=(cursor+1)%capacity;
   launch(slot,key,origin,rotation,sign,++sequence,own);
  }
 }
 function integrate(s,dt,level,contact){
  const {p,v,r,spin}=s;
  const x=p.x,z=p.z;
  p.addScaledVector(v,dt);p.y-=5.8*dt*dt;v.y-=11.6*dt;
  r.addScaledVector(spin,dt);
  const ground=groundY(level,p.x,p.z);
  let floor=ground;
  for(const b of level.solids){
   const w=b.w*.5,d=b.d*.5;
   if(Math.abs(p.x-b.x)>w||Math.abs(p.z-b.z)>d||p.y<(b.bottom||0))continue;
   if(p.y>=b.h-.035){floor=Math.max(floor,b.h);continue;}
   if(Math.abs(x-b.x)>w){p.x=x;v.x*=-.52;}
   if(Math.abs(z-b.z)>d){p.z=z;v.z*=-.52;}
  }
  const base=floor+s.size*.185;
  if(p.y>base||v.y>0)return;
  p.y=base;s.hits++;
  if(contact)contact(p,s.size,s.hits,-v.y,s.own,floor);
  v.y*=-.36;v.x*=.61;v.z*=.61;spin.multiplyScalar(.51);
  if(s.hits>=3||v.y<.36){
   r.set(0,r.y,Math.PI*.5);
   s.asleep=true;s.onGround=floor===ground;
  }
 }
 function draw(s,i){
  pose.position.copy(s.p);
  pose.rotation.set(s.r.x,s.r.y,s.r.z);
  pose.scale.setScalar(s.size*Math.min(1,(s.life-s.age)/.29));
  pose.updateMatrix();mesh.setMatrixAt(i,pose.matrix);
 }
 function finish(n){
  mesh.count=n;mesh.visible=n>0;
  if(n)mesh.instanceMatrix.needsUpdate=true;
 }
 function advance(dt,level,contact){
  let n=0;
  for(const s of slots){
   if(!s.active)continue;
   s.age+=dt;
   if(s.age>=s.life){s.active=false;continue;}
   // Bound the integration interval on slow frames. Resting particles
   // remain visible without running any more collision tests.
   for(let left=Math.min(dt,.15);left>1e-8&&!s.asleep;){
    const step=Math.min(left,1/90);
    integrate(s,step,level,contact);left-=step;
   }
   draw(s,n++);
  }
  finish(n);
 }
 // Re-seat resting instances only when the mesh changes. No extra
 // rebounds or duplicate audio when a crater is added or recycled.
 function refit(level){
  for(const s of slots)if(s.active&&s.asleep&&s.onGround){
   s.p.y=groundY(level,s.p.x,s.p.z)+s.size*.185;
  }
 }
 function clear(){
  for(const s of slots)s.active=false;
  cursor=sequence=previewCount=0;finish(0);
 }

 // Cache the pose at each cue in the studio. Sampling by absolute time
 // makes scrubbing backwards identical to playing a clip from the start.
 function prepare(model,action,duration,setPose){
  clear();
  const key=model.key,wheel=key==='crown';
  if(action!==(wheel?'reload':'fire'))return;
  previewCount=Math.min(capacity,wheel?WEAPONS[key].mag:previewShots.length);
  for(let i=0;i<previewCount;i++){
   const cue=wheel?duration*brassRelease:previewShots[i];
   setPose(cue);model.g.updateMatrix();
   target.fromArray(brassAnchors[key]).applyMatrix4(model.g.matrix);
   const slot=slots[i];
   launch(slot,key,target,null,1,i+1,true);
   slot.cue=cue;
   slot.origin??=new T.Vector3();slot.origin.copy(slot.p);
   slot.angle??=new T.Vector3();slot.angle.copy(slot.r);
  }
 }
 function seek(t){
  let n=0;
  for(let i=0;i<previewCount;i++){
   const s=slots[i],age=t-s.cue;
   if(age<0||age>.76)continue;
   s.age=age;s.p.copy(s.origin).addScaledVector(s.v,age);
   s.p.y-=5.8*age*age;s.r.copy(s.angle).addScaledVector(s.spin,age);
   draw(s,n++);
  }
  finish(n);
 }
 return {emit,advance,refit,clear,prepare,seek,get count(){return mesh.count;}};
}
