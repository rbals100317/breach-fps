import {deformFloor} from './terrain.js';
import {groundY} from './maps.js';
import {imprintCell,imprintTexture,markKinds} from './imprints.js';

// Record actual façade planes during batching. The ray first hits a coarse
// map collider. Resolve the visible surface in a small spatial bin so that
// marks sit on the paint, trim, panes and door panels in front of it.
export function surfaceIndex(){
 const bins=new Map(),panes=[];
 const cell=(x,z)=>Math.floor(x/4)+Math.floor(z/4)*128;
 function register(x,y,z,w,h,d,angle,type){
  if(y<.14||y>16||w<.14||h<.14||Math.abs(x)>45||Math.abs(z)>53)return;
  const nx=Math.round(Math.sin(angle)),nz=Math.round(Math.cos(angle));
  const glass=(type==='glass'||type==='window')&&d<.17&&w>.32&&h>.22;
  const p={x:x+nx*d/2,z:z+nz*d/2,y,nx,nz,w,h,glass,type};
  if(glass){
   // Most shop fronts have a single brighter inset at the top of the
   // original pane. Both layers fracture as one sheet.
   const match=panes.at(-1);
   if(match&&match.nx===nx&&match.nz===nz&&Math.abs(match.x-x)<.09&&Math.abs(match.z-z)<.09&&
      Math.abs(match.y-y)+h/2<match.h/2+.02&&w<=match.w+.02){
    match.x=p.x;match.z=p.z;return;
   }
   p.index=panes.length;panes.push(p);
  }
  const dw=Math.abs(nz)*w*.5,dd=Math.abs(nx)*w*.5;
  for(let i=Math.floor((x-dw-.9)/4);i<=Math.floor((x+dw+.9)/4);i++){
   for(let j=Math.floor((z-dd-.9)/4);j<=Math.floor((z+dd+.9)/4);j++){
    const id=i+j*128;if(!bins.has(id))bins.set(id,[]);bins.get(id).push(p);
   }
  }
 }
 function trace(point,ray){
  const items=bins.get(cell(point.x,point.z));
  let best=null,offset=.14;
  if(items)for(const p of items){
   const denom=ray.x*p.nx+ray.z*p.nz;
   if(denom>=-.035)continue;
   const t=((p.x-point.x)*p.nx+(p.z-point.z)*p.nz)/denom;
   if(t>offset||t< -Math.min(2.2,.83/-denom))continue;
   const x=point.x+ray.x*t,y=point.y+ray.y*t,z=point.z+ray.z*t;
   const u=(x-p.x)*p.nz-(z-p.z)*p.nx,v=y-p.y;
   if(Math.abs(u)>p.w*.5||Math.abs(v)>p.h*.5)continue;
   best={p,x,y,z,u:u/p.w+.5,v:v/p.h+.5};offset=t;
  }
  return best;
 }
 return {register,trace,panes};
}

const fractureVertex=`
 attribute vec4 damage;
 flat varying vec4 mark;
 varying vec2 coord;
 void main(){
  mark=damage;coord=uv;
  gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
 }`;
