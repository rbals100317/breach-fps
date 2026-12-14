import {burstField,uploadEffect} from './effects.js';

// Airborne material is separate from the short, luminous burst. The two
// instanced draws are shared between the arena and the scrubbable preview.
const airVertex=`
 attribute vec4 centerSize,shape,tint;
 varying vec2 plane;
 flat varying vec4 hue;
 flat varying vec3 phase;
 void main(){
  float a=shape.y;
  vec2 v=position.xy*vec2(1.,shape.x);
  v=mat2(cos(a),sin(a),-sin(a),cos(a))*v;
  vec4 p=modelViewMatrix*vec4(centerSize.xyz,1.);
  p.xy+=v*centerSize.w;
  hue=tint;hue.a*=smoothstep(.22,.60+centerSize.w*.24,-p.z);
  phase=vec3(shape.zw,centerSize.w);
  plane=position.xy*2.;
  gl_Position=projectionMatrix*p;
 }`;
const airFragment=`
 uniform sampler2D field;
 varying vec2 plane;
 flat varying vec4 hue;
 flat varying vec3 phase;
 void main(){
  float r=length(plane);
  if(r>=1.||hue.a<.008)discard;
  vec3 c=hue.rgb;
  float a=hue.a;
  float life=phase.y;
  if(phase.x<0.){
   float flare=1.-smoothstep(.0,.64,r);
   float filament=exp(-7.*r);
   c*=.48+.9*flare;
   a*=.15*(1.-r)+.55*flare+filament;
  }else{
   vec2 p=plane*.37+phase.x-vec2(life*.056,.159*life);
   vec2 curl=texture2D(field,p).rg-.5;
   vec2 fine=texture2D(field,p*3.35+curl*.51-vec2(.2,.8)*life).gr-.5;
   vec2 grit=texture2D(field,p*9.3+.73*fine+.27*curl+.317*life).rg-.5;
   float roll=.66*curl.x+.43*curl.y+.399*fine.x+.125*fine.y+.204*grit.x;
   float mass=1.-r+roll*.82;
   float rim=1.-smoothstep(.01,.27,abs(mass-.36));
   float light=clamp(.48+.57*plane.y-.24*plane.x+.68*roll+.4*fine.y,0.,1.);
   c*=.48+light*.76+.37*rim;
   c+=vec3(.205,.113,.047)*rim*max(0.,.41-life);
   a*=smoothstep(.01,.55,mass)*smoothstep(.0,.29,1.-r)*(.91+.26*roll);
  }
  if(a<.003)discard;
  gl_FragColor=vec4(c,min(.99,a));
  #include <colorspace_fragment>
 }`;
