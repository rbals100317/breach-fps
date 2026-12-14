import {groundY} from './maps.js';

// A footfall samples the same surface for its sound and visual. Only local
// contact ever leaves a mark. No opponent locations are stored here.
const floorProfiles={
 powder:{name:'powder',rate:.57,high:1670,low:480,drag:1090,tail:.166,body:72,fx:0,life:6.6},
 rain:{name:'rain',rate:.84,high:2680,low:790,drag:2140,tail:.167,body:87,fx:1,life:1.14},
 stone:{name:'stone',rate:.97,high:1210,low:270,drag:1390,tail:.128,body:94,fx:2,life:.64},
 pier:{name:'pier',rate:.89,high:885,low:197,drag:1310,tail:.122,body:83,fx:2,life:.47},
 deck:{name:'deck',rate:1.04,high:1520,low:279,drag:1670,tail:.109,body:106,fx:3,life:.79},
 hall:{name:'hall',rate:.9,high:1110,low:229,drag:1530,tail:.101,body:91,fx:-1},
 stair:{name:'stair',rate:1.03,high:1860,low:236,drag:1440,tail:.092,body:116,fx:-1}
};
const openFloors={orbit:'deck',alpine:'powder',akari:'rain',solara:'stone',port:'pier'};
export function stepSurface(level,x,z){
 if(groundY(level,x,z)>0)return floorProfiles.stair;
 for(const {open:b} of level.galleries){
  if(Math.abs(x-b.x)<b.w*.5&&Math.abs(z-b.z)<b.d*.5)return floorProfiles.hall;
 }
 return floorProfiles[openFloors[level.id]];
}

export function createFootprints(T,scene){
 const capacity=28,clock={value:0};
 const plane=new T.PlaneGeometry(1,1);
 const meta=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4);
 plane.setAttribute('contact',meta.setUsage(T.DynamicDrawUsage));
 const ink=new T.ShaderMaterial({
  uniforms:{clock},transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,
  vertexShader:`
   attribute vec4 contact;
   uniform float clock;
   varying vec2 coord;
   varying vec3 kind;
   void main(){
    float progress=(clock-contact.x)*contact.y;
    kind=vec3(progress,contact.z,contact.w);
    coord=uv*2.-1.;
    if(progress>=1.)gl_Position=vec4(2.,2.,2.,1.);
    else gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   varying vec2 coord;
   varying vec3 kind;
   float wave(float r,float width){
    return 1.-smoothstep(width,width+max(fwidth(r),.006),abs(r));
   }
   void main(){
    float t=kind.x,friction=kind.z;
    vec2 p=coord;
    float r=length(p);
    float fade=1.-smoothstep(.04,1.,t);
    vec3 c;
    float alpha;
    if(kind.y<.5){
     // Broad toe, narrower heel and staggered tread blocks in the snow.
     float toe=length((p-vec2(.0,.327))*vec2(2.29,2.04));
     float heel=length((p-vec2(.0,-.415))*vec2(3.15,2.63));
     float edge=min(toe,heel);
     float groove=fract((p.y+.44*abs(p.x))*6.5);
     float tread=smoothstep(.13,.18,groove)*(1.-smoothstep(.7,.8,groove));
     c=mix(vec3(.091,.163,.241),vec3(.93,.976,1.),smoothstep(.83,1.,edge));
     alpha=(1.-smoothstep(.91,1.06,edge))*(.29+.27*tread)*fade;
    }else if(kind.y<1.5){
     // Two wave fronts spread across the puddle, without another reflection.
     float radius=.109+.81*(1.-(1.-t)*(1.-t));
     float ripples=wave(r-radius,.008)+.62*wave(r-radius*.72,.007);
     float gleam=.56+.44*cos(p.x*8.+p.y*5.+r*4.);
     c=mix(vec3(.14,.51,.77),vec3(.84,1.,1.),gleam);
     alpha=fade*min(1.,ripples)*(.19+.51*gleam);
    }else if(kind.y<2.5){
     float dust=fract(sin(dot(floor(43.*p),vec2(32.5,60.8)))*9512.);
     c=vec3(.825,.66,.421);
     alpha=fade*max(.0,1.-r/(.34+t*.59))*(.12+.23*dust);
    }else{
     // The observatory's polar deck answers pressure with an expanding
     // hexagonal light. The brighter corners are readable in motion.
     vec2 h=abs(p);
     float hex=max(h.x,dot(h,vec2(.5,.8660254)));
     float radius=.186+.634*(1.-(1.-t)*(1.-t));
     c=vec3(.04,1.,.786);
     float spark=wave(hex-radius,.009)*(.39+.61*smoothstep(.76,.93,r));
     alpha=(spark+.23*max(.0,1.-r/radius))*fade;
    }
    gl_FragColor=vec4(c,alpha*friction);
    #include <colorspace_fragment>
   }`
 });
 const pool=new T.InstancedMesh(plane,ink,capacity);
 pool.frustumCulled=false;pool.visible=false;pool.renderOrder=1;
 pool.instanceMatrix.setUsage(T.DynamicDrawUsage);
 pool.count=0;scene.add(pool);
 const temp=new T.Object3D();
 let next=0,until=0;
 function clear(){
  clock.value=next=pool.count=until=0;pool.visible=false;
 }
 function update(dt){
  if(!pool.visible)return;
  clock.value+=dt;
  if(clock.value>=until)clear();
 }
 function stamp(floor,actor,phase,amount,action='walk'){
  if(floor.fx<0||amount<=0)return;
  const {x,z,yaw}=actor;
  const stride=action==='slide',land=action==='land',snow=floor.fx===0;
  const w=(snow?.43:1.18)*(land?1.34:1);
  const feet=land&&snow?2:1;
  for(let index=0;index<feet;index++){
   const side=feet===2?(index?1:-1):Math.sin(phase)<0?-1:1;
   const shift=land&&!snow?0:side*.131;
   temp.position.set(x+Math.cos(yaw)*shift,(actor.y||0)+.009,z-Math.sin(yaw)*shift);
   temp.rotation.set(-Math.PI/2,yaw-(snow?.103*side:0),0,'YXZ');
   temp.scale.set(w,stride?w*1.93:w,1);temp.updateMatrix();
   pool.setMatrixAt(next,temp.matrix);
   meta.setXYZW(next,clock.value,1/floor.life,floor.fx,Math.min(1,amount));
   next=(next+1)%capacity;pool.count=Math.min(pool.count+1,capacity);
  }
  until=Math.max(until,clock.value+floor.life);pool.visible=true;
  pool.instanceMatrix.needsUpdate=true;meta.needsUpdate=true;
 }
 function refit(level){
  if(!pool.visible)return;
  const m=pool.instanceMatrix.array;
  for(let i=0;i<pool.count;i++){
   const j=i*16+12;
   if(Math.abs(m[j+1]-.009-groundY(level,m[j],m[j+2]))>.032)meta.setW(i,0);
  }
  meta.needsUpdate=true;
 }
 return {clear,update,stamp,refit};
}