const fractureFragment=`
 flat varying vec4 mark;
 varying vec2 coord;
 float hash(float k){return fract(sin(k*127.169+mark.w*37.21)*4375.335);}
 // Fracture planes leave long triangular remnants attached to the frame.
 // Use the local distance along each edge so a corner impact never
 // produces dense, regular teeth on the opposite edge of the pane.
 float shards(float t){
  float k=floor(t),f=fract(t);
  float cut=.18+.64*hash(k+383.);
  float wedge=min(f/cut,(1.-f)/(1.-cut));
  float height=hash(k+16.);
  return wedge*height*height;
 }
 void main(){
  vec2 uv=coord;
  vec2 d=(uv-mark.xy)*vec2(mark.z,1.);
  float r=length(d),angle=atan(d.y,d.x+.000001);
  float spokes=angle*3.1831+mark.w+.091*sin(37.*r+sin(4.*angle))+.057*sin(73.*r);
  float k=floor(spokes),t=fract(spokes);
  float facet=hash(k);
  float width=max(.002,min(.018,length(fwidth(d))*.63));
  float line=min(t,1.-t)*r*.315;
  float hoop=log(max(.02,r))*4.1+facet*4.+t*(hash(k+1.)-.5)*1.82;
  float web=abs(fract(hoop)-.5)*r*.21;
  float crack=min(line,mix(.22,web,step(.49,hash(k+floor(hoop)))));
  float threads=(1.-smoothstep(.0,width,crack))*(1.-smoothstep(.11,.82,r));
  float edge=min(min(uv.x,1.-uv.x)*mark.z,min(uv.y,1.-uv.y));
  float rough=.047+.051*facet+.085*abs(t-.4)+.068*step(.78,facet);
  rough+=.019*sin(57.*angle+9.*t)*smoothstep(.12,.45,r);
  if(mark.w<0.){
   vec2 rail=min(uv,1.-uv)*vec2(mark.z,1.);
   float path=rail.x<rail.y?uv.y+step(.5,uv.x)*11.:uv.x*mark.z+step(.5,uv.y)*19.+6.;
   path+=.46*mark.w;
   float corner=1.-smoothstep(0.,.24,max(rail.x,rail.y));
   rough=.013+.157*shards(path*6.)+.056*shards(path*15.3)+.019*shards(path*37.)+.115*corner;
   facet=hash(floor(path*11.));
  }
  float delta=mark.w<0.?edge-rough:rough*(.61+facet)-r;
  float chip=1.-smoothstep(.0,width*2.,abs(delta));
  float hole=smoothstep(-width,width,delta);
  // Dull, recessed interior behind the missing facets. The wall behind
  // the pane remains the original, impassable building.
  float shade=smoothstep(.0,.105,edge)*(.4+.21*step(.27,uv.y)+.24*step(.73,uv.x+.14*uv.y));
  shade*=.52+.48*smoothstep(.04,.065,abs(uv.x-.19)-.031*uv.y);
  vec3 backing=mix(vec3(.004,.008,.013),vec3(.021,.037,.044),shade*uv.y);
  vec3 colour=mix(vec3(.42,.7,.81),vec3(.91,.97,1.),facet);
  float haze=(.048+.155*facet)*(1.-smoothstep(.08,.59,r));
  float alpha=max(haze,max(.87*threads,chip));
  if(mark.w<0.)alpha=max(.088+.13*facet,max(.68*threads,chip*.79));
  colour=mix(colour,backing,hole*(1.-chip));
  alpha=max(alpha,hole);
  if(alpha<.01)discard;
  gl_FragColor=vec4(colour,alpha);
  #include <colorspace_fragment>
 }`;
const pitFragment=`
 flat varying vec4 mark;
 varying vec2 coord;
 uniform sampler2D stamps;
 void main(){
  // Transparent gutters separate tiles. Fade a mark once it occupies
  // fewer than four pixels, before mip levels mix neighbouring cells.
  vec4 texel=texture2D(stamps,(mark.xy+coord)*.25);
  texel.a*=1.-smoothstep(.18,.45,length(fwidth(coord)));
  if(texel.a<.014)discard;
  gl_FragColor=texel;
  #include <colorspace_fragment>
 }`;