const airPalette={
 stone:[0xab9479,0x635e57],metal:[0x808893,0x363d46],wood:[0xb38c5c,0x71533c],
 glass:[0xb2d3de,0x89acb8],powder:[0xdbe9ff,0xbacade],rain:[0xbddaf5,0x8fa5b7]
};
export function createAftermath(T,scene){
 const max=240,slots=Array.from({length:max},()=>({pos:new T.Vector3(),vel:new T.Vector3(),t:0,duration:0,colour:new T.Color()}));
 const face=new T.PlaneGeometry(),g=new T.InstancedBufferGeometry();
 g.instanceCount=0;g.setIndex(face.index);g.setAttribute('position',face.attributes.position);
 function channel(name){
  const out=new T.InstancedBufferAttribute(new Float32Array(max*4),4).setUsage(T.DynamicDrawUsage);
  g.setAttribute(name,out);return out;
 }
 const xyz=channel('centerSize'),form=channel('shape'),colour=channel('tint');
 const fog=new T.Mesh(g,new T.ShaderMaterial({vertexShader:airVertex,fragmentShader:airFragment,
  transparent:true,depthWrite:false,uniforms:{field:{value:burstField(T)}}}));
 fog.visible=false;fog.frustumCulled=false;fog.renderOrder=2;fog.name='Suspended dust';scene.add(fog);
 const stone=new T.DodecahedronGeometry(.61,0);
 const debris=new T.InstancedMesh(stone,new T.MeshLambertMaterial({flatShading:true}),max);
 debris.frustumCulled=false;debris.visible=false;debris.receiveShadow=true;debris.count=0;
 debris.instanceMatrix.setUsage(T.DynamicDrawUsage);debris.name='Surface chips';scene.add(debris);
 const obj=new T.Object3D(),ray=new T.Vector3();
 let cursor=0,seq=0,low=false,live=0;
 const rnd=k=>{const f=Math.sin(k*38.23+2.714)*21378.71;return f-Math.floor(f);};
 function spawn(type,p,dx,dy,dz,duration,size,aspect,tint,opacity,seed){
  const s=slots[cursor++%max];s.pos.copy(p);s.vel.set(dx,dy,dz);
  s.t=0;s.type=type;s.duration=duration;s.size=size;s.aspect=aspect;
  s.colour.setHex(tint);s.alpha=opacity;s.seed=seed;s.contact=null;live=1;return s;
 }
 function strike(p,n,surface,large=false){
  const impact=airPalette[surface]||airPalette.stone;
  const hard=surface==='metal',ice=surface==='glass',flake=surface==='powder',wood=surface==='wood';
  const rotation=++seq*13;
  for(let i=0;i<(low?2:ice?3:5);i++){
   const k=rotation+i,a=rnd(k),b=rnd(k+11),c=rnd(k+27),v=.31+a*.86;
   ray.copy(p).addScaledVector(n,.024+a*.036);
   spawn('dust',ray,n.x*v+.63*(b-.5),.13+.87*a+n.y*v,n.z*v+.83*(c-.5),
    (hard?.48:.83)+b*.5,(.23+.56*c)*(flake?1.36:1),.6+.56*b,impact[0],
    (hard?.26:ice?.21:.47)*(.67+.46*a),k);
  }
  if(ice)return;
  for(let i=0;i<(low?3:large?16:8);i++){
   const k=rotation+i,a=rnd(k+52),b=rnd(k+126),c=rnd(k+99);
   ray.copy(p).addScaledVector(n,.031);
   spawn(hard?'ember':'chip',ray,n.x*(.84+a)+(b-.5)*3.7,n.y*(.84+a)+c*3.28,
    n.z*(.84+a)+(a-.5)*3.9,(hard?.21:.63)+b*.38,
    (hard?.055:.043)*(.32+.95*c),wood?.21:.58,hard?0xffb043:impact[1],.85,k);
  }
 }
 function step(at,surface,foot,weight,land){
  const snow=surface==='powder',wet=surface==='rain';
  if(!wet&&!snow&&(!land||low))return;
  const dust=(airPalette[surface]||airPalette.stone)[0];
  const side=foot<0?-.122:.122;
  ray.set(at.x+side*Math.cos(at.yaw),at.y+.024,at.z-side*Math.sin(at.yaw));
  const seed=++seq*29;
  for(let i=0;i<(low?2:land?10:5);i++){
   const j=seed+i,a=rnd(j),b=rnd(j+5),c=rnd(j+10);
   const splash=wet&&i>0;
   spawn(splash?'drop':'dust',ray,(a-.5)*1.56,(land?1.3:.83)*(splash?1.05+b:.13+.32*b),(c-.5)*1.87,
    splash?.37:.55+.15*a,(splash?.021:.34)*(.44+.67*b),splash?2.5:.55,dust,(splash?.83:.35)*weight,j);
  }
 }
 function vapour(p,dir,scale,near=false){
  const seed=++seq*13;
  for(let i=0;i<(low?1:near?3:4);i++){
   const j=seed+i,a=rnd(j),b=rnd(j+3),c=rnd(j+5),v=(.58+1.58*a)*scale;
   spawn('mist',p,dir.x*v+.325*(b-.25),.28+c*.44+dir.y*v,dir.z*v+.37*(c-.5),.52+.43*c,
    scale*(.265+.49*b),.85+.45*a,0x9a9a95,near?.139:.32,j);
  }
 }
 function blast(evt,ground,type,dim){
  const seed=++seq*93,palette=airPalette[type]||airPalette.stone;
  const grounded=evt.y-ground<1.46;
  for(let i=0;i<(low?6:13);i++){
   const k=i+seed,a=rnd(k),b=rnd(k+143),c=rnd(k+27),theta=i*2.4;
   ray.set(evt.x,evt.y+.11+.28*b,evt.z);
   const reach=(i<5?.54:2.58)*(.6+.68*b);
   spawn('column',ray,Math.cos(theta)*reach+.51,.67+a*(i<5?2.18:1.59),Math.sin(theta)*reach,
    1.73+c*1.61,1.41+1.95*b,1.12-.27*b,i<5?0x40434a:0x6b6861,.67+.19*a,k);
  }
  for(let i=0;i<(low?15:58);i++){
   const k=seed+i,a=rnd(k+24),b=rnd(k+44),c=rnd(k+78),theta=i*2.4;
   const hot=!grounded||i%3!==0;
   ray.set(evt.x,evt.y+.16+b*.27,evt.z);
   const v=(hot?1.5:3.27)+4.03*b;
   const piece=spawn(hot?'ember':'chip',ray,v*Math.sin(theta),1.25+7.81*c,v*Math.cos(theta),
     (hot?1.14:1.6)+a*1.19,(hot?.097:.146)*(.31+.84*a),.32+b*.44,hot?(i%2?0xff871e:0xffc868):palette[1],dim?.76:.99,k);
   // Only three pieces carry a landing sound, even on the busiest preset.
   if(!hot&&i<=12&&i%6===0)piece.contact=type;
  }
 }
 function update(dt,floor,landed=null){
  if(!live)return;
  let f=0,d=0;
  for(const s of slots){
   if(s.t>=s.duration)continue;
   s.t+=dt;
   if(s.t>=s.duration)continue;
   const {pos,vel,seed,type,size,alpha,aspect}=s,t=s.t,u=t/s.duration;
   const soft=type==='dust'||type==='mist'||type==='column',column=type==='column';
   let travel=soft?(1-Math.exp(-t*2.57))*.64:(1-Math.exp(-t*.99));
   let x=pos.x+vel.x*travel,z=pos.z+vel.z*travel,spinTime=t;
   let y=pos.y+vel.y*(soft?travel:t);
   if(soft)y+=(column?.65:.19)*t;
   else{
    y-=t*t*6.51;
    if(y<.32||type==='chip'){
     const h=(floor?.(x,z)||0)+size*.23;
     if(y<h){
      const v=vel.y,landing=(v+Math.sqrt(Math.max(0,v*v+26.04*(pos.y-h))))/13.02;
      const bounce=Math.max(0,t-landing);
      let rest=h;
      if(type==='chip'){
       // After contact, friction damps the tumble and skid in the same clock.
       spinTime=landing+.14*(1-Math.exp(-bounce*7.14));
       travel=1-Math.exp(-spinTime*.99);
       x=pos.x+vel.x*travel;z=pos.z+vel.z*travel;
       rest=(floor?.(x,z)||0)+size*.23;
       if(s.contact){
        landed?.(s.contact,x,rest,z,size,landing);
        s.contact=null;
       }
      }
      y=rest+Math.max(0,bounce*(v*.27-bounce*6.51));
      if(type!=='chip'&&bounce>.32)continue;
     }
    }
   }
   const fade=Math.min(1,(1-u)*4.6);
   if(type==='chip'){
    const scale=size*fade;obj.position.set(x,y,z);obj.scale.set(scale,.72*scale,aspect*scale);
    obj.rotation.set(seed+spinTime*7,seed*.29+spinTime*13,seed*.23+spinTime*6);obj.updateMatrix();
    debris.setMatrixAt(d,obj.matrix);debris.setColorAt(d++,s.colour);continue;
   }
   const expansion=soft?.125+1.07*(1-Math.exp(-u*5)):1;
   const spin=type==='drop'?.22*vel.x:seed*1.54+u*(.47+rnd(seed)*.55);
   const gain=soft?Math.min(1,t*(column?2.3:34))*(1-u)**1.17:Math.min(1,(1-u)*1.85);
   const heat=column?Math.max(0,1-t*1.31)**2:0;
   xyz.setXYZW(f++,x,y,z,expansion*size);
   form.setXYZW(f-1,aspect,spin,soft?rnd(seed)*4:-1,u);
   colour.setXYZW(f-1,s.colour.r+.75*heat,s.colour.g+.14*heat,s.colour.b+.01*heat,alpha*gain);
  }
  g.instanceCount=f;fog.visible=f>0;debris.count=d;debris.visible=d>0;live=f+d;
  if(f){uploadEffect(xyz,f);uploadEffect(form,f);uploadEffect(colour,f);}
  if(d){uploadEffect(debris.instanceMatrix,d);uploadEffect(debris.instanceColor,d);}
 }
 function clear(){
  for(const s of slots)s.duration=0;
  cursor=seq=live=0;fog.visible=debris.visible=false;g.instanceCount=debris.count=0;
 }
 return {clear,update,blast,vapour,step,strike,quality(q){low=q==='low';},count:()=>g.instanceCount+debris.count};
}