export function createScars(T,root,level,floor,index){
 const relief=deformFloor(T,floor,level);
 const dummy=new T.Object3D(),axis=new T.Vector3(0,0,1),normal=new T.Vector3();
 function decals(capacity,fragmentShader){
  const geo=new T.PlaneGeometry(1,1);
  const data=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('damage',data);
  const mat=new T.ShaderMaterial({vertexShader:fractureVertex,fragmentShader,
   transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
  const mesh=new T.InstancedMesh(geo,mat,capacity);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.count=0;mesh.visible=false;mesh.frustumCulled=false;mesh.renderOrder=1;root.add(mesh);
  function write(i,a,b,c,d){
   dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
   data.setXYZW(i,a,b,c,d);mesh.count=Math.max(i+1,mesh.count);
   mesh.instanceMatrix.needsUpdate=data.needsUpdate=mesh.visible=true;
  }
  return {mesh,write};
 }
 const cracks=decals(Math.max(1,index.panes.length),fractureFragment),spots=decals(256,pitFragment);
 spots.mesh.material.uniforms.stamps={value:imprintTexture(T)};
 const broken=new Map();
 const splinters=Array.from({length:216},()=>({life:0,p:new T.Vector3(),v:new T.Vector3()}));
 const splinterGeo=new T.BufferGeometry();
 splinterGeo.setAttribute('position',new T.Float32BufferAttribute([-.58,-.31,0,.53,-.42,0,.22,.75,.16],3));
 splinterGeo.computeVertexNormals();
 splinterGeo.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,0,1],2));
 const glassMat=new T.ShaderMaterial({
  side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
  vertexShader:`
   varying vec2 p;varying float highlight;
   void main(){
    p=uv;
    vec4 v=modelViewMatrix*instanceMatrix*vec4(position,1.);
    vec3 n=normalize(normalMatrix*mat3(instanceMatrix)*normal);
    vec3 r=reflect(normalize(v.xyz),n);
    highlight=.11+.34*abs(r.y)+.74*pow(max(0.,1.-abs(r.x+.16-r.z*.4)),6.);
    gl_Position=projectionMatrix*v;
   }`,
  fragmentShader:`
   varying vec2 p;varying float highlight;
   void main(){
    float d=min(1.-p.x-p.y,min(p.x,p.y));
    float glint=1.-smoothstep(.01,.071,d);
    gl_FragColor=vec4(mix(vec3(.20,.44,.56)*highlight,vec3(.92,.97,1.),glint),min(.92,.16+.48*highlight+.37*glint));
    #include <colorspace_fragment>
   }`
 });
 const pieces=new T.InstancedMesh(splinterGeo,glassMat,splinters.length);
 pieces.instanceMatrix.setUsage(T.DynamicDrawUsage);
 pieces.visible=false;pieces.frustumCulled=false;pieces.count=0;pieces.renderOrder=2;root.add(pieces);
 const marks=new Uint8Array(256);
 const zeroScale=new T.Matrix4().makeScale(0,0,0);
 let cursor=0,fragment=0,clock=0;
 function erase(slot){
  listener?.('wipe',{id:slot,x:0,z:0});
  marks[slot]=0;spots.mesh.setMatrixAt(slot,zeroScale);spots.mesh.instanceMatrix.needsUpdate=true;
 }
 function refit(){
  const m=spots.mesh.instanceMatrix.array;
  for(let i=0;i<spots.mesh.count;i++)if(marks[i]===2){
   const j=16*i+12,x=m[j],z=m[j+2];
   if(Math.abs(m[j+1]-.006-relief.height(x,z))>.025)erase(i);
  }
 }
 const noise=k=>{const x=Math.sin(16.27*k+11.52)*4137.461;return x-Math.floor(x);};
 function startShard(s,p,point,large,j){
   const a=noise(j),b=noise(j+58),c=noise(j+249),lateral=(b-.5)*3.2;
   const width=large?p.w*.86:.17;
   s.p.set(large?p.x:point.x,large?p.y:point.y,large?p.z:point.z);
   s.p.x+=p.nz*(b-.5)*width;s.p.z-=p.nx*(b-.5)*width;
   s.p.y+=(c-.5)*(large?p.h:.14);
   s.size=(large?.111:.061)*(.16+a*a);
   s.v.set(p.nx*(.47+1.7*a)+lateral*p.nz,1.67*c,p.nz*(.47+1.7*a)-lateral*p.nx);
   s.phase=j*2.56;s.life=1.34+.74*b;s.bounced=false;
 }
 function scatter(p,point,large){
  for(let i=0;i<(large?34:15);i++){
   const j=++fragment;
   startShard(splinters[j%splinters.length],p,point,large,j);
  }
 }
 function setShard(s,elapsed,n){
  const age=elapsed*8+s.phase;
  dummy.position.copy(s.p);
  dummy.rotation.set(s.life<.54?1.56:age*.93,age*.74,s.phase+age*.72);
  dummy.scale.set(s.size*(.32+.56*noise(4+s.phase)),s.size*(.7+noise(s.phase)),s.size).multiplyScalar(Math.max(0,Math.min(1,s.life*3.8)));
  dummy.updateMatrix();pieces.setMatrixAt(n,dummy.matrix);
 }
 // Rebuild the arc and a single short bounce from elapsed time. This
 // makes reverse playback independent of the viewer's frame rate.
 const contact=new T.Vector3();
 function replayGlass(events,tick,still=false){
  let n=0;
  if(!still)for(let i=events.length-1;i>=0&&n<splinters.length;i--){
   const e=events[i],elapsed=(tick-e.t)/60;
   if(elapsed>=2.08)break;
   const large=e.kind==='glass';
   if(elapsed<0||!large&&e.kind!=='crack')continue;
   const p=index.panes[e.id];
   if(!p||Math.abs(e.x-p.x)>.02||Math.abs(e.z-p.z)>.02)continue;
   const across=(e.u-.5)*p.w;
   contact.set(p.x+p.nz*across,p.y+(e.v-.5)*p.h,p.z-p.nx*across);
   for(let k=0;k<(large?34:15)&&n<splinters.length;k++){
    const s=splinters[n];startShard(s,p,contact,large,1+k+43*e.id+e.t);
    s.life-=elapsed;if(s.life<=0)continue;
    const y=groundY(level,s.p.x,s.p.z)||relief.height(s.p.x,s.p.z);
    const g=12.6,down=Math.sqrt(s.v.y*s.v.y+2*g*Math.max(0,s.p.y-y-.012));
    const first=(s.v.y+down)/g,speed=down*.22,second=2*speed/g;
    const after=Math.max(0,elapsed-first),bounce=Math.min(second,after);
    const horizontal=Math.min(elapsed,first)+bounce*.44;
    s.p.x+=s.v.x*horizontal;s.p.z+=s.v.z*horizontal;
    s.p.y=after>0?y+.012+speed*bounce-g*.5*bounce*bounce:
     s.p.y+s.v.y*elapsed-g*.5*elapsed*elapsed;
    if(after>second)s.life=Math.min(s.life,.53-(after-second));
    if(s.life<=0)continue;
    s.p.y=Math.max(s.p.y,.012+(groundY(level,s.p.x,s.p.z)||relief.height(s.p.x,s.p.z)));
    setShard(s,elapsed,n++);
   }
  }
  pieces.count=n;pieces.visible=n>0;
  if(n)pieces.instanceMatrix.needsUpdate=true;
 }
 function step(dt){
  if(!fragment)return;
  let n=0;clock+=dt;
  for(const s of splinters){
   if(s.life<=0)continue;
   s.life-=dt;s.p.addScaledVector(s.v,dt);s.v.y-=12.6*dt;
   const y=groundY(level,s.p.x,s.p.z)||relief.height(s.p.x,s.p.z);
   if(s.p.y<y+.012){
    s.p.y=y+.012;
    if(!s.bounced){s.v.multiplyScalar(.44);s.v.y*=-.5;s.bounced=true;}
    else{s.v.set(0,0,0);s.life=Math.min(.53,s.life);}
   }
   setShard(s,clock,n++);
  }
  pieces.count=n;pieces.visible=n>0;
  if(n)pieces.instanceMatrix.needsUpdate=true;
  else fragment=clock=0;
 }
 let listener=null;
 function breakPane(hit,shatter=false,silent=false){
  const {p,u,v}=hit;
  let info=broken.get(p);
  if(info?.gone)return false;
  if(!info){info={slot:broken.size,u,v};broken.set(p,info);}
  else shatter=true;
  info.gone=shatter;
  if(shatter&&info.spot!==undefined&&cursor-info.spot<=marks.length)erase(info.spot%marks.length);
  dummy.position.set(p.x+.008*p.nx,p.y,p.z+.008*p.nz);
  dummy.rotation.set(0,Math.atan2(p.nx,p.nz),0);
  dummy.scale.set(p.w,p.h,1);
  cracks.write(info.slot,info.u,info.v,p.w/p.h,(shatter?-1:1)*(.1+noise(p.index)*4.6));
  if(!silent){
   listener?.(shatter?'glass':'crack',{x:p.x,z:p.z,id:p.index,u,v});
   scatter(p,hit,shatter);
  }
  return true;
 }
 function mark(point,n,type,size,terrain=false,silent=false){
  const cell=imprintCell(type,cursor,size);
  if(!silent&&listener)listener('print',{id:cursor,x:point.x,y:point.y,z:point.z,
   ink:Math.max(0,markKinds.indexOf(type)),
   nx:n.x,ny:n.y,nz:n.z,size,terrain,metal:type==='metal'||type==='glass'});
  marks[cursor%marks.length]=terrain?2:1;
  dummy.position.copy(point).addScaledVector(n,.006);
  dummy.quaternion.setFromUnitVectors(axis,n);dummy.rotateZ(type==='wood'?.04*Math.sin(cursor):cursor*2.4);
  dummy.scale.set(size,size,1);
  spots.write(cursor%256,cell%4,Math.floor(cell/4),0,0);
  cursor++;
 }
 function strike(hit,ray){
  normal.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
  const face=Math.abs(normal.y)<.3?index.trace(hit.point,ray):null;
  const point=face?new T.Vector3(face.x,face.y,face.z):hit.point;
  if(face)normal.set(face.p.nx,0,face.p.nz);
  const glass=face?.p.glass&&breakPane(face);
  const ground=hit.object===floor;
  const surface=glass?'glass':ground?(level.id==='alpine'?'powder':level.id==='orbit'?'metal':'stone'):
    ['wood','timber'].includes(face?.p.type)?'wood':['metal','paint'].includes(face?.p.type)?'metal':'stone';
  if(!glass||!broken.get(face.p).gone){
   if(glass)broken.get(face.p).spot=cursor;
   const size=glass?.102:(.158+.045*noise(cursor))*(surface==='powder'?1.36:surface==='wood'?1.15:1);
   mark(point,normal,surface,size,ground);
  }
  return {point,glass,normal,shattered:!!(glass&&broken.get(face.p)?.gone),surface};
 }
 function blast(e){
  const base=groundY(level,e.x,e.z);
  if(e.y-base<1.46){
   if(base===0){
    if(relief.dig(e.x,e.z)){
     refit();listener?.('pit',e);
    }
   }
   else mark(new T.Vector3(e.x,base,e.z),normal.set(0,1,0),'metal',1.36);
  }
  let cracked=0;
  for(const p of index.panes){
   const x=e.x-p.x,y=e.y-p.y,z=e.z-p.z;
   if(x*p.nx+z*p.nz<0||x*x+y*y+z*z>7.8)continue;
   if(breakPane({p,u:.5,v:.5,x:p.x,y:p.y,z:p.z},true))cracked++;
  }
  return cracked;
 }
 function clear(){relief.reset();clearMarks();}
 function clearMarks(){
  broken.clear();marks.fill(0);cursor=clock=fragment=0;
  for(const m of [spots.mesh,cracks.mesh,pieces]){m.visible=false;m.count=0;}
  for(const s of splinters)s.life=0;
 }
 function snapshot(){
  return {marks:marks.reduce((count,x)=>count+(x?1:0),0),panes:index.panes.length,damaged:broken.size,shattered:[...broken.values()].filter(v=>v.gone).length,
   pits:relief.count,fragments:pieces.count};
 }
 function restore(events){
  clearMarks();
  relief.restore(events);
  for(const e of events)if(e.kind==='glass'||e.kind==='crack'){
   const p=index.panes[e.id];
   if(p&&Math.abs(e.x-p.x)<.02&&Math.abs(e.z-p.z)<.02)
    breakPane({p,u:e.u,v:e.v},e.kind==='glass',true);
  }
 }
 // Already resolved surface coordinates. Reuse the decal batch without
 // repeating raycasts or changing the active geometry and pane states.
 const savedPoint=new T.Vector3();
 function repaint(items){
  marks.fill(0);cursor=0;spots.mesh.count=0;spots.mesh.visible=false;
  // Seeking can leave gaps between live slots. Clear their old transforms.
  spots.mesh.instanceMatrix.array.fill(0);
  for(const e of items){
   cursor=e.id;
   mark(savedPoint.set(e.x,e.y,e.z),normal.set(e.nx,e.ny,e.nz).normalize(),
    markKinds[e.ink]||(e.metal?'metal':'stone'),e.size,e.terrain,true);
  }
 }
 function paneAt(e){
  const p=index.panes[e.id];
  if(!p||Math.abs(e.x-p.x)>.02||Math.abs(e.z-p.z)>.02)return null;
  return {x:p.x,y:p.y,z:p.z,nx:p.nx,nz:p.nz,w:p.w,h:p.h};
 }
 return {strike,blast,step,clear,snapshot,restore,repaint,replayGlass,paneAt,listen(fn){listener=fn;},
  height:relief.height,pits:relief.pits,previewPit:relief.dig};
}
